/* Shamelah Pro — الوضع الصباحي (light) والمسائي (dark) والتلقائي
   - system: يتبع إعداد الجهاز   - auto: صباحي من 6 صباحاً حتى 6 مساءً
   يُحمّل في <head> قبل التنسيق لمنع الوميض */
(function () {
  const KEY = 'sp_theme';
  const modes = ['light', 'dark', 'system', 'auto'];
  function resolve(m) {
    if (m === 'light' || m === 'dark') return m;
    if (m === 'auto') { const h = new Date().getHours(); return h >= 6 && h < 18 ? 'light' : 'dark'; }
    return window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  function get() { const m = localStorage.getItem(KEY); return modes.includes(m) ? m : 'system'; }
  function apply(m) {
    m = m || get();
    const t = resolve(m);
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.setAttribute('data-theme-mode', m);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#ece8e1' : '#0a0e16');
    document.dispatchEvent(new CustomEvent('sp-theme', { detail: { mode: m, theme: t } }));
    return t;
  }
  function set(m) { localStorage.setItem(KEY, m); return apply(m); }
  function toggle() { return set(resolve(get()) === 'light' ? 'dark' : 'light'); }
  apply();
  if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (get() === 'system') apply(); });
  setInterval(() => { if (get() === 'auto') apply(); }, 60000);
  window.SPTheme = { get, set, apply, toggle, resolve, current: () => resolve(get()) };
})();
