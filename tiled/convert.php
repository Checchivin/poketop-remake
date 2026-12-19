<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }

function require_tiled(bool $valid,string $message): void {
    if(!$valid) throw new InvalidArgumentException($message);
}
function convert_fernbell(array $map): array {
    $width=$map['width'] ?? null;
    $height=$map['height'] ?? null;
    require_tiled(($map['type'] ?? '')==='map' && ($map['orientation'] ?? '')==='orthogonal' &&
        ($map['infinite'] ?? null)===false && ($map['tilewidth'] ?? null)===24 && ($map['tileheight'] ?? null)===24 &&
        is_int($width) && is_int($height) && $width>0 && $height>0 && $width<=128 && $height<=128,
        'Use a finite orthogonal map with 24 × 24 tiles and at most 128 tiles per side.');
    $tilesets=$map['tilesets'] ?? [];
    $set=$tilesets[0] ?? [];
    $first=$set['firstgid'] ?? null;
    require_tiled(is_array($tilesets) && count($tilesets)===1 && is_array($set) && is_int($first) && $first>0 &&
        ($set['image'] ?? '')==='fernbell-tiles.png' && ($set['tilecount'] ?? null)===6 &&
        ($set['tilewidth'] ?? null)===24 && ($set['tileheight'] ?? null)===24,
        'Use the embedded Fernbell terrain tileset.');
    $layers=$map['layers'] ?? [];
    require_tiled(is_array($layers) && array_keys($layers)===[0,1] && is_array($layers[0]) && is_array($layers[1]),
        'Use exactly the Terrain tile layer and Anchors object layer.');
    [$terrain,$anchors]=$layers;
    require_tiled(($terrain['name'] ?? '')==='Terrain' && ($terrain['type'] ?? '')==='tilelayer' &&
        ($anchors['name'] ?? '')==='Anchors' && ($anchors['type'] ?? '')==='objectgroup',
        'Keep Terrain first and Anchors second. Groups and image layers are unsupported.');
    foreach($layers as $layer){
        foreach(['x','y','offsetx','offsety'] as $offset){
            require_tiled(in_array($layer[$offset] ?? 0,[0,0.0],true),'Remove layer offsets from '.$layer['name'].'.');
        }
        require_tiled(in_array($layer['parallaxx'] ?? 1,[1,1.0],true) && in_array($layer['parallaxy'] ?? 1,[1,1.0],true),
            'Set parallax to 1 on '.$layer['name'].'.');
    }
    $data=$terrain['data'] ?? null;
    require_tiled(is_array($data) && array_keys($data)===range(0,$width*$height-1) && !isset($terrain['chunks']) &&
        ($terrain['width'] ?? null)===$width && ($terrain['height'] ?? null)===$height &&
        ($terrain['encoding'] ?? 'csv')==='csv' && ($terrain['compression'] ?? '')==='',
        'Export Terrain as uncompressed integer tiles with the map dimensions.');
    $legend=['T','.','-','~','x','+'];
    $grid=array_fill(0,$height,'');
    foreach($data as $i=>$gid){
        require_tiled(is_int($gid) && $gid>=0 && $gid<0x10000000,
            'Remove tile flips or rotations at cell '.$i.'.');
        $tile=$gid===0?'#':($legend[$gid-$first] ?? null);
        require_tiled($tile!==null,'Unknown terrain tile at cell '.$i.'. Check the tileset.');
        $grid[intdiv($i,$width)].=$tile;
    }
    $points=[];$ids=[];
    $objects=$anchors['objects'] ?? null;
    require_tiled(is_array($objects),'Export Anchors as an array of point objects.');
    foreach($objects as $o){
        require_tiled(is_array($o),'Export each anchor as a point object.');
        $name=$o['name'] ?? '';
        $id=$o['id'] ?? null;
        require_tiled(is_string($name) && (bool)preg_match('/^[a-z][a-z0-9_]*$/D',$name) &&
            is_int($id) && $id>0 &&
            !isset($ids[$id]) && !isset($points[$name]),'Give each point a unique stable name and object ID.');
        $ids[$id]=true;
        require_tiled(($o['point'] ?? false)===true &&
            !array_intersect_key($o,array_flip(['gid','polygon','polyline','ellipse','text','template'])) &&
            in_array($o['rotation'] ?? 0,[0,0.0],true) &&
            in_array($o['width'] ?? 0,[0,0.0],true) && in_array($o['height'] ?? 0,[0,0.0],true),
            $name.' must be a plain unrotated point.');
        $x=$o['x'] ?? null;$y=$o['y'] ?? null;
        require_tiled((is_int($x)||is_float($x)) && (is_int($y)||is_float($y)) &&
            $x>=0 && $y>=0 && $x<$width*24 && $y<$height*24 && fmod($x,24.0)===0.0 && fmod($y,24.0)===0.0,
            'Snap '.$name.' to a tile intersection inside the map.');
        $points[$name]=[(int)($x/24),(int)($y/24)];
    }
    require_tiled(isset($points['entry'],$points['grove_arrival']),'Keep the entry and grove_arrival markers.');
    ksort($points,SORT_STRING);
    return ['grid'=>$grid,'points'=>$points];
}
function fernbell_json(string $input): string {
    require_tiled(is_file($input),'Cannot find the Tiled source.');
    $map=json_decode(file_get_contents($input),true,64,JSON_THROW_ON_ERROR);
    require_tiled(is_array($map),'Export a Tiled JSON map object.');
    return json_encode(convert_fernbell($map),
        JSON_THROW_ON_ERROR|JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES)."\n";
}
if(realpath($argv[0])!==__FILE__) return;
try{
    $mode=$argv[1] ?? '--check';
    require_tiled(in_array($mode,['--write','--check'],true) && count($argv)<=4,
        'Usage: php tiled/convert.php --check|--write [source.tmj] [generated.json]');
    $data=fernbell_json($argv[2] ?? __DIR__.'/fernbell.tmj');
    $output=$argv[3] ?? __DIR__.'/fernbell.generated.json';
    if($mode==='--check'){
        require_tiled(is_file($output) && file_get_contents($output)===$data,
            'Generated Fernbell data has drifted. Run php tiled/convert.php --write.');
    }else{
        $temp=tempnam(dirname($output),'fernbell-');
        require_tiled($temp!==false,'Cannot create a temporary file beside the generated map.');
        try{
            require_tiled(file_put_contents($temp,$data)===strlen($data),'Cannot write the generated map.');
            // tempnam creates a private file. The published map is served by Apache.
            require_tiled(chmod($temp,0644),'Cannot make the generated map readable by Apache.');
            require_tiled(rename($temp,$output),'Cannot replace the generated map.');
        } finally { if(is_file($temp)) unlink($temp); }
    }
    echo "Fernbell layout verified.\n";
}catch(Throwable $e){
    fwrite(STDERR,$e->getMessage()."\n");
    exit(1);
}
