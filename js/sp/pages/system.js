/* Shamelah Pro — النظام: التقارير الشهرية والتقرير الشامل، الإعدادات، المستخدمون، النسخ الاحتياطي، سجل التدقيق */
(function () {
  const U = SPUtil, esc = U.esc;
  const TN = { branches: 'الفروع', warehouses: 'المستودعات', departments: 'الأقسام', pos_points: 'الصالات ونقاط البيع', users_profiles: 'المستخدمون', roles: 'الأدوار', product_categories: 'تصنيفات المنتجات', brands: 'العلامات التجارية', products: 'المنتجات', batches: 'التشغيلات', inventory_movements: 'حركات المخزون', stock_counts: 'الجرد', suppliers: 'الموردون', purchase_orders: 'أوامر الشراء', customers: 'العملاء', sales_orders: 'الطلبات', invoices: 'الفواتير', payments: 'المقبوضات والمدفوعات', quotes: 'عروض الأسعار', visits: 'زيارات المندوبين', coupons: 'الكوبونات', reviews: 'التقييمات', vehicles: 'المركبات', drivers: 'السائقون', deliveries: 'الشحنات', delivery_items: 'محطات التسليم', qr_codes: 'رموز QR', scans: 'سجل المسح', returns: 'المرتجعات', employees: 'الموظفون', attendance: 'الحضور', leaves: 'الإجازات', employee_txns: 'السلف والمكافآت', payroll: 'الرواتب', sales_targets: 'أهداف المبيعات', sales_performance: 'أداء المبيعات', budgets: 'الموازنات', expenses: 'المصروفات', accounting_accounts: 'دليل الحسابات', journal_entries: 'القيود اليدوية', message_groups: 'مجموعات المراسلة', messages: 'الرسائل الداخلية', notifications: 'الإشعارات', backups: 'النسخ الاحتياطية', audit_logs: 'سجل التدقيق' };
  TN.fixed_assets = 'الأصول الثابتة'; TN.platform_requests = 'طلبات الاشتراك';
  SP.TN = TN; SP.TABLE_NAMES = TN;

  // ================= التقارير =================
  SP.page('reports', { t: 'التقارير', i: 'chart-column', g: 'sys', roles: ['branch_manager', 'accountant'],
    render() {
      const st = SP.state('reports', { tab: 'month', month: U.month() }); const m = st.month; const from = U.monthStart(m), to = U.monthEnd(m); let body = '';
      if (st.tab === 'month') {
        const inv = DB.all('invoices').filter((i) => i.status !== 'void' && U.inRange(i.date, from, to)); const sales = inv.filter((i) => i.kind === 'sale'); const rets = inv.filter((i) => i.kind === 'return');
        const net = U.sum(sales, (i) => i.total - i.vat) - U.sum(rets, (i) => i.total - i.vat); const p = L.pnl(from, to); const prev = L.pnl(U.monthStart(U.prevMonth(m)), U.monthEnd(U.prevMonth(m)));
        const ch = (a, b) => (b ? `<span class="${a >= b ? 'ok' : 'bad'}" style="font-size:.78rem">${a >= b ? '+' : ''}${U.pct(((a - b) / Math.abs(b)) * 100)}</span>` : '');
        const reps = L.reps().map((e) => L.repMonth(e, m)); const prodAgg = {}; sales.forEach((i) => i.lines.forEach((l) => { const k = l.product_id; prodAgg[k] = prodAgg[k] || { name: l.name, q: 0, v: 0 }; prodAgg[k].q += +l.qty; prodAgg[k].v += l.qty * l.price; }));
        const top = Object.values(prodAgg).sort((a, b) => b.v - a.v).slice(0, 10); const catAgg = {}; sales.forEach((i) => i.lines.forEach((l) => { const c = L.nm('product_categories', (DB.get('products', l.product_id) || {}).category_id) || t('أخرى'); catAgg[c] = (catAgg[c] || 0) + l.qty * l.price; }));
        const pos = DB.all('pos_points').map((x) => Object.assign({ name: x.name }, L.posStats(x.id, from, to))); const drv = DB.all('drivers').map((d) => Object.assign({ name: d.name }, L.driverStats(d, from, to))); const bs = L.budgetStatus(m);
        body = UI.kpis([{ t: 'صافي المبيعات', i: 'coins', v: U.money(net), s: ch(p.revenue, prev.revenue) }, { t: 'مجمل الربح', i: 'chart-line', v: U.money(p.gross), s: U.pct(p.gm) }, { t: 'المصروفات التشغيلية', i: 'receipt', v: U.money(p.opexT), s: ch(prev.opexT, p.opexT) }, { t: 'صافي الربح', i: 'sack-dollar', v: U.money(p.net), tone: p.net >= 0 ? 'ok' : 'bad', s: ch(p.net, prev.net) }, { t: 'عدد الفواتير', i: 'file-invoice', v: sales.length }, { t: 'المرتجعات', i: 'rotate-left', v: U.money(U.sum(rets, 'total')), tone: rets.length ? 'warn' : '' }]) +
          `<div class="g g2"><div class="card"><h3><i class="fas fa-user-tie"></i>${t('المندوبون مقابل التارجت')}</h3>${UI.table([{ t: 'المندوب', f: (r) => `<b data-nt>${esc(r.emp.full_name)}</b>` }, { t: 'الهامش المطلوب', n: 1, f: (r) => U.n(r.cmGoal), sum: 1, sv: 'cmGoal' }, { t: 'الهامش المحقق', n: 1, f: (r) => U.n(r.contribution), sum: 1, sv: 'contribution' }, { t: 'الهدف البيعي', n: 1, f: (r) => U.n(r.target) }, { t: 'المبيعات', n: 1, f: (r) => U.n(r.net), sum: 1, sv: 'net' }, { t: 'تحقيق الهامش', n: 1, f: (r) => `<b class="${r.ach >= 100 ? 'ok' : r.ach >= 70 ? '' : 'bad'}">${U.pct(r.ach)}</b>` }, { t: 'العمولة', n: 1, f: (r) => U.n(r.commission), sum: 1, sv: 'commission' }], reps, { mascot: false })}</div>
          <div class="card"><h3><i class="fas fa-chart-pie"></i>${t('المبيعات حسب التصنيف')}</h3><div class="chart-box" style="position:relative;height:260px"><canvas id="cRepCat"></canvas></div></div>
          <div class="card"><h3><i class="fas fa-ranking-star"></i>${t('أعلى 10 أصناف مبيعاً')}</h3>${UI.table([{ t: 'الصنف', f: (x) => `<span data-nt>${esc(x.name)}</span>` }, { t: 'الكمية', n: 1, f: (x) => U.int(x.q) }, { t: 'القيمة', n: 1, f: (x) => U.n(x.v) }], top, { mascot: false })}</div>
          <div class="card"><h3><i class="fas fa-cash-register"></i>${t('الصالات ونقاط البيع')}</h3>${UI.table([{ t: 'النقطة', k: 'name' }, { t: 'الفواتير', n: 1, f: (x) => x.count }, { t: 'المبيعات', n: 1, f: (x) => U.n(x.sales), sum: 1, sv: 'sales' }, { t: 'عروض الأسعار', n: 1, f: (x) => x.quotes }], pos, { mascot: false })}</div>
          <div class="card"><h3><i class="fas fa-truck"></i>${t('التوصيل')}</h3>${UI.table([{ t: 'السائق', k: 'name' }, { t: 'الرحلات', n: 1, k: 'trips' }, { t: 'نسبة النجاح', n: 1, f: (x) => U.pct(x.rate) }, { t: 'المسلّم', n: 1, f: (x) => U.n(x.dv) }, { t: 'المحصّل', n: 1, f: (x) => U.n(x.coll) }], drv, { mascot: false })}</div>
          <div class="card"><h3><i class="fas fa-scale-balanced"></i>${t('الموازنات')}</h3>${UI.table([{ t: 'القسم', f: (b) => esc(L.nm('departments', b.department_id)) }, { t: 'الموازنة', n: 1, f: (b) => U.n(b.amount) }, { t: 'الفعلي', n: 1, f: (b) => U.n(b.actual) }, { t: 'النسبة', n: 1, f: (b) => `<b class="${b.state === 'over' ? 'bad' : b.state === 'near' ? 'warn' : 'ok'}">${U.pct(b.pct)}</b>` }], bs, { mascot: false, empty: 'لا توجد موازنات' })}</div></div>`;
      } else if (st.tab === 'full') {
        const p = L.pnl(null, null); const b = L.bs(U.today());
        body = `<div class="card no-print"><div class="row"><div style="flex:1"><b>${t('التقرير الشامل المنسق')}</b><div class="faint" style="font-size:.82rem">${t('غلاف بشعار الشركة، ملخص تنفيذي، رسوم بيانية، المبيعات والمخزون والقوائم المالية IFRS والموارد البشرية والتوصيل، مع رأس وتذييل في كل صفحة. ملف Excel يضيف ورقة منسقة لكل جدول في النظام.')}</div></div>
            <button class="btn pri" onclick="SPReport.fullExcel()"><i class="fas fa-file-excel"></i>${t('تقرير Excel شامل')}</button><button class="btn" onclick="SPReport.fullWord()"><i class="fas fa-file-word"></i>${t('تقرير Word شامل')}</button><button class="btn" onclick="SPReport.fullPrint()"><i class="fas fa-print"></i>${t('طباعة')}</button></div></div>
          <div class="card"><h3><i class="fas fa-building"></i>${esc((DB.company || {}).name || '')}</h3>${UI.kpis([{ t: 'إجمالي المبيعات', v: U.money(p.revenue) }, { t: 'صافي الربح التراكمي', v: U.money(p.net) }, { t: 'إجمالي الأصول', v: U.money(b.A) }, { t: 'قيمة المخزون', v: U.money(L.stockValue()) }, { t: 'ذمم العملاء', v: U.money(U.sum(DB.all('customers'), (c) => Math.max(0, L.custBalance(c.id)))) }, { t: 'مستحق للموردين', v: U.money(U.sum(DB.all('suppliers'), (s) => Math.max(0, L.suppBalance(s.id)))) }])}</div>
          <div class="card"><h3><i class="fas fa-database"></i>${t('محتوى قاعدة البيانات')}</h3>${UI.table([{ t: 'الجدول', f: (x) => esc(t(TN[x] || x)) }, { t: 'الاسم التقني', f: (x) => `<span class="mono faint">${x}</span>` }, { t: 'عدد السجلات', n: 1, f: (x) => U.int(DB.all(x).length), sum: 1, sv: (x) => DB.all(x).length }, { t: 'آخر تحديث', f: (x) => U.fdt(DB.all(x).map((r) => r.updated_at || r.created_at).sort().pop()) }], SP_SCHEMA.TABLES, { title: t('ملخص الجداول'), mascot: false })}</div>
          ${SP_SCHEMA.TABLES.filter((x) => DB.all(x).length).map((tb) => SP.fullTable(tb)).join('')}`;
      }
      return SP.head(st.tab === 'full' ? 'التقرير الشامل' : 'التقرير الشهري', 'chart-column', `${st.tab === 'month' ? SP.monthPicker('reports', m) : ''}`, { exportTitle: st.tab === 'full' ? t('التقرير الشامل') : t('التقرير الشهري') + ' ' + m }) +
        `<div class="row mb">${UI.seg([['month', 'التقرير الشهري'], ['full', 'التقرير الشامل']], st.tab, "SP.set('reports',{tab:'$'})")}</div><div class="export-area">${body}</div>`;
    },
    after() {
      const st = SP.st.reports; if (st.tab !== 'month') return; const from = U.monthStart(st.month), to = U.monthEnd(st.month); const agg = {};
      DB.all('invoices').filter((i) => i.kind === 'sale' && i.status !== 'void' && U.inRange(i.date, from, to)).forEach((i) => i.lines.forEach((l) => { const c = L.nm('product_categories', (DB.get('products', l.product_id) || {}).category_id) || t('أخرى'); agg[c] = (agg[c] || 0) + l.qty * l.price; }));
      UI.chart('cRepCat', { type: 'doughnut', data: { labels: Object.keys(agg), datasets: [{ data: Object.values(agg), backgroundColor: UI.palette, borderWidth: 0 }] }, options: { plugins: { legend: { position: 'bottom' } }, cutout: '62%' } });
    } });
  // جدول كامل لأي جدول بالأعمدة الأساسية (للتقرير الشامل)
  SP.fullTable = (tb) => {
    const s = SP_SCHEMA.SCHEMA[tb]; const rows = DB.all(tb); const cols = Object.entries(s.c).filter(([k, ty]) => !/json|lines|signature|photo|image|attachment|logo|avatar|permissions|details|counts|read_by|images|tags|to_users|order_ids/.test(k + ' ' + ty)).slice(0, 9);
    const fmt = (k, v) => { if (v == null || v === '') return ''; if (/_id$/.test(k)) { const ref = { branch_id: 'branches', warehouse_id: 'warehouses', department_id: 'departments', customer_id: 'customers', supplier_id: 'suppliers', product_id: 'products', employee_id: 'employees', rep_id: 'employees', driver_id: 'drivers', vehicle_id: 'vehicles', pos_id: 'pos_points', category_id: 'product_categories', brand_id: 'brands', order_id: 'sales_orders', invoice_id: 'invoices', delivery_id: 'deliveries' }[k]; return ref ? esc(L.nm(ref, v) || L.nm(ref, v, 'no') || '') : ''; } if (typeof v === 'boolean') return v ? '✓' : ''; if (typeof v === 'number') return U.n(v, Number.isInteger(v) ? 0 : 2); if (typeof v === 'object') return ''; const sv = String(v); return /^\d{4}-\d\d-\d\dT/.test(sv) ? U.fdt(sv) : esc(sv.slice(0, 80)); };
    return `<div class="card"><h3><i class="fas fa-table"></i>${esc(t(TN[tb] || tb))} <span class="faint" style="font-size:.8rem">(${rows.length})</span></h3>${UI.table(cols.map(([k]) => ({ t: k, f: (r) => fmt(k, r[k]) })), rows, { title: t(TN[tb] || tb), limit: 200, mascot: false })}</div>`;
  };

  // ================= الإعدادات =================
  SP.page('settings', { t: 'الإعدادات', i: 'gear', g: 'sys', roles: ['branch_manager'],
    render() {
      const st = SP.state('settings', { tab: 'company' }); if (st.tab === 'data') st.tab = 'company'; const c = DB.company || {}; const s = DB.settings(); let body = ''; const admin = L.isAdmin();
      const list = (tb, cols, edit, add) => `<div class="card">${UI.table(cols, DB.all(tb), { actions: (r) => `<button class="btn xs" onclick="${edit}('${r.id}')"><i class="fas fa-pen"></i></button><button class="btn xs bad" onclick="SP.del('${tb}','${r.id}')"><i class="fas fa-trash"></i></button>` })}<div class="row mt"><span style="flex:1"></span><button class="btn pri" onclick="${edit}()"><i class="fas fa-plus"></i>${t(add)}</button></div></div>`;
      if (st.tab === 'company') {
        body = `<div class="card"><div id="coF">${UI.form([{ k: 'name', t: 'اسم الشركة', req: true }, { k: 'name_en', t: 'الاسم بالإنجليزية' }, { k: 'activity', t: 'نوع النشاط', type: 'select', opts: L.ACTIVITIES }, { k: 'slug', t: 'رابط المتجر', ltr: true, ro: true, hint: 'يُعدَّل ويُربط بنطاقك الخاص من صفحة المتجر الإلكتروني' }, { k: 'tax_no', t: 'الرقم الضريبي', ltr: true }, { k: 'cr_no', t: 'السجل التجاري', ltr: true }, { k: 'phone', t: 'الهاتف', type: 'tel' }, { k: 'email', t: 'البريد', type: 'email' }, { k: 'city', t: 'المدينة' }, { k: 'currency', t: 'العملة', type: 'select', opts: (() => { const o = SPCur.opts(); if (c.currency && !o.some((x) => x[0] === c.currency)) o.unshift([c.currency, c.currency]); return o; })() }, { k: 'vat_rate', t: 'نسبة الضريبة %', type: 'number' }, { k: 'address', t: 'العنوان', full: true }, { k: 'logo_url', t: 'شعار الشركة', type: 'image', full: true }], c)}</div><div class="row mt"><span style="flex:1"></span><button class="btn pri" ${admin ? '' : 'disabled'} onclick="SP.saveCompany()"><i class="fas fa-check"></i>${t('حفظ')}</button></div></div>`;
      } else if (st.tab === 'policy') {
        body = `<div class="g g2"><div class="card"><h3><i class="fas fa-bullseye"></i>${t('سياسة التارجت والمبيعات')}</h3><div id="poF">${UI.form([{ k: 'target_multiplier', t: 'معامل التارجت (× إجمالي الراتب)', type: 'number', hint: 'الحد الأدنى للتارجت = إجمالي الراتب × المعامل، ويُقارن بنقطة التعادل = التكاليف الثابتة ÷ نسبة هامش المساهمة ويؤخذ الأعلى' }, { k: 'sale_recognition', t: 'إثبات البيع', type: 'select', opts: [['delivery', 'عند التسليم للعميل'], ['dispatch', 'عند التحميل في سيارة السائق']] }, { k: 'prices_include_vat', t: 'الأسعار شاملة الضريبة', type: 'switch' }, { k: 'allow_negative', t: 'السماح بالبيع بدون رصيد', type: 'switch' }, { k: 'low_stock_days', t: 'أيام اعتبار الصنف راكداً', type: 'int' }, { k: 'work_start', t: 'بداية الدوام (للتأخير)', type: 'time' }, { k: 'quote_days', t: 'صلاحية عرض السعر (يوم)', type: 'int' }, { k: 'invoice_note', t: 'ملاحظة أسفل الفاتورة', full: true }], s)}</div></div>
          <div class="card"><h3><i class="fas fa-bell"></i>${t('الإشعارات التلقائية')}</h3><div id="ntF">${UI.form([{ k: 'new_order', t: 'طلب جديد من المتجر أو المندوب', type: 'switch', full: true }, { k: 'low_stock', t: 'انخفاض المخزون', type: 'switch', full: true }, { k: 'budget', t: 'الاقتراب من سقف الموازنة أو تجاوزه', type: 'switch', full: true }, { k: 'delivery', t: 'تحديثات التسليم والشحنات', type: 'switch', full: true }, { k: 'returns', t: 'المرتجعات', type: 'switch', full: true }], s.notify || {})}</div>
          <h3 class="mt"><i class="fas fa-circle-half-stroke"></i>${t('المظهر الافتراضي')}</h3>${UI.seg([['light', 'الوضع الصباحي'], ['dark', 'الوضع المسائي'], ['system', 'حسب الجهاز'], ['auto', 'تلقائي حسب الوقت']], SPTheme.get(), "SPTheme.set('$');SP.render()")}<p class="faint" style="font-size:.8rem">${t('يُحفظ اختيار كل مستخدم في متصفحه ويطبق فوراً على كل الشاشات بما فيها المسح والسائق والمستودع.')}</p></div></div>
          <div class="row mt"><span style="flex:1"></span><button class="btn pri" onclick="SP.savePolicy()"><i class="fas fa-check"></i>${t('حفظ')}</button></div>`;
      } else if (st.tab === 'br') body = list('branches', [{ t: 'الفرع', k: 'name' }, { t: 'الرمز', k: 'code' }, { t: 'المدينة', k: 'city' }, { t: 'الهاتف', k: 'phone' }, { t: 'المدير', f: (b) => esc(L.userName(b.manager_id)) }], 'SP.editBranch', 'فرع جديد');
      else if (st.tab === 'wh') body = list('warehouses', [{ t: 'المستودع', k: 'name' }, { t: 'الرمز', f: (w) => `<span class="mono">${esc(w.code)}</span>` }, { t: 'النوع', f: (w) => esc(t({ main: 'رئيسي', branch: 'فرعي', vehicle: 'متنقل (سيارة)', store: 'صالة عرض' }[w.kind] || w.kind)) }, { t: 'الفرع', f: (w) => esc(L.nm('branches', w.branch_id)) }, { t: 'أمين المستودع', f: (w) => esc(L.userName(w.keeper_id)) }, { t: 'الأصناف', n: 1, f: (w) => Object.values(L.stockIdx().byWh[w.id] || {}).filter((q) => q > 0).length }], 'SP.editWh', 'مستودع جديد');
      else if (st.tab === 'dp') body = list('departments', [{ t: 'القسم', k: 'name' }, { t: 'الرمز', k: 'code' }, { t: 'الفرع', f: (d) => esc(L.nm('branches', d.branch_id) || t('كل الفروع')) }, { t: 'المدير', f: (d) => esc(L.userName(d.manager_id)) }, { t: 'الموظفون', n: 1, f: (d) => DB.all('employees').filter((e) => e.department_id === d.id).length }], 'SP.editDept', 'قسم جديد');
      else if (st.tab === 'pos') body = list('pos_points', [{ t: 'الصالة / النقطة', k: 'name' }, { t: 'النوع', f: (p) => esc(t({ hall: 'صالة عرض', counter: 'نقطة بيع', online: 'متجر إلكتروني', mobile: 'مندوب متنقل' }[p.kind] || p.kind)) }, { t: 'الفرع', f: (p) => esc(L.nm('branches', p.branch_id)) }, { t: 'المستودع', f: (p) => esc(L.nm('warehouses', p.warehouse_id)) }, { t: 'المسؤول', f: (p) => esc(L.userName(p.manager_id)) }], 'SP.editPos', 'نقطة جديدة');
      else if (st.tab === 'perms') body = SP.permsMatrix();
      const userOpts = () => [['', '—']].concat(DB.all('users_profiles').map((u) => [u.user_id, u.full_name]));
      SP.editBranch = (id) => SP.crud('branches', [{ k: 'name', t: 'اسم الفرع', req: true }, { k: 'code', t: 'الرمز', ltr: true }, { k: 'city', t: 'المدينة' }, { k: 'phone', t: 'الهاتف', type: 'tel' }, { k: 'manager_id', t: 'مدير الفرع', type: 'select', opts: userOpts }, { k: 'address', t: 'العنوان', full: true }], id ? DB.get('branches', id) : null);
      SP.editWh = (id) => SP.crud('warehouses', [{ k: 'name', t: 'اسم المستودع', req: true }, { k: 'code', t: 'الرمز', ltr: true, req: true }, { k: 'kind', t: 'النوع', type: 'select', opts: [['main', 'رئيسي'], ['branch', 'فرعي'], ['store', 'صالة عرض'], ['vehicle', 'متنقل (سيارة)']] }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'keeper_id', t: 'أمين المستودع', type: 'select', opts: userOpts }, { k: 'address', t: 'العنوان', full: true }], id ? DB.get('warehouses', id) : null, { defaults: { kind: 'branch' } });
      SP.editDept = (id) => SP.crud('departments', [{ k: 'name', t: 'اسم القسم', req: true }, { k: 'code', t: 'الرمز', ltr: true }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches', none: 'كل الفروع' }, { k: 'manager_id', t: 'مدير القسم', type: 'select', opts: userOpts }], id ? DB.get('departments', id) : null);
      SP.editPos = (id) => SP.crud('pos_points', [{ k: 'name', t: 'الاسم', req: true }, { k: 'kind', t: 'النوع', type: 'select', opts: [['hall', 'صالة عرض'], ['counter', 'نقطة بيع'], ['mobile', 'مندوب متنقل'], ['online', 'متجر إلكتروني']] }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'warehouse_id', t: 'المستودع الذي يُصرف منه', type: 'ref', ref: 'warehouses' }, { k: 'manager_id', t: 'المسؤول', type: 'select', opts: userOpts }], id ? DB.get('pos_points', id) : null, { defaults: { kind: 'counter' } });
      return SP.head('الإعدادات', 'gear', '', { noExport: true }) + `<div class="row mb">${UI.seg([['company', 'بيانات الشركة'], ['policy', 'السياسات والمظهر'], ['br', 'الفروع'], ['wh', 'المستودعات'], ['dp', 'الأقسام'], ['pos', 'الصالات ونقاط البيع']].concat(admin ? [['perms', 'مصفوفة الصلاحيات']] : []), st.tab, "SP.set('settings',{tab:'$'})")}</div>${body}`;
    } });
  SP.saveCompany = async () => { try { const f = [{ k: 'name', req: true }, { k: 'name_en' }, { k: 'activity' }, { k: 'tax_no' }, { k: 'cr_no' }, { k: 'phone' }, { k: 'email' }, { k: 'city' }, { k: 'currency' }, { k: 'vat_rate', type: 'number' }, { k: 'address' }, { k: 'logo_url' }]; const v = UI.read(document.getElementById('coF'), f.map((x) => Object.assign({ t: x.k }, x))); await DB.updateCompany(v); L.audit('update', 'companies', DB.company.id); UI.toast('تم الحفظ'); } catch (e) { UI.err(e); } };
  SP.savePolicy = async () => { try { const p = UI.read(document.getElementById('poF'), [{ k: 'target_multiplier', type: 'number' }, { k: 'sale_recognition' }, { k: 'prices_include_vat', type: 'switch' }, { k: 'allow_negative', type: 'switch' }, { k: 'low_stock_days', type: 'int' }, { k: 'work_start' }, { k: 'quote_days', type: 'int' }, { k: 'invoice_note' }]); if (!(p.target_multiplier > 0)) p.target_multiplier = 3; const n = UI.read(document.getElementById('ntF'), ['new_order', 'low_stock', 'budget', 'delivery', 'returns'].map((k) => ({ k, type: 'switch' }))); await DB.saveSettings(Object.assign(p, { notify: n })); L.audit('update', 'settings', null, p); UI.toast('تم حفظ السياسات'); } catch (e) { UI.err(e); } };

  // ================= المستخدمون والصلاحيات =================
  SP.page('users', { t: 'المستخدمون والصلاحيات', i: 'user-shield', g: 'sys', roles: [],
    render() {
      const us = DB.all('users_profiles'); const R = L.ROLE_NAMES;
      return SP.head('المستخدمون والصلاحيات', 'user-shield', `${L.isAdmin() ? `<button class="btn" onclick="SP.staffFnTest()" title="${esc(t('اختبار دالة إنشاء المستخدمين'))}"><i class="fas fa-stethoscope"></i>${t('اختبار الدالة')}</button>` : ''}<button class="btn pri" onclick="SP.newUser()"><i class="fas fa-user-plus"></i>${t('مستخدم جديد')}</button>`) +
        `<div class="card export-area">${UI.table([{ t: 'المستخدم', f: (u) => `<div class="row" style="flex-wrap:nowrap"><span class="avatar">${esc(U.initials(u.full_name))}</span><div><b data-nt>${esc(u.full_name)}</b><div class="faint ltr" style="font-size:.74rem">${esc(u.username ? '@' + u.username : u.email || '')}</div></div></div>` }, { t: 'الدور', f: (u) => UI.badge(t(R[u.role] || u.role), u.role === 'owner' || u.role === 'admin' ? 'gold' : 'info') }, { t: 'الفرع', f: (u) => esc(L.nm('branches', u.branch_id)) }, { t: 'القسم', f: (u) => esc(L.nm('departments', u.department_id)) }, { t: 'المستودع', f: (u) => esc(L.nm('warehouses', u.warehouse_id)) }, { t: 'ملف الموظف', f: (u) => esc(L.empName(u.employee_id) || '—') }, { t: 'آخر ظهور', f: (u) => (u.last_seen ? U.ago(u.last_seen) : '—') }, { t: 'الحالة', f: (u) => UI.st(u.is_active === false ? 'inactive' : 'active') }], us,
          { title: t('المستخدمون'), actions: (u) => (u.role === 'owner' ? '' : `<button class="btn xs" onclick="SP.editUser('${u.id}')" title="${esc(t('تعديل'))}"><i class="fas fa-pen"></i></button><button class="btn xs" onclick="SP.userPassword('${u.id}')" title="${esc(t('تغيير كلمة المرور'))}"><i class="fas fa-key"></i></button>`) })}</div>
        <div class="card"><div class="row"><div style="flex:1"><h3 style="margin:0"><i class="fas fa-table-cells"></i>${t('مصفوفة الصلاحيات حسب الدور')}</h3><div class="faint" style="font-size:.82rem">${t('عدّل الصفحات المتاحة لكل دور من الإعدادات، ويُطبّق التعديل فوراً على كل المستخدمين.')}</div></div>${L.isAdmin() ? `<button class="btn pri" onclick="SP.set('settings',{tab:'perms'});SP.go('settings')"><i class="fas fa-sliders"></i>${t('تعديل المصفوفة')}</button>` : ''}</div></div>`;
    } });
  const uFields = [{ k: 'full_name', t: 'الاسم', req: true }, { k: 'role', t: 'الدور', type: 'select', opts: () => Object.entries(L.ROLE_NAMES).filter(([k]) => k !== 'owner') }, { k: 'phone', t: 'الهاتف', type: 'tel' }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'department_id', t: 'القسم', type: 'ref', ref: 'departments' }, { k: 'warehouse_id', t: 'المستودع', type: 'ref', ref: 'warehouses' }, { k: 'pos_id', t: 'الصالة / نقطة البيع', type: 'ref', ref: 'pos_points' }, { k: 'employee_id', t: 'ملف الموظف', type: 'ref', ref: 'employees', label: (e) => e.full_name }];
  // ---- صلاحيات خاصة بكل مستخدم (فوق صلاحيات دوره) ----
  // users_profiles.permissions = { allow: [صفحات مفتوحة إضافياً], deny: [صفحات مغلقة], grants: [أدوار بيانات تلزم الصفحات المفتوحة] }
  const permObj = (u) => { const p = u && u.permissions; return p && !Array.isArray(p) && typeof p === 'object' ? { allow: p.allow || [], deny: p.deny || [] } : { allow: [], deny: [] }; };
  const roleHas = (k, role) => { const rp = (DB.settings() || {}).role_perms || {}; return ['owner', 'admin'].includes(role) || (rp[k] || SP.pages[k].roles).includes(role); };
  const userPermPanel = () => `<div class="card mt" id="upBox" style="padding:12px"><div class="row mb"><div style="flex:1"><h3 style="margin:0"><i class="fas fa-user-lock"></i>${t('صلاحيات هذا المستخدم')}</h3><div class="faint" style="font-size:.8rem">${t('الصفحات المفعّلة مأخوذة من دوره. افتح أو أغلق أي صفحة لهذا المستخدم وحده، ويبقى باقي المستخدمين على صلاحيات أدوارهم.')}</div></div>
    <button type="button" class="btn xs" id="upReset"><i class="fas fa-arrow-rotate-left"></i>${t('حسب الدور')}</button></div><div class="perm-grid" style="max-height:320px" id="upList"></div></div>`;
  function wirePerms(el, u) {
    const box = el.querySelector('#upList'); if (!box) return;
    const roleSel = el.querySelector('#f_role'); let st = permObj(u);
    const draw = () => {
      const role = (roleSel && roleSel.value) || (u && u.role) || 'employee'; const full = ['owner', 'admin'].includes(role);
      box.innerHTML = full ? `<div class="alert info"><i class="fas fa-crown"></i>${t('المالك والمدير العام لديهم كل الصلاحيات دائماً.')}</div>` : SP.GROUPS.map(([g, gl]) => {
        const ks = SP.order.filter((k) => SP.pages[k].g === g && !SP.pages[k].hidden && !['users', 'audit'].includes(k)); if (!ks.length) return '';
        return `<div class="grp" style="margin:8px 0 4px;font-weight:700;color:var(--accent-text)">${esc(t(gl))}</div><div class="g g3" style="gap:4px">` + ks.map((k) => {
          const def = roleHas(k, role); const on = st.deny.includes(k) ? false : st.allow.includes(k) ? true : def; const changed = on !== def;
          return `<label class="sw" style="${changed ? 'font-weight:700' : ''}"><input type="checkbox" data-up="${k}" ${on ? 'checked' : ''}><span class="t"></span><span>${esc(t(SP.pages[k].t))}${changed ? ' <i class="fas fa-pen faint" style="font-size:.65rem"></i>' : ''}</span></label>`;
        }).join('') + '</div>';
      }).join('');
    };
    box.addEventListener('change', (e) => { const x = e.target.closest('[data-up]'); if (!x) return; const k = x.dataset.up; const role = (roleSel && roleSel.value) || 'employee'; const def = roleHas(k, role);
      st.allow = st.allow.filter((y) => y !== k); st.deny = st.deny.filter((y) => y !== k); if (x.checked && !def) st.allow.push(k); if (!x.checked && def) st.deny.push(k); draw(); });
    let lastRole = roleSel && roleSel.value; if (roleSel) roleSel.addEventListener('change', () => { if (roleSel.value === lastRole) return; lastRole = roleSel.value; draw(); });
    el.querySelector('#upReset').onclick = () => { st = { allow: [], deny: [] }; draw(); };
    el._perms = () => {
      const grants = []; st.allow.forEach((k) => { const def = SP.pages[k].roles; const base = def.find((d) => d !== 'branch_manager') || def[0]; if (base && !grants.includes(base)) grants.push(base); });
      return { allow: st.allow.slice(), deny: st.deny.slice(), grants };
    };
    draw();
  }
  SP.wireUserPerms = wirePerms;
  SP.editUser = (id) => { const u = DB.get('users_profiles', id); return SP.crud('users_profiles', uFields.concat([{ k: 'is_active', t: 'الحساب مفعّل', type: 'switch' }]), u, { size: 'lg', bottom: userPermPanel(), onOpen: (el) => wirePerms(el, u), before: (v, el) => { if (el && el._perms) v.permissions = el._perms(); } }); };
  // اختبار سريع لدالة الخادم: يؤكد أنها منشورة وأن الجلسة تصل إليها
  SP.staffFnTest = async () => {
    try {
      const sb = DB.client();
      const { data, error } = await sb.functions.invoke('create-staff', { body: { action: 'ping' } });
      let body = data;
      if (error) { try { body = await error.context.json(); } catch (e) {} }
      if (error || (body && body.error)) throw new Error((body && body.error) || error.message);
      UI.toast(t('دالة الخادم تعمل') + ' — ' + t('الدور') + ': ' + (L.ROLE_NAMES[body.role] || body.role));
    } catch (e) {
      UI.modal({ title: t('اختبار دالة إنشاء المستخدمين'), icon: 'stethoscope', size: 'sm', body: `<div class="alert bad"><i class="fas fa-triangle-exclamation"></i>${esc(e.message || String(e))}</div><p class="muted" style="font-size:.86rem">${t('إن ظهرت رسالة الجلسة أو non-2xx فالدالة غير منشورة على Supabase. انشرها بأمر واحد:')}</p><pre class="mono" style="direction:ltr;text-align:left;background:var(--hover);padding:10px;border-radius:10px">supabase functions deploy create-staff</pre>`, buttons: [{ t: 'إغلاق' }] });
    }
  };

  SP.newUser = () => UI.formModal({ title: 'مستخدم جديد', icon: 'user-plus', size: 'lg', bottom: userPermPanel(), onOpen: (el) => wirePerms(el, null),
    top: `<div class="alert info mb" style="font-size:.84rem"><i class="fas fa-circle-info"></i>${t('يمكن الدخول باسم المستخدم فقط (بدون بريد)، أو بالبريد الإلكتروني. اسم المستخدم أحرف إنجليزية صغيرة وأرقام.')}</div>`,
    fields: [{ k: 'username', t: 'اسم المستخدم', ltr: true, hint: 'مثال: ahmed.sales' }, { k: 'email', t: 'البريد الإلكتروني (اختياري)', type: 'email' }, { k: 'password', t: 'كلمة المرور المؤقتة', req: true, ltr: true }].concat(uFields), values: { role: 'employee', password: Math.random().toString(36).slice(2, 10) },
    save: async (v, el) => {
      if (el && el._perms) v.permissions = el._perms();
      const username = String(v.username || '').trim().toLowerCase(); const email = String(v.email || '').trim().toLowerCase(); const pw = v.password; delete v.email; delete v.password; delete v.username;
      if (!username && !email) throw new Error(t('أدخل اسم مستخدم أو بريداً إلكترونياً'));
      if (username && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) throw new Error(t('اسم المستخدم: أحرف إنجليزية صغيرة وأرقام (3-30)'));
      if (username && DB.all('users_profiles').some((u) => (u.username || '').toLowerCase() === username)) throw new Error(t('اسم المستخدم مستخدم مسبقاً'));
      if (String(pw).length < 6) throw new Error(t('كلمة المرور قصيرة'));
      await DB.createUser({ email, username, password: pw, profile: Object.assign(v, { email: email || null, username: username || null }) });
      UI.toast('تم إنشاء المستخدم'); L.audit('create', 'users_profiles', null, { username, email });
    } });
  SP.userPassword = (id) => UI.formModal({ title: 'تغيير كلمة مرور المستخدم', icon: 'key', size: 'sm', fields: [{ k: 'p', t: 'كلمة المرور الجديدة', req: true, ltr: true, full: true }], values: { p: Math.random().toString(36).slice(2, 10) },
    save: async (v) => {
      if (String(v.p).length < 6) throw new Error(t('كلمة المرور قصيرة')); const u = DB.get('users_profiles', id);
      if (DB.mode === 'demo') { const M = DB.demoMaster(); const a = M.auth.find((x) => x.id === u.user_id); if (a) a.password = v.p; DB.demoInit(M); }
      else { const { data, error } = await DB.client().functions.invoke('create-staff', { body: { action: 'set_password', profile_id: id, password: v.p } }); if (error || (data && data.error)) throw new Error((data && data.error) || error.message); }
      L.audit('update', 'users_profiles', id, { password: true }); UI.toast('تم تغيير كلمة المرور');
    } });

  // ================= مصفوفة الصلاحيات القابلة للتعديل =================
  // settings.role_perms  : { pageKey: [roles] }  ← ما يظهر في القائمة لكل دور
  // settings.role_grants : { role: [roles] }     ← صلاحيات البيانات المقابلة في قاعدة البيانات (RLS)
  const EDIT_ROLES = ['branch_manager', 'accountant', 'warehouse', 'sales_rep', 'driver', 'cashier', 'employee'];
  SP.permsMatrix = () => {
    const R = L.ROLE_NAMES; const s = DB.settings(); const rp = s.role_perms || {};
    const rows = SP.GROUPS.map(([g, gl]) => {
      const ks = SP.order.filter((k) => SP.pages[k].g === g && !SP.pages[k].hidden); if (!ks.length) return '';
      return `<tr class="g"><td colspan="${EDIT_ROLES.length + 2}">${esc(t(gl))}</td></tr>` + ks.map((k) => {
        const p = SP.pages[k]; const cur = rp[k] || p.roles; const locked = !p.roles.length && !rp[k] && ['users', 'audit'].includes(k);
        return `<tr><td><i class="fas fa-${p.i} faint"></i> ${esc(t(p.t))}</td><td class="c">${UI.badge(t('دائماً'), 'gold')}</td>${EDIT_ROLES.map((r) => `<td class="c"><label class="sw"><input type="checkbox" data-pk="${k}" data-r="${r}" ${cur.includes(r) ? 'checked' : ''} ${locked ? 'disabled' : ''}><span></span></label></td>`).join('')}</tr>`;
      }).join('');
    }).join('');
    return `<div class="card"><div class="row mb"><div style="flex:1"><h3 style="margin:0"><i class="fas fa-table-cells"></i>${t('مصفوفة الصلاحيات حسب الدور')}</h3><div class="faint" style="font-size:.82rem">${t('فعّل أو أوقف وصول كل دور لكل صفحة. المالك والمدير العام لديهم كل الصلاحيات دائماً. منح صفحة لدور يمنحه أيضاً صلاحية البيانات اللازمة لها.')}</div></div>
      <button class="btn" onclick="SP.permsReset()"><i class="fas fa-arrow-rotate-left"></i>${t('استعادة الافتراضي')}</button><button class="btn pri" onclick="SP.permsSave()"><i class="fas fa-check"></i>${t('حفظ المصفوفة')}</button></div>
      <div class="perm-grid tbl-wrap"><table class="tbl" id="permT" data-title="${esc(t('مصفوفة الصلاحيات'))}"><thead><tr><th>${t('الصفحة')}</th><th class="c">${t('المالك / المدير العام')}</th>${EDIT_ROLES.map((r) => `<th class="c" style="font-size:.74rem">${esc(t(R[r]))}<br><button class="btn xs no-print" type="button" onclick="SP.permsCol('${r}')" title="${esc(t('تحديد الكل'))}"><i class="fas fa-check-double"></i></button></th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };
  SP.permsCol = (r) => { const xs = [...document.querySelectorAll(`#permT input[data-r="${r}"]:not(:disabled)`)]; const all = xs.every((x) => x.checked); xs.forEach((x) => (x.checked = !all)); };
  SP.permsSave = async () => {
    try {
      const rp = {}; const grants = {};
      document.querySelectorAll('#permT input[data-pk]').forEach((x) => { const k = x.dataset.pk; rp[k] = rp[k] || []; if (x.checked) rp[k].push(x.dataset.r); });
      Object.entries(rp).forEach(([k, roles]) => {
        const def = SP.pages[k].roles;
        roles.filter((r) => !def.includes(r)).forEach((r) => {
          // أقل دور افتراضي كافٍ لبيانات هذه الصفحة (يفضّل غير المدير)
          const base = def.find((d) => d !== 'branch_manager') || def[0]; if (!base || base === r) return;
          grants[r] = grants[r] || []; if (!grants[r].includes(base)) grants[r].push(base);
        });
      });
      // حذف ما يطابق الافتراضي لتقليل الحجم
      Object.keys(rp).forEach((k) => { const a = rp[k].slice().sort().join(','); const b = SP.pages[k].roles.filter((r) => EDIT_ROLES.includes(r)).sort().join(','); if (a === b) delete rp[k]; });
      await DB.saveSettings({ role_perms: rp, role_grants: grants }); L.audit('update', 'settings', null, { role_perms: Object.keys(rp).length });
      UI.toast('تم حفظ مصفوفة الصلاحيات'); SP.render();
    } catch (e) { UI.err(e); }
  };
  SP.permsReset = async () => { if (!(await UI.confirm(t('استعادة الصلاحيات الافتراضية لكل الأدوار؟')))) return; await DB.saveSettings({ role_perms: {}, role_grants: {} }); UI.toast('تم'); SP.render(); };

  // ================= النسخ الاحتياطي التلقائي والتهيئة =================
  const BK_KEY = () => 'sp_last_backup_' + ((DB.company || {}).id || '');
  SP.backupMode = () => { try { return localStorage.getItem('sp_backup_mode') || 'close'; } catch (e) { return 'close'; } };
  SP.backupDue = (when) => {
    const m = SP.backupMode(); if (m === 'off') return false;
    const last = +localStorage.getItem(BK_KEY()) || 0; const age = Date.now() - last;
    if (m === 'close') return when === 'close';
    if (m === 'daily') return age > 864e5; if (m === 'weekly') return age > 6048e5; return false;
  };
  // تهيئة على 3 خطوات: نسخة إجبارية ← اختيار ما يُحتفظ به ← كتابة FORMAT
  SP.factoryReset = () => {
    if (!L.isAdmin()) return UI.toast(t('التهيئة متاحة لمالك الحساب والمدير العام فقط'), 'bad');
    let step = 1; let backed = false;
    const m = UI.modal({ title: t('تهيئة البيانات (فورمات)'), icon: 'triangle-exclamation', size: 'md', sticky: true, body: '<div id="frB"></div>', buttons: [{ t: 'إلغاء' }] });
    const B = m.el.querySelector('#frB');
    const draw = () => {
      const steps = `<div class="steps"><span class="${step === 1 ? 'on' : ''}">1. ${t('نسخة احتياطية')}</span><span class="${step === 2 ? 'on' : ''}">2. ${t('ما يُحتفظ به')}</span><span class="${step === 3 ? 'on' : ''}">3. ${t('التأكيد')}</span></div>`;
      if (step === 1) B.innerHTML = steps + `<div class="alert warn"><i class="fas fa-shield-halved"></i>${t('يجب تنزيل نسخة احتياطية كاملة قبل التهيئة. احتفظ بالملف في مكان آمن.')}</div><div class="row mt"><button class="btn pri" id="frBk"><i class="fas fa-download"></i>${t('تنزيل النسخة الاحتياطية')}</button><span style="flex:1"></span><button class="btn" id="frN" ${backed ? '' : 'disabled'}>${t('التالي')}<i class="fas fa-arrow-left"></i></button></div>`;
      if (step === 2) B.innerHTML = steps + `<div class="fld"><label class="sw"><input type="checkbox" id="frStaff" checked><span></span></label> ${t('الاحتفاظ بالموظفين والسائقين والمركبات وحسابات المستخدمين')}</div>
        <div class="fld"><label class="sw"><input type="checkbox" id="frSet" checked><span></span></label> ${t('الاحتفاظ بالإعدادات والفروع والمستودعات والأقسام والتصنيفات')}</div>
        <p class="faint" style="font-size:.8rem">${t('دليل الحسابات وسجل التدقيق والنسخ الاحتياطية تبقى دائماً.')}</p><div class="row mt"><button class="btn" id="frP"><i class="fas fa-arrow-right"></i>${t('السابق')}</button><span style="flex:1"></span><button class="btn" id="frN">${t('التالي')}<i class="fas fa-arrow-left"></i></button></div>`;
      if (step === 3) B.innerHTML = steps + `<div class="alert bad"><i class="fas fa-triangle-exclamation"></i>${t('لا يمكن التراجع عن هذه العملية إلا بالاستعادة من النسخة الاحتياطية.')}</div><div class="fld mt"><label>${t('اكتب FORMAT للتأكيد')}</label><input class="in ltr" id="frT" autocomplete="off"></div><div class="row mt"><button class="btn" id="frP"><i class="fas fa-arrow-right"></i>${t('السابق')}</button><span style="flex:1"></span><button class="btn bad" id="frGo" disabled><i class="fas fa-eraser"></i>${t('تهيئة الآن')}</button></div>`;
      const q = (id) => B.querySelector(id);
      if (q('#frBk')) q('#frBk').onclick = async () => { try { await SP.doBackup(); backed = true; draw(); } catch (e) { UI.err(e); } };
      if (q('#frN')) q('#frN').onclick = () => { if (step === 2) { m.keepStaff = q('#frStaff').checked; m.keepSet = q('#frSet').checked; } step++; draw(); };
      if (q('#frP')) q('#frP').onclick = () => { step--; draw(); };
      if (q('#frT')) q('#frT').oninput = (e) => (q('#frGo').disabled = e.target.value.trim() !== 'FORMAT');
      if (q('#frGo')) q('#frGo').onclick = async (e) => { e.target.disabled = true; try { const r = await DB.factoryReset(m.keepStaff !== false, m.keepSet !== false); m.close(); UI.toast(t('تمت التهيئة') + ' — ' + (r && r.tables) + ' ' + t('جدول')); SP.go('dashboard'); } catch (er) { UI.err(er); e.target.disabled = false; } };
    };
    draw();
  };

  // ================= النسخ الاحتياطي =================
  SP.page('backup', { t: 'النسخ الاحتياطي', i: 'cloud-arrow-down', g: 'sys', roles: ['accountant'],
    render() {
      const counts = {}; SP_SCHEMA.TABLES.forEach((x) => (counts[x] = DB.all(x).length)); const total = U.sum(Object.values(counts), (x) => x); const admin = L.isAdmin();
      return SP.head('النسخ الاحتياطي', 'cloud-arrow-down', '', { noExport: true }) +
        UI.kpis([{ t: 'عدد الجداول', i: 'table', v: SP_SCHEMA.TABLES.length }, { t: 'إجمالي السجلات', i: 'database', v: U.int(total) }, { t: 'آخر نسخة', i: 'clock-rotate-left', v: (() => { const b = DB.all('backups').sort((a, c) => (c.created_at > a.created_at ? 1 : -1))[0]; return b ? U.fdt(b.created_at) : '—'; })() }, { t: 'وضع التشغيل', i: 'server', v: 'Supabase' }]) +
        `<div class="g g3"><div class="card"><h3><i class="fas fa-download"></i>${t('تصدير نسخة كاملة')}</h3><p class="muted" style="font-size:.86rem">${t('ملف JSON واحد يحتوي بيانات الشركة وإعداداتها وكل الجداول')} (${SP_SCHEMA.TABLES.length}).</p>
          <div class="fld"><label>${t('تذكير النسخ الاحتياطي')}</label><select class="in" data-nosearch onchange="localStorage.setItem('sp_backup_mode',this.value);UI.toast('تم الحفظ')">${[['close', 'عند الخروج من النظام'], ['daily', 'يومياً'], ['weekly', 'أسبوعياً'], ['off', 'إيقاف التذكير']].map(([k, l]) => `<option value="${k}" ${SP.backupMode() === k ? 'selected' : ''}>${esc(t(l))}</option>`).join('')}</select></div>
          <p class="faint" style="font-size:.82rem">${t('آخر نسخة من هذا الجهاز')}: <b class="num">${(() => { const l = +localStorage.getItem(BK_KEY()) || 0; return l ? U.fdt(new Date(l).toISOString()) : '—'; })()}</b></p>
          <button class="btn pri" onclick="SP.doBackup()"><i class="fas fa-file-export"></i>${t('تنزيل النسخة الاحتياطية')}</button></div>
        <div class="card"><h3><i class="fas fa-upload"></i>${t('استعادة من نسخة')}</h3><p class="muted" style="font-size:.86rem">${t('الاستعادة تستبدل كل بيانات الشركة الحالية بمحتوى الملف.')} ${t('حسابات المستخدمين لا تتغير.')}</p>${admin ? `<label class="btn bad"><i class="fas fa-file-import"></i>${t('اختيار ملف واستعادة')}<input type="file" accept=".json,application/json" class="hide" onchange="SP.doRestore(this)"></label>` : `<p class="faint" style="font-size:.82rem">${t('الاستعادة متاحة لمالك الحساب والمدير العام فقط')}</p>`}<div id="rsP" class="mt"></div></div>
        ${admin ? `<div class="card"><h3><i class="fas fa-eraser"></i>${t('تهيئة البيانات (فورمات)')}</h3><p class="muted" style="font-size:.86rem">${t('تحذف كل الحركات والمستندات (المبيعات والمخزون والقيود والرواتب...) وتعيد الحساب كأنه جديد. يتم أخذ نسخة احتياطية إجبارية أولاً.')}</p><button class="btn bad" onclick="SP.factoryReset()"><i class="fas fa-triangle-exclamation"></i>${t('بدء التهيئة')}</button></div>` : ''}</div>
        <div class="card"><h3><i class="fas fa-clock-rotate-left"></i>${t('سجل النسخ')}</h3>${UI.table([{ t: 'التاريخ', f: (b) => U.fdt(b.created_at) }, { t: 'النوع', f: (b) => esc(t(b.kind === 'restore' ? 'استعادة' : 'تصدير')) }, { t: 'الحجم', n: 1, f: (b) => (b.size / 1024).toFixed(0) + ' KB' }, { t: 'السجلات', n: 1, f: (b) => U.int(U.sum(Object.values(b.counts || {}), (x) => x)) }, { t: 'بواسطة', f: (b) => esc(L.userName(b.created_by)) }, { t: 'ملاحظة', k: 'note' }], DB.all('backups').sort((a, b) => (b.created_at > a.created_at ? 1 : -1)), { empty: 'لا توجد نسخ بعد', mascot: false })}</div>
        <div class="card"><h3><i class="fas fa-list-check"></i>${t('محتوى النسخة')}</h3><div class="row" style="gap:6px">${SP_SCHEMA.TABLES.map((x) => `<span class="chip">${esc(t(TN[x] || x))} <b class="num">${counts[x]}</b></span>`).join('')}</div></div>`;
    } });
  SP.doBackup = async () => {
    const tables = {}; SP_SCHEMA.TABLES.forEach((x) => (tables[x] = DB.all(x))); const counts = {}; Object.entries(tables).forEach(([k, v]) => (counts[k] = v.length));
    const data = { app: 'Shamelah Pro ERP', version: (window.SP_CONFIG || {}).APP_VERSION || '1.1.0', exported_at: new Date().toISOString(), company: DB.company, tables };
    const txt = JSON.stringify(data); U.download(`shamelah-backup-${(DB.company || {}).slug || 'company'}-${U.today()}.json`, txt, 'application/json');
    try { localStorage.setItem(BK_KEY(), String(Date.now())); } catch (e) {}
    await DB.insert('backups', { kind: 'export', size: txt.length, counts, note: '' }); L.audit('backup', 'backups'); UI.toast('تم تنزيل النسخة الاحتياطية');
  };
  SP.doRestore = async (inp) => {
    const f = inp.files[0]; inp.value = ''; if (!f) return;
    if (!L.isAdmin()) return UI.toast(t('الاستعادة متاحة لمالك الحساب والمدير العام فقط'), 'bad');
    const P = document.getElementById('rsP'); const prog = (m, k) => { if (P) P.innerHTML = `<div class="alert ${k || 'info'}"><i class="fas fa-${k === 'bad' ? 'triangle-exclamation' : k === 'ok' ? 'check' : 'spinner fa-spin'}"></i>${esc(m)}</div>`; };
    try {
      let d; try { d = JSON.parse(await f.text()); } catch (e) { throw new Error(t('ملف غير صالح')); }
      if (!d || typeof d.tables !== 'object' || Array.isArray(d.tables)) throw new Error(t('ملف غير صالح'));
      const tables = {}; SP_SCHEMA.TABLES.forEach((x) => { if (!['backups', 'audit_logs', 'users_profiles'].includes(x) && Array.isArray(d.tables[x])) tables[x] = d.tables[x]; });
      const n = U.sum(Object.values(tables), (x) => x.length); if (!n) throw new Error(t('الملف لا يحتوي بيانات'));
      if (!(await UI.confirm(t('سيتم استبدال كل البيانات الحالية بـ') + ' ' + U.int(n) + ' ' + t('سجل. متابعة؟'), { danger: true, ok: t('استعادة') }))) return;
      prog(t('جارٍ الاستعادة...'));
      await DB.replaceAll(tables);
      if (d.company && d.company.settings && typeof d.company.settings === 'object') { const keep = DB.settings(); await DB.updateCompany({ settings: Object.assign({}, d.company.settings, { role_perms: keep.role_perms || d.company.settings.role_perms, role_grants: keep.role_grants || d.company.settings.role_grants }) }); }
      const counts = {}; Object.entries(tables).forEach(([k, v]) => (counts[k] = v.length)); await DB.insert('backups', { kind: 'restore', size: f.size, counts, note: f.name }); L.audit('restore', 'backups');
      UI.toast(t('تمت الاستعادة') + ' — ' + U.int(n) + ' ' + t('سجل')); SP.render();
    } catch (e) { prog(e.message || String(e), 'bad'); UI.err(e); }
  };

  // ================= سجل التدقيق =================
  SP.page('audit', { t: 'سجل التدقيق', i: 'clipboard-list', g: 'sys', roles: [],
    render() {
      const st = SP.state('audit', { from: U.addDays(U.today(), -30), to: U.today(), u: '', tb: '' });
      let rs = DB.all('audit_logs').filter((a) => U.inRange(a.at || a.created_at, st.from, st.to)).sort((a, b) => ((b.at || b.created_at) > (a.at || a.created_at) ? 1 : -1)); if (st.u) rs = rs.filter((a) => a.user_id === st.u); if (st.tb) rs = rs.filter((a) => a.table_name === st.tb);
      const AC = { create: 'إنشاء', update: 'تعديل', delete: 'حذف', void: 'إلغاء', login: 'دخول', logout: 'خروج', load: 'تحميل', receive: 'استلام', approve: 'اعتماد', backup: 'نسخ احتياطي', restore: 'استعادة' };
      return SP.head('سجل التدقيق', 'clipboard-list', `${SP.rangePicker('audit', st)}<select class="in" style="width:auto" onchange="SP.set('audit',{u:this.value})"><option value="">${t('كل المستخدمين')}</option>${DB.all('users_profiles').map((u) => `<option value="${u.user_id}" ${st.u === u.user_id ? 'selected' : ''}>${esc(u.full_name)}</option>`).join('')}</select><select class="in" style="width:auto" onchange="SP.set('audit',{tb:this.value})"><option value="">${t('كل الجداول')}</option>${[...new Set(DB.all('audit_logs').map((a) => a.table_name))].map((x) => `<option value="${x}" ${st.tb === x ? 'selected' : ''}>${esc(t(TN[x] || x))}</option>`).join('')}</select>`) +
        `<div class="card export-area">${UI.table([{ t: 'الوقت', f: (a) => U.fdt(a.at || a.created_at) }, { t: 'المستخدم', f: (a) => esc(L.userName(a.user_id)) }, { t: 'العملية', f: (a) => UI.badge(t(AC[a.action] || a.action), a.action === 'delete' || a.action === 'void' ? 'bad' : a.action === 'create' ? 'ok' : 'info') }, { t: 'الجدول', f: (a) => esc(t(TN[a.table_name] || a.table_name || '')) }, { t: 'التفاصيل', f: (a) => `<span class="mono faint" style="font-size:.72rem">${esc(JSON.stringify(a.details || {}).slice(0, 120))}</span>` }], rs, { title: t('سجل التدقيق'), empty: 'لا توجد عمليات في هذه الفترة', limit: 500 })}</div>`;
    } });
})();

