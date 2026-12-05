/* ============================================================
   Shamelah Pro ERP — هيكل التطبيق: الدخول، الشريط العلوي، القائمة، الموجّه
   الصفحات تُسجَّل عبر SP.page(key, {t, i, g, roles, render(el, q)})
   ============================================================ */
(function () {
  const U = SPUtil; const esc = U.esc;
  const SP = (window.SP = { pages: {}, order: [], st: {}, cur: null, q: {} });
  const ALLR = ['owner', 'admin', 'branch_manager', 'accountant', 'warehouse', 'sales_rep', 'driver', 'cashier', 'employee'];
  const MGR = ['owner', 'admin', 'branch_manager'];
  SP.MGR = MGR; SP.ALLR = ALLR;
  SP.GROUPS = [['main', 'الرئيسية'], ['sales', 'المبيعات'], ['store', 'المتجر الإلكتروني'], ['stock', 'المخزون والمستودعات'], ['delivery', 'التوصيل'], ['finance', 'المحاسبة والمالية'], ['hr', 'شؤون الموظفين'], ['sys', 'التقارير والنظام']];

  SP.page = (key, def) => { def.key = key; def.roles = def.roles || ALLR; SP.pages[key] = def; SP.order.push(key); };
  // صلاحيات خاصة بالمستخدم (users_profiles.permissions = {allow, deny, grants}) تتقدّم على صلاحيات الدور
  SP.myPerms = () => { const pr = (DB.profile && (typeof DB.profile === 'function' ? DB.profile() : DB.profile)) || {}; const x = pr.permissions; return x && !Array.isArray(x) && typeof x === 'object' ? x : {}; };
  SP.can = (key) => { const p = SP.pages[key]; if (!p) return false; const r = L.role(); if (r === 'owner' || r === 'admin') return true; const up = SP.myPerms(); if ((up.deny || []).includes(key)) return false; if ((up.allow || []).includes(key)) return true; const rp = ((DB.settings && DB.settings()) || {}).role_perms || {}; return (rp[key] || p.roles).includes(r); };
  SP.is = (...roles) => roles.includes(L.role()) || ((roles.includes('admin') || roles.includes('mgr')) && L.isAdmin()) || (roles.includes('mgr') && MGR.includes(L.role()));
  SP.isMgr = () => MGR.includes(L.role());
  SP.canWrite = (t) => { const s = SP_SCHEMA.SCHEMA[t]; if (!s) return false; const r = L.role(); if (r === 'owner' || r === 'admin') return true; if (s.w === '*') return true; const g = ((((DB.settings && DB.settings()) || {}).role_grants || {})[r] || []).concat(SP.myPerms().grants || []); return [r].concat(g).some((x) => (s.w || []).includes(x)); };
  SP.go = (key, q) => { location.hash = '#/' + key + (q ? '?' + new URLSearchParams(q).toString() : ''); };
  SP.state = (key, def) => (SP.st[key] = SP.st[key] || Object.assign({}, def));
  SP.set = (key, patch) => { Object.assign(SP.state(key), patch); SP.render(); };

  // رأس الصفحة: العنوان يميناً وأيقونات التصدير أعلى اليسار
  SP.head = (title, icon, actions = '', o = {}) => `<div class="page-h"><h1><i class="fas fa-${icon}"></i>${esc(t(title))}</h1>${o.sub ? `<span class="faint" style="font-size:.84rem">${o.sub}</span>` : ''}<span class="sp"></span>${actions}${o.noFilter ? '' : `<div class="pg-filter no-print"><i class="fas fa-filter"></i><input class="in" type="search" placeholder="${esc(t('تصفية محتوى الصفحة'))}" value="${esc((SP.pgq || {})[SP.cur] || '')}" oninput="SP.pgFilter(this.value)"></div>`}${o.noExport ? '' : UI.exportsBar(t(o.exportTitle || title))}</div>`;
  // تصفية فورية لكل جداول وبطاقات الصفحة الحالية (بحث في جميع الأقسام)
  SP.pgq = {};
  const normA = (x) => String(x || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  SP.normA = normA;
  SP.pgFilter = (q) => {
    SP.pgq[SP.cur] = q; const el = document.getElementById('page'); if (!el) return; const n = normA(q).trim(); const parts = n.split(/\s+/).filter(Boolean);
    const hit = (node) => { const tx = normA(node.textContent + ' ' + [...node.querySelectorAll('input,select')].map((i) => (i.tagName === 'SELECT' ? (i.selectedOptions[0] || {}).text || '' : i.value)).join(' ')); return parts.every((p) => tx.includes(p)); };
    el.querySelectorAll('table.tbl > tbody > tr').forEach((tr) => { if (tr.classList.contains('g') || tr.querySelector('td[colspan]') && tr.children.length === 1) return; tr.style.display = !parts.length || hit(tr) ? '' : 'none'; });
    el.querySelectorAll('.list-item, .g > .card:not(.export-area), .pos-item, .chk-list > li').forEach((c) => { if (c.querySelector('table.tbl')) return; c.style.display = !parts.length || hit(c) ? '' : 'none'; });
  };
  // البحث الشامل في النظام (Ctrl + K)
  SP.globalSearch = () => {
    const m = UI.modal({ title: t('البحث الشامل'), icon: 'magnifying-glass', size: 'lg', noFocus: true, body: `<input class="in" id="gsIn" type="search" placeholder="${esc(t('ابحث عن صنف، عميل، مورد، موظف، فاتورة، طلب، قيد أو صفحة'))}" autocomplete="off"><div id="gsR" class="mt" style="max-height:60vh;overflow:auto"></div>`, buttons: [] });
    const inp = m.el.querySelector('#gsIn'); const R = m.el.querySelector('#gsR'); setTimeout(() => inp.focus(), 40);
    const SRC = [['pages', 'الصفحات', 'compass'], ['products', 'الأصناف', 'box-open', 'products', (x) => [x.name, x.sku, x.barcode, x.name_en]], ['customers', 'العملاء', 'users', 'customers', (x) => [x.name, x.phone, x.code, x.vat_no]], ['suppliers', 'الموردون', 'truck-field', 'purchases', (x) => [x.name, x.phone, x.vat_no]], ['employees', 'الموظفون', 'id-badge', 'employees', (x) => [x.full_name, x.code, x.phone, x.job_title]],
      ['invoices', 'الفواتير', 'file-invoice', 'invoices', (x) => [x.no, L.nm('customers', x.customer_id)]], ['orders', 'الطلبات', 'cart-flatbed', 'orders', (x) => [x.no, x.customer_name, x.phone, L.nm('customers', x.customer_id)]], ['purchase_orders', 'أوامر الشراء', 'cart-arrow-down', 'purchases', (x) => [x.no, L.nm('suppliers', x.supplier_id)]], ['journal_entries', 'القيود', 'book', 'accounting', (x) => [x.no, x.memo, x.ref]], ['expenses', 'المصروفات', 'receipt', 'expenses', (x) => [x.no, x.note, x.project]], ['fixed_assets', 'الأصول الثابتة', 'building-circle-check', 'fixed_assets', (x) => [x.code, x.name, x.serial]], ['shipments', 'الشحنات', 'truck', 'shipments', (x) => [x.no, x.address, x.customer_name]]];
    const run = () => {
      const q = normA(inp.value).trim(); if (q.length < 2) { R.innerHTML = `<div class="faint" style="padding:10px">${t('اكتب حرفين على الأقل')}</div>`; return; } const parts = q.split(/\s+/); let html = '';
      SRC.forEach(([tb, lbl, ic, pg, fx]) => {
        let hits = [];
        if (tb === 'pages') hits = SP.order.filter((k) => !SP.pages[k].hidden && SP.can(k) && parts.every((p) => normA(t(SP.pages[k].t) + ' ' + SP.pages[k].t).includes(p))).map((k) => ({ h: `SP.go('${k}')`, a: t(SP.pages[k].t), b: '' }));
        else if (SP.can(pg) && DB.all(tb)) hits = DB.all(tb).filter((x) => { const tx = normA(fx(x).filter(Boolean).join(' ')); return parts.every((p) => tx.includes(p)); }).slice(0, 8).map((x) => ({ h: `SP.gsOpen('${pg}','${tb}','${x.id}')`, a: fx(x)[0] || '', b: fx(x).slice(1).filter(Boolean).join(' · ') }));
        if (hits.length) html += `<div class="faint" style="font-size:.78rem;margin:10px 4px 4px"><i class="fas fa-${ic}"></i> ${esc(t(lbl))}</div>` + hits.map((x) => `<a class="list-item" href="javascript:void 0" onclick="${x.h};document.querySelector('.ov [data-x]').click()"><b data-nt style="flex:1">${esc(x.a)}</b><span class="faint" data-nt style="font-size:.8rem">${esc(x.b)}</span></a>`).join('');
      });
      R.innerHTML = html || UI.empty('لا توجد نتائج', false);
    };
    inp.addEventListener('input', U.debounce(run, 120)); run();
  };
  SP.gsOpen = (pg, tb, id) => { const x = DB.get(tb, id) || {}; const q = x.no || x.sku || x.code || x.name || x.full_name || ''; SP.pgq[pg] = q; SP.go(pg); setTimeout(() => SP.pgFilter(q), 80); };
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && DB.user) { e.preventDefault(); SP.globalSearch(); } });
  SP.monthPicker = (key, val) => `<input type="month" class="in" style="width:auto" value="${val}" onchange="SP.set('${key}',{month:this.value})">`;
  SP.rangePicker = (key, st) => `<div class="row no-print"><input type="date" class="in" style="width:auto" value="${st.from || ''}" onchange="SP.set('${key}',{from:this.value})"><span class="faint">—</span><input type="date" class="in" style="width:auto" value="${st.to || ''}" onchange="SP.set('${key}',{to:this.value})"></div>`;

  // ---------------- الإقلاع ----------------
  // الشاملة برو: الدخول يتم من بوابة المنصة (index.html) بنفس آليتها: بريد أو اسم مستخدم + كلمة مرور،
  // جلسة مشتركة (fg-auth) صالحة 24 ساعة. هذه الصفحة لا تعرض نموذج دخول خاصاً بها.
  const app = document.getElementById('app');
  const SESSION_MS = 24 * 60 * 60 * 1000;
  const here = () => (location.pathname.split('/').pop() || 'app.html') + (location.hash || '');
  SP.toPortal = (extra) => { location.replace('index.html?next=' + encodeURIComponent(here()) + (extra || '')); };
  function sessionAlive() {
    const ts = +localStorage.getItem('loginTimestamp') || 0;
    return ts > 0 && Date.now() - ts < SESSION_MS;
  }
  async function boot() {
    try {
      if (DB.mode !== 'demo' && !sessionAlive()) { await DB.logout().catch(() => {}); SP.toPortal(); return; }
      const ok = await DB.init();
      document.getElementById('loading')?.remove();
      if (ok === true) { shell(); armSessionTimer(); return; }
      if (ok === false || ok == null) { SP.toPortal(); return; }
      if (ok === 'setup') { setupScreen(); return; }
      loginScreen(ok);
    } catch (e) { document.getElementById('loading')?.remove(); loginScreen('error'); UI.err(e); }
  }
  function armSessionTimer() {
    if (DB.mode === 'demo') return;
    const ts = +localStorage.getItem('loginTimestamp') || 0; const left = Math.max(0, SESSION_MS - (Date.now() - ts));
    setTimeout(() => { UI.toast(t('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً'), 'warn'); setTimeout(() => SP.logout(), 1500); }, left);
  }

  // ---------------- شاشة الحالة (اشتراك منتهٍ / موقوف / بانتظار التحقق / بلا شركة) ----------------
  const renewUrl = () => SP_CONFIG.RENEW_URL || 'index.html';
  function card(inner) {
    app.innerHTML = '';
    const box = document.createElement('div'); box.className = 'login';
    box.innerHTML = `<div class="glow-bg"><span></span><span></span></div>
    <div class="login-card" style="position:relative">
      <div class="row" style="justify-content:space-between;margin-bottom:10px">${SPI18n.picker()}<button class="icon-btn" onclick="SP.toggleTheme()" title="${t('الوضع الصباحي / المسائي')}"><i class="fas fa-circle-half-stroke"></i></button></div>
      <img class="logo th-l" src="assets/brand/logo-full-sm.png" alt="${t('الشاملة برو')}"><img class="logo th-d" src="assets/brand/logo-full-dark-sm.png" alt="${t('الشاملة برو')}">
      <p class="sub">${t('الشاملة برو — نظام إدارة متكامل للشركات والمتاجر والمستودعات')}</p>
      ${inner}
      <div class="faint mt" style="font-size:.72rem">${t('الشاملة برو')} v${SP_CONFIG.APP_VERSION}</div>
    </div>`;
    app.appendChild(box);
    return box;
  }
  function loginScreen(state) {
    const MSG = {
      'no-company': ['warn', 'circle-info', 'هذا الحساب غير مرتبط بشركة. اشترك في المنصة أو اطلب من مدير شركتك إضافتك.'],
      pending: ['warn', 'hourglass-half', 'طلب اشتراكك قيد المراجعة. سيتم تفعيل حسابك بعد التحقق من الدفع.'],
      rejected: ['bad', 'circle-xmark', 'تم رفض طلب الاشتراك. تواصل مع الدعم الفني.'],
      expired: ['bad', 'calendar-xmark', 'انتهى اشتراك شركتك. جدّد الاشتراك لمتابعة العمل، وبياناتك محفوظة بالكامل.'],
      frozen: ['bad', 'snowflake', 'تم إيقاف حساب الشركة مؤقتاً. تواصل مع الدعم الفني.'],
      error: ['bad', 'triangle-exclamation', 'تعذّر تحميل البرنامج. تحقق من الاتصال ثم أعد المحاولة.']
    };
    const m = MSG[state] || MSG['no-company'];
    const wa = SP_CONFIG.SUPPORT_WHATSAPP ? `https://wa.me/${SP_CONFIG.SUPPORT_WHATSAPP}` : '';
    const box = card(`<div class="alert ${m[0]} mb"><i class="fas fa-${m[1]}"></i><span>${t(m[2])}</span></div>
      ${state === 'expired' || state === 'no-company' ? `<a class="btn pri lg block" href="${U.attr(renewUrl())}" target="_blank" rel="noopener"><i class="fas fa-crown"></i>${t(state === 'expired' ? 'تجديد الاشتراك' : 'اشترك الآن')}</a>` : ''}
      ${state === 'error' ? `<button class="btn pri lg block" onclick="location.reload()"><i class="fas fa-rotate"></i>${t('إعادة المحاولة')}</button>` : ''}
      <div class="row" style="justify-content:center;gap:14px;margin-top:12px;font-size:.82rem">
        <a href="#" id="soOut"><i class="fas fa-right-from-bracket"></i> ${t('تسجيل الخروج')}</a>
        ${wa ? `<a href="${wa}" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> ${t('الدعم الفني')}</a>` : ''}
        <a href="Shamelah-Pro.html"><i class="fas fa-circle-info"></i> ${t('عن المنصة')}</a>
      </div>`);
    box.querySelector('#soOut').onclick = (e) => { e.preventDefault(); SP.logout(); };
  }

  // ---------------- تأسيس الشركة لمشترك المنصة الشاملة (أول دخول للبرنامج) ----------------
  function setupScreen() {
    const sb = DB.subInfo() || {};
    const curOpts = window.SPCur ? SPCur.optionsHtml('ر.س') : '<option value="ر.س">ر.س</option><option value="$">$</option><option value="€">€</option><option value="₺">₺</option>';
    const box = card(`<div class="alert ok mb"><i class="fas fa-building-circle-check"></i><span>${t('اشتراكك في المنصة فعّال. أنشئ ملف شركتك لتبدأ استخدام البرنامج.')}${(sb.ends || sb.expiry_date) ? ` <span class="faint">(${t('ينتهي الاشتراك في')} <span class="num ltr">${esc((sb.ends || sb.expiry_date))}</span>)</span>` : ''}</span></div>
      <form id="sf" autocomplete="off">
        <label class="lbl">${t('اسم الشركة')}</label>
        <div class="in-ic"><i class="fas fa-building"></i><input class="in" id="sfName" maxlength="120" required></div>
        <label class="lbl">${t('نشاط الشركة')}</label>
        <select class="in" id="sfAct">${(L.ACTIVITIES || [['retail', 'تجزئة']]).map(([k, n]) => `<option value="${U.attr(k)}">${esc(t(n))}</option>`).join('')}</select>
        <div class="row" style="gap:10px">
          <div style="flex:1"><label class="lbl">${t('العملة')}</label><select class="in" id="sfCur" data-nt>${curOpts}</select></div>
          <div style="flex:1"><label class="lbl">${t('نسبة ضريبة القيمة المضافة %')}</label><input class="in num ltr" id="sfVat" type="number" min="0" max="100" step="0.01" value="15"></div>
        </div>
        <label class="lbl">${t('اسم مستخدم للدخول (اختياري)')}</label>
        <div class="in-ic"><i class="fas fa-user"></i><input class="in ltr" id="sfUser" maxlength="30" autocapitalize="none" spellcheck="false" placeholder="company.owner"></div>
        <button class="btn pri lg block mt" type="submit" id="sfBtn"><i class="fas fa-circle-check"></i>${t('إنشاء الشركة والدخول إلى البرنامج')}</button>
      </form>
      <div class="row" style="justify-content:center;gap:14px;margin-top:12px;font-size:.82rem">
        <a href="#" id="soOut"><i class="fas fa-right-from-bracket"></i> ${t('تسجيل الخروج')}</a>
      </div>`);
    box.querySelector('#soOut').onclick = (e) => { e.preventDefault(); SP.logout(); };
    box.querySelector('#sf').onsubmit = async (ev) => {
      ev.preventDefault(); const b = box.querySelector('#sfBtn'); b.disabled = true;
      try {
        const u = box.querySelector('#sfUser').value.trim().toLowerCase();
        if (u && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(u)) throw new Error(t('اسم المستخدم: أحرف إنجليزية صغيرة وأرقام فقط (3 أحرف على الأقل)'));
        await DB.rpc('setup_my_company', { p_name: box.querySelector('#sfName').value.trim(), p_activity: box.querySelector('#sfAct').value,
          p_currency: box.querySelector('#sfCur').value, p_vat: +box.querySelector('#sfVat').value || 0, p_username: u || null });
        UI.toast(t('تم إنشاء الشركة بنجاح'), 'ok');
        location.reload();
      } catch (er) { UI.err(er); b.disabled = false; }
    };
  }
  SP.loginScreen = loginScreen;

  // ---------------- الهيكل ----------------
  SP.toggleTheme = () => { SPTheme.toggle(); paintThemeIcon(); if (SP.cur) SP.render(); };
  // مظهر الواجهة: أيقونة واحدة تفتح قائمة الأوضاع (لا يتكرر في القائمة المنسدلة)
  SP.themeMenu = (btn) => {
    const m = SPTheme.get();
    dropdown(btn, `<div class="dd-cap">${t('مظهر الواجهة')}</div>` + [['light', 'sun', 'الوضع الصباحي'], ['dark', 'moon', 'الوضع المسائي'], ['system', 'display', 'حسب إعداد الجهاز'], ['auto', 'clock', 'تلقائي حسب الوقت']]
      .map(([k, i, n]) => `<button class="dd" onclick="SPTheme.set('${k}');SP.toggleTheme.paint()"><i class="fas fa-${m === k ? 'check' : i}"></i>${t(n)}</button>`).join(''));
  };
  function paintThemeIcon() { const b = document.getElementById('thBtn'); if (b) b.innerHTML = `<i class="fas fa-${SPTheme.current() === 'light' ? 'moon' : 'sun'}"></i>`; }

  function shell() {
    const c = DB.company || {}; const p = DB.profile || {};
    if (window.SP_FIELD) return fieldShell(c, p);
    app.innerHTML = `<div class="glow-bg"><span></span><span></span></div>
    <div class="app">
      <header class="topbar">
        <button class="icon-btn hamb" onclick="document.querySelector('.side').classList.toggle('open')" aria-label="${t('القائمة')}"><i class="fas fa-bars"></i></button>
        <a class="brand" href="#/dashboard">${U.logoImg(c.logo_url)}<span><b>${t('الشاملة برو')}</b><br><small data-nt>${esc(c.name || '')}</small></span></a>
        <div class="top-mid"><span><i class="far fa-calendar"></i><span id="tDate"></span></span><span><i class="far fa-clock"></i><span id="tClock" class="num"></span></span><span class="pill"><i class="fas fa-user-shield"></i>${esc(t(L.ROLE_NAMES[p.role] || p.role))}</span>${subPill()}</div>
        <div class="top-act">
          <button class="icon-btn t-search" onclick="SP.globalSearch()" title="${t('البحث الشامل')} (Ctrl+K)"><i class="fas fa-magnifying-glass"></i></button>
          <button class="icon-btn t-guide" onclick="SP.openGuide()" title="${t('دليل الاستخدام')}"><i class="fas fa-book-open"></i></button>
          <div class="rel t-theme"><button class="icon-btn" id="thBtn" onclick="SP.themeMenu(this)" title="${t('مظهر الواجهة')}"></button></div>
          <div class="rel t-lang"><button class="icon-btn" onclick="SP.langMenu(this)" title="${t('اللغة')}"><i class="fas fa-language"></i></button></div>
          <button class="icon-btn t-mail" onclick="SP.go('messages')" title="${t('المراسلات الداخلية')}"><i class="fas fa-envelope"></i><span class="dot hide" id="mDot"></span></button>
          <div class="rel t-bell"><button class="icon-btn" onclick="SP.notifMenu(this)" title="${t('الإشعارات')}"><i class="fas fa-bell"></i><span class="dot hide" id="nDot"></span></button></div>
          <div class="rel t-co"><button class="co-trigger" onclick="SP.userMenu(this)" title="${esc(p.full_name || '')}"><i class="fas fa-building"></i><span data-nt>${esc(c.name || 'Shamelah Pro')}</span><i class="fas fa-chevron-down"></i></button></div>
        </div>
      </header>
      <nav class="side" id="side"></nav>
      <main class="main" id="page"></main>
    </div>`;
    paintThemeIcon(); nav(); clock(); setInterval(clock, 15000); badges();
    window.addEventListener('hashchange', route);
    if (!location.hash || location.hash === '#' || location.hash === '#/') location.hash = '#/' + home(); else route();
    DB.on(onData);
    // تذكير النسخ الاحتياطي اليومي / الأسبوعي
    setTimeout(async () => { try { if (SP.can('backup') && SP.backupDue && ['daily', 'weekly'].includes(SP.backupMode()) && SP.backupDue('boot')) { const r = await UI.choice(t('حان موعد النسخة الاحتياطية الدورية. هل تريد تنزيلها الآن؟'), [['yes', 'نسخ احتياطي الآن', 'pri', 'shield-halved'], ['no', 'لاحقاً', 'ghost', 'clock']]); if (r === 'yes') await SP.doBackup(); } } catch (e) { console.warn(e); } }, 2500);
    document.addEventListener('click', (e) => { if (!e.target.closest('.rel')) document.querySelectorAll('.dropdown').forEach((d) => d.remove()); if (e.target.closest('.side a') && innerWidth < 920) document.querySelector('.side').classList.remove('open'); });
    // تنبيه المخزون المنخفض مرة يومياً للمدير والمستودع
    try { const k = 'sp_low_' + U.today(); if (!localStorage.getItem(k) && (SP.isMgr() || L.role() === 'warehouse') && DB.settings().notify.low_stock !== false) { localStorage.setItem(k, 1); const n = L.lowStock().length; if (n) UI.toast(t('أصناف وصلت حد إعادة الطلب') + ': ' + n, 'warn'); } } catch (e) {}
  }
  // واجهة التطبيقات الميدانية (أمين المستودع / السائق) — شاشة جوال بأزرار كبيرة وتباين عالٍ
  function fieldShell(c, p) {
    document.body.classList.add('field-mode');
    app.innerHTML = `<div class="field-app"><header class="field-top"><a class="brand" href="app.html">${U.logoImg(c.logo_url)}<span><b>${t('الشاملة برو')}</b><br><small>${esc(t(window.SP_FIELD === 'driver' ? 'تطبيق السائق' : 'تطبيق أمين المستودع'))}</small></span></a><span style="flex:1"></span>
      <button class="icon-btn" id="thBtn" onclick="SP.toggleTheme()" title="${t('الوضع الصباحي / المسائي')}"></button>
      <div class="rel"><button class="icon-btn" onclick="SP.langMenu(this)" title="${t('اللغة')}"><i class="fas fa-language"></i></button></div>
      <div class="rel"><button class="icon-btn" onclick="SP.notifMenu(this)" title="${t('الإشعارات')}"><i class="fas fa-bell"></i><span class="dot hide" id="nDot"></span></button></div>
      <div class="rel"><button class="icon-btn" onclick="SP.userMenu(this)" style="font-weight:700;font-size:.8rem">${esc(U.initials(p.full_name || p.email))}</button></div></header>
      <nav class="side hide" id="side"></nav><main id="page"></main></div>`;
    paintThemeIcon(); badges();
    window.addEventListener('hashchange', route);
    if (!location.hash || location.hash === '#' || location.hash === '#/') location.hash = '#/' + home(); else route();
    DB.on(onData); SP.watchOrders();
    document.addEventListener('click', (e) => { if (!e.target.closest('.rel')) document.querySelectorAll('.dropdown').forEach((d) => d.remove()); });
  }
  function home() { if (window.SP_FIELD && SP.pages['field_' + window.SP_FIELD] && SP.can('field_' + window.SP_FIELD)) return 'field_' + window.SP_FIELD; const r = L.role(); return r === 'driver' ? 'shipments' : r === 'warehouse' ? 'warehouse_ops' : r === 'cashier' ? 'pos' : 'dashboard'; }
  function clock() { const d = new Date(); const a = document.getElementById('tDate'), b = document.getElementById('tClock'); if (a) a.textContent = d.toLocaleDateString(SPI18n.lang === 'tr' ? 'tr-TR' : SPI18n.lang === 'en' ? 'en-US' : 'ar-SA-u-nu-latn', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); if (b) b.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  function nav() {
    const side = document.getElementById('side'); if (!side) return; let html = '';
    SP.GROUPS.forEach(([g, gl]) => {
      const items = SP.order.filter((k) => SP.pages[k].g === g && !SP.pages[k].hidden && SP.can(k));
      if (!items.length) return;
      html += `<div class="grp">${esc(t(gl))}</div>` + items.map((k) => { const p = SP.pages[k]; const b = p.badge ? p.badge() : 0; return `<a href="#/${k}" data-k="${k}"><i class="fas fa-${p.i}"></i><span>${esc(t(p.t))}</span>${b ? `<span class="badge b-gold">${b}</span>` : ''}</a>`; }).join('');
    });
    const r = L.role();
    if (['driver', 'warehouse'].includes(r) || SP.isMgr()) html += `<div class="grp">${t('التطبيقات الميدانية')}</div>` + (r !== 'driver' ? `<a href="warehouse.html"><i class="fas fa-barcode"></i><span>${t('تطبيق أمين المستودع')}</span></a>` : '') + (r !== 'warehouse' ? `<a href="driver.html"><i class="fas fa-truck-fast"></i><span>${t('تطبيق السائق')}</span></a>` : '');
    html += `<div class="grp"></div><a href="store.html?c=${encodeURIComponent((DB.company || {}).slug || '')}" target="_blank"><i class="fas fa-store"></i><span>${t('فتح المتجر الإلكتروني')}</span></a>`;
    // V8: روابط سريعة في آخر القائمة الجانبية
    const C = window.SP_CONFIG || {}; const lg = SPI18n.lang; const sv = (C.SURVEY_URL || {})[lg] || (C.SURVEY_URL || {}).ar || 'survey.html';
    html += `<div class="side-links"><div class="grp">${t('روابط سريعة')} <span class="num faint">(${t('الإصدار')} ${esc(String(C.APP_VERSION || '8.0').split('.').slice(0, 2).join('.'))})</span></div>
      <a href="${U.attr(C.OFFICIAL_URL || 'https://www.farouk-grup.com/')}" target="_blank" rel="noopener"><i class="fas fa-globe"></i><span>${t('الموقع الرسمي')}</span></a>
      <a href="#" onclick="event.preventDefault();SP.renewModal()"><i class="fas fa-rotate"></i><span>${t('تجديد الإشتراك')}</span></a>
      <a href="${U.attr(sv)}" target="_blank" rel="noopener"><i class="fas fa-star"></i><span>${t('تقييم المنصة')}</span></a>
      <a href="mailto:${U.attr(C.SUPPORT_EMAIL || 'faroukgrup@gmail.com')}"><i class="fas fa-envelope"></i><span>${t('البريد')}</span></a></div>`;
    side.innerHTML = html; markNav();
  }
  function markNav() { document.querySelectorAll('.side a[data-k]').forEach((a) => a.classList.toggle('on', a.dataset.k === SP.cur)); }

  function route() {
    const h = location.hash.replace(/^#\/?/, ''); const [key, qs] = h.split('?');
    SP.q = Object.fromEntries(new URLSearchParams(qs || ''));
    const k = SP.pages[key] ? key : home();
    if (!SP.can(k)) { SP.cur = home(); if (SP.pages[SP.cur]) { location.hash = '#/' + SP.cur; } return; }
    const changed = SP.cur !== k; SP.cur = k; markNav(); SP.render(); if (changed) window.scrollTo(0, 0);
  }
  SP.render = () => {
    const el = document.getElementById('page'); if (!el || !SP.cur) return;
    const p = SP.pages[SP.cur];
    try { const html = p.render(el, SP.q); if (typeof html === 'string') el.innerHTML = html; if (p.after) p.after(el, SP.q); if (SP.pgq[SP.cur]) SP.pgFilter(SP.pgq[SP.cur]); document.title = t(p.t) + ' — ' + t('الشاملة برو'); }
    catch (e) { console.error(e); el.innerHTML = `<div class="card"><div class="alert bad"><i class="fas fa-bug"></i>${esc(e.message)}</div></div>`; }
  };
  const rerender = U.debounce(() => {
    badges(); nav();
    const a = document.activeElement; const typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.closest('#page');
    if (!document.querySelector('.ov') && !typing) { const y = scrollY; SP.render(); scrollTo(0, y); }
  }, 350);
  function onData() { rerender(); SP.watchOrders(); }

  // ---------- تنبيه صوتي لطلبات المستودع الجديدة (مثل مطعمي برو) ----------
  let _ordIds = null, _ordAt = 0;
  SP.watchOrders = () => {
    try {
      const r = L.role(); const mgr = SP.isMgr && SP.isMgr();
      if (!(mgr || ['warehouse', 'branch_manager', 'cashier'].includes(r))) return;
      const pend = DB.all('sales_orders').filter((o) => ['new', 'confirmed'].includes(o.status) && !o.delivery_id && !o.invoice_id);
      const ids = new Set(pend.map((o) => o.id));
      if (_ordIds === null) { _ordIds = ids; return; }
      const fresh = pend.filter((o) => !_ordIds.has(o.id));
      _ordIds = ids;
      if (!fresh.length || Date.now() - _ordAt < 3000) return;
      _ordAt = Date.now();
      // صوت متكرر + اهتزاز + إشعار
      const ring = (i) => { UI.beep(true); if (i < 2) setTimeout(() => ring(i + 1), 320); };
      ring(0);
      try { navigator.vibrate && navigator.vibrate([120, 80, 120, 80, 120]); } catch (e) {}
      UI.toast(t('طلب جديد للمستودع') + ': ' + fresh.length + ' — ' + (fresh[0].no || ''), 'warn');
      try {
        if (window.Notification && Notification.permission === 'granted') new Notification(t('طلب جديد للمستودع'), { body: (fresh[0].no || '') + ' — ' + L.custName(fresh[0]), icon: 'assets/icons/icon-192.png' });
      } catch (e) {}
    } catch (e) {}
  };
  // تفعيل الصوت بعد أول لمسة (سياسة المتصفحات)
  try {
    document.addEventListener('pointerdown', function once() { try { UI.beep(true); } catch (e) {} document.removeEventListener('pointerdown', once); }, { once: true });
    if (window.Notification && Notification.permission === 'default') { /* يُطلب عند أول تنبيه فعلي */ }
  } catch (e) {}

  function badges() {
    const n = L.unread().length; const nd = document.getElementById('nDot'); if (nd) { nd.textContent = n > 99 ? '99+' : n; nd.classList.toggle('hide', !n); }
    const m = SP.unreadMsgs ? SP.unreadMsgs() : 0; const md = document.getElementById('mDot'); if (md) { md.textContent = m; md.classList.toggle('hide', !m); }
  }
  SP.badges = badges;

  function dropdown(btn, html) {
    const open = btn.parentElement.querySelector('.dropdown'); document.querySelectorAll('.dropdown').forEach((d) => d.remove()); if (open) return null;
    const d = document.createElement('div'); d.className = 'dropdown'; d.innerHTML = html; btn.parentElement.appendChild(d); return d;
  }
  SP.langMenu = (btn) => dropdown(btn, [['ar', 'العربية'], ['en', 'English'], ['tr', 'Türkçe']].map(([k, n]) => `<button class="dd" data-nt onclick="SPI18n.setLang('${k}')"><i class="fas fa-${SPI18n.lang === k ? 'check' : 'globe'}"></i>${n}</button>`).join(''));
  function subPill() {
    const sb = DB.subInfo && DB.subInfo(); if (!sb || !sb.ends || sb.days_left > 30 || !SP.isMgr()) return '';
    return `<button class="pill ${sb.days_left <= 7 ? 'p-bad' : 'p-warn'}" onclick="SP.renewModal()" title="${t('تجديد الاشتراك')}"><i class="fas fa-hourglass-half"></i>${t('متبقٍ على الاشتراك')} <b class="num">${sb.days_left}</b> ${t('يوم')}</button>`;
  }
  // تجديد الاشتراك: نافذة منبثقة داخل البرنامج بدل صفحة خارجية
  SP.renewModal = () => {
    const sb = (DB.subInfo && DB.subInfo()) || {}; const C = SP_CONFIG || {};
    const plan = sb.plan || sb.plan_name || t('الاشتراك الحالي');
    const url = C.RENEW_URL || 'https://www.entervia.co/checkout/77';
    const wa = 'https://wa.me/' + String(C.SUPPORT_WHATSAPP || '905550196682').replace(/\D/g, '');
    UI.modal({ title: t('تجديد الاشتراك'), icon: 'rotate', size: 'sm',
      body: `<div class="card" style="padding:12px"><div class="row"><b>${esc(t('الخطة'))}</b><span class="sp"></span><b>${esc(plan)}</b></div>
        <div class="row mt"><span class="faint">${t('ينتهي الاشتراك في')}</span><span class="sp"></span><b class="num">${esc(sb.ends || '—')}</b></div>
        <div class="row mt"><span class="faint">${t('المتبقي')}</span><span class="sp"></span><b class="num">${sb.days_left != null ? sb.days_left + ' ' + t('يوم') : '—'}</b></div></div>
        <div class="alert info mt" style="font-size:.84rem"><i class="fas fa-circle-info"></i>${t('التجديد يتم من صفحة الدفع الآمنة، ويعود الاشتراك فوراً بعد إتمام العملية.')}</div>`,
      buttons: [{ t: 'إغلاق' }, { t: 'واتساب الدعم', icon: 'comments', fn: () => { window.open(wa, '_blank'); } }, { t: 'تجديد الآن', icon: 'arrow-up-right-from-square', cls: 'pri', fn: () => { window.open(url, '_blank', 'noopener'); } }] });
  };

  // القائمة المنسدلة للشركة (بنفس ترتيب مطعمي برو)
  SP.userMenu = (btn) => {
    const p = DB.profile || {}; const m = SPTheme.get(); const sb = DB.subInfo && DB.subInfo();
    const own = SP.can('backup'); const set = SP.can('settings'); const hr = '<div class="dd-div"></div>';
    const d = dropdown(btn, `<div class="dd-head"><b data-nt>${esc(p.full_name || '')}</b><div class="faint ltr" style="font-size:.76rem">${esc(p.username || p.email || '')}</div><div style="margin-top:6px">${UI.badge(t(L.ROLE_NAMES[p.role] || ''), 'gold')}${sb && sb.ends && SP.isMgr() ? ` <span class="faint" style="font-size:.72rem">${t('الاشتراك حتى')} <span class="num">${esc(sb.ends)}</span></span>` : ''}</div></div>
      ${own ? `<button class="dd" onclick="SPReport.fullExcel();SP.closeDD()"><i class="fas fa-file-excel"></i>${t('تقرير Excel شامل')}</button>
      <button class="dd" onclick="SPReport.fullWord();SP.closeDD()"><i class="fas fa-file-word"></i>${t('تقرير Word شامل')}</button>` + hr : ''}
      ${set ? `<button class="dd" onclick="SP.go('settings');SP.closeDD()"><i class="fas fa-gear"></i>${t('إعدادات')}</button>` : ''}
      <button class="dd" onclick="SP.refreshAll()"><i class="fas fa-rotate"></i>${t('تحديث')}</button>
      ${own ? `<button class="dd" onclick="SP.doBackup();SP.closeDD()"><i class="fas fa-shield-halved"></i>${t('نسخة احتياطية')}</button>` : ''}
      ${hr}<button class="dd" onclick="SP.changePassword()"><i class="fas fa-key"></i>${t('تغيير كلمة المرور')}</button>
      <button class="dd danger" onclick="SP.logoutWithBackupCheck()"><i class="fas fa-right-from-bracket"></i>${t('خروج')}</button>`);
    if (d) d.classList.add('dd-co');
  };
  SP.closeDD = () => document.querySelectorAll('.dropdown').forEach((d) => d.remove());
  SP.langMenu2 = (b) => { const d = b.closest('.dropdown'); d.innerHTML = [['ar', 'العربية'], ['en', 'English'], ['tr', 'Türkçe']].map(([k, n]) => `<button class="dd" data-nt onclick="SPI18n.setLang('${k}')"><i class="fas fa-${SPI18n.lang === k ? 'check' : 'globe'}"></i>${n}</button>`).join(''); };
  SP.refreshAll = async () => { SP.closeDD(); try { await DB.refresh(); UI.toast('تم تحديث البيانات'); } catch (e) { UI.err(e); } };
  // الخروج مع التحقق من النسخ الاحتياطي (وضع "عند الإغلاق")
  SP.logoutWithBackupCheck = async () => {
    SP.closeDD();
    if (SP.can('backup') && SP.backupDue && SP.backupDue('close')) {
      const r = await UI.choice(t('هل تريد تنزيل نسخة احتياطية قبل الخروج؟'), [['yes', 'نسخ احتياطي ثم خروج', 'pri', 'shield-halved'], ['no', 'خروج بدون نسخ', '', 'right-from-bracket'], ['cancel', 'إلغاء', 'ghost', 'xmark']]);
      if (r === 'cancel' || !r) return;
      if (r === 'yes') { try { await SP.doBackup(); } catch (e) { UI.err(e); return; } }
    }
    SP.logout();
  };
  SP.toggleTheme.paint = () => { paintThemeIcon(); SP.render(); document.querySelectorAll('.dropdown').forEach((d) => d.remove()); };
  SP.logout = async () => { await DB.logout().catch(() => {}); ['userName', 'userEmail', 'daysLeft', 'loginTimestamp', 'currentUserEmail', 'fg_sub'].forEach((k) => localStorage.removeItem(k)); location.replace('index.html'); };
  SP.changePassword = () => UI.formModal({ title: 'تغيير كلمة المرور', icon: 'key', size: 'sm', fields: [{ k: 'p', t: 'كلمة المرور الجديدة', type: 'password', req: true, full: true }],
    save: async (v) => {
      if (v.p.length < 6) throw new Error(t('كلمة المرور قصيرة'));
      if (DB.mode === 'demo') { const M = DB.demoMaster(); const a = M.auth.find((x) => x.id === DB.user.id); a.password = v.p; DB.demoInit(M); }
      else { const { error } = await DB.client().auth.updateUser({ password: v.p }); if (error) throw new Error(error.message); }
      UI.toast('تم تغيير كلمة المرور');
    } });
  SP.notifMenu = (btn) => {
    const list = L.myNotifs().slice(0, 12); const uid = DB.user.id;
    const d = dropdown(btn, `<div class="row" style="padding:4px 8px"><b>${t('الإشعارات')}</b><span class="sp"></span><button class="btn xs" onclick="SP.readAll()">${t('تعليم الكل كمقروء')}</button></div>
      <div style="max-height:380px;overflow:auto;min-width:300px">${list.length ? list.map((n) => `<a href="#/${esc(n.link || 'notifications')}" onclick="SP.readN('${n.id}')" style="${(n.read_by || []).includes(uid) ? 'opacity:.6' : ''}"><i class="fas fa-${{ order: 'cart-shopping', delivery: 'truck', budget: 'scale-unbalanced', return: 'rotate-left', message: 'envelope', stock: 'boxes-stacked', review: 'star' }[n.kind] || 'bell'}"></i><span style="flex:1"><b style="font-size:.84rem">${esc(t(n.title))}</b><br><span class="faint" style="font-size:.76rem" data-nt>${esc(n.body || '')}</span></span><span class="faint" style="font-size:.7rem">${U.ago(n.created_at)}</span></a>`).join('') : UI.empty('لا توجد إشعارات', false)}</div>
      <a href="#/notifications" style="justify-content:center"><i class="fas fa-list"></i>${t('كل الإشعارات')}</a>`);
    return d;
  };
  SP.readN = async (id) => { const n = DB.get('notifications', id); if (n && !(n.read_by || []).includes(DB.user.id)) await DB.update('notifications', id, { read_by: (n.read_by || []).concat(DB.user.id) }); };
  SP.readAll = async () => { for (const n of L.unread()) await DB.update('notifications', n.id, { read_by: (n.read_by || []).concat(DB.user.id) }); document.querySelectorAll('.dropdown').forEach((d) => d.remove()); UI.toast('تم'); };

  // أدوات مساعدة للصفحات
  SP.del = async (table, id, msg) => { if (!(await UI.confirm(msg || t('حذف هذا السجل نهائياً؟'), { danger: true, ok: t('حذف') }))) return; await DB.remove(table, id); L.audit('delete', table, id); UI.toast('تم الحذف'); };
  SP.crud = async (table, fields, row, o = {}) => {
    const v = await UI.formModal({ title: o.title || (row ? 'تعديل' : 'إضافة'), icon: o.icon || (row ? 'pen' : 'plus'), size: o.size, fields, values: row || o.defaults || {}, top: o.top, bottom: o.bottom, onOpen: o.onOpen,
      save: async (v, el) => { if (o.before) { const r = await o.before(v, el); if (r === false) return false; } const res = row ? await DB.update(table, row.id, v) : await DB.insert(table, v); L.audit(row ? 'update' : 'create', table, res.id); if (o.after) await o.after(res, v); UI.toast('تم الحفظ'); } });
    return v;
  };
  SP.lineEditor = null; // يُعرّف في sales.js

  document.addEventListener('DOMContentLoaded', boot);
})();
