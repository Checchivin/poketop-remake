<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }
require_once dirname(__DIR__).'/reference-service.php';
require_once __DIR__.'/reference-fixtures.php';

if(($argv[1] ?? '')==='worker'){
    $mode=$argv[5];
    $transport=static function(string $url) use($mode,$argv): string {
        if($mode==='offline') throw new RuntimeException('An offline worker attempted an external lookup.');
        file_put_contents($argv[6].'/ready',$url);
        $deadline=microtime(true)+8;
        while(!is_file($argv[6].'/release') && microtime(true)<$deadline){
            clearstatcache(true,$argv[6].'/release'); usleep(15000);
        }
        if(!is_file($argv[6].'/release')) throw new RuntimeException('Lookup test release did not arrive.');
        return json_encode(reference_fixture(10,'delayed-copy'),JSON_THROW_ON_ERROR);
    };
    try{
        $result=reference_request($argv[2],$argv[3],json_decode($argv[4],true,32,JSON_THROW_ON_ERROR),
            $mode==='offline'?null:$transport);
        echo json_encode(['status'=>200,'result'=>$result],JSON_THROW_ON_ERROR);
    } catch(GameError $e){
        echo json_encode(['status'=>$e->getCode(),'error'=>$e->getMessage()],JSON_THROW_ON_ERROR);
    }
    exit;
}

function ref_assert(bool $passed,string $message): void {
    if(!$passed) throw new RuntimeException($message);
}
function ref_error(callable $test,int $status): void {
    try{ $test(); }
    catch(GameError $e){
        ref_assert($e->getCode()===$status,'Unexpected status '.$e->getCode().' '.$e->getMessage());
        return;
    }
    throw new RuntimeException('Expected HTTP '.$status);
}
function invalid_payload(array $payload,int $id): void {
    try{ normalize_reference(json_encode($payload,JSON_THROW_ON_ERROR),$id,'2026-02-01T12:00:00Z'); }
    catch(UnexpectedValueException $e){ return; }
    throw new RuntimeException('Malformed reference accepted.');
}
function new_table(string $file): array {
    $db=database($file);
    $login=['cmd'=>'login','create'=>true,'skin'=>0,'s'=>2,'pin'=>'0234'];
    $guide=play_request($db,$login+['name'=>'Guide test'],'');
    $child=play_request($db,$login+['name'=>'Child test','code'=>$guide['state']['code']],'');
    return [$db,$guide['key'],$child['key']];
}
function ref_worker(string $file,string $key,array $action,string $mode,?string $barrier=null): array {
    $argv=[PHP_BINARY,__FILE__,'worker',$file,$key,json_encode($action,JSON_THROW_ON_ERROR),$mode,$barrier ?? ''];
    $process=proc_open($argv,[1=>['pipe','w'],2=>['pipe','w']],$pipes);
    ref_assert(is_resource($process),'Cannot start PHP worker.');
    return [$process,$pipes];
}
function collect_worker(array $worker): array {
    [$process,$pipes]=$worker;
    $response=stream_get_contents($pipes[1]);$errors=stream_get_contents($pipes[2]);
    fclose($pipes[1]);fclose($pipes[2]);
    ref_assert(proc_close($process)===0 && $errors==='','Worker failed: '.$errors);
    return json_decode($response,true,32,JSON_THROW_ON_ERROR);
}
function wait_worker(string $path): void {
    $until=microtime(true)+4;
    while(!is_file($path) && microtime(true)<$until){ clearstatcache(true,$path); usleep(15000); }
    ref_assert(is_file($path),'Lookup did not reach the fake transport.');
}

