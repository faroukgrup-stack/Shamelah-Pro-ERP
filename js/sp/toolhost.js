/* ============================================================
   الشاملة برو 8.1 — تشغيل الأدوات داخل البرنامج نفسه (بدون أي إطار iframe)
   ------------------------------------------------------------
   - الأداة تُقرأ من tools/toolN.html وتُدرج كجزء من الصفحة (#page) داخل حاوية .fg-tool-host
   - أنماطها مقيّدة بالحاوية (css/tools-native/ — يولّدها dev/erp-tools/scope-tool-css.js)
     وتتبع الوضع النهاري والليلي للبرنامج تلقائياً.
   - منطقها js/tools/toolN.js يعمل في نطاق خاص (لا تتعارض متغيرات أداة مع أخرى)،
     وكل مستمعاتها ومؤقتاتها تُزال عند مغادرة الصفحة.
   - كائن FG واحد للبرنامج كله (الترجمة، الحساب على الخادم calc، الذكاء الاصطناعي).
   - شريط الربط: جلب البيانات من البرنامج + حفظ في ملف الشركة + اسم الشركة تلقائياً.
   - حاسبة واحدة ومساعد ذكي واحد للبرنامج كله: js/fg-dock.js (لا ازدواجية).
   ============================================================ */
(function () {
  'use strict';
  const CFG = window.FG_CONFIG || {};
  const LOCALES = { ar: 'ar-EG', en: 'en-US', tr: 'tr-TR' };
  const RTL = (CFG.RTL_LANGS || ['ar']).slice();
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  const lang = () => (window.SPI18n && SPI18n.lang) || localStorage.getItem('appLanguage') || 'ar';
  const isRTL = () => RTL.indexOf(lang()) !== -1;
  const client = () => (window.DB && DB.client && DB.client()) || null;

  /* ---------------- كائن FG الموحد ---------------- */
  let dict = {};
  const FG = window.FG = {
    native: true,
    get lang() { return lang(); },
    tool: null,
    get sb() { return client(); },
    locale: () => LOCALES[lang()] || lang(),
    dir: () => (isRTL() ? 'rtl' : 'ltr'),
    isRTL,
    start: () => (isRTL() ? 'right' : 'left'),
    end: () => (isRTL() ? 'left' : 'right'),
    T: (k) => (has(dict, k) ? dict[k] : k),
    dict: () => dict,
    common: {},
    localize(v) {
      if (typeof v === 'string' && v.charCodeAt(0) === 0x2116 && v.length < 8) {
        if (v === '\u2116NaN') return NaN; if (v === '\u2116Inf') return Infinity; if (v === '\u2116-Inf') return -Infinity;
      }
      if (typeof v === 'string') return v.indexOf('@{') === -1 ? v : v.replace(/@\{([A-Za-z0-9_.]+)\}/g, (_, k) => FG.T(k));
      if (Array.isArray(v)) return v.map(FG.localize);
      if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = FG.localize(v[k]); return o; }
      return v;
    },
    whenReady: (fn) => fn(),
    num(idOrEl, def) {
      const el = typeof idOrEl === 'string' ? byId(idOrEl) : idOrEl;
      if (def === undefined) def = 0;
      if (!el) return def;
      const s = String(el.value == null ? '' : el.value).trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
      if (s === '') return def;
      const n = parseFloat(s);
      return isFinite(n) ? n : def;
    },
    fx(v, d) { v = Number(v); if (isNaN(v)) return '—'; if (!isFinite(v)) return v > 0 ? '∞' : '-∞'; return v.toFixed(d || 0); },
    int(idOrEl, def) { const n = FG.num(idOrEl, def); return isFinite(n) ? Math.trunc(n) : n; },
    async calc(tool, op, input) {
      const r = await client().functions.invoke('calc', { body: { tool, op: op || 'main', input, lang: lang() } });
      if (r.error) {
        const status = r.error.context && r.error.context.status;
        const e = new Error(status === 401 || status === 403 ? 'auth' : 'network'); e.status = status; throw e;
      }
      if (!r.data || r.data.ok !== true) throw new Error((r.data && r.data.error) || 'calc');
      return FG.localize(r.data.data);
    },
    async ai(payload) {
      const r = await client().functions.invoke('ai-content', { body: Object.assign({ lang: lang() }, payload) });
      if (r.error || !r.data || !r.data.ok) throw new Error((r.data && r.data.error) || 'AI');
      return r.data.content;
    },
    calcError(e) {
      console.warn('[FG.calc]', e);
      const m = { ar: 'تعذّر تنفيذ الحساب على السيرفر. تحقق من الاتصال أو أعد تسجيل الدخول.',
        en: 'The server could not run the calculation. Check your connection or sign in again.',
        tr: 'Hesaplama sunucuda yapılamadı. Bağlantınızı kontrol edin veya tekrar giriş yapın.' };
      if (window.UI && UI.toast) UI.toast(m[lang()] || m.en, 'bad'); else alert(m[lang()] || m.en);
      if (e && e.message === 'auth' && window.SP && SP.logout) SP.logout();
    },
    kick() { if (window.SP && SP.logout) SP.logout(); }
  };
  window.T = FG.T;
  // مكتبة الحركات القديمة لم تعد مطلوبة: الأدوات جزء من الصفحة
  if (!window.AOS) window.AOS = { init() {}, refresh() {}, refreshHard() {} };

  function cached(key, ttlMin, fetcher) {
    let c = null; try { c = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    const run = async () => { const v = await fetcher(); if (v) { try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), strings: v })); } catch (e) {} } return v; };
    if (c && c.strings) { if (Date.now() - c.ts > ttlMin * 60000) run().catch(() => {}); return Promise.resolve(c.strings); }
    return run().catch(() => null);
  }
  const TTL = CFG.I18N_CACHE_MINUTES || 60;
  function loadDict(tool) {
    return cached('fg_i18n_v72_' + tool + '_' + lang(), TTL, async () => { const r = await client().rpc('get_tool_i18n', { p_tool: tool, p_lang: lang() }); return !r.error && r.data ? r.data : null; });
  }
  let commonP = null, commonLang = '';
  function loadCommon() {
    if (commonP && commonLang === lang()) return commonP;
    commonLang = lang();
    commonP = cached('fg_ui_common_' + lang(), TTL, async () => { const r = await client().rpc('get_ui_i18n', { p_namespace: 'common', p_lang: lang() }); return !r.error && r.data ? r.data : null; })
      .then((v) => { FG.common = v || {}; return FG.common; });
    return commonP;
  }

  /* ---------------- المكتبات (تحميل عند الحاجة مرة واحدة) ---------------- */
  const LIBS = {};
  const SKIP_LIB = /supabase|fg-config|fg-boot|chart\.js|chart\.umd|exceljs|aos/i;
  function loadLib(src) {
    if (LIBS[src]) return LIBS[src];
    LIBS[src] = new Promise((res) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = res; document.head.appendChild(s); });
    return LIBS[src];
  }
  function ensureExcel() { return window.ExcelJS ? Promise.resolve() : loadLib('vendor/exceljs.min.js'); }

  /* ---------------- الأنماط ---------------- */
  function cssSuffix() { const l = lang(); return l === 'ar' ? '' : (l === 'en' || l === 'tr') ? l : (isRTL() ? '' : 'en'); }
  function setCss(tool) {
    const sfx = cssSuffix(), dash = sfx ? '-' + sfx : '';
    const want = ['css/tools-native/tools-theme.css', 'css/tools-native/tools-common' + dash + '.css', 'css/tools-native/tools/' + tool + sfx + '.css', 'css/tools-native/tools-overrides' + dash + '.css', 'css/tool-host.css'];
    const cur = Array.from(document.querySelectorAll('link[data-tool-css]'));
    cur.forEach((l) => { if (want.indexOf(l.getAttribute('href')) === -1) l.remove(); });
    const ps = want.map((h) => {
      let l = document.querySelector('link[data-tool-css][href="' + h + '"]');
      if (l) return Promise.resolve();
      l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.setAttribute('data-tool-css', '1');
      const p = new Promise((r) => { l.onload = r; l.onerror = r; setTimeout(r, 4000); });
      document.head.appendChild(l); return p;
    });
    return Promise.all(ps);
  }

  /* ---------------- الحالة الحالية ---------------- */
  let cur = null;   // { tool, host, listeners, timers, exported, title, study }
  function byId(id) { return cur && cur.host ? cur.host.querySelector('#' + (window.CSS && CSS.escape ? CSS.escape(id) : id)) : document.getElementById(id); }

  function unmount() {
    if (!cur) return;
    const c = cur; cur = null; FG.tool = null; dict = {};
    c.listeners.forEach(([t, type, fn, opt]) => { try { t.removeEventListener(type, fn, opt); } catch (e) {} });
    c.timers.forEach((id) => { clearInterval(id); clearTimeout(id); });
    c.exported.forEach((n) => { try { delete window[n]; } catch (e) { window[n] = undefined; } });
    try { (window.Chart && Chart.instances ? Object.values(Chart.instances) : []).forEach((ch) => { if (ch.canvas && !document.contains(ch.canvas)) ch.destroy(); }); } catch (e) {}
    if (c.title != null) document.title = c.title;
    document.querySelectorAll('link[data-tool-css]').forEach((l) => l.remove());
    window.dispatchEvent(new CustomEvent('fg-tool', { detail: { tool: null } }));
  }
  // تنظيف تلقائي عند مغادرة الأداة إلى أي صفحة أخرى
  function watch() {
    if (cur && !document.contains(cur.host)) unmount();
  }
  window.addEventListener('hashchange', () => setTimeout(watch, 60));
  new MutationObserver(() => { if (cur && !document.contains(cur.host)) unmount(); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------------- نطاق تشغيل الأداة ---------------- */
  function sandbox(c) {
    const D = document, W = window;
    const track = (t, type, fn, opt) => { c.listeners.push([t, type, fn, opt]); t.addEventListener(type, fn, opt); };
    const later = (fn) => setTimeout(() => { try { fn.call(D, new Event('DOMContentLoaded')); } catch (e) { console.error('[tool]', e); } }, 0);
    let doc;
    const docFns = {
      addEventListener(type, fn, opt) { if (type === 'DOMContentLoaded' || type === 'readystatechange') return later(fn); track(D, type, fn, opt); },
      removeEventListener(type, fn, opt) { D.removeEventListener(type, fn, opt); },
      getElementById: (id) => c.host.querySelector('#' + CSS.escape(id)),
      querySelector: (s) => { if (/^\s*(html|body)\s*$/i.test(s)) return /html/i.test(s) ? D.documentElement : c.host; return c.host.querySelector(s); },
      querySelectorAll: (s) => c.host.querySelectorAll(s),
      getElementsByClassName: (n) => c.host.getElementsByClassName(n),
      getElementsByTagName: (n) => (/^(head|html)$/i.test(n) ? D.getElementsByTagName(n) : /^body$/i.test(n) ? [c.host] : c.host.getElementsByTagName(n)),
      getElementsByName: (n) => c.host.querySelectorAll('[name="' + CSS.escape(n) + '"]')
    };
    doc = new Proxy(D, {
      get(t, k) {
        if (has(docFns, k)) return docFns[k];
        if (k === 'body') return c.host;
        if (k === 'readyState') return 'complete';
        const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) { t[k] = v; return true; }
    });
    const BIND = ['setTimeout', 'clearTimeout', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'alert', 'confirm', 'prompt', 'print', 'open', 'scrollTo', 'scroll', 'scrollBy', 'getComputedStyle', 'matchMedia', 'fetch', 'atob', 'btoa', 'getSelection', 'postMessage', 'dispatchEvent', 'removeEventListener'];
    const winFns = {
      addEventListener(type, fn, opt) { if (type === 'load' || type === 'DOMContentLoaded') return later(fn); track(W, type, fn, opt); },
      setInterval(fn, ms) { const id = W.setInterval(fn, ms); c.timers.push(id); return id; }
    };
    const win = new Proxy(W, {
      get(t, k) {
        if (has(winFns, k)) return winFns[k];
        if (k === 'document') return doc;
        if (k === 'window' || k === 'self' || k === 'globalThis') return win;
        const v = t[k]; return BIND.indexOf(k) !== -1 && typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) { t[k] = v; if (typeof k === 'string' && c.exported.indexOf(k) === -1 && !(k in EXISTING)) c.exported.push(k); return true; }
    });
    return { doc, win, setInterval: winFns.setInterval, addEventListener: winFns.addEventListener };
  }
  const EXISTING = Object.create(null);
  Object.getOwnPropertyNames(window).forEach((k) => { EXISTING[k] = 1; });

  async function runScript(c, code, handlers) {
    const sb = sandbox(c);
    const exp = handlers.map((n) => 'try{if(typeof ' + n + '==="function")window.' + n + '=' + n + '}catch(e){}').join('\n');
    let fn;
    try {
      // eslint-disable-next-line no-new-func
      fn = new Function('document', 'window', 'self', 'globalThis', 'setInterval', 'addEventListener', code + '\n;' + exp + '\n//# sourceURL=js/tools/' + c.tool + '.js');
    } catch (e) { console.error('[tool parse]', c.tool, e); return; }
    try { fn.call(sb.win, sb.doc, sb.win, sb.win, sb.win, sb.setInterval, sb.addEventListener); } catch (e) { console.error('[tool run]', c.tool, e); }
    handlers.forEach((n) => { if (c.exported.indexOf(n) === -1 && typeof window[n] === 'function') c.exported.push(n); });
  }

  function applyDom(host) {
    host.querySelectorAll('[data-i18n]').forEach((el) => { const k = el.getAttribute('data-i18n'); if (has(dict, k)) el.textContent = dict[k]; });
    host.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.getAttribute('data-i18n-attr').split(';').forEach((pair) => {
        const p = pair.split(':'); if (p.length !== 2) return;
        if (has(dict, p[1])) { el.setAttribute(p[0], dict[p[1]]); if (p[0] === 'value' && 'value' in el) el.value = dict[p[1]]; }
      });
    });
  }

  const TOOL_CACHE = {};
  // عند فتح البرنامج من الجهاز مباشرة (file://) يمنع المتصفح fetch للملفات المحلية،
  // فتُقرأ الأداة من الحزمة js/tools-pack/<name>.js (سكربت عادي يعمل في كل الحالات).
  const PACK_LOAD = {};
  function fromPack(url) {
    const P = () => window.FG_PACK || {};
    if (has(P(), url)) return Promise.resolve(P()[url]);
    const m = /(tool\d+|guide-[a-z]{2})\.(html|js|json)$/.exec(url);
    if (!m) return Promise.reject(new Error('pack'));
    const src = 'js/tools-pack/' + m[1] + '.js';
    if (!PACK_LOAD[src]) PACK_LOAD[src] = new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = src + '?v=' + (window.SP_CONFIG && SP_CONFIG.APP_VERSION || '');
      sc.onload = res; sc.onerror = () => { delete PACK_LOAD[src]; sc.remove(); rej(new Error('pack ' + src)); };
      document.head.appendChild(sc);
    });
    return PACK_LOAD[src].then(() => (has(P(), url) ? P()[url] : Promise.reject(new Error('pack ' + url))));
  }
  function getText(url) {
    if (!TOOL_CACHE[url]) {
      const viaFetch = () => fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.status))));
      TOOL_CACHE[url] = (location.protocol === 'file:' ? fromPack(url) : viaFetch().catch(() => fromPack(url))).catch((e) => { delete TOOL_CACHE[url]; throw e; });
    }
    return TOOL_CACHE[url];
  }
  FG.getText = getText;

  /**
   * يركّب الأداة داخل العنصر host (جزء من صفحة البرنامج).
   * opts: { study, hr, onSaved(id) }
   */
  async function mount(host, tool, opts) {
    opts = opts || {};
    unmount();
    const c = cur = { tool, host, listeners: [], timers: [], exported: [], title: document.title, study: opts.study || '', opts };
    FG.tool = tool;
    host.classList.add('fg-tool-host', 'loading');
    host.setAttribute('data-tool', tool);
    host.setAttribute('data-nt', '');
    host.dir = FG.dir();
    try {
      const [html, code, d] = await Promise.all([getText('tools/' + tool + '.html'), getText('js/tools/' + tool + '.js'), loadDict(tool), loadCommon(), setCss(tool)]);
      if (cur !== c) return;
      dict = d || {};
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      // المكتبات التي تحتاجها الأداة
      const libs = Array.from(parsed.querySelectorAll('head script[src]')).map((s) => s.getAttribute('src')).filter((s) => /^https?:/.test(s) && !SKIP_LIB.test(s));
      await Promise.all(libs.map(loadLib).concat([ensureExcel()]));
      if (cur !== c) return;
      const body = parsed.body;
      body.querySelectorAll('script, .glow-bg, .footer-simple, .home-floating-btn, .lang-switch, a[href$="index.html"], a[href$="dashboard.html"]').forEach((n) => n.remove());
      // نافذة الحاسبة القديمة تبقى مخفية فقط لأن منطق الأداة يقرأ عناصرها — الحاسبة الفعلية واحدة في البرنامج
      const legacy = document.createElement('div'); legacy.className = 'fg-legacy'; legacy.hidden = true; legacy.setAttribute('aria-hidden', 'true');
      body.querySelectorAll('#calculatorModal, .calc-floating-btn').forEach((n) => legacy.appendChild(n));
      const handlers = [];
      const scan = (s) => { (s.match(/\son[a-z]+=\\?["']\s*([A-Za-z_$][\w$]*)\s*\(/g) || []).forEach((m) => { const n = m.replace(/.*=\\?["']\s*/, '').replace(/\s*\($/, ''); if (handlers.indexOf(n) === -1 && !/^(this|event|return|if)$/.test(n)) handlers.push(n); }); };
      scan(html); scan(code);
      host.innerHTML = '';
      const bar = document.createElement('div'); bar.className = 'fg-erp-bar no-print'; host.appendChild(bar);
      const frag = document.createDocumentFragment();
      Array.from(body.childNodes).forEach((n) => frag.appendChild(document.importNode(n, true)));
      host.appendChild(frag);
      host.appendChild(legacy);
      applyDom(host);
      const tt = parsed.querySelector('title'); if (tt && tt.textContent) document.title = (dict.title || tt.textContent).split('|')[0].trim() + ' | ' + (window.t ? t('الشاملة برو') : 'الشاملة برو');
      await runScript(c, code, handlers);
      await new Promise((r) => setTimeout(r, 0));   // تنفيذ مستمعي load/DOMContentLoaded للأداة (أمثلة تلقائية) قبل استعادة الدراسة
      if (cur !== c) return;
      host.classList.remove('loading');
      // الحاسبة القديمة داخل الأداة → الحاسبة الجانبية الموحدة
      host.querySelectorAll('.calc-floating-btn, #calculatorBtn').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); if (FG.dock) FG.dock.open('calc'); }, true));
      ERP.start(c, bar);
      if (opts.onReady) { const hh = host.querySelector('.hero-mini h2'); try { opts.onReady(hh ? hh.textContent.trim() : ''); } catch (e) {} }
      window.dispatchEvent(new CustomEvent('fg-tool', { detail: { tool, host } }));
    } catch (e) {
      console.error('[tool mount]', tool, e);
      if (cur === c) { host.classList.remove('loading'); host.innerHTML = '<div class="alert warn" style="margin:16px"><i class="fas fa-triangle-exclamation"></i> ' + (window.t ? t('تعذّر تحميل الأداة. تحقق من الاتصال ثم أعد المحاولة.') : 'تعذّر تحميل الأداة.') + '</div>'; }
    }
  }

  /* ============================================================
     الربط مع بيانات البرنامج (كان fg-erp.js داخل الإطار)
     ============================================================ */
  const AR = {
    erpBar: 'مرتبطة ببيانات شركتك في الشاملة برو',
    erpFill: 'جلب البيانات من البرنامج',
    erpSave: 'حفظ في ملف الشركة',
    erpSaved: 'تم حفظ الدراسة في ملف الشركة',
    erpFilled: 'تم جلب البيانات من البرنامج (آخر 12 شهراً). راجعها ثم اضغط زر الحساب.',
    erpCtxFilled: 'تم جلب بيانات الشركة (الاسم والعملة والتاريخ). لا توجد أرقام مالية مطابقة لهذه الأداة بعد في البرنامج.',
    erpNoData: 'لا توجد بيانات كافية في البرنامج لهذه الأداة بعد. أدخل القيم يدوياً.',
    erpTitle: 'عنوان الدراسة',
    erpLoaded: 'تم فتح الدراسة المحفوظة',
    erpNoPerm: 'حفظ الدراسات وجلب البيانات المالية متاحان للمدير والمحاسب فقط',
    erpErr: 'تعذّر الحفظ. تحقق من الاتصال ثم أعد المحاولة.',
    erpPickEmp: 'اختر الموظف',
    erpEmpFilled: 'تم جلب بيانات الموظف من سجل الموظفين',
    erpNoEmps: 'لا يوجد موظفون مسجلون بعد في شؤون الموظفين',
    erpPickFirst: 'اختر الموظف أولاً ثم اضغط جلب البيانات'
  };
  const C = (k) => (has(FG.common, k) ? FG.common[k] : (window.t ? t(AR[k]) : AR[k]));
  const ERP = (function () {
    let c = null, empId = '';
    const P = () => window.SPBridge;
    const q = (id) => (c ? c.host.querySelector('#' + CSS.escape(id)) : null);
    const toast = (m, k) => (window.UI && UI.toast ? UI.toast(m, k === 'warn' ? 'warn' : k === 'bad' ? 'bad' : 'ok') : alert(m));
    function fire(el) { ['input', 'change'].forEach((n) => { try { el.dispatchEvent(new Event(n, { bubbles: true })); } catch (e) {} }); }
    function setVal(id, v) {
      const el = q(id);
      if (!el || v === undefined || v === null || v === '' || (typeof v === 'number' && !isFinite(v))) return false;
      if (el.tagName === 'SELECT' && !Array.prototype.some.call(el.options, (o) => o.value === String(v))) return false;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!v; else el.value = String(v);
      fire(el); return true;
    }
    function fillRows(rows) {
      if (!rows || !rows.length) return 0;
      const add = q('addProductBtn'), cont = q('productsContainer');
      if (!add || !cont) return 0;
      let guard = 0;
      while (cont.querySelectorAll('.product-row').length < rows.length && guard++ < 30) add.click();
      const rs = cont.querySelectorAll('.product-row'); let n = 0;
      rows.forEach((r, i) => { const row = rs[i]; if (!row) return; const ins = row.querySelectorAll('input'); r.forEach((v, j) => { if (ins[j]) { ins[j].value = String(v); fire(ins[j]); } }); n++; });
      return n;
    }
    // اسم الجهة المستفيدة = اسم شركة المشترك دائماً (قابل للتعديل ويُحفظ مع الدراسة)
    function fillContext() {
      const x = P().ctx();
      if (x.company) ['companyName', 'restaurantName', 'entityName', 'clientName', 'projectCompany'].forEach((k) => setVal(k, x.company));
      if (x.currency) setVal('currencySelect', x.currency);
      if (x.user) ['inspectorName', 'signatureName', 'preparedBy', 'evaluatorName'].forEach((k) => { const el = q(k); if (el && !el.value) setVal(k, x.user); });
      const today = new Date().toISOString().slice(0, 10);
      ['checkDate', 'evalDate', 'reportDate'].forEach((k) => { const el = q(k); if (el && !el.value) setVal(k, today); });
    }
    const isEmp = () => (P().empTools || []).indexOf(c.tool) >= 0;
    function fillEmployee(id) {
      const e = P().employee(id); if (!e) return 0;
      const today = new Date().toISOString().slice(0, 10);
      const map = c.tool === 'tool20' ? { empName: e.name, empId: e.code, grade: e.job_title, hireDate: e.hire_date, workPlace: e.branch || P().ctx().company }
        : c.tool === 'tool29' ? { empName: e.name, jobTitle: e.job_title, department: e.department, evalDate: today }
        : { empName: e.name, employeeName: e.name, empId: e.code, jobTitle: e.job_title, department: e.department };
      let n = 0; Object.keys(map).forEach((k) => { if (setVal(k, map[k])) n++; });
      empId = id; return n + 1;
    }
    function scoreNow() { const m = q('modalScore'); if (!m) return null; const v = parseFloat(String(m.textContent || '').replace(/[^\d.\-]/g, '')); return isFinite(v) ? v : null; }
    function doFill() {
      if (isEmp()) {
        const sel = c.host.querySelector('.fg-erp-emp'); const id = sel ? sel.value : '';
        if (!id) { toast(P().employees().length ? C('erpPickFirst') : C('erpNoEmps'), 'warn'); if (sel) sel.focus(); return; }
        fillContext(); fillEmployee(id); toast(C('erpEmpFilled')); return;
      }
      let d; try { d = P().feed(c.tool); } catch (e) { console.warn(e); d = { fields: {} }; }
      fillContext();
      const f = d.fields || {}, keys = Object.keys(f);
      const real = keys.some((k) => typeof f[k] !== 'number' || f[k] !== 0);
      let n = 0;
      if (real) keys.forEach((k) => { if (setVal(k, f[k])) n++; });
      n += fillRows(d.rows);
      toast(n ? C('erpFilled') : C('erpCtxFilled'), n ? 'ok' : 'warn');
    }
    // القوائم الديناميكية داخل الأدوات (صفوف تُضاف بزر) — تُحفظ وتُستعاد مع الدراسة
    const LISTS = {
      tool3: [{ cont: 'equipmentContainer', row: '.equipment-row', add: 'addEquipmentBtn' }],
      tool4: [{ cont: 'competitorsContainer', row: '.competitor-row', add: 'addCompetitor' }, { cont: 'channelsContainer', row: '.channel-row', add: 'addChannel' }],
      tool17: [{ cont: 'productsContainer', row: '.product-row', add: 'addProductBtn' }],
      tool26: [{ cont: 'cashflowContainer', row: '.cashflow-row' }]
    };
    const rowInputs = (row) => row.querySelectorAll('input, select, textarea');
    function collectLists() {
      const out = {};
      (LISTS[c.tool] || []).forEach((L) => {
        const cont = q(L.cont); if (!cont) return;
        out[L.cont] = Array.prototype.map.call(cont.querySelectorAll(L.row), (row) => Array.prototype.map.call(rowInputs(row), (i) => (i.type === 'checkbox' ? !!i.checked : i.value)));
      });
      if (c.tool === 'tool22') {   // الأطباق محفوظة في جدول وليست خانات
        out.dishes = Array.prototype.map.call(c.host.querySelectorAll('#dishesTableBody tr'), (tr) => { const td = tr.querySelectorAll('td'); return [td[1], td[2], td[3], td[5]].map((x) => (x ? x.textContent.trim() : '')); });
      }
      return out;
    }
    function restoreLists(lists) {
      if (!lists) return;
      (LISTS[c.tool] || []).forEach((L) => {
        const data = lists[L.cont]; const cont = q(L.cont); if (!cont || !data) return;
        const add = L.add ? q(L.add) : null; let guard = 0;
        while (add && cont.querySelectorAll(L.row).length < data.length && guard++ < 60) add.click();
        let rows = cont.querySelectorAll(L.row);
        if (rows.length > data.length) Array.prototype.slice.call(rows, data.length).forEach((r) => { const rb = r.querySelector('[class*=remove]'); if (rb) rb.click(); else r.remove(); });
        rows = cont.querySelectorAll(L.row);
        data.forEach((vals, i) => { const row = rows[i]; if (!row) return; const ins = rowInputs(row); vals.forEach((v, j) => { const el = ins[j]; if (!el) return; if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); fire(el); }); });
      });
      if (c.tool === 'tool22' && lists.dishes && lists.dishes.length) {
        const ids = ['dishName', 'dishPrice', 'dishCost', 'dishUnits']; const add = q('addDishBtn');
        if (add && !c.host.querySelector('#dishesTableBody tr')) lists.dishes.forEach((d) => { ids.forEach((k, j) => { const el = q(k); if (el) el.value = d[j] == null ? '' : String(d[j]).replace(/[^\d.\-]/g, (ch) => (j ? '' : ch)); }); add.click(); });
      }
    }
    function collect() {
      const out = { _v: 1, fields: {}, rows: [] };
      c.host.querySelectorAll('input[id], select[id], textarea[id]').forEach((el) => {
        if (el.closest('.fg-erp-bar, .fg-legacy') || /^(button|submit|file|password|hidden)$/.test(el.type || '')) return;
        out.fields[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? !!el.checked : el.value;
      });
      out.lists = collectLists();
      return out;
    }
    function restore(inputs) {
      if (!inputs || !inputs.fields) return;
      if (inputs.rows && inputs.rows.length && !inputs.lists) fillRows(inputs.rows);   // دراسات الإصدارات السابقة
      Object.keys(inputs.fields).forEach((k) => { try { const el = q(k); if (!el) return; if (el.type === 'checkbox' || el.type === 'radio') { el.checked = !!inputs.fields[k]; fire(el); } else setVal(k, inputs.fields[k]); } catch (e) { console.warn(e); } });
      try { restoreLists(inputs.lists); } catch (e) { console.warn(e); }
    }
    async function doSave() {
      const cs = c.study ? P().getStudy(c.study) : null;
      const tname = String(document.title || c.tool).split('|')[0].trim();
      const en = isEmp() && empId ? (P().employee(empId) || {}).name : '';
      const def = (cs && cs.title) || (isEmp() ? tname + (en ? ' — ' + en : '') : (((q('companyName') || q('restaurantName') || {}).value || '') + ' — ' + tname));
      const title = window.prompt(C('erpTitle'), def);
      if (title === null) return;
      try {
        const extra = isEmp() ? { employee_id: empId || null, score: scoreNow() } : null;
        const id = await P().saveStudy(c.tool, title.trim() || def, collect(), c.study || null, extra);
        toast(C('erpSaved'));
        if (id && id !== c.study) { c.study = id; if (c.opts.onSaved) c.opts.onSaved(id); }
      } catch (e) { console.warn(e); toast((e && e.message) || C('erpErr'), 'bad'); }
    }
    function start(cc, bar) {
      c = cc; empId = '';
      const x = P().ctx();
      const emp = isEmp();
      bar.innerHTML = '<span class="fg-erp-tag"><i class="fas fa-link"></i> <span></span></span><span class="fg-erp-sp"></span>' +
        (x.canData && emp ? '<select class="fg-erp-emp" aria-label="emp"></select>' : '') +
        '<button type="button" class="btn pri sm" data-a="fill"><i class="fas fa-database"></i> <span></span></button>' +
        (x.canData ? '<button type="button" class="btn sm" data-a="save"><i class="fas fa-floppy-disk"></i> <span></span></button>' : '');
      bar.querySelector('.fg-erp-tag span').textContent = x.canData ? C('erpBar') : C('erpNoPerm');
      bar.querySelector('[data-a="fill"] span').textContent = C('erpFill');
      const s = bar.querySelector('[data-a="save"] span'); if (s) s.textContent = C('erpSave');
      const es = bar.querySelector('.fg-erp-emp');
      if (es) {
        const o0 = document.createElement('option'); o0.value = ''; o0.textContent = C('erpPickEmp'); es.appendChild(o0);
        P().employees().forEach((e) => { const o = document.createElement('option'); o.value = e.id; o.textContent = e.name + (e.code ? ' (' + e.code + ')' : ''); es.appendChild(o); });
        es.addEventListener('change', () => { if (es.value) { fillContext(); fillEmployee(es.value); toast(C('erpEmpFilled')); } else empId = ''; });
      }
      bar.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'fill') doFill(); else doSave(); });
      if (c.study) {
        const st = P().getStudy(c.study);
        if (st && st.tool_id === c.tool) { restore(st.inputs); if (st.employee_id) { empId = st.employee_id; if (es) es.value = st.employee_id; } toast(C('erpLoaded')); return; }
        c.study = '';
      }
      fillContext();
    }
    return { start, fill: () => c && doFill(), save: () => c && doSave() };
  })();

  window.SPTool = { mount, unmount, current: () => (cur ? cur.tool : null), host: () => (cur ? cur.host : null), fill: ERP.fill, save: ERP.save };
})();
