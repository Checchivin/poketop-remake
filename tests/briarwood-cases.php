<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }

function briar_step(PDO $db,string $key,int $player,string $map,string $id,int $stage,$answer,?string $path=null): array {
    near_object($db,$player,$map,$id);
    return send($db,$key,['cmd'=>'briarwood','id'=>$id,'stage'=>$stage,'answer'=>$answer,'path'=>$path]);
}

foreach(['stream','seasons'] as $ending){
    [$a,$b]=launch_table($db);
    $solo=$ending==='stream';
    $p0=public_state($db,$a)['players'][0];
    near_object($db,0,'mossbank','foxglove_sign');
    send($db,$a,['cmd'=>'briarwood','id'=>'foxglove_sign','stage'=>0,'answer'=>'rumor']);
    assert_that(read_table($db)['discoveries']['briarwoodRumor'] && !read_table($db)['discoveries']['briarwood'],'A rumor revealed an unvisited region.');
    if(!$solo)near_object($db,1,'library','pressed_leaf');
    crossing($db,$a,0,'mossbank','foxglove_lane');
    $s=public_state($db,$b);
    assert_that($s['discoveries']['briarwood'] && $s['players'][1]['map']===($solo?'mossbank':'library') &&
        $s['step']===0 && read_table($db)['players'][0]['coins']===$p0['coins'],'The free road moved someone else or was gated by the main campaign.');
    crossing($db,$a,0,'foxglove','fernbell_lane');
    crossing($db,$a,0,'ferntrail','grove_path');
    near_object($db,0,'driftgrove','root_choir');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'briarwood','id'=>'root_choir','stage'=>0,'answer'=>'bell']),'next Briarwood clue');
    near_object($db,0,'driftgrove','briar_arch_home');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'briar_arch_home']),'still closed');
    at($db,0,'driftgrove',12,9);
    rejected($db,$a,actor_request($db,$a,['cmd'=>'move','dir'=>'E']),'blocked');
    crossing($db,$a,0,'driftgrove','grove_return');
    crossing($db,$a,0,'ferntrail','fernbell_return');
    briar_step($db,$a,0,'foxglove','pella',0,'help');
    if($solo)briar_step($db,$a,0,'foxglove','pella_leaf',1,'read');
    else briar_step($db,$b,1,'library','pressed_leaf',1,'read');
    assert_that(read_table($db)['briarwood']['stage']===2,'Pressed leaf did not record.');
    crossing($db,$a,0,'foxglove','fernbell_lane');
    $wrong=briar_step($db,$a,0,'ferntrail','round_fern',2,'inspect');
    assert_that(isset($wrong['result']->hint),'A wrong plant did not give a clue.');
    briar_step($db,$a,0,'ferntrail','bell_flower',2,'inspect');
    $wrong=briar_step($db,$a,0,'ferntrail','tracks_stump',3,2,'stump');
    assert_that(isset($wrong['result']->hint),'Wrong trail accepted.');
    $wrong=briar_step($db,$a,0,'ferntrail','tracks_stream',3,1,'stream');
    assert_that(isset($wrong['result']->hint),'Wrong difference accepted.');
    briar_step($db,$a,0,'ferntrail','tracks_stream',3,2,'stream');
    crossing($db,$a,0,'ferntrail','grove_path');
    if($solo){
        $wrong=briar_step($db,$a,0,'driftgrove','root_choir',4,['sun','bell','leaf']);
        assert_that(isset($wrong['result']->hint),'Wrong petal sequence accepted.');
        briar_step($db,$a,0,'driftgrove','root_choir',4,$w['regions']['briarwood']['song']);
        briar_step($db,$a,0,'driftgrove','root_choir',5,'stream');
    }else{
        briar_step($db,$a,0,'driftgrove','root_choir',4,'bell');
        // Commit Seasons deterministically on this table. A separate real race below accepts either order.
        briar_step($db,$a,0,'driftgrove','root_choir',5,'seasons');
    }
    $s=read_table($db)['briarwood'];
    assert_that($s['stamp'] && $s['choice']===$ending && $s['chooser']==='Explorer 0' && $s['stage']===6,'Ending was not recorded.');
    assert_that(count(array_filter(read_table($db)['events'],fn($line)=>str_contains($line,'earned its Briarwood stamp')))===1,'Stamp event repeated.');
    at($db,0,'driftgrove',12,9);
    if($solo){
        $opened=send($db,$a,['cmd'=>'move','dir'=>'E'])['state'];
        assert_that($opened['players'][0]['x']===13,'The stream bridge did not open.');
    }else rejected($db,$a,actor_request($db,$a,['cmd'=>'move','dir'=>'E']),'blocked');
    $a=sign_in($db,0,false);
    assert_that(public_state($db,$a)['players'][0]['map']==='driftgrove','Grove sign-in lost position.');
    crossing($db,$a,0,'driftgrove','briar_arch_home');
    crossing($db,$a,0,'mossbank','briar_arch_out');
    $late=sign_in($db,2);
    assert_that(public_state($db,$late)['briarwood']===$s,'Late join lost the ending.');
    near_object($db,1,'ferntrail','thimble');play_request($db,['cmd'=>'logout'],$b);
    send($db,$a,['cmd'=>'gather']);
    assert_that(read_table($db)['players'][1]['map']==='mossbank','Gather missed an offline explorer.');
    send($db,$a,['cmd'=>'restart']);
    assert_that(read_table($db)['briarwood']===$s && read_table($db)['discoveries']['briarwood'],'Replay lost the region or its ending.');
}
echo "PASS solo and split clues, both Briarwood endings, early grove, bridge, living arch, late joins and replay\n";

