<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }

$root=dirname(__DIR__);
require $root.'/tiled/convert.php';
require $root.'/storage.php';
$source=$root.'/tiled/fernbell.tmj';
$shipped=file_get_contents($root.'/tiled/fernbell.generated.json');
$layout=json_decode($shipped,true,64,JSON_THROW_ON_ERROR);
$input=json_decode(file_get_contents($source),true,64,JSON_THROW_ON_ERROR);
require_tiled(fernbell_json($source)===fernbell_json($source) && fernbell_json($source)===$shipped,
    'Regenerated Fernbell layout has drifted.');
$trail=game_world()['maps']['ferntrail'];
$flower=array_values(array_filter($trail['objects'],fn($o)=>$o['id']==='bell_flower'))[0];
require_tiled($trail['grid']===$layout['grid'] && [$flower['x'],$flower['y']]===$layout['points']['bell_flower'],
    'The game did not load the generated terrain and flower position.');

$moved=$input;
foreach($moved['layers'][1]['objects'] as &$o)if($o['name']==='bell_flower')$o['x']+=24;
unset($o);
$changed=convert_fernbell($moved);
[$x,$y]=$layout['points']['bell_flower'];
require_tiled($changed['points']['bell_flower']===[$x+1,$y] && $changed['grid']===$layout['grid'],
    'Moving one marker did not change exactly its location.');

$shifted=$input;
$shifted['tilesets'][0]['firstgid']+=166;
foreach($shifted['layers'][0]['data'] as &$gid)if($gid!==0)$gid+=166;
unset($gid);
require_tiled(convert_fernbell($shifted)===$layout,'The converter ignored firstgid.');
$empty=$input;
$empty['layers'][0]['data'][0]=0;
require_tiled(convert_fernbell($empty)['grid'][0][0]==='#','An empty cell must block travel.');

$bad=[];
$bad['Unknown terrain tile']['tile']=99;
$bad['flips or rotations']['tile']=0x80000001;
$bad['tile intersection']['point']=1;
$bad['unique stable name']['duplicate']=true;
$bad['Remove layer offsets']['offset']=1;
$bad['Terrain first']['layer']='imagelayer';
$invalid=$input;
foreach($bad as $message=>$edit){
    $invalid=$input;
    if(isset($edit['tile']))$invalid['layers'][0]['data'][0]=$edit['tile'];
    if(isset($edit['point']))$invalid['layers'][1]['objects'][0]['x']=$edit['point'];
    if(isset($edit['duplicate']))$invalid['layers'][1]['objects'][]=$invalid['layers'][1]['objects'][0];
    if(isset($edit['offset']))$invalid['layers'][0]['offsetx']=$edit['offset'];
    if(isset($edit['layer']))$invalid['layers'][0]['type']=$edit['layer'];
    try {
        convert_fernbell($invalid);
    } catch(InvalidArgumentException $e){
        require_tiled(str_contains($e->getMessage(),$message),$e->getMessage());
        continue;
    }
    throw new RuntimeException('Invalid export accepted: '.$message);
}

$dir=sys_get_temp_dir().'/poketop-tiled-'.bin2hex(random_bytes(8));
require_tiled(mkdir($dir,0700),'Cannot create a disposable map folder.');
try {
    $in=$dir.'/bad.tmj';
    $out=$dir.'/good.json';
    file_put_contents($in,json_encode($invalid,JSON_THROW_ON_ERROR));
    file_put_contents($out,$shipped);
    $process=proc_open([PHP_BINARY,$root.'/tiled/convert.php','--write',$in,$out],[1=>['pipe','w'],2=>['pipe','w']],$pipes);
    require_tiled(is_resource($process),'Cannot start the converter.');
    stream_get_contents($pipes[1]);
    $error=stream_get_contents($pipes[2]);
    fclose($pipes[1]);fclose($pipes[2]);
    require_tiled(proc_close($process)===1 && str_contains($error,'Terrain first') &&
        file_get_contents($out)===$shipped,'A malformed map replaced the previous generated file.');
    $process=proc_open([PHP_BINARY,$root.'/tiled/convert.php','--write',$source,$out],[1=>['pipe','w'],2=>['pipe','w']],$pipes);
    require_tiled(is_resource($process),'Cannot start the converter.');
    stream_get_contents($pipes[1]);
    $error=stream_get_contents($pipes[2]);
    fclose($pipes[1]);fclose($pipes[2]);
    clearstatcache(true,$out);
    require_tiled(proc_close($process)===0 && file_get_contents($out)===$shipped,'A valid export failed. '.$error);
    if(PHP_OS_FAMILY!=='Windows'){
        require_tiled((fileperms($out)&0777)===0644,'The generated layout must be readable by Apache.');
    }
} finally {
    unlink($in);unlink($out);rmdir($dir);
}
echo "PASS deterministic Tiled export, firstgid, empty cells, moved anchor, malformed input and Apache-readable output\n";
