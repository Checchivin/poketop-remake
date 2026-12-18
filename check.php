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
    if(count($w['objects'])<16) throw new RuntimeException('Copy the complete world.json file.');
    $checks[]='Map and encounter data loaded.';
    $file=save_file();
    $real=database($file);
    $saved=read_table($real);
    // Confirm write access, then discard the test table inside this transaction.
    $real->exec('BEGIN IMMEDIATE');
    try{
        $real->exec('CREATE TABLE poketop_write_probe (n INTEGER)');
        $real->exec('INSERT INTO poketop_write_probe VALUES (1)');
    } finally { $real->exec('ROLLBACK'); }
    $checks[]='SQLite save folder is writable. Saved players: '.count($saved['players']).'.';
    $db=database(':memory:');
    $login=['cmd'=>'login','create'=>true,'skin'=>0,'s'=>2,'pin'=>'0000'];
    $a=play_request($db,$w,$login+['name'=>'Test A'],'');
    $b=play_request($db,$w,$login+['name'=>'Test B','code'=>$a['state']['code']],'');
    play_request($db,$w,['cmd'=>'move','from'=>[20,18],'dir'=>'E','round'=>1],$a['key']);
    $mirror=play_request($db,$w,['cmd'=>'state'],$b['key'])['state'];
    if($mirror['players'][0]['x']!==21 || $mirror['players'][1]['x']!==22 || isset($mirror['code'])){
        throw new RuntimeException('The two-player check failed.');
    }
    $checks[]='Two test players shared movement in a temporary game.';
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
