(() => {
  const CART_KEY = 'winstore_cart_v1';

  const state = {
    store: null,
    activeTab: null,
    carouselOffset: 0,
    heroShowcaseIdx: 0,
    heroAnimFrame: null,
    cart: loadCart(),
    crossSellIdx: 0,
    filters: {
      sort: 'featured',
      inStockOnly: false,
      minPrice: '',
      maxPrice: '',
      color: '',
      size: ''
    },
    pdp: {
      imgIdx: 0,
      color: '',
      size: '',
      qty: 1,
      mode3d: true,
      rotX: -4,
      rotY: 10,
      zoom: 1
    }
  };

  function loadCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
  }

  function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
    renderCartBadge();
  }

  function fmtPrice(val) {
    const currency = state.store?.settings?.currency || 'LE';
    const num = Number(val || 0);
    return `${currency} ${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const el = document.getElementById('toastEl');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  const asset = u => window.WinstoreAPI.assetUrl(u);

  async function fetchStore() {
    state.store = await window.WinstoreAPI.getStore();
    state.store.collections = Array.isArray(state.store.collections) ? state.store.collections : [];
    state.store.products = Array.isArray(state.store.products) ? state.store.products : [];
    applySettingsToChrome();
  }

  function applySettingsToChrome() {
    const s = state.store.settings || {};
    const nameEn = s.storeName || 'WIN STORE';
    const logoUrl = asset(s.logoUrl || 'images/winstore-logo.png');
    document.title = `${nameEn} — Luxury 3D Streetwear Flagship`;

    const track = document.getElementById('announcementTrack');
    const ann = esc(s.announcementText || 'WIN STORE · BLANK SEASON 27 JUST BEGUN');
    track.innerHTML = `<span>${ann}</span><span>${ann}</span><span>${ann}</span>`;

    document.getElementById('headerLogoImg').src = logoUrl;
    document.getElementById('drawerLogoImg').src = logoUrl;
    document.getElementById('footerLogoImg').src = logoUrl;
    document.getElementById('footerCopyright').textContent = `© 2026 ${nameEn}`;
    const addrEl = document.getElementById('footerAddressText');
    if (addrEl) addrEl.textContent = s.contactAddress || '';
    const contactEl = document.getElementById('footerContactText');
    if (contactEl) contactEl.textContent = s.contactEmail || '';
  }

  function getCurrentRoute() {
    if (window.location.hash && window.location.hash.startsWith('#/')) {
      return window.location.hash.slice(1).replace(/\/+$/, '') || '/';
    }
    const p = window.location.pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '') || '/';
    return p;
  }

  function navigate(path) {
    closeAllDrawers();
    const clean = path.startsWith('#') ? path.slice(1) : path;
    const norm = clean.startsWith('/') ? clean : `/${clean}`;
    window.location.hash = `#${norm}`;
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderRoute();
  }

  function updateHeaderStyle(isHome) {
    const header = document.getElementById('siteHeader');
    if (isHome) {
      header.classList.add('over-hero');
      header.classList.remove('solid');
      onScrollHeader();
    } else {
      header.classList.remove('over-hero');
      header.classList.add('solid');
      header.classList.remove('scrolled');
    }
  }

  function onScrollHeader() {
    const header = document.getElementById('siteHeader');
    header.classList.toggle('scrolled', window.scrollY > 34);
  }

  function renderRoute() {
    if (!state.store) return;
    if (state.heroAnimFrame) {
      cancelAnimationFrame(state.heroAnimFrame);
      state.heroAnimFrame = null;
    }

    const path = getCurrentRoute();
    const main = document.getElementById('appMain');

    if (path === '/') {
      updateHeaderStyle(true);
      main.className = '';
      renderHome(main);
      return;
    }

    updateHeaderStyle(false);
    main.className = 'page-offset';

    if (path.startsWith('/collections/')) {
      renderCollectionPage(main, decodeURIComponent(path.slice('/collections/'.length)));
      return;
    }

    if (path.startsWith('/products/')) {
      renderProductPage(main, decodeURIComponent(path.slice('/products/'.length)));
      return;
    }

    if (path === '/pages/our-branch') {
      renderBranchPage(main);
      return;
    }

    renderHome(main);
  }

  function productCardHTML(p) {
    const firstColor = Array.isArray(p.colors) && p.colors[0] ? p.colors[0] : null;
    const img = asset((firstColor && firstColor.image) || (p.images && p.images[0]) || 'images/prod-oversized-hoodie.jpg');
    const isSoldOut = Number(p.stock) <= 0;
    const isSale = !isSoldOut && p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price);
    const badgeText = isSoldOut ? 'SOLD OUT' : (p.badge || (isSale ? 'SALE' : ''));
    const colors = Array.isArray(p.colors) ? p.colors : [];

    return `
      <article class="product-card" data-tilt-card data-card-id="${esc(p.id)}" data-selected-color="${esc(firstColor ? firstColor.name : 'Default')}" data-selected-img="${esc(img)}">
        <div class="product-card-inner">
          <div class="product-media">
            ${badgeText ? `<span class="product-badge ${isSoldOut ? 'soldout' : ''}">${esc(badgeText)}</span>` : ''}
            <a href="#/products/${esc(p.slug)}" data-route="/products/${esc(p.slug)}" style="display:block;width:100%;height:100%;">
              <img class="card-main-img" src="${esc(img)}" alt="${esc(p.name)}" loading="lazy" />
            </a>
            <div class="card-glare"></div>
            ${!isSoldOut ? `<button type="button" class="quick-add-btn" data-quick-add="${esc(p.id)}" title="Quick Add">+</button>` : ''}
          </div>
          <div class="product-info">
            <a href="#/products/${esc(p.slug)}" data-route="/products/${esc(p.slug)}" class="product-title">${esc(p.name)}</a>
            <div class="product-price-row">
              ${isSale ? `<span class="price-compare">${fmtPrice(p.compareAtPrice)}</span>` : ''}
              <span>${fmtPrice(p.price)}</span>
            </div>
            ${colors.length > 0 ? `
              <div class="card-swatches-preview">
                ${colors.slice(0, 6).map((c, idx) => `
                  <button type="button" class="card-swatch-dot ${idx === 0 ? 'active' : ''}"
                    style="background:${esc(c.hex)};"
                    title="${esc(c.name)}"
                    data-card-color="${esc(c.name)}"
                    data-card-img="${esc(asset(c.image || img))}"></button>
                `).join('')}
                ${colors.length > 6 ? `<span class="card-swatch-more">+${colors.length - 6}</span>` : ''}
              </div>
            ` : ''}
          </div>
        </div>
      </article>
    `;
  }

  function bindCard3DTilt(root) {
    root.querySelectorAll('[data-tilt-card]').forEach(card => {
      const inner = card.querySelector('.product-card-inner');
      const glare = card.querySelector('.card-glare');
      if (!inner) return;
      card.addEventListener('mousemove', e => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 11;
        const ry = (px - 0.5) * 11;
        inner.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
        if (glare) {
          glare.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
          glare.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
        }
      });
      card.addEventListener('mouseleave', () => {
        inner.style.transform = 'rotateX(0deg) rotateY(0deg) translateY(0px)';
      });
    });
  }

  function startHero3DCanvas() {
    const canvas = document.getElementById('hero3dCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    let mouseX = 0, mouseY = 0;

    function resize() {
      w = canvas.width = canvas.offsetWidth || window.innerWidth;
      h = canvas.height = canvas.offsetHeight || window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', e => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 0.8;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 0.8;
    }, { passive: true });

    const oct = [[0, -1.35, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1.35, 0]];
    const edges = [[0,1],[0,2],[0,3],[0,4],[5,1],[5,2],[5,3],[5,4],[1,2],[2,3],[3,4],[4,1]];
    const particles = Array.from({ length: 65 }, () => ({
      x: (Math.random() - 0.5) * 4.5,
      y: (Math.random() - 0.5) * 3.0,
      z: (Math.random() - 0.5) * 3.0 + 2.5,
      r: Math.random() * 1.8 + 0.6,
      s: Math.random() * 0.004 + 0.001
    }));

    let angle = 0;
    function project(x, y, z, scale) {
      const dist = 3.2 + z;
      if (dist <= 0.1) return null;
      return [w * 0.72 + (x / dist) * scale, h * 0.50 + (y / dist) * scale];
    }

    function rotY(p, a) {
      const c = Math.cos(a), s = Math.sin(a);
      return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
    }

    function rotX(p, a) {
      const c = Math.cos(a), s = Math.sin(a);
      return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
    }

    function tick() {
      if (!document.getElementById('hero3dCanvas')) return;
      ctx.clearRect(0, 0, w, h);
      angle += 0.0055;

      particles.forEach(pt => {
        pt.y -= pt.s;
        if (pt.y < -1.6) pt.y = 1.6;
        const px = w * 0.5 + ((pt.x + mouseX * 0.4) / pt.z) * (w * 0.45);
        const py = h * 0.5 + ((pt.y + mouseY * 0.4) / pt.z) * (h * 0.45);
        ctx.fillStyle = `rgba(234, 219, 195, ${Math.max(0.08, 0.48 - pt.z * 0.1)})`;
        ctx.beginPath();
        ctx.arc(px, py, pt.r, 0, Math.PI * 2);
        ctx.fill();
      });

      const scale = Math.min(w, h) * 0.52;
      const pts2d = oct.map(v => {
        let p = rotY(v, angle + mouseX * 0.6);
        p = rotX(p, 0.35 + mouseY * 0.4);
        return project(p[0], p[1], p[2] + 0.5, scale);
      });

      ctx.strokeStyle = 'rgba(214, 195, 165, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      edges.forEach(([a, b]) => {
        if (!pts2d[a] || !pts2d[b]) return;
        ctx.moveTo(pts2d[a][0], pts2d[a][1]);
        ctx.lineTo(pts2d[b][0], pts2d[b][1]);
      });
      ctx.stroke();

      state.heroAnimFrame = requestAnimationFrame(tick);
    }

    state.heroAnimFrame = requestAnimationFrame(tick);
  }

  function renderHome(main) {
    const s = state.store.settings || {};
    const collections = state.store.collections || [];
    const products = state.store.products || [];

    const heroPool = [
      { label: 'LOOKBOOK', name: 'WINTER 27 SIGNATURE', price: products[0]?.price || 700, img: asset(s.heroImage || 'images/hero-lookbook.jpg'), slug: products[0]?.slug || 'oversized-hoodie' },
      ...products.slice(0, 3).map((p, idx) => ({
        label: `0${idx + 1}`,
        name: p.name,
        price: p.price,
        img: asset((p.images && p.images[0]) || 'images/prod-oversized-hoodie.jpg'),
        slug: p.slug
      }))
    ];

    const featured = heroPool[state.heroShowcaseIdx % heroPool.length];
    const carouselCols = collections.filter(c => c.showInCarousel).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const tabCols = collections.filter(c => c.showInTabs).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    if (!state.activeTab || !tabCols.some(c => c.slug === state.activeTab)) {
      state.activeTab = tabCols[0]?.slug || collections[0]?.slug || 'all';
    }

    const visibleCarousel = [];
    if (carouselCols.length > 0) {
      for (let i = 0; i < Math.min(4, carouselCols.length); i++) {
        visibleCarousel.push(carouselCols[(state.carouselOffset + i) % carouselCols.length]);
      }
    }

    const tabProducts = products.filter(p => Array.isArray(p.collections) && p.collections.includes(state.activeTab));

    main.innerHTML = `
      <!-- Luxury 3D Interactive Hero Showroom -->
      <section class="hero-3d-section">
        <canvas id="hero3dCanvas"></canvas>
        <div class="hero-3d-grid-floor"></div>

        <div class="hero-3d-container">
          <div>
            <div class="hero-eyebrow-pill">
              <span class="hero-pulse-dot"></span>
              <span>${esc(s.storeName || 'WIN STORE')} · 3D ATELIER</span>
            </div>
            <div class="hero-3d-subtitle">${esc(s.heroSubtitle || 'WIN STORE ATELIER · WINTER 27')}</div>
            <h1 class="hero-3d-title">${esc(s.heroTitle || 'MADE TO BE YOURS')}</h1>
            <p class="hero-3d-desc">
              Sculpted heavyweight 480GSM Egyptian cotton silhouettes crafted in Cairo. Explore interactive 3D garments, refined boxy fits, and limited seasonal drops.
            </p>
            <div class="hero-3d-actions">
              <a href="${esc(s.heroCtaLink || '/collections/winter-27')}" data-route="${esc(s.heroCtaLink || '/collections/winter-27')}" class="hero-btn-gold">${esc(s.heroCtaText || 'SHOP NOW')}</a>
              <button type="button" class="hero-btn-glass" id="heroScrollDown">EXPLORE COLLECTION &darr;</button>
            </div>
            <div class="hero-metrics-row">
              <div class="hero-metric"><strong>480 GSM</strong><span>Egyptian Fleece</span></div>
              <div class="hero-metric"><strong>20,000+</strong><span>${esc(s.heroRatingText || 'Trusted Clients')}</span></div>
              <div class="hero-metric"><strong>3D VIEW</strong><span>Interactive Showroom</span></div>
            </div>
          </div>

          <div class="hero-stage-col">
            <div class="stage-3d-scene" id="hero3dScene">
              <div class="stage-3d-object" id="hero3dObject">
                <div class="stage-3d-halo"></div>
                <div class="float-tag-3d float-tag-top">
                  <div class="float-tag-label">EDITION</div>
                  <div class="float-tag-val">WIN STORE 27</div>
                </div>
                <div class="stage-3d-frame">
                  <img src="${esc(featured.img)}" alt="${esc(featured.name)}" id="hero3dImg" />
                  <div class="stage-3d-glare" id="hero3dGlare"></div>
                </div>
                <a href="#/products/${esc(featured.slug)}" data-route="/products/${esc(featured.slug)}" class="float-tag-3d float-tag-bottom">
                  <div class="float-tag-label">FEATURED PIECE</div>
                  <div class="float-tag-val" id="hero3dTitle">${esc(featured.name)}</div>
                  <div style="font-size:12px;color:#eadbc3;margin-top:3px;" id="hero3dPrice">${fmtPrice(featured.price)} &rarr;</div>
                </a>
              </div>
            </div>

            <div class="stage-controls-bar">
              ${heroPool.map((item, idx) => `
                <button type="button" class="stage-switch-btn ${idx === (state.heroShowcaseIdx % heroPool.length) ? 'active' : ''}" data-hero-idx="${idx}">
                  ${esc(item.label)}
                </button>
              `).join('')}
            </div>
            <div class="drag-3d-hint">DRAG OR MOVE CURSOR TO ROTATE IN 3D</div>
          </div>
        </div>
      </section>

      <!-- Dark Luxury 3D Category Gallery -->
      <section class="category-section" id="categoryStrip">
        <div class="section-header-luxury">
          <div>
            <div class="section-kicker">CURATED SILHOUETTES</div>
            <h2 class="section-title-white">SHOP BY CATEGORY</h2>
          </div>
          <a href="#/collections/all" data-route="/collections/all" class="hero-btn-glass" style="padding:10px 20px;">VIEW ALL PIECES</a>
        </div>

        <div class="category-carousel-wrap">
          <button type="button" class="carousel-arrow prev" id="catPrevBtn" aria-label="Previous">&#10094;</button>
          <div class="category-track">
            ${visibleCarousel.map(col => `
              <a href="#/collections/${esc(col.slug)}" data-route="/collections/${esc(col.slug)}" class="category-tile">
                <img src="${esc(asset(col.image || 'images/cat-hoodies.png'))}" alt="${esc(col.name)}" />
                <div class="category-tile-meta">
                  <div>
                    <div class="category-tile-sub">WIN STORE CAPSULE</div>
                    <div class="category-tile-label">${esc(col.name)}</div>
                  </div>
                  <span style="color:#eadbc3;font-size:16px;">&rarr;</span>
                </div>
              </a>
            `).join('')}
          </div>
          <button type="button" class="carousel-arrow next" id="catNextBtn" aria-label="Next">&#10095;</button>
        </div>
      </section>

      <!-- Discover By Collection -->
      <section class="discover-section">
        <h2 class="section-heading">DISCOVER BY COLLECTION</h2>
        <div class="section-sub-center">INTERACTIVE 3D SHOWCASE · SAME ICONIC PRICES</div>
        <div class="collection-tabs" role="tablist">
          ${tabCols.map(c => `
            <button type="button" class="tab-btn ${c.slug === state.activeTab ? 'active' : ''}" data-tab-slug="${esc(c.slug)}">
              ${esc(c.name)}
            </button>
          `).join('')}
        </div>
        <div class="product-grid" id="homeCollectionGrid">
          ${tabProducts.map(productCardHTML).join('')}
        </div>
        <div class="view-all-wrap">
          <a href="#/collections/${esc(state.activeTab)}" data-route="/collections/${esc(state.activeTab)}" class="btn-black">VIEW ALL</a>
        </div>
      </section>
    `;

    startHero3DCanvas();
    bindHero3DInteraction();
    bindCard3DTilt(main);

    document.getElementById('heroScrollDown')?.addEventListener('click', () => {
      document.getElementById('categoryStrip')?.scrollIntoView({ behavior: 'smooth' });
    });

    main.querySelectorAll('[data-hero-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.heroShowcaseIdx = Number(btn.getAttribute('data-hero-idx'));
        renderHome(main);
      });
    });

    document.getElementById('catPrevBtn')?.addEventListener('click', () => {
      if (carouselCols.length > 0) {
        state.carouselOffset = (state.carouselOffset - 1 + carouselCols.length) % carouselCols.length;
        renderHome(main);
      }
    });

    document.getElementById('catNextBtn')?.addEventListener('click', () => {
      if (carouselCols.length > 0) {
        state.carouselOffset = (state.carouselOffset + 1) % carouselCols.length;
        renderHome(main);
      }
    });

    main.querySelectorAll('[data-tab-slug]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.getAttribute('data-tab-slug');
        renderHome(main);
      });
    });
  }

  function bindHero3DInteraction() {
    const scene = document.getElementById('hero3dScene');
    const obj = document.getElementById('hero3dObject');
    const glare = document.getElementById('hero3dGlare');
    if (!scene || !obj) return;

    let dragging = false;
    let startX = 0, startY = 0;
    let rotX = 4, rotY = -10;

    const applyTransform = () => {
      obj.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    };
    applyTransform();

    scene.addEventListener('pointerdown', e => {
      if (e.target.closest('a')) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
    });

    window.addEventListener('pointermove', e => {
      if (dragging) {
        rotY = Math.max(-28, Math.min(28, rotY + (e.clientX - startX) * 0.25));
        rotX = Math.max(-18, Math.min(18, rotX - (e.clientY - startY) * 0.25));
        startX = e.clientX;
        startY = e.clientY;
        applyTransform();
      }
    });

    window.addEventListener('pointerup', () => { dragging = false; });

    scene.addEventListener('mousemove', e => {
      if (dragging) return;
      const r = scene.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      rotY = (px - 0.5) * 22;
      rotX = (0.5 - py) * 16;
      applyTransform();
      if (glare) {
        glare.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        glare.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      }
    });

    scene.addEventListener('mouseleave', () => {
      if (!dragging) {
        rotX = 4;
        rotY = -10;
        applyTransform();
      }
    });
  }

  function getFilteredProducts(slug) {
    let list = (state.store.products || []).slice();
    if (slug !== 'all') {
      list = list.filter(p => Array.isArray(p.collections) && p.collections.includes(slug));
    }

    const f = state.filters;
    if (f.inStockOnly) list = list.filter(p => Number(p.stock) > 0);
    if (f.minPrice !== '') list = list.filter(p => Number(p.price) >= Number(f.minPrice));
    if (f.maxPrice !== '') list = list.filter(p => Number(p.price) <= Number(f.maxPrice));
    if (f.color) list = list.filter(p => Array.isArray(p.colors) && p.colors.some(c => c.name.toLowerCase() === f.color.toLowerCase()));
    if (f.size) list = list.filter(p => Array.isArray(p.sizes) && p.sizes.includes(f.size));

    if (f.sort === 'price-asc') list.sort((a, b) => Number(a.price) - Number(b.price));
    else if (f.sort === 'price-desc') list.sort((a, b) => Number(b.price) - Number(a.price));
    return list;
  }

  function renderCollectionPage(main, slug) {
    const col = (state.store.collections || []).find(c => c.slug === slug);
    const title = slug === 'all' ? 'ALL PRODUCTS' : (col?.name || slug.toUpperCase());
    const desc = col?.description || 'Explore our full seasonal streetwear capsule.';
    const list = getFilteredProducts(slug);

    main.innerHTML = `
      <section class="collection-page">
        <div class="collection-page-header">
          <h1 class="collection-page-title">${esc(title)}</h1>
          <p class="collection-page-desc">${esc(desc)}</p>
        </div>
        <div class="collection-toolbar">
          <div style="font-size:12px;font-weight:700;color:#555;">${list.length} PRODUCTS</div>
          <button type="button" class="filter-trigger" id="openFilterBtn">
            <span>FILTER</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
          </button>
        </div>
        ${list.length === 0
          ? `<div style="text-align:center;padding:60px 20px;">
              <p style="font-weight:700;margin-bottom:16px;">No products match your filters.</p>
              <button type="button" class="btn-outline" id="resetColFilterBtn">Clear filters</button>
            </div>`
          : `<div class="product-grid">${list.map(productCardHTML).join('')}</div>`
        }
      </section>
    `;

    bindCard3DTilt(main);
    document.getElementById('openFilterBtn')?.addEventListener('click', () => openFilterDrawer(slug));
    document.getElementById('resetColFilterBtn')?.addEventListener('click', () => {
      state.filters = { sort: 'featured', inStockOnly: false, minPrice: '', maxPrice: '', color: '', size: '' };
      renderCollectionPage(main, slug);
    });
  }

  function openFilterDrawer(slug) {
    const allProds = state.store.products || [];
    const colors = [...new Set(allProds.flatMap(p => (p.colors || []).map(c => c.name)))];
    const sizes = [...new Set(allProds.flatMap(p => p.sizes || []))];
    const f = state.filters;

    document.getElementById('filterDrawerBody').innerHTML = `
      <div class="form-field">
        <label>Sort by</label>
        <select id="filterSort">
          <option value="featured" ${f.sort === 'featured' ? 'selected' : ''}>Featured</option>
          <option value="price-asc" ${f.sort === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
          <option value="price-desc" ${f.sort === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
        </select>
      </div>
      <div class="form-field" style="display:flex;align-items:center;gap:10px;">
        <input type="checkbox" id="filterInStock" ${f.inStockOnly ? 'checked' : ''} style="width:16px;height:16px;" />
        <label for="filterInStock" style="margin:0;">In stock only</label>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-field">
          <label>Min Price (${esc(state.store.settings?.currency || 'LE')})</label>
          <input type="number" id="filterMinPrice" value="${esc(f.minPrice)}" placeholder="0" />
        </div>
        <div class="form-field">
          <label>Max Price (${esc(state.store.settings?.currency || 'LE')})</label>
          <input type="number" id="filterMaxPrice" value="${esc(f.maxPrice)}" placeholder="2000" />
        </div>
      </div>
      <div class="form-field">
        <label>Color</label>
        <select id="filterColor">
          <option value="">All Colors</option>
          ${colors.map(c => `<option value="${esc(c)}" ${f.color === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Size</label>
        <select id="filterSize">
          <option value="">All Sizes</option>
          ${sizes.map(s => `<option value="${esc(s)}" ${f.size === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
      </div>
    `;

    document.getElementById('filterApplyBtn').onclick = () => {
      state.filters = {
        sort: document.getElementById('filterSort').value,
        inStockOnly: document.getElementById('filterInStock').checked,
        minPrice: document.getElementById('filterMinPrice').value,
        maxPrice: document.getElementById('filterMaxPrice').value,
        color: document.getElementById('filterColor').value,
        size: document.getElementById('filterSize').value
      };
      closeAllDrawers();
      renderCollectionPage(document.getElementById('appMain'), slug);
    };

    document.getElementById('filterClearBtn').onclick = () => {
      state.filters = { sort: 'featured', inStockOnly: false, minPrice: '', maxPrice: '', color: '', size: '' };
      closeAllDrawers();
      renderCollectionPage(document.getElementById('appMain'), slug);
    };

    openDrawer('filterDrawer');
  }

  function renderProductPage(main, slug) {
    const prod = (state.store.products || []).find(p => p.slug === slug) || state.store.products[0];
    if (!prod) {
      main.innerHTML = `<div class="pdp-page"><p>Product not found.</p></div>`;
      return;
    }

    const images = (prod.images && prod.images.length) ? prod.images.map(asset) : ['images/prod-oversized-hoodie.jpg'];
    const colors = prod.colors || [];
    const sizes = prod.sizes || ['M', 'L', 'XL', '2XL'];
    const s = state.store.settings || {};

    state.pdp = {
      imgIdx: 0,
      color: colors[0]?.name || 'Default',
      selectedImage: (colors[0]?.image ? asset(colors[0].image) : images[0]),
      size: sizes[0] || 'L',
      qty: 1,
      mode3d: true,
      rotX: -4,
      rotY: 12,
      zoom: 1
    };

    const isSoldOut = Number(prod.stock) <= 0;
    const isLowStock = !isSoldOut && Number(prod.stock) <= Number(prod.lowStockThreshold || 8);
    const isSale = prod.compareAtPrice && Number(prod.compareAtPrice) > Number(prod.price);
    const related = (state.store.products || []).filter(p => p.id !== prod.id).slice(0, 4);

    main.innerHTML = `
      <section class="pdp-page">
        <div class="pdp-layout">
          <div class="pdp-gallery">
            <div class="pdp-mode-bar">
              <div class="pdp-mode-tabs">
                <button type="button" class="pdp-mode-btn active" id="pdpMode3dBtn">3D VIEW</button>
                <button type="button" class="pdp-mode-btn" id="pdpModeFlatBtn">FLAT GALLERY</button>
              </div>
              <div class="pdp-angle-pills" id="pdpAngleBar">
                <button type="button" class="pdp-angle-btn" data-angle="left">3/4 L</button>
                <button type="button" class="pdp-angle-btn" data-angle="front">FRONT</button>
                <button type="button" class="pdp-angle-btn" data-angle="right">3/4 R</button>
              </div>
            </div>

            <div class="pdp-3d-stage" id="pdp3dStage">
              <div class="pdp-3d-pedestal-shadow"></div>
              <div class="pdp-3d-card" id="pdp3dCard">
                <img id="pdpMainImg" src="${esc(images[0])}" alt="${esc(prod.name)}" />
              </div>
              <div class="pdp-3d-hud">
                <span>WIN STORE 3D STUDIO</span>
                <span>DRAG TO ROTATE</span>
              </div>
            </div>

            ${images.length > 1 ? `
              <div class="pdp-nav-arrows">
                <button type="button" class="pdp-arrow-btn" id="pdpImgPrev">&lsaquo;</button>
                <button type="button" class="pdp-arrow-btn" id="pdpImgNext">&rsaquo;</button>
              </div>
              <div class="pdp-progress-bars" id="pdpBars">
                ${images.map((_, idx) => `<div class="pdp-progress-bar ${idx === 0 ? 'active' : ''}" data-img-idx="${idx}"></div>`).join('')}
              </div>
            ` : ''}
          </div>

          <div>
            <h1 class="pdp-title">${esc(prod.name)}</h1>
            <div class="pdp-price-row">
              ${isSale ? `<span class="price-compare">${fmtPrice(prod.compareAtPrice)}</span>` : ''}
              <span>${fmtPrice(prod.price)}</span>
            </div>

            ${isSoldOut
              ? `<div class="low-stock-row"><span class="low-stock-dot" style="background:#999;"></span><span>Sold out</span></div>`
              : isLowStock
                ? `<div class="low-stock-row"><span class="low-stock-dot"></span><span>Low stock (${prod.stock} left)</span></div>`
                : ''
            }

            ${colors.length ? `
              <div class="pdp-label">
                <span>COLOR: <strong id="pdpColorName">${esc(state.pdp.color)}</strong></span>
              </div>
              <div class="swatch-grid">
                ${colors.map((c, idx) => `
                  <button type="button" class="swatch-btn ${idx === 0 ? 'active' : ''}"
                    style="background:${esc(c.hex)};"
                    title="${esc(c.name)}"
                    data-color-name="${esc(c.name)}"></button>
                `).join('')}
              </div>
            ` : ''}

            <div class="pdp-label">
              <span>SIZE: <strong id="pdpSizeName">${esc(state.pdp.size)}</strong></span>
              <button type="button" class="size-chart-link" id="openSizeChartBtn">SIZE CHART</button>
            </div>
            <div class="size-grid">
              ${sizes.map((sz, idx) => `
                <button type="button" class="size-btn ${idx === 0 ? 'active' : ''}" data-size-val="${esc(sz)}">${esc(sz)}</button>
              `).join('')}
            </div>

            <div class="pdp-label"><span>QUANTITY</span></div>
            <div class="qty-stepper" style="margin-bottom:16px;">
              <button type="button" id="pdpQtyMinus">-</button>
              <span id="pdpQtyVal">1</span>
              <button type="button" id="pdpQtyPlus">+</button>
            </div>

            ${prod.fitGuide ? `<div class="pdp-fit-guide">${esc(prod.fitGuide)}</div>` : ''}
            ${prod.description ? `<p style="font-size:13px;color:#333;margin-bottom:20px;line-height:1.65;">${esc(prod.description)}</p>` : ''}

            <div class="pdp-actions">
              <button type="button" class="btn-black" id="pdpAddToBagBtn" style="width:100%;padding:15px;" ${isSoldOut ? 'disabled' : ''}>
                ${isSoldOut ? 'SOLD OUT' : 'Add to bag'}
              </button>
              ${!isSoldOut ? `<button type="button" class="btn-buy-now" id="pdpBuyNowBtn">Buy it now</button>` : ''}
            </div>

            <div>
              <div class="accordion-item">
                <button type="button" class="accordion-trigger">
                  <span>HOW LONG SHIPPING TAKES ?</span>
                  <span>+</span>
                </button>
                <div class="accordion-content">${esc(s.shippingTimeShort || 'SHIPPING TAKES FROM 2 TO 6 WORKING DAYS')}\n\n${esc(s.shippingPolicy || '')}</div>
              </div>
              <div class="accordion-item">
                <button type="button" class="accordion-trigger">
                  <span>RETURNS AND EXCHANGES ?</span>
                  <span>+</span>
                </button>
                <div class="accordion-content" dir="auto">${esc(s.returnsPolicy || '')}</div>
              </div>
            </div>
          </div>
        </div>

        <section style="margin-top:82px;">
          <h2 class="section-heading">ALSO YOU MAY LIKE</h2>
          <div class="section-sub-center">COMPLETE YOUR ROTATION</div>
          <div class="product-grid">${related.map(productCardHTML).join('')}</div>
        </section>
      </section>
      ${!isSoldOut ? `<button type="button" class="pdp-sticky-bar" id="pdpStickyAdd">ADD TO BAG — ${fmtPrice(prod.price)}</button>` : ''}
    `;

    bindCard3DTilt(main);

    const stage = document.getElementById('pdp3dStage');
    const card3d = document.getElementById('pdp3dCard');
    const apply3d = () => {
      if (!state.pdp.mode3d) return;
      card3d.style.transform = `rotateX(${state.pdp.rotX}deg) rotateY(${state.pdp.rotY}deg) scale(${state.pdp.zoom})`;
    };
    apply3d();

    let dragging = false, sx = 0, sy = 0;
    stage.addEventListener('pointerdown', e => {
      if (!state.pdp.mode3d) return;
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
    });
    window.addEventListener('pointermove', e => {
      if (!dragging || !state.pdp.mode3d) return;
      state.pdp.rotY = Math.max(-32, Math.min(32, state.pdp.rotY + (e.clientX - sx) * 0.25));
      state.pdp.rotX = Math.max(-16, Math.min(16, state.pdp.rotX - (e.clientY - sy) * 0.25));
      sx = e.clientX;
      sy = e.clientY;
      apply3d();
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    document.getElementById('pdpMode3dBtn').onclick = () => {
      state.pdp.mode3d = true;
      stage.classList.remove('flat-mode');
      document.getElementById('pdpMode3dBtn').classList.add('active');
      document.getElementById('pdpModeFlatBtn').classList.remove('active');
      document.getElementById('pdpAngleBar').style.display = 'flex';
      apply3d();
    };
    document.getElementById('pdpModeFlatBtn').onclick = () => {
      state.pdp.mode3d = false;
      stage.classList.add('flat-mode');
      document.getElementById('pdpModeFlatBtn').classList.add('active');
      document.getElementById('pdpMode3dBtn').classList.remove('active');
      document.getElementById('pdpAngleBar').style.display = 'none';
    };

    main.querySelectorAll('[data-angle]').forEach(btn => {
      btn.onclick = () => {
        const a = btn.getAttribute('data-angle');
        if (a === 'left') { state.pdp.rotY = -22; state.pdp.rotX = -3; }
        else if (a === 'right') { state.pdp.rotY = 22; state.pdp.rotX = -3; }
        else { state.pdp.rotY = 0; state.pdp.rotX = 0; }
        apply3d();
      };
    });

    const setImg = idx => {
      state.pdp.imgIdx = (idx + images.length) % images.length;
      state.pdp.selectedImage = images[state.pdp.imgIdx];
      document.getElementById('pdpMainImg').src = state.pdp.selectedImage;
      main.querySelectorAll('.pdp-progress-bar').forEach((el, i) => el.classList.toggle('active', i === state.pdp.imgIdx));
    };
    document.getElementById('pdpImgPrev')?.addEventListener('click', () => setImg(state.pdp.imgIdx - 1));
    document.getElementById('pdpImgNext')?.addEventListener('click', () => setImg(state.pdp.imgIdx + 1));
    main.querySelectorAll('.pdp-progress-bar').forEach(bar => {
      bar.addEventListener('click', () => setImg(Number(bar.getAttribute('data-img-idx'))));
    });

    main.querySelectorAll('.swatch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        main.querySelectorAll('.swatch-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const colName = btn.getAttribute('data-color-name');
        state.pdp.color = colName;
        document.getElementById('pdpColorName').textContent = colName;

        const colObj = colors.find(c => c.name === colName);
        if (colObj && colObj.image) {
          const targetImg = asset(colObj.image);
          state.pdp.selectedImage = targetImg;
          document.getElementById('pdpMainImg').src = targetImg;
          const matchIdx = images.indexOf(targetImg);
          if (matchIdx !== -1) {
            state.pdp.imgIdx = matchIdx;
            main.querySelectorAll('.pdp-progress-bar').forEach((el, i) => el.classList.toggle('active', i === matchIdx));
          }
        }
      });
    });

    main.querySelectorAll('.size-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        main.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.pdp.size = btn.getAttribute('data-size-val');
        document.getElementById('pdpSizeName').textContent = state.pdp.size;
      });
    });

    document.getElementById('pdpQtyMinus')?.addEventListener('click', () => {
      state.pdp.qty = Math.max(1, state.pdp.qty - 1);
      document.getElementById('pdpQtyVal').textContent = state.pdp.qty;
    });
    document.getElementById('pdpQtyPlus')?.addEventListener('click', () => {
      state.pdp.qty = Math.min(20, state.pdp.qty + 1);
      document.getElementById('pdpQtyVal').textContent = state.pdp.qty;
    });

    const addSelectedToCart = openCheckoutAfter => {
      addToCart(prod, state.pdp.color, state.pdp.size, state.pdp.qty, !openCheckoutAfter, state.pdp.selectedImage);
      if (openCheckoutAfter) openCheckoutModal();
    };
    document.getElementById('pdpAddToBagBtn')?.addEventListener('click', () => addSelectedToCart(false));
    document.getElementById('pdpStickyAdd')?.addEventListener('click', () => addSelectedToCart(false));
    document.getElementById('pdpBuyNowBtn')?.addEventListener('click', () => addSelectedToCart(true));
    document.getElementById('openSizeChartBtn')?.addEventListener('click', () => openSizeChartModal(prod));

    main.querySelectorAll('.accordion-trigger').forEach(trig => {
      trig.addEventListener('click', () => {
        const item = trig.closest('.accordion-item');
        const open = item.classList.toggle('open');
        trig.lastElementChild.textContent = open ? '−' : '+';
      });
    });

    const sticky = document.getElementById('pdpStickyAdd');
    if (sticky) {
      window.addEventListener('scroll', () => {
        sticky.classList.toggle('visible', window.scrollY > 420);
      }, { passive: true });
    }
  }

  function renderBranchPage(main) {
    const s = state.store.settings || {};
    main.innerHTML = `
      <section class="collection-page" style="max-width:780px;text-align:center;">
        <h1 class="collection-page-title" style="margin-bottom:24px;">OUR BRANCH</h1>
        <div style="border:1px solid #e5e5e5;padding:38px 24px;background:#faf9f6;">
          <p style="font-size:15px;font-weight:800;margin-bottom:12px;">${esc(s.storeName || 'WIN STORE')} — CAIRO FLAGSHIP</p>
          <p style="font-size:14px;color:#333;margin-bottom:10px;">${esc(s.contactAddress || '')}</p>
          <p style="font-size:14px;font-weight:700;margin-bottom:8px;">Phone: ${esc(s.contactPhone || '')}</p>
          <p style="font-size:14px;color:#555;">Email: ${esc(s.contactEmail || '')}</p>
        </div>
      </section>
    `;
  }

  function addToCart(prod, color, size, qty = 1, openBag = true, customImage = null) {
    const colObj = (prod.colors || []).find(c => c.name === color);
    const chosenImg = customImage || (colObj && colObj.image ? asset(colObj.image) : asset((prod.images && prod.images[0]) || 'images/prod-oversized-hoodie.jpg'));
    const key = `${prod.id}::${color}::${size}`;
    const existing = state.cart.find(i => i.key === key);
    if (existing) existing.qty += qty;
    else {
      state.cart.push({
        key,
        productId: prod.id,
        slug: prod.slug,
        name: prod.name,
        price: Number(prod.price),
        image: chosenImg,
        color: color || 'Default',
        size: size || 'L',
        qty
      });
    }
    saveCart();
    if (openBag) {
      renderCartDrawer();
      openDrawer('cartDrawer');
    } else {
      showToast(`Added ${prod.name} to bag`);
    }
  }

  function renderCartBadge() {
    const count = state.cart.reduce((sum, i) => sum + Number(i.qty || 0), 0);
    const badge = document.getElementById('cartBadge');
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  }

  function renderCartDrawer() {
    const count = state.cart.reduce((sum, i) => sum + Number(i.qty || 0), 0);
    document.getElementById('cartDrawerCount').textContent = count;
    const body = document.getElementById('cartDrawerBody');
    const footer = document.getElementById('cartDrawerFooter');

    if (state.cart.length === 0) {
      footer.style.display = 'none';
      body.innerHTML = `
        <div class="cart-empty">
          <div style="font-size:16px;font-weight:800;text-transform:uppercase;">Your bag is empty</div>
          <p style="font-size:13px;color:#555;">Add heavyweight essentials to elevate your fit.</p>
          <button type="button" class="btn-black" id="keepShoppingBtn">Keep Shopping</button>
        </div>
      `;
      document.getElementById('keepShoppingBtn')?.addEventListener('click', () => {
        closeAllDrawers();
        navigate('/collections/all');
      });
      return;
    }

    const subtotal = state.cart.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0);
    const inCartIds = new Set(state.cart.map(i => i.productId));
    const crossPool = (state.store?.products || []).filter(p => !inCartIds.has(p.id) && Number(p.stock) > 0);
    const crossItem = crossPool.length ? crossPool[state.crossSellIdx % crossPool.length] : null;

    body.innerHTML = `
      <div>
        ${state.cart.map(item => `
          <div class="cart-item">
            <img class="cart-item-img" src="${esc(item.image)}" alt="${esc(item.name)}" />
            <div>
              <div class="cart-item-top">
                <a href="#/products/${esc(item.slug)}" data-route="/products/${esc(item.slug)}">${esc(item.name)}</a>
                <span>${fmtPrice(item.price * item.qty)}</span>
              </div>
              <div class="cart-item-meta">Color: <strong>${esc(item.color)}</strong> &middot; Size: <strong>${esc(item.size)}</strong></div>
              <div class="cart-qty-row">
                <div class="qty-stepper">
                  <button type="button" data-cart-dec="${esc(item.key)}">-</button>
                  <span>${item.qty}</span>
                  <button type="button" data-cart-inc="${esc(item.key)}">+</button>
                </div>
                <button type="button" class="cart-remove-btn" data-cart-rem="${esc(item.key)}">Remove</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>

      ${crossItem ? `
        <div class="cross-sell-box">
          <div class="cross-sell-head">
            <span class="cross-sell-title">COMPLETE WITH</span>
            <div class="cross-sell-dots">
              ${crossPool.slice(0, 6).map((_, i) => `
                <button type="button" class="cross-sell-dot ${i === (state.crossSellIdx % Math.min(6, crossPool.length)) ? 'active' : ''}" data-cross-dot="${i}"></button>
              `).join('')}
            </div>
          </div>
          <div class="cross-sell-card">
            <img src="${esc(asset((crossItem.images && crossItem.images[0]) || ''))}" alt="${esc(crossItem.name)}" />
            <div>
              <div style="font-size:12px;font-weight:800;">${esc(crossItem.name)}</div>
              <div style="font-size:12px;color:#444;">${fmtPrice(crossItem.price)}</div>
            </div>
            <button type="button" class="btn-black" style="padding:8px 12px;font-size:10px;" data-quick-add="${esc(crossItem.id)}">Add</button>
          </div>
        </div>
      ` : ''}
    `;

    footer.style.display = 'block';
    const currencyCode = state.store?.settings?.currencyCode || 'EGP';
    footer.innerHTML = `
      <div class="subtotal-row">
        <span>Subtotal</span>
        <span>${fmtPrice(subtotal)} ${esc(currencyCode)}</span>
      </div>
      <div class="tax-note">Taxes, discounts and shipping calculated at checkout.</div>
      <button type="button" class="checkout-btn" id="openCheckoutBtn">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
          <rect x="4" y="11" width="16" height="10" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        <span>CHECKOUT</span>
      </button>
    `;

    body.querySelectorAll('[data-cart-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = state.cart.find(i => i.key === btn.getAttribute('data-cart-inc'));
        if (it) { it.qty++; saveCart(); renderCartDrawer(); }
      });
    });
    body.querySelectorAll('[data-cart-dec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-cart-dec');
        const it = state.cart.find(i => i.key === key);
        if (it) {
          it.qty--;
          if (it.qty <= 0) state.cart = state.cart.filter(x => x.key !== key);
          saveCart();
          renderCartDrawer();
        }
      });
    });
    body.querySelectorAll('[data-cart-rem]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-cart-rem');
        state.cart = state.cart.filter(i => i.key !== key);
        saveCart();
        renderCartDrawer();
      });
    });
    body.querySelectorAll('[data-cross-dot]').forEach(dot => {
      dot.addEventListener('click', () => {
        state.crossSellIdx = Number(dot.getAttribute('data-cross-dot'));
        renderCartDrawer();
      });
    });
    document.getElementById('openCheckoutBtn')?.addEventListener('click', () => {
      closeAllDrawers();
      openCheckoutModal();
    });
  }

  function renderSearchResults(query) {
    const q = (query || '').trim().toLowerCase();
    const products = state.store?.products || [];
    const collections = state.store?.collections || [];
    const body = document.getElementById('searchResultsBody');

    const matches = q
      ? products.filter(p =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.collections || []).some(c => c.toLowerCase().includes(q))
        )
      : products.slice(0, 4);

    body.innerHTML = `
      <div class="search-chips">
        ${['hoodie', 'crewneck', 'boxfit', 't-shirt'].map(term => `
          <button type="button" class="search-chip" data-search-term="${term}">${term}</button>
        `).join('')}
        ${collections.slice(0, 4).map(c => `
          <a href="#/collections/${esc(c.slug)}" data-route="/collections/${esc(c.slug)}" class="search-chip">${esc(c.name)}</a>
        `).join('')}
      </div>
      <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:14px;color:#555;">
        ${q ? `${matches.length} RESULTS FOR "${esc(query)}"` : 'POPULAR PRODUCTS'}
      </div>
      <div class="product-grid cols-2">
        ${matches.slice(0, 8).map(productCardHTML).join('')}
      </div>
    `;

    body.querySelectorAll('[data-search-term]').forEach(chip => {
      chip.addEventListener('click', () => {
        const val = chip.getAttribute('data-search-term');
        const input = document.getElementById('searchInput');
        input.value = val;
        renderSearchResults(val);
      });
    });
  }

  function openSizeChartModal(prod) {
    if (prod.sizeChartImage) {
      openModal(`
        <div class="modal-header" style="margin-bottom:14px;">
          <div class="modal-title">SIZE CHART - ${esc(prod.name)}</div>
          <button type="button" onclick="window.__closeModal()" style="font-size:24px;line-height:1;">&times;</button>
        </div>
        <div style="background:#000000;overflow:hidden;">
          <img src="${esc(asset(prod.sizeChartImage))}" alt="SIZE CHART - ${esc(prod.name)}" style="width:100%;max-height:74vh;object-fit:contain;display:block;margin:0 auto;" />
        </div>
      `);
      return;
    }

    const rows = prod.sizeChart || [
      { size: 'M', chest: '60 cm', length: '72 cm' },
      { size: 'L', chest: '62 cm', length: '74 cm' },
      { size: 'XL', chest: '64 cm', length: '75 cm' },
      { size: '2XL', chest: '66 cm', length: '78 cm' }
    ];
    openModal(`
      <div class="modal-header">
        <div class="modal-title">SIZE CHART — ${esc(prod.name)}</div>
        <button type="button" onclick="window.__closeModal()" style="font-size:22px;">&times;</button>
      </div>
      <p style="font-size:13px;color:#444;">All measurements are taken flat across the garment in centimeters (cm).</p>
      <table class="size-table">
        <thead><tr><th>Size</th><th>Chest / Width</th><th>Length</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td><strong>${esc(r.size)}</strong></td><td>${esc(r.chest)}</td><td>${esc(r.length)}</td></tr>`).join('')}</tbody>
      </table>
    `);
  }

  function openPolicyModal(type) {
    const s = state.store?.settings || {};
    const map = {
      privacy: { title: 'PRIVACY POLICY', body: `${s.storeName || 'WIN STORE'} collects only the details needed to deliver your order.` },
      refund: { title: 'REFUND & EXCHANGE POLICY', body: s.returnsPolicy || '' },
      terms: { title: 'TERMS OF SERVICE', body: `All prices are listed in ${s.currency || 'LE'} (${s.currencyCode || 'EGP'}).` },
      contact: { title: 'CONTACT INFORMATION', body: `Store: ${s.storeName || 'WIN STORE'}\nPhone: ${s.contactPhone || ''}\nEmail: ${s.contactEmail || ''}\nAddress: ${s.contactAddress || ''}` },
      shipping: { title: 'SHIPPING POLICY', body: s.shippingPolicy || '' }
    };
    const item = map[type] || map.contact;
    openModal(`
      <div class="modal-header">
        <div class="modal-title">${esc(item.title)}</div>
        <button type="button" onclick="window.__closeModal()" style="font-size:22px;">&times;</button>
      </div>
      <div dir="auto" style="font-size:14px;line-height:1.8;white-space:pre-line;">${esc(item.body)}</div>
    `);
  }

  function openCheckoutModal() {
    if (state.cart.length === 0) return;
    const s = state.store?.settings || {};
    const subtotal = state.cart.reduce((sum, i) => sum + Number(i.price) * Number(i.qty), 0);
    const freeAbove = Number(s.freeShippingAbove || 2000);
    const shipping = subtotal >= freeAbove ? 0 : Number(s.shippingFee ?? 75);
    const total = subtotal + shipping;

    openModal(`
      <div class="modal-header">
        <div class="modal-title">CHECKOUT — ${esc(s.storeName || 'WIN STORE')}</div>
        <button type="button" onclick="window.__closeModal()" style="font-size:22px;">&times;</button>
      </div>
      <div class="checkout-summary">
        ${state.cart.map(i => `
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span>${esc(i.name)} (${esc(i.color)} / ${esc(i.size)}) &times; ${i.qty}</span>
            <strong>${fmtPrice(i.price * i.qty)}</strong>
          </div>
        `).join('')}
        <div style="border-top:1px solid #ddd;margin-top:8px;padding-top:8px;display:flex;justify-content:space-between;">
          <span>Shipping</span>
          <span>${shipping === 0 ? 'FREE' : fmtPrice(shipping)}</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:800;margin-top:6px;">
          <span>Total</span>
          <span>${fmtPrice(total)}</span>
        </div>
      </div>

      <form id="checkoutForm">
        <div class="form-field"><label>Full Name / الاسم بالكامل</label><input type="text" id="coName" required placeholder="Omar Ahmed" /></div>
        <div class="form-field"><label>Phone Number / رقم الموبايل</label><input type="tel" id="coPhone" required placeholder="010xxxxxxxx" /></div>
        <div class="form-field">
          <label>Governorate / المحافظة</label>
          <select id="coGov">
            <option value="Cairo">Cairo (القاهرة)</option>
            <option value="Giza">Giza (الجيزة)</option>
            <option value="Alexandria">Alexandria (الإسكندرية)</option>
            <option value="Delta">Delta Governorates</option>
            <option value="Upper Egypt">Upper Egypt / Canal</option>
          </select>
        </div>
        <div class="form-field"><label>Detailed Address / العنوان بالتفصيل</label><input type="text" id="coAddress" required placeholder="Street, Building, Floor" /></div>
        <div class="form-field">
          <label>Payment Method / طريقة الدفع</label>
          <select id="coPay">
            <option value="Cash on Delivery">Cash on Delivery (الدفع عند الاستلام)</option>
            <option value="InstaPay">InstaPay (إنستا باي)</option>
          </select>
        </div>

        <div id="instaPayBox" style="display:none;border:1px solid #09090b;background:#faf9f5;padding:14px;margin-bottom:14px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:6px;">INSTAPAY TRANSFER DETAILS / بيانات التحويل عبر انستا باي</div>
          <p style="font-size:13px;margin-bottom:10px;line-height:1.6;">
            حوّل إجمالي الطلب (<strong>${fmtPrice(total)}</strong>) على رقم انستا باي التالي:
          </p>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:#09090b;color:#eadbc3;padding:10px 14px;margin-bottom:10px;">
            <strong style="font-size:16px;letter-spacing:0.08em;" id="instaPayPhoneDisplay">${esc(s.instaPayPhone || '01011977304')}</strong>
            <button type="button" id="copyInstaBtn" style="border:1px solid #eadbc3;color:#eadbc3;padding:5px 12px;font-size:11px;font-weight:800;">نسخ الرقم</button>
          </div>
          <div class="form-field" style="margin-bottom:0;">
            <label>اسم حسابك على انستا باي أو رقم مرجع التحويل</label>
            <input type="text" id="coInstaRef" placeholder="مثال: user@instapay أو آخر 4 أرقام" />
          </div>
        </div>

        <div class="form-field"><label>Notes (Optional)</label><input type="text" id="coNotes" /></div>
        <button type="submit" class="btn-black" style="width:100%;padding:15px;">PLACE ORDER — ${fmtPrice(total)}</button>
      </form>
    `);

    const paySelect = document.getElementById('coPay');
    const instaBox = document.getElementById('instaPayBox');
    paySelect.addEventListener('change', () => {
      instaBox.style.display = paySelect.value === 'InstaPay' ? 'block' : 'none';
    });

    document.getElementById('copyInstaBtn').addEventListener('click', async () => {
      const phone = s.instaPayPhone || '01011977304';
      try {
        await navigator.clipboard.writeText(phone);
      } catch {}
      showToast(`تم نسخ رقم انستا باي: ${phone}`);
    });

    document.getElementById('checkoutForm').addEventListener('submit', async e => {
      e.preventDefault();
      const paymentMethod = paySelect.value;
      const instaRef = document.getElementById('coInstaRef')?.value.trim() || '';
      const payload = {
        customerName: document.getElementById('coName').value.trim(),
        phone: document.getElementById('coPhone').value.trim(),
        governorate: document.getElementById('coGov').value,
        address: document.getElementById('coAddress').value.trim(),
        paymentMethod,
        instaPayRef: paymentMethod === 'InstaPay' ? instaRef : '',
        notes: document.getElementById('coNotes').value.trim(),
        items: state.cart.map(i => ({ productId: i.productId, name: i.name, color: i.color, size: i.size, price: i.price, qty: i.qty })),
        subtotal,
        shipping,
        total
      };

      try {
        const data = await window.WinstoreAPI.createOrder(payload);
        state.cart = [];
        saveCart();
        await fetchStore();

        const instaConfirmHtml = paymentMethod === 'InstaPay'
          ? `<div style="background:#faf9f5;border:1px solid #ddd;padding:12px;margin-bottom:18px;font-size:13px;">
               <div><strong>الدفع عبر InstaPay:</strong> ${esc(s.instaPayPhone || '01011977304')}</div>
               <div>المبلغ: <strong>${fmtPrice(total)}</strong></div>
             </div>`
          : '';

        openModal(`
          <div style="text-align:center;padding:18px 8px;">
            <div style="font-size:36px;margin-bottom:10px;">✓</div>
            <h2 style="font-size:20px;font-weight:800;margin-bottom:8px;">ORDER CONFIRMED</h2>
            <p style="font-size:14px;margin-bottom:14px;">Order ID: <strong>${esc(data.order.id)}</strong></p>
            ${instaConfirmHtml}
            <p style="font-size:13px;color:#444;margin-bottom:22px;">Thank you, ${esc(payload.customerName)}! We will contact you on <strong>${esc(payload.phone)}</strong>.</p>
            <button type="button" class="btn-black" onclick="window.__closeModal()">CONTINUE SHOPPING</button>
          </div>
        `);
      } catch (err) {
        showToast(err.message || 'Could not place order');
      }
    });
  }

  function openModal(html) {
    document.getElementById('modalCard').innerHTML = html;
    document.getElementById('modalOverlay').classList.add('open');
  }

  function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); }
  window.__closeModal = closeModal;

  function openDrawer(id) {
    closeAllDrawers();
    document.getElementById('overlayBackdrop').classList.add('open');
    document.getElementById(id).classList.add('open');
  }

  function closeAllDrawers() {
    document.getElementById('overlayBackdrop').classList.remove('open');
    ['menuDrawer', 'searchDrawer', 'cartDrawer', 'filterDrawer'].forEach(id => {
      document.getElementById(id)?.classList.remove('open');
    });
  }

  function bindGlobalEvents() {
    window.addEventListener('scroll', onScrollHeader, { passive: true });
    window.addEventListener('popstate', renderRoute);
    window.addEventListener('hashchange', renderRoute);

    document.body.addEventListener('click', e => {
      const cardSwatch = e.target.closest('[data-card-color]');
      if (cardSwatch) {
        e.preventDefault();
        e.stopPropagation();
        const card = cardSwatch.closest('[data-card-id]');
        if (card) {
          const colorName = cardSwatch.getAttribute('data-card-color');
          const colorImg = cardSwatch.getAttribute('data-card-img');
          card.setAttribute('data-selected-color', colorName);
          card.setAttribute('data-selected-img', colorImg);
          const imgEl = card.querySelector('.card-main-img');
          if (imgEl && colorImg) imgEl.src = colorImg;
          card.querySelectorAll('.card-swatch-dot').forEach(d => d.classList.remove('active'));
          cardSwatch.classList.add('active');
        }
        return;
      }

      const quickBtn = e.target.closest('[data-quick-add]');
      if (quickBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = quickBtn.getAttribute('data-quick-add');
        const prod = state.store?.products?.find(p => p.id === id);
        const card = quickBtn.closest('[data-card-id]');
        const selColor = card?.getAttribute('data-selected-color') || prod?.colors?.[0]?.name || 'Default';
        const selImg = card?.getAttribute('data-selected-img') || null;
        if (prod) addToCart(prod, selColor, prod.sizes?.[0] || 'L', 1, true, selImg);
        return;
      }

      const routeEl = e.target.closest('[data-route]');
      if (routeEl) {
        e.preventDefault();
        navigate(routeEl.getAttribute('data-route'));
        return;
      }

      const policyBtn = e.target.closest('[data-policy]');
      if (policyBtn) openPolicyModal(policyBtn.getAttribute('data-policy'));
    });

    document.getElementById('menuOpenBtn').addEventListener('click', () => openDrawer('menuDrawer'));
    document.getElementById('menuCloseBtn').addEventListener('click', closeAllDrawers);
    document.getElementById('drawerWinterToggle').addEventListener('click', () => {
      document.getElementById('drawerWinterSub').classList.toggle('open');
    });

    document.getElementById('searchOpenBtn').addEventListener('click', () => {
      renderSearchResults(document.getElementById('searchInput').value);
      openDrawer('searchDrawer');
      setTimeout(() => document.getElementById('searchInput').focus(), 180);
    });
    document.getElementById('searchCloseBtn').addEventListener('click', closeAllDrawers);
    document.getElementById('searchInput').addEventListener('input', e => renderSearchResults(e.target.value));

    document.getElementById('cartOpenBtn').addEventListener('click', () => {
      renderCartDrawer();
      openDrawer('cartDrawer');
    });
    document.getElementById('cartCloseBtn').addEventListener('click', closeAllDrawers);
    document.getElementById('filterCloseBtn').addEventListener('click', closeAllDrawers);
    document.getElementById('overlayBackdrop').addEventListener('click', closeAllDrawers);
    document.getElementById('modalOverlay').addEventListener('click', e => {
      if (e.target.id === 'modalOverlay') closeModal();
    });

    document.getElementById('newsletterForm').addEventListener('submit', async e => {
      e.preventDefault();
      const emailInput = document.getElementById('newsletterEmail');
      const email = emailInput.value.trim();
      if (!email) return;
      await window.WinstoreAPI.addSubscriber(email);
      emailInput.value = '';
      const msg = document.getElementById('newsletterMsg');
      msg.textContent = 'Welcome to WIN STORE Inner Circle.';
      msg.style.display = 'block';
    });
  }

  async function init() {
    bindGlobalEvents();
    renderCartBadge();
    await fetchStore();
    renderRoute();
  }

  init().catch(err => {
    console.error(err);
    document.getElementById('appMain').innerHTML = `<div style="padding:120px 28px;text-align:center;">Failed to load store data.</div>`;
  });
})();
