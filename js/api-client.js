(() => {
  const STATIC_DB_KEY = 'winstore_static_db_v3';
  let detectedMode = null;

  async function detectMode() {
    if (detectedMode) return detectedMode;
    try {
      const r = await fetch('api/health', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j && j.ok) { detectedMode = 'node'; return detectedMode; }
      }
    } catch {}
    try {
      const r = await fetch('api.php?action=health', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        if (j && j.ok) { detectedMode = 'php'; return detectedMode; }
      }
    } catch {}
    detectedMode = 'static';
    return detectedMode;
  }

  async function getStaticStore() {
    try { localStorage.removeItem('winstore_static_db_v1'); } catch {}
    let remote = null;
    try {
      const res = await fetch('data/store.json?v=' + Date.now(), { cache: 'no-store' });
      if (res.ok) remote = await res.json();
    } catch {}

    let cached = null;
    try {
      const raw = localStorage.getItem(STATIC_DB_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch {}

    if (remote && (!cached || Number(remote.dataVersion || 0) > Number(cached.dataVersion || 0))) {
      localStorage.setItem(STATIC_DB_KEY, JSON.stringify(remote));
      return remote;
    }
    if (cached) return cached;
    if (remote) {
      localStorage.setItem(STATIC_DB_KEY, JSON.stringify(remote));
      return remote;
    }
    throw new Error('Cannot load data/store.json');
  }

  function saveStaticStore(data) {
    localStorage.setItem(STATIC_DB_KEY, JSON.stringify(data));
  }

  function assetUrl(url) {
    if (!url) return 'images/prod-oversized-hoodie.jpg';
    if (/^(https?:|data:|blob:)/i.test(url)) return url;
    return String(url).replace(/^\/+/, '');
  }

  async function apiFetch(nodeUrl, phpUrl, options = {}) {
    const mode = await detectMode();
    const target = mode === 'php' ? phpUrl : nodeUrl;
    const opts = { ...options };
    if (mode === 'php' && opts.method && !['GET', 'POST'].includes(opts.method.toUpperCase())) {
      opts.method = 'POST';
    }
    const res = await fetch(target, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  window.WinstoreAPI = {
    assetUrl,
    async getMode() { return detectMode(); },

    async getStore() {
      const mode = await detectMode();
      if (mode === 'static') return getStaticStore();
      const target = mode === 'php' ? 'api.php?action=store' : 'api/store';
      const res = await fetch(target, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load store');
      return res.json();
    },

    async bulkUpdatePrices(updates) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        const map = new Map(updates.map(u => [u.id, u]));
        for (const p of db.products) {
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
        saveStaticStore(db);
        return { ok: true };
      }
      return apiFetch('api/products/bulk-prices', 'api.php?action=bulk-prices', {
        method: mode === 'php' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates })
      });
    },

    async saveProduct(product, isEdit) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        if (isEdit) {
          const idx = db.products.findIndex(p => p.id === product.id);
          if (idx !== -1) db.products[idx] = product;
        } else {
          product.id = product.id || `prod-${Date.now()}`;
          db.products.unshift(product);
        }
        saveStaticStore(db);
        return { ok: true, product };
      }
      const nodeUrl = isEdit ? `api/products/${encodeURIComponent(product.id)}` : 'api/products';
      const phpUrl = isEdit ? `api.php?action=products&_op=put&id=${encodeURIComponent(product.id)}` : 'api.php?action=products';
      return apiFetch(nodeUrl, phpUrl, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product)
      });
    },

    async deleteProduct(id) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        db.products = db.products.filter(p => p.id !== id);
        saveStaticStore(db);
        return { ok: true };
      }
      return apiFetch(`api/products/${encodeURIComponent(id)}`, `api.php?action=products&_op=delete&id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
    },

    async saveCollection(col, isEdit) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        if (isEdit) {
          const idx = db.collections.findIndex(c => c.id === col.id);
          if (idx !== -1) db.collections[idx] = col;
        } else {
          col.id = col.slug;
          db.collections.push(col);
        }
        saveStaticStore(db);
        return { ok: true, collection: col };
      }
      const nodeUrl = isEdit ? `api/collections/${encodeURIComponent(col.id)}` : 'api/collections';
      const phpUrl = isEdit ? `api.php?action=collections&_op=put&id=${encodeURIComponent(col.id)}` : 'api.php?action=collections';
      return apiFetch(nodeUrl, phpUrl, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(col)
      });
    },

    async deleteCollection(id) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        db.collections = db.collections.filter(c => c.id !== id);
        saveStaticStore(db);
        return { ok: true };
      }
      return apiFetch(`api/collections/${encodeURIComponent(id)}`, `api.php?action=collections&_op=delete&id=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
    },

    async createOrder(orderPayload) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        const order = {
          ...orderPayload,
          id: `ORD-${1001 + db.orders.length}`,
          createdAt: new Date().toISOString(),
          status: 'Pending'
        };
        db.orders.unshift(order);
        for (const item of order.items || []) {
          const prod = db.products.find(p => p.id === item.productId);
          if (prod) prod.stock = Math.max(0, Number(prod.stock || 0) - Number(item.qty || 1));
        }
        saveStaticStore(db);
        return { ok: true, order };
      }
      return apiFetch('api/orders', 'api.php?action=orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload)
      });
    },

    async updateOrderStatus(id, status) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        const o = db.orders.find(x => x.id === id);
        if (o) o.status = status;
        saveStaticStore(db);
        return { ok: true };
      }
      return apiFetch(`api/orders/${encodeURIComponent(id)}`, `api.php?action=orders&_op=put&id=${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
    },

    async saveSettings(settings) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        db.settings = settings;
        saveStaticStore(db);
        return { ok: true, settings };
      }
      return apiFetch('api/settings', 'api.php?action=settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
    },

    async addSubscriber(email) {
      const mode = await detectMode();
      if (mode === 'static') {
        const db = await getStaticStore();
        if (email && !db.subscribers.some(s => s.email === email)) {
          db.subscribers.unshift({ email, createdAt: new Date().toISOString() });
          saveStaticStore(db);
        }
        return { ok: true };
      }
      return apiFetch('api/subscribers', 'api.php?action=subscribers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
    },

    async uploadImage(filename, dataUrl) {
      const mode = await detectMode();
      if (mode === 'static') {
        return { ok: true, url: dataUrl };
      }
      return apiFetch('api/upload', 'api.php?action=upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, dataUrl })
      });
    },

    async resetStaticCache() {
      localStorage.removeItem(STATIC_DB_KEY);
      return getStaticStore();
    }
  };
})();
