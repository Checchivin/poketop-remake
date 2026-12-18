<?php
declare(strict_types=1);

// Mossbank Valley. A single request owns its snapshot until the transaction ends.
final class GameError extends RuntimeException {}
function need($condition, string $message, int $code = 409): void {
    if (!$condition) throw new GameError($message, $code);
}
function bounded($n, int $lo, int $hi): int {
    need(is_int($n) && $n >= $lo && $n <= $hi, 'Pick a number in range.');
    return $n;
}
function words($v, int $limit): string {
    need(is_string($v), 'Enter some text.');
    preg_match('/^.{0,'.$limit.'}/us',trim($v),$m);
    return $m[0] ?? '';
}
function initial_table(): array {
    return ['code'=>strtoupper(bin2hex(random_bytes(2))), 'players'=>[], 'step'=>0,
            'paused'=>false,'events'=>[], 'extras'=>[], 'round'=>1, 'gmNote'=>'',
            'level'=>5, 'revision'=>0, 'check'=>null];
}
function record_event(array &$t, string $line): void {
    $t['events'][]=$line;
    $t['events']=array_slice($t['events'],-32);
}
function walkable(array $w, int $x, int $y): bool {
    return $x>=0 && $y>=0 && isset($w['grid'][$y][$x]) && strpos('.,-=',$w['grid'][$y][$x])!==false;
}
function online(array $p, float $now): bool {
    return $now-($p['_last'] ?? 0)<10;
}
function pin_hash(string $pin,string $salt): string {
    // Matches the original alpha save format, including the ASCII salt.
    return hash_pbkdf2('sha256',$pin,$salt,150000,64);
}
function login_player(array &$t, array $a, array $w): int {
    $name=trim($a['name'] ?? '');
    $pin=$a['pin'] ?? '';
    need(preg_match("/^[\\p{L}\\p{N}_ '-]{1,16}$/uD",$name),'Use 1–16 letters, spaces or numbers.');
    need(is_string($pin) && preg_match('/^[0-9]{4}$/D',$pin),'Enter a four-digit PIN.');
    $uid=null;
    foreach($t['players'] as $i=>$other){
        if(preg_match('/^'.preg_quote($other['name'],'/').'$/iuD',$name)){ $uid=$i; break; }
    }
    if(($a['create'] ?? false)===true){
        need($uid===null,'That name is taken. Sign in or choose a different name.');
        $uid=count($t['players']);
        need($uid<count($w['spawns']),'All eight player slots are full.');
        need(!$uid || strtoupper(trim($a['code'] ?? ''))===$t['code'],'Ask your guide for the four-character table code.');
        [$x,$y]=$w['spawns'][$uid];
        $s=bounded($a['s'] ?? null,0,2);
        $skin=bounded($a['skin'] ?? null,0,5);
        $salt=bin2hex(random_bytes(12));
        $team=[$s];
        foreach([3=>3,5=>4,7=>8] as $k=>$id) if($t['step']>=$k) $team[]=$id;
        $t['players'][]=['id'=>$uid,'name'=>$name,'salt'=>$salt,'digest'=>pin_hash($pin,$salt),
            'skin'=>$skin,'lead'=>$s,'x'=>$x,'y'=>$y,'face'=>'S','team'=>$team,
            'coins'=>5,'berries'=>2,'medals'=>0,'met'=>[],'battle'=>null];
        record_event($t,$name.' joined the adventure.');
    } else {
        $p=$t['players'][$uid] ?? null;
        need($p && hash_equals($p['digest'],pin_hash($pin,$p['salt'])),'Check your player name and PIN.');
    }
    $t['players'][$uid]['key']=bin2hex(random_bytes(24));
    return $uid;
}
function snapshot(array $t, int $uid, float $now): array {
    $output=$t;
    $output['me']=$uid;
    if($uid!==0) unset($output['code']);
    $output['players']=[];
    foreach($t['players'] as $player){
        // Build a whitelist projection so private fields cannot escape via references.
        $keys=['id','name','skin','lead','face','x','y','medals'];
        if($player['id']===$uid) $keys=array_merge($keys,['team','met','battle','coins','berries']);
        $q=array_intersect_key($player,array_flip($keys));
        $q['online']=online($player,$now);
        $output['players'][]=$q;
    }
    if($output['check']!==null) $output['check']['rolls']=(object)$output['check']['rolls'];
    return $output;
}
function spawn_friend(array &$t,array $w,int $s): void {
    $p=$t['players'][0];
    $used=[];
    foreach(array_merge($w['objects'],$t['extras'],$t['players']) as $o) $used[$o['x'].','.$o['y']]=true;
    if(count($t['extras'])<20){
        foreach([2,3,1,4] as $r) for($dy=-$r;$dy<=$r;$dy++) for($dx=-$r;$dx<=$r;$dx++){
            $x=$p['x']+$dx; $y=$p['y']+$dy;
            if(max(abs($dx),abs($dy))!==$r || !walkable($w,$x,$y) || isset($used["$x,$y"])) continue;
            $t['extras'][]=['id'=>'gm'.count($t['extras']),'kind'=>'wild','s'=>$s,'x'=>$x,'y'=>$y,'label'=>$w['species'][$s][0]];
            record_event($t,$w['species'][$s][0].' appeared near the guide!');
            return;
        }
    }
    throw new GameError('No more space. Start a new outing to clear extra encounters.',409);
}
function guide_action(array &$t, array $a,array $w,float $now): array {
    switch($a['cmd']){
        case 'startCheck':
            need(!$t['check'],'Finish the current group roll first.');
            $text=words($a['text'] ?? '',90);
            need($text!=='','Write a challenge first.');
            $ids=[];
            foreach($t['players'] as $q) if(online($q,$now)) $ids[]=$q['id'];
            $target=bounded($a['target'] ?? null,1,6*count($ids));
            $t['check']=['text'=>$text,'ids'=>$ids,'target'=>$target,'rolls'=>[],'key'=>bin2hex(random_bytes(5))];
            record_event($t,"Group roll • $text Goal: $target.");
            break;
        case 'endCheck':
            need($t['check'],'That roll already ended.');
            $t['check']=null;
            record_event($t,'The group roll ended.');
            break;
        case 'pause':
            $t['paused']=!$t['paused'];
            record_event($t,$t['paused']?'The guide paused the game.':'Back to the trail!');
            break;
        case 'guide':
            $t['gmNote']=words($a['text'] ?? '',160);
            if($t['gmNote']!=='') record_event($t,'Guide • '.$t['gmNote']);
            break;
        case 'level':
            need(in_array($a['value'] ?? null,[5,10],true),'Choose a difficulty.');
            $t['level']=$a['value'];
            break;
        case 'gather':
        case 'restart':
            $restart=$a['cmd']==='restart';
            if($restart){
                $t['step']=0; $t['check']=null; $t['extras']=[]; $t['gmNote']=''; $t['paused']=false;
            }
            foreach($t['players'] as $i=>$q){
                [$t['players'][$i]['x'],$t['players'][$i]['y']]=$w['spawns'][$i];
                $t['players'][$i]['battle']=null;
                if($restart) $t['players'][$i]['met']=[];
            }
            $t['round']++;
            record_event($t,$restart?'A new outing begins. Your friends and supplies came along.':'Everyone gathered at camp.');
            break;
        case 'grant':
            foreach($t['players'] as $i=>$q) $t['players'][$i]['berries']++;
            record_event($t,'The guide gave everyone a berry.');
            break;
        case 'spawn':
            spawn_friend($t,$w,bounded($a['s'] ?? null,0,count($w['species'])-1));
            break;
    }
    return [];
}
function next_turn(array &$b,int $level): void {
    $b['damage']=min($b['hp'],$level===5?1:2);
    $b['prompt']=$b['hp'].' − '.$b['damage'];
    $b['token']=bin2hex(random_bytes(5));
}
function duel(array &$t,array &$p,array $a,array $w): array {
    $b=$p['battle'];
    need($b && $b['token']===($a['token'] ?? null),'That turn has ended.');
    $result=[];
    switch($a['choice'] ?? ''){
        case 'leave': $p['battle']=null; return [];
        case 'tap':
            if(($a['answer'] ?? null)!==$b['hp']-$b['damage']) return ['hint'=>'Try counting back on the dots. No turn lost!'];
            $b['hp']-=$b['damage']; break;
        case 'berry':
            need($p['berries']>0,'You are out of berries.');
            $p['berries']--; $b['hp']-=3; break;
        case 'roll':
            $result['die']=random_int(1,6);
            $b['hp']-=($result['die']>=4?2:1); break;
        default: throw new GameError('Choose a move.',409);
    }
    if($b['hp']<=0){
        $s=$b['s']; $p['coins']+=3;
        if(!in_array($s,$p['team'],true)) $p['team'][]=$s;
        $p['met'][]=$b['id']; $p['battle']=null;
        record_event($t,$p['name'].' befriended '.$w['species'][$s][0].' and found 3 coins!');
        $result['friend']=$s;
    } else {
        $b['turn']++;
        next_turn($b,$t['level']);
        $p['battle']=$b;
    }
    return $result;
}
function quest_step(array &$t,int $uid,array $a,array $w): array {
    $k=$t['step'];
    need($k===($a['step'] ?? null) && $t['round']===($a['round'] ?? null) && $w['quests'][$k][2]===$a['id'],'The party has moved on.');
    $v=$a['answer'] ?? null;
    $result=[];
    switch($k){
        case 0: $line='heard the bell is missing. Look by the red log!'; break;
        case 1:
            need(in_array($v,['Dig','Sing','My idea'],true),'Choose a plan.');
            $n=random_int(1,6); $result['die']=$n;
            $line="tried “$v” and rolled $n + 1. ".($n>=3?'The bell is free!':'The pup helped. Everyone got muddy!');
            break;
        case 2:
            if($v!==3)return ['hint'=>'Two beats are lit. Tap three more to make five.'];
            $line='rang the bell! Bongo joined the whole party.'; break;
        case 3:
            if($v!=='reed')return ['hint'=>'A reed is a tall plant by the water. Find the word reed.'];
            $line='learned a song from Pip. Take it to the ferry.'; break;
        case 4:
            if(!is_int($v) || $v<3 || $v>5)return ['hint'=>'Each boat holds five. Try four in each.'];
            $line="loaded $v and ".(8-$v).' crates. Pip came along!'; break;
        case 5:
            if($v!=='star')return ['hint'=>'Read the last word again. It starts with S.'];
            $line='lit the star. Head back to Scout Mae.'; break;
        case 6: $line='brought home the starlight. Everyone earned a medal!'; break;
        default:throw new GameError('The adventure is complete.',409);
    }
    $s=[2=>3,4=>4,6=>8][$k] ?? null;
    foreach($t['players'] as $i=>$q){
        if($s!==null){
            if(!in_array($s,$q['team'],true)) $t['players'][$i]['team'][]=$s;
            $t['players'][$i]['coins']+=2;
        }
        if($k===6) $t['players'][$i]['medals']++;
    }
    $t['step']++;
    $result['message']=$t['players'][$uid]['name'].' '.$line;
    record_event($t,$result['message']);
    return $result;
}
function action(array &$t, int $uid, array $a, array $w,float $now): array {
    $cmd=$a['cmd'];
    if(in_array($cmd,['pause','guide','gather','spawn','restart','level','grant','startCheck','endCheck'],true)){
        need($uid===0,'Only the guide can change this.');
        return guide_action($t,$a,$w,$now);
    }
    need(!$t['paused'],'The guide has paused play.');
    $p=&$t['players'][$uid];
    if($cmd==='groupRoll'){
        $c=&$t['check'];
        need($c && $c['key']===($a['key'] ?? null),'This group roll ended.');
        need(in_array($uid,$c['ids'],true),'You can join the next roll.');
        need(!isset($c['rolls'][$uid]),'You rolled already.');
        $n=random_int(1,6);
        $c['rolls'][$uid]=$n;
        record_event($t,$p['name']." rolled $n for the party.");
        if(count($c['rolls'])===count($c['ids'])){
            $total=array_sum($c['rolls']);
            $outcome=$total>=$c['target']?'A clean success!':'Success with a twist! Ask the guide what happens.';
            record_event($t,"The party rolled $total. $outcome");
        }
        return ['die'=>$n];
    }
    if($cmd==='die'){
        $n=random_int(1,6);
        record_event($t,$p['name']." rolled a $n.");
        return ['die'=>$n];
    }
    if($cmd==='partner'){
        $s=bounded($a['s'] ?? null,0,count($w['species'])-1);
        need(in_array($s,$p['team'],true),'Meet this friend first.');
        $p['lead']=$s;
        return [];
    }
    if($cmd==='duel') return duel($t,$p,$a,$w);
    need(!$p['battle'],'Finish your encounter first.');
    if($cmd==='move'){
        need($now-($p['_moved'] ?? 0)>.07,'Wait for the next step.');
        $d=$a['dir'] ?? '';
        $dirs=['N'=>[0,-1],'E'=>[1,0],'S'=>[0,1],'W'=>[-1,0]];
        need(isset($dirs[$d]),'Choose a direction.');
        need(($a['from'] ?? null)===[$p['x'],$p['y']] && ($a['round'] ?? null)===$t['round'],'Position updated.');
        $x=$p['x']+$dirs[$d][0]; $y=$p['y']+$dirs[$d][1];
        need(walkable($w,$x,$y),'The path is blocked.');
        $p['x']=$x; $p['y']=$y; $p['face']=$d; $p['_moved']=$now;
        return [];
    }
    $obj=null;
    foreach(array_merge($w['objects'],$t['extras']) as $o){
        if($o['id']===($a['id'] ?? null)){ $obj=$o; break; }
    }
    need($obj && max(abs($p['x']-$obj['x']),abs($p['y']-$obj['y']))<=1,'Walk closer first.');
    if($cmd==='quest') return quest_step($t,$uid,$a,$w);
    need($cmd==='visit','Choose a different action.');
    if($obj['kind']==='wild'){
        need(!in_array($obj['id'],$p['met'],true),'That friend is already on your team.');
        $b=['id'=>$obj['id'],'s'=>$obj['s'],'hp'=>$t['level'],'max'=>$t['level'],'turn'=>1];
        next_turn($b,$t['level']); $p['battle']=$b;
        return [];
    }
    if($obj['kind']==='well'){
        need($p['berries']<2,'Your bag already has two or more berries.');
        $p['berries']=2;
        return ['message'=>'You picked berries by the spring!'];
    }
    if($obj['kind']==='shop'){
        need($p['coins']>=2,'Earn coins by befriending wild creatures.');
        if(($a['answer'] ?? null)!==$p['coins']-2) return ['hint'=>'Count back two coins.'];
        $p['coins']-=2;
        $p['berries']+=2;
        return ['message'=>'Two berries went into your bag.'];
    }
    throw new GameError('Choose a different action.',409);
}