// ================= دليل الاستخدام داخل البرنامج (نفس محتوى data/guide-<lang>.json) =================
(function () {
  const U = SPUtil; const t = (s) => (window.SPI18n ? SPI18n.t(s) : s); const esc = (s) => U.esc(s);
  const G = {};
  const load = () => { const lg = ['ar', 'en', 'tr'].includes(SPI18n.lang) ? SPI18n.lang : 'en'; if (G[lg]) return G[lg]; const f = 'data/guide-' + lg + '.json';
    G[lg] = (window.FG && FG.getText ? FG.getText(f) : fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })).then((x) => JSON.parse(x)).catch((e) => { delete G[lg]; throw e; }); return G[lg]; };
  const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ı/g, 'i').replace(/İ/g, 'i');
  // القسم المناسب للصفحة الحالية
  SP.openGuide = () => { const cur = SP.cur === 'guide' ? '' : SP.cur; const q = SP.q || {}; SP.go('guide', cur === 'tool' && q.id ? { s: q.id } : cur ? { p: cur } : {}); };
  SP.page('guide', { t: 'دليل الاستخدام', i: 'book-open', g: 'sys', hidden: true,
    render(el, q) {
      return SP.head('دليل الاستخدام', 'book-open', `<a class="btn" href="${SPI18n.lang === 'ar' ? 'guide.html' : SPI18n.lang === 'tr' ? 'guidetr.html' : 'guideen.html'}" target="_blank" rel="noopener"><i class="fas fa-print"></i>${t('نسخة للطباعة')}</a>`, { sub: esc(t('شرح كامل لاستخدام الشاملة برو: كل أقسام البرنامج ثم كل الأدوات')), noExport: true, noFilter: true }) +
        `<div class="card mb"><div class="row" style="gap:8px"><div style="flex:1;min-width:220px"><input class="in" id="gdQ" placeholder="${U.attr(t('ابحث في الدليل'))}" autocomplete="off"></div><button class="btn" id="gdAll"><i class="fas fa-angles-down"></i>${t('فتح الكل')}</button><button class="btn" id="gdNone"><i class="fas fa-angles-up"></i>${t('طي الكل')}</button></div></div><style>.gd-body ul,.gd-body ol{padding-inline-start:24px;margin:6px 0}.gd-body h3,.gd-body h4{margin:12px 0 6px}.gd-item{scroll-margin-top:96px}.gd-body table{width:100%;border-collapse:collapse}.gd-body td,.gd-body th{border:1px solid var(--line);padding:6px}</style><div id="gdL"><div class="card"><i class="fas fa-circle-notch fa-spin"></i> ${t('جارٍ تحميل الدليل...')}</div></div>`;
    },
    after(el, q) {
      const box = el.querySelector('#gdL'); const inp = el.querySelector('#gdQ');
      load().then((arr) => {
        const items = arr.map((x) => Object.assign({ _n: norm(x.name), _t: norm(String(x.content).replace(/<[^>]+>/g, ' ')), kind: x.kind || (/^tool\d+$/.test(x.tool) ? 'tool' : 'erp') }, x));
        const target = q.s || (q.p && (items.find((x) => (x.pages || []).includes(q.p)) || {}).tool) || '';
        const draw = (f) => {
          const k = norm(f.trim()); const list = items.filter((x) => !k || x._n.includes(k) || x._t.includes(k)); let last = ''; let i = 0;
          box.innerHTML = list.length ? list.map((x) => {
            let h = ''; if (x.kind !== last) { last = x.kind; i = 0; h = `<div class="gd-grp" style="margin:18px 4px 10px;font-weight:800;font-size:1.05rem;color:var(--accent-text)"><i class="fas fa-${x.kind === 'erp' ? 'book-open' : 'toolbox'}"></i> ${t(x.kind === 'erp' ? 'أقسام البرنامج' : 'الأدوات الإدارية والمالية')}</div>`; } i++;
            const open = x.tool === target || (k && list.length <= 3) || (!k && !target && i === 1 && x.kind === 'erp');
            const link = x.kind === 'tool' ? (SP.can('tool') ? `<button class="btn xs pri" onclick="SP.go('tool',{id:'${x.tool}'})"><i class="fas fa-arrow-up-right-from-square"></i>${t('افتح الأداة')}</button>` : '') : (x.pages || []).filter((p) => SP.pages[p] && !SP.pages[p].hidden && SP.can(p)).map((p) => `<button class="btn xs" onclick="SP.go('${p}')"><i class="fas fa-${SP.pages[p].i}"></i>${esc(t(SP.pages[p].t))}</button>`).join('');
            return h + `<details class="card gd-item" id="gd-${x.tool}" ${open ? 'open' : ''} style="margin-bottom:10px"><summary style="cursor:pointer;font-weight:700;font-size:1rem;display:flex;gap:10px;align-items:center"><span class="chip num">${x.kind === 'tool' ? x.tool.replace('tool', '') : i}</span><i class="fas ${esc(x.icon || 'fa-circle-info')}" style="color:var(--accent-text)"></i><span data-nt>${esc(x.name)}</span></summary><div class="gd-body" data-nt style="margin-top:10px;line-height:1.9">${x.content}</div>${link ? `<div class="row mt" style="gap:6px">${link}</div>` : ''}</details>`;
          }).join('') : `<div class="card"><div class="alert info"><i class="fas fa-circle-info"></i>${t('لا توجد نتائج مطابقة')}</div></div>`;
        };
        draw(''); inp.oninput = U.debounce(() => draw(inp.value), 200);
        el.querySelector('#gdAll').onclick = () => box.querySelectorAll('details').forEach((d) => (d.open = true));
        el.querySelector('#gdNone').onclick = () => box.querySelectorAll('details').forEach((d) => (d.open = false));
        if (target) setTimeout(() => { const d = document.getElementById('gd-' + target); if (d) d.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);
      }).catch(() => { box.innerHTML = `<div class="card"><div class="alert bad"><i class="fas fa-triangle-exclamation"></i>${t('تعذّر تحميل الدليل. تحقق من الاتصال وأعد المحاولة.')}</div></div>`; });
    } });
})();
