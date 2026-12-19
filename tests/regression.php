<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }
require_once dirname(__DIR__).'/storage.php';

if(($argv[1] ?? '')==='worker'){
    try {
        play_request(database($argv[2]),json_decode($argv[4],true,512,JSON_THROW_ON_ERROR),$argv[3]);
        echo 'ok';
    } catch(GameError $e){ echo 'rejected'; }
    exit;
}

function assert_that($pass, string $message): void {
    if(!$pass) throw new RuntimeException($message);
}
function sign_in(PDO $db, int $id, bool $create=true): string {
    $login=['cmd'=>'login','name'=>'Explorer '.$id,'create'=>$create,'skin'=>$id%6,'s'=>$id%3,
        'pin'=>'0234','code'=>read_table($db)['code']];
    return play_request($db,$login,'')['key'];
}
function public_state(PDO $db, string $key): array {
    return play_request($db,['cmd'=>'state'],$key)['state'];
}
function actor_request(PDO $db, string $key, array $a): array {
    $s=public_state($db,$key);
    $p=$s['players'][$s['me']];
    return $a+['round'=>$s['round'],'loc'=>$p['loc'],'map'=>$p['map'],'from'=>[$p['x'],$p['y']]];
}
function send(PDO $db, string $key, array $a): array {
    return play_request($db,actor_request($db,$key,$a),$key);
}
function turn_action(array $turn,string $choice,$answer=null): array {
    return ['cmd'=>'duel','id'=>$turn['id'],'mode'=>$turn['mode'] ?? 'rhythm',
        'choice'=>$choice,'answer'=>$answer,'token'=>$turn['token']];
}
function rejected(PDO $db,string $key,array $a,string $error): void {
    $before=read_table($db);
    try {
        play_request($db,$a,$key);
    } catch(GameError $e){
        assert_that(str_contains($e->getMessage(),$error),'Unexpected rejection: '.$e->getMessage());
        assert_that($before===read_table($db),'Rejected request partially updated the save.');
        return;
    }
    throw new RuntimeException('Expected rejection: '.$error);
}
function at(PDO $db,int $id,string $map,int $x,int $y): void {
    $t=read_table($db);
    place($t['players'][$id],$map,[$x,$y],'N');
    write_table($db,$t);
}
function near_object(PDO $db,int $id,string $map,string $object): void {
    $w=game_world(); $level=$w['maps'][$map];
    $entry=$level['entry'] ?? $w['spawns'][$id];
    $table=read_table($db);
    $matches=array_filter(map_objects($w,$table,$map),fn($o)=>$o['id']===$object);
    $o=reset($matches);
    assert_that($o,'Missing test object '.$object);
    foreach(reachable($level,$entry,travel_unlocks($table)) as [$x,$y]){
        if(!nearby(['x'=>$x,'y'=>$y],$o)) continue;
        at($db,$id,$map,$x,$y);
        return;
    }
    throw new RuntimeException('Unreachable test object '.$object);
}
function race(PDO $db,string $path,array $pairs): array {
    $children=[];
    $db->exec('BEGIN IMMEDIATE');
    try {
        foreach($pairs as [$key,$a]){
            $cmd=[PHP_BINARY,__FILE__,'worker',$path,$key,json_encode($a,JSON_THROW_ON_ERROR)];
            $pipes=[];
            $process=proc_open($cmd,[1=>['pipe','w'],2=>['pipe','w']],$pipes);
            assert_that(is_resource($process),'Cannot launch race worker.');
            $children[]=[$process,$pipes];
        }
        usleep(180000);
    } finally { $db->exec('COMMIT'); }
    $results=[];
    foreach($children as [$process,$pipes]){
        $results[]=stream_get_contents($pipes[1]);
        $err=stream_get_contents($pipes[2]);
        fclose($pipes[1]);fclose($pipes[2]);
        assert_that(proc_close($process)===0 && $err==='','Race worker failed: '.$err);
    }
    sort($results);
    return $results;
}

$w=game_world();
$out=$w['outdoors'];
$expected=['mossbank','lodge','music','pantry','boats','library','workshop','reedcross','boardwalk','lamphut','foxglove','ferntrail','driftgrove'];
assert_that(count($w['maps'])===13 && !array_diff($expected,array_keys($w['maps'])) &&
    count($w['spawns'])===8,'Missing maps or spawn slots.');
assert_that(array_column($w['catalog'],'key')===['sprig','cinder','skim','bongo','pip','mothi','peb','blip','luma','wick','thimble'] &&
    count($w['species'])===count($w['catalog']) && $w['species'][9][0]==='Wick' && $w['species'][10][0]==='Thimble','Catalog indices drifted.');
