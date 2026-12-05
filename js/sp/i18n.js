/* Shamelah Pro — الترجمة الفورية (العربية هي المصدر، والإنجليزية والتركية من القواميس)
   - كل نصوص الواجهة تُكتب بالعربية، ويُترجم النص المطابق تلقائياً عند اختيار لغة أخرى
   - t('نص') للاستخدام داخل JS قبل وصول النص للصفحة
   - أسماء المنتجات والعملاء لا تُترجم آلياً: ضع data-nt على العنصر */
(function () {
  // الشاملة برو: مفتاح اللغة موحّد مع البوابة وصفحات الأدوات (appLanguage)، ويُقرأ sp_lang القديم مرة واحدة
  const KEY = 'appLanguage', OLD = 'sp_lang', LANGS = ['ar', 'en', 'tr'];
  window.SP_I18N = window.SP_I18N || { en: {}, tr: {} };
  const qs = new URLSearchParams(location.search).get('lang');
  if (qs && LANGS.includes(qs)) localStorage.setItem(KEY, qs);
  if (!localStorage.getItem(KEY) && LANGS.includes(localStorage.getItem(OLD))) localStorage.setItem(KEY, localStorage.getItem(OLD));
  let lang = localStorage.getItem(KEY) || (window.SP_CONFIG && SP_CONFIG.DEFAULT_LANG) || 'ar';
  if (!LANGS.includes(lang)) lang = 'ar';
  const dict = () => (lang === 'ar' ? null : SP_I18N[lang] || null);
  function t(s) { const d = dict(); if (!d || s == null) return s; const k = String(s).trim(); return d[k] != null ? String(s).replace(k, d[k]) : s; }
  function setDir() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function trNode(n) {
    const d = dict(); if (!d) return;
    if (n.nodeType === 3) {
      const p = n.parentElement; if (!p || p.closest('[data-nt],script,style,textarea')) return;
      const k = n.nodeValue.trim(); if (k && d[k] != null) n.nodeValue = n.nodeValue.replace(k, d[k]);
      return;
    }
    if (n.nodeType !== 1 || n.closest('[data-nt]')) return;
    if (/^(SCRIPT|STYLE)$/.test(n.tagName)) return;
    ATTRS.forEach((a) => { const v = n.getAttribute && n.getAttribute(a); if (v && d[v.trim()] != null) n.setAttribute(a, d[v.trim()]); });
    if (n.tagName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && d[n.value]) n.value = d[n.value];
    if (n.tagName === 'OPTION' && d[n.textContent.trim()] != null) { n.textContent = d[n.textContent.trim()]; return; }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let c; while ((c = w.nextNode())) { if (c.nodeType === 3) trNode(c); else ATTRS.forEach((a) => { const v = c.getAttribute(a); if (v && d[v.trim()] != null) c.setAttribute(a, d[v.trim()]); }); }
  }
  function start() {
    setDir();
    if (lang === 'ar') return;
    trNode(document.body);
    document.title = t(document.title);
    new MutationObserver((ms) => ms.forEach((m) => {
      m.addedNodes.forEach(trNode);
      if (m.type === 'characterData') trNode(m.target);
    })).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function setLang(l) { if (!LANGS.includes(l)) return; localStorage.setItem(KEY, l); localStorage.setItem(OLD, l); location.reload(); }
  function picker(cls) {
    return `<div class="seg ${cls || ''}" role="group" aria-label="Language">` +
      [['ar', 'العربية'], ['en', 'English'], ['tr', 'Türkçe']].map(([k, n]) => `<button type="button" data-nt class="${k === lang ? 'on' : ''}" onclick="SPI18n.setLang('${k}')">${n}</button>`).join('') + '</div>';
  }
  setDir();
  window.t = t;
  window.SPI18n = { t, setLang, picker, get lang() { return lang; }, start };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
