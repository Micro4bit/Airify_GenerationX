<?php
declare(strict_types=1);

namespace AFGX;

const SITE = 'https://airify.micro4bit.com';
const ENGINE = 'https://airify-generationx.onrender.com';
const COOKIE = '__Host-afgx_site';
const LIVE = '/api/v2/areas?source=air4thai';
const CACHE = __DIR__ . '/state/air4thai.json';
const MAX_AGE = 7200;

function valid(bool $value): void {
    if (!$value) throw new \RuntimeException('Unexpected data');
}

function fields(array $data, array $expected): void {
    valid(count($data) === count($expected) && !array_diff($expected, array_keys($data)));
}

function decode(string $body): array {
    $data = json_decode($body, true, 12, JSON_THROW_ON_ERROR);
    valid(is_array($data));
    return $data;
}

// Validate the complete public v2 contract before replacing a good hour.
function verifyHour(string $body, int $now): int {
    $document = decode($body);
    fields($document, ['observedAt','source','results','method','unit']);
    valid($document['source'] === 'air4thai' && $document['unit'] === 'µg/m³'
        && $document['method'] === 'IDW-3' && is_string($document['observedAt']));
    $time = strtotime($document['observedAt']);
    valid(is_int($time) && gmdate('Y-m-d\TH:00:00.000\Z', $time) === $document['observedAt']
        && $time <= $now && $time >= $now - MAX_AGE);
    valid(is_array($document['results']) && array_is_list($document['results']) && count($document['results']) === 105);
    $unique = [];
    $covered = 0;
    foreach ($document['results'] as $row) {
        fields($row, ['id','name','x','y','lat','lon','status','pm25']);
        valid(is_string($row['name']) && $row['name'] !== '' && is_string($row['id'])
            && preg_match('/^bkk-([A-J])([1-9]|10|11)$/D', $row['id'], $m) === 1
            && !isset($unique[$row['id']]));
        $unique[$row['id']] = true;
        $line = ord($m[1]) - 65;
        foreach (['x','y','lat','lon'] as $key) {
            valid((is_float($row[$key]) || is_int($row[$key])) && is_finite($row[$key]));
        }
        valid($row['x'] <= 10000 && $row['x'] == ((int)$m[2]-1)*1000 + ($line%2)*500
            && abs($row['y'] - $line*500*sqrt(3)) < 0.001
            && abs($row['lat'] - 13.7563) < 0.1 && abs($row['lon'] - 100.5018) < 0.1);
        if ($row['status'] === 'ok') {
            $v = $row['pm25'];
            valid((is_float($v) || is_int($v)) && is_finite($v) && $v >= 0);
            $covered++;
        } else {
            valid($row['status'] === 'unavailable' && $row['pm25'] === null);
        }
    }
    valid($covered > 0);
    return $time;
}

// The host, methods, paths, header set and maximum response size are fixed.
function upstream(string $path, ?array $payload = null, string $token = ''): array {
    valid(in_array($path, [LIVE, '/api/trial/session', '/api/trial/login', '/api/trial/signup',
        '/api/trial/logout', '/api/trial/favorite'], true));
    $request = curl_init(ENGINE . $path);
    $headers = ['Accept: application/json'];
    if ($payload !== null) {
        $headers[] = 'Content-Type: application/json';
        $headers[] = 'Origin: ' . ENGINE;
        curl_setopt($request, CURLOPT_POSTFIELDS, json_encode((object)$payload, JSON_THROW_ON_ERROR));
    }
    if ($token !== '') {
        valid(preg_match('/^[a-f0-9]{64}$/D', $token) === 1);
        $headers[] = 'Cookie: __Host-afgx_trial=' . $token;
    }
    $body = '';
    $newToken = null;
    curl_setopt_array($request, [
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_CONNECTTIMEOUT => 12,
        CURLOPT_TIMEOUT => $path === LIVE ? 75 : ($payload === null ? 18 : 40),
        CURLOPT_WRITEFUNCTION => static function ($ch, string $chunk) use (&$body): int {
            if (strlen($body) + strlen($chunk) > 131072) return 0;
            $body .= $chunk;
            return strlen($chunk);
        },
        CURLOPT_HEADERFUNCTION => static function ($ch, string $header) use (&$newToken): int {
            if (preg_match('/^Set-Cookie:\s*__Host-afgx_trial=([0-9a-f]{64});/i', $header, $m)) {
                $newToken = $m[1];
            }
            return strlen($header);
        }
    ]);
    valid(curl_exec($request) !== false);
    $status = curl_getinfo($request, CURLINFO_RESPONSE_CODE);
    valid(str_starts_with(strtolower((string)curl_getinfo($request, CURLINFO_CONTENT_TYPE)), 'application/json'));
    return [$status, $body, $newToken];
}

function savedHour(string $file): array {
    if (!is_file($file)) return [0, null];
    $raw = @file_get_contents($file);
    if (!$raw || !preg_match('/^\{"source":"air4thai","observedAt":"([0-9T:.Z-]+)"/D', $raw, $m)) {
        return [0, null];
    }
    return [strtotime($m[1]) ?: 0, $raw];
}

// Only the scheduled CLI task writes here. Serialize a canonical envelope and
// rename within a single directory so a request never sees a partial write.
function publishHour(string $file, string $raw, int $now): int {
    $stamp = verifyHour($raw, $now);
    [$previous] = savedHour($file);
    if ($previous > $stamp && $previous <= $now) throw new \RuntimeException('Refused older snapshot');
    if ($stamp === $previous) return $stamp;
    $snapshot = decode($raw);
    $body = json_encode(['source'=>'air4thai','observedAt'=>$snapshot['observedAt']] + $snapshot,
        JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    $tmp = tempnam(dirname($file), 'gx-');
    valid(is_string($tmp));
    try {
        valid(file_put_contents($tmp, $body) === strlen($body));
        valid(rename($tmp, $file));
    } finally {
        if (is_file($tmp)) unlink($tmp);
    }
    return $stamp;
}
