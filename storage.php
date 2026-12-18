<?php
declare(strict_types=1);
require_once __DIR__.'/rules.php';

function game_world(): array {
    return json_decode(file_get_contents(__DIR__.'/world.json'),true,512,JSON_THROW_ON_ERROR);
}

function save_file(): string {
    // Set POKETOP_SAVE to an absolute path outside Apache's document root to override.
    $custom=getenv('POKETOP_SAVE');
    if($custom!==false && $custom!=='') return $custom;
    $doc=$_SERVER['DOCUMENT_ROOT'] ?? dirname(__DIR__);
    $base=PHP_OS_FAMILY==='Darwin'?'/Users/Shared':dirname(rtrim($doc,'/\\'));
    return $base.'/Poketop-XAMPP/mossbank.sqlite3';
}
function database(string $file): PDO {
    if(!extension_loaded('pdo_sqlite')) throw new GameError('Enable pdo_sqlite in the XAMPP PHP configuration and restart Apache.',503);
    $dir=dirname($file);
    if($file===':memory:'){
        $db=new PDO('sqlite::memory:',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
        $db->exec('CREATE TABLE save (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
        return $db;
    }
    if(!is_dir($dir) && !@mkdir($dir,0700,true) && !is_dir($dir)){
        throw new GameError('Apache could not make the save folder. See the setup guide for folder permissions.',503);
    }
    if(!is_writable($dir) || (file_exists($file) && !is_writable($file))){
        throw new GameError('Apache needs write access to the save folder and database. See the setup guide.',503);
    }
    $db=new PDO('sqlite:'.$file,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout=4000');
    $db->exec('CREATE TABLE IF NOT EXISTS save (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    return $db;
}
function read_table(PDO $db): array {
    $raw=$db->query('SELECT data FROM save WHERE id=1')->fetchColumn();
    if($raw===false) return initial_table();
    $t=json_decode($raw,true,512,JSON_THROW_ON_ERROR);
    need(isset($t['players'],$t['revision'],$t['code'],$t['step'],$t['round']),'Unrecognized save format. Check your backup.',503);
    $t['check']=$t['check'] ?? null;
    return $t;
}
function write_table(PDO $db,array $t): void {
    if(isset($t['check'])) $t['check']['rolls']=(object)$t['check']['rolls'];
    $st=$db->prepare('INSERT OR REPLACE INTO save (id,data) VALUES (1,?)');
    $st->execute([json_encode($t,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)]);
}
function play_request(PDO $db,array $w,array $a,string $key): array {
    $cmd=$a['cmd'] ?? null;
    need(is_string($cmd),'Invalid request.',400);
    // Acquire the write lock before reading so two Apache workers cannot lose a move.
    $db->exec('BEGIN IMMEDIATE');
    try {
        $t=read_table($db);
        $reply=[];
        $now=microtime(true);
        if($cmd==='login'){
            $uid=login_player($t,$a,$w);
            $reply['key']=$t['players'][$uid]['key'];
        } else {
            $uid=null;
            foreach($t['players'] as $i=>$q){
                if($key!=='' && isset($q['key']) && hash_equals($q['key'],$key)){ $uid=$i;break; }
            }
            need($uid!==null,'Sign in again to play.',401);
        }
        $touch=$now-($t['players'][$uid]['_last'] ?? 0)>2;
        if($touch || $cmd!=='state') $t['players'][$uid]['_last']=$now;
        if($cmd==='logout'){
            unset($t['players'][$uid]['key'],$t['players'][$uid]['_last']);
        } elseif($cmd!=='state' && $cmd!=='login'){
            $reply['result']=(object)action($t,$uid,$a,$w,$now);
        }
        if($cmd!=='state') $t['revision']++;
        if($touch || $cmd!=='state') write_table($db,$t);
        if($cmd!=='logout') $reply['state']=snapshot($t,$uid,$now);
        $db->exec('COMMIT');
        return $reply;
    } catch(Throwable $e){
        $db->exec('ROLLBACK');
        throw $e;
    }
}
function invite_links(): array {
    $ips=[$_SERVER['SERVER_ADDR'] ?? ''];
    if(function_exists('net_get_interfaces')){
        foreach((@net_get_interfaces() ?: []) as $adapter){
            if(isset($adapter['up']) && !$adapter['up'])continue;
            foreach(($adapter['unicast'] ?? []) as $network)$ips[]=$network['address'] ?? '';
        }
    }
    $secure=!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS']!=='off';
    $port=(int)($_SERVER['SERVER_PORT'] ?? ($secure?443:80));
    $suffix=($port===($secure?443:80))?'':':'.$port;
    $folder=rtrim(str_replace('\\','/',dirname($_SERVER['SCRIPT_NAME'] ?? '/api.php')),'/').'/';
    $links=[];
    foreach(array_unique($ips) as $ip){
        if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4)) continue;
        if(!preg_match('/^(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)/',$ip)) continue;
        $links[]=($secure?'https://':'http://').$ip.$suffix.$folder;
    }
    return $links;
}