$ids=[]; $doors=[];$travelStates=[];
foreach([false,true] as $lantern){
    foreach([null,'stream','seasons'] as $choice){
        $t=initial_table();$t['lantern']['stamp']=$lantern;
        $t['briarwood']['stamp']=$choice!==null;$t['briarwood']['choice']=$choice;
        $travelStates[]=$t;
    }
}
foreach($w['maps'] as $mid=>$map){
    assert_that(preg_match('/^[a-z]+$/D',$mid) && $map['id']===$mid && $map['name']!=='' &&
        isset($w['regions'][$map['region']]) && in_array($map['type'],['interior','exterior'],true),'Invalid map ID or metadata.');
    foreach($map['grid'] as $line) assert_that(strlen($line)===$map['width'],'Ragged collision grid '.$mid);
    $starts=$map['spawns'] ?? [$map['entry']];
    $triggers=[];
    foreach(map_objects($w,initial_table(),$mid) as $o){
        assert_that(!isset($ids[$o['id']]) && preg_match('/^[a-z][a-z0-9_]*$/D',$o['id']) &&
            isset($map['grid'][$o['y']][$o['x']]),'Duplicate ID or bad coordinates for '.$o['id']);
        $ids[$o['id']]=$o['kind'];
        if($o['kind']!=='door') continue;
        $doors[$o['id']]=$o;
        $tile=$o['x'].','.$o['y'];
        assert_that(!isset($triggers[$tile]) && isset($w['maps'][$o['to']]) &&
            walkable($map,$o['x'],$o['y'],array_fill_keys(array_values(TILE_UNLOCKS),true)) && walkable($w['maps'][$o['to']],...$o['land']),'Invalid door or landing for '.$o['id']);
        $triggers[$tile]=true;
        if($mid===$out && $o['mode']==='door'){
            [$ax,$ay]=$o['anchor'];
            assert_that(($map['grid'][$ay][$ax] ?? null)==='H' && $o['x']===$ax && $o['y']===$ay+1,
                'Outdoor door does not line up with its cottage.');
        }
        if($map['type']==='interior') assert_that($map['grid'][$o['y']][$o['x']]==='e','Room exit has no threshold.');
        if(isset($o['unlock'])) assert_that(!walkable($map,$o['x'],$o['y']),'Locked gate is walkable.');
    }
    foreach($starts as $start){
        assert_that(walkable($map,...$start),'Blocked entry for '.$mid);
        foreach($travelStates as $table){
            $path=reachable($map,$start,travel_unlocks($table));
            foreach(array_merge($map['objects'],$map['doors']) as $o){
                assert_that((bool)array_filter($path,fn($p)=>nearby(['x'=>$p[0],'y'=>$p[1]],$o)),
                    'Cannot approach '.$o['id'].' from '.implode(',',$start));
            }
        }
    }
}
foreach($doors as $id=>$d){
    $r=$doors[$d['reverse']] ?? [];
    assert_that(($r['reverse'] ?? null)===$id && $r['mode']===$d['mode'] && $r['map']===$d['to'] && $r['to']===$d['map'],
        'Return edge mismatch for '.$id);
}
assert_that([$doors['bell_ferry']['x'],$doors['bell_ferry']['y']] === [36,27] &&
    $doors['bell_ferry']['mode']==='ferry' && $doors['bell_ferry']['reverse']==='bell_return','Mossbank pier drifted.');
foreach($travelStates as $table){
    $flags=travel_unlocks($table);
    assert_that(exit_usable($doors['light_to_walk'],$table)===$table['lantern']['stamp'] &&
        exit_usable($doors['briar_arch_home'],$table)===$table['briarwood']['stamp'] &&
        walkable($w['maps']['driftgrove'],13,9,$flags)===($table['briarwood']['choice']==='stream'),
        'Shortcut or bridge unlocked from the wrong outcome.');
    assert_that(!exit_usable(['unlock'=>'unknown'],$table),'Unknown gate opened.');
    foreach($doors as $exit){
        if(!exit_usable($exit,$table)) continue;
        $arrival=$w['maps'][$exit['to']];
        $path=reachable($arrival,$exit['land'],$flags);
        foreach(array_merge($arrival['objects'],$arrival['doors']) as $stop){
            assert_that((bool)array_filter($path,fn($p)=>nearby(['x'=>$p[0],'y'=>$p[1]],$stop)),
                'No approach to '.$stop['id'].' from the '.$exit['id'].' landing.');
        }
    }
    foreach($expected as $start){
        $seen=[$start=>true];$queue=[$start];
        for($i=0;$i<count($queue);$i++){
            foreach($w['maps'][$queue[$i]]['doors'] as $exit){
                if(!exit_usable($exit,$table) || isset($seen[$exit['to']])) continue;
                $seen[$exit['to']]=true;$queue[]=$exit['to'];
            }
        }
        assert_that(count($seen)===13 && isset($seen[$out]),'A playable place has no route home.');
    }
}
foreach($w['quests'] as $q) assert_that($q[2]===null||($ids[$q[2]] ?? '')==='story','Quest stop has changed.');
$_SERVER['SERVER_ADDR']='192.168.2.20';
$_SERVER['SERVER_PORT']='18920';
$_SERVER['SCRIPT_NAME']='/Mossbank Family/api.php';
assert_that(in_array('http://192.168.2.20:18920/Mossbank%20Family/',invite_links(),true),
    'Invite link lost its subfolder or port.');
