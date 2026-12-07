<?php
error_reporting(0);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

$dataFile = __DIR__ . '/data/store.json';
$uploadsDir = __DIR__ . '/uploads';

if (!is_dir($uploadsDir)) {
  @mkdir($uploadsDir, 0755, true);
}

function readStore($file) {
  if (!file_exists($file)) return ['settings' => [], 'collections' => [], 'products' => [], 'orders' => [], 'subscribers' => []];
  $raw = file_get_contents($file);
  $decoded = json_decode($raw, true);
  return is_array($decoded) ? $decoded : ['settings' => [], 'collections' => [], 'products' => [], 'orders' => [], 'subscribers' => []];
}

function writeStore($file, $data) {
  $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  if (@file_put_contents($file, $json, LOCK_EX) === false) {
    http_response_code(500);
    echo json_encode(['error' => 'Cannot write data/store.json — set file permission to 666 or 755 in File Manager.']);
    exit;
  }
}

function readBody() {
  $raw = file_get_contents('php://input');
  if (!$raw) return [];
  $data = json_decode($raw, true);
  return is_array($data) ? $data : [];
}

$action = isset($_GET['action']) ? $_GET['action'] : 'store';
$id = isset($_GET['id']) ? $_GET['id'] : '';
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'POST' && isset($_GET['_op'])) {
  $op = strtoupper($_GET['_op']);
  if (in_array($op, ['PUT', 'PATCH', 'DELETE'])) $method = $op;
}

if ($method === 'OPTIONS') {
  http_response_code(204);
  exit;
}

if ($action === 'health') {
  echo json_encode(['ok' => true, 'runtime' => 'php']);
  exit;
}

if ($action === 'store' && $method === 'GET') {
  echo file_get_contents($dataFile);
  exit;
}

if ($action === 'bulk-prices' && ($method === 'PATCH' || $method === 'POST')) {
  $body = readBody();
  $updates = isset($body['updates']) ? $body['updates'] : [];
  $map = [];
  foreach ($updates as $u) {
    if (isset($u['id'])) $map[$u['id']] = $u;
  }
  $store = readStore($dataFile);
  foreach ($store['products'] as &$p) {
    if (isset($map[$p['id']])) {
      $u = $map[$p['id']];
      $p['price'] = floatval($u['price']);
      if (!isset($u['compareAtPrice']) || $u['compareAtPrice'] === '' || $u['compareAtPrice'] === null || floatval($u['compareAtPrice']) <= 0) {
        $p['compareAtPrice'] = null;
        if (isset($p['badge']) && $p['badge'] === 'SALE') $p['badge'] = '';
      } else {
        $p['compareAtPrice'] = floatval($u['compareAtPrice']);
        if ($p['compareAtPrice'] > $p['price'] && empty($p['badge'])) $p['badge'] = 'SALE';
      }
      if (isset($u['stock']) && $u['stock'] !== null) {
        $p['stock'] = intval($u['stock']);
      }
    }
  }
  unset($p);
  writeStore($dataFile, $store);
  echo json_encode(['ok' => true]);
  exit;
}

if ($action === 'products') {
  $store = readStore($dataFile);
  if ($method === 'GET') {
    echo json_encode(['products' => $store['products']]);
    exit;
  }
  if ($method === 'POST') {
    $body = readBody();
    if (empty($body['id'])) $body['id'] = 'prod-' . round(microtime(true) * 1000);
    if (empty($body['slug'])) {
      $slug = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($body['name'] ?? $body['id'])), '-');
      $body['slug'] = $slug ?: $body['id'];
    }
    array_unshift($store['products'], $body);
    writeStore($dataFile, $store);
    http_response_code(201);
    echo json_encode(['ok' => true, 'product' => $body]);
    exit;
  }
  if ($method === 'PUT' && $id !== '') {
    $body = readBody();
    $found = false;
    foreach ($store['products'] as $idx => $p) {
      if ($p['id'] === $id) {
        $body['id'] = $id;
        $store['products'][$idx] = $body;
        $found = true;
        break;
      }
    }
    if (!$found) { http_response_code(404); echo json_encode(['error' => 'Not found']); exit; }
    writeStore($dataFile, $store);
    echo json_encode(['ok' => true, 'product' => $body]);
    exit;
  }
  if ($method === 'DELETE' && $id !== '') {
    $store['products'] = array_values(array_filter($store['products'], function ($p) use ($id) {
      return $p['id'] !== $id;
    }));
    writeStore($dataFile, $store);
    echo json_encode(['ok' => true]);
    exit;
  }
}

