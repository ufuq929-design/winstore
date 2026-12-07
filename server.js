const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = ROOT;
const UPLOADS_DIR = path.join(ROOT, 'uploads');
const DATA_FILE = path.join(ROOT, 'data', 'store.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function readStore() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeStore(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function sendJson(res, status, payload) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => (data += chunk));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = reqUrl.pathname;
  const method = req.method;

  try {
    if (pathname === '/api/health' && method === 'GET') {
      return sendJson(res, 200, { ok: true, runtime: 'node' });
    }
    if (pathname === '/api/store' && method === 'GET') {
      return sendJson(res, 200, fs.readFileSync(DATA_FILE, 'utf8'));
    }
    if (pathname === '/api/products' && method === 'GET') {
      return sendJson(res, 200, { products: readStore().products });
    }
    if (pathname === '/api/products' && method === 'POST') {
      const body = await readBody(req);
      const store = readStore();
      if (!body.id) body.id = `prod-${Date.now()}`;
      if (!body.slug) body.slug = (body.name || body.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || body.id;
      store.products.unshift(body);
      writeStore(store);
      return sendJson(res, 201, { ok: true, product: body });
    }
    if (pathname === '/api/products/bulk-prices' && method === 'PATCH') {
      const { updates = [] } = await readBody(req);
      const map = new Map(updates.map(u => [u.id, u]));
      const store = readStore();
      for (const p of store.products) {
        const u = map.get(p.id);
        if (!u) continue;
        p.price = Number(u.price);
        if (!u.compareAtPrice || Number(u.compareAtPrice) <= 0) {
          p.compareAtPrice = null;
          if (p.badge === 'SALE') p.badge = '';
        } else {
          p.compareAtPrice = Number(u.compareAtPrice);
          if (p.compareAtPrice > p.price && !p.badge) p.badge = 'SALE';
        }
        if (u.stock !== undefined && u.stock !== null) p.stock = Number(u.stock);
      }
      writeStore(store);
      return sendJson(res, 200, { ok: true });
    }
    if (pathname.startsWith('/api/products/')) {
      const id = decodeURIComponent(pathname.slice('/api/products/'.length));
      const store = readStore();
      if (method === 'PUT') {
        const body = await readBody(req);
        const idx = store.products.findIndex(p => p.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Product not found' });
        store.products[idx] = { ...body, id };
        writeStore(store);
        return sendJson(res, 200, { ok: true, product: store.products[idx] });
      }
      if (method === 'DELETE') {
        store.products = store.products.filter(p => p.id !== id);
        writeStore(store);
        return sendJson(res, 200, { ok: true });
      }
    }
    if (pathname === '/api/collections' && method === 'POST') {
      const body = await readBody(req);
      const store = readStore();
      const slug = body.slug || (body.name || `col-${Date.now()}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const col = { ...body, id: slug, slug };
      store.collections.push(col);
      writeStore(store);
      return sendJson(res, 201, { ok: true, collection: col });
    }
    if (pathname.startsWith('/api/collections/')) {
      const id = decodeURIComponent(pathname.slice('/api/collections/'.length));
      const store = readStore();
      if (method === 'PUT') {
        const body = await readBody(req);
        const idx = store.collections.findIndex(c => c.id === id);
        if (idx !== -1) store.collections[idx] = { ...body, id };
        writeStore(store);
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'DELETE') {
        store.collections = store.collections.filter(c => c.id !== id);
        writeStore(store);
        return sendJson(res, 200, { ok: true });
      }
    }
    if (pathname === '/api/orders' && method === 'POST') {
      const body = await readBody(req);
      const store = readStore();
      const order = {
        ...body,
        id: `ORD-${1001 + store.orders.length}`,
        createdAt: new Date().toISOString(),
        status: 'Pending'
      };
      store.orders.unshift(order);
      for (const item of order.items || []) {
        const prod = store.products.find(p => p.id === item.productId);
        if (prod) prod.stock = Math.max(0, Number(prod.stock || 0) - Number(item.qty || 1));
      }
      writeStore(store);
      return sendJson(res, 201, { ok: true, order });
    }
    if (pathname.startsWith('/api/orders/') && method === 'PUT') {
      const id = decodeURIComponent(pathname.slice('/api/orders/'.length));
      const body = await readBody(req);
      const store = readStore();
      const order = store.orders.find(o => o.id === id);
      if (order && body.status) order.status = body.status;
      writeStore(store);
      return sendJson(res, 200, { ok: true });
    }
    if (pathname === '/api/settings' && method === 'PUT') {
      const body = await readBody(req);
      const store = readStore();
      store.settings = body;
      writeStore(store);
      return sendJson(res, 200, { ok: true, settings: store.settings });
    }
    if (pathname === '/api/subscribers' && method === 'POST') {
      const body = await readBody(req);
      const store = readStore();
      if (body.email && !store.subscribers.some(s => s.email === body.email)) {
        store.subscribers.unshift({ email: body.email, createdAt: new Date().toISOString() });
        writeStore(store);
      }
      return sendJson(res, 201, { ok: true });
    }
    if (pathname === '/api/upload' && method === 'POST') {
      const { filename = 'upload', dataUrl = '' } = await readBody(req);
      const match = dataUrl.match(/^data:image\/([a-zA-Z+]+);base64,(.+)$/);
      if (!match) return sendJson(res, 400, { error: 'Invalid image dataUrl' });
      const extMap = { jpeg: '.jpg', jpg: '.jpg', png: '.png', webp: '.webp', 'svg+xml': '.svg' };
      const ext = extMap[match[1].toLowerCase()] || '.png';
      const safe = path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9_-]/g, '-') || 'upload';
      const outName = `${safe}-${Date.now()}${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, outName), Buffer.from(match[2], 'base64'));
      return sendJson(res, 201, { ok: true, url: `/uploads/${outName}` });
    }

    if (pathname === '/admin' || pathname === '/admin/') {
      return serveFile(res, path.join(PUBLIC_DIR, 'admin.html'));
    }

    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const target = path.resolve(PUBLIC_DIR, rel);
    if (target.startsWith(PUBLIC_DIR) && fs.existsSync(target) && fs.statSync(target).isFile()) {
      return serveFile(res, target);
    }

    if (!pathname.startsWith('/api/')) {
      return serveFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`WIN STORE running at http://localhost:${PORT} (Admin: http://localhost:${PORT}/admin)`);
});