echo "PASS invite URL with a nondefault port and escaped subfolder\n";
echo "PASS map IDs, walkability, landings, all eight spawns, all doors and interactions\n";

$path=tempnam(sys_get_temp_dir(),'poketop-test-');
assert_that($path!==false,'Cannot create temporary SQLite file.');
try {
    $db=database($path);
    $a=sign_in($db,0);
    $b=sign_in($db,1);
    $c=sign_in($db,2);
    [$px,$py]=[26,15];
    at($db,0,$out,$px,$py); at($db,1,$out,$px,$py);
    $move=actor_request($db,$a,['cmd'=>'move','dir'=>'E']);
    $door=actor_request($db,$a,['cmd'=>'door','id'=>'enter_music']);
    rejected($db,$a,$door+['to'=>'pantry','x'=>0],'known doorway');
    $north=actor_request($db,$a,['cmd'=>'move','dir'=>'N']);
    play_request($db,$north,$a);
    usleep(80000);
    rejected($db,$a,actor_request($db,$a,['cmd'=>'move','dir'=>'N']),'blocked');
    at($db,0,$out,$px,$py);
    $move=actor_request($db,$a,['cmd'=>'move','dir'=>'E']);
    $door=actor_request($db,$a,['cmd'=>'door','id'=>'enter_music']);
    play_request($db,$door,$a);
    $s=public_state($db,$b);
    assert_that($s['players'][0]['map']==='music' && $s['players'][1]['map']===$out,'Travel moved another explorer or trusted a destination claim.');
    assert_that(!isset($s['code'],$s['players'][0]['loc'],$s['players'][0]['key'],$s['players'][1]['digest'],$s['players'][1]['salt']),
        'Snapshot leaked private fields.');
    at($db,1,$out,6,7);
    $s=public_state($db,$b);
    assert_that($s['players'][0]['x']===$s['players'][1]['x'] && $s['players'][0]['y']===$s['players'][1]['y']
        && $s['players'][0]['map']!==$s['players'][1]['map'],'Identical coordinates lost their map.');
    at($db,1,$out,$px,$py);
    send($db,$b,['cmd'=>'door','id'=>'enter_music']);
    send($db,$a,['cmd'=>'move','dir'=>'S']);
    send($db,$a,['cmd'=>'door','id'=>'exit_music']);
    $a=sign_in($db,0,false); $b=sign_in($db,1,false);
    assert_that(public_state($db,$b)['players'][1]['map']==='music' && public_state($db,$a)['players'][0]['map']===$out,
        'Sign-in did not restore separate rooms.');
    at($db,0,$out,$px,$py);
    rejected($db,$a,$move,'previous action');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'move','dir'=>'S','round'=>0]),'previous action');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'move','dir'=>'S','map'=>'music']),'previous action');
    rejected($db,$a,$door,'previous action');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'exit_library']),'closer');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'enter_pantry']),'closer');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'visit','id'=>'shop','answer'=>3]),'closer');
    rejected($db,$b,actor_request($db,$b,['cmd'=>'quest','id'=>'scout','step'=>0]),'closer');
    rejected($db,$b,actor_request($db,$b,['cmd'=>'music','id'=>'books','stage'=>0]),'closer');
    rejected($db,$b,actor_request($db,$b,['cmd'=>'gather']),'Only the guide');
    send($db,$a,['cmd'=>'pause']);
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'enter_music']),'paused');
    send($db,$a,['cmd'=>'pause']);
    at($db,1,$out,$px,$py);
    $pairs=[[$a,actor_request($db,$a,['cmd'=>'door','id'=>'enter_music'])],[$b,actor_request($db,$b,['cmd'=>'door','id'=>'enter_music'])]];
    assert_that(race($db,$path,$pairs)===['ok','ok'],'Simultaneous entry blocked one explorer.');
    $s=public_state($db,$a);
    assert_that($s['players'][0]['map']==='music' && $s['players'][1]['map']==='music','Concurrent travel lost an explorer.');
    echo "PASS private snapshots, independent and simultaneous travel, reconnects and stale actions\n";

    send($db,$a,['cmd'=>'spawn','s'=>5]);
    $enc=read_table($db)['extras'][0];
    assert_that($enc['map']==='music' && $w['maps']['music']['grid'][$enc['y']][$enc['x']]==='+','Indoor spawn on wrong tile.');
    near_object($db,0,'music',$enc['id']);
    send($db,$a,['cmd'=>'visit','id'=>$enc['id']]);
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'exit_music']),'encounter');
    while($battle=public_state($db,$a)['players'][0]['battle']){
        send($db,$a,turn_action($battle,'tap',$battle['hp']-$battle['damage']));
    }
    assert_that(read_table($db)['players'][0]['coins']===8 && in_array(5,read_table($db)['players'][0]['team'],true),'Duel reward lost.');
    near_object($db,0,'pantry','shop');
    $wrong=send($db,$a,['cmd'=>'visit','id'=>'shop','answer'=>1]);
    assert_that(isset($wrong['result']->hint),'Shop hint missing.');
    $buy=actor_request($db,$a,['cmd'=>'visit','id'=>'shop','answer'=>6]);
    play_request($db,$buy,$a);
    rejected($db,$a,$buy,'previous action');
    assert_that(read_table($db)['players'][0]['berries']===4 && read_table($db)['players'][0]['coins']===6,'Shop arithmetic changed.');
    $t=read_table($db);$t['players'][0]['berries']=0;write_table($db,$t);
    near_object($db,0,$out,'well');send($db,$a,['cmd'=>'visit','id'=>'well']);
    assert_that(read_table($db)['players'][0]['berries']===2,'Spring refill changed.');
    foreach(['yes','Sing',3,'reed',5,'star','finish'] as $step=>$answer){
        $o=$w['quests'][$step][2]; near_object($db,0,$out,$o);
        send($db,$a,['cmd'=>'quest','id'=>$o,'step'=>$step,'answer'=>$answer]);
    }
    $s=read_table($db);
    assert_that($s['step']===7 && $s['players'][1]['medals']===1 && in_array(8,$s['players'][1]['team'],true),
        'Shared campaign rewards changed.');
    send($db,$a,['cmd'=>'startCheck','text'=>'Carry the tune','target'=>5]);
    $check=read_table($db)['check']['key'];
    foreach([$a,$b,$c] as $key) send($db,$key,['cmd'=>'groupRoll','key'=>$check]);
    assert_that(count(read_table($db)['check']['rolls'])===3,'Cross-room roll lost a player.');
    near_object($db,2,'lodge','board');
    play_request($db,['cmd'=>'logout'],$c);
    send($db,$a,['cmd'=>'gather']);
    foreach(read_table($db)['players'] as $i=>$p){
        assert_that($p['map']===$out && [$p['x'],$p['y']]===$w['spawns'][$i],'Gather missed a slot.');
    }
    echo "PASS campaign, spring, pantry, indoor encounters, duel, cross-room roll and offline gather\n";

    $finish=function(bool $solo) use($db,$path,$a,$b): void {
        near_object($db,0,'music','leader');
        send($db,$a,['cmd'=>'music','id'=>'leader','stage'=>0,'answer'=>'begin']);
        $reader=$solo?$a:$b; $i=$solo?0:1;
        near_object($db,$i,'library','books');
        $wrong=send($db,$reader,['cmd'=>'music','id'=>'books','stage'=>1,'answer'=>'oak-leaf']);
        assert_that(isset($wrong['result']->hint),'Wrong book needs a friendly hint.');
        send($db,$reader,['cmd'=>'music','id'=>'books','stage'=>1,'answer'=>'red-leaf']);
        near_object($db,$i,'workshop','rhythm');
        $wrong=send($db,$reader,['cmd'=>'music','id'=>'rhythm','stage'=>2,'answer'=>4]);
        assert_that(isset($wrong['result']->hint),'Wrong rhythm needs a friendly hint.');
        send($db,$reader,['cmd'=>'music','id'=>'rhythm','stage'=>2,'answer'=>3]);
        near_object($db,0,'music','shaker');
        $wrong=send($db,$a,['cmd'=>'music','id'=>'shaker','stage'=>3]);
        assert_that(isset($wrong['result']->hint),'Third instrument advanced the sequence.');
        near_object($db,0,'music','drum');
        send($db,$a,['cmd'=>'music','id'=>'drum','stage'=>3]);
        near_object($db,0,'music','bell');
        $final=['cmd'=>'music','id'=>'bell','stage'=>4];
        if($solo) send($db,$a,$final);
        else {
            near_object($db,1,'music','bell');
            assert_that(race($db,$path,[[$a,actor_request($db,$a,$final)],[$b,actor_request($db,$b,$final)]])===['ok','rejected'],
                'Concurrent final submissions both succeeded.');
        }
        $music=public_state($db,$a)['music'];
        assert_that($music['stage']===5 && $music['stamp']===true && $music['performances']===($solo?1:2) &&
            $music['finder']==='Explorer '.$i && $music['drummer']===$music['finder'],'Music quest state or attribution is incorrect.');
    };
    $finish(true);
    assert_that(read_table($db)['step']===7,'Music changed the main quest.');
    send($db,$a,['cmd'=>'restart']);
    $s=read_table($db);
    assert_that($s['music']['stage']===0 && $s['music']['stamp'] && $s['step']===0 && $s['players'][0]['medals']===1,
        'Replay lost the stamp or campaign rewards.');
    $finish(false);
    echo "PASS solo and shared music quest, hints, story replay and concurrent single stamp award\n";

    // Replace only the disposable test save with a baseline-shaped fixture.
    $t=read_table($db);
    unset($t['schema'],$t['music'],$t['discoveries'],$t['lantern'],$t['briarwood']);
    $t['step']=4;$t['round']=9;$t['players'][0]['x']=21;$t['players'][0]['y']=18;
    $t['players'][1]['x']=-1;$t['players'][1]['y']=-1;
    $t['extras']=[['id'=>'gm0','kind'=>'wild','s'=>4,'x'=>23,'y'=>18,'label'=>'Pip']];
    $t['check']=['key'=>'test-roll','target'=>5,'ids'=>[0,1],'rolls'=>[0=>3],'text'=>'Legacy roll'];
    $t['players'][0]['met']=['w2'];$t['players'][0]['team'][]=7;$t['players'][0]['lead']=7;
    $t['players'][0]['battle']=['id'=>'gm0','s'=>4,'hp'=>3,'max'=>5,'damage'=>1,'turn'=>2,'prompt'=>'3 − 1','token'=>'old-turn'];
    foreach($t['players'] as &$p){unset($p['map'],$p['loc'],$p['firstMeetings']);}unset($p);
    write_table($db,$t);
    $oldKey=$t['players'][0]['key'];
    $s=public_state($db,$oldKey);
    assert_that(isset($s['discoveries'],$s['lantern'],$s['briarwood'],$s['players'][0]['firstMeetings']),'Recent legacy poll missed schema 4.');
    assert_that($s['players'][0]['battle']['token']==='old-turn','Legacy session or active duel invalidated.');
    $migrated=read_table($db);
    $db=null; $db=database($path);
    $again=read_table($db);
    assert_that(!upgrade_table($again,$w) && $again===$migrated,'Upgrade was not repeatable on reopen.');
    $a=sign_in($db,0,false);$s=public_state($db,$a);
    assert_that($s['players'][0]['battle']['map']===$out && $s['players'][0]['x']===21 &&
        $s['players'][1]['map']===$out && walkable($w['maps'][$out],$s['players'][1]['x'],$s['players'][1]['y']),
        'Legacy location or recovery changed.');
    assert_that($s['step']===4 && $s['code']===$t['code'] && $s['round']===9 && $s['extras'][0]['map']===$out &&
        (array)$s['check']['rolls']===[3],'Campaign, table code, encounter or roll lost during upgrade.');
    foreach(['coins','berries','medals','team','lead','met'] as $field){
        assert_that($s['players'][0][$field]===$t['players'][0][$field],'Upgrade changed '.$field);
    }
    $again=read_table($db);$again['players'][1]['map']='missing-room';write_table($db,$again);
    $b=sign_in($db,1,false);$s=public_state($db,$b);
    assert_that($s['players'][1]['map']===$out && [$s['players'][1]['x'],$s['players'][1]['y']]===$w['spawns'][1],
        'Unknown room did not recover to the outdoor spawn.');
    echo "PASS legacy SQLite upgrade, retained progress, catches and battle, PIN and map recovery\n";
    require __DIR__.'/lantern-cases.php';
    require __DIR__.'/briarwood-cases.php';
} finally {
    $db=null;
    unlink($path);
    if(is_file($path.'.references.sqlite3'))unlink($path.'.references.sqlite3');
}
