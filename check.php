<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
if(!in_array($_SERVER['REMOTE_ADDR'] ?? '',['127.0.0.1','::1','::ffff:127.0.0.1'],true)){
    http_response_code(403);
    exit('Open this check on the host computer using localhost.');
}
$checks=[];
$error='';
try{
    if(PHP_VERSION_ID<80000) throw new RuntimeException('Please use XAMPP with PHP 8.0 or newer.');
    $checks[]='PHP '.PHP_VERSION.' is responding.';
    require_once __DIR__.'/storage.php';
    $w=game_world();
    $maps=['mossbank','lodge','music','pantry','boats','library','workshop','reedcross','boardwalk','lamphut','foxglove','ferntrail','driftgrove'];
    if(count($w['maps'])!==count($maps) || array_diff($maps,array_keys($w['maps'])) || count($w['spawns'])!==8 ||
        count($w['regions'])!==3 || count($w['species'])!==11){
        throw new RuntimeException('Copy the complete Bellwater world files.');
    }
    $checks[]='Thirteen maps, eight starts and paired exits loaded.';
    $checks[]=function_exists('curl_init')?'PHP cURL is available for optional reference lookups.':
        'PHP cURL is unavailable for optional reference lookups. The game and saved comparisons still work.';
    $file=save_file();
    $dir=dirname($file);
    if(!is_dir($dir)){
        while(!is_dir($dir) && dirname($dir)!==$dir) $dir=dirname($dir);
    }
    if(!is_writable($dir) || (file_exists($file) && !is_writable($file))){
        throw new RuntimeException('Apache needs write access to the save folder and file. See the README.');
    }
    $checks[]='The configured save path has write access.';
    $db=database(':memory:');
    $login=['cmd'=>'login','create'=>true,'skin'=>0,'s'=>2,'pin'=>'0000'];
    $a=play_request($db,$login+['name'=>'Test A'],'');
    $b=play_request($db,$login+['name'=>'Test B','code'=>$a['state']['code']],'');
    $send=function(array $action) use($db,&$a): void {
        $s=$a['state']; $p=$s['players'][0];
        $a['state']=play_request($db,$action+['map'=>$p['map'],'loc'=>$p['loc'],
            'round'=>$s['round'],'from'=>[$p['x'],$p['y']]],$a['key'])['state'];
    };
    foreach(str_split('WWWNN') as $dir){
        $send(['cmd'=>'move','dir'=>$dir]);
        usleep(80000);
    }
    $send(['cmd'=>'door','id'=>'enter_lodge']);
    $send(['cmd'=>'move','dir'=>'S']);
    $mirror=play_request($db,['cmd'=>'state'],$b['key'])['state'];
    if($mirror['players'][0]['map']!=='lodge' || $mirror['players'][0]['y']!==7 ||
       $mirror['players'][1]['map']!==$w['outdoors'] || $mirror['players'][1]['x']!==22 || isset($mirror['code'])){
        throw new RuntimeException('The independent travel check failed.');
    }
    $send(['cmd'=>'door','id'=>'exit_lodge']);
    $send(['cmd'=>'move','dir'=>'E']);
    if($a['state']['players'][0]['map']!==$w['outdoors'] || $a['state']['players'][0]['x']!==18){
        throw new RuntimeException('The return trip check failed.');
    }
    $checks[]='One test explorer entered Scout Lodge, walked inside and returned. The other stayed outside.';
    $temporary=read_table($db);
    place($temporary['players'][0],'mossbank',[36,27],'E');
    write_table($db,$temporary);
    $a['state']=play_request($db,['cmd'=>'state'],$a['key'])['state'];
    $send(['cmd'=>'door','id'=>'bell_ferry']);
    $mirror=play_request($db,['cmd'=>'state'],$b['key'])['state'];
    if($mirror['players'][0]['map']!=='reedcross' || $mirror['players'][1]['map']!=='mossbank' ||
       !$mirror['discoveries']['lanternfen'] || $mirror['step']!==0){
        throw new RuntimeException('The independent Bell Ferry check failed.');
    }
    $checks[]='One test explorer sailed to Lanternfen. The other stayed in Mossbank.';
    $temporary=read_table($db);
    place($temporary['players'][0],'mossbank',[4,18],'W');
    write_table($db,$temporary);
    $a['state']=play_request($db,['cmd'=>'state'],$a['key'])['state'];
    $send(['cmd'=>'door','id'=>'foxglove_lane']);
    $mirror=play_request($db,['cmd'=>'state'],$b['key'])['state'];
    if($mirror['players'][0]['map']!=='foxglove' || $mirror['players'][1]['map']!=='mossbank' ||
       !$mirror['discoveries']['briarwood']){
        throw new RuntimeException('The independent Foxglove Lane check failed.');
    }
    $checks[]='One test explorer walked to Briarwood. The other stayed in Mossbank.';
} catch(Throwable $e) {
    $error=$e->getMessage();
}
function safe_text(string $s): string { return htmlspecialchars($s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8'); }
?>
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Poketop • Local check</title>
<style>
body{font:17px/1.55 system-ui,sans-serif;background:#e5efdc;color:#193b38;margin:0}
main{background:#fffbed;max-width:34rem;margin:6vh auto;padding:1.6rem;border:3px solid #193b38;border-radius:18px}
h1{font-size:1.55rem;margin:0}p{overflow-wrap:anywhere}a{padding:.7rem 1rem;border-radius:10px;display:inline-block;background:#186655;color:white;text-decoration:none}
small{display:block;overflow-wrap:anywhere;margin-bottom:1.4em}.bad{color:#9b341e}
</style>
<main>
<h1>Poketop · <?= $error===''?'Ready to play':'Check your setup' ?></h1>
<?php foreach($checks as $line): ?><p>✓ <?= safe_text($line) ?></p><?php endforeach; ?>
<?php if($error!==''): ?><p class="bad"><?= safe_text($error) ?></p><?php endif; ?>
<?php if(isset($file)): ?><small>Save file<br><?= safe_text($file) ?></small><?php endif; ?>
<a href="./">Open the game</a>
</main>
</html>
