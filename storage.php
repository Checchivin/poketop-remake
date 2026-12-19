<?php
declare(strict_types=1);
require_once __DIR__.'/rules.php';

function world_file_error(string $file,string $reason,string $action,string $detail): void {
    error_log('Poketop world: '.$file.' — '.$detail);
    throw new GameError($reason.' '.$file.'. '.$action,503);
}
function world_shape(bool $valid,string $file,string $detail): void {
    if(!$valid) world_file_error($file,'Unexpected data in','Restore the matching release file.',$detail);
}
function read_world_json($file,string $source='world.json'): array {
    world_shape(is_string($file) && (bool)preg_match('~^(?:[A-Za-z0-9_-]+/)*(?:[A-Za-z0-9_-]+\.)+json$~D',$file),
        $source,'Expected a project-relative JSON path.');
    $path=__DIR__.DIRECTORY_SEPARATOR.$file;
    $resolved=@realpath($path);
    $restore='Restore the release file and its folder or check Apache read access.';
    if($resolved===false)world_file_error($file,'Missing or inaccessible file',$restore,'Could not resolve '.$path);
    world_shape(str_starts_with($resolved,__DIR__.DIRECTORY_SEPARATOR),$source,'JSON path leaves the project directory: '.$file);
    if(!is_file($resolved))world_file_error($file,'Cannot read',$restore,'Expected a regular file at '.$resolved);
    $warning='';
    set_error_handler(static function(int $severity,string $message) use (&$warning): bool {
        $warning=$message;
        return true;
    },E_WARNING);
    try {
        $raw=file_get_contents($resolved);
    } finally {
        restore_error_handler();
    }
    if($raw===false)world_file_error($file,'Cannot read',$restore,$warning?:'Read failed at '.$resolved);
    if(trim($raw)==='')world_file_error($file,'Empty file','Restore a complete copy.','The file contains no JSON.');
    try {
        $data=json_decode($raw,true,512,JSON_THROW_ON_ERROR);
    } catch(JsonException $e) {
        world_file_error($file,'Malformed JSON in','Restore a valid copy.',$e->getMessage());
    }
    world_shape(is_array($data) && substr(ltrim($raw),0,1)==='{',$file,'Expected a JSON object.');
    return $data;
}
function world_list($value): bool {
    return is_array($value) && array_values($value)===$value;
}
function world_point($value): bool {
    return world_list($value) && count($value)===2 && is_int($value[0]) && is_int($value[1]);
}
function world_grid($grid): bool {
    if(!world_list($grid) || !$grid || !is_string($grid[0]) || $grid[0]==='')return false;
    $width=strlen($grid[0]);
    foreach($grid as $row)if(!is_string($row) || strlen($row)!==$width)return false;
    return true;
}
function check_world_region($region,string $file): void {
    foreach(['id','number','name','hub'] as $key){
        world_shape(is_string($region[$key] ?? null) && $region[$key]!=='',$file,'Missing region '.$key.'.');
    }
    world_shape(!isset($region['discovery']) || is_string($region['discovery']),$file,'Invalid region discovery key.');
}
function check_world_catalog(array $catalog,string $file): void {
    foreach($catalog as $entry){
        foreach(['key','habitat','hint'] as $key){
            world_shape(is_string($entry[$key] ?? null) && $entry[$key]!=='',$file,'Missing companion '.$key.'.');
        }
    }
}
function world_species($tuple): bool {
    return world_list($tuple) && count($tuple)===3 && count(array_filter($tuple,'is_string'))===3;
}

