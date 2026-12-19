<?php
declare(strict_types=1);

function lantern_state(): array {
    return ['stage'=>0,'namedBy'=>null,'litBy'=>null,'stamp'=>false,'dedication'=>null,'chooser'=>null];
}
function initial_discoveries(): array {
    return ['ticket'=>false,'lanternfen'=>false,'reedcross'=>false,'briarwoodRumor'=>false,'briarwood'=>false];
}
function learn_ticket(array &$t): void {
    if($t['discoveries']['ticket']) return;
    $t['discoveries']['ticket']=true;
    $t['lantern']['stage']=1;
    record_event($t,'The Bell Ferry ticket has a blank where the landing’s name should be.');
}
function lantern_action(array &$t,array $p,array $o,array $a): array {
    $lantern=&$t['lantern'];
    $answer=$a['answer'] ?? null;
    if($o['id']==='ferry' && $answer==='ticket'){
        learn_ticket($t);
        return [];
    }
    $stage=$lantern['stage'];
    need(($a['stage'] ?? null)===$stage,'The party has a new lantern clue. Check your journal.');
    if($o['kind']==='lamps' && $stage===4){
        if($answer!==3) return ['hint'=>'Keep the first two lit. Add three more.'];
        return ['message'=>'Five lights! You lit the way again.'];
    }
    if($stage===1 && $o['kind']==='marsh_sign' && $answer==='read'){
        if($o['id']!=='net_sign') return ['hint'=>'Nella said to look for the sign by the net. Find the mesh on its frame.'];
        $t['discoveries']['reedcross']=true;
        $lantern['namedBy']=$p['name'];
        $message=$p['name'].' restored the name Reedcross. The signs on both shores remember it!';
    } elseif($stage===2 && $o['kind']==='lamps'){
        if($answer!==3) return ['hint'=>'Two lights are already on. Count the three empty lamps.'];
        $lantern['litBy']=$p['name'];
        $message=$p['name'].' lit the last three lamps. The way home is bright!';
    } elseif($stage===3 && $o['kind']==='lamps'){
        need(in_array($answer,['nest','boat'],true),'Choose the nest or the night boat.');
        $lantern['dedication']=$answer;
        $lantern['chooser']=$p['name'];
        $lantern['stamp']=true;
        $message=$p['name'].' lit the '.($answer==='nest'?'snail nest':'night boat').'. The lantern path is open and the table earned its Lanternfen stamp!';
    } else {
        throw new GameError('Find the next lantern clue in your journal.');
    }
    $lantern['stage']++;
    record_event($t,$message);
    return ['message'=>$message];
}
function remember_friend(array &$p,array $w,int $s,string $kind,string $map,?string $stop=null,bool $late=false): void {
    $key=$w['catalog'][$s]['key'];
    $p['firstMeetings'][$key] ??= ['kind'=>$kind,'map'=>$map,'stop'=>$stop,'late'=>$late];
}
