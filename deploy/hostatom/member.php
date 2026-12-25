<?php
declare(strict_types=1);
namespace AFGX;

function database(): \PDO {
    $credentials = require dirname(__DIR__).'/.airify-gx-db.php';
    $db = new \PDO('mysql:host='.$credentials['host'].';dbname='.$credentials['db'].';charset=utf8mb4',
        $credentials['user'], $credentials['password'], [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_EMULATE_PREPARES => false
        ]);
    return $db;
}
function query(\PDO $db, string $sql, array $params=[]): \PDOStatement {
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return $statement;
}

function sendVerification(string $email, string $otp): bool {
    $path = dirname(__DIR__).'/.airify-gx-resend';
    $key = getenv('RESEND_API_KEY') ?: '';
    if ($key === '' && is_file($path) && (fileperms($path) & 0777) === 0600) {
        $key = trim((string)file_get_contents($path));
    }
    if (!preg_match('/^re_[a-zA-Z0-9_-]+$/D', $key)) return false;
    $request = curl_init('https://api.resend.com/emails');
    curl_setopt_array($request, [
        CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10,
        CURLOPT_USERAGENT => 'Airify/1.0',
        CURLOPT_HTTPHEADER => ['Authorization: Bearer '.$key, 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'from'=>'Airify <noreply@airify.micro4bit.com>',
            'to'=>[$email],
            'subject'=>'รหัสยืนยันบัญชี Airify',
            'text'=>"รหัสยืนยันของคุณคือ $otp\nรหัสมีอายุ 10 นาที โปรดอย่าแชร์รหัสนี้กับผู้อื่น\nหากคุณไม่ได้ขอรหัสนี้ ให้ละเว้นอีเมลนี้"
        ], JSON_THROW_ON_ERROR)
    ]);
    $response = curl_exec($request);
    $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);
    $id = is_string($response) ? (json_decode($response, true)['id'] ?? null) : null;
    return $status >= 200 && $status < 300 && is_string($id) && $id !== '';
}

