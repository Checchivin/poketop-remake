<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__.'/storage.php';

try {
    $method=$_SERVER['REQUEST_METHOD'] ?? '';
    if($method==='GET' && isset($_GET['world'])){
        $reply=game_world();
        $db=database(save_file());
        $reply['started']=count(read_table($db)['players'])>0;
    } else {
        $db=database(save_file());
        need($method==='POST','Use the Poketop game page.',405);
        need(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0]))==='application/json','JSON required.',415);
        $raw=file_get_contents('php://input',false,null,0,8193);
        need(is_string($raw) && strlen($raw)<=8192,'Invalid request size.',413);
        $a=json_decode($raw,true,32);
        need(is_array($a),'Invalid request.',400);
        $reply=play_request($db,$a,$_SERVER['HTTP_X_PLAYER'] ?? '');
        if(($reply['state']['me'] ?? -1)===0 && in_array($a['cmd'],['login','state'],true)){
            $reply['links']=invite_links();
        }
    }
    echo json_encode((object)$reply,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
} catch(GameError $e){
    http_response_code($e->getCode());
    echo json_encode(['error'=>$e->getMessage()]);
} catch(Throwable $e){
    error_log('Poketop: '.$e->getMessage());
    http_response_code(500);
    echo json_encode(['error'=>'Could not open the game. Check the XAMPP Apache error log and the setup guide.']);
}
