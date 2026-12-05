/* Shamelah Pro — الرئيسية: لوحة التحكم، لوحة المدير (ضغطة زر واحدة)، المراسلات الداخلية، الإشعارات */
(function () {
  const U = SPUtil, esc = U.esc;
  // تقييد البيانات حسب الدور (في Supabase تقوم سياسات RLS بنفس الدور)
  SP.scope = (rows, kind) => {
    const r = L.role(); const me = L.myEmp(); const uid = DB.user.id;
    if (r === 'sales_rep') return rows.filter((x) => x.rep_id === me || x.created_by === uid || (kind === 'payments' && x.collected_by === uid));
    if (r === 'cashier' && DB.profile.pos_id && kind !== 'customers') return rows.filter((x) => !('pos_id' in x) || x.pos_id === DB.profile.pos_id || x.created_by === uid);
    if (r === 'driver') { const drv = L.myDriver(); const ds = new Set(DB.all('deliveries').filter((d) => drv && d.driver_id === drv.id).map((d) => d.id)); return rows.filter((x) => ds.has(x.delivery_id) || x.created_by === uid); }
    return rows;
  };
  const days = (n) => { const a = []; for (let i = n - 1; i >= 0; i--) a.push(U.addDays(U.today(), -i)); return a; };

  // ======================= لوحة التحكم =======================
  SP.page('dashboard', { t: 'لوحة التحكم', i: 'gauge-high', g: 'main',
    render() {
      const r = L.role();
      if (r === 'sales_rep') return repDash();
      if (r === 'employee') return empDash();
      const m = U.month(), today = U.today();
      const inv = DB.all('invoices').filter((i) => i.status !== 'void');
      const net = (i) => (i.kind === 'return' ? -1 : 1) * (i.total - i.vat - (+i.delivery_fee || 0));
      const tdy = U.sum(inv.filter((i) => U.dkey(i.date) === today), net);
      const ms = U.sum(inv.filter((i) => U.month(i.date) === m), net);
      const pms = U.sum(inv.filter((i) => U.month(i.date) === U.prevMonth(m) && U.dkey(i.date).slice(8) <= today.slice(8)), net);
      const coll = U.sum(DB.all('payments').filter((p) => p.direction === 'in' && U.month(p.date) === m), 'amount');
      const ar = U.sum(DB.all('customers'), (c) => Math.max(0, L.custBalance(c.id)));
      const open = DB.all('sales_orders').filter((o) => ['new', 'confirmed', 'picking', 'ready', 'assigned'].includes(o.status));
      const outD = DB.all('deliveries').filter((d) => ['loaded', 'out'].includes(d.status));
      const low = L.lowStock(); const pl = L.pnl(U.monthStart(m), U.monthEnd(m));
      const growth = pms ? ((ms - pms) / pms) * 100 : 0;
      const k = UI.kpis([
        { t: 'مبيعات اليوم', i: 'sun', v: U.money(tdy), go: "SP.go('invoices')" },
        { t: 'مبيعات الشهر (صافي)', i: 'chart-line', v: U.money(ms), s: (growth >= 0 ? '+' : '') + U.pct(growth) + ' ' + t('مقارنة بنفس الفترة من الشهر السابق'), tone: growth >= 0 ? 'ok' : 'bad' },
        { t: 'التحصيلات هذا الشهر', i: 'hand-holding-dollar', v: U.money(coll) },
        { t: 'ذمم العملاء', i: 'file-invoice-dollar', v: U.money(ar), go: "SP.go('statements',{tab:'aging'})" },
        { t: 'صافي ربح الشهر', i: 'sack-dollar', v: U.money(pl.net), tone: pl.net >= 0 ? 'ok' : 'bad', s: t('هامش إجمالي') + ' ' + U.pct(pl.gm) },
        { t: 'قيمة المخزون', i: 'boxes-stacked', v: U.money(L.stockValue()), go: "SP.go('stock')" },
        { t: 'طلبات مفتوحة', i: 'cart-flatbed', v: open.length, go: "SP.go('orders')" },
        { t: 'شحنات في الطريق', i: 'truck-fast', v: outD.length, go: "SP.go('shipments')" },
        { t: 'أصناف تحت الحد', i: 'triangle-exclamation', v: low.length, tone: low.length ? 'warn' : 'ok', go: "SP.go('stock',{tab:'low'})" }
      ]);
      const reps = L.reps().map((e) => L.repMonth(e, m));
      const bud = L.budgetStatus(m).filter((b) => b.state !== 'ok');
      const top = {}; inv.filter((i) => U.month(i.date) === m && i.kind === 'sale').forEach((i) => i.lines.forEach((l) => { top[l.product_id] = top[l.product_id] || { name: l.name, q: 0, v: 0 }; top[l.product_id].q += +l.qty; top[l.product_id].v += l.qty * l.price; }));
      const topL = Object.values(top).sort((a, b) => b.v - a.v).slice(0, 8);
      const recent = DB.all('sales_orders').sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 8);
      return SP.head('لوحة التحكم', 'gauge-high', `<span class="faint" style="font-size:.84rem">${esc(U.fmonth(m))}</span>`) + `<div class="export-area">${k}
      <div class="g g2"><div class="card"><h3><i class="fas fa-chart-area"></i>${t('المبيعات والتحصيلات — آخر 30 يوماً')}</h3><div style="height:260px"><canvas id="cSales"></canvas></div></div>
      <div class="card"><h3><i class="fas fa-chart-pie"></i>${t('المبيعات حسب القناة هذا الشهر')}</h3><div style="height:260px"><canvas id="cCh"></canvas></div></div></div>
      <div class="g g2 mt"><div class="card"><h3><i class="fas fa-bullseye"></i>${t('تحقيق أهداف المناديب')}<span class="sp"></span><button class="btn xs" onclick="SP.go('targets')">${t('التفاصيل')}</button></h3>
        ${reps.length ? reps.map((x) => `<div class="list-item"><div class="avatar">${esc(U.initials(x.emp.full_name))}</div><div style="flex:1"><b data-nt>${esc(x.emp.full_name)}</b><div class="row" style="font-size:.78rem"><span class="faint">${t('هامش محقق')} ${U.money(x.contribution)} / ${U.money(x.cmGoal)}</span></div>${UI.bar(x.ach)}</div><b class="num">${U.pct(x.ach, 0)}</b></div>`).join('') : UI.empty('لا يوجد مناديب مبيعات')}</div>
      <div class="card"><h3><i class="fas fa-ranking-star"></i>${t('الأصناف الأكثر مبيعاً هذا الشهر')}</h3>${UI.table([{ t: 'الصنف', f: (x) => `<span data-nt>${esc(x.name)}</span>` }, { t: 'الكمية', n: 1, f: (x) => U.int(x.q) }, { t: 'القيمة', n: 1, f: (x) => U.money(x.v) }], topL, { title: t('الأصناف الأكثر مبيعاً') })}</div></div>
      ${bud.length ? `<div class="card mt"><h3><i class="fas fa-scale-unbalanced"></i>${t('تنبيهات الموازنات')}</h3>${bud.map((b) => `<div class="alert ${b.state === 'over' ? 'bad' : 'warn'} mb"><i class="fas fa-triangle-exclamation"></i>${esc(L.nm('departments', b.department_id))} — ${t('المصروف')} ${U.money(b.actual)} ${t('من')} ${U.money(b.amount)} (${U.pct(b.pct, 0)})</div>`).join('')}</div>` : ''}
      <div class="card mt"><h3><i class="fas fa-clock-rotate-left"></i>${t('آخر الطلبات')}<span class="sp"></span><button class="btn xs" onclick="SP.go('orders')">${t('كل الطلبات')}</button></h3>${SP.ordersTable ? SP.ordersTable(recent) : ''}</div></div>`;
    },
    after() {
      if (['sales_rep', 'employee'].includes(L.role())) return SP.repDashAfter && L.role() === 'sales_rep' ? SP.repDashAfter() : null;
      const ds = days(30); const inv = DB.all('invoices').filter((i) => i.status !== 'void'); const pay = DB.all('payments').filter((p) => p.direction === 'in');
      const by = U.group(inv, (i) => U.dkey(i.date)); const pb = U.group(pay, (p) => U.dkey(p.date));
      UI.chart('cSales', { type: 'line', data: { labels: ds.map((d) => d.slice(5)), datasets: [
        { label: t('المبيعات'), data: ds.map((d) => U.r2(U.sum(by[d] || [], (i) => (i.kind === 'return' ? -1 : 1) * (i.total - i.vat)))), borderColor: '#cfa776', backgroundColor: 'rgba(207,167,118,.15)', fill: true, tension: 0.35 },
        { label: t('التحصيلات'), data: ds.map((d) => U.r2(U.sum(pb[d] || [], 'amount'))), borderColor: '#60a5fa', tension: 0.35 }] } });
      const m = U.month(); const ch = { rep: 0, pos: 0, store: 0, manual: 0 };
      DB.all('sales_orders').filter((o) => U.month(o.date) === m && !['cancelled', 'rejected'].includes(o.status)).forEach((o) => (ch[o.source in ch ? o.source : 'manual'] += +o.total));
      UI.chart('cCh', { type: 'doughnut', data: { labels: [t('المناديب'), t('صالات ونقاط البيع'), t('المتجر الإلكتروني'), t('أخرى')], datasets: [{ data: [ch.rep, ch.pos, ch.store, ch.manual].map(U.r2), backgroundColor: UI.palette }] }, options: { cutout: '62%' } });
    } });

  function repDash() {
    const emp = L.emp(L.myEmp()); if (!emp) return SP.head('لوحة التحكم', 'gauge-high') + UI.empty('لم يتم ربط حسابك بملف موظف بعد');
    const x = L.repMonth(emp, U.month());
    const quotes = DB.all('quotes').filter((q) => q.rep_id === emp.id).sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 6);
    return SP.head('لوحتي', 'gauge-high') + `<div class="export-area">
      ${UI.kpis([{ t: 'هامش المساهمة المطلوب', i: 'bullseye', v: U.money(x.cmGoal), s: t(x.basis === 'breakeven' ? 'حسب نقطة التعادل (التكاليف الثابتة)' : x.basis === 'manual' ? 'هدف محدد يدوياً' : 'الراتب الكامل × ' + x.mult) },
        { t: 'الهامش المحقق', i: 'chart-line', v: U.money(x.contribution), tone: x.ach >= 100 ? 'ok' : '' }, { t: 'نسبة تحقيق الهامش', i: 'percent', v: U.pct(x.ach, 0), tone: x.ach >= 100 ? 'ok' : x.ach < 50 ? 'warn' : '' },
        { t: 'المتبقي هامشاً', i: 'flag-checkered', v: U.money(x.remainingCm) }, { t: 'المطلوب يومياً (مبيعات)', i: 'calendar-day', v: U.money(x.perDay), s: x.dleft + ' ' + t('يوم متبقٍ') },
        { t: 'التحصيلات', i: 'hand-holding-dollar', v: U.money(x.collections) }, { t: 'العمولة المتوقعة', i: 'coins', v: U.money(x.commission) }, { t: 'عملائي', i: 'users', v: x.customers }])}
      <div class="card"><h3><i class="fas fa-bullseye"></i>${t('تقدم الهدف')}</h3>${UI.bar(x.ach)}<div class="row mt faint" style="font-size:.82rem"><span>${t('هامش المساهمة المطلوب (الراتب × ' + x.mult + ')')}: ${U.money(x.cmMin)}</span><span>${t('هامش التعادل (التكاليف الثابتة)')}: ${U.money(x.cmBe)}</span><span>${t('الهدف البيعي المكافئ')}: ${U.money(x.target)}</span><span>${t('نسبة هامش المساهمة')}: ${U.pct(x.cm * 100)}</span></div>
      <div class="row mt faint" style="font-size:.8rem"><span>${t('صافي المبيعات')}: ${U.money(x.net)}</span><span>${t('تحقيق المبيعات')}: ${U.pct(x.achSales, 0)}</span></div></div>
      <div class="g g2 mt"><div class="card"><h3><i class="fas fa-file-signature"></i>${t('آخر عروض الأسعار')}<span class="sp"></span><button class="btn xs" onclick="SP.go('quotes')">${t('الكل')}</button></h3>${UI.table([{ t: 'الرقم', k: 'no' }, { t: 'العميل', f: (q) => `<span data-nt>${esc(q.customer_name || L.nm('customers', q.customer_id))}</span>` }, { t: 'القيمة', n: 1, f: (q) => U.money(q.total) }, { t: 'الحالة', f: (q) => UI.st(q.status) }], quotes)}</div>
      <div class="card"><h3><i class="fas fa-chart-column"></i>${t('مبيعاتي — آخر 6 أشهر')}</h3><div style="height:240px"><canvas id="cRep"></canvas></div></div></div></div>`;
  }
  SP.repDashAfter = () => {
    const emp = L.emp(L.myEmp()); if (!emp) return; const ms = []; for (let i = 5; i >= 0; i--) ms.push(U.prevMonth(U.month(), i));
    const rows = ms.map((m) => L.repMonth(emp, m));
    UI.chart('cRep', { type: 'bar', data: { labels: ms.map(U.fmonth), datasets: [{ label: t('المحقق'), data: rows.map((r) => U.r2(r.net)), backgroundColor: '#cfa776', borderRadius: 6 }, { label: t('الهدف'), type: 'line', data: rows.map((r) => U.r2(r.target)), borderColor: '#60a5fa' }] } });
  };
  function empDash() {
    const msgs = SP.inbox().slice(0, 6);
    return SP.head('لوحة التحكم', 'gauge-high') + `<div class="card"><h3><i class="fas fa-envelope"></i>${t('آخر الرسائل')}</h3>${msgs.length ? msgs.map((m) => `<div class="list-item" onclick="SP.go('messages',{id:'${m.id}'})" style="cursor:pointer"><i class="fas fa-envelope gold"></i><div style="flex:1"><b>${esc(m.subject)}</b><div class="faint" style="font-size:.78rem">${esc(L.userName(m.from_user))} — ${U.ago(m.created_at)}</div></div></div>`).join('') : UI.empty('لا توجد رسائل')}</div>`;
  }

  // ======================= لوحة المدير =======================
  SP.page('manager', { t: 'لوحة المدير', i: 'user-tie', g: 'main', roles: ['branch_manager'],
    render() {
      const st = SP.state('manager', { tab: 'reps', month: U.month() });
      const from = U.monthStart(st.month), to = U.monthEnd(st.month);
      const tabs = [['reps', 'المناديب'], ['drivers', 'السائقون: استلام وتسليم'], ['staff', 'المستودع والموظفون'], ['pos', 'الصالات ونقاط البيع'], ['quotes', 'عروض الأسعار'], ['budgets', 'الموازنات']];
      let body = '';
      if (st.tab === 'reps') {
        const rows = L.reps().map((e) => L.repMonth(e, st.month));
        body = UI.table([{ t: 'المندوب', f: (x) => `<b data-nt>${esc(x.emp.full_name)}</b>` }, { t: 'الراتب الكامل', n: 1, f: (x) => U.n(x.salary) }, { t: 'الهامش المطلوب', n: 1, f: (x) => U.n(x.cmGoal) }, { t: 'الهامش المحقق', n: 1, f: (x) => U.n(x.contribution), sum: 1, sv: 'contribution' }, { t: 'الهدف البيعي', n: 1, f: (x) => U.n(x.target) },
          { t: 'صافي المبيعات', n: 1, f: (x) => U.n(x.net), sum: 1, sv: 'net' }, { t: 'التحقيق', f: (x) => `<div class="row" style="flex-wrap:nowrap">${UI.bar(x.ach)}<b class="num">${U.pct(x.ach, 0)}</b></div>` },
          { t: 'التحصيلات', n: 1, f: (x) => U.n(x.collections), sum: 1, sv: 'collections' }, { t: 'هامش المساهمة', n: 1, f: (x) => U.n(x.contribution), sum: 1, sv: 'contribution' },
          { t: 'عروض مرسلة', n: 1, f: (x) => x.quotesSent }, { t: 'عروض مقبولة', n: 1, f: (x) => x.won }, { t: 'زيارات', n: 1, f: (x) => x.visits }, { t: 'الهامش بعد تكلفة المندوب', n: 1, f: (x) => `<span class="${x.profitAfterRep >= 0 ? 'ok' : 'bad'}">${U.n(x.profitAfterRep)}</span>` }],
        rows, { title: t('أداء المناديب'), click: (x) => `SP.repDetail('${x.emp.id}','${st.month}')` });
      } else if (st.tab === 'drivers') {
        const rows = DB.all('drivers').map((d) => Object.assign({ d }, L.driverStats(d, from, to)));
        body = UI.table([{ t: 'السائق', f: (x) => `<b data-nt>${esc(x.d.name)}</b>` }, { t: 'المركبة', f: (x) => esc(L.nm('vehicles', x.d.vehicle_id, 'plate')) }, { t: 'الرحلات', n: 1, f: (x) => x.trips, sum: 1, sv: 'trips' },
          { t: 'المستلم من المستودع (كمية)', n: 1, f: (x) => U.int(x.rq), sum: 1, sv: 'rq' }, { t: 'قيمة المستلم', n: 1, f: (x) => U.n(x.rv), sum: 1, sv: 'rv' }, { t: 'المسلَّم للعملاء (كمية)', n: 1, f: (x) => U.int(x.dq), sum: 1, sv: 'dq' },
          { t: 'قيمة المسلَّم', n: 1, f: (x) => U.n(x.dv), sum: 1, sv: 'dv' }, { t: 'المرتجع', n: 1, f: (x) => U.int(x.bq), sum: 1, sv: 'bq' }, { t: 'نسبة النجاح', n: 1, f: (x) => U.pct(x.rate, 0) },
          { t: 'التحصيل النقدي', n: 1, f: (x) => U.n(x.coll), sum: 1, sv: 'coll' }, { t: 'العهدة الحالية', n: 1, f: (x) => `<b class="${x.custody > 0 ? 'warn' : ''}">${U.n(x.custody)}</b>`, sum: 1, sv: 'custody' }], rows, { title: t('السائقون: ماذا استلم وماذا سلم') });
      } else if (st.tab === 'staff') {
        const ppl = DB.all('users_profiles').filter((p) => ['warehouse', 'cashier', 'branch_manager', 'accountant', 'employee'].includes(p.role));
        const rows = ppl.map((p) => Object.assign({ p }, L.staffStats(p.user_id, from, to)));
        body = UI.table([{ t: 'الموظف', f: (x) => `<b data-nt>${esc(x.p.full_name)}</b>` }, { t: 'الدور', f: (x) => esc(t(L.ROLE_NAMES[x.p.role])) }, { t: 'طلبات جهّزها', n: 1, f: (x) => x.picked, sum: 1, sv: 'picked' },
          { t: 'شحنات حمّلها', n: 1, f: (x) => x.loads, sum: 1, sv: 'loads' }, { t: 'استلام مشتريات', n: 1, f: (x) => x.recv, sum: 1, sv: 'recv' }, { t: 'مرتجعات استلمها', n: 1, f: (x) => x.rets, sum: 1, sv: 'rets' },
          { t: 'كميات صادرة', n: 1, f: (x) => U.int(x.out), sum: 1, sv: 'out' }, { t: 'كميات واردة', n: 1, f: (x) => U.int(x.inn), sum: 1, sv: 'inn' }, { t: 'عمليات مسح QR', n: 1, f: (x) => x.scans, sum: 1, sv: 'scans' }], rows, { title: t('نشاط المستودع والموظفين') });
      } else if (st.tab === 'pos') {
        const rows = DB.all('pos_points').map((p) => Object.assign({ p }, L.posStats(p.id, from, to)));
        body = UI.table([{ t: 'الصالة / نقطة البيع', f: (x) => `<b data-nt>${esc(x.p.name)}</b>` }, { t: 'الفرع', f: (x) => esc(L.nm('branches', x.p.branch_id)) }, { t: 'عدد الفواتير', n: 1, f: (x) => x.count, sum: 1, sv: 'count' },
          { t: 'صافي المبيعات', n: 1, f: (x) => U.n(x.sales), sum: 1, sv: 'sales' }, { t: 'عروض الأسعار', n: 1, f: (x) => x.quotes, sum: 1, sv: 'quotes' }, { t: 'قيمة العروض', n: 1, f: (x) => U.n(x.quotesValue), sum: 1, sv: 'quotesValue' }, { t: 'عروض مقبولة', n: 1, f: (x) => x.won }], rows, { title: t('الصالات ونقاط البيع') });
      } else if (st.tab === 'quotes') {
        const q = DB.all('quotes').filter((x) => U.inRange(x.date, from, to)).sort((a, b) => (b.date > a.date ? 1 : -1));
        body = UI.table([{ t: 'الرقم', k: 'no' }, { t: 'التاريخ', f: (x) => U.fdate(x.date) }, { t: 'المرسل', f: (x) => esc(x.rep_id ? L.empName(x.rep_id) : L.nm('pos_points', x.pos_id) || L.userName(x.created_by)) }, { t: 'العميل', f: (x) => `<span data-nt>${esc(x.customer_name || L.nm('customers', x.customer_id))}</span>` },
          { t: 'القيمة', n: 1, f: (x) => U.n(x.total), sum: 1, sv: 'total' }, { t: 'صالح حتى', f: (x) => U.fdate(x.valid_until) }, { t: 'الحالة', f: (x) => UI.st(x.status) }], q, { title: t('عروض الأسعار المرسلة'), click: (x) => `SP.viewQuote&&SP.viewQuote('${x.id}')` });
      } else {
        const b = L.budgetStatus(st.month);
        body = UI.table([{ t: 'القسم', f: (x) => esc(L.nm('departments', x.department_id)) }, { t: 'الموازنة', n: 1, f: (x) => U.n(x.amount), sum: 1, sv: 'amount' }, { t: 'الفعلي', n: 1, f: (x) => U.n(x.actual), sum: 1, sv: 'actual' },
          { t: 'المتبقي', n: 1, f: (x) => `<span class="${x.left < 0 ? 'bad' : ''}">${U.n(x.left)}</span>`, sum: 1, sv: 'left' }, { t: 'الاستهلاك', f: (x) => `<div class="row" style="flex-wrap:nowrap">${UI.bar(x.pct, x.state === 'over' ? 'bad' : x.state === 'near' ? 'warn' : 'ok')}<b class="num">${U.pct(x.pct, 0)}</b></div>` }], b, { title: t('الموازنات مقابل الفعلي'), empty: 'لم تحدد موازنات لهذا الشهر' });
      }
      const all = L.salesBetween(from, to);
      return SP.head('لوحة المدير', 'user-tie', SP.monthPicker('manager', st.month), { exportTitle: 'تقرير المدير' }) + `<div class="export-area">
        ${UI.kpis([{ t: 'صافي مبيعات الشهر', i: 'chart-line', v: U.money(all) }, { t: 'مبيعات المناديب', i: 'handshake', v: U.money(L.salesBetween(from, to, (i) => !!i.rep_id)) }, { t: 'مبيعات الصالات', i: 'cash-register', v: U.money(L.salesBetween(from, to, (i) => !!i.pos_id)) },
          { t: 'عهدة السائقين', i: 'wallet', v: U.money(U.sum(DB.all('drivers'), (d) => L.driverCustody(d.id))) }, { t: 'عروض أسعار مفتوحة', i: 'file-signature', v: DB.all('quotes').filter((q) => q.status === 'sent').length }])}
        <div class="row mb">${UI.seg(tabs, st.tab, "SP.set('manager',{tab:'$'})")}</div><div class="card">${body}</div></div>`;
    } });
  SP.repDetail = (empId, month) => {
    const e = L.emp(empId); const x = L.repMonth(e, month); const from = U.monthStart(month), to = U.monthEnd(month);
    const inv = DB.all('invoices').filter((i) => i.rep_id === empId && U.inRange(i.date, from, to));
    const q = DB.all('quotes').filter((i) => i.rep_id === empId && U.inRange(i.date, from, to));
    UI.modal({ title: e.full_name + ' — ' + U.fmonth(month), icon: 'handshake', size: 'lg', body: UI.kpis([{ t: 'هامش المساهمة المطلوب', v: U.money(x.cmGoal) }, { t: 'الهامش المحقق', v: U.money(x.contribution) }, { t: 'تحقيق الهامش', v: U.pct(x.ach, 0) }, { t: 'الهدف البيعي', v: U.money(x.target) }, { t: 'صافي المبيعات', v: U.money(x.net) }, { t: 'التحصيلات', v: U.money(x.collections) }, { t: 'العمولة', v: U.money(x.commission) }]) +
      `<h4 class="mb">${t('الفواتير')}</h4>` + UI.table([{ t: 'الرقم', k: 'no' }, { t: 'التاريخ', f: (i) => U.fdate(i.date) }, { t: 'العميل', f: (i) => esc(L.nm('customers', i.customer_id)) }, { t: 'النوع', f: (i) => UI.st(i.kind) }, { t: 'الإجمالي', n: 1, f: (i) => U.n(i.total), sum: 1, sv: 'total' }, { t: 'المدفوع', n: 1, f: (i) => U.n(i.paid) }], inv, { maxh: 300 }) +
      `<h4 class="mb mt">${t('عروض الأسعار')}</h4>` + UI.table([{ t: 'الرقم', k: 'no' }, { t: 'العميل', f: (i) => esc(i.customer_name || L.nm('customers', i.customer_id)) }, { t: 'القيمة', n: 1, f: (i) => U.n(i.total) }, { t: 'الحالة', f: (i) => UI.st(i.status) }], q),
      buttons: [{ t: 'إغلاق' }, { t: 'مراسلة المندوب', icon: 'envelope', cls: 'pri', fn: () => { const p = DB.all('users_profiles').find((u) => u.employee_id === empId); SP.compose({ to: p ? [p.user_id] : [] }); } }] });
  };

  // ======================= المراسلات الداخلية =======================
  const myGroups = () => DB.all('message_groups').filter((g) => g.kind === 'company' || L.isAdmin() || (g.member_ids || []).includes(DB.user.id) || (g.kind === 'department' && g.ref_id === DB.profile.department_id) || (g.kind === 'role' && g.ref_id === L.role()));
  SP.visibleMsgs = () => { const uid = DB.user.id; const gs = new Set(myGroups().map((g) => g.id)); return DB.all('messages').filter((m) => m.from_user === uid || (m.to_users || []).includes(uid) || m.kind === 'announcement' || (m.group_id && gs.has(m.group_id))); };
  SP.inbox = () => SP.visibleMsgs().filter((m) => m.from_user !== DB.user.id).sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
  SP.unreadMsgs = () => SP.inbox().filter((m) => !(m.read_by || []).includes(DB.user.id)).length;
  SP.page('messages', { t: 'المراسلات الداخلية', i: 'envelope', g: 'main', badge: () => SP.unreadMsgs(),
    render(el, q) {
      const st = SP.state('messages', { box: 'inbox', id: null, s: '' }); if (q.id) { st.id = q.id; q.id = null; }
      const uid = DB.user.id; const all = SP.visibleMsgs().sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
      const boxes = { inbox: all.filter((m) => m.from_user !== uid && (m.to_users || []).includes(uid)), groups: all.filter((m) => m.group_id), ann: all.filter((m) => m.kind === 'announcement'), sent: all.filter((m) => m.from_user === uid), star: all.filter((m) => (m.starred_by || []).includes(uid)) };
      let list = (boxes[st.box] || []); if (st.s) list = list.filter((m) => (m.subject + ' ' + m.body).includes(st.s));
      // تجميع المحادثات حسب thread_id
      const seen = new Set(); list = list.filter((m) => { const k = m.thread_id || m.id; if (seen.has(k)) return false; seen.add(k); return true; });
      const cur = st.id && DB.get('messages', st.id);
      const thread = cur ? DB.all('messages').filter((m) => (m.thread_id || m.id) === (cur.thread_id || cur.id)).sort((a, b) => (a.created_at > b.created_at ? 1 : -1)) : [];
      if (cur) thread.forEach((m) => { if (!(m.read_by || []).includes(uid)) DB.update('messages', m.id, { read_by: (m.read_by || []).concat(uid) }); });
      const who = (m) => (m.group_id ? '<i class="fas fa-users faint"></i> ' + esc(L.nm('message_groups', m.group_id)) : m.kind === 'announcement' ? '<i class="fas fa-bullhorn faint"></i> ' + t('إعلان عام') : esc((m.to_users || []).map(L.userName).join('، ')));
      return SP.head('المراسلات الداخلية', 'envelope', `<button class="btn pri" onclick="SP.compose()"><i class="fas fa-pen-to-square"></i>${t('رسالة جديدة')}</button>${SP.isMgr() ? `<button class="btn" onclick="SP.compose({kind:'announcement'})"><i class="fas fa-bullhorn"></i>${t('إعلان للجميع')}</button><button class="btn" onclick="SP.groups()"><i class="fas fa-users-gear"></i>${t('المجموعات')}</button>` : ''}`, { noExport: true }) +
        `<div class="msg-layout"><div class="card" style="padding:10px">${UI.seg([['inbox', 'الوارد'], ['groups', 'المجموعات'], ['ann', 'الإعلانات'], ['sent', 'المرسل'], ['star', 'المميزة']], st.box, "SP.set('messages',{box:'$',id:null})")}
          <div class="mt">${UI.search('msgS', 'بحث في الرسائل', "SP.st.messages.s=this.value;SP.render()", st.s)}</div><div class="mt" style="max-height:600px;overflow:auto">
          ${list.length ? list.map((m) => `<div class="msg-item ${cur && (cur.thread_id || cur.id) === (m.thread_id || m.id) ? 'on' : ''} ${(m.read_by || []).includes(uid) ? '' : 'unread'}" onclick="SP.set('messages',{id:'${m.id}'})"><div class="row"><b style="flex:1;font-size:.86rem">${m.priority === 'high' ? '<i class="fas fa-circle-exclamation bad"></i> ' : ''}${esc(m.subject || t('بدون عنوان'))}</b><span class="faint" style="font-size:.7rem">${U.ago(m.created_at)}</span></div><div class="faint" style="font-size:.76rem">${esc(L.userName(m.from_user))} ← ${who(m)}</div></div>`).join('') : UI.empty('لا توجد رسائل', 'mascot-thinking')}</div></div>
        <div class="card">${cur ? `<div class="row mb"><h3 style="margin:0;flex:1">${esc(cur.subject || '')}</h3><button class="btn sm" onclick="SP.star('${cur.id}')"><i class="fa${(cur.starred_by || []).includes(uid) ? 's' : 'r'} fa-star"></i></button><button class="btn sm" onclick="SP.printMsg('${cur.id}')"><i class="fas fa-print"></i></button></div>
          <div class="faint mb" style="font-size:.8rem">${t('إلى')}: ${who(cur)}</div>
          ${thread.map((m) => `<div class="bubble ${m.from_user === uid ? 'me' : ''}"><div class="row" style="font-size:.76rem"><b>${esc(L.userName(m.from_user))}</b><span class="faint">${U.fdt(m.created_at)}</span><span class="sp"></span><span class="faint">${t('قرأها')} ${(m.read_by || []).length}</span></div><div style="white-space:pre-wrap;margin-top:4px" data-nt>${esc(m.body)}</div></div>`).join('')}
          <div class="mt"><textarea class="in" id="replyBox" placeholder="${t('اكتب رداً')}"></textarea><div class="row mt"><span class="sp"></span><button class="btn pri" onclick="SP.reply('${cur.id}')"><i class="fas fa-reply"></i>${t('إرسال الرد')}</button></div></div>`
          : `<div class="empty"><img src="assets/mascot/mascot-wave-sm.webp" alt=""><div>${t('اختر رسالة لعرضها أو أرسل رسالة جديدة لزملائك')}</div></div>`}</div></div>`;
    } });
  SP.star = async (id) => { const m = DB.get('messages', id); const s = m.starred_by || []; await DB.update('messages', id, { starred_by: s.includes(DB.user.id) ? s.filter((x) => x !== DB.user.id) : s.concat(DB.user.id) }); };
  SP.printMsg = (id) => { const m = DB.get('messages', id); UI.printHtml(m.subject, `<p><b>${t('من')}:</b> ${esc(L.userName(m.from_user))} — ${U.fdt(m.created_at)}</p><div style="white-space:pre-wrap">${esc(m.body)}</div>`); };
  SP.reply = async (id) => {
    const m = DB.get('messages', id); const body = document.getElementById('replyBox').value.trim(); if (!body) return;
    const to = m.group_id ? [] : Array.from(new Set([m.from_user].concat(m.to_users || []))).filter((u) => u !== DB.user.id);
    await DB.insert('messages', { thread_id: m.thread_id || m.id, from_user: DB.user.id, to_users: to, group_id: m.group_id, subject: (/^(رد|Re)/.test(m.subject) ? '' : t('رد') + ': ') + m.subject, body, priority: 'normal', kind: m.group_id ? 'group' : 'direct', read_by: [DB.user.id] });
    to.forEach((u) => L.notify({ user_id: u, title: t('رسالة جديدة'), body: L.userName(DB.user.id) + ': ' + body.slice(0, 80), kind: 'message', link: 'messages' }));
    UI.toast('تم الإرسال');
  };
  SP.compose = (o = {}) => {
    const users = DB.all('users_profiles').filter((p) => p.user_id !== DB.user.id);
    const groups = myGroups();
    const body = `<div class="form">
      ${o.kind === 'announcement' ? `<div class="full alert info"><i class="fas fa-bullhorn"></i>${t('الإعلان يصل لكل موظفي الشركة ويظهر في الإشعارات')}</div>` : `<div class="fld full"><label>${t('أرسل إلى')}</label>${UI.seg([['users', 'أشخاص محددون'], ['group', 'مجموعة'], ['role', 'كل أصحاب دور']], 'users', "SP._cmpMode('$')")}</div>
      <div class="fld full" id="cmpUsers"><div class="row" style="gap:6px">${users.map((u) => `<label class="chip"><input type="checkbox" value="${u.user_id}" ${(o.to || []).includes(u.user_id) ? 'checked' : ''} style="accent-color:var(--accent)"><span data-nt>${esc(u.full_name)}</span><span class="faint" style="font-size:.7rem">${esc(t(L.ROLE_NAMES[u.role]))}</span></label>`).join('')}</div></div>
      <div class="fld full hide" id="cmpGroup"><select class="in" id="cmpG">${groups.map((g) => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></div>
      <div class="fld full hide" id="cmpRole"><select class="in" id="cmpR">${Object.entries(L.ROLE_NAMES).filter(([k]) => k !== 'owner').map(([k, n]) => `<option value="${k}">${esc(t(n))}</option>`).join('')}</select></div>`}
      ${UI.field({ k: 'subject', t: 'الموضوع', req: true, full: true }, o.subject)}
      ${UI.field({ k: 'body', t: 'نص الرسالة', type: 'textarea', req: true, full: true }, o.body)}
      ${UI.field({ k: 'priority', t: 'الأولوية', type: 'select', opts: [['normal', 'عادية'], ['high', 'مهمة']] })}
      ${UI.field({ k: 'email', t: 'نسخة إلى البريد الإلكتروني الداخلي', type: 'switch', hint: 'تفتح برنامج البريد مع عناوين المستلمين' })}</div>`;
    SP._cmp = 'users';
    UI.modal({ title: o.kind === 'announcement' ? 'إعلان جديد' : 'رسالة جديدة', icon: 'pen-to-square', size: 'lg', body,
      buttons: [{ t: 'إلغاء' }, { t: 'إرسال', icon: 'paper-plane', cls: 'pri', fn: async (el) => {
        const v = UI.read(el, [{ k: 'subject', t: 'الموضوع', req: true }, { k: 'body', t: 'نص الرسالة', req: true }, { k: 'priority' }, { k: 'email', type: 'switch' }]);
        const row = { from_user: DB.user.id, subject: v.subject, body: v.body, priority: v.priority, read_by: [DB.user.id], to_users: [], kind: 'direct' };
        let recips = [];
        if (o.kind === 'announcement') { row.kind = 'announcement'; recips = users.map((u) => u.user_id); }
        else if (SP._cmp === 'group') { row.group_id = el.querySelector('#cmpG').value; row.kind = 'group'; const g = DB.get('message_groups', row.group_id); recips = g.kind === 'company' ? users.map((u) => u.user_id) : g.kind === 'department' ? users.filter((u) => u.department_id === g.ref_id).map((u) => u.user_id) : (g.member_ids || []); }
        else if (SP._cmp === 'role') { const r = el.querySelector('#cmpR').value; recips = users.filter((u) => u.role === r).map((u) => u.user_id); row.to_users = recips; }
        else { recips = Array.from(el.querySelectorAll('#cmpUsers input:checked')).map((x) => x.value); row.to_users = recips; }
        if (!recips.length && row.kind === 'direct') throw new Error(t('اختر مستلماً واحداً على الأقل'));
        await DB.insert('messages', row);
        recips.filter((u) => u !== DB.user.id).forEach((u) => L.notify({ user_id: u, title: row.kind === 'announcement' ? t('إعلان جديد') : t('رسالة جديدة'), body: L.userName(DB.user.id) + ': ' + v.subject, kind: 'message', link: 'messages' }));
        if (v.email) { const em = users.filter((u) => recips.includes(u.user_id)).map((u) => u.email).filter(Boolean).join(','); location.href = 'mailto:' + em + '?subject=' + encodeURIComponent(v.subject) + '&body=' + encodeURIComponent(v.body); }
        UI.toast('تم الإرسال'); SP.st.messages = Object.assign(SP.st.messages || {}, { box: 'sent' });
      } }] });
  };
  SP._cmpMode = (m) => { SP._cmp = m; ['Users', 'Group', 'Role'].forEach((k) => document.getElementById('cmp' + k).classList.toggle('hide', k.toLowerCase() !== m)); document.querySelectorAll('.ov .seg button').forEach((b, i) => b.classList.toggle('on', ['users', 'group', 'role'][i] === m)); };
  SP.groups = () => {
    const rows = DB.all('message_groups');
    UI.modal({ title: 'مجموعات المراسلة', icon: 'users-gear', size: 'lg', body: UI.table([{ t: 'المجموعة', f: (g) => `<i class="fas fa-${g.icon || 'users'} gold"></i> ${esc(g.name)}` }, { t: 'النوع', f: (g) => esc(t({ company: 'كل الشركة', department: 'قسم', delivery: 'فريق', custom: 'مخصصة', role: 'دور' }[g.kind] || g.kind)) }, { t: 'الأعضاء', f: (g) => g.kind === 'company' ? t('الجميع') : g.kind === 'department' ? esc(L.nm('departments', g.ref_id)) : (g.member_ids || []).length }], rows, { actions: (g) => g.kind === 'company' ? '' : `<button class="btn xs" onclick="SP.groupEdit('${g.id}')"><i class="fas fa-pen"></i></button><button class="btn xs bad" onclick="SP.del('message_groups','${g.id}')"><i class="fas fa-trash"></i></button>` }),
      buttons: [{ t: 'إغلاق' }, { t: 'مجموعة جديدة', icon: 'plus', cls: 'pri', fn: () => { SP.groupEdit(); } }] });
  };
  SP.groupEdit = (id) => {
    const g = id ? DB.get('message_groups', id) : null; const users = DB.all('users_profiles');
    UI.formModal({ title: g ? 'تعديل مجموعة' : 'مجموعة جديدة', icon: 'users', fields: [{ k: 'name', t: 'اسم المجموعة', req: true }, { k: 'kind', t: 'النوع', type: 'select', opts: [['custom', 'مخصصة'], ['department', 'قسم'], ['delivery', 'فريق التوصيل']] }, { k: 'ref_id', t: 'القسم (للمجموعات من نوع قسم)', type: 'ref', ref: 'departments' }, { k: 'icon', t: 'أيقونة', def: 'users' }],
      values: g || {}, bottom: `<div class="fld mt"><label>${t('الأعضاء')}</label><div class="row" id="gMem" style="gap:6px">${users.map((u) => `<label class="chip"><input type="checkbox" value="${u.user_id}" ${g && (g.member_ids || []).includes(u.user_id) ? 'checked' : ''}><span data-nt>${esc(u.full_name)}</span></label>`).join('')}</div></div>`,
      save: async (v, el) => { v.member_ids = Array.from(el.querySelectorAll('#gMem input:checked')).map((x) => x.value); if (g) await DB.update('message_groups', g.id, v); else await DB.insert('message_groups', v); UI.toast('تم الحفظ'); } });
  };

  // ======================= الإشعارات =======================
  SP.page('notifications', { t: 'الإشعارات', i: 'bell', g: 'main', badge: () => L.unread().length,
    render() {
      const st = SP.state('notifications', { f: 'all' }); const uid = DB.user.id;
      let rows = L.myNotifs(); if (st.f === 'unread') rows = rows.filter((n) => !(n.read_by || []).includes(uid)); else if (st.f !== 'all') rows = rows.filter((n) => n.kind === st.f);
      return SP.head('الإشعارات', 'bell', `<button class="btn" onclick="SP.readAll()"><i class="fas fa-check-double"></i>${t('تعليم الكل كمقروء')}</button>${SP.isMgr() ? `<button class="btn pri" onclick="SP.sendNotif()"><i class="fas fa-paper-plane"></i>${t('إرسال إشعار')}</button>` : ''}`) +
        `<div class="row mb">${UI.seg([['all', 'الكل'], ['unread', 'غير المقروء'], ['order', 'الطلبات'], ['delivery', 'التوصيل'], ['budget', 'الموازنات'], ['return', 'المرتجعات'], ['message', 'الرسائل']], st.f, "SP.set('notifications',{f:'$'})")}</div>
        <div class="card export-area">${UI.table([{ t: 'الإشعار', f: (n) => `<b>${esc(t(n.title))}</b><div class="faint" style="font-size:.78rem" data-nt>${esc(n.body || '')}</div>` }, { t: 'النوع', f: (n) => UI.badge(t({ order: 'طلب', delivery: 'توصيل', budget: 'موازنة', return: 'مرتجع', message: 'رسالة', info: 'عام', stock: 'مخزون', review: 'تقييم' }[n.kind] || n.kind), 'gold') }, { t: 'الوقت', f: (n) => U.fdt(n.created_at) }, { t: 'الحالة', f: (n) => (n.read_by || []).includes(uid) ? UI.badge(t('مقروء'), 'mute') : UI.badge(t('جديد'), 'info') }], rows, { click: (n) => `SP.readN('${n.id}');SP.go('${n.link || 'notifications'}')`, empty: 'لا توجد إشعارات' })}</div>`;
    } });
  SP.sendNotif = () => UI.formModal({ title: 'إرسال إشعار', icon: 'paper-plane', fields: [{ k: 'target_role', t: 'إلى', type: 'select', opts: [['', 'كل الموظفين']].concat(Object.entries(L.ROLE_NAMES).filter(([k]) => k !== 'owner').map(([k, n]) => [k, n])) }, { k: 'title', t: 'العنوان', req: true }, { k: 'body', t: 'التفاصيل', type: 'textarea', full: true }],
    save: async (v) => { await DB.insert('notifications', { target_role: v.target_role || null, title: v.title, body: v.body, kind: 'info', read_by: [] }); UI.toast('تم الإرسال'); } });
})();
