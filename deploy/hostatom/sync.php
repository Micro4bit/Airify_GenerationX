<?php
declare(strict_types=1);

namespace AFGX;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/gateway.php';
umask(0077);
$state = dirname(CACHE);
if (!is_dir($state) && !mkdir($state, 0700, true) && !is_dir($state)) exit(1);
$lock = fopen($state . '/sync.lock', 'c');
if (!$lock) exit(1);
if (!flock($lock, LOCK_EX | LOCK_NB)) exit(0);
require __DIR__."/stations.php";
try { stations(); } catch (\Throwable) { error_log("Airify station sync failed"); }
require_once __DIR__.'/member.php';
try {
    $db=database();
    if (query($db,"SHOW TABLES LIKE 'gx_daily'")->fetch()) {
        query($db,"UPDATE gx_daily SET entries='[]' WHERE day < ? AND entries <> '[]'",[gmdate('Y-m-d',time()+25200)]);
    }
} catch (\Throwable) { error_log('Airify daily cleanup failed'); }
$now = time();
[$before, $current] = savedHour(CACHE);
if ($before === intdiv($now, 3600) * 3600 && isset(decode($current)['stations'])) {
    echo "Current hour already cached.\n";
    exit(0);
}
foreach ([0, 6, 12] as $delay) {
    if ($delay > 0) sleep($delay);
    try {
        [$code, $body] = upstream(LIVE);
        if ($code !== 200) {
            if ($code === 503) continue;
            break;
        }
        $stamp = publishHour(CACHE, $body, time());
        echo 'Validated snapshot ' . gmdate('c', $stamp) . PHP_EOL;
        exit(0);
    } catch (\Throwable $e) {
        if (!extension_loaded('curl')) break;
    }
}
fwrite(STDERR, "No fresh valid snapshot. Previous hour retained. Check PHP cURL, HTTPS and Render status.\n");
exit(1);
