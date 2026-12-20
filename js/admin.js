(() => {
  const state = {
    store: null,
    view: 'overview',
    lang: 'ar',
    search: '',
    filterCol: '',
    dirtyPrices: new Map()
  };

  const T = {
    ar: {
      overview: 'نظرة عامة',
      products: 'المنتجات وتعديل الأسعار',
      collections: 'الأقسام والكولكشنات',
      orders: 'الطلبات',
      settings: 'إعدادات المتجر',
      totalProducts: 'إجمالي المنتجات',
      onSale: 'منتجات عليها خصم',
      lowStock: 'تنبيه نقص مخزون',
      totalOrders: 'إجمالي الطلبات',
      revenue: 'إجمالي المبيعات',
      subscribers: 'المشتركين بالنشرة',
      saveBulk: 'حفظ كل تعديلات الأسعار',
      savedBulk: 'تم حفظ الأسعار الجديدة وتحديث المتجر فوراً',
      addProduct: '+ إضافة منتج جديد',
      editProduct: 'تعديل المنتج',
      deleteConfirm: 'هل أنت متأكد من حذف هذا المنتج؟',
      searchPlaceholder: 'ابحث باسم المنتج...',
      allCollections: 'كل الأقسام',
      price: 'السعر',
      compareAt: 'قبل الخصم',
      stock: 'المخزون',
      actions: 'إجراءات',
      edit: 'تعديل',
      del: 'حذف',
      addCollection: '+ إضافة قسم جديد',
      saveSettings: 'حفظ إعدادات المتجر',
      savedSettings: 'تم حفظ الإعدادات بنجاح'
    },
    en: {
      overview: 'Overview',
      products: 'Products & Prices',
      collections: 'Collections',
      orders: 'Orders',
      settings: 'Store Settings',
      totalProducts: 'Total Products',
      onSale: 'Active Sales',
      lowStock: 'Low Stock Alerts',
      totalOrders: 'Total Orders',
      revenue: 'Gross Revenue',
      subscribers: 'Subscribers',
      saveBulk: 'Save All Price Changes',
      savedBulk: 'Prices updated and live on storefront!',
      addProduct: '+ Add Product',
      editProduct: 'Edit Product',
      deleteConfirm: 'Delete this product permanently?',
      searchPlaceholder: 'Search products...',
      allCollections: 'All Collections',
      price: 'Price',
      compareAt: 'Compare At',
      stock: 'Stock',
      actions: 'Actions',
      edit: 'Edit',
      del: 'Delete',
      addCollection: '+ Add Collection',
      saveSettings: 'Save Store Settings',
      savedSettings: 'Store settings saved!'
    }
  };

  const t = k => T[state.lang][k] || k;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const el = document.getElementById('adminToast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function applyLangChrome() {
    const isAr = state.lang === 'ar';
    document.documentElement.lang = isAr ? 'ar' : 'en';
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    document.getElementById('langToggleBtn').textContent = isAr ? 'English' : 'العربية';
    document.querySelectorAll('[data-ar]').forEach(el => {
      el.textContent = el.getAttribute(isAr ? 'data-ar' : 'data-en');
    });
    document.getElementById('viewTitle').textContent = t(state.view);
  }

  const asset = u => window.WinstoreAPI.assetUrl(u);

  async function fetchStore() {
    state.store = await window.WinstoreAPI.getStore();
    state.store.products = Array.isArray(state.store.products) ? state.store.products : [];
    state.store.collections = Array.isArray(state.store.collections) ? state.store.collections : [];
    state.store.orders = Array.isArray(state.store.orders) ? state.store.orders : [];
    state.store.subscribers = Array.isArray(state.store.subscribers) ? state.store.subscribers : [];

    const s = state.store.settings || {};
    document.getElementById('dashBrandAr').textContent = s.storeNameAr || 'وين ستور';
    document.getElementById('dashBrandEn').textContent = `${s.storeName || 'WIN STORE'}`;
    const logoEl = document.getElementById('dashLogoImg');
    if (logoEl) logoEl.src = asset(s.logoUrl || 'images/winstore-logo.png');

    const mode = await window.WinstoreAPI.getMode();
    const expBtn = document.getElementById('exportJsonBtn');
    if (expBtn) expBtn.style.display = mode === 'static' ? 'inline-flex' : 'none';
  }

  function checkPinGate() {
    const pin = state.store?.settings?.adminPin;
    if (!pin || sessionStorage.getItem('admin_pin_ok') === pin) return;
    const gate = document.getElementById('pinGate');
    gate.style.display = 'flex';
    document.getElementById('pinForm').onsubmit = e => {
      e.preventDefault();
      const val = document.getElementById('pinInput').value;
      if (val === pin) {
        sessionStorage.setItem('admin_pin_ok', pin);
        gate.style.display = 'none';
      } else {
        const err = document.getElementById('pinError');
        err.textContent = state.lang === 'ar' ? 'رمز الدخول غير صحيح' : 'Incorrect PIN';
        err.style.display = 'block';
      }
    };
  }

  function render() {
    applyLangChrome();
    const container = document.getElementById('adminContent');
    if (state.view === 'overview') renderOverview(container);
    else if (state.view === 'products') renderProducts(container);
    else if (state.view === 'collections') renderCollections(container);
    else if (state.view === 'orders') renderOrders(container);
    else if (state.view === 'settings') renderSettings(container);
  }

  function renderOverview(container) {
    const prods = state.store.products;
    const orders = state.store.orders;
    const cur = state.store.settings?.currency || 'LE';
    const onSaleCount = prods.filter(p => p.compareAtPrice && Number(p.compareAtPrice) > Number(p.price)).length;
    const lowStockProds = prods.filter(p => Number(p.stock) <= Number(p.lowStockThreshold || 6));
    const totalRevenue = orders.reduce((s, o) => s + Number(o.total || 0), 0);

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">${t('totalProducts')}</div><div class="kpi-val">${prods.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t('onSale')}</div><div class="kpi-val">${onSaleCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t('lowStock')}</div><div class="kpi-val">${lowStockProds.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t('totalOrders')}</div><div class="kpi-val">${orders.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t('revenue')}</div><div class="kpi-val">${cur} ${totalRevenue.toLocaleString()}</div></div>
        <div class="kpi-card"><div class="kpi-label">${t('subscribers')}</div><div class="kpi-val">${state.store.subscribers.length}</div></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>${state.lang === 'ar' ? 'اختصارات سريعة' : 'Quick Actions'}</h3>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button type="button" class="btn-primary" id="qaEditPrices">${state.lang === 'ar' ? 'تعديل الأسعار السريع' : 'Quick Price Editor'}</button>
          <button type="button" class="btn-outline" id="qaAddProduct">${t('addProduct')}</button>
          <button type="button" class="btn-outline" id="qaOrders">${t('orders')} (${orders.length})</button>
          <button type="button" class="btn-outline" id="qaSettings">${t('settings')}</button>
        </div>
      </div>

      ${lowStockProds.length ? `
        <div class="panel">
          <div class="panel-head">
            <h3>${state.lang === 'ar' ? 'منتجات قاربت على النفاد' : 'Low Stock Alerts'}</h3>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>${state.lang === 'ar' ? 'المنتج' : 'Product'}</th><th>${t('price')}</th><th>${t('stock')}</th></tr></thead>
              <tbody>
                ${lowStockProds.map(p => `
                  <tr>
                    <td><strong>${esc(p.name)}</strong></td>
                    <td>${cur} ${p.price}</td>
                    <td><span class="badge ${Number(p.stock) <= 0 ? 'out' : 'low'}">${p.stock}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;

    document.getElementById('qaEditPrices').onclick = () => switchView('products');
    document.getElementById('qaAddProduct').onclick = () => openProductModal(null);
    document.getElementById('qaOrders').onclick = () => switchView('orders');
    document.getElementById('qaSettings').onclick = () => switchView('settings');
  }

  function renderProducts(container) {
    const cur = state.store.settings?.currency || 'LE';
    const cols = state.store.collections;
    let list = state.store.products;

    if (state.search.trim()) {
      const q = state.search.trim().toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q));
    }
    if (state.filterCol) {
      list = list.filter(p => Array.isArray(p.collections) && p.collections.includes(state.filterCol));
    }

    container.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div class="toolbar-row" style="margin:0;">
            <input type="text" class="input-ctrl" id="prodSearchInput" value="${esc(state.search)}" placeholder="${t('searchPlaceholder')}" style="min-width:220px;" />
            <select class="input-ctrl" id="prodColFilter">
              <option value="">${t('allCollections')}</option>
              ${cols.map(c => `<option value="${esc(c.slug)}" ${state.filterCol === c.slug ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn-primary" id="saveBulkPricesBtn" ${state.dirtyPrices.size === 0 ? 'disabled' : ''}>
            ${t('saveBulk')} (${state.dirtyPrices.size})
          </button>
        </div>

        <p style="font-size:12px;color:#555;margin-bottom:14px;">
          ${state.lang === 'ar'
            ? 'يمكنك تعديل الأسعار أو السعر قبل الخصم أو المخزون مباشرة من الجدول ثم الضغط على "حفظ كل تعديلات الأسعار".'
            : 'Edit prices, compare-at prices, or stock directly in the table, then click "Save All Price Changes".'}
        </p>

        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${state.lang === 'ar' ? 'الصورة' : 'Image'}</th>
                <th>${state.lang === 'ar' ? 'المنتج' : 'Product'}</th>
                <th>${t('price')} (${cur})</th>
                <th>${t('compareAt')} (${cur})</th>
                <th>${t('stock')}</th>
                <th>${state.lang === 'ar' ? 'الألوان / المقاسات' : 'Variants'}</th>
                <th>${t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              ${list.map(p => {
                const draft = state.dirtyPrices.get(p.id) || {
                  price: p.price,
                  compareAtPrice: p.compareAtPrice || '',
                  stock: p.stock
                };
                const isDirty = state.dirtyPrices.has(p.id);
                return `
                  <tr class="${isDirty ? 'dirty' : ''}" data-prod-row="${esc(p.id)}">
                    <td><img class="thumb-sm" src="${esc(asset((p.images && p.images[0]) || ''))}" alt="" /></td>
                    <td>
                      <div style="font-weight:800;">${esc(p.name)}</div>
                      <div style="font-size:11px;color:#666;">${(p.collections || []).join(' · ')}</div>
                    </td>
                    <td><input type="number" step="1" class="inline-num" data-field="price" value="${esc(draft.price)}" /></td>
                    <td><input type="number" step="1" class="inline-num" data-field="compareAtPrice" value="${esc(draft.compareAtPrice)}" placeholder="—" /></td>
                    <td><input type="number" step="1" class="inline-num" data-field="stock" value="${esc(draft.stock)}" style="width:76px;" /></td>
                    <td>
                      <span style="font-size:12px;">${(p.colors || []).length} ${state.lang === 'ar' ? 'لون' : 'colors'} · <span dir="ltr">${(p.sizes || []).join('/')}</span></span>
                    </td>
                    <td>
                      <div style="display:flex;gap:6px;">
                        <button type="button" class="btn-outline" data-edit-prod="${esc(p.id)}">${t('edit')}</button>
                        <button type="button" class="btn-danger" data-del-prod="${esc(p.id)}">${t('del')}</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('prodSearchInput').oninput = e => {
      state.search = e.target.value;
      renderProducts(container);
      const inp = document.getElementById('prodSearchInput');
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    };

    document.getElementById('prodColFilter').onchange = e => {
      state.filterCol = e.target.value;
      renderProducts(container);
    };

    container.querySelectorAll('[data-prod-row] .inline-num').forEach(inp => {
      inp.addEventListener('input', () => {
        const row = inp.closest('[data-prod-row]');
        const id = row.getAttribute('data-prod-row');
        const price = Number(row.querySelector('[data-field="price"]').value || 0);
        const cmpRaw = row.querySelector('[data-field="compareAtPrice"]').value;
        const compareAtPrice = cmpRaw === '' ? null : Number(cmpRaw);
        const stock = Number(row.querySelector('[data-field="stock"]').value || 0);
        state.dirtyPrices.set(id, { id, price, compareAtPrice, stock });
        row.classList.add('dirty');
        const saveBtn = document.getElementById('saveBulkPricesBtn');
        saveBtn.disabled = false;
        saveBtn.textContent = `${t('saveBulk')} (${state.dirtyPrices.size})`;
      });
    });

    document.getElementById('saveBulkPricesBtn').onclick = async () => {
      const updates = Array.from(state.dirtyPrices.values());
      await window.WinstoreAPI.bulkUpdatePrices(updates);
      state.dirtyPrices.clear();
      await fetchStore();
      toast(t('savedBulk'));
      renderProducts(container);
    };

    container.querySelectorAll('[data-edit-prod]').forEach(btn => {
      btn.onclick = () => {
        const p = state.store.products.find(x => x.id === btn.getAttribute('data-edit-prod'));
        if (p) openProductModal(p);
      };
    });

    container.querySelectorAll('[data-del-prod]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm(t('deleteConfirm'))) return;
        const id = btn.getAttribute('data-del-prod');
        await window.WinstoreAPI.deleteProduct(id);
        state.dirtyPrices.delete(id);
        await fetchStore();
        toast(state.lang === 'ar' ? 'تم حذف المنتج' : 'Product deleted');
        renderProducts(container);
      };
    });
  }

  function openProductModal(existing) {
    const isEdit = !!existing;
    const p = existing ? JSON.parse(JSON.stringify(existing)) : {
      name: '',
      slug: '',
      price: 650,
      compareAtPrice: null,
      badge: '',
      stock: 20,
      lowStockThreshold: 5,
      collections: ['best-seller'],
      description: '',
      fitGuide: 'Male: 185 cm | Size: L — Female: 162 cm | Size: M',
      sizes: ['M', 'L', 'XL', '2XL'],
      colors: [{ name: 'Black', hex: '#111111' }],
      images: ['images/prod-oversized-hoodie.jpg'],
      sizeChart: [
        { size: 'M', chest: '60 cm', length: '72 cm' },
        { size: 'L', chest: '62 cm', length: '74 cm' },
        { size: 'XL', chest: '64 cm', length: '75 cm' },
        { size: '2XL', chest: '66 cm', length: '78 cm' }
      ]
    };

    const cols = state.store.collections;

    function drawModal() {
      document.getElementById('adminModal').innerHTML = `
        <div class="modal-head">
          <h2>${isEdit ? t('editProduct') : t('addProduct')}</h2>
          <button type="button" onclick="window.__closeAdminModal()" style="background:none;border:none;font-size:22px;">&times;</button>
        </div>

        <form id="prodModalForm">
          <div class="form-grid-2">
            <div class="field">
              <label>${state.lang === 'ar' ? 'اسم المنتج' : 'Product Name'}</label>
              <input type="text" id="pmName" value="${esc(p.name)}" required placeholder="OVERSIZED ZIP HOODIE" />
            </div>
            <div class="field">
              <label>${state.lang === 'ar' ? 'الرابط المختصر (Slug)' : 'URL Slug'}</label>
              <input type="text" id="pmSlug" value="${esc(p.slug)}" placeholder="auto-generated" />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field">
              <label>${t('price')} (${state.store.settings?.currency || 'LE'})</label>
              <input type="number" id="pmPrice" value="${esc(p.price)}" required />
            </div>
            <div class="field">
              <label>${t('compareAt')} (${state.lang === 'ar' ? 'اتركه فارغاً بدون خصم' : 'Leave empty if no sale'})</label>
              <input type="number" id="pmCompare" value="${esc(p.compareAtPrice || '')}" />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field">
              <label>${t('stock')}</label>
              <input type="number" id="pmStock" value="${esc(p.stock)}" required />
            </div>
            <div class="field">
              <label>${state.lang === 'ar' ? 'شارة المنتج (Badge)' : 'Badge (e.g. SALE / NEW)'}</label>
              <input type="text" id="pmBadge" value="${esc(p.badge || '')}" placeholder="SALE" />
            </div>
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'الأقسام المرتبطة' : 'Collections'}</label>
            <div class="check-pills">
              ${cols.map(c => `
                <label class="check-pill">
                  <input type="checkbox" class="pm-col-cb" value="${esc(c.slug)}" ${(p.collections || []).includes(c.slug) ? 'checked' : ''} />
                  <span>${esc(c.name)}</span>
                </label>
              `).join('')}
            </div>
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'المقاسات (مفصولة بفاصلة)' : 'Sizes (comma separated)'}</label>
            <input type="text" id="pmSizes" value="${esc((p.sizes || []).join(', '))}" placeholder="M, L, XL, 2XL" />
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'الألوان المتاحة (يمكن ربط صورة لكل لون)' : 'Colorways (Optional image per color)'}</label>
            <div class="color-chip-row" id="pmColorList">
              ${(p.colors || []).map((c, idx) => `
                <span class="color-chip">
                  ${c.image ? `<img src="${esc(asset(c.image))}" style="width:18px;height:22px;object-fit:cover;" alt="" />` : ''}
                  <span class="color-dot" style="background:${esc(c.hex)};"></span>
                  <span>${esc(c.name)}</span>
                  <button type="button" data-del-color="${idx}" style="border:none;background:none;font-weight:800;">&times;</button>
                </span>
              `).join('')}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <input type="text" id="newColorName" placeholder="${state.lang === 'ar' ? 'اسم اللون (مثلاً Black)' : 'Color name'}" style="flex:1;min-width:120px;" />
              <input type="color" id="newColorHex" value="#111111" style="width:44px;height:36px;padding:2px;" />
              <input type="text" id="newColorImg" placeholder="${state.lang === 'ar' ? 'رابط صورة اللون (اختياري)' : 'Color image URL (optional)'}" style="flex:1;min-width:150px;" />
              <input type="file" id="newColorUpload" accept="image/*" style="width:auto;" />
              <button type="button" class="btn-outline" id="addColorBtn">${state.lang === 'ar' ? '+ إضافة لون' : '+ Add Color'}</button>
            </div>
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'صور المنتج (ارفع من جهازك أو أضف رابط)' : 'Product Images (Upload or URL)'}</label>
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <input type="file" id="pmImageUpload" accept="image/*" style="width:auto;" />
              <input type="text" id="pmImageUrl" placeholder="images/prod-oversized-hoodie.jpg or https://..." style="flex:1;min-width:180px;" />
              <button type="button" class="btn-outline" id="pmAddUrlBtn">${state.lang === 'ar' ? '+ رابط صورة' : '+ Add URL'}</button>
            </div>
            <div class="img-preview-grid">
              ${(p.images || []).map((img, idx) => `
                <div class="img-preview-item">
                  <img src="${esc(asset(img))}" alt="" />
                  <button type="button" class="img-preview-del" data-del-img="${idx}">&times;</button>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'وصف المنتج' : 'Description'}</label>
            <textarea id="pmDesc" rows="3">${esc(p.description || '')}</textarea>
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'ملاحظة المقاس / الموديل' : 'Model Fit Guide'}</label>
            <input type="text" id="pmFit" value="${esc(p.fitGuide || '')}" />
          </div>

          <div class="field">
            <label>${state.lang === 'ar' ? 'صورة جدول المقاسات (Size Chart)' : 'Size Chart Image (URL or Upload)'}</label>
            <div style="display:flex;gap:8px;align-items:center;">
              <input type="text" id="pmSizeChartImg" value="${esc(p.sizeChartImage || '')}" placeholder="images/size-charts/sc-oversized-hoodie.jpg" style="flex:1;" />
              <input type="file" id="pmSizeChartUpload" accept="image/*" style="width:auto;" />
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
            <button type="button" class="btn-outline" onclick="window.__closeAdminModal()">${state.lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
            <button type="submit" class="btn-primary">${state.lang === 'ar' ? 'حفظ المنتج' : 'Save Product'}</button>
          </div>
        </form>
      `;

      document.querySelectorAll('[data-del-color]').forEach(b => {
        b.onclick = () => {
          p.colors.splice(Number(b.getAttribute('data-del-color')), 1);
          drawModal();
        };
      });

      document.getElementById('newColorUpload').onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        const dataUrl = await readFileAsDataUrl(file);
        const data = await window.WinstoreAPI.uploadImage(file.name, dataUrl);
        if (data.url) document.getElementById('newColorImg').value = data.url;
      };

      document.getElementById('addColorBtn').onclick = () => {
        const name = document.getElementById('newColorName').value.trim();
        const hex = document.getElementById('newColorHex').value;
        const image = document.getElementById('newColorImg').value.trim();
        if (!name) return;
        p.colors.push(image ? { name, hex, image } : { name, hex });
        if (image && !p.images.includes(image)) p.images.push(image);
        drawModal();
      };

      document.querySelectorAll('[data-del-img]').forEach(b => {
        b.onclick = () => {
          p.images.splice(Number(b.getAttribute('data-del-img')), 1);
          drawModal();
        };
      });

      document.getElementById('pmAddUrlBtn').onclick = () => {
        const u = document.getElementById('pmImageUrl').value.trim();
        if (!u) return;
        p.images.push(u);
        drawModal();
      };

      document.getElementById('pmImageUpload').onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        const dataUrl = await readFileAsDataUrl(file);
        const data = await window.WinstoreAPI.uploadImage(file.name, dataUrl);
        if (data.url) {
          p.images.push(data.url);
          toast(state.lang === 'ar' ? 'تم رفع الصورة' : 'Image uploaded');
          drawModal();
        }
      };

      document.getElementById('pmSizeChartUpload').onchange = async e => {
        const file = e.target.files[0];
        if (!file) return;
        const dataUrl = await readFileAsDataUrl(file);
        const data = await window.WinstoreAPI.uploadImage(file.name, dataUrl);
        if (data.url) {
          document.getElementById('pmSizeChartImg').value = data.url;
          toast(state.lang === 'ar' ? 'تم رفع صورة جدول المقاسات' : 'Size chart uploaded');
        }
      };

      document.getElementById('prodModalForm').onsubmit = async e => {
        e.preventDefault();
        p.name = document.getElementById('pmName').value.trim();
        p.slug = document.getElementById('pmSlug').value.trim() || p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        p.price = Number(document.getElementById('pmPrice').value || 0);
        const cmp = document.getElementById('pmCompare').value;
        p.compareAtPrice = cmp ? Number(cmp) : null;
        p.stock = Number(document.getElementById('pmStock').value || 0);
        p.badge = document.getElementById('pmBadge').value.trim();
        p.collections = Array.from(document.querySelectorAll('.pm-col-cb:checked')).map(cb => cb.value);
        p.sizes = document.getElementById('pmSizes').value.split(',').map(s => s.trim()).filter(Boolean);
        p.description = document.getElementById('pmDesc').value.trim();
        p.fitGuide = document.getElementById('pmFit').value.trim();
        p.sizeChartImage = document.getElementById('pmSizeChartImg').value.trim();

        await window.WinstoreAPI.saveProduct(p, isEdit);
        window.__closeAdminModal();
        await fetchStore();
        toast(state.lang === 'ar' ? 'تم حفظ المنتج بنجاح' : 'Product saved!');
        render();
      };
    }

    drawModal();
    document.getElementById('adminModalOverlay').classList.add('open');
  }

  function renderCollections(container) {
    const cols = state.store.collections;
    container.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h3>${t('collections')}</h3>
          <button type="button" class="btn-primary" id="addColBtn">${t('addCollection')}</button>
        </div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${state.lang === 'ar' ? 'الصورة' : 'Image'}</th>
                <th>${state.lang === 'ar' ? 'الاسم' : 'Name'}</th>
                <th>Slug</th>
                <th>${state.lang === 'ar' ? 'تبويب الرئيسية' : 'Home Tabs'}</th>
                <th>${state.lang === 'ar' ? 'شريط التصنيفات' : 'Carousel'}</th>
                <th>${t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              ${cols.map(c => `
                <tr>
                  <td><img class="thumb-sm" src="${esc(asset(c.image || ''))}" alt="" /></td>
                  <td><strong>${esc(c.name)}</strong></td>
                  <td><code>${esc(c.slug)}</code></td>
                  <td>${c.showInTabs ? '✓' : '—'}</td>
                  <td>${c.showInCarousel ? '✓' : '—'}</td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="btn-outline" data-edit-col="${esc(c.id)}">${t('edit')}</button>
                      <button type="button" class="btn-danger" data-del-col="${esc(c.id)}">${t('del')}</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addColBtn').onclick = () => openCollectionModal(null);
    container.querySelectorAll('[data-edit-col]').forEach(b => {
      b.onclick = () => openCollectionModal(cols.find(c => c.id === b.getAttribute('data-edit-col')));
    });
    container.querySelectorAll('[data-del-col]').forEach(b => {
      b.onclick = async () => {
        if (!confirm('Delete collection?')) return;
        const id = b.getAttribute('data-del-col');
        await window.WinstoreAPI.deleteCollection(id);
        await fetchStore();
        renderCollections(container);
      };
    });
  }

  function openCollectionModal(existing) {
    const isEdit = !!existing;
    const c = existing ? { ...existing } : {
      name: '',
      slug: '',
      description: '',
      image: 'images/cat-hoodies.png',
      showInTabs: false,
      showInCarousel: false,
      sortOrder: state.store.collections.length + 1
    };

    document.getElementById('adminModal').innerHTML = `
      <div class="modal-head">
        <h2>${isEdit ? t('edit') : t('addCollection')}</h2>
        <button type="button" onclick="window.__closeAdminModal()" style="background:none;border:none;font-size:22px;">&times;</button>
      </div>
      <form id="colModalForm">
        <div class="form-grid-2">
          <div class="field"><label>Name</label><input type="text" id="cmName" value="${esc(c.name)}" required /></div>
          <div class="field"><label>Slug</label><input type="text" id="cmSlug" value="${esc(c.slug)}" /></div>
        </div>
        <div class="field"><label>Description</label><input type="text" id="cmDesc" value="${esc(c.description || '')}" /></div>
        <div class="field">
          <label>Cover Image URL / Upload</label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="text" id="cmImg" value="${esc(c.image || '')}" style="flex:1;" />
            <input type="file" id="cmImgFile" accept="image/*" style="width:auto;" />
          </div>
        </div>
        <div class="check-pills" style="margin-bottom:18px;">
          <label class="check-pill"><input type="checkbox" id="cmTabs" ${c.showInTabs ? 'checked' : ''} /> Show in Homepage Tabs</label>
          <label class="check-pill"><input type="checkbox" id="cmCar" ${c.showInCarousel ? 'checked' : ''} /> Show in Category Strip</label>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button type="button" class="btn-outline" onclick="window.__closeAdminModal()">Cancel</button>
          <button type="submit" class="btn-primary">Save</button>
        </div>
      </form>
    `;

    document.getElementById('cmImgFile').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      const dataUrl = await readFileAsDataUrl(file);
      const data = await window.WinstoreAPI.uploadImage(file.name, dataUrl);
      if (data.url) document.getElementById('cmImg').value = data.url;
    };

    document.getElementById('colModalForm').onsubmit = async e => {
      e.preventDefault();
      c.name = document.getElementById('cmName').value.trim();
      c.slug = document.getElementById('cmSlug').value.trim() || c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      c.description = document.getElementById('cmDesc').value.trim();
      c.image = document.getElementById('cmImg').value.trim();
      c.showInTabs = document.getElementById('cmTabs').checked;
      c.showInCarousel = document.getElementById('cmCar').checked;

      await window.WinstoreAPI.saveCollection(c, isEdit);
      window.__closeAdminModal();
      await fetchStore();
      toast('Collection saved!');
      render();
    };

    document.getElementById('adminModalOverlay').classList.add('open');
  }

  function renderOrders(container) {
    const orders = state.store.orders;
    const cur = state.store.settings?.currency || 'LE';
    container.innerHTML = `
      <div class="panel">
        <div class="panel-head"><h3>${t('orders')} (${orders.length})</h3></div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>${state.lang === 'ar' ? 'العميل' : 'Customer'}</th>
                <th>${state.lang === 'ar' ? 'العنوان' : 'Address'}</th>
                <th>${state.lang === 'ar' ? 'القطع' : 'Items'}</th>
                <th>${state.lang === 'ar' ? 'الإجمالي' : 'Total'}</th>
                <th>${state.lang === 'ar' ? 'الحالة' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              ${orders.map(o => `
                <tr>
                  <td><strong>${esc(o.id)}</strong></td>
                  <td>
                    <div><strong>${esc(o.customerName)}</strong></div>
                    <div style="font-size:12px;color:#555;">${esc(o.phone)}</div>
                  </td>
                  <td>${esc(o.governorate)} — ${esc(o.address)}</td>
                  <td>
                    ${(o.items || []).map(it => `<div style="font-size:12px;">${esc(it.name)} (${esc(it.color)}/${esc(it.size)}) &times; ${it.qty}</div>`).join('')}
                  </td>
                  <td>
                    <div><strong>${cur} ${Number(o.total || 0).toLocaleString()}</strong></div>
                    <div style="font-size:11px;color:#555;">${esc(o.paymentMethod || 'Cash on Delivery')}${o.instaPayRef ? ` (${esc(o.instaPayRef)})` : ''}</div>
                  </td>
                  <td>
                    <select class="input-ctrl" data-order-status="${esc(o.id)}">
                      ${['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'].map(st => `
                        <option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>
                      `).join('')}
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-order-status]').forEach(sel => {
      sel.onchange = async () => {
        const id = sel.getAttribute('data-order-status');
        await window.WinstoreAPI.updateOrderStatus(id, sel.value);
        await fetchStore();
        toast('Order status updated');
      };
    });
  }

  function renderSettings(container) {
    const s = state.store.settings || {};
    container.innerHTML = `
      <form class="panel" id="settingsForm">
        <div class="panel-head">
          <h3>${t('settings')}</h3>
          <button type="submit" class="btn-primary">${t('saveSettings')}</button>
        </div>

        <div class="form-grid-2">
          <div class="field"><label>Store Name (English)</label><input type="text" id="stName" value="${esc(s.storeName || '')}" /></div>
          <div class="field"><label>اسم المتجر (عربي)</label><input type="text" id="stNameAr" value="${esc(s.storeNameAr || '')}" /></div>
        </div>
        <div class="field">
          <label>Store Logo (URL or Upload)</label>
          <div style="display:flex;gap:8px;align-items:center;">
            <input type="text" id="stLogoUrl" value="${esc(s.logoUrl || '/images/winstore-logo.png')}" style="flex:1;" />
            <input type="file" id="stLogoUpload" accept="image/*" style="width:auto;" />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Currency Symbol (e.g. LE)</label><input type="text" id="stCur" value="${esc(s.currency || 'LE')}" /></div>
          <div class="field"><label>Shipping Fee (${esc(s.currency || 'LE')})</label><input type="number" id="stShipFee" value="${esc(s.shippingFee ?? 75)}" /></div>
        </div>
        <div class="field"><label>Announcement Bar Text</label><input type="text" id="stAnn" value="${esc(s.announcementText || '')}" /></div>
        <div class="form-grid-2">
          <div class="field"><label>Hero Subtitle</label><input type="text" id="stHeroSub" value="${esc(s.heroSubtitle || '')}" /></div>
          <div class="field"><label>Hero Main Title</label><input type="text" id="stHeroTitle" value="${esc(s.heroTitle || '')}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Hero CTA Button</label><input type="text" id="stHeroCta" value="${esc(s.heroCtaText || '')}" /></div>
          <div class="field">
            <label>Hero Image (URL or Upload)</label>
            <div style="display:flex;gap:8px;">
              <input type="text" id="stHeroImg" value="${esc(s.heroImage || '')}" style="flex:1;" />
              <input type="file" id="stHeroUpload" accept="image/*" style="width:auto;" />
            </div>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>Contact Phone / WhatsApp</label><input type="text" id="stPhone" value="${esc(s.whatsappPhone || s.contactPhone || '01132886723')}" /></div>
          <div class="field"><label>Contact Email</label><input type="email" id="stEmail" value="${esc(s.contactEmail || '')}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>${state.lang === 'ar' ? 'رقم واتساب استلام الطلبات' : 'Order WhatsApp Phone'}</label><input type="text" id="stWaPhone" value="${esc(s.whatsappPhone || '01132886723')}" /></div>
          <div class="field"><label>${state.lang === 'ar' ? 'رقم حساب انستا باي (InstaPay)' : 'InstaPay Phone / Account'}</label><input type="text" id="stInstaPay" value="${esc(s.instaPayPhone || '01011977304')}" /></div>
        </div>
        <div class="form-grid-2">
          <div class="field"><label>TikTok URL</label><input type="url" id="stTiktok" value="${esc(s.tiktokUrl || '')}" /></div>
          <div class="field"><label>Facebook URL</label><input type="url" id="stFacebook" value="${esc(s.facebookUrl || '')}" /></div>
        </div>
        <div class="field"><label>Instagram URL</label><input type="url" id="stInstagram" value="${esc(s.instagramUrl || '')}" /></div>
        <div class="field"><label>Branch Address</label><input type="text" id="stAddr" value="${esc(s.contactAddress || '')}" /></div>
        <div class="field"><label>Shipping Policy</label><textarea id="stShipPol" rows="3">${esc(s.shippingPolicy || '')}</textarea></div>
        <div class="field"><label>Returns & Exchanges Policy</label><textarea id="stRetPol" rows="4">${esc(s.returnsPolicy || '')}</textarea></div>
        <div class="field">
          <label>${state.lang === 'ar' ? 'رمز قفل لوحة التحكم (اختياري — اتركه فارغاً للدخول المباشر)' : 'Admin PIN Lock (Optional)'}</label>
          <input type="text" id="stPin" value="${esc(s.adminPin || '')}" placeholder="e.g. 1234" />
        </div>
      </form>
    `;

    document.getElementById('stLogoUpload').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      const dataUrl = await readFileAsDataUrl(file);
      const data = await window.WinstoreAPI.uploadImage(file.name, dataUrl);
      if (data.url) document.getElementById('stLogoUrl').value = data.url;
    };

    document.getElementById('stHeroUpload').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      const dataUrl = await readFileAsDataUrl(file);
      const data = await window.WinstoreAPI.uploadImage(file.name, dataUrl);
      if (data.url) document.getElementById('stHeroImg').value = data.url;
    };

    document.getElementById('settingsForm').onsubmit = async e => {
      e.preventDefault();
      const updated = {
        ...s,
        storeName: document.getElementById('stName').value.trim(),
        storeNameAr: document.getElementById('stNameAr').value.trim(),
        logoUrl: document.getElementById('stLogoUrl').value.trim(),
        currency: document.getElementById('stCur').value.trim(),
        shippingFee: Number(document.getElementById('stShipFee').value || 0),
        announcementText: document.getElementById('stAnn').value.trim(),
        heroSubtitle: document.getElementById('stHeroSub').value.trim(),
        heroTitle: document.getElementById('stHeroTitle').value.trim(),
        heroCtaText: document.getElementById('stHeroCta').value.trim(),
        heroImage: document.getElementById('stHeroImg').value.trim(),
        contactPhone: document.getElementById('stPhone').value.trim(),
        whatsappPhone: document.getElementById('stWaPhone').value.trim(),
        contactEmail: document.getElementById('stEmail').value.trim(),
        instaPayPhone: document.getElementById('stInstaPay').value.trim(),
        tiktokUrl: document.getElementById('stTiktok').value.trim(),
        facebookUrl: document.getElementById('stFacebook').value.trim(),
        instagramUrl: document.getElementById('stInstagram').value.trim(),
        contactAddress: document.getElementById('stAddr').value.trim(),
        shippingPolicy: document.getElementById('stShipPol').value.trim(),
        returnsPolicy: document.getElementById('stRetPol').value.trim(),
        adminPin: document.getElementById('stPin').value.trim()
      };
      await window.WinstoreAPI.saveSettings(updated);
      await fetchStore();
      toast(t('savedSettings'));
    };
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function switchView(view) {
    state.view = view;
    document.querySelectorAll('.nav-item').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-view') === view);
    });
    render();
  }

  window.__closeAdminModal = () => {
    document.getElementById('adminModalOverlay').classList.remove('open');
  };

  async function init() {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.onclick = () => switchView(btn.getAttribute('data-view'));
    });
    document.getElementById('langToggleBtn').onclick = () => {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      render();
    };
    document.getElementById('topAddProductBtn').onclick = () => openProductModal(null);
    document.getElementById('exportJsonBtn').onclick = () => {
      const blob = new Blob([JSON.stringify(state.store, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'store.json';
      a.click();
    };
    document.getElementById('adminModalOverlay').onclick = e => {
      if (e.target.id === 'adminModalOverlay') window.__closeAdminModal();
    };

    await fetchStore();
    checkPinGate();
    render();
  }

  init().catch(err => {
    console.error(err);
    document.getElementById('adminContent').innerHTML = `<div class="panel">Failed to load admin data.</div>`;
  });
})();
