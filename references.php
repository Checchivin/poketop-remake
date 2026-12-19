<?php
declare(strict_types=1);
require_once __DIR__.'/reference-service.php';

reference_http(function_exists('curl_init')?'fetch_pokeapi':null);