function member(string $action): never {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_ORIGIN'] ?? '') !== SITE ||
        ($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json' || ($_SERVER['HTTP_X_AIRIFY'] ?? '') !== '1') fail(403,'Forbidden');
    $body=json_decode(file_get_contents('php://input',false,null,0,4097),true);
    if (!is_array($body) || strlen(json_encode($body))>4096) fail(400,'Invalid request');
    ini_set('session.use_strict_mode','1');
    session_name('__Host-airify');
    session_set_cookie_params(['lifetime'=>2592000,'secure'=>true,'httponly'=>true,'path'=>'/','samesite'=>'Lax']);
    session_start();
    if ($action==='logout') {
        $_SESSION=[];
        session_destroy();
        setcookie('__Host-airify','',['expires'=>1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
        reply(200,['ok'=>true]);
    }
    $now=time();
    $db=database();
    if (in_array($action,['signup','resend','verify','login'],true)) {
        $email=strtolower(trim((string)($body['email']??'')));
        $pass=(string)($body['password']??'');
        if (strlen($email)>254 || !filter_var($email,FILTER_VALIDATE_EMAIL)) fail(400,'Invalid email');
        $group=$action==='resend'?'signup':$action;
        foreach (['ip'=>$_SERVER['REMOTE_ADDR'],'email'=>$email] as $type=>$key) {
            $bucket=hash('sha256',"$group/$type/$key/".intdiv($now,600));
            query($db,'INSERT INTO gx_limits (bucket,expires) VALUES (?,?) ON DUPLICATE KEY UPDATE hits=hits+1',[$bucket,$now+1200]);
            $hits=query($db,'SELECT hits FROM gx_limits WHERE bucket=?',[$bucket])->fetchColumn();
            if ($hits>($type==='ip'?40:($group==='signup'?3:8))) fail(429,'Try later');
        }
        query($db,'DELETE FROM gx_limits WHERE expires<? LIMIT 100',[$now]);
        query($db,'DELETE FROM gx_pending WHERE expires<? LIMIT 100',[$now]);
        if ($group==='signup') {
            if (query($db,'SELECT 1 FROM gx_members WHERE email=?',[$email])->fetchColumn()) {
                fail(409,'Already registered');
            }
            if ($action==='signup') {
                if (strlen($pass)<8 || strlen($pass)>72 || str_contains($pass,"\0")) fail(400,'Invalid password');
                $_SESSION['pending']=['email'=>$email,'hash'=>password_hash($pass,PASSWORD_DEFAULT),'nonce'=>bin2hex(random_bytes(24))];
            }
            $pending=$_SESSION['pending']??[];
            if (($pending['email']??'')!==$email) fail(400,'Start signup again');
            $otp=(string)random_int(100000,999999);
            $digest=hash_hmac('sha256',$otp,$pending['nonce']);
            query($db,'REPLACE INTO gx_pending (email,digest,expires) VALUES (?,?,?)',[$email,$digest,$now+600]);
            if (!sendVerification($email, $otp)) {
                query($db,'DELETE FROM gx_pending WHERE email=? AND digest=?',[$email,$digest]);
                fail(503,'Mail unavailable');
            }
            reply(200,['ok'=>true]);
        }
        if ($action==='verify') {
            $pending=$_SESSION['pending']??[];
            if (($pending['email']??'')!==$email) fail(400,'Start signup again');
            $digest=hash_hmac('sha256',(string)($body['token']??''),$pending['nonce']);
            $db->beginTransaction();
            if (query($db,'DELETE FROM gx_pending WHERE email=? AND digest=? AND expires>?',[$email,$digest,$now])->rowCount()!==1) {
                $db->rollBack();
                fail(401,'Invalid code');
            }
            $created=query($db,'INSERT IGNORE INTO gx_members(email,passhash) VALUES (?,?)',[$email,$pending['hash']])->rowCount();
            $id=(int)$db->lastInsertId();
            $db->commit();
            if (!$created) fail(409,'Already registered');
        } else {
            $row=query($db,'SELECT id,passhash FROM gx_members WHERE email=?',[$email])->fetch();
            if (!$row) {
                password_verify($pass,'$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.');
                fail(404,'Account not found');
            }
            if (strlen($pass)>72 || !password_verify($pass,$row['passhash'])) fail(401,'Invalid credentials');
            $id=(int)$row['id'];
        }
        session_regenerate_id(true);
        $_SESSION=['member'=>$id,'expires'=>$now+2592000];
    }
    $id=$_SESSION['member']??null;
    if (!$id || ($_SESSION['expires']??0)<=$now) fail(401,'Login required');
    if (!query($db,"SHOW COLUMNS FROM gx_members LIKE 'weight_kg'")->fetch()) {
        $db->exec('ALTER TABLE gx_members ADD COLUMN weight_kg DECIMAL(5,2) NULL');
    }
    if (!query($db,"SHOW COLUMNS FROM gx_members LIKE 'phone'")->fetch()) {
        $db->exec("ALTER TABLE gx_members ADD COLUMN IF NOT EXISTS phone VARCHAR(16) NULL");
    }
    if ($action==='email-code') {
        $email=strtolower(trim((string)($body['email']??'')));
        if (strlen($email)>254 || !filter_var($email,FILTER_VALIDATE_EMAIL)) fail(400,'Invalid email');
        foreach (["member/$id","email/$email"] as $key) {
            $bucket=hash('sha256',"change/$key/".intdiv($now,600));
            query($db,'INSERT INTO gx_limits (bucket,expires) VALUES (?,?) ON DUPLICATE KEY UPDATE hits=hits+1',[$bucket,$now+1200]);
            if (query($db,'SELECT hits FROM gx_limits WHERE bucket=?',[$bucket])->fetchColumn()>5) fail(429,'Try later');
        }
        $row=query($db,'SELECT email,passhash FROM gx_members WHERE id=?',[$id])->fetch();
        $pass=$body['password']??null;
        if (!$row || !is_string($pass) || strlen($pass)>72 || !password_verify($pass,$row['passhash'])) fail(403,'Invalid password');
        if (query($db,'SELECT 1 FROM gx_members WHERE email=?',[$email])->fetchColumn()) fail(409,'Email unavailable');
        unset($_SESSION['change']);
        $otp=(string)random_int(100000,999999);
        if (!sendVerification($email,$otp)) fail(503,'Mail unavailable');
        $_SESSION['change']=['old'=>$row['email'],'email'=>$email,'hash'=>password_hash($otp,PASSWORD_DEFAULT),'expires'=>$now+600,'tries'=>5];
        reply(200,['ok'=>true]);
    }
    require_once __DIR__.'/daily.php';
    if (!query($db,"SHOW TABLES LIKE 'gx_daily'")->fetch()) $db->exec("CREATE TABLE IF NOT EXISTS gx_daily (
 member_id BIGINT UNSIGNED PRIMARY KEY,
 day DATE NOT NULL, entries MEDIUMTEXT NOT NULL,
 height_cm DECIMAL(5,2) NULL, consent TINYINT NOT NULL DEFAULT 0,
 prefs TEXT NOT NULL, FOREIGN KEY(member_id) REFERENCES gx_members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $db->beginTransaction();
    $profile=query($db,'SELECT id,email,phone,nickname,terms,timeline,weight_kg FROM gx_members WHERE id=? FOR UPDATE',[$id])->fetch(\PDO::FETCH_ASSOC);
    if (!$profile) fail(401,'Login required');
    // Check while holding the member lock. A stale calculation must not be saved.
    if ($action==='record' && (empty($profile['weight_kg']) ||
        (array_key_exists('weight_kg',$body) && (float)$body['weight_kg']!==(float)$profile['weight_kg']))) {
        fail(412,'Refresh account weight');
    }
    if ($action==='profile' && isset($body['previous_weight_kg']) &&
        (float)$body['previous_weight_kg']!==(float)$profile['weight_kg']) fail(412,'Refresh account weight');
    if (in_array($action,['accept','allow','withdraw'],true)) {
        if (($body['version']??0)!==($action==='allow'?2:1) || ($body['confirmed']??false)!==true) fail(400,'Confirmation required');
        if ($action==='accept') {
            if ((int)$profile['terms']===1) fail(412,'Profile already initialized');
            $name=trim((string)($body['nickname']??''));
            if (!preg_match('/^.{0,24}$/uD',$name)) fail(400,'Invalid nickname');
            $weight=$body['weight_kg']??null;
            if ($weight==='' || $weight===null) fail(400,'Weight required');
            elseif (is_numeric($weight) && (float)$weight>=0.1 && (float)$weight<=500) { $weightVal=round((float)$weight,2); }
            else { fail(400,'Invalid weight'); }
            query($db,'UPDATE gx_members SET terms=1,nickname=?,weight_kg=? WHERE id=?',[$name,$weightVal,$id]);
            $profile['terms']=1;
            $profile['nickname']=$name;
            $profile['weight_kg']=$weightVal;
        } else {
            if ((int)$profile['terms']!==1) fail(403,'Terms required');
            $profile['timeline']=$action==='allow'?1:0;
            query($db,'UPDATE gx_members SET timeline=? WHERE id=?',[$profile['timeline'],$id]);
        }
        query($db,'INSERT INTO gx_choices(member_id,decision,revision) VALUES (?,?,?)',[$id,$action,$body['version']]);
    } elseif ($action==='profile') {
        if (array_key_exists('phone',$body)) {
            $phone=$body['phone'];
            if (!is_string($phone) || ($phone!=='' && !preg_match('/^\+?[0-9]{8,15}$/D',$phone))) fail(400,'Invalid phone');
            $profile['phone']=$phone===''?null:$phone;
            query($db,'UPDATE gx_members SET phone=? WHERE id=?',[$profile['phone'],$id]);
        }
        $email=strtolower(trim((string)($body['email']??$profile['email'])));
        if ($email!==$profile['email']) {
            $change=$_SESSION['change']??null;
            $token=$body['token']??'';
            if (!$change || $change['old']!==$profile['email'] || $change['email']!==$email ||
                $change['expires']<=$now || $change['tries']<=0) fail(422,'Request new code');
            $_SESSION['change']['tries']--;
            if (!is_string($token) || !preg_match('/^[0-9]{6}$/D',$token) || !password_verify($token,$change['hash'])) fail(422,'Invalid code');
            if (!query($db,'UPDATE IGNORE gx_members SET email=? WHERE id=?',[$email,$id])->rowCount()) fail(409,'Email unavailable');
            $profile['email']=$email;
            unset($_SESSION['change']);
        }
        if (array_key_exists('weight_kg',$body)) {
            $weight=$body['weight_kg'];
            if (!is_numeric($weight) || $weight<0.1 || $weight>500) fail(400,'Invalid weight');
            $profile['weight_kg']=round((float)$weight,2);
            query($db,'UPDATE gx_members SET weight_kg=? WHERE id=?',[$profile['weight_kg'],$id]);
        }
    }
    if ($action==='profile' && isset($body['nickname'])) {
        $name=trim((string)$body['nickname']);
        if (!preg_match('/^.{0,24}$/uD',$name)) fail(400,'Invalid nickname');
        query($db,'UPDATE gx_members SET nickname=? WHERE id=?',[$name,$id]);
        $profile['nickname']=$name;
    }
    syncDaily($db,$profile,$action,$body);
    $db->commit();
    reply(200,$profile);
}
