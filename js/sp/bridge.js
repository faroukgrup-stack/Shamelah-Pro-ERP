/* ============================================================
   الشاملة برو — جسر البيانات بين البرنامج وأدوات المنصة الشاملة
   window.SPBridge: تقرؤه الأدوات المدمجة في البرنامج
   عبر js/sp/toolhost.js (الأداة داخل الصفحة نفسها) لتعبئة المدخلات مباشرة من القيود والفواتير والمخزون والموظفين.
   - كل الأرقام محسوبة من بيانات الشركة الحالية (DB.cache) بنفس منطق القوائم المالية (L.pnl / L.bs)
   - الفترة الافتراضية: آخر 12 شهراً حتى اليوم
   - لا يُرسل أي شيء خارج المتصفح؛ الحساب النهائي يبقى في دالة calc على الخادم
   ============================================================ */
(function () {
  'use strict';
  const U = window.SPUtil;
  const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
  const r0 = (v) => Math.round(Number(v) || 0);
  const pos = (v) => Math.max(0, Number(v) || 0);

  // أرصدة الحسابات حتى تاريخ معيّن (طبيعة الحساب: الأصول/المصروفات مدينة، الخصوم/حقوق الملكية/الإيرادات دائنة)
  function balAt(asOf) {
    const b = L.balances(null, asOf);
    const dr = (c) => (b[c] ? b[c].dr - b[c].cr : 0);
    const cr = (c) => (b[c] ? b[c].cr - b[c].dr : 0);
    const sumPfx = (pfx, fn) => Object.keys(b).filter((c) => pfx.some((p) => c.indexOf(p) === 0)).reduce((a, c) => a + fn(c), 0);
    const cash = dr('1100') + dr('1110') + dr('1150');
    const ar = dr('1200');
    const inv = dr('1300');
    const otherCA = dr('1250') + dr('1260') + dr('1400');
    const fixed = sumPfx(['15', '16', '17', '18', '19'], dr);
    const ap = cr('2100');
    const ltl = sumPfx(['25', '26', '27', '28', '29'], cr);
    const cl = sumPfx(['2'], cr) - ltl;
    return { b, dr, cr, cash, ar, inv, otherCA, fixed, ap, ltl, cl, loans: cr('2500') };
  }

  function period(months) {
    const to = U.today();
    const d = new Date(to + 'T12:00:00'); d.setMonth(d.getMonth() - (months || 12)); d.setDate(d.getDate() + 1);
    const from = U.dkey ? U.dkey(d) : d.toISOString().slice(0, 10);
    return { from, to, prevEnd: U.addDays(from, -1) };
  }

  function salesInvoices(from, to) {
    return DB.all('invoices').filter((i) => i.kind === 'sale' && i.status !== 'void' && U.inRange(i.date, from, to));
  }

  function base(months) {
    const p = period(months);
    const pl = L.pnl(p.from, p.to);
    const bal = L.balances(p.from, p.to, { noClosing: true });
    const e = (c) => (bal[c] ? bal[c].dr - bal[c].cr : 0);
    const now = balAt(p.to), start = balAt(p.prevEnd);
    const interest = e('7100'), tax = e('7200'), dep = e('6950');
    const opexOnly = pl.opexT - interest - tax;               // المصروفات التشغيلية (بدون الفوائد والضرائب)
    const inv = salesInvoices(p.from, p.to);
    const netSale = (i) => (+i.total || 0) - (+i.vat || 0) - (+i.delivery_fee || 0);
    const credit = inv.filter((i) => (+i.paid || 0) < (+i.total || 0) - 0.01 || i.due_date);
    const avgBill = inv.length ? U.sum(inv, netSale) / inv.length : 0;
    const capex = U.sum(DB.all('fixed_assets').filter((a) => a.acquired && U.inRange(a.acquired, p.from, p.to)), 'cost');
    const emps = DB.all('employees').filter((x) => x.status !== 'inactive' && x.is_active !== false);
    const wage = emps.length ? U.sum(emps, (x) => L.salaryTotal(x)) / emps.length : 0;
    const ebit = pl.gross - opexOnly + pl.other;
    const taxRate = ebit - interest > 0 && tax > 0 ? (tax / (ebit - interest)) * 100 : 0;
    return { p, pl, e, now, start, interest, tax, dep, opexOnly, inv, netSale, credit, avgBill, capex, emps, wage, ebit, taxRate };
  }

  // ---------------- خرائط المدخلات لكل أداة (المعرّفات مطابقة لصفحات الأدوات) ----------------
  const FEEDS = {
    // نقطة التعادل: التكاليف الثابتة السنوية + متوسط سعر وتكلفة الوحدة من الفواتير
    tool7(x) {
      let q = 0, rev = 0, cost = 0;
      x.inv.forEach((i) => (i.lines || []).forEach((l) => { const n = +l.qty || 0; q += n; rev += n * (+l.price || 0) * (1 - (+l.discount || 0) / 100); cost += n * (+l.cost || 0); }));
      const f = { fixedCosts: r0(x.opexOnly) };
      if (q > 0) { f.unitPrice = r2(rev / q); f.unitCost = r2(cost / q); }
      return { fields: f };
    },
    // التعادل لعدة منتجات: أعلى المنتجات مبيعاً (السعر، التكلفة المتغيرة، نسبة المزيج)
    tool17(x) {
      const m = {};
      x.inv.forEach((i) => (i.lines || []).forEach((l) => { const k = l.product_id || l.name; if (!k) return; const o = m[k] || (m[k] = { name: l.name || L.nm('products', l.product_id), q: 0, rev: 0, cost: 0 }); const n = +l.qty || 0; o.q += n; o.rev += n * (+l.price || 0) * (1 - (+l.discount || 0) / 100); o.cost += n * (+l.cost || 0); }));
      const top = Object.values(m).filter((o) => o.q > 0).sort((a, b) => b.rev - a.rev).slice(0, 8);
      const tq = U.sum(top, 'q');
      return {
        fields: { fixedCosts: r0(x.opexOnly), actualTotalUnits: r0(tq) },
        rows: top.map((o) => [String(o.name || '').slice(0, 60), r2(o.rev / o.q), r2(o.cost / o.q), tq ? r2((o.q / tq) * 100) : 0])
      };
    },
    // التدفقات النقدية
    tool8(x) {
      const wcNow = x.now.ar + x.now.inv - x.now.ap, wcStart = x.start.ar + x.start.inv - x.start.ap;
      return { fields: { revenue: r0(x.pl.revenue), opex: r0(x.pl.cogs + x.opexOnly - x.dep), depreciation: r0(x.dep), taxRate: r2(x.taxRate), capex: r0(x.capex), wcChange: r0(wcNow - wcStart) } };
    },
    // الإهلاك: أكبر أصل ثابت مسجّل
    tool9() {
      const a = DB.all('fixed_assets').filter((r) => r.status !== 'disposed').sort((p, q) => (+q.cost || 0) - (+p.cost || 0))[0];
      if (!a) return { fields: {} };
      const f = { assetCost: r2(a.cost), salvageValue: r2(a.salvage), usefulLife: Math.max(1, Math.round((+a.life_months || 12) / 12)) };
      if (a.acquired) f.purchaseMonth = +String(a.acquired).slice(5, 7) || 1;
      return { fields: f, note: a.name };
    },
    // تكلفة رأس المال: حقوق الملكية والقروض من الميزانية
    tool10(x) {
      const bs = L.bs(x.p.to);
      const f = { equity: r0(pos(bs.E)), debt: r0(x.now.loans || x.now.ltl) };
      if (x.now.loans > 0 && x.interest > 0) f.costDebt = r2((x.interest / x.now.loans) * 100);
      if (x.taxRate) f.taxRate = r2(x.taxRate);
      return { fields: f };
    },
    // العائد على الاستثمار: رأس المال المستثمر وصافي الربح السنوي
    tool11(x) {
      const cap = x.now.cr('3100') || x.now.fixed;
      return { fields: { investmentCost: r0(cap), annualProfit: r0(x.pl.net) } };
    },
    // القروض: رصيد القروض طويلة الأجل
    tool12(x) { return x.now.loans > 0 ? { fields: { loanAmount: r0(x.now.loans) } } : { fields: {} }; },
    // تكلفة العمالة
    tool13(x) {
      return { fields: { monthlySales: r0(x.pl.revenue / 12), avgBill: r2(x.avgBill), avgMonthlyWage: r0(x.wage) } };
    },
    // النسب المالية: الميزانية الحالية + قائمة الدخل لآخر 12 شهراً
    tool18(x) {
      const n = x.now;
      return { fields: {
        cash: r0(n.cash), inventory: r0(n.inv), otherCurrentAssets: r0(n.ar + n.otherCA), fixedAssets: r0(n.fixed),
        currentLiabilities: r0(n.cl), longTermLiabilities: r0(n.ltl), revenue: r0(x.pl.revenue), cogs: r0(x.pl.cogs),
        operatingExpenses: r0(x.opexOnly), interestExpense: r0(x.interest), taxRate: r2(x.taxRate),
        creditSales: r0(U.sum(x.credit, x.netSale)), receivables: r0(n.ar), payables: r0(n.ap)
      } };
    },
    // التنبؤ المالي والتقييم
    tool19(x) {
      const rev = x.pl.revenue || 0, n = x.now;
      const f = { baseRevenue: r0(rev), depreciation: r0(x.dep), capex: r0(x.capex), initialWC: r0(n.ar + n.inv - n.ap) };
      if (rev) { f.cogsPercent = r2((x.pl.cogs / rev) * 100); f.opexPercent = r2(((x.opexOnly - x.dep) / rev) * 100); f.dso = r0((n.ar / rev) * 365); }
      if (x.pl.cogs) { f.dio = r0((n.inv / x.pl.cogs) * 365); f.dpo = r0((n.ap / x.pl.cogs) * 365); }
      if (x.taxRate) f.taxRate = r2(x.taxRate);
      return { fields: f };
    },
    // تكلفة اكتساب العميل وقيمته
    tool23(x) {
      const newC = DB.all('customers').filter((c) => U.inRange(c.created_at, x.p.from, x.p.to)).length;
      const buyers = new Set(x.inv.map((i) => i.customer_id).filter(Boolean)).size;
      const f = { marketingSpend: r0(x.e('6500')), newCustomers: newC, avgOrderValue: r2(x.avgBill) };
      if (buyers) f.visitsPerYear = r2(x.inv.filter((i) => i.customer_id).length / buyers);
      if (x.pl.revenue) f.profitMargin = r2(x.pl.gm);
      return { fields: f };
    },
    // فجوة النقد (دورة التحويل النقدي): أرصدة أول وآخر الفترة
    tool25(x) {
      return { fields: {
        periodMonths: 12, invStart: r0(x.start.inv), invEnd: r0(x.now.inv), arStart: r0(x.start.ar), arEnd: r0(x.now.ar),
        apStart: r0(x.start.ap), apEnd: r0(x.now.ap), cogs: r0(x.pl.cogs), creditSales: r0(U.sum(x.credit, x.netSale))
      } };
    },
    // توقعات النقد 13 أسبوعاً: متوسطات أسبوعية من آخر 13 أسبوعاً
    tool31(x) {
      const from = U.addDays(x.p.to, -90), W = 13;
      const pays = DB.all('payments').filter((p) => p.status !== 'void' && U.inRange(p.date, from, x.p.to));
      const inn = pays.filter((p) => p.direction === 'in'), out = pays.filter((p) => p.direction === 'out');
      const cashIn = U.sum(inn.filter((p) => !p.method || p.method === 'cash'), 'amount');
      const cardIn = U.sum(inn.filter((p) => p.method && p.method !== 'cash'), 'amount');
      const supp = U.sum(out.filter((p) => p.party_type === 'supplier'), 'amount');
      const b = L.balances(from, x.p.to, { noClosing: true }); const e = (c) => (b[c] ? b[c].dr - b[c].cr : 0);
      const vat = L.vatReport(from, x.p.to);
      return { fields: {
        openingCash: r0(x.now.cash), cashSales: r0(cashIn / W), cardSales: r0(cardIn / W), arCollection: r0(x.now.ar / W),
        supplierPay: r0(supp / W), weeklySalaries: r0(e('6100') / W), weeklyRent: r0(e('6200') / W), weeklyUtilities: r0(e('6300') / W),
        weeklyTaxes: r0(pos(vat.net) / W), weeklyLoan: r0(e('7100') / W)
      } };
    },
    // معدل النمو السنوي المركب: إيرادات أول سنة وآخر سنة كاملتين
    tool32() {
      const byY = {};
      DB.all('invoices').filter((i) => i.kind === 'sale' && i.status !== 'void' && i.date).forEach((i) => { const y = String(i.date).slice(0, 4); byY[y] = (byY[y] || 0) + (+i.total || 0) - (+i.vat || 0) - (+i.delivery_fee || 0); });
      const ys = Object.keys(byY).sort(); if (ys.length < 2) return { fields: {} };
      return { fields: { startValue: r0(byY[ys[0]]), endValue: r0(byY[ys[ys.length - 1]]), years: (+ys[ys.length - 1]) - (+ys[0]) } };
    }
  };
  // V8.1: كل الأدوات الأخرى — مؤشرات عامة من البرنامج تُطابَق مع معرّفات خانات الأداة (ما لا يوجد في الأداة يُتجاهل)
  function generic(x) {
    const rev = x.pl.revenue, cogs = x.pl.cogs, opexY = x.opexOnly, fixedCost = U.sum(DB.all('fixed_assets'), 'cost');
    const salM = x.emps.length ? U.sum(x.emps, (e) => L.salaryTotal(e)) : 0;
    const customers = DB.all('customers').length;
    const v = {
      monthlySales: r0(rev / 12), annualRevenue: r0(rev), revenue: r0(rev), baseRevenue: r0(rev), arrInput: r0(rev),
      cogs: r0(cogs), annualCosts: r0(cogs + opexY), baseOtherCosts: r0(opexY - salM * 12), opex: r0(opexY), opexMonthly: r0(opexY / 12), monthlyExpenses: r0(opexY / 12),
      depreciation: r0(x.dep), interest: r0(x.interest), taxes: r0(x.tax), taxRate: r2(x.taxRate), incomeTaxPct: r2(x.taxRate),
      totalDebt: r0(x.now.loans + x.now.ltl), cashOnHand: r0(x.now.cash), cashReserve: r0(x.now.cash),
      employees: x.emps.length, employeesCount: x.emps.length, avgSalary: r0(x.wage), netSalary: r0(x.wage),
      salaries: r0(salM), baseSalaries: r0(salM * 12), avgBill: r2(x.avgBill), customersCount: customers,
      initialInvestment: r0(fixedCost), fixedCapital: r0(fixedCost), assetValue: r0(x.now.fixed), baseMaterials: r0(cogs),
      grossMargin: rev > 0 ? r2((x.pl.gross / rev) * 100) : 0, profitMargin: rev > 0 ? r2((x.pl.net / rev) * 100) : 0
    };
    const f = {}; Object.keys(v).forEach((k) => { if (typeof v[k] === 'number' && isFinite(v[k]) && v[k] !== 0) f[k] = v[k]; });
    return { fields: f };
  }
  // أدوات تستقبل اسم الجهة والعملة فقط
  const SP_FEED_TOOLS = Object.keys(FEEDS);

  const canData = () => !!(window.SP && SP.isMgr && (SP.isMgr() || (L.role && L.role() === 'accountant')));

  window.SPBridge = {
    version: 1,
    tools: SP_FEED_TOOLS,
    ready: () => !!(DB && DB.ready && DB.company),
    lang: () => (window.SPI18n && SPI18n.lang) || localStorage.getItem('appLanguage') || 'ar',
    ctx: () => ({ company: (DB.company && DB.company.name) || '', currency: (DB.company && DB.company.currency) || '', canData: canData(), user: (DB.profile && DB.profile.full_name) || '' }),
    // V8: أدوات التقييم في شؤون الموظفين تجلب بيانات الموظف المختار من سجل الموظفين
    empTools: ['tool20', 'tool21', 'tool29'],
    employees: () => (canData() ? DB.all('employees').filter((e) => e.status !== 'inactive' && e.is_active !== false).sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''))).map((e) => ({ id: e.id, name: e.full_name || '', code: e.code || '' })) : []),
    employee(id) {
      const e = DB.get('employees', id); if (!e || !canData()) return null;
      const br = DB.get('branches', e.branch_id);
      return { id: e.id, name: e.full_name || '', code: e.code || '', job_title: e.job_title || '', department: L.nm('departments', e.department_id) || '', branch: (br && [br.name, br.city].filter(Boolean).join('، ')) || '', hire_date: e.hire_date ? String(e.hire_date).slice(0, 10) : '' };
    },
    hasFeed: () => true,
    feed(tool) {
      const c = this.ctx();
      const out = { fields: {}, company: c.company, currency: c.currency };
      if (!c.canData) return out;
      const r = (FEEDS[tool] || generic)(base(12)) || {};
      out.fields = r.fields || {}; out.rows = r.rows || null; out.note = r.note || '';
      return out;
    },
    // دراسات الأدوات المحفوظة في ملف الشركة (جدول tool_studies)
    async saveStudy(tool, title, inputs, id, extra) {
      const row = Object.assign({ tool_id: tool, title: String(title || '').slice(0, 200), inputs: inputs || {}, lang: this.lang() }, extra || {});
      if (id) { await DB.update('tool_studies', id, row); return id; }
      const r = await DB.insert('tool_studies', row);
      const rr = Array.isArray(r) ? r[0] : r;
      return rr && rr.id;
    },
    getStudy: (id) => DB.get('tool_studies', id) || null,
    toolUrl: (tool, study) => 'app.html#/tool?id=' + encodeURIComponent(tool) + (study ? '&study=' + encodeURIComponent(study) : '')
  };
})();
