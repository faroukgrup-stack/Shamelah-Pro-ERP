/* ============================================================
   الشاملة برو — قسم "الإدارة والدراسات" + الأدوات المرتبطة بكل قسم
   - كتالوج الأدوات الـ32 يُقرأ من قاعدة البيانات (tool_categories / tools) وأسماؤها
     باللغات الثلاث من ui_translations (namespace = portal) — نفس مصدر بوابة المنصة
   - كل قسم في البرنامج يعرض الأدوات المرتبطة بمجاله (عمود tools.erp_groups)
   - الأداة تُفتح داخل البرنامج (إطار) وتجلب بياناتها من البرنامج عبر SPBridge
   - الدراسات المحفوظة في ملف الشركة: جدول tool_studies
   ============================================================ */
(function () {
  'use strict';
  const t = (s) => SPI18n.t(s);
  const U = SPUtil, esc = U.esc;
  const MGR = ['branch_manager'];
  const ACC = ['accountant'];

  // خريطة احتياطية مطابقة لما في قاعدة البيانات (تُستخدم إن لم يُحمَّل الكتالوج بعد)
  const FALLBACK_GROUPS = {
    tool1: ['mgmt'], tool3: ['mgmt'], tool4: ['mgmt', 'store'], tool5: ['mgmt'], tool11: ['mgmt', 'finance'], tool30: ['mgmt'], tool27: ['mgmt'], tool26: ['mgmt', 'finance'], tool32: ['mgmt', 'sales'],
    tool8: ['finance'], tool25: ['finance'], tool31: ['finance'], tool18: ['finance'], tool19: ['finance', 'sales'], tool10: ['finance'], tool9: ['finance'], tool28: ['finance', 'mgmt'], tool12: ['finance'],
    tool2: ['stock'], tool7: ['sales', 'finance'], tool17: ['sales'], tool22: ['stock', 'sales'], tool23: ['sales', 'store'], tool13: ['hr'],
    tool6: ['mgmt', 'finance'], tool14: ['stock'], tool15: ['stock', 'hr'],
    tool20: ['hr'], tool21: ['hr'], tool29: ['hr'], tool24: ['store'], tool16: ['mgmt']
  };
  const CAT_FALLBACK = { 'cat_جدوى': 'دراسات الجدوى والاستثمار', 'cat_مالي': 'التحليل المالي', 'cat_تكاليف': 'التكاليف والتسعير', 'cat_مخاطر': 'المخاطر والجودة', 'cat_اداري': 'الإدارة والموارد البشرية' };

  // V8: أدوات دُمجت في البرنامج نفسه فلا تظهر كأدوات مستقلة (توليد المحتوى ← المساعد الذكي العام)
  const ERP_HIDDEN = ['tool24'];
  // V8: أدوات الموارد البشرية صارت صفحات مباشرة في قسم شؤون الموظفين (برنامج واحد)
  const HR_TOOLS = [['tool20', 'hr_eval', 'تقييم الموظفين', 'user-check'], ['tool21', 'hr_mgr_eval', 'مقياس تقييم الإداري', 'user-tie'], ['tool29', 'hr_skills', 'تقييم المعارف والمهارات', 'brain'], ['tool13', 'hr_labor', 'حاسبة تكلفة العمالة المثالية', 'people-group']];
  const HR_PAGE = Object.fromEntries(HR_TOOLS.map((x) => [x[0], x[1]]));
  const CAT = { cats: [], tools: [], names: {}, loaded: false, loading: null };
  const LS = 'sp_tool_catalog_v2_';

  function readCache() {
    try { const c = JSON.parse(localStorage.getItem(LS + SPI18n.lang) || 'null'); if (c && c.tools) { c.tools = c.tools.filter((x) => !ERP_HIDDEN.includes(x.tool_id)); Object.assign(CAT, c, { loaded: true }); } } catch (e) {}
  }
  async function loadCatalog(force) {
    if (CAT.loading) return CAT.loading;
    if (CAT.loaded && !force) return CAT;
    const sb = DB.client && DB.client(); if (!sb) return CAT;
    CAT.loading = (async () => {
      try {
        const [c, tl, nm] = await Promise.all([
          sb.from('tool_categories').select('cat_key,icon,sort').order('sort'),
          sb.from('tools').select('*').eq('enabled', true).order('sort'),
          sb.rpc('get_ui_i18n', { p_namespace: 'portal', p_lang: SPI18n.lang })
        ]);
        if (!c.error && !tl.error) {
          CAT.cats = c.data || []; CAT.tools = (tl.data || []).filter((x) => !ERP_HIDDEN.includes(x.tool_id)); CAT.names = (!nm.error && nm.data) || {};
          CAT.loaded = true;
          try { localStorage.setItem(LS + SPI18n.lang, JSON.stringify({ cats: CAT.cats, tools: CAT.tools, names: CAT.names })); } catch (e) {}
        }
      } catch (e) { console.warn(e); }
      CAT.loading = null;
      if (SP.cur && /^(mgmt_|gt_|tool$)/.test(SP.cur)) SP.render();
      return CAT;
    })();
    return CAT.loading;
  }
  readCache();

  const nameOf = (tool) => (CAT.names[tool.name_key] || tool.name_key || tool.tool_id);
  const catName = (k) => CAT.names[k] || t(CAT_FALLBACK[k] || k);
  const groupsOf = (tool) => (Array.isArray(tool.erp_groups) && tool.erp_groups.length ? tool.erp_groups : FALLBACK_GROUPS[tool.tool_id] || ['mgmt']);
  const toolById = (id) => CAT.tools.find((x) => x.tool_id === id) || null;
  const fa = (ic) => String(ic || 'fa-toolbox').replace(/^fa-/, '');
  const hasFeed = (tool) => (tool.erp_feed != null ? !!tool.erp_feed : !!(window.SPBridge && SPBridge.hasFeed(tool.tool_id)));

  function toolCard(tool) {
    const feed = hasFeed(tool) && window.SPBridge && SPBridge.ctx().canData;
    return `<a class="card tool-tile" href="${HR_PAGE[tool.tool_id] && SP.can(HR_PAGE[tool.tool_id]) ? '#/' + HR_PAGE[tool.tool_id] : '#/tool?id=' + encodeURIComponent(tool.tool_id)}" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:inherit;padding:14px">
      <span class="tile-ic" style="width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:var(--gold-soft, rgba(180,133,84,.14));color:var(--gold, #b48554);flex:none"><i class="fas fa-${esc(fa(tool.icon))}"></i></span>
      <span style="flex:1;min-width:0"><b style="display:block">${esc(nameOf(tool))}</b>
      ${feed ? `<span class="faint" style="font-size:.76rem"><i class="fas fa-database"></i> ${t('تجلب بياناتها من البرنامج')}</span>` : `<span class="faint" style="font-size:.76rem">${esc(catName(tool.cat_key))}</span>`}</span>
      <i class="fas fa-chevron-left faint"></i></a>`;
  }
  const grid = (tools) => tools.length ? `<div class="g g3">${tools.map(toolCard).join('')}</div>` : `<div class="card"><div class="faint">${t('جارٍ تحميل الأدوات...')}</div></div>`;

  function studiesTable(rows, withTool) {
    if (!rows.length) return `<div class="faint" style="padding:8px 0">${t('لا توجد دراسات محفوظة بعد. افتح أي أداة ثم اضغط "حفظ في ملف الشركة".')}</div>`;
    return `<table class="tbl"><thead><tr><th>${t('الدراسة')}</th>${withTool ? `<th>${t('الأداة')}</th>` : ''}<th>${t('آخر تعديل')}</th><th>${t('بواسطة')}</th><th></th></tr></thead><tbody>${rows.map((r) => { const tl = toolById(r.tool_id); return `<tr>
      <td data-nt><b>${esc(r.title || t('دراسة بدون عنوان'))}</b></td>${withTool ? `<td>${esc(tl ? nameOf(tl) : r.tool_id)}</td>` : ''}
      <td class="num">${U.fdt(r.updated_at || r.created_at)}</td><td data-nt>${esc(L.userName(r.created_by))}</td>
      <td class="n" style="white-space:nowrap"><button class="btn sm" onclick="SP.openStudy('tool',{id:'${U.attr(r.tool_id)}',study:'${U.attr(r.id)}'})"><i class="fas fa-folder-open"></i>${t('فتح')}</button>
      ${SP.canWrite && SP.canWrite('tool_studies') ? `<button class="icon-btn" title="${t('حذف')}" onclick="SP.delStudy('${U.attr(r.id)}')"><i class="fas fa-trash"></i></button>` : ''}</td></tr>`; }).join('')}</tbody></table>`;
  }
  const studies = () => DB.all('tool_studies').slice().sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  // فتح دراسة محفوظة: يعيد تحميل الأداة دائماً حتى لو كانت الدراسة نفسها مفتوحة الآن
  SP.openStudy = (page, q) => {
    const target = '#/' + page + '?' + new URLSearchParams(q).toString();
    if (location.hash === target) { if (window.SPTool) SPTool.unmount(); const h = document.querySelector('.sp-toolhost'); if (h) { h.dataset.key = ''; h.removeAttribute('data-mounted'); } SP.render(); }
    else location.hash = target;
    window.scrollTo(0, 0);
  };
  SP.delStudy = async (id) => { if (!(await UI.confirm(t('حذف هذه الدراسة من ملف الشركة؟')))) return; try { await DB.remove('tool_studies', id); UI.toast(t('تم الحذف'), 'ok'); } catch (e) { UI.err(e); } };

  // ---------------- مجموعة جديدة في القائمة الجانبية ----------------
  const gi = SP.GROUPS.findIndex((g) => g[0] === 'main');
  if (!SP.GROUPS.some((g) => g[0] === 'mgmt')) SP.GROUPS.splice(gi + 1, 0, ['mgmt', 'الإدارة والدراسات']);

  // ---------------- مركز الإدارة والدراسات ----------------
  SP.page('mgmt_tools', { t: 'مركز الأدوات والدراسات', i: 'toolbox', g: 'mgmt', roles: [...MGR, ...ACC],
    render() {
      loadCatalog();
      const cats = CAT.cats.length ? CAT.cats : Object.keys(CAT_FALLBACK).map((k) => ({ cat_key: k, icon: 'fa-folder' }));
      const feedN = CAT.tools.filter(hasFeed).length;
      const head = SP.head('مركز الأدوات والدراسات', 'toolbox', `<button class="btn" onclick="SP.reloadTools()"><i class="fas fa-rotate"></i>${t('تحديث')}</button>`, { sub: t('أدوات الشاملة برو: دراسات الجدوى والتحليل المالي والتكاليف والمخاطر والإدارة، مرتبطة ببيانات شركتك') });
      return head + UI.kpis([
        { t: 'عدد الأدوات', i: 'toolbox', v: CAT.tools.length || 32 },
        { t: 'أدوات تجلب البيانات تلقائياً', i: 'database', v: feedN || (window.SPBridge ? SPBridge.tools.length : 0) },
        { t: 'الدراسات المحفوظة', i: 'folder-open', v: DB.all('tool_studies').length }
      ]) + cats.map((c) => { const ts = CAT.tools.filter((x) => x.cat_key === c.cat_key); if (CAT.loaded && !ts.length) return ''; return `<h3 class="mt" style="margin-bottom:10px"><i class="fas fa-${esc(fa(c.icon))}"></i> ${esc(catName(c.cat_key))}</h3>${grid(ts)}`; }).join('');
    } });
  SP.reloadTools = () => { try { localStorage.removeItem(LS + SPI18n.lang); } catch (e) {} CAT.loaded = false; loadCatalog(true); };

  SP.page('mgmt_studies', { t: 'الدراسات المحفوظة', i: 'folder-open', g: 'mgmt', roles: [...MGR, ...ACC],
    render() { loadCatalog(); return SP.head('الدراسات المحفوظة', 'folder-open', '', { sub: t('دراسات الجدوى والتحليلات المحفوظة في ملف الشركة، يمكن فتحها وتعديلها في أي وقت') }) + `<div class="card">${studiesTable(studies(), true)}</div>`; } });

  // ---------------- الأدوات المرتبطة بكل قسم ----------------
  const GT = [
    ['sales', 'أدوات تحليل المبيعات', 'chart-line', [...MGR, ...ACC, 'sales_rep']],
    ['store', 'أدوات التسويق والمحتوى', 'bullhorn', [...MGR]],
    ['stock', 'أدوات التكاليف والجودة', 'clipboard-check', [...MGR, ...ACC, 'warehouse']],
    ['finance', 'الأدوات المالية والتحليلية', 'calculator', [...MGR, ...ACC]]
  ];
  GT.forEach(([g, title, icon, roles]) => {
    SP.page('gt_' + g, { t: title, i: icon, g, roles,
      render() {
        loadCatalog();
        const ts = CAT.tools.filter((x) => groupsOf(x).includes(g) && !HR_PAGE[x.tool_id]);
        return SP.head(title, icon, SP.can('mgmt_tools') ? `<button class="btn" onclick="SP.go('mgmt_tools')"><i class="fas fa-toolbox"></i>${t('كل الأدوات')}</button>` : '', { sub: t('أدوات مرتبطة بهذا القسم، تُعبّأ مدخلاتها من بيانات البرنامج مباشرة') }) + grid(ts);
      } });
  });
  const ALLT = [...new Set(GT.flatMap((x) => x[3]).concat(MGR, ACC))];

  // ---------------- صفحة الأداة داخل البرنامج ----------------
  function toolView(el, id, studyQ, o) {
    loadCatalog();
    if (!/^tool\d{1,3}$/.test(id || '')) return `<div class="card"><div class="alert warn"><i class="fas fa-circle-info"></i>${t('الأداة غير موجودة')}</div></div>`;
    const study = /^[0-9a-f-]{8,40}$/i.test(studyQ || '') ? studyQ : '';
    const key = id + '|' + study + '|' + SPI18n.lang;
    const cur = el.querySelector('.sp-toolhost');
    if (cur && cur.dataset.key === key && window.SPTool && SPTool.host() === cur) return; // لا نعيد تحميل الأداة عند تحديث البيانات في الخلفية
    const tl = toolById(id); const nm = o.title ? t(o.title) : tl ? nameOf(tl) : id;
    const s = study ? DB.get('tool_studies', study) : null;
    const gs = tl ? groupsOf(tl) : []; const bg = gs.find((g) => SP.can('gt_' + g));
    const back = o.back || (bg ? 'gt_' + bg : 'mgmt_tools');
    const own = studies().filter((r) => r.tool_id === id).slice(0, 30);
    const emp = (r) => (r.employee_id ? L.empName(r.employee_id) : '');
    const hist = o.hr ? (own.length ? `<div class="card mt"><h3><i class="fas fa-folder-open"></i>${t('التقييمات المحفوظة')}</h3>${UI.table([
        { t: 'الموظف', f: (r) => `<b data-nt>${esc(emp(r) || r.title || '')}</b>` }, { t: 'العنوان', f: (r) => `<span data-nt>${esc(r.title || '')}</span>` },
        { t: 'النتيجة', n: 1, f: (r) => (r.score != null && r.score !== '' ? U.n(r.score) : '—') }, { t: 'آخر تعديل', f: (r) => `<span class="num">${U.fdt(r.updated_at || r.created_at)}</span>` }, { t: 'بواسطة', f: (r) => `<span data-nt>${esc(L.userName(r.created_by))}</span>` }], own,
        { title: nm, actions: (r) => `<button class="btn xs" onclick="SP.openStudy('${o.self}',{study:'${U.attr(r.id)}'})"><i class="fas fa-folder-open"></i>${t('فتح')}</button>${SP.canWrite('tool_studies') ? `<button class="btn xs bad" title="${t('حذف')}" onclick="SP.delStudy('${U.attr(r.id)}')"><i class="fas fa-trash"></i></button>` : ''}` })}</div>` : '')
      : (own.length ? `<div class="card mt"><h3><i class="fas fa-folder-open"></i>${t('دراسات محفوظة لهذه الأداة')}</h3>${studiesTable(own.slice(0, 10), false)}</div>` : '');
    return SP.head(nm, o.icon || fa(tl && tl.icon), `${o.hr ? (study ? `<button class="btn" onclick="SP.go('${o.self}')"><i class="fas fa-plus"></i>${t('تقييم جديد')}</button>` : '') : `<button class="btn" onclick="SP.go('${SP.can(back) ? back : 'mgmt_tools'}')"><i class="fas fa-arrow-right"></i>${t('رجوع')}</button>`}`, { noFilter: true, noExport: true, sub: s ? `<i class="fas fa-folder-open"></i> <span data-nt>${esc(s.title || '')}</span>${s.employee_id ? ' — <span data-nt>' + esc(emp(s)) + '</span>' : ''}` : (o.sub || '') }) +
      `<div class="sp-toolhost" data-key="${U.attr(key)}"></div>` + hist + mountLater(el, id, study, key, o);
  }
  // تركيب الأداة مباشرة داخل الصفحة (بدون إطار) بعد رسم الصفحة
  function mountLater(el, id, study, key, o) {
    setTimeout(() => {
      const h = el.querySelector('.sp-toolhost[data-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]');
      if (!h || h.dataset.mounted) return; h.dataset.mounted = '1';
      SPTool.mount(h, id, { study, hr: !!o.hr, onReady(name) {
        const h1 = el.querySelector('.page-h h1'); if (h1 && name && /^tool\d+$/.test(h1.textContent.trim())) h1.lastChild.textContent = name;
      }, onSaved(sid) {
        h.dataset.key = id + '|' + sid + '|' + SPI18n.lang; if (SP.q) SP.q.study = sid;
        history.replaceState(null, '', o.self ? '#/' + o.self + '?study=' + encodeURIComponent(sid) : '#/tool?id=' + encodeURIComponent(id) + '&study=' + encodeURIComponent(sid));
      } });
    }, 0);
    return '';
  }
  SP.toolView = toolView;

  SP.page('tool', { t: 'أداة', i: 'toolbox', g: 'mgmt', hidden: true, roles: ALLT,
    render(el, q) { if (HR_PAGE[q.id] && SP.can(HR_PAGE[q.id])) { SP.go(HR_PAGE[q.id], q.study ? { study: q.study } : {}); return ''; } return toolView(el, q.id, q.study, {}); } });

  // ---------------- شؤون الموظفين: التقييمات وأدوات الموارد البشرية كصفحات مباشرة ----------------
  HR_TOOLS.forEach(([tool, page, title, icon]) => {
    SP.page(page, { t: title, i: icon, g: 'hr', roles: [...MGR, ...ACC],
      render(el, q) { return toolView(el, tool, q.study, { title, icon, self: page, hr: true, sub: t('اختر الموظف من زر "جلب البيانات" لتعبئة بياناته من سجل الموظفين، ثم احفظ التقييم في ملفه') }); } });
  });

})();
