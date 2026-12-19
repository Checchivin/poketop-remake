<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }

function launch_table(PDO $db): array {
    write_table($db,initial_table());
    return [sign_in($db,0),sign_in($db,1)];
}
function crossing(PDO $db,string $key,int $player,string $map,string $exit): array {
    near_object($db,$player,$map,$exit);
    return send($db,$key,['cmd'=>'door','id'=>$exit]);
}
function solve_crates(PDO $db,string $key,int $player): void {
    near_object($db,$player,'mossbank','ferry');
    $wrong=send($db,$key,['cmd'=>'quest','id'=>'ferry','step'=>4,'answer'=>6]);
    assert_that(isset($wrong['result']->hint),'Sol no longer hints on a wrong split.');
    send($db,$key,['cmd'=>'quest','id'=>'ferry','step'=>4,'answer'=>3]);
    assert_that(read_table($db)['step']===5,'Sol did not advance the existing ferry quest.');
}
foreach(['nest','boat','race'] as $dedication){
    [$a,$b]=launch_table($db);
    $solo=$dedication==='boat';
    $t=read_table($db);$t['step']=4;write_table($db,$t);
    at($db,1,'library',6,7);
    if(!$solo){
        solve_crates($db,$a,0);
        $s=public_state($db,$b);
        assert_that($s['players'][1]['firstMeetings']->pip['map']==='mossbank' &&
            $s['players'][1]['firstMeetings']->pip['stop']==='ferry','Gift credited to the recipient’s room.');
    }
    near_object($db,0,'mossbank','ferry');
    if(!$solo){
        send($db,$a,['cmd'=>'lantern','id'=>'ferry','answer'=>'ticket']);
        assert_that(read_table($db)['discoveries']['ticket'] && !read_table($db)['discoveries']['lanternfen'],
            'Reading a ticket should add only the rumor.');
        near_object($db,1,'mossbank','bell_ferry');
    }
    near_object($db,0,'mossbank','bell_ferry');
    $aDoor=actor_request($db,$a,['cmd'=>'door','id'=>'bell_ferry']);
    $s=public_state($db,$a);
    $oldStep=$s['step'];$oldCoins=$s['players'][0]['coins'];
    rejected($db,$a,$aDoor+['land'=>[1,2]],'known doorway');
    send($db,$a,['cmd'=>'pause']);
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'bell_ferry']),'paused');
    send($db,$a,['cmd'=>'pause']);
    $move=actor_request($db,$a,['cmd'=>'move','dir'=>'E']);
    $aDoor=actor_request($db,$a,['cmd'=>'door','id'=>'bell_ferry']);
    if($solo) play_request($db,$aDoor,$a);
    else{
        $bDoor=actor_request($db,$b,['cmd'=>'door','id'=>'bell_ferry']);
        assert_that(race($db,$path,[[$a,$aDoor],[$b,$bDoor]])===['ok','ok'],'Two ferry riders blocked each other.');
    }
    $s=public_state($db,$a);
    assert_that($s['players'][0]['map']==='reedcross' && $s['players'][1]['map']===($solo?'library':'reedcross') &&
        $s['step']===$oldStep && $s['players'][0]['coins']===$oldCoins && $s['discoveries']['ticket'] &&
        $s['discoveries']['lanternfen'],'Crossing moved the party, cost coins or advanced Sol.');
    rejected($db,$a,$aDoor,'previous action');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'bell_ferry']),'closer');
    near_object($db,0,'reedcross','light_to_walk');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'light_to_walk']),'still dark');
    at($db,0,'reedcross',25,15);
    rejected($db,$a,actor_request($db,$a,['cmd'=>'move','dir'=>'E']),'blocked');
    rejected($db,$a,actor_request($db,$a,['cmd'=>'lantern','id'=>'net_sign','stage'=>1,'answer'=>'read']),'closer');
    if($solo){
        crossing($db,$a,0,'reedcross','bell_return');
        at($db,0,'mossbank',...$move['from']);
        rejected($db,$a,$move,'previous action');
        solve_crates($db,$a,0);
        crossing($db,$a,0,'mossbank','bell_ferry');
    }
    $finder=$solo?$a:$b; $fid=$solo?0:1;
    near_object($db,$fid,'reedcross','bell_sign');
    $wrong=send($db,$finder,['cmd'=>'lantern','id'=>'bell_sign','stage'=>1,'answer'=>'read']);
    assert_that(isset($wrong['result']->hint) && read_table($db)['lantern']['stage']===1,'Wrong sign changed progress.');
    near_object($db,$fid,'reedcross','net_sign');
    send($db,$finder,['cmd'=>'lantern','id'=>'net_sign','stage'=>1,'answer'=>'read']);
    crossing($db,$a,0,'reedcross','plank_to_walk');
    if($solo){
        at($db,0,'boardwalk',11,12);
        send($db,$a,['cmd'=>'spawn','s'=>9]);
        assert_that(read_table($db)['extras'][0]['map']==='boardwalk','Marsh spawn was misplaced.');
        near_object($db,0,'boardwalk','wick');
        send($db,$a,['cmd'=>'visit','id'=>'wick']);
        rejected($db,$a,actor_request($db,$a,['cmd'=>'door','id'=>'enter_lamphut']),'encounter');
        while($battle=public_state($db,$a)['players'][0]['battle']){
            send($db,$a,['cmd'=>'duel','choice'=>'tap','answer'=>$battle['hp']-$battle['damage'],'token'=>$battle['token']]);
        }
        send($db,$a,['cmd'=>'partner','s'=>9]);
        assert_that(public_state($db,$a)['players'][0]['firstMeetings']->wick['map']==='boardwalk','Wick’s first meeting was lost.');
    }
    crossing($db,$a,0,'boardwalk','enter_lamphut');
    $a=sign_in($db,0,false);
    assert_that(public_state($db,$a)['players'][0]['map']==='lamphut','Hut sign-in lost the room.');
    send($db,$a,['cmd'=>'spawn','s'=>9]);
    $extras=read_table($db)['extras'];
    assert_that(end($extras)['map']==='lamphut','Hut spawn was misplaced.');
    send($db,$a,['cmd'=>'guide','text'=>'Watch the lights']);
    send($db,$a,['cmd'=>'startCheck','text'=>'Wave to the ferry','target'=>6]);
    $check=read_table($db)['check']['key'];
    foreach([$a,$b] as $key)send($db,$key,['cmd'=>'groupRoll','key'=>$check]);
    assert_that(count(read_table($db)['check']['rolls'])===2,'Cross-region roll lost a player.');
    near_object($db,0,'lamphut','lamps');
    $wrong=send($db,$a,['cmd'=>'lantern','id'=>'lamps','stage'=>2,'answer'=>2]);
    assert_that(isset($wrong['result']->hint) && read_table($db)['lantern']['stage']===2,'Wrong lamp count changed progress.');
    $solve=['cmd'=>'lantern','id'=>'lamps','stage'=>2,'answer'=>3];
    if($solo) send($db,$a,$solve);
    else{
        crossing($db,$b,1,'reedcross','plank_to_walk');crossing($db,$b,1,'boardwalk','enter_lamphut');
        near_object($db,1,'lamphut','lamps');
        assert_that(race($db,$path,[[$a,actor_request($db,$a,$solve)],[$b,actor_request($db,$b,$solve)]])===['ok','rejected'],
            'Two players recorded the same lamp puzzle.');
    }
    $choice=['cmd'=>'lantern','id'=>'lamps','stage'=>3,'answer'=>$dedication==='race'?'nest':$dedication];
    if($dedication!=='race') send($db,$a,$choice);
    else{
        $other=$choice; $other['answer']='boat';
        assert_that(race($db,$path,[[$a,actor_request($db,$a,$choice)],[$b,actor_request($db,$b,$other)]])===['ok','rejected'],
            'Conflicting dedications both succeeded.');
    }
    $l=read_table($db)['lantern'];
    assert_that($l['stage']===4 && $l['stamp'] && in_array($l['dedication'],['boat','nest'],true) &&
        ($dedication!=='race'?$l['dedication']===$dedication:$l['dedication']===($l['chooser']==='Explorer 0'?'nest':'boat')),'Ending or chooser is inconsistent.');
    assert_that(count(array_filter(read_table($db)['events'],fn($e)=>str_contains($e,'earned its Lanternfen stamp')))===1,'Stamp award repeated.');
    $practice=send($db,$a,['cmd'=>'lantern','id'=>'lamps','stage'=>4,'answer'=>3]);
    assert_that(isset($practice['result']->message) && read_table($db)['lantern']===$l,'Practice changed the ending.');
    $leave=actor_request($db,$a,['cmd'=>'door','id'=>'exit_lamphut']);
    crossing($db,$a,0,'lamphut','exit_lamphut');
    if(!$solo){
        near_object($db,0,'boardwalk','wick');
        send($db,$a,['cmd'=>'visit','id'=>'wick']);
        while($battle=public_state($db,$a)['players'][0]['battle']){
            send($db,$a,['cmd'=>'duel','choice'=>'tap','answer'=>$battle['hp']-$battle['damage'],'token'=>$battle['token']]);
        }
    }
    crossing($db,$a,0,'boardwalk','light_to_dock');
    crossing($db,$a,0,'reedcross','light_to_walk');
    $late=sign_in($db,2);$s=public_state($db,$late);
    assert_that($s['discoveries']['reedcross'] && $s['lantern']===$l && $s['players'][2]['firstMeetings']->pip['late'] &&
        !isset($s['players'][0]['firstMeetings']),'Late join lost discoveries or leaked personal data.');
    play_request($db,['cmd'=>'logout'],$b);
    send($db,$a,['cmd'=>'gather']);
    foreach(read_table($db)['players'] as $i=>$p) assert_that($p['map']==='mossbank' && [$p['x'],$p['y']]===$w['spawns'][$i],'Gather missed an explorer.');
    $history=read_table($db)['players'][0]['firstMeetings'];
    send($db,$a,['cmd'=>'restart']);
    $s=public_state($db,$a);
    assert_that($s['step']===0 && $s['lantern']===$l && (array)$s['players'][0]['firstMeetings']===$history &&
        exit_usable($doors['light_to_walk'],read_table($db)),'Replay lost the marsh or first-meeting history.');
    rejected($db,$a,$leave,'previous action');
}
echo "PASS both solo/cooperative lantern runs, crossings, races, Wick, shortcuts, late joins and replay\n";

