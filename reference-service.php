<?php
declare(strict_types=1);
require_once __DIR__.'/storage.php';
require_once __DIR__.'/reference-record.php';

function reference_guide(string $save,string $key): array {
    need($key!=='' && is_file($save),'Sign in again to open the reference shelf.',401);
    $db=new PDO('sqlite:'.$save,null,null,[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
        PDO::SQLITE_ATTR_OPEN_FLAGS=>PDO::SQLITE_OPEN_READONLY
    ]);
    $db->exec('PRAGMA busy_timeout=1500');
    $table=read_table($db);
    $uid=session_player($table,$key);
    need($uid===0,'The reference shelf is for the guide.',403);
    return $table['players'][$uid]['team'];
}

function reference_transaction(PDO $db,callable $work) {
    $db->exec('BEGIN IMMEDIATE');
    try{
        $value=$work();
        $db->exec('COMMIT');
        return $value;
    } catch(Throwable $e){
        $db->exec('ROLLBACK');
        throw $e;
    }
}

function reference_database(string $save): PDO {
    $file=$save.'.references.sqlite3';
    $directory=realpath(dirname($save));
    need($directory!==false && !is_link($file),'The reference shelf could not open its local file.',503);
    $folder=rtrim(str_replace('\\','/',$directory),'/').'/';
    foreach([$_SERVER['DOCUMENT_ROOT'] ?? '',__DIR__] as $root){
        $resolved=$root!==''?realpath($root):false;
        if($resolved===false) continue;
        $served=rtrim(str_replace('\\','/',$resolved),'/').'/';
        $inside=PHP_OS_FAMILY==='Windows'?str_starts_with(strtolower($folder),strtolower($served)):str_starts_with($folder,$served);
        need(!$inside,'Set the save folder outside the web directory to use the reference shelf.',503);
    }
    $mask=umask(0077);
    try{
        $db=new PDO('sqlite:'.$file,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    } finally { umask($mask); }
    $db->exec('PRAGMA busy_timeout=1500');
    $db->exec('PRAGMA secure_delete=ON');
    $version=(int)$db->query('PRAGMA user_version')->fetchColumn();
    if(!$version){
        reference_transaction($db,static function() use($db): void {
            if((int)$db->query('PRAGMA user_version')->fetchColumn()===1) return;
            need($db->query("SELECT name FROM sqlite_master WHERE type='table'")->fetchColumn()===false,
                'The reference file has an unknown format.',503);
            $db->exec('CREATE TABLE settings (id INTEGER PRIMARY KEY, online INTEGER NOT NULL, generation INTEGER NOT NULL);
                INSERT INTO settings VALUES (1,0,0);
                CREATE TABLE previews (source TEXT NOT NULL, format INTEGER NOT NULL, number INTEGER NOT NULL,
                    token TEXT NOT NULL UNIQUE, record TEXT NOT NULL, PRIMARY KEY(source,format,number));
                CREATE TABLE saved (friend TEXT PRIMARY KEY, record TEXT NOT NULL);
                CREATE TABLE pending (number INTEGER PRIMARY KEY, nonce TEXT NOT NULL, expires REAL NOT NULL);
                PRAGMA user_version=1');
        });
    } else {
        need($version===1,'The reference file has an unknown format.',503);
    }
    return $db;
}

function reference_settings(PDO $db): array {
    $settings=$db->query('SELECT online,generation FROM settings WHERE id=1')->fetch(PDO::FETCH_ASSOC);
    need(is_array($settings),'The reference shelf settings are unavailable.',503);
    return $settings;
}

function reference_status(PDO $db,bool $available): array {
    $settings=reference_settings($db);
    $saved=[];
    foreach($db->query('SELECT friend,record FROM saved ORDER BY friend') as $row){
        $saved[$row['friend']]=json_decode($row['record'],false,32,JSON_THROW_ON_ERROR);
    }
    return ['online'=>(bool)$settings['online'],'available'=>$available,'saved'=>(object)$saved];
}

function reference_lookup(PDO $db,string $save,string $key,int $id,bool $refresh,?callable $transport): array {
    $url=reference_url($id);
    // Reserve a number under a short lock. The transport runs after this transaction commits.
    $reserved=reference_transaction($db,static function() use($db,$id,$refresh,$transport): array {
        $st=$db->prepare('SELECT token,record FROM previews WHERE source=? AND format=? AND number=?');
        $st->execute([REFERENCE_SOURCE,REFERENCE_FORMAT,$id]);
        $cached=$st->fetch(PDO::FETCH_ASSOC);
        if($cached && !$refresh){
            return ['preview'=>['token'=>$cached['token'],'record'=>json_decode($cached['record'],false,32,JSON_THROW_ON_ERROR)],'cached'=>true];
        }
        $settings=reference_settings($db);
        if(!$settings['online']){
            need(!$refresh,'Online lookups are off.',409);
            return ['preview'=>null,'cached'=>false];
        }
        need($transport!==null,'PHP cURL is unavailable on this host. Saved comparisons still open.',503);
        $now=microtime(true);
        $pending=$db->prepare('SELECT expires FROM pending WHERE number=?');
        $pending->execute([$id]);
        need((float)$pending->fetchColumn()<=$now,'That number is already being looked up. Try again in a moment.',409);
        $nonce=bin2hex(random_bytes(16));
        $db->prepare('INSERT OR REPLACE INTO pending VALUES (?,?,?)')->execute([$id,$nonce,$now+10]);
        return ['nonce'=>$nonce,'generation'=>$settings['generation']];
    });
    if(!isset($reserved['nonce'])) return $reserved;
    $nonce=$reserved['nonce'];
    try{
        $body=$transport($url);
        try{
            $data=normalize_reference($body,$id,gmdate('Y-m-d\TH:i:s\Z'));
        } catch(JsonException|UnexpectedValueException $e){
            throw new GameError('PokéAPI returned an unreadable record. Try again or view a saved copy.',502);
        }
        return reference_transaction($db,static function() use($db,$save,$key,$id,$nonce,$reserved,$data): array {
            reference_guide($save,$key);
            $settings=reference_settings($db);
            $st=$db->prepare('SELECT expires FROM pending WHERE number=? AND nonce=?');
            $st->execute([$id,$nonce]);
            need($settings['online'] && $settings['generation']===$reserved['generation'] &&
                (float)$st->fetchColumn()>microtime(true),'That lookup ended. Choose Look up to try again.',409);
            $token=bin2hex(random_bytes(16));
            $st=$db->prepare('INSERT OR REPLACE INTO previews VALUES (?,?,?,?,?)');
            $st->execute([REFERENCE_SOURCE,REFERENCE_FORMAT,$id,$token,json_encode($data,JSON_THROW_ON_ERROR)]);
            $db->prepare('DELETE FROM pending WHERE number=? AND nonce=?')->execute([$id,$nonce]);
            return ['preview'=>['token'=>$token,'record'=>$data],'cached'=>false];
        });
    } catch(Throwable $e){
        try{ $db->prepare('DELETE FROM pending WHERE number=? AND nonce=?')->execute([$id,$nonce]); }
        catch(PDOException $ignored){ /* The lease also expires if cleanup cannot acquire the lock. */ }
        throw $e;
    }
}

function reference_request(string $save,string $key,array $a,?callable $transport): array {
    $team=reference_guide($save,$key);
    $cmd=$a['cmd'] ?? '';
    $fields=match($cmd){
        'status','clear'=>[],
        'online'=>['value'],
        'lookup','refresh'=>['number'],
        'save'=>['friend','preview'],
        'remove'=>['friend'],
        default=>throw new GameError('Unknown reference action.',400)
    };
    need(!array_diff_key($a,array_flip(array_merge(['cmd'],$fields))),'Invalid reference request.',400);
    $available=$transport!==null;
    $friend=null;$token=null;
    if($cmd==='online'){
        need(is_bool($a['value'] ?? null),'Choose whether online lookups are on.',400);
        need(!$a['value'] || $available,'PHP cURL is unavailable on this host. Saved comparisons still open.',503);
    }
    if($cmd==='save'||$cmd==='remove'){
        $friend=$a['friend'] ?? null;
        need(is_string($friend) && strlen($friend)<=100,'Choose a local friend.',400);
    }
    if($cmd==='save'){
        $catalog=array_column(game_world()['catalog'],'key');
        $index=array_search($friend,$catalog,true);
        need($index!==false && in_array($index,$team,true),'Choose a friend from your own team.',400);
        $token=$a['preview'] ?? null;
        need(is_string($token) && preg_match('/^[a-f0-9]{32}$/D',$token),'Choose a current preview.',400);
    }
    if($cmd==='lookup'||$cmd==='refresh'){
        $id=$a['number'] ?? null;
        need(is_int($id) && $id>=1 && $id<=151,'Enter a whole reference number from 1 to 151.',400);
        return reference_lookup(reference_database($save),$save,$key,$id,$cmd==='refresh',$transport);
    }
    $db=reference_database($save);
    if($cmd==='status') return reference_status($db,$available);
    reference_transaction($db,static function() use($db,$save,$key,$cmd,$a,$friend,$token): void {
        reference_guide($save,$key);
        switch($cmd){
            case 'online':
                $st=$db->prepare('UPDATE settings SET online=?,generation=generation+1 WHERE id=1 AND online<>?');
                $value=(int)$a['value'];
                $st->execute([$value,$value]);
                if($st->rowCount()) $db->exec('DELETE FROM pending');
                break;
            case 'save':
                $st=$db->prepare('SELECT record FROM previews WHERE token=? AND source=? AND format=?');
                $st->execute([$token,REFERENCE_SOURCE,REFERENCE_FORMAT]);
                $data=$st->fetchColumn();
                need(is_string($data),'That preview changed. Open the current preview before saving.',409);
                $db->prepare('INSERT OR REPLACE INTO saved VALUES (?,?)')->execute([$friend,$data]);
                break;
            case 'remove':
                $db->prepare('DELETE FROM saved WHERE friend=?')->execute([$friend]);
                break;
            case 'clear':
                $db->exec('DELETE FROM saved; DELETE FROM previews; DELETE FROM pending;
                    UPDATE settings SET online=0,generation=generation+1 WHERE id=1');
                break;
        }
    });
    return reference_status($db,$available);
}

function reference_http(?callable $transport): void {
    ini_set('display_errors','0');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    try{
        need(($_SERVER['REQUEST_METHOD'] ?? '')==='POST','Use the guide’s reference shelf.',405);
        need(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0]))==='application/json','JSON required.',415);
        $raw=file_get_contents('php://input',false,null,0,8193);
        need(is_string($raw) && strlen($raw)<=8192,'Invalid request size.',413);
        $action=json_decode($raw,true,32);
        need(is_array($action),'Invalid request.',400);
        $result=reference_request(save_file(),$_SERVER['HTTP_X_PLAYER'] ?? '',$action,$transport);
        echo json_encode((object)$result,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
    } catch(GameError $e){
        http_response_code($e->getCode());
        echo json_encode(['error'=>$e->getMessage()]);
    } catch(Throwable $e){
        http_response_code(503);
        echo json_encode(['error'=>'The local reference shelf is unavailable. Check the save folder or see the setup guide.']);
    }
}
