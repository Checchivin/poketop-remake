<?php
declare(strict_types=1);
require_once __DIR__.'/rules.php';

function game_world(): array {
    static $w;
    if($w!==null) return $w;
    $data=json_decode(file_get_contents(__DIR__.'/world.json'),true,512,JSON_THROW_ON_ERROR);
    $home=$data['outdoors'];
    $regions=[$data['region']['id']=>$data['region']];
    $maps=[$home=>['name'=>'Mossbank','theme'=>'outdoors','type'=>'exterior',
        'grid'=>$data['grid'],'objects'=>$data['objects'],'doors'=>$data['doors'],'spawns'=>$data['spawns']]]+$data['rooms'];
    foreach($maps as &$map) $map['region']=$data['region']['id'];
    unset($map);
    foreach($data['regionFiles'] as $file){
        $region=json_decode(file_get_contents(__DIR__.'/'.$file),true,512,JSON_THROW_ON_ERROR);
        $id=$region['region']['id'];
        need(!isset($regions[$id]),'Duplicate region ID.',503);
        $regions[$id]=$region['region'];
        foreach($region['maps'] as $mid=>$map){
            need(!isset($maps[$mid]),'Duplicate map ID.',503);
            $map['region']=$id;
            $maps[$mid]=$map;
        }
        foreach($region['companions'] ?? [] as $companion){
            $data['species'][]=$companion['species'];
            unset($companion['species']);
            if(isset($region['region']['discovery'])) $companion+=['discovery'=>$region['region']['discovery']];
            $data['catalog'][]=$companion;
        }
    }
    $layouts=[];
    foreach($maps as $id=>&$map){
        if(!isset($map['layout']))continue;
        $layout=json_decode(file_get_contents(__DIR__.'/'.$map['layout']),true,512,JSON_THROW_ON_ERROR);
        $points=$layout['points'];
        need(!isset($map['grid']) && !isset($map['entry']) && isset($points['entry']),'Tiled maps use the generated grid and entry.',503);
        $map['grid']=$layout['grid'];
        $map['entry']=$points['entry'];
        foreach(['objects','doors'] as $kind){
            foreach($map[$kind] as &$object){
                need(!isset($object['x']) && !isset($object['y']) && isset($points[$object['id']]),
                    'Tiled anchors must supply each object position once.',503);
                [$object['x'],$object['y']]=$points[$object['id']];
            }
            unset($object);
        }
        unset($map['layout']);
        $layouts[$id]=$points;
    }
    unset($map);
    $keys=array_column($data['catalog'],'key');
    need(count($keys)===count($data['species']) && count($keys)===count(array_unique($keys)),
        'Each companion needs one catalog key.',503);
    $indices=array_flip($keys);
    $exits=[];
    $ids=[];
    foreach($maps as $id=>&$map){
        $map['id']=$id;
        $map['width']=strlen($map['grid'][0]);
        $map['height']=count($map['grid']);
        need((bool)preg_match('/^[a-z]+$/D',$id) && isset($regions[$map['region']]) &&
            in_array($map['type'],['interior','exterior'],true),'A map has an invalid ID, region or type.',503);
        foreach(($map['spawns'] ?? [$map['entry']]) as $entry){
            need(walkable($map,...$entry),'A map entry is blocked.',503);
        }
        foreach(['objects','doors'] as $kind){
            foreach($map[$kind] as &$o){
                need(!isset($ids[$o['id']]) && isset($map['grid'][$o['y']][$o['x']]),
                    'Duplicate or misplaced map object.',503);
                $ids[$o['id']]=true;
                $o['map']=$id;
                if(isset($o['speciesKey'])){
                    need(isset($indices[$o['speciesKey']]),'Unknown wild companion.',503);
                    $o['s']=$indices[$o['speciesKey']];
                }
                if($kind==='doors'){
                    if(isset($o['landAnchor'])){
                        need(!isset($o['land']) && isset($layouts[$o['to']][$o['landAnchor']]),'Missing or duplicate landing anchor.',503);
                        $o['land']=$layouts[$o['to']][$o['landAnchor']];
                        unset($o['landAnchor']);
                    }
                    $exits[$o['id']]=$o;
                }
            }
            unset($o);
        }
    }
    unset($map);
    foreach($exits as $id=>$exit){
        $back=$exits[$exit['reverse']] ?? [];
        $condition=$exit['unlock'] ?? null;
        $tile=$maps[$exit['map']]['grid'][$exit['y']][$exit['x']];
        need($condition===(TILE_UNLOCKS[$tile] ?? null) && in_array($exit['mode'],['door','road','ferry','tunnel','lift'],true) &&
            ($back['reverse'] ?? null)===$id && $back['map']===$exit['to'] && $back['to']===$exit['map'] &&
            $back['mode']===$exit['mode'] && ($back['unlock'] ?? null)===($exit['unlock'] ?? null) &&
            walkable($maps[$exit['to']],...$exit['land']) &&
            walkable($maps[$exit['map']],$exit['x'],$exit['y'],$condition===null?[]:[$condition=>true]),
            'An exit needs a reciprocal route and a clear landing.',503);
    }
    unset($data['region'],$data['regionFiles'],$data['grid'],$data['objects'],$data['doors'],$data['rooms']);
    return $w=$data+['regions'=>$regions,'maps'=>$maps,'tileUnlocks'=>TILE_UNLOCKS];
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
function session_player(array $t, string $key): int {
    foreach($t['players'] as $i=>$p){
        if($key!=='' && isset($p['key']) && hash_equals($p['key'],$key)) return $i;
    }
    throw new GameError('Sign in again to play.',401);
}
function play_request(PDO $db, array $a, string $key): array {
    $cmd=$a['cmd'] ?? null;
    need(is_string($cmd),'Invalid request.',400);
    if($cmd==='state'){
        $t=read_table($db);
        $uid=session_player($t,$key);
        $now=microtime(true);
        if(!needs_upgrade($t) && $now-($t['players'][$uid]['_last'] ?? 0)<=3){
            return ['state'=>snapshot($t,$uid,$now)];
        }
    }
    // Mutations and presence writes re-read under the lock.
    $db->exec('BEGIN IMMEDIATE');
    try {
        $t=read_table($db);
        $reply=[];
        $now=microtime(true);
        $w=$cmd!=='state' || needs_upgrade($t)?game_world():null;
        $upgraded=$w!==null && upgrade_table($t,$w);
        if($cmd==='login'){
            $uid=login_player($t,$a,$w);
            $reply['key']=$t['players'][$uid]['key'];
        } else {
            $uid=session_player($t,$key);
        }
        $touch=$now-($t['players'][$uid]['_last'] ?? 0)>3;
        if($touch || $cmd!=='state') $t['players'][$uid]['_last']=$now;
        if($cmd==='logout'){
            unset($t['players'][$uid]['key'],$t['players'][$uid]['_last']);
        } elseif($cmd!=='state' && $cmd!=='login'){
            $reply['result']=(object)action($t,$uid,$a,$w,$now);
        }
        if($cmd!=='state' || $upgraded) $t['revision']++;
        if($touch || $cmd!=='state' || $upgraded) write_table($db,$t);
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
    $folder=implode('/',array_map(static fn($part)=>rawurlencode(rawurldecode($part)),explode('/',$folder)));
    $links=[];
    foreach(array_unique($ips) as $ip){
        if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4)) continue;
        if(!preg_match('/^(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.)/',$ip)) continue;
        $links[]=($secure?'https://':'http://').$ip.$suffix.$folder;
    }
    return $links;
}