if ($action === 'collections') {
  $store = readStore($dataFile);
  if ($method === 'POST') {
    $body = readBody();
    $slug = !empty($body['slug']) ? $body['slug'] : trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($body['name'] ?? '')), '-');
    if (!$slug) $slug = 'col-' . round(microtime(true) * 1000);
    $body['id'] = $slug;
    $body['slug'] = $slug;
    $store['collections'][] = $body;
    writeStore($dataFile, $store);
    http_response_code(201);
    echo json_encode(['ok' => true, 'collection' => $body]);
    exit;
  }
  if ($method === 'PUT' && $id !== '') {
    $body = readBody();
    foreach ($store['collections'] as $idx => $c) {
      if ($c['id'] === $id) {
        $body['id'] = $id;
        $store['collections'][$idx] = $body;
        break;
      }
    }
    writeStore($dataFile, $store);
    echo json_encode(['ok' => true]);
    exit;
  }
  if ($method === 'DELETE' && $id !== '') {
    $store['collections'] = array_values(array_filter($store['collections'], function ($c) use ($id) {
      return $c['id'] !== $id;
    }));
    writeStore($dataFile, $store);
    echo json_encode(['ok' => true]);
    exit;
  }
}

if ($action === 'orders') {
  $store = readStore($dataFile);
  if ($method === 'POST') {
    $body = readBody();
    $body['id'] = 'ORD-' . (1001 + count($store['orders']));
    $body['createdAt'] = gmdate('c');
    $body['status'] = 'Pending';
    array_unshift($store['orders'], $body);
    foreach (($body['items'] ?? []) as $item) {
      foreach ($store['products'] as &$p) {
        if ($p['id'] === ($item['productId'] ?? '')) {
          $p['stock'] = max(0, intval($p['stock']) - intval($item['qty'] ?? 1));
        }
      }
      unset($p);
    }
    writeStore($dataFile, $store);
    http_response_code(201);
    echo json_encode(['ok' => true, 'order' => $body]);
    exit;
  }
  if ($method === 'PUT' && $id !== '') {
    $body = readBody();
    foreach ($store['orders'] as &$o) {
      if ($o['id'] === $id && !empty($body['status'])) {
        $o['status'] = $body['status'];
      }
    }
    unset($o);
    writeStore($dataFile, $store);
    echo json_encode(['ok' => true]);
    exit;
  }
}

if ($action === 'settings' && ($method === 'PUT' || $method === 'POST')) {
  $body = readBody();
  $store = readStore($dataFile);
  $store['settings'] = $body;
  writeStore($dataFile, $store);
  echo json_encode(['ok' => true, 'settings' => $store['settings']]);
  exit;
}

if ($action === 'subscribers' && $method === 'POST') {
  $body = readBody();
  $store = readStore($dataFile);
  $email = trim($body['email'] ?? '');
  if ($email !== '') {
    $exists = false;
    foreach ($store['subscribers'] as $s) {
      if (($s['email'] ?? '') === $email) { $exists = true; break; }
    }
    if (!$exists) {
      array_unshift($store['subscribers'], ['email' => $email, 'createdAt' => gmdate('c')]);
      writeStore($dataFile, $store);
    }
  }
  http_response_code(201);
  echo json_encode(['ok' => true]);
  exit;
}

if ($action === 'upload' && $method === 'POST') {
  $body = readBody();
  $dataUrl = $body['dataUrl'] ?? '';
  if (!preg_match('/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/', $dataUrl, $m)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid image dataUrl']);
    exit;
  }
  $extMap = ['jpeg' => '.jpg', 'jpg' => '.jpg', 'png' => '.png', 'webp' => '.webp', 'svg+xml' => '.svg'];
  $ext = $extMap[strtolower($m[1])] ?? '.png';
  $base = preg_replace('/[^a-zA-Z0-9_-]/', '-', pathinfo($body['filename'] ?? 'upload', PATHINFO_FILENAME)) ?: 'upload';
  $outName = $base . '-' . round(microtime(true) * 1000) . $ext;
  @file_put_contents($uploadsDir . '/' . $outName, base64_decode($m[2]));
  http_response_code(201);
  echo json_encode(['ok' => true, 'url' => 'uploads/' . $outName]);
  exit;
}

http_response_code(404);
echo json_encode(['error' => 'Not found']);
