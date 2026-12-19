<?php
declare(strict_types=1);

const SAVE_SCHEMA = 4;
const TILE_UNLOCKS = ['g'=>'lantern','a'=>'briarwood_arch','b'=>'briarwood_bridge'];

function travel_unlocks(array $t): array {
    return ['lantern'=>!empty($t['lantern']['stamp']),
        'briarwood_arch'=>!empty($t['briarwood']['stamp']),
        'briarwood_bridge'=>!empty($t['briarwood']['stamp']) && $t['briarwood']['choice']==='stream'];
}

function music_state(bool $stamp = false, int $performances = 0): array {
    return ['stage'=>0, 'finder'=>null, 'drummer'=>null, 'stamp'=>$stamp, 'performances'=>$performances];
}

function walkable(array $map, int $x, int $y, array $unlocks = []): bool {
    $tile=$x>=0 && $y>=0?($map['grid'][$y][$x] ?? '#'):'#';
    $condition=TILE_UNLOCKS[$tile] ?? null;
    return str_contains('.,-=res+',$tile) || ($condition!==null && !empty($unlocks[$condition]));
}
function nearby(array $p, array $o): bool {
    return max(abs($p['x']-$o['x']),abs($p['y']-$o['y']))<=1;
}
function reachable(array $map, array $start, array $unlocks = []): array {
    $queue=[$start];
    $seen=[implode(',', $start)=>true];
    for($i=0;$i<count($queue);$i++){
        [$x,$y]=$queue[$i];
        foreach([[0,-1],[1,0],[0,1],[-1,0]] as [$dx,$dy]){
            $nx=$x+$dx; $ny=$y+$dy;
            if(isset($seen["$nx,$ny"]) || !walkable($map,$nx,$ny,$unlocks)) continue;
            $seen["$nx,$ny"]=true;
            $queue[]=[$nx,$ny];
        }
    }
    return $queue;
}
function map_objects(array $w, array $t, string $id): array {
    return array_merge($w['maps'][$id]['objects'], $w['maps'][$id]['doors'],
        array_values(array_filter($t['extras'], static fn($o) => $o['map']===$id)));
}
function place(array &$p, string $map, array $tile, string $face): void {
    $p['map']=$map;
    [$p['x'],$p['y']]=$tile;
    $p['face']=$face;
    $p['loc']=($p['loc'] ?? 0)+1;
    unset($p['_moved']);
}
function needs_upgrade(array $t): bool {
    $schema=$t['schema'] ?? 0;
    need(is_int($schema) && $schema<=SAVE_SCHEMA,'This save needs a newer Poketop release.',503);
    if($schema!==SAVE_SCHEMA || !isset($t['discoveries'],$t['lantern'],$t['music'],$t['briarwood']) ||
        array_diff_key(initial_discoveries(),$t['discoveries'])) return true;
    foreach($t['players'] as $p){
        if(!isset($p['map'],$p['loc'],$p['firstMeetings'])) return true;
    }
    return false;
}
function upgrade_table(array &$t, array $w): bool {
    $changed=needs_upgrade($t);
    $outside=$w['outdoors'];
    $t['schema']=SAVE_SCHEMA;
    $t['music']=$t['music'] ?? music_state();
    $t['discoveries']=($t['discoveries'] ?? [])+initial_discoveries();
    $t['lantern']=$t['lantern'] ?? lantern_state();
    $t['briarwood']=$t['briarwood'] ?? briarwood_state();
    $unlocks=travel_unlocks($t);
    foreach($t['players'] as $i=>&$p){
        $map=$p['map'] ?? $outside;
        $p['map']=$map;
        $p['loc']=$p['loc'] ?? 0;
        $p['firstMeetings']=$p['firstMeetings'] ?? [];
        if(!is_string($map) || !isset($w['maps'][$map])){
            place($p,$outside,$w['spawns'][$i],'S');
            $changed=true;
        } elseif(!walkable($w['maps'][$map],$p['x'],$p['y'],$unlocks)){
            $start=$map===$outside?$w['spawns'][$i]:$w['maps'][$map]['entry'];
            $closest=$start;
            $best=PHP_INT_MAX;
            foreach(reachable($w['maps'][$map],$start,$unlocks) as [$x,$y]){
                $distance=abs($p['x']-$x)+abs($p['y']-$y);
                if($distance<$best){ $closest=[$x,$y]; $best=$distance; }
            }
            place($p,$map,$closest,$p['face']);
            $changed=true;
        }
        if(isset($p['battle']) && !isset($p['battle']['map'])){
            $p['battle']['map']=$p['map'];
            $changed=true;
        } elseif(isset($p['battle']) && $p['battle']['map']!==$p['map']){
            // A repaired location carries the already-started duel with the explorer.
            $p['battle']['map']=$p['map'];
            $changed=true;
        }
    }
    unset($p);
    foreach($t['extras'] as &$o){
        if(!isset($o['map'])){ $o['map']=$outside; $changed=true; }
    }
    unset($o);
    return $changed;
}
function local_action(array $t, array $p, array $a): void {
    need(($a['round'] ?? null)===$t['round'] && ($a['map'] ?? null)===$p['map'] &&
        ($a['loc'] ?? null)===$p['loc'] && ($a['from'] ?? null)===[$p['x'],$p['y']],
        'Your previous action has ended. Try again from here.');
}
function exit_usable(array $exit,array $t): bool {
    return !isset($exit['unlock']) || !empty(travel_unlocks($t)[$exit['unlock']]);
}
function cross_exit(array &$t,array &$p,array $exit,array $a,array $w): array {
    need($exit['kind']==='door' && !array_diff_key($a,array_flip(['cmd','id','round','map','loc','from'])),
        'Choose a known doorway.');
    need(exit_usable($exit,$t),($exit['unlock'] ?? '')==='lantern'?
        'The lantern path is still dark. Follow the main plank trail.':'This path is still closed. Follow the main trail.');
    [$x,$y]=$exit['land'];
    need(walkable($w['maps'][$exit['to']],$x,$y,travel_unlocks($t)),'The doorway is blocked.');
    if($exit['mode']==='ferry') learn_ticket($t);
    $region=$w['regions'][$w['maps'][$exit['to']]['region']];
    if(isset($region['discovery']) && empty($t['discoveries'][$region['discovery']])){
        $t['discoveries'][$region['discovery']]=true;
        if($region['id']==='briarwood')$t['discoveries']['briarwoodRumor']=true;
        record_event($t,$p['name'].' reached '.$region['name'].'. The atlas marks a new place!');
    }
    place($p,$exit['to'],$exit['land'],$exit['face']);
    return [];
}

