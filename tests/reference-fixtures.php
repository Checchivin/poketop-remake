<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){ http_response_code(404); exit; }

function version_detail(string $group,string $method,int $level): array {
    return ['version_group'=>['name'=>$group],'move_learn_method'=>['name'=>$method],'level_learned_at'=>$level];
}
function reference_fixture(int $id=9,string $name='river-notes'): array {
    return ['id'=>$id,'name'=>$name,'sprites'=>['ignored'=>'discard me'],'moves'=>[
        ['move'=>['name'=>'ripple'],'version_group_details'=>[
            version_detail('yellow','level-up',8),version_detail('red-blue','machine',0),
            version_detail('red-blue','level-up',12),version_detail('gold-silver','level-up',2),
            version_detail('red-blue','level-up',12)
        ]],
        ['move'=>['name'=>'glint'],'version_group_details'=>[
            version_detail('red-blue','level-up',10),version_detail('red-blue','level-up',3)
        ]],
        ['move'=>['name'=>'hum'],'version_group_details'=>[version_detail('yellow','level-up',0)]]
    ]];
}
function reference_tie_fixture(): array {
    return ['id'=>12,'name'=>'tie-notes','moves'=>[
        ['move'=>['name'=>'zephyr'],'version_group_details'=>[version_detail('yellow','level-up',7)]],
        ['move'=>['name'=>'acorn'],'version_group_details'=>[version_detail('yellow','level-up',7)]]
    ]];
}
function reference_single_fixture(): array {
    return ['id'=>13,'name'=>'one-group','moves'=>[
        ['move'=>['name'=>'echo'],'version_group_details'=>[version_detail('red-blue','level-up',2)]]
    ]];
}
