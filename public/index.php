<?php
declare(strict_types=1);

namespace AFGX;

ini_set('display_errors', '0');
require dirname(__DIR__) . '/gateway.php';

header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'self'; img-src 'self' https://tile.openstreetmap.org; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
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

function account(string $path, string $method): never {
    $read = $path === '/api/trial/session';
    if (($read && $method !== 'GET') || (!$read && $method !== 'POST')) {
        fail(405, 'ไม่รองรับคำขอนี้');
    }
    $payload = null;
    $token = $_COOKIE[COOKIE] ?? '';
    if (!is_string($token) || !preg_match('/^[0-9a-f]{64}$/D', $token)) $token = '';
    if ($read && !$token) reply(200, ['ok'=>true, 'user'=>null]);
    if (!$read) {
        if (($_SERVER['HTTP_ORIGIN'] ?? '') !== SITE ||
            !preg_match('~^application/json(?:;|$)~i', $_SERVER['CONTENT_TYPE'] ?? '')) {
            fail(403, 'กรุณาทำรายการจากเว็บไซต์ Airify');
        }
        $raw = file_get_contents('php://input', false, null, 0, 2049);
        if (strlen($raw) > 2048) fail(413, 'ข้อมูลยาวเกินไป');
        try {
            $payload = decode($raw);
            fields($payload, match ($path) {
                '/api/trial/favorite' => ['source','owner','id'],
                '/api/trial/logout' => [],
                default => ['name','password']
            });
        } catch (\Throwable) {
            fail(400, 'ตรวจสอบข้อมูลที่กรอกอีกครั้ง');
        }
    }
    [$code, $body, $session] = upstream($path, $payload, $token);
    valid(in_array($code, [200,400,401,403,409,413,429,503], true));
    $result = decode($body);
    valid(is_bool($result['ok'] ?? null) && ($code === 200) === $result['ok']);
    if ($code === 200 && ($path === '/api/trial/signup' || $path === '/api/trial/login' || $path === '/api/trial/logout')) {
        $logout = $path === '/api/trial/logout';
        valid($logout || ($session && is_int($result['session']['expiresAt'] ?? null)));
        setcookie(COOKIE, $logout ? '' : $session, [
            'expires'=>$logout ? 1 : min(time()+7200, intdiv($result['session']['expiresAt'], 1000)),
            'path'=>'/', 'secure'=>true, 'httponly'=>true, 'samesite'=>'Strict'
        ]);
    }
    if ($code === 429) header('Retry-After: 60');
    // Preserve JSON object/array types from the validated upstream response.
    http_response_code($code);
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
    if (in_array($path, ['/api/trial/session','/api/trial/login','/api/trial/signup','/api/trial/logout','/api/trial/favorite'], true)) {
        account($path, $method);
    }
    if (!in_array($method, ['GET','HEAD'], true)) fail(405, 'Method not allowed');
    if ($path === '/engine' || $path === '/engine/') {
        header('Location: ' . ENGINE . '/engine/', true, 302);
        exit;
    }
    if (in_array($path, ['/','/index.html','/index.php','/login','/signup','/account','/health',
        '/forgot-password','/reset-password','/auth/callback','/auth/confirm','/auth/recovery'], true)) {
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Content-Type: text/html; charset=utf-8');
        readfile(dirname(__DIR__) . '/web.html');
        exit;
    }
    if ($path === '/api/v1/auth/config') {
        reply(200, ['mode'=>'trial','configured'=>false,'missing'=>[],'supabaseUrl'=>null,'supabaseAnonKey'=>null]);
    }
    if ($path === '/api/v1/snapshot') serveSnapshot(file_get_contents(dirname(__DIR__) . '/demo-v1.json'), 30);
    [$timestamp, $current] = savedHour(CACHE);
    $age = time() - $timestamp;
    $fresh = $timestamp > 0 && $age >= 0 && $age < MAX_AGE;
    if ($path === '/healthz') {
        $ready = $fresh && extension_loaded('curl');
        reply($ready ? 200 : 503, ['ok'=>$ready, 'snapshotReady'=>$fresh, 'host'=>'hostatom', 'version'=>'0.4.1']);
    }
    if ($path === '/api/v2/status') {
        reply(200, ['enabled'=>true, 'observedAt'=>$fresh ? gmdate('Y-m-d\TH:00:00.000\Z', $timestamp) : null]);
    }
    if ($path === '/api/v2/areas') {
        $source = $_GET['source'] ?? 'simulation';
        if ($source === 'simulation') serveSnapshot(file_get_contents(dirname(__DIR__) . '/demo-v2.json'), 30);
        if ($source !== 'air4thai') fail(400, 'Unknown source');
        if ($fresh) serveSnapshot($current, MAX_AGE - $age);
        header('Retry-After: 60');
        reply(503, ['error'=>'NO_SNAPSHOT']);
    }
    fail(404, 'Not found');
} catch (\Throwable) {
    fail(503, 'บริการไม่พร้อมชั่วคราว ลองใหม่อีกครั้ง');
}
