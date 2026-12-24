<?php
declare(strict_types=1);

namespace AFGX;

ini_set('display_errors', '0');
require dirname(__DIR__) . '/gateway.php';

header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; img-src 'self' data:; connect-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
header('Content-Type: application/json; charset=utf-8');
header('Permissions-Policy: geolocation=(self)');

function reply(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function fail(int $status, string $message): never {
    reply($status, ['ok'=>false, 'message'=>$message]);
}

function serveSnapshot(string $body, int $seconds): never {
    $etag = '"' . hash('sha256', $body) . '"';
    header('Cache-Control: public, max-age=' . max(0, min(30, $seconds)) . ', must-revalidate');
    header('ETag: ' . $etag);
    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
        http_response_code(304);
        exit;
    }
    echo $body;
    exit;
}

try {
    $method = $_SERVER['REQUEST_METHOD'];
    $path = explode('?', $_SERVER['REQUEST_URI'], 2)[0];
    if (strtolower($_SERVER['HTTP_HOST'] ?? '') !== 'airify.micro4bit.com') fail(421, 'Invalid site');
    if (!in_array($_SERVER['HTTPS'] ?? '', ['on', '1'], true)) {
        if ($method !== 'GET' && $method !== 'HEAD') fail(403, 'HTTPS required');
        header('Location: ' . SITE . '/', true, 302);
        exit;
    }
    if (preg_match('~^/api/member/(signup|resend|verify|login|logout|email-code|profile|record|remove|preferences|session|accept|allow|withdraw)$~D',$path,$matches)) {
        require dirname(__DIR__).'/member.php';
        member($matches[1]);
    }
    if (!in_array($method, ['GET','HEAD'], true)) fail(405, 'Method not allowed');
    if ($path === '/engine' || $path === '/engine/') {
        header('Location: ' . ENGINE . '/engine/', true, 302);
        exit;
    }
    if (in_array($path, ['/','/index.html','/index.php','/login','/signup','/account','/health','/dashboard'],true)) {
        header('Content-Type: text/html; charset=utf-8');
        readfile(dirname(__DIR__).(in_array($path,['/account','/health','/dashboard'],true)?'/dashboard.html':'/web.html'));
        exit;
    }
    if (in_array($path,['/data/air-stations.json','/api/v2/provinces'],true)) {
        $raw=file_get_contents(dirname(__DIR__).'/state/stations.json');
        $age=time()-intdiv(json_decode($raw,true)['time'],1000);
        if ($age<0 || $age>=MAX_AGE) fail(503,'No fresh stations');
        if ($path==='/api/v2/provinces') {
            require dirname(__DIR__).'/provinces.php';
            reply(200, provincial(json_decode($raw,true)));
        }
        serveSnapshot($raw,MAX_AGE-$age);
    }
    [$timestamp, $current] = savedHour(CACHE);
    $age = time() - $timestamp;
    $fresh = $timestamp > 0 && $age >= 0 && $age < MAX_AGE;
    if ($path === '/healthz') {
        require dirname(__DIR__).'/member.php';
        $readyAuth=database()->query('SELECT 1 FROM gx_members LIMIT 0')!==false;
        $ready = $fresh && extension_loaded('curl') && $readyAuth;
        reply($ready ? 200 : 503, ['ok'=>$ready, 'snapshotReady'=>$fresh, 'host'=>'hostatom', 'version'=>'1.0.0','authConfigured'=>$readyAuth]);
    }
    if ($path === '/api/v2/status') {
        reply(200, ['enabled'=>true, 'observedAt'=>$fresh ? gmdate('Y-m-d\TH:00:00.000\Z', $timestamp) : null]);
    }
    if ($path === '/api/v2/areas') {
        $source = $_GET['source'] ?? 'air4thai';
        if ($source !== 'air4thai') fail(400, 'Unknown source');
        if ($fresh) serveSnapshot($current, MAX_AGE - $age);
        header('Retry-After: 60');
        reply(503, ['error'=>'NO_SNAPSHOT']);
    }
    fail(404, 'Not found');
} catch (\Throwable) {
    fail(503, 'บริการไม่พร้อมชั่วคราว ลองใหม่อีกครั้ง');
}