function game_world(): array {
    static $w;
    if($w!==null) return $w;
    $root='world.json';
    $data=read_world_json($root);
    foreach(['objects','doors','spawns','regionFiles','catalog','species','quests'] as $key){
        world_shape(world_list($data[$key] ?? null),$root,'Missing or invalid '.$key.' list.');
    }
    check_world_region($data['region'] ?? null,$root);
    world_shape(is_string($data['outdoors'] ?? null) && is_string($data['version'] ?? null) &&
        is_array($data['rooms'] ?? null) && count($data['spawns'])===8 && count($data['species'])>=3 && $data['quests'],
        $root,'Expected the home map, version, rooms, eight starts, starters and quests.');
    check_world_catalog($data['catalog'],$root);
    foreach($data['species'] as $tuple)world_shape(world_species($tuple),$root,'Invalid species tuple.');
    foreach($data['quests'] as $quest){
        world_shape(world_list($quest) && count($quest)===3 && is_string($quest[0]) && is_string($quest[1]) &&
            ($quest[2]===null || is_string($quest[2])),$root,'Invalid quest tuple.');
    }
    $home=$data['outdoors'];
    $regions=[$data['region']['id']=>$data['region']];
    $maps=[$home=>['name'=>'Mossbank','theme'=>'outdoors','type'=>'exterior',
        'grid'=>$data['grid'] ?? null,'objects'=>$data['objects'],'doors'=>$data['doors'],'spawns'=>$data['spawns']]]+$data['rooms'];
    $sources=array_fill_keys(array_keys($maps),$root);
    foreach($maps as &$map){
        world_shape(is_array($map),$root,'Invalid map record.');
        $map['region']=$data['region']['id'];
    }
    unset($map);
    foreach($data['regionFiles'] as $file){
        $region=read_world_json($file,$root);
        check_world_region($region['region'] ?? null,$file);
        $companions=$region['companions'] ?? [];
        world_shape(is_array($region['maps'] ?? null) && isset($region['maps'][$region['region']['hub']]) && world_list($companions),
            $file,'Expected a map collection with its hub and a companion list.');
        $id=$region['region']['id'];
        need(!isset($regions[$id]),'Duplicate region ID.',503);
        $regions[$id]=$region['region'];
        foreach($region['maps'] as $mid=>$map){
            need(!isset($maps[$mid]),'Duplicate map ID.',503);
            world_shape(is_array($map),$file,'Invalid map record.');
            $map['region']=$id;
            $maps[$mid]=$map;
            $sources[$mid]=$file;
        }
        check_world_catalog($companions,$file);
        foreach($companions as $companion){
            world_shape(world_species($companion['species'] ?? null),$file,'Invalid species tuple.');
            $data['species'][]=$companion['species'];
            unset($companion['species']);
            if(isset($region['region']['discovery'])) $companion+=['discovery'=>$region['region']['discovery']];
            $data['catalog'][]=$companion;
        }
    }
    $layouts=[];
    foreach($maps as $id=>&$map){
        $file=$sources[$id];
        world_shape(is_string($map['name'] ?? null) && is_string($map['theme'] ?? null) &&
            in_array($map['type'] ?? null,['interior','exterior'],true) &&
            world_list($map['objects'] ?? null) && world_list($map['doors'] ?? null),$file,'Incomplete map record.');
        foreach(array_merge($map['objects'],$map['doors']) as $o){
            world_shape(is_string($o['id'] ?? null) && is_string($o['kind'] ?? null) &&
                is_string($o['label'] ?? null),$file,'Map objects need an ID, kind and label.');
        }
        if(!isset($map['layout']))continue;
        $layoutFile=$map['layout'];
        $layout=read_world_json($layoutFile,$file);
        world_shape(world_grid($layout['grid'] ?? null) && is_array($layout['points'] ?? null) &&
            isset($layout['points']['entry']),$layoutFile,'Expected a rectangular grid and entry point.');
        $points=$layout['points'];
        foreach($points as $point){
            world_shape(world_point($point) && $point[0]>=0 && $point[1]>=0 && isset($layout['grid'][$point[1]][$point[0]]),
                $layoutFile,'A point must be an integer pair inside the grid.');
        }
        world_shape(walkable($layout,...$points['entry']),$layoutFile,'The entry point is blocked.');
        need(!isset($map['grid']) && !isset($map['entry']) && isset($points['entry']),'Tiled maps use the generated grid and entry.',503);
        $map['grid']=$layout['grid'];
        $map['entry']=$points['entry'];
        foreach(['objects','doors'] as $kind){
            foreach($map[$kind] as &$object){
                need(!isset($object['x']) && !isset($object['y']),'Tiled anchors must supply each object position once.',503);
                world_shape(isset($points[$object['id']]),$layoutFile,'Missing anchor '.$object['id'].'.');
                [$object['x'],$object['y']]=$points[$object['id']];
            }
            unset($object);
        }
        unset($map['layout']);
        $layouts[$id]=['file'=>$layoutFile,'points'=>$points];
    }
    unset($map);
    $keys=array_column($data['catalog'],'key');
    need(count($keys)===count($data['species']) && count($keys)===count(array_unique($keys)),
        'Each companion needs one catalog key.',503);
    $indices=array_flip($keys);
    $exits=[];
    $ids=[];
    foreach($maps as $id=>&$map){
        $file=$sources[$id];
        world_shape(world_grid($map['grid'] ?? null),$file,'Expected a rectangular map grid.');
        $map['id']=$id;
        $map['width']=strlen($map['grid'][0]);
        $map['height']=count($map['grid']);
        need((bool)preg_match('/^[a-z]+$/D',$id) && isset($regions[$map['region']]) &&
            in_array($map['type'],['interior','exterior'],true),'A map has an invalid ID, region or type.',503);
        foreach(($map['spawns'] ?? [$map['entry'] ?? null]) as $entry){
            world_shape(world_point($entry),$file,'Invalid entry coordinates.');
            need(walkable($map,...$entry),'A map entry is blocked.',503);
        }
        foreach(['objects','doors'] as $kind){
            foreach($map[$kind] as &$o){
                world_shape(is_int($o['x'] ?? null) && is_int($o['y'] ?? null) && $o['x']>=0 && $o['y']>=0 &&
                    (!isset($o['speciesKey']) || is_string($o['speciesKey'])),$file,'Invalid object coordinates or species key.');
                need(!isset($ids[$o['id']]) && isset($map['grid'][$o['y']][$o['x']]),
                    'Duplicate or misplaced map object.',503);
                $ids[$o['id']]=true;
                $o['map']=$id;
                if(isset($o['speciesKey'])){
                    need(isset($indices[$o['speciesKey']]),'Unknown wild companion.',503);
                    $o['s']=$indices[$o['speciesKey']];
                }
                if($kind==='doors'){
                    world_shape($o['kind']==='door' && is_string($o['to'] ?? null) && isset($maps[$o['to']]) &&
                        is_string($o['reverse'] ?? null) && is_string($o['mode'] ?? null) &&
                        in_array($o['face'] ?? null,['N','E','S','W'],true) && (!isset($o['unlock']) || is_string($o['unlock'])) &&
                        (!isset($o['landAnchor']) || is_string($o['landAnchor'])),$file,'Invalid exit definition.');
                    if(isset($o['landAnchor'])){
                        $layout=$layouts[$o['to']] ?? null;
                        need(!isset($o['land']) && $layout!==null,'Missing or duplicate landing anchor.',503);
                        world_shape(isset($layout['points'][$o['landAnchor']]),$layout['file'],'Missing landing anchor '.$o['landAnchor'].'.');
                        $o['land']=$layout['points'][$o['landAnchor']];
                        unset($o['landAnchor']);
                    }
                    world_shape(world_point($o['land'] ?? null),$file,'Invalid exit landing coordinates.');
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