function music_action(array &$t, array $p, array $o, array $a): array {
    $music=&$t['music'];
    $stage=$music['stage'];
    need(($a['stage'] ?? null)===$stage,'The band has moved on. Check your journal.');
    $answer=$a['answer'] ?? null;
    $message='';
    if($o['kind']==='leader' && $stage===0){
        $message='The band asked the party to look for a red leaf book.';
    } elseif($o['kind']==='books' && $stage===1){
        if($answer!=='red-leaf') return ['hint'=>'Look for the book with the words Red Leaf and the leaf symbol.'];
        $music['finder']=$p['name'];
        $message=$p['name'].' found the band’s clue. Tap the drum. Then ring the bell.';
    } elseif($o['kind']==='rhythm' && $stage===2){
        if($answer!==3) return ['hint'=>'Two beats are ready. Add three more to make five.'];
        $music['drummer']=$p['name'];
        $message=$p['name'].' finished the five-beat rhythm.';
    } elseif($o['kind']==='instrument' && $stage===3){
        if($o['id']!=='drum') return ['hint'=>'Check the first line of the clue. Tap the drum.'];
        $message=$p['name'].' tapped the drum. Ring the bell next!';
    } elseif($o['kind']==='instrument' && $stage===4){
        if($o['id']!=='bell') return ['hint'=>'The drum is ready. Ring the bell next.'];
        $music['stamp']=true;
        $music['performances']++;
        $message=$p['name'].' rang the bell. The Mossbank band is playing!';
    } else {
        throw new GameError('Check the next step in your journal.');
    }
    $music['stage']++;
    record_event($t,$message);
    return ['message'=>$message];
}