[$a,$b]=launch_table($db);
$t=read_table($db);$t['briarwood']['stage']=5;$t['discoveries']['briarwood']=true;write_table($db,$t);
foreach([0,1] as $i)near_object($db,$i,'driftgrove','root_choir');
$first=actor_request($db,$a,['cmd'=>'briarwood','id'=>'root_choir','stage'=>5,'answer'=>'stream']);
$second=actor_request($db,$b,['cmd'=>'briarwood','id'=>'root_choir','stage'=>5,'answer'=>'seasons']);
assert_that(race($db,$path,[[$a,$first],[$b,$second]])===['ok','ok'],'A competing choice did not receive the existing outcome.');
$won=read_table($db)['briarwood'];
assert_that($won['stamp'] && $won['choice']===($won['chooser']==='Explorer 0'?'stream':'seasons'),'Race recorded the wrong chooser.');
$recorded=send($db,$b,['cmd'=>'briarwood','id'=>'root_choir','stage'=>5,'answer'=>'seasons']);
assert_that($recorded['result']->ending===$won['choice'] &&
    count(array_filter(read_table($db)['events'],fn($line)=>str_contains($line,'earned its Briarwood stamp')))===1,
    'Competing final choices emitted more than one ending.');
echo "PASS two PHP workers receive one committed Briarwood ending\n";

[$a,$b]=launch_table($db);
foreach([0,1] as $i)near_object($db,$i,'ferntrail','thimble');
foreach([$a,$b] as $key)send($db,$key,['cmd'=>'visit','id'=>'thimble']);
$get=static function(string $key) use(&$db): array {
    $s=public_state($db,$key);
    return $s['players'][$s['me']]['battle'];
};
$turn=$get($a);
assert_that($turn['mode']==='friendly' && $turn['intent']==='seeds' && $turn['trust']===0 &&
    !isset(public_state($db,$a)['players'][1]['battle']),'Friendly intent or privacy differs.');
send($db,$a,['cmd'=>'pause']);
rejected($db,$a,actor_request($db,$a,turn_action($turn,'guard')),'paused');
send($db,$a,['cmd'=>'pause']);
send($db,$a,['cmd'=>'startCheck','text'=>'Hold the leaves','target'=>4]);
$check=read_table($db)['check']['key'];
foreach([$a,$b] as $key)send($db,$key,['cmd'=>'groupRoll','key'=>$check]);
$wrong=send($db,$a,turn_action($turn,'hum'));
assert_that(isset($wrong['result']->hint) && $get($a)===$turn,'A retry changed trust or intent.');
rejected($db,$a,actor_request($db,$a,turn_action($turn,'tap',1)),'Choose Guard');
rejected($db,$a,actor_request($db,$a,array_replace(turn_action($turn,'guard'),['id'=>'gm0'])),'turn has ended');
$guard=actor_request($db,$a,turn_action($turn,'guard'));
play_request($db,$guard,$a);
rejected($db,$a,$guard,'turn has ended');
$a=sign_in($db,0,false);
assert_that($get($a)['intent']==='listen' && $get($a)['trust']===1 && $get($b)['intent']==='seeds','Sign-in or another explorer changed an intent.');
send($db,$a,turn_action($get($a),'hum'));
send($db,$a,['cmd'=>'partner','s'=>10]);
$wrong=send($db,$b,turn_action($get($b),'talk','wait'));
assert_that(isset($wrong['result']->hint),'Waiting in a seed shower needs a hint.');
send($db,$b,turn_action($get($b),'talk','help'));
send($db,$b,turn_action($get($b),'talk','sing'));
foreach(read_table($db)['players'] as $i=>$p){
    assert_that(in_array(10,$p['team'],true) && $p['coins']===8 && $p['firstMeetings']['thimble']['map']==='ferntrail','Friendly reward or history differs.');
}
send($db,$a,['cmd'=>'spawn','s'=>10]);
$spawn=read_table($db)['extras'][0];
near_object($db,0,'ferntrail',$spawn['id']);
send($db,$a,['cmd'=>'visit','id'=>$spawn['id']]);
assert_that($get($a)['mode']==='friendly','Guide-spawned Thimble did not use friendly turns.');
$pos=public_state($db,$a)['players'][0];
send($db,$a,turn_action($get($a),'leave'));
$after=public_state($db,$a)['players'][0];
assert_that($after['battle']===null && $after['coins']===8 && $after['x']===$pos['x'] && $after['y']===$pos['y'] &&
    $after['lead']===10,'Leave changed position, supplies or selected follower.');
