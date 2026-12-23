<?php
declare(strict_types=1);

namespace AFGX;

ini_set('display_errors', '0');
require dirname(__DIR__) . '/gateway.php';

header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
$authUrl = rtrim(trim((string)getenv('SUPABASE_URL')), '/');
$publicKey = trim((string)getenv('SUPABASE_PUBLISHABLE_KEY'));
$readyAuth = preg_match('~^https://[a-z0-9-]+\.supabase\.co$~D',$authUrl) === 1
    && preg_match('/^sb_publishable_[a-zA-Z0-9_-]+$/D',$publicKey) === 1;
$connect = $readyAuth ? $authUrl : '';
header("Content-Security-Policy: default-src 'self'; img-src 'self' https://tile.openstreetmap.org; connect-src 'self' $connect; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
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
        reply(200, ['mode'=>'supabase','configured'=>$readyAuth,
            'supabaseUrl'=>$readyAuth ? $authUrl : null, 'supabaseAnonKey'=>$readyAuth ? $publicKey : null]);
    }
    [$timestamp, $current] = savedHour(CACHE);
    $age = time() - $timestamp;
    $fresh = $timestamp > 0 && $age >= 0 && $age < MAX_AGE;
    if ($path === '/healthz') {
        $ready = $fresh && extension_loaded('curl');
        reply($ready ? 200 : 503, ['ok'=>$ready, 'snapshotReady'=>$fresh, 'host'=>'hostatom', 'version'=>'0.9.0','authConfigured'=>$readyAuth]);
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
