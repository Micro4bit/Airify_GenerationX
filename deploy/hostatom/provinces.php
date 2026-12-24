<?php
declare(strict_types=1);
namespace AFGX;
function provincial(array $snapshot): array {
    $names=json_decode(file_get_contents(__DIR__.'/provinces.json'),true,512,JSON_THROW_ON_ERROR);
    $samples=[];
    foreach ($snapshot['readings'] as $row) {
        $parts=explode(',', $row['area']);
        $name=preg_replace('/^จ(ังหวัด|\.)\s*/u','',trim(end($parts)));
        if (str_starts_with($name,'กรุงเทพ') || (count($parts)===1 && str_contains($name,'เขต'))) $name=$names[10];
        if ($name==='กาฬสินธ์ุ') $name='กาฬสินธุ์';
        if ($name==='ประจวบคิรีขันธ์') $name='ประจวบคีรีขันธ์';
        if (is_numeric($row['value']) && $row['value']>=0) $samples[$name][]=(float)$row['value'];
    }
    $rows=[];
    foreach ($names as $code=>$name) {
        $values=$samples[$name]??[];
        $count=count($values);
        $rows[]=['id'=>"th-$code",'name'=>$name,'count'=>$count,'pm25'=>$count?round(array_sum($values)/$count,1):null,'status'=>$count?'ok':'missing'];
    }
    return ['source'=>'air4thai','method'=>'province-station-mean-24h','observedAt'=>gmdate('c',intdiv($snapshot['time'],1000)),'results'=>$rows];
}
