<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }
require_once __DIR__.'/reference-fixtures.php';

// Generate an Apache prepend outside the document root. The real HTTP entry has no fixture switch.
$service=var_export(dirname(__DIR__).'/reference-service.php',true);
$endpoint=var_export(dirname(__DIR__).'/references.php',true);
$first=var_export(reference_fixture(),true);
$second=var_export(reference_fixture(9,'river-revision'),true);
$long=var_export(reference_fixture(10,str_repeat('long-river-',8).'notes'),true);
echo "<?php\ndeclare(strict_types=1);\nif(realpath(\$_SERVER['SCRIPT_FILENAME'] ?? '')!==".$endpoint.") return;\n";
echo "require_once ".$service.";\n";
echo "header('X-Poketop-Test-Fixture: reference-v1');\n";
echo '$first='.$first.";\n".'$second='.$second.";\n".'$long='.$long.";\n";
echo <<<'FIXTURE'
reference_http(static function(string $url) use($first,$second,$long): string {
    $log=save_file().'.fixture-log';
    $previous=is_file($log)?file($log,FILE_IGNORE_NEW_LINES):[];
    file_put_contents($log,$url.PHP_EOL,FILE_APPEND|LOCK_EX);
    if($url===reference_url(9)){
        if(!in_array($url,$previous,true)){usleep(5900000);$data=$first;}
        else $data=$second;
    } elseif($url===reference_url(10)){
        $data=$long;
    } else {
        throw new GameError('PokéAPI is unavailable. Try again or view a saved copy.',502);
    }
    return json_encode($data,JSON_THROW_ON_ERROR);
});
exit;
FIXTURE;
