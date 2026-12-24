<?php
declare(strict_types=1);
namespace AFGX;

// The caller holds the member row lock so two devices cannot overwrite a time slot.
function syncDaily(\PDO $db, array &$profile, string $action, array $body): void {
    $id=(int)$profile['id'];
    $day=gmdate('Y-m-d',time()+25200);
    $state=query($db,'SELECT * FROM gx_daily WHERE member_id=?',[$id])->fetch(\PDO::FETCH_ASSOC);
    $allowed=(int)$profile['timeline']===1 && !empty($state['consent']);
    $entries=$allowed && $state['day']===$day ? json_decode($state['entries'],true,512,JSON_THROW_ON_ERROR) : [];
    $height=$state['height_cm']??null;
    $prefs=json_decode($state['prefs']??'{}',true);
    if ($action==='allow') $allowed=true;
    if ($action==='withdraw') { $entries=[]; $allowed=false; }
    if (in_array($action,['profile','accept'],true) && array_key_exists('height_cm',$body)) {
        $height=$body['height_cm'];
        if ($height!==null && (!is_numeric($height)||$height<1||$height>300)) fail(400,'Invalid height');
    }
    if ($action==='preferences') {
        foreach (['gps','areaAlerts','riskAlerts'] as $k) {
            if (isset($body[$k]) && is_bool($body[$k])) $prefs[$k]=$body[$k];
        }
        if (isset($body['area']) && is_string($body['area']) && preg_match('/^(th-\d{2}|bkk-[A-Z]\d{1,2})$/D',$body['area'])) $prefs['area']=$body['area'];
    }
    if ($action==='remove' || $action==='record') {
        if (!$allowed) fail(403,'Consent required');
        if (($body['day']??null)!==$day) fail(409,'Date changed');
        if ($action==='remove') {
            $entries=array_values(array_filter($entries,fn($e)=>$e['uid']!==($body['uid']??null)));
        } else {
            $start=$body['start']??null; $end=$body['end']??null;
            $rate=$body['rate']??null; $pm25=$body['pm25']??null;
            if (!is_int($start)||!is_int($end)||$start<0||$end>1440||$end<=$start||
                !is_numeric($rate)||$rate<=0||$rate>100||!is_numeric($pm25)||$pm25<0||$pm25>9999) fail(400,'Invalid interval');
            foreach ($entries as $e) if ($start<$e['end'] && $end>$e['start']) fail(409,'Overlapping interval');
            $entries[]=['uid'=>bin2hex(random_bytes(12)),'start'=>$start,'end'=>$end,'rate'=>(float)$rate,'pm25'=>(float)$pm25];
            usort($entries,fn($a,$b)=>$a['start']<=>$b['start']);
        }
    }
    if (in_array($action,['profile','accept','allow','withdraw','preferences','record','remove'],true)) {
        query($db,'INSERT INTO gx_daily(member_id,day,entries,height_cm,consent,prefs) VALUES(?,?,?,?,?,?)
            ON DUPLICATE KEY UPDATE day=VALUES(day),entries=VALUES(entries),height_cm=VALUES(height_cm),consent=VALUES(consent),prefs=VALUES(prefs)',
            [$id,$day,json_encode($entries,JSON_THROW_ON_ERROR),$height,(int)$allowed,json_encode((object)$prefs)]);
    }
    $profile['timeline']=(int)$allowed;
    $profile['entries']=$entries;
    $profile['day']=$day;
    $profile['height_cm']=$height;
    $profile['prefs']=(object)$prefs;
}
