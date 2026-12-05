/* Shamelah Pro — المتجر الإلكتروني العام (store.html?c=slug)
   يعمل بدون تسجيل دخول عبر دوال SQL العامة: store_catalog / store_place_order / store_track / store_submit_review */
(function () {
  const U = SPUtil, esc = U.esc;
  const qs = new URLSearchParams(location.search);
  let slug = qs.get('c') || qs.get('s') || '';
  let CK = 'sp_cart_' + slug;
  const S = { cat: null, q: '', catId: 'all', cart: JSON.parse(localStorage.getItem(CK) || '[]') };
  const root = document.getElementById('store');
  const saveCart = () => { localStorage.setItem(CK, JSON.stringify(S.cart)); paintCartCount(); };
  const money = (v) => U.n(v) + ' ' + ((S.cat && S.cat.company.currency) || 'ر.س');
  const prod = (id) => S.cat.products.find((p) => p.id === id);
  const pname = (p) => (SPI18n.lang !== 'ar' && p.name_en ? p.name_en : p.name) + (p.variant_label ? ' - ' + p.variant_label : '');
  const img = (p) => p.image_url ? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : `<div class="ph"><i class="fas fa-box-open"></i></div>`;
  const avg = (list) => (list.length ? list.reduce((s, r) => s + +r.rating, 0) / list.length : 0);

  async function boot() {
    try {
      if (DB.mode === 'demo') await DB.init();
      if (!slug) { // متجر على نطاق خاص: نبحث عن الرابط حسب اسم النطاق
        try { slug = (await DB.rpc('store_slug_by_domain', { p_host: location.hostname })) || ''; } catch (e) { slug = ''; }
        CK = 'sp_cart_' + slug; try { S.cart = JSON.parse(localStorage.getItem(CK) || '[]'); } catch (e) { S.cart = []; }
      }
      if (!slug && !qs.get('track')) throw new Error(t('المتجر غير موجود'));
      if (qs.get('track')) return track(qs.get('track'));
      S.cat = await DB.rpc('store_catalog', { p_slug: slug });
      DB.company = Object.assign({}, DB.company || {}, { currency: S.cat.company.currency });
      document.title = S.cat.company.name + ' — ' + t('المتجر الإلكتروني');
      render();
      const pid = qs.get('p'); if (pid && prod(pid)) openProduct(pid);
    } catch (e) {
      root.innerHTML = `<div class="sf-wrap"><div class="card mt" style="text-align:center;padding:40px">${UI.empty(e.message || 'تعذر تحميل المتجر', 'mascot-thinking')}<a class="btn mt" href="Shamelah-Pro.html">${t('الصفحة الرئيسية')}</a></div></div>`;
    } finally { document.getElementById('loading')?.remove(); }
  }

  function header() {
    const c = S.cat ? S.cat.company : {};
    return `<header class="sf-top"><a class="brand" href="?c=${encodeURIComponent(slug)}">${U.logoImg(c.logo_url)}<span><b data-nt>${esc(c.name || 'Shamelah Pro')}</b><br><small>${t('المتجر الإلكتروني')}</small></span></a>
      <span style="flex:1"></span>
      <button class="icon-btn" onclick="SF.trackAsk()" title="${t('تتبع طلب')}"><i class="fas fa-location-crosshairs"></i></button>
      <button class="icon-btn" id="thBtn" onclick="SF.theme()" title="${t('الوضع الصباحي / المسائي')}"><i class="fas fa-${SPTheme.current() === 'light' ? 'moon' : 'sun'}"></i></button>
      <button class="icon-btn" onclick="SF.lang()" title="${t('اللغة')}"><i class="fas fa-language"></i></button>
      ${S.cat ? `<button class="btn pri" onclick="SF.cart()"><i class="fas fa-cart-shopping"></i>${t('السلة')} <span class="pill" id="cartN">0</span></button>` : ''}</header>`;
  }

  function render() {
    const c = S.cat.company, st = c.store || {};
    const comp = S.cat.reviews.filter((r) => r.target === 'company');
    const cats = S.cat.categories.filter((x) => S.cat.products.some((p) => p.category_id === x.id));
    root.innerHTML = `<div class="sf-wrap">${header()}
      <section class="sf-hero card"><div><h1 data-nt>${esc(st.title || c.name)}</h1><p class="muted" data-nt>${esc(st.subtitle || st.about || '')}</p>
        <div class="row mt" style="gap:8px;flex-wrap:wrap">${comp.length ? `<span class="pill">${UI.stars(avg(comp))} ${U.n(avg(comp), 1)} (${comp.length})</span>` : ''}${c.phone ? `<a class="pill ltr" href="tel:${esc(c.phone)}"><i class="fas fa-phone"></i>${esc(c.phone)}</a>` : ''}${c.city ? `<span class="pill"><i class="fas fa-location-dot"></i><span data-nt>${esc(c.city)}</span></span>` : ''}${+st.delivery_fee ? `<span class="pill"><i class="fas fa-truck"></i>${t('رسوم التوصيل')} ${money(st.delivery_fee)}</span>` : `<span class="pill"><i class="fas fa-truck"></i>${t('توصيل مجاني')}</span>`}${+st.min_order ? `<span class="pill">${t('الحد الأدنى للطلب')} ${money(st.min_order)}</span>` : ''}</div></div>
        <img class="sf-mascot" src="assets/mascot/mascot-delivery-sm.webp" alt=""></section>
      <div class="row mt sf-tools"><div class="search" style="flex:1"><i class="fas fa-magnifying-glass"></i><input class="in" id="sfQ" placeholder="${t('ابحث عن منتج')}" value="${esc(S.q)}"></div></div>
      <div class="sf-cats mt"><button class="chip ${S.catId === 'all' ? 'on' : ''}" data-c="all">${t('الكل')}</button>${cats.map((x) => `<button class="chip ${S.catId === x.id ? 'on' : ''}" data-c="${x.id}" data-nt>${esc(SPI18n.lang !== 'ar' && x.name_en ? x.name_en : x.name)}</button>`).join('')}</div>
      <div class="sf-grid mt" id="sfGrid"></div>
      <section class="card mt"><h3><i class="fas fa-star"></i>${t('آراء العملاء')}<span class="sp"></span><button class="btn sm" onclick="SF.review()"><i class="fas fa-pen"></i>${t('أضف تقييمك')}</button></h3>
        ${comp.length ? comp.slice(0, 8).map(revHtml).join('') : `<p class="muted">${t('لا توجد تقييمات بعد')}</p>`}</section>
      <footer class="sf-foot faint">${t('مدعوم بواسطة')} <a href="Shamelah-Pro.html">Shamelah Pro ERP</a></footer></div>`;
    root.querySelector('#sfQ').oninput = (e) => { S.q = e.target.value; grid(); };
    root.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { S.catId = b.dataset.c; root.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('on', x === b)); grid(); }));
    grid(); paintCartCount();
  }
  const revHtml = (r) => `<div class="list-item"><div style="flex:1"><b data-nt>${esc(r.customer_name)}</b> ${UI.stars(r.rating)} <span class="faint" style="font-size:.75rem">${U.fdate(r.created_at)}</span><div data-nt>${esc(r.comment)}</div>${r.reply ? `<div class="muted" style="font-size:.85rem;margin-top:4px"><i class="fas fa-reply"></i> <span data-nt>${esc(r.reply)}</span></div>` : ''}</div></div>`;

  function grid() {
    const q = S.q.trim().toLowerCase();
    const list = S.cat.products.filter((p) => !p.parent_id && (S.catId === 'all' || p.category_id === S.catId) && (!q || (p.name + ' ' + (p.name_en || '') + ' ' + (p.sku || '')).toLowerCase().includes(q)))
      .sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
    const el = root.querySelector('#sfGrid');
    el.innerHTML = list.map((p) => { const vs = S.cat.products.filter((v) => v.parent_id === p.id); const stock = p.in_stock || vs.some((v) => v.in_stock); const rv = S.cat.reviews.filter((r) => r.product_id === p.id);
      return `<article class="sf-card" onclick="SF.open('${p.id}')">${img(p)}${p.is_featured ? `<span class="badge b-warn sf-tag">${t('مميز')}</span>` : ''}<div class="sf-b"><h4 data-nt>${esc(pname(p))}</h4>${rv.length ? `<div style="font-size:.78rem">${UI.stars(avg(rv))} (${rv.length})</div>` : ''}
        <div class="row" style="justify-content:space-between;align-items:center;margin-top:auto"><div><b class="gold num">${money(p.sale_price)}</b>${+p.compare_price > +p.sale_price ? ` <s class="faint num" style="font-size:.78rem">${U.n(p.compare_price)}</s>` : ''}</div>
        ${stock ? `<button class="icon-btn" onclick="event.stopPropagation();SF.add('${vs.length ? '' : p.id}','${p.id}')" title="${t('أضف إلى السلة')}"><i class="fas fa-cart-plus"></i></button>` : `<span class="badge b-bad">${t('نفد')}</span>`}</div></div></article>`; }).join('') || `<div style="grid-column:1/-1">${UI.empty('لا توجد منتجات مطابقة', 'mascot-thinking')}</div>`;
  }

  function openProduct(id) {
    const p = prod(id); const vs = S.cat.products.filter((v) => v.parent_id === p.id); const rv = S.cat.reviews.filter((r) => r.product_id === p.id);
    let sel = vs.length ? (vs.find((v) => v.in_stock) || vs[0]) : p;
    const body = () => `<div class="g g2" style="align-items:start"><div class="sf-pimg">${img(sel.image_url ? sel : p)}</div><div>
      <h2 data-nt style="margin:0 0 6px">${esc(pname(p))}</h2><div class="faint mono" style="font-size:.78rem">${esc(sel.sku || '')}</div>
      <div class="mt"><b class="gold num" style="font-size:1.4rem">${money(sel.sale_price)}</b>${+sel.compare_price > +sel.sale_price ? ` <s class="faint">${money(sel.compare_price)}</s>` : ''}</div>
      ${vs.length ? `<div class="mt"><label class="faint" style="font-size:.8rem">${t('اختر النوع')}</label><div class="sf-cats">${vs.map((v) => `<button class="chip ${v.id === sel.id ? 'on' : ''}" data-v="${v.id}" ${v.in_stock ? '' : 'disabled'}>${esc(v.variant_label || v.name)}</button>`).join('')}</div></div>` : ''}
      <p class="muted mt" data-nt>${esc(p.description || '')}</p>
      <div class="mt">${sel.in_stock ? `<span class="badge b-ok">${t('متوفر')}</span>` : `<span class="badge b-bad">${t('غير متوفر حالياً')}</span>`}</div></div></div>
      <h3 class="mt"><i class="fas fa-star gold"></i> ${t('تقييمات المنتج')} ${rv.length ? UI.stars(avg(rv)) : ''}</h3>${rv.length ? rv.map(revHtml).join('') : `<p class="muted">${t('لا توجد تقييمات بعد')}</p>`}`;
    const m = UI.modal({ title: pname(p), icon: 'box', size: 'lg', body: body(), buttons: [{ t: 'تقييم المنتج', icon: 'star', fn: () => { SF.review(p.id); } }, { t: 'أضف إلى السلة', icon: 'cart-plus', cls: 'pri', fn: () => { if (!sel.in_stock) { UI.toast('غير متوفر حالياً', 'bad'); return false; } addLine(sel.id); } }] });
    const wire = () => m.el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { sel = prod(b.dataset.v); m.el.querySelector('.modal-b').innerHTML = body(); wire(); }));
    wire();
  }
  function addLine(id, qty = 1) { const l = S.cart.find((x) => x.id === id); if (l) l.qty += qty; else S.cart.push({ id, qty }); saveCart(); UI.toast('أضيف إلى السلة'); }
  function paintCartCount() { const n = document.getElementById('cartN'); if (n) n.textContent = S.cart.reduce((s, l) => s + l.qty, 0); }

  function totals(coupon) {
    const st = S.cat.company.store || {}; let sub = 0;
    S.cart.forEach((l) => { const p = prod(l.id); if (p) sub += p.sale_price * l.qty; });
    return { sub, fee: +st.delivery_fee || 0, min: +st.min_order || 0 };
  }
  function cartModal() {
    S.cart = S.cart.filter((l) => prod(l.id)); saveCart();
    if (!S.cart.length) return UI.modal({ title: 'السلة', icon: 'cart-shopping', body: UI.empty('السلة فارغة', 'mascot-wave') });
    const lines = () => { const x = totals(); return S.cart.map((l, i) => { const p = prod(l.id); const parent = p.parent_id ? prod(p.parent_id) : null;
      return `<div class="cart-line"><div style="flex:1"><b data-nt>${esc(parent ? pname(parent) + ' - ' + p.variant_label : pname(p))}</b><div class="faint num">${money(p.sale_price)}</div></div><div class="qty"><button class="icon-btn" data-d="${i}">-</button><b class="num">${l.qty}</b><button class="icon-btn" data-i="${i}">+</button></div><b class="num" style="min-width:90px;text-align:end">${money(p.sale_price * l.qty)}</b></div>`; }).join('') +
      `<div class="mt"><div class="tot"><span>${t('المجموع')}</span><b class="num">${money(x.sub)}</b></div><div class="tot"><span>${t('رسوم التوصيل')}</span><b class="num">${money(x.fee)}</b></div><div class="tot"><span>${t('الإجمالي التقريبي')}</span><b class="num gold">${money(x.sub + x.fee)}</b></div>${x.min && x.sub < x.min ? `<div class="alert warn">${t('الحد الأدنى للطلب')} ${money(x.min)}</div>` : ''}</div>`; };
    const m = UI.modal({ title: 'السلة', icon: 'cart-shopping', body: `<div id="cl">${lines()}</div>`, buttons: [{ t: 'متابعة التسوق' }, { t: 'إتمام الطلب', icon: 'check', cls: 'pri', fn: () => { checkout(); } }] });
    const box = document.getElementById('cl');
    const wire = () => { box.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { S.cart[+b.dataset.i].qty++; saveCart(); box.innerHTML = lines(); wire(); }));
      box.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { const l = S.cart[+b.dataset.d]; l.qty--; if (l.qty <= 0) S.cart.splice(+b.dataset.d, 1); saveCart(); box.innerHTML = lines(); wire(); })); };
    wire(); return m;
  }
  function checkout() {
    const st = S.cat.company.store || {}; const saved = JSON.parse(localStorage.getItem('sp_store_me') || '{}');
    UI.formModal({ title: 'إتمام الطلب', icon: 'clipboard-check', fields: [
      { k: 'name', t: 'الاسم الكامل', req: true }, { k: 'phone', t: 'رقم الهاتف', type: 'tel', req: true, ltr: true },
      { k: 'delivery', t: 'طريقة الاستلام', type: 'select', opts: [['1', 'توصيل إلى العنوان'], ['0', 'استلام من الفرع']] },
      { k: 'city', t: 'المدينة' }, { k: 'address', t: 'العنوان بالتفصيل', full: true },
      { k: 'payment_method', t: 'طريقة الدفع', type: 'select', opts: [['cod', 'الدفع عند الاستلام'], ['transfer', 'تحويل بنكي']].concat(st.card ? [['card', 'بطاقة عند الاستلام']] : []) },
      { k: 'coupon', t: 'كوبون الخصم', ltr: true }, { k: 'email', t: 'البريد الإلكتروني', type: 'email', ltr: true }, { k: 'note', t: 'ملاحظات', type: 'textarea', full: true }],
      values: Object.assign({ delivery: '1', payment_method: 'cod' }, saved), ok: 'تأكيد الطلب',
      save: async (v) => {
        if (v.delivery === '1' && !String(v.address || '').trim()) throw new Error(t('العنوان مطلوب للتوصيل'));
        localStorage.setItem('sp_store_me', JSON.stringify({ name: v.name, phone: v.phone, city: v.city, address: v.address, email: v.email }));
        const r = await DB.rpc('store_place_order', { p_slug: slug, p_order: Object.assign({}, v, { delivery: v.delivery === '1', lines: S.cart.map((l) => ({ product_id: l.id, qty: l.qty })) }) });
        S.cart = []; saveCart(); document.querySelectorAll('.ov').forEach((o) => o.remove()); done(r);
      } });
  }
  function done(r) {
    const url = location.origin + location.pathname + '?c=' + encodeURIComponent(slug) + '&track=' + r.track_code;
    UI.modal({ title: 'تم استلام طلبك', icon: 'circle-check', body: `<div style="text-align:center"><img src="assets/mascot/mascot-hero-sm.webp" alt="" style="width:120px"><h3>${t('رقم الطلب')} <span class="mono">${esc(r.no)}</span></h3>
      <p class="muted">${t('احتفظ برمز التتبع، وسيطلب منك السائق إظهار QR الطلب عند التسليم')}</p><div class="qrbox" style="margin:10px auto">${UI.qrSvg(r.track_code, 170)}</div><div class="mono" style="font-size:1.2rem;letter-spacing:2px">${esc(r.track_code)}</div><div class="mt"><b class="gold num">${money(r.total)}</b></div></div>`,
      buttons: [{ t: 'إغلاق' }, { t: 'تتبع الطلب', icon: 'location-crosshairs', cls: 'pri', fn: () => { location.href = url; } }] });
  }
  async function track(code) {
    try {
      const o = await DB.rpc('store_track', { p_code: code });
      DB.company = Object.assign({}, DB.company || {}, { currency: o.company.currency });
      const steps = ['new', 'confirmed', 'picking', 'ready', 'out', 'delivered'];
      const at = o.status === 'partial' ? 5 : steps.indexOf(o.status);
      root.innerHTML = `<div class="sf-wrap">${header()}<div class="card mt"><h3><i class="fas fa-location-crosshairs"></i>${t('تتبع الطلب')} <span class="mono">${esc(o.no)}</span><span class="sp"></span>${UI.st(o.status)}</h3>
        <div class="faint">${esc(o.company.name)} · ${U.fdate(o.date)}</div>
        <div class="sf-steps mt">${steps.map((s, i) => `<div class="${i <= at ? 'on' : ''}"><span>${i + 1}</span>${esc(UI.stLabel(s))}</div>`).join('')}</div>
        <div class="g g2 mt" style="align-items:start"><div>${(o.lines || []).map((l) => `<div class="cart-line"><span data-nt style="flex:1">${esc(l.name)}</span><span class="num">× ${l.qty}</span><b class="num">${U.n(l.qty * l.price)}</b></div>`).join('')}
          <div class="mt"><div class="tot"><span>${t('رسوم التوصيل')}</span><b class="num">${money(o.delivery_fee)}</b></div>${+o.discount ? `<div class="tot"><span>${t('الخصم')}</span><b class="num">${money(o.discount)}</b></div>` : ''}<div class="tot big"><span>${t('الإجمالي')}</span><b class="num gold">${money(o.total)}</b></div></div></div>
          <div style="text-align:center"><div class="qrbox" style="margin:auto">${UI.qrSvg(code.toUpperCase(), 180)}</div><p class="muted">${t('أظهر هذا الرمز للسائق عند الاستلام')}</p>${o.company.phone ? `<a class="btn" href="tel:${esc(o.company.phone)}"><i class="fas fa-phone"></i>${t('اتصل بالمتجر')}</a>` : ''}</div></div>
        <div class="mt"><a class="btn" href="?c=${encodeURIComponent(o.company.slug || slug)}"><i class="fas fa-store"></i>${t('العودة إلى المتجر')}</a></div></div></div>`;
    } catch (e) { root.innerHTML = `<div class="sf-wrap">${header()}<div class="card mt">${UI.empty(e.message, 'mascot-thinking')}</div></div>`; }
  }

  window.SF = {
    open: openProduct, cart: cartModal,
    add: (id, parent) => { if (!id) return openProduct(parent); addLine(id); },
    theme: () => { SPTheme.toggle(); const b = document.getElementById('thBtn'); if (b) b.innerHTML = `<i class="fas fa-${SPTheme.current() === 'light' ? 'moon' : 'sun'}"></i>`; },
    lang: () => { const order = ['ar', 'en', 'tr']; const n = order[(order.indexOf(SPI18n.lang) + 1) % 3]; SPI18n.setLang(n); },
    trackAsk: () => UI.formModal({ title: 'تتبع طلب', icon: 'location-crosshairs', fields: [{ k: 'code', t: 'رمز التتبع', req: true, ltr: true }], ok: 'تتبع', save: (v) => { location.href = '?c=' + encodeURIComponent(slug) + '&track=' + encodeURIComponent(v.code.trim()); } }),
    review: (pid) => UI.formModal({ title: pid ? 'تقييم المنتج' : 'تقييم المتجر', icon: 'star', fields: [{ k: 'rating', t: 'التقييم', type: 'select', opts: [['5', '5 - ممتاز'], ['4', '4 - جيد جداً'], ['3', '3 - جيد'], ['2', '2 - مقبول'], ['1', '1 - ضعيف']] }, { k: 'name', t: 'الاسم', req: true }, { k: 'phone', t: 'رقم الهاتف', ltr: true }, { k: 'comment', t: 'التعليق', type: 'textarea', full: true, req: true }],
      values: Object.assign({ rating: '5' }, JSON.parse(localStorage.getItem('sp_store_me') || '{}')), ok: 'إرسال',
      save: async (v) => { const r = await DB.rpc('store_submit_review', { p_slug: slug, p_review: Object.assign({}, v, { product_id: pid || null, rating: +v.rating }) }); UI.toast(r.status === 'approved' ? 'شكراً لك، تم نشر تقييمك' : 'شكراً لك، سيظهر تقييمك بعد المراجعة'); } })
  };
  document.addEventListener('DOMContentLoaded', boot);
})();
