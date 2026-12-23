<?php
declare(strict_types=1);

namespace AFGX;

require $argv[1] . '/gateway.php';
$doc = decode(file_get_contents($argv[2]));
$now = strtotime($doc['observedAt']) + 60;
$file = $argv[1] . '/test.json';
$encode = fn($v) => json_encode($v, JSON_THROW_ON_ERROR);
publishHour($file, $encode($doc), $now);
[$stamp, $original] = savedHour($file);
valid($stamp === $now-60);
function rejectSample(array $data, int $time): void {
    global $file, $original, $encode;
    try {
        publishHour($file, $encode($data), $time);
    } catch (\Throwable $e) {
        valid(file_get_contents($file) === $original);
        return;
    }
    throw new \RuntimeException('Invalid sample accepted');
}
rejectSample($doc, $now+7200);
rejectSample($doc, $now-120);
foreach (['source'=>'simulation','method'=>'unknown','observedAt'=>'2026-12-20T00:00:00.000Z',
          'results'=>array_slice($doc['results'],0,-1), 'internal'=>[]] as $key=>$value) {
    rejectSample(array_replace($doc, [$key=>$value]), $now);
}
foreach (['id'=>$doc['stations'][1]['id'],'pm25'=>-3,'anchor'=>[]] as $key=>$value) {
    $bad=$doc;
    $bad['stations'][0][$key]=$value;
    rejectSample($bad,$now);
}
foreach (['pm25'=>-3,'nodes'=>[],'lat'=>null,'anchor'=>[],'id'=>$doc['results'][1]['id']] as $key=>$value) {
    $bad = $doc;
    $bad['results'][0][$key]=$value;
    rejectSample($bad, $now);
}
$doc['observedAt']='2026-12-20T02:00:00.000Z';
publishHour($file, $encode($doc), $now+3600);
valid(savedHour($file)[0] === $stamp+3600);
echo "Cache tests passed\n";
