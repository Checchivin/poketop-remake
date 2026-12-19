<?php
declare(strict_types=1);

const REFERENCE_SOURCE = 'https://pokeapi.co/api/v2/pokemon/';
const REFERENCE_FORMAT = 1;
const REFERENCE_LIMIT = 4 * 1024 * 1024;

function reference_url(int $id): string {
    need($id>=1 && $id<=151,'Enter a whole reference number from 1 to 151.',400);
    return REFERENCE_SOURCE.$id.'/';
}

function reference_identifier($value): string {
    if(!is_string($value) || strlen($value)>100 || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$value)){
        throw new UnexpectedValueException('Invalid identifier in reference record.');
    }
    return $value;
}

function normalize_reference(string $body,int $id,string $retrievedAt): array {
    $source=reference_url($id);
    if(strlen($body)>REFERENCE_LIMIT) throw new UnexpectedValueException('Oversized reference record.');
    $payload=json_decode($body,false,64,JSON_THROW_ON_ERROR);
    if(!is_object($payload) || ($payload->id ?? null)!==$id || !is_array($payload->moves ?? null)){
        throw new UnexpectedValueException('Invalid reference record.');
    }
    $name=reference_identifier($payload->name ?? null);
    $groups=['red-blue'=>[],'yellow'=>[]];
    foreach($payload->moves as $entry){
        if(!is_object($entry) || !is_object($entry->move ?? null) || !is_array($entry->version_group_details ?? null)){
            throw new UnexpectedValueException('Invalid move entry.');
        }
        $move=reference_identifier($entry->move->name ?? null);
        foreach($entry->version_group_details as $detail){
            if(!is_object($detail) || !is_object($detail->version_group ?? null)){
                throw new UnexpectedValueException('Invalid move version detail.');
            }
            $group=reference_identifier($detail->version_group->name ?? null);
            if(!isset($groups[$group])) continue;
            if(!is_object($detail->move_learn_method ?? null)) throw new UnexpectedValueException('Invalid learn method.');
            if(reference_identifier($detail->move_learn_method->name ?? null)!=='level-up') continue;
            $level=$detail->level_learned_at ?? null;
            if(!is_int($level) || $level<0) throw new UnexpectedValueException('Invalid learn level.');
            $groups[$group][$move.':'.$level]=['move'=>$move,'level'=>$level];
        }
    }
    foreach($groups as &$moves){
        $moves=array_values($moves);
        usort($moves,static fn($a,$b)=>($a['level']<=>$b['level']) ?: strcmp($a['move'],$b['move']));
    }
    unset($moves);
    return ['id'=>$id,'name'=>$name,'groups'=>$groups,'source'=>$source,
        'retrievedAt'=>$retrievedAt,'apiVersion'=>2,'formatVersion'=>REFERENCE_FORMAT];
}

function fetch_pokeapi(string $url): string {
    $request=curl_init($url);
    need($request!==false,'Could not start the lookup. Try again or view a saved copy.',502);
    $body='';
    $oversized=false;
    try{
        curl_setopt_array($request,[
            CURLOPT_HTTPGET=>true,
            CURLOPT_HTTPHEADER=>['Accept: application/json'],
            CURLOPT_USERAGENT=>'Poketop-Reference/0.4.0',
            CURLOPT_PROTOCOLS=>CURLPROTO_HTTPS,
            CURLOPT_FOLLOWLOCATION=>false,
            CURLOPT_SSL_VERIFYPEER=>true,
            CURLOPT_SSL_VERIFYHOST=>2,
            CURLOPT_CONNECTTIMEOUT_MS=>2000,
            CURLOPT_TIMEOUT_MS=>6500,
            CURLOPT_ENCODING=>'',
            CURLOPT_WRITEFUNCTION=>static function($handle,string $chunk) use(&$body,&$oversized): int {
                $length=strlen($chunk);
                if(strlen($body)+$length>REFERENCE_LIMIT){
                    $oversized=true;
                    return 0;
                }
                $body.=$chunk;
                return $length;
            }
        ]);
        $ok=curl_exec($request);
        $status=(int)curl_getinfo($request,CURLINFO_RESPONSE_CODE);
        $type=curl_getinfo($request,CURLINFO_CONTENT_TYPE);
        if($oversized) throw new GameError('The reference was too large. View a saved copy.',502);
        if(curl_errno($request)===CURLE_OPERATION_TIMEDOUT){
            throw new GameError('PokéAPI took too long. Try again or view a saved copy.',504);
        }
        if($status===429) throw new GameError('PokéAPI asked us to wait. Try again later or view a saved copy.',503);
        need($ok!==false && $status>=200 && $status<300 && is_string($type) &&
            strtolower(trim(explode(';',$type)[0]))==='application/json',
            'PokéAPI is unavailable. Try again or view a saved copy.',502);
        return $body;
    } finally {
        curl_close($request);
    }
}
