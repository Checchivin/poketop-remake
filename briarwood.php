<?php
declare(strict_types=1);

function briarwood_state(): array {
    return ['stage'=>0,'stamp'=>false,'choice'=>null,'chooser'=>null];
}
function briarwood_outcome(array $story): string {
    return $story['chooser'].' chose '.($story['choice']==='stream'?'Stay by the stream':'Walk with the seasons').
        '. Pella has her boots, and the living arch is open.';
}
function briarwood_action(array &$t,array $p,array $o,array $a,array $w): array {
    $story=&$t['briarwood'];
    $kind=$o['kind'];
    $answer=$a['answer'] ?? null;
    $expected=$a['stage'] ?? null;
    $stage=$story['stage'];
    if($answer==='rumor' && ($kind==='briar_sign' || ($o['id']==='briar_letter' && $t['lantern']['stamp']))){
        need($expected===$stage,'A new clue is in your journal.');
        if($t['discoveries']['briarwoodRumor']) return [];
        $t['discoveries']['briarwoodRumor']=true;
        record_event($t,'The west road is open. Foxglove. Follow the bells.');
        return [];
    }
    $choice=$kind==='briar_choir' && in_array($answer,['stream','seasons'],true);
    if($stage===6 && $expected===5 && $choice){
        return ['message'=>briarwood_outcome($story),'ending'=>$story['choice']];
    }
    need($expected===$stage,'A new clue is in your journal.');
    if($stage===0 && $kind==='briar_pella' && $answer==='help'){
        $line=' carries Pella’s bell. Find the pressed leaf.';
    } elseif($stage===1 && $kind==='briar_leaf' && $answer==='read'){
        $line=' read the pressed leaf. Find the bell flower!';
    } elseif($stage===2 && $kind==='briar_plant' && $answer==='inspect'){
        if($o['plant']!=='bell') return ['hint'=>'Look for a flower with a hanging bell shape. Try the next plant.'];
        $line=' found the bell flower. Follow the path with more prints.';
    } elseif(($stage===3||$stage===6) && $kind==='briar_tracks'){
        $counts=[];
        foreach($w['maps'][$p['map']]['objects'] as $track){
            if($track['kind']==='briar_tracks')$counts[$track['trail']]=count($track['prints']);
        }
        arsort($counts);
        if(($a['path'] ?? null)!==array_key_first($counts)) return ['hint'=>'Pair one stump print with one stream print. Which path still has prints left?'];
        if($answer!==max($counts)-min($counts)) return ['hint'=>'Count the prints left without a partner. Then check again.'];
        if($stage===6) return ['message'=>'You matched the prints again. Well spotted!'];
        $line=' matched the tracks. The stream path has more prints. On to the grove!';
    } elseif(($stage===4||$stage===6) && $kind==='briar_choir' && !$choice){
        if($answer!=='bell' && $answer!==$w['regions']['briarwood']['song']){
            return ['hint'=>'Play the glowing petals in order, or ring Pella’s bell.'];
        }
        if($stage===6) return ['message'=>'The roots hummed along again.'];
        $line=' called to the roots. The Root Choir answered!';
    } elseif($stage===5 && $choice){
        $story['choice']=$answer;
        $story['chooser']=$p['name'];
        $story['stamp']=true;
        $story['stage']=6;
        $message=briarwood_outcome($story);
        record_event($t,$message.' The party earned its Briarwood stamp.');
        return ['message'=>$message,'ending'=>$answer];
    } else {
        throw new GameError('Find the next Briarwood clue in your journal.');
    }
    $story['stage']++;
    $message=$p['name'].$line;
    record_event($t,$message);
    return ['message'=>$message];
}