echo "PASS independent personal intents, token binding, pause, roll, Guard, Skill, Talk, Leave, guide spawn and follower\n";

[$a,$b]=launch_table($db);
crossing($db,$a,0,'mossbank','foxglove_lane');
briar_step($db,$a,0,'foxglove','pella',0,'help');
near_object($db,1,'library','pressed_leaf');
$beforeReplay=actor_request($db,$b,['cmd'=>'briarwood','id'=>'pressed_leaf','stage'=>1,'answer'=>'read']);
send($db,$a,['cmd'=>'restart']);
rejected($db,$b,$beforeReplay,'previous action');
assert_that(public_state($db,$b)['briarwood']['stage']===1,'Replay lost the party bell.');
briar_step($db,$b,1,'library','pressed_leaf',1,'read');
at($db,0,'driftgrove',13,9);
$a=sign_in($db,0,false);
$recovered=public_state($db,$a)['players'][0];
assert_that($recovered['map']==='driftgrove' && count(array_filter(reachable($w['maps']['driftgrove'],$w['maps']['driftgrove']['entry']),
    fn($xy)=>$xy===[$recovered['x'],$recovered['y']]))===1,'A locked bridge position did not recover on the grove.');
near_object($db,1,'ferntrail','thimble');send($db,$b,['cmd'=>'visit','id'=>'thimble']);
send($db,$a,['cmd'=>'gather']);
$recalled=public_state($db,$b);
assert_that($recalled['players'][1]['map']==='mossbank' && $recalled['players'][1]['battle']===null &&
    $recalled['briarwood']['stage']===2,'Gather did not clear the encounter or keep the unfinished clue.');
echo "PASS unfinished Briarwood replay, stale actions, locked-tile recovery and encounter gather\n";

[$a,$b]=launch_table($db);
require_once dirname(__DIR__).'/reference-service.php';
$fixture=static fn($url)=>'{"id":10,"name":"study","moves":[]}';
reference_request($path,$a,['cmd'=>'online','value'=>true],$fixture);
$preview=reference_request($path,$a,['cmd'=>'lookup','number'=>10],$fixture);
reference_request($path,$a,['cmd'=>'save','friend'=>'sprig','preview'=>$preview['preview']['token']],$fixture);
reference_request($path,$a,['cmd'=>'online','value'=>false],$fixture);
$references=file_get_contents($path.'.references.sqlite3');
$t=read_table($db);$t['schema']=3;
$t['music']=music_state(true,4);
$t['lantern']=['stamp'=>true,'stage'=>4,'dedication'=>'boat','chooser'=>'Explorer 0','namedBy'=>'Explorer 0','litBy'=>'Explorer 1'];
unset($t['briarwood'],$t['discoveries']['briarwood'],$t['discoveries']['briarwoodRumor']);
$t['players'][0]['battle']=['id'=>'w0','s'=>5,'hp'=>4,'max'=>5,'damage'=>1,'turn'=>2,'prompt'=>'4 − 1','token'=>'retained','map'=>'mossbank'];
$t['players'][0]['_last']=microtime(true);
write_table($db,$t);
$s=public_state($db,$a);
assert_that($s['music']['performances']===4 && $s['lantern']===$t['lantern'] &&
    $s['players'][0]['battle']===$t['players'][0]['battle'] && $s['briarwood']['stage']===0,'Schema 3 upgrade changed a saved turn or outcome.');
$upgraded=read_table($db);$db=null;$db=database($path);
assert_that(public_state($db,$a)['briarwood']===$upgraded['briarwood'] && read_table($db)===$upgraded,'Schema 4 upgrade was not idempotent.');
assert_that(file_get_contents($path.'.references.sqlite3')===$references &&
    reference_request($path,$a,['cmd'=>'status'],null)['saved']->sprig->id===10,'Game migration altered the reference shelf.');
send($db,$a,turn_action($s['players'][0]['battle'],'tap',3));
assert_that($get($a)['hp']===3,'A saved mode-less rhythm turn did not resume.');
$future=read_table($db);$future['schema']=SAVE_SCHEMA+1;write_table($db,$future);
rejected($db,$a,['cmd'=>'state'],'newer Poketop release');
echo "PASS recent schema 3 session upgrade, old rhythm token, repeated reopening, music and lantern outcomes, reference shelf and newer schema protection\n";