[$a,$b]=launch_table($db);
$t=read_table($db);$t['schema']=2;$t['music']=music_state(true,3);$t['step']=6;
unset($t['discoveries'],$t['lantern']);
place($t['players'][0],'music',[6,7],'N');
place($t['players'][1],'missingroom',[0,0],'S');
$t['players'][0]['battle']=['id'=>'gm0','s'=>6,'hp'=>5,'max'=>5,'damage'=>1,'turn'=>1,'prompt'=>'5 − 1','token'=>'legacy','map'=>'music'];
foreach($t['players'] as &$p){unset($p['firstMeetings']);$p['_last']=microtime(true);}
unset($p);
write_table($db,$t);
$s=public_state($db,$a);
assert_that($s['players'][0]['map']==='music' && $s['players'][0]['x']===6 && $s['players'][0]['battle']['token']==='legacy' &&
    $s['players'][1]['map']==='mossbank' && $s['music']['stamp'] && $s['music']['performances']===3 &&
    $s['lantern']['stage']===0 && (array)$s['players'][0]['firstMeetings']===[],'Schema 2 fast poll lost saved data or invented history.');
$migrated=read_table($db);
$db=null;$db=database($path);
public_state($db,$a);
assert_that(read_table($db)===$migrated,'A second schema 2 migration changed the file data.');
echo "PASS schema 2 recent-session migration, cottage save, active duel and music performance history\n";

$unfinished=read_table($db);
$unfinished['discoveries']=['ticket'=>true,'lanternfen'=>true,'reedcross'=>true];
$unfinished['lantern']['stage']=2;$unfinished['lantern']['namedBy']='Explorer 1';
write_table($db,$unfinished);
send($db,$a,['cmd'=>'restart']);
assert_that(read_table($db)['lantern']===$unfinished['lantern'] &&
    read_table($db)['discoveries']===$unfinished['discoveries'],'Replay lost unfinished lantern clues.');
