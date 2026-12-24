<?php
declare(strict_types=1);
namespace AFGX;
function stations(): void {
    $ch=curl_init('https://air4thai.pcd.go.th/services/getNewAQI_JSON.php');
    curl_setopt_array($ch,[CURLOPT_CAINFO=>__DIR__.'/air4thai-ca.pem',CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>20,CURLOPT_FAILONERROR=>true]);
    $source=json_decode((string)curl_exec($ch),true)['stations']??[];
    $time=0;
    $readings=[];
    foreach ($source as $s) {
        $last=$s['AQILast']??[];
        $value=$last['PM25']['value']??null;
        $date=($last['date']??'').'T'.($last['time']??'');
        if (!preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/D',$date)) continue;
        $stamp=strtotime($date.'+07:00');
        if ($stamp<$time || $stamp>time() || $stamp<=time()-7200 || !is_numeric($value) || $value<0 || empty($s['stationID'])) continue;
        if ($stamp>$time) { $time=$stamp; $readings=[]; }
        $id=$s['stationID'];
        $readings[$id]=['id'=>$id,'area'=>$s['areaTH']??$id,'name'=>$s['nameTH']??$id,'value'=>(float)$value];
    }
    if (!$readings) throw new \RuntimeException('No fresh stations');
    $path=__DIR__.'/state/stations.json';
    $body=json_encode(['time'=>$time*1000,'readings'=>array_values($readings)],JSON_THROW_ON_ERROR);
    if (file_put_contents($path.'.tmp',$body)===strlen($body)) rename($path.'.tmp',$path);
}