$time='2026-02-01T12:00:00Z';
$fixture=reference_fixture();
$data=normalize_reference(json_encode($fixture,JSON_THROW_ON_ERROR),9,$time);
ref_assert($data===['id'=>9,'name'=>'river-notes','groups'=>[
    'red-blue'=>[['move'=>'glint','level'=>3],['move'=>'glint','level'=>10],['move'=>'ripple','level'=>12]],
    'yellow'=>[['move'=>'hum','level'=>0],['move'=>'ripple','level'=>8]]
],'source'=>'https://pokeapi.co/api/v2/pokemon/9/','retrievedAt'=>$time,'apiVersion'=>2,'formatVersion'=>1],
    'Mixed fixture output differs.');
$tie=normalize_reference(json_encode(reference_tie_fixture(),JSON_THROW_ON_ERROR),12,$time);
ref_assert($tie['groups']===['red-blue'=>[],'yellow'=>[['move'=>'acorn','level'=>7],['move'=>'zephyr','level'=>7]]],
    'Same-level sorting differs.');
$single=normalize_reference(json_encode(reference_single_fixture(),JSON_THROW_ON_ERROR),13,$time);
ref_assert($single['groups']===['red-blue'=>[['move'=>'echo','level'=>2]],'yellow'=>[]],'Single-group fixture differs.');
ref_assert(normalize_reference('{"id":9,"name":"empty","moves":[]}',9,$time)['groups']===['red-blue'=>[],'yellow'=>[]],
    'Empty moves should be accepted.');
invalid_payload($fixture,8);
foreach([null,0,'moves',['ripple'=>[]]] as $moves) invalid_payload(array_replace($fixture,['moves'=>$moves]),9);
foreach([null,0,'12',-1] as $bad){
    $copy=$fixture;
    $copy['moves'][0]['version_group_details'][0]=$bad===null?null:
        ($bad===0?['version_group'=>['name'=>'yellow']]:array_replace($copy['moves'][0]['version_group_details'][0],['level_learned_at'=>$bad]));
    invalid_payload($copy,9);
}
echo "PASS exact Red/Blue and Yellow outputs, ties, single and empty groups, malformed rows and incorrect ID\n";

