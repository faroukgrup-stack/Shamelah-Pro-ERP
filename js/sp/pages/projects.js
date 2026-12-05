/* ============================================================
   الشاملة برو 8.0 — مراكز التكلفة والمشاريع (لشركات المقاولات والخدمات والفروع)
   - كل مستند (مصروف، فاتورة، أمر شراء، قيد يدوي، أصل ثابت، موظف) يمكن ربطه بمركز تكلفة
   - الإيرادات والتكاليف تُقرأ من دفتر الأستاذ نفسه (L.journal) عبر L.ccReport — بدون ازدواجية
   - مقارنة الموازنة بالفعلي، نسبة الإنجاز، قيمة العقد والمفوتر والمحصّل
   ============================================================ */
(function () {
  'use strict';
  const t = (s) => SPI18n.t(s);
  const U = window.SPUtil, esc = U.esc;
  const KINDS = [['project', 'مشروع / موقع عمل'], ['contract', 'عقد'], ['department', 'قسم'], ['branch', 'فرع'], ['vehicle', 'مركبة / معدّة'], ['other', 'أخرى']];
  const kindName = (k) => t((KINDS.find((x) => x[0] === k) || [k, k || '—'])[1]);
  const yStart = () => U.today().slice(0, 4) + '-01-01';

  SP.page('cost_centers', { t: 'مراكز التكلفة والمشاريع', i: 'diagram-project', g: 'finance', roles: ['accountant', 'branch_manager'],
    render() {
      const st = SP.state('cost_centers', { from: yStart(), to: U.today(), kind: '', status: 'open' });
      const rep = L.ccReport(st.from, st.to);
      let rows = Object.values(rep);
      if (st.kind) rows = rows.filter((r) => r.cc.kind === st.kind);
      if (st.status === 'open') rows = rows.filter((r) => r.cc.status !== 'closed'); else if (st.status) rows = rows.filter((r) => (r.cc.status || 'active') === st.status);
      rows.sort((a, b) => String(a.cc.code || '').localeCompare(String(b.cc.code || '')));
      const S = (k) => U.sum(rows, k);
      const w = SP.canWrite('cost_centers');
      const acts = `<input type="date" class="in" style="width:auto" value="${st.from}" onchange="SP.set('cost_centers',{from:this.value})"><input type="date" class="in" style="width:auto" value="${st.to}" onchange="SP.set('cost_centers',{to:this.value})">
        <select class="in" style="width:auto" onchange="SP.set('cost_centers',{kind:this.value})"><option value="">${t('كل الأنواع')}</option>${KINDS.map(([k, n]) => `<option value="${k}" ${st.kind === k ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select>
        <select class="in" style="width:auto" onchange="SP.set('cost_centers',{status:this.value})">${[['open', 'المفتوحة'], ['', 'الكل'], ['active', 'نشط'], ['on_hold', 'متوقف مؤقتاً'], ['closed', 'مغلقة']].map(([k, n]) => `<option value="${k}" ${st.status === k ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select>
        ${w ? `<button class="btn pri" onclick="SP.editCC()"><i class="fas fa-plus"></i>${t('مركز تكلفة جديد')}</button>` : ''}`;
      const pctCell = (v, warn) => `<span class="num ${v > 100 && warn ? 'bad-t' : ''}">${U.pct(v)}</span>`;
      return SP.head('مراكز التكلفة والمشاريع', 'diagram-project', acts, { sub: t('ربط الإيرادات والمصروفات والمشتريات والرواتب والإهلاك بالمشاريع والعقود والأقسام، مع مقارنة الموازنة بالفعلي') }) +
        UI.kpis([
          { t: 'عدد المراكز', i: 'diagram-project', v: rows.length },
          { t: 'قيمة العقود', i: 'file-contract', v: U.money(U.sum(rows, (r) => +r.cc.contract_value || 0)) },
          { t: 'الإيرادات', i: 'arrow-trend-up', v: U.money(S('rev')) },
          { t: 'التكاليف', i: 'arrow-trend-down', v: U.money(S('total')) },
          { t: 'صافي الربح', i: 'sack-dollar', v: U.money(S('profit')), tone: S('profit') < 0 ? 'bad' : '' }
        ]) +
        `<div class="card export-area">${UI.table([
          { t: 'الكود', f: (r) => `<span class="mono">${esc(r.cc.code || '')}</span>` },
          { t: 'المركز', f: (r) => `<b data-nt>${esc(r.cc.name || '')}</b>${r.cc.parent_id ? `<div class="faint" style="font-size:.74rem" data-nt>${esc(L.nm('cost_centers', r.cc.parent_id))}</div>` : ''}` },
          { t: 'النوع', f: (r) => esc(kindName(r.cc.kind)) },
          { t: 'العميل', f: (r) => `<span data-nt>${esc(L.nm('customers', r.cc.customer_id) || '')}</span>` },
          { t: 'قيمة العقد', n: 1, f: (r) => U.n(r.cc.contract_value || 0), sum: 1, sv: (r) => +r.cc.contract_value || 0 },
          { t: 'الموازنة', n: 1, f: (r) => U.n(r.cc.budget || 0), sum: 1, sv: (r) => +r.cc.budget || 0 },
          { t: 'الإيرادات', n: 1, f: (r) => U.n(r.rev), sum: 1, sv: 'rev' },
          { t: 'التكاليف', n: 1, f: (r) => U.n(r.total), sum: 1, sv: 'total' },
          { t: 'الربح', n: 1, f: (r) => `<span class="${r.profit < 0 ? 'bad-t' : ''}">${U.n(r.profit)}</span>`, sum: 1, sv: 'profit' },
          { t: 'الهامش', n: 1, f: (r) => pctCell(r.margin) },
          { t: 'استهلاك الموازنة', n: 1, f: (r) => (+r.cc.budget ? pctCell(r.budgetUse, 1) : '—') },
          { t: 'الإنجاز', n: 1, f: (r) => pctCell(+r.cc.completion || 0) },
          { t: 'الحالة', f: (r) => UI.st(r.cc.status || 'active') }
        ], rows, { title: t('مراكز التكلفة والمشاريع'), empty: 'لا توجد مراكز تكلفة بعد. أنشئ مركزاً لكل مشروع أو عقد أو قسم ثم اربط به المستندات.', click: (r) => `SP.ccCard('${r.cc.id}')`,
          actions: (r) => `<button class="btn xs" onclick="SP.ccCard('${r.cc.id}')"><i class="fas fa-eye"></i></button>${w ? `<button class="btn xs" onclick="SP.editCC('${r.cc.id}')"><i class="fas fa-pen"></i></button>` : ''}` })}</div>`;
    } });

  SP.editCC = (id) => {
    const row = id ? DB.get('cost_centers', id) : null;
    return SP.crud('cost_centers', [
      { k: 'code', t: 'الكود', ltr: true, req: true }, { k: 'name', t: 'اسم المركز / المشروع', req: true },
      { k: 'kind', t: 'النوع', type: 'select', opts: KINDS },
      { k: 'parent_id', t: 'المركز الرئيسي', type: 'ref', ref: 'cost_centers', filter: (c) => c.id !== id, none: '—' },
      { k: 'customer_id', t: 'العميل / المالك', type: 'ref', ref: 'customers' },
      { k: 'manager_id', t: 'مدير المشروع', type: 'ref', ref: 'employees', label: (e) => e.full_name },
      { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' },
      { k: 'contract_value', t: 'قيمة العقد', type: 'money' }, { k: 'budget', t: 'الموازنة التقديرية للتكاليف', type: 'money' },
      { k: 'start_date', t: 'تاريخ البدء', type: 'date' }, { k: 'end_date', t: 'تاريخ الانتهاء المتوقع', type: 'date' },
      { k: 'completion', t: 'نسبة الإنجاز %', type: 'number' },
      { k: 'status', t: 'الحالة', type: 'select', opts: [['active', 'نشط'], ['on_hold', 'متوقف مؤقتاً'], ['closed', 'مغلقة']] },
      { k: 'location', t: 'الموقع' }, { k: 'note', t: 'ملاحظات', type: 'textarea', full: true }
    ], row, { icon: 'diagram-project', defaults: { kind: 'project', status: 'active', completion: 0, code: 'CC-' + String(DB.all('cost_centers').length + 1).padStart(3, '0') },
      before: (v) => { v.completion = Math.max(0, Math.min(100, +v.completion || 0)); if (DB.all('cost_centers').some((c) => c.id !== id && String(c.code || '').toLowerCase() === String(v.code || '').toLowerCase())) throw new Error(t('الكود مستخدم لمركز آخر')); } });
  };

  SP.ccCard = (id) => {
    const c = DB.get('cost_centers', id); if (!c) return;
    const st = SP.state('cost_centers', { from: yStart(), to: U.today() });
    const ids = L.ccTree(id); const J = L.journal(st.from, st.to);
    const rep = L.ccReport(st.from, st.to, J); const r = { rev: 0, total: 0, cogs: 0, labor: 0, dep: 0, purch: 0, cost: 0, invoiced: 0, collected: 0 };
    ids.forEach((x) => { const o = rep[x]; if (o) Object.keys(r).forEach((k) => (r[k] += o[k])); });
    const other = U.r2(r.cost - r.cogs - r.labor - r.dep); const profit = U.r2(r.rev - r.total);
    const ents = J.filter((e) => ids.includes(e.cc)).slice(-200).reverse();
    const docs = (tb, f) => DB.all(tb).filter((x) => ids.includes(x.cost_center_id)).length;
    UI.modal({ title: (c.code ? c.code + ' — ' : '') + c.name, icon: 'diagram-project', size: 'lg',
      body: UI.kpis([
        { t: 'الإيرادات', i: 'arrow-trend-up', v: U.money(r.rev) }, { t: 'التكاليف', i: 'arrow-trend-down', v: U.money(r.total) },
        { t: 'صافي الربح', i: 'sack-dollar', v: U.money(profit), tone: profit < 0 ? 'bad' : '' },
        { t: 'المفوتر / قيمة العقد', i: 'file-contract', v: U.money(r.invoiced), s: +c.contract_value ? U.pct((r.invoiced / c.contract_value) * 100) + ' ' + t('من العقد') : '' },
        { t: 'المحصّل', i: 'hand-holding-dollar', v: U.money(r.collected) },
        { t: 'الموازنة المتبقية', i: 'scale-balanced', v: +c.budget ? U.money(U.r2(c.budget - r.total)) : '—', tone: +c.budget && r.total > c.budget ? 'bad' : '' }
      ]) +
      `<div class="g g2 mt"><div class="card"><h3><i class="fas fa-chart-pie"></i>${t('تحليل التكاليف')}</h3><table class="tbl"><tbody>
        <tr><td>${t('تكلفة البضاعة / المواد المباعة')}</td><td class="n num">${U.n(r.cogs)}</td></tr>
        <tr><td>${t('مشتريات مخصصة للمركز')}</td><td class="n num">${U.n(r.purch)}</td></tr>
        <tr><td>${t('الرواتب والأجور')}</td><td class="n num">${U.n(r.labor)}</td></tr>
        <tr><td>${t('إهلاك الأصول والمعدات')}</td><td class="n num">${U.n(r.dep)}</td></tr>
        <tr><td>${t('مصروفات أخرى')}</td><td class="n num">${U.n(other)}</td></tr>
        <tr><td><b>${t('الإجمالي')}</b></td><td class="n num"><b>${U.n(r.total)}</b></td></tr></tbody></table></div>
      <div class="card"><h3><i class="fas fa-circle-info"></i>${t('بيانات المركز')}</h3><table class="tbl"><tbody>
        <tr><td>${t('النوع')}</td><td>${esc(kindName(c.kind))}</td></tr><tr><td>${t('العميل / المالك')}</td><td data-nt>${esc(L.nm('customers', c.customer_id) || '—')}</td></tr>
        <tr><td>${t('مدير المشروع')}</td><td data-nt>${esc(L.empName ? L.empName(c.manager_id) || '—' : '—')}</td></tr>
        <tr><td>${t('الفترة')}</td><td class="num">${esc(c.start_date ? U.fdate(c.start_date) : '—')} ← ${esc(c.end_date ? U.fdate(c.end_date) : '—')}</td></tr>
        <tr><td>${t('الإنجاز')}</td><td><div class="bar"><span style="width:${Math.min(100, +c.completion || 0)}%"></span></div> <span class="num">${U.pct(+c.completion || 0)}</span></td></tr>
        <tr><td>${t('المستندات المرتبطة')}</td><td class="num">${docs('expenses') + docs('invoices') + docs('purchase_orders') + docs('journal_entries') + docs('fixed_assets')}</td></tr>
        ${ids.length > 1 ? `<tr><td>${t('المراكز الفرعية')}</td><td class="num">${ids.length - 1}</td></tr>` : ''}</tbody></table></div></div>
      <div class="card mt export-area"><h3><i class="fas fa-book"></i>${t('القيود المرتبطة بالمركز')}</h3>${UI.table([{ t: 'التاريخ', f: (e) => U.fdate(e.date) }, { t: 'الرقم', f: (e) => `<span class="mono">${esc(e.no || '')}</span>` }, { t: 'البيان', f: (e) => `<span data-nt>${esc(e.memo || '')}</span>` },
        { t: 'إيراد', n: 1, f: (e) => U.n(U.sum(e.lines.filter((l) => L.typeOf(l.acc) === 'revenue'), (l) => l.cr - l.dr)) },
        { t: 'تكلفة', n: 1, f: (e) => U.n(U.sum(e.lines.filter((l) => L.typeOf(l.acc) === 'expense'), (l) => l.dr - l.cr)) }], ents, { title: c.name, empty: 'لا توجد قيود مرتبطة في هذه الفترة', maxh: 360 })}</div>`,
      buttons: [{ t: 'إغلاق' }].concat(SP.canWrite('cost_centers') ? [{ t: 'تعديل', icon: 'pen', fn: () => { setTimeout(() => SP.editCC(id), 50); } }] : []) });
  };

  // ربط أي مستند بمركز تكلفة (الفواتير وأوامر الشراء...) من جداولها
  SP.setCC = async (table, id) => {
    const r = DB.get(table, id); if (!r) return;
    const v = await UI.formModal({ title: 'ربط بمركز تكلفة', icon: 'diagram-project', size: 'sm', values: { cost_center_id: r.cost_center_id || '' },
      fields: [{ k: 'cost_center_id', t: 'مركز التكلفة / المشروع', type: 'select', opts: () => [['', '—']].concat(L.ccOpts()), full: true }],
      save: async (x) => { await DB.update(table, id, { cost_center_id: x.cost_center_id || null }); L.audit('update', table, id, { cost_center_id: x.cost_center_id || null }); UI.toast('تم الحفظ'); } });
    return v;
  };
})();
