<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }

function expect_world(bool $condition,string $message): void {
    if(!$condition)throw new RuntimeException($message);
}
function fixture_request(string $dir,string $save,string $entry='api.php'): array {
    $script= <<<'WORKER'
chdir(sys_get_temp_dir());
putenv('POKETOP_SAVE='.$argv[2]);
$_SERVER['REQUEST_METHOD']='GET';
$_SERVER['REMOTE_ADDR']='127.0.0.1';
$_GET['world']='1';
ob_start();
require $argv[1];
$body=ob_get_clean();
echo json_encode(['status'=>http_response_code() ?: 200,'body'=>$body],JSON_THROW_ON_ERROR);
WORKER;
    $cmd=[PHP_BINARY,'-d','display_errors=stderr','-d','error_log=','-r',$script,'--',$dir.'/'.$entry,$save];
    $proc=proc_open($cmd,[1=>['pipe','w'],2=>['pipe','w']],$pipes);
    expect_world(is_resource($proc),'Cannot start PHP.');
    $reply=stream_get_contents($pipes[1]);
    $log=stream_get_contents($pipes[2]);
    fclose($pipes[1]);fclose($pipes[2]);
    expect_world(proc_close($proc)===0 && $reply!=='','The fixture request crashed: '.$log);
    return json_decode($reply,true,512,JSON_THROW_ON_ERROR)+['log'=>$log];
}
function failed_world(string $dir,string $save,string $file,string $category): void {
    $reply=fixture_request($dir,$save);
    $error=json_decode($reply['body'],true,512,JSON_THROW_ON_ERROR);
    expect_world($reply['status']===503 && array_keys($error)===['error'] &&
        str_contains($error['error'],$category.' '.$file.'.'),'Unexpected world response: '.$reply['body']);
    expect_world(!str_contains($reply['body'],$dir) && !str_contains($reply['body'],'TypeError') &&
        !str_contains($reply['body'],'Stack trace') && !str_contains($reply['body'],'Warning'),
        'The world response exposed implementation details.');
    expect_world(str_contains($reply['log'],'Poketop world: '.$file),'No world-file detail in the log.');
}
function complete_world(string $dir,string $save,bool $started): void {
    $reply=fixture_request($dir,$save);
    $world=json_decode($reply['body'],true,512,JSON_THROW_ON_ERROR);
    expect_world($reply['status']===200 && $world['started']===$started && count($world['maps'])===13 &&
        count($world['spawns'])===8 && count($world['regions'])===3 && count($world['species'])===11,
        'The complete installation did not load all world data.');
}

$root=dirname(__DIR__);
require_once $root.'/storage.php';
$dir=sys_get_temp_dir().'/poketop-world-'.bin2hex(random_bytes(8));
expect_world(mkdir($dir,0700) && mkdir($dir.'/tiled',0700),'Cannot make disposable fixture.');
$existing=$dir.'/existing.sqlite3';
$fresh=$dir.'/fresh.sqlite3';
$files=['world.json','lanternfen.json','briarwood.json','tiled/fernbell.generated.json'];
try {
    foreach(array_merge($files,['api.php','check.php','storage.php','rules.php','locations.php','lantern.php','briarwood.php']) as $file){
        expect_world(copy($root.'/'.$file,$dir.'/'.$file),'Cannot copy '.$file);
    }
    $db=database($existing);
    play_request($db,['cmd'=>'login','create'=>true,'name'=>'Local Test','pin'=>'1234','skin'=>0,'s'=>0],'');
    $db=null;
    $original=hash_file('sha256',$existing);
    complete_world($dir,$existing,true);

    foreach(array_merge($files,['tiled']) as $name){
        $from=$dir.'/'.$name;
        rename($from,$from.'.held');
        try {
            $missing=$name==='tiled'?'tiled/fernbell.generated.json':$name;
            failed_world($dir,$existing,$missing,'Missing or inaccessible file');
            failed_world($dir,$fresh,$missing,'Missing or inaccessible file');
            expect_world(hash_file('sha256',$existing)===$original && !glob($fresh.'*'),
                'A failed world request changed a save.');
            $check=fixture_request($dir,$fresh,'check.php');
            expect_world(str_contains($check['body'],'Missing or inaccessible file '.$missing.'.') &&
                !str_contains($check['body'],$dir) && !glob($fresh.'*'),'The setup check hid the failure or opened a save.');
        } finally { rename($from.'.held',$from); }
    }
    echo "PASS each missing file and the missing tiled directory return a safe 503 before SQLite\n";

    $layout=$files[3];
    $contents=file_get_contents($dir.'/'.$layout);
    $badLayout=json_decode($contents,true,512,JSON_THROW_ON_ERROR);
    unset($badLayout['points']['grove_arrival']);
    $cases=[
        ['world.json','{','Malformed JSON in'],
        ['world.json','  ',"Empty file"],
        ['world.json','[]','Unexpected data in'],
        ['lanternfen.json','{"region":{},"maps":{}}','Unexpected data in'],
        [$layout,'{"grid":[],"points":{}}','Unexpected data in'],
        [$layout,json_encode($badLayout,JSON_THROW_ON_ERROR),'Unexpected data in'],
    ];
    $manifest=json_decode(file_get_contents($dir.'/world.json'),true,512,JSON_THROW_ON_ERROR);
    foreach(['/lanternfen.json','../lanternfen.json','file:///lanternfen.json','tiled/../lanternfen.json'] as $invalid){
        $manifest['regionFiles'][0]=$invalid;
        $cases[]=['world.json',json_encode($manifest,JSON_THROW_ON_ERROR),'Unexpected data in'];
    }
    foreach($cases as [$file,$bad,$category]){
        $path=$dir.'/'.$file;
        $good=file_get_contents($path);
        file_put_contents($path,$bad);
        try {
            failed_world($dir,$fresh,$file,$category);
            expect_world(!glob($fresh.'*'),'A bad file caused SQLite creation.');
        } finally { file_put_contents($path,$good); }
    }
    echo "PASS empty, malformed and wrong-shaped JSON and unsafe project paths\n";

    $path=$dir.'/'.$layout;
    if(chmod($path,0000)){
        clearstatcache(true,$path);
        try {
            if(is_readable($path)){
                echo "SKIP unreadable file (PHP can read mode 0000 under this account)\n";
            } else {
                failed_world($dir,$fresh,$layout,'Cannot read');
                expect_world(!glob($fresh.'*'),'An unreadable file caused SQLite creation.');
                echo "PASS unreadable file distinguished from missing or bad JSON\n";
            }
        } finally { chmod($path,0644); }
    } else {
        echo "SKIP unreadable file (permissions could not be changed on the fixture)\n";
    }

    complete_world($dir,$existing,true);
    expect_world(hash_file('sha256',$existing)===$original,'Startup rewrote the existing save.');
    complete_world($dir,$fresh,false);
    $check=fixture_request($dir,$fresh,'check.php');
    expect_world(str_contains($check['body'],'Ready to play') &&
        str_contains($check['body'],'One test explorer entered Scout Lodge') &&
        str_contains($check['body'],'One test explorer sailed to Lanternfen') &&
        str_contains($check['body'],'One test explorer walked to Briarwood'),'The restored setup check did not complete its trips.');
    echo "PASS restored requests recover both a fresh startup and an existing table\n";
} finally {
    foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST) as $file){
        $file->isDir() ? rmdir($file->getPathname()) : unlink($file->getPathname());
    }
    rmdir($dir);
}