$dir=sys_get_temp_dir().'/poketop-refs-'.bin2hex(random_bytes(8));
mkdir($dir,0700);
try{
    $file=$dir.'/family.sqlite3';
    $other=$dir.'/another.sqlite3';
    [$game,$guide,$child]=new_table($file);
    [$otherGame,$otherGuide]=new_table($other);
    $raw=static fn()=> $game->query('SELECT data FROM save WHERE id=1')->fetchColumn();
    $before=$raw();
    $urls=[];
    $fixtureName='river-notes';
    $fake=static function(string $url) use(&$urls,&$fixtureName): string {
        $urls[]=$url;
        return json_encode(reference_fixture(9,$fixtureName),JSON_THROW_ON_ERROR);
    };
    $send=static function(array $a) use($file,&$guide,$fake): array { return reference_request($file,$guide,$a,$fake); };
    $lookup=['cmd'=>'lookup','number'=>9];
    $refresh=['cmd'=>'refresh','number'=>9];
    foreach(['',str_repeat('1',48),$child] as $key){
        foreach([['cmd'=>'status'],$lookup,$refresh,['cmd'=>'online','value'=>true],['cmd'=>'save'],
            ['cmd'=>'remove','friend'=>'skim'],['cmd'=>'clear']] as $action){
            ref_error(static fn()=>reference_request($file,$key,$action,$fake),$key===$child?403:401);
        }
    }
    ref_assert(!is_file($file.'.references.sqlite3') && !$urls,'Denied requests opened the cache or used the transport.');
    foreach([0,152,'9',9.0,[],null] as $bad) ref_error(static fn()=>$send(['cmd'=>'lookup','number'=>$bad]),400);
    ref_assert(!$send(['cmd'=>'status'])['online'] && $send($lookup)['preview']===null && !$urls,'New shelf was not offline by default.');
    $send(['cmd'=>'online','value'=>true]);
    ref_assert(!$urls,'Enabling online access fetched data.');
    $preview=$send($lookup)['preview'];
    ref_assert($urls===[reference_url(9)] && $preview['record']['name']==='river-notes','Lookup sent unexpected data.');
    ref_assert($send($lookup)['preview']['token']===$preview['token'] && count($urls)===1,'Repeat lookup missed the cache.');
    $save=['cmd'=>'save','friend'=>'skim','preview'=>$preview['token']];
    ref_error(static fn()=>$send($save+['record'=>['id'=>25]]),400);
    ref_error(static fn()=>$send(['cmd'=>'save','friend'=>'wick','preview'=>$preview['token']]),400);
    $saved=$send($save)['saved']->skim;
    $send($save);
    ref_assert(count($urls)===1 && $saved->id===9 && $saved->name==='river-notes','Confirmation refetched or used a numeric creature join.');
    $fixtureName='fresh-notes';
    $new=$send($refresh)['preview'];
    ref_assert($new['token']!==$preview['token'] && $send(['cmd'=>'status'])['saved']->skim->name==='river-notes',
        'Refresh silently replaced the saved comparison.');
    ref_error(static fn()=>$send($save),409);
    $broken=static fn($url)=>'{not json';
    ref_error(static fn()=>reference_request($file,$guide,$refresh,$broken),502);
    ref_error(static fn()=>reference_request($file,$guide,$refresh,static fn()=>str_repeat('x',REFERENCE_LIMIT+1)),502);
    $retained=$send($lookup)['preview'];
    ref_assert($retained['token']===$new['token'] && $retained['record']->retrievedAt===$new['record']['retrievedAt'],
        'A failed refresh replaced the last good preview or timestamp.');
    $send(['cmd'=>'save','friend'=>'skim','preview'=>$new['token']]);
    $send(['cmd'=>'online','value'=>false]);
    ref_assert($send($lookup)['cached'] && count($urls)===2,'Offline cached preview contacted the upstream.');
    $offline=collect_worker(ref_worker($file,$guide,['cmd'=>'status'],'offline'));
    ref_assert($offline['status']===200 && !$offline['result']['online'] && !$offline['result']['available'] &&
        $offline['result']['saved']['skim']['name']==='fresh-notes','A fresh PHP process lost the offline saved copy.');
    ref_error(static fn()=>reference_request($file,$guide,['cmd'=>'online','value'=>true],null),503);
    $separate=reference_request($other,$otherGuide,['cmd'=>'status'],null);
    ref_assert(!$separate['online'] && (array)$separate['saved']===[] && is_file($other.'.references.sqlite3'),'Two saves shared the shelf.');
    $send(['cmd'=>'remove','friend'=>'skim']);
    ref_assert((array)$send(['cmd'=>'status'])['saved']===[] && $send($lookup)['cached'],'Removal discarded too much or too little.');
    $send(['cmd'=>'clear']);
    ref_assert($send($lookup)['preview']===null && $before===$raw(),'Reference operations changed the game save.');
    foreach([$guide,$child] as $player){
        $public=play_request($game,['cmd'=>'state'],$player)['state'];
        $text=json_encode($public,JSON_THROW_ON_ERROR);
        ref_assert(!isset($public['references']) && !str_contains($text,'fresh-notes') && !str_contains($text,'pokeapi'),
            'A player snapshot contained reference data.');
    }
    echo "PASS authorization, zero-call cache hits and confirmation, replacement, failure retention, offline reopen, separate saves and byte-identical game row\n";

    foreach(['disabled','cleared','expired','logged-out'] as $scenario){
        $send(['cmd'=>'clear']);
        $send(['cmd'=>'online','value'=>true]);
        $barrier=$dir.'/'.$scenario;
        mkdir($barrier,0700);
        $pending=['cmd'=>'lookup','number'=>10];
        $worker=ref_worker($file,$guide,$pending,'slow',$barrier);
        wait_worker($barrier.'/ready');
        ref_assert(file_get_contents($barrier.'/ready')===reference_url(10),'Unexpected transport request.');
        ref_error(static fn()=>$send($pending),409);
        if($scenario==='disabled'){
            $state=play_request($game,['cmd'=>'state'],$child)['state'];
            $p=$state['players'][$state['me']];
            $move=['cmd'=>'move','dir'=>'N','map'=>$p['map'],'loc'=>$p['loc'],'round'=>$state['round'],'from'=>[$p['x'],$p['y']]];
            $moved=play_request($game,$move,$child)['state'];
            ref_assert($moved['players'][$state['me']]['y']===$p['y']-1,'A slow guide lookup blocked the child’s move.');
            ref_assert(isset(play_request($game,['cmd'=>'die'],$child)['result']->die),'A slow guide lookup blocked the child’s roll.');
            ref_assert(!is_file($barrier.'/release'),'The normal actions did not overlap the slow lookup.');
            $send(['cmd'=>'online','value'=>false]);
            $send(['cmd'=>'online','value'=>true]);
        }
        if($scenario==='cleared'){
            $send(['cmd'=>'clear']);
            $send(['cmd'=>'online','value'=>true]);
        }
        if($scenario==='expired')reference_database($file)->exec('UPDATE pending SET expires=0');
        if($scenario==='logged-out')play_request($game,['cmd'=>'logout'],$guide);
        if($scenario==='cleared'||$scenario==='expired'){
            $latest=reference_request($file,$guide,$pending,static fn()=>json_encode(reference_fixture(10,'newer-copy'),JSON_THROW_ON_ERROR));
            ref_assert($latest['preview']['record']['name']==='newer-copy','Replacement lease failed.');
        }
        touch($barrier.'/release');
        $rejected=collect_worker($worker);
        ref_assert($rejected['status']===($scenario==='logged-out'?401:409),'Late response committed for '.$scenario);
        if($scenario==='logged-out'){
            foreach([['cmd'=>'status'],$lookup,$refresh,['cmd'=>'save'],['cmd'=>'remove'],['cmd'=>'online','value'=>true],['cmd'=>'clear']] as $action){
                ref_error(static fn()=>$send($action),401);
            }
            $guide=play_request($game,['cmd'=>'login','name'=>'Guide test','pin'=>'0234'],'')['key'];
        }
        $send(['cmd'=>'online','value'=>false]);
        $again=$send($pending)['preview'];
        ref_assert($scenario==='cleared'||$scenario==='expired'?$again['record']->name==='newer-copy':$again===null,
            'A late response overwrote or recreated a cached record.');
    }
    echo "PASS separate-process contention, child movement and roll during fetch, expiry, disable/re-enable, clear/re-enable and logout\n";

    [$brokenGame,$brokenGuide,$brokenChild]=new_table($dir.'/broken.sqlite3');
    file_put_contents($dir.'/broken.sqlite3.references.sqlite3','not a database');
    try{
        reference_request($dir.'/broken.sqlite3',$brokenGuide,['cmd'=>'status'],null);
        throw new RuntimeException('Corrupt reference database was accepted.');
    } catch(PDOException $expected){}
    ref_assert(isset(play_request($brokenGame,['cmd'=>'die'],$brokenChild)['result']->die),
        'The game could not run with a damaged reference file.');
    [$blockedGame,$blockedGuide,$blockedChild]=new_table($dir.'/blocked.sqlite3');
    mkdir($dir.'/blocked.sqlite3.references.sqlite3');
    try{
        reference_request($dir.'/blocked.sqlite3',$blockedGuide,['cmd'=>'status'],null);
        throw new RuntimeException('An unusable cache path was accepted.');
    } catch(PDOException $expected){}
    ref_assert(isset(play_request($blockedGame,['cmd'=>'die'],$blockedChild)['result']->die),
        'An unusable cache path blocked gameplay.');
    echo "PASS corrupt or unusable cache leaves the game playable\n";
} finally {
    foreach(glob($dir.'/*') as $path){
        if(is_dir($path)){
            foreach(glob($path.'/*') as $entry) unlink($entry);
            rmdir($path);
        }else unlink($path);
    }
    rmdir($dir);
}
