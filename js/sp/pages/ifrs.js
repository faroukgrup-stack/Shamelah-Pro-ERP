/* Shamelah Pro — المحرك المالي وفق IFRS: تصنيف الحسابات، الأصول الثابتة (IAS 16)، القوائم المالية الأربع مع فترة مقارنة (IAS 1 / IAS 7)، مكتب المحاسب وإقفال السنة */
(function () {
  const U = SPUtil, esc = U.esc;
  const IFRS_K = [['ca', 'أصول متداولة'], ['nca', 'أصول غير متداولة'], ['cl', 'التزامات متداولة'], ['ncl', 'التزامات غير متداولة'], ['eq', 'حقوق الملكية'], ['rev', 'الإيرادات'], ['cos', 'تكلفة المبيعات'], ['dist', 'مصروفات البيع والتوزيع'], ['adm', 'المصروفات الإدارية'], ['oi', 'إيرادات / مصروفات تشغيلية أخرى'], ['fin', 'تكاليف التمويل'], ['tax', 'ضريبة الدخل']];
  const CF_K = [['cash', 'نقد وما في حكمه'], ['op', 'أنشطة تشغيلية'], ['inv', 'أنشطة استثمارية'], ['fin', 'أنشطة تمويلية']];
  const CASH = (c) => SPIFRS.cls(c).cf === 'cash';
  const yStart = (d) => String(d).slice(0, 4) + '-01-01';
  const shiftY = (d, n) => (d ? (+String(d).slice(0, 4) + n) + String(d).slice(4) : d);
  const fixFeb = (d) => (d && /-02-29$/.test(d) ? d.slice(0, 8) + '28' : d);

  // ---------- تصنيف IFRS للحساب: من دليل الحسابات أو افتراضياً حسب الرمز ----------
  const cls = (code) => {
    const a = L.ACC()[code] || {}; const c = String(code); const n = +c.slice(0, 2);
    let ifrs = a.ifrs, cf = a.cf;
    if (!ifrs) ifrs = c[0] === '1' ? (n >= 15 ? 'nca' : 'ca') : c[0] === '2' ? (n >= 25 ? 'ncl' : 'cl') : c[0] === '3' ? 'eq' : c[0] === '4' ? (n >= 49 ? 'oi' : 'rev') : c[0] === '5' ? 'cos' : c[0] === '7' ? (n >= 72 ? 'tax' : 'fin') : ['6110', '6400', '6500'].includes(c) ? 'dist' : 'adm';
    if (!cf) cf = ['1100', '1110', '1150'].includes(c) ? 'cash' : ['nca'].includes(ifrs) ? 'inv' : ['ncl'].includes(ifrs) && c.startsWith('25') ? 'fin' : ['3100', '3200'].includes(c) ? 'fin' : 'op';
    return { ifrs, cf };
  };

  // ---------- الأصول الثابتة: القسط الثابت شهرياً (IAS 16) ----------
  const monthly = (a) => { const life = +a.life_months || 0; return life > 0 ? Math.max(0, (+a.cost || 0) - (+a.salvage || 0)) / life : 0; };
  const monthsBetween = (from, to) => { if (!from || !to) return 0; const [y1, m1] = from.split('-').map(Number), [y2, m2] = to.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
  // الإهلاك يبدأ من الشهر التالي للاقتناء ويُسجل في آخر كل شهر مكتمل حتى التاريخ أو الاستبعاد
  const depMonths = (a, date) => {
    if (!a.acquired) return 0; let end = U.dkey(date || U.today()); if (a.status === 'disposed' && a.disposed && a.disposed < end) end = a.disposed;
    const lastFull = U.monthEnd(end.slice(0, 7)) === end ? end.slice(0, 7) : U.prevMonth(end.slice(0, 7));
    return Math.max(0, Math.min(+a.life_months || 0, monthsBetween(a.acquired.slice(0, 7), lastFull)));
  };
  const depTo = (a, date) => U.r2(Math.min(Math.max(0, (+a.cost || 0) - (+a.salvage || 0)), depMonths(a, date) * monthly(a)));
  const assetEntries = (add) => {
    DB.all('fixed_assets').forEach((a) => {
      if (!a.acquired || !(+a.cost > 0)) return; const A = a.asset_acc || '1500', D = a.dep_acc || '6950', AD = a.accdep_acc || '1510';
      add(a.acquired, a.code || 'FA', t('اقتناء أصل ثابت') + ' — ' + a.name, 'asset', [[A, +a.cost, 0], [a.paid_from || '1110', 0, +a.cost]], a.id);
      const n = depMonths(a, U.today()); const m = monthly(a); let acc = 0; let ym = a.acquired.slice(0, 7);
      for (let i = 1; i <= n; i++) { ym = U.nextMonth ? U.nextMonth(ym) : nextM(ym); const v = i === n ? U.r2(depTo(a, U.monthEnd(ym)) - acc) : U.r2(m); acc = U.r2(acc + v); add(U.monthEnd(ym), (a.code || 'FA') + '-D' + ym.replace('-', ''), t('إهلاك') + ' — ' + a.name, 'asset', [[D, v, 0], [AD, 0, v]], a.id); }
      if (a.status === 'disposed' && a.disposed) {
        const dep = depTo(a, a.disposed); const val = +a.disposal_value || 0; const gl = U.r2(val - ((+a.cost || 0) - dep));
        add(a.disposed, (a.code || 'FA') + '-X', t('استبعاد أصل ثابت') + ' — ' + a.name, 'asset', [[a.paid_from || '1110', val, 0], [AD, dep, 0], [A, 0, +a.cost], gl < 0 ? ['6900', -gl, 0] : ['4900', 0, gl]], a.id);
      }
    });
  };
  const nextM = (m) => { let [y, mo] = m.split('-').map(Number); mo++; if (mo > 12) { mo = 1; y++; } return y + '-' + String(mo).padStart(2, '0'); };

  // ---------- قائمة الأرباح أو الخسائر حسب الوظيفة (IAS 1.103) ----------
  const pl = (from, to) => {
    const b = L.balances(from, to, { noClosing: true }); const g = {}; const det = {};
    Object.entries(b).forEach(([c, x]) => { const ty = L.typeOf(c); if (ty !== 'revenue' && ty !== 'expense') return; const k = cls(c).ifrs; const v = x.cr - x.dr; g[k] = (g[k] || 0) + v; (det[k] = det[k] || []).push({ code: c, name: L.accName(c), v }); });
    const G = (k) => U.r2(g[k] || 0); const gross = G('rev') + G('cos'); const op = gross + G('dist') + G('adm') + G('oi'); const pbt = op + G('fin'); const profit = pbt + G('tax');
    return { rev: G('rev'), cos: G('cos'), gross, dist: G('dist'), adm: G('adm'), oi: G('oi'), op, fin: G('fin'), pbt, tax: G('tax'), profit, det };
  };
  // ---------- قائمة المركز المالي (IAS 1.54) ----------
  const sofp = (asOf) => {
    const b = L.balances(null, asOf); const S = { ca: [], nca: [], cl: [], ncl: [], eq: [] }; let allPL = 0; const eqAcc = {};
    Object.entries(b).forEach(([c, x]) => { const ty = L.typeOf(c); const bal = x.dr - x.cr; if (ty === 'revenue' || ty === 'expense') { allPL += -bal; return; } const k = cls(c).ifrs; const v = ty === 'asset' ? bal : -bal; if (Math.abs(v) < 0.005) return; if (k === 'eq') eqAcc[c] = v; else (S[k] || S.ca).push({ code: c, name: L.accName(c), v: U.r2(v) }); });
    const py = pl(yStart(asOf), asOf).profit; const reBase = (eqAcc['3300'] || 0) + (eqAcc['3900'] || 0); delete eqAcc['3300']; delete eqAcc['3900'];
    Object.entries(eqAcc).forEach(([c, v]) => S.eq.push({ code: c, name: L.accName(c), v: U.r2(v) }));
    S.eq.push({ code: '3300', name: t('الأرباح المحتجزة'), v: U.r2(reBase + allPL - py) }); S.eq.push({ code: '*', name: t('ربح / خسارة السنة الحالية'), v: U.r2(py) });
    Object.values(S).forEach((r) => r.sort((a, c) => (a.code > c.code ? 1 : -1)));
    const T = {}; Object.keys(S).forEach((k) => (T[k] = U.r2(U.sum(S[k], 'v'))));
    T.A = U.r2(T.ca + T.nca); T.L = U.r2(T.cl + T.ncl); T.LE = U.r2(T.L + T.eq);
    return { S, T, ok: Math.abs(T.A - T.LE) < 0.05 };
  };
  // ---------- قائمة التدفقات النقدية — الطريقة غير المباشرة (IAS 7.18b) ----------
  const cfi = (from, to) => {
    const mv = L.balances(from, to, { noClosing: true }); const p = pl(from, to); const op = [], inv = [], fin = [];
    const d = (c) => (mv[c] ? mv[c].dr - mv[c].cr : 0);
    const depAdj = -d('1510'); const taxPaid = p.tax + (-(d('2450'))); // p.tax سالب (مصروف)
    let wc = 0; const wcRows = [];
    Object.keys(mv).forEach((c) => { const ty = L.typeOf(c); if (ty === 'revenue' || ty === 'expense' || CASH(c) || ['1510', '2450'].includes(c)) return; const k = cls(c); const v = U.r2(-d(c)); if (Math.abs(v) < 0.005) return;
      if (k.cf === 'inv') inv.push({ name: L.accName(c), v }); else if (k.cf === 'fin' || (k.ifrs === 'eq' && c !== '3900')) fin.push({ name: L.accName(c), v }); else { wcRows.push({ name: (ty === 'asset' ? t('(الزيادة) / النقص في') : t('الزيادة / (النقص) في')) + ' ' + L.accName(c), v }); wc += v; } });
    op.push({ name: t('الربح قبل الضريبة'), v: p.pbt, b: 1 }); if (depAdj) op.push({ name: t('تسوية: الإهلاك والاستهلاك'), v: U.r2(depAdj) });
    wcRows.forEach((r) => op.push(r)); const gen = U.r2(p.pbt + depAdj + wc); op.push({ name: t('النقد الناتج من العمليات'), v: gen, b: 1 });
    if (Math.abs(taxPaid) > 0.004) op.push({ name: t('ضريبة الدخل المدفوعة'), v: U.r2(taxPaid) });
    const O = U.r2(gen + taxPaid), I = U.r2(U.sum(inv, 'v')), F = U.r2(U.sum(fin, 'v'));
    const ob = L.balances(null, U.addDays(from || '2000-01-01', -1)); const cb = L.balances(null, to); const cashOf = (b) => U.r2(U.sum(Object.keys(b).filter(CASH), (c) => b[c].dr - b[c].cr));
    const open = from ? cashOf(ob) : 0, close = cashOf(cb);
    return { op, inv, fin, O, I, F, net: U.r2(O + I + F), open, close, ok: Math.abs(open + O + I + F - close) < 0.05 };
  };
  // ---------- قائمة التغيرات في حقوق الملكية (IAS 1.106) ----------
  const COLS = [['3100', 'رأس المال'], ['3400', 'الاحتياطيات'], ['3200', 'مسحوبات المالك'], ['re', 'الأرباح المحتجزة']];
  const eqAt = (asOf) => { const r = { 3100: 0, 3400: 0, 3200: 0, re: 0 }; if (!asOf) return r; const s = sofp(asOf); s.S.eq.forEach((x) => { if (r[x.code] != null && x.code !== '3300') r[x.code] += x.v; else r.re += x.v; }); return r; };
  const soce = (from, to) => {
    const o = eqAt(from ? U.addDays(from, -1) : null); const c = eqAt(to); const p = pl(from, to).profit; const mv = L.balances(from, to, { noClosing: true }); const m = (k) => U.r2(mv[k] ? mv[k].cr - mv[k].dr : 0);
    const rows = [{ n: t('الرصيد في بداية الفترة'), v: o, b: 1 }, { n: t('ربح / خسارة الفترة'), v: { 3100: 0, 3400: 0, 3200: 0, re: p } }, { n: t('زيادة / تخفيض رأس المال'), v: { 3100: m('3100'), 3400: 0, 3200: 0, re: 0 } }, { n: t('المحوّل إلى الاحتياطيات'), v: { 3100: 0, 3400: m('3400'), 3200: 0, re: 0 } }, { n: t('مسحوبات / توزيعات'), v: { 3100: 0, 3400: 0, 3200: m('3200'), re: 0 } }];
    const other = U.r2(c.re - o.re - p); if (Math.abs(other) > 0.004) rows.push({ n: t('حركات أخرى على الأرباح المحتجزة'), v: { 3100: 0, 3400: 0, 3200: 0, re: other } });
    rows.push({ n: t('الرصيد في نهاية الفترة'), v: c, b: 1 }); return { rows, cols: COLS };
  };

  // ---------- عرض القوائم في الشاشة (مع عمود المقارنة) ----------
  const cmpRange = (st) => (st.cmp === 'pp' && st.from && st.to ? (() => { const days = Math.round((new Date(st.to) - new Date(st.from)) / 864e5) + 1; return { from: U.addDays(st.from, -days), to: U.addDays(st.from, -1) }; })() : { from: fixFeb(shiftY(st.from, -1)), to: fixFeb(shiftY(st.to, -1)) });
  const N = (v) => (Math.abs(v) < 0.005 ? '—' : v < 0 ? `(${U.n(-v)})` : U.n(v));
  const R = (l, a, b, cls = '') => `<tr class="${cls}"><td>${l}</td><td class="n">${N(a)}</td><td class="n faint">${N(b)}</td></tr>`;
  const head = (ttl, c1, c2) => `<thead><tr><th>${esc(ttl)}</th><th class="n">${esc(c1)}</th><th class="n">${esc(c2)}</th></tr></thead>`;
  const tab = (st) => {
    const cr = cmpRange(st); const lbl = (f, tt) => (f ? U.fdate(f) + ' - ' : '') + U.fdate(tt); const c1 = lbl(st.from, st.to), c2 = lbl(cr.from, cr.to);
    const bar = `<div class="row mb no-print">${UI.seg([['py', 'مقارنة بنفس الفترة من العام السابق'], ['pp', 'مقارنة بالفترة السابقة']], st.cmp || 'py', "SP.set('statements',{cmp:'$'})")}<span class="faint" style="font-size:.8rem">${t('الأرقام بين قوسين سالبة')}</span></div>`;
    if (st.tab === 'pl') {
      const a = pl(st.from, st.to), b = pl(cr.from, cr.to); const det = (k) => (st.det ? (a.det[k] || []).map((x) => R(`<span class="faint mono" style="font-size:.74rem">${x.code}</span> &nbsp;${esc(x.name)}`, x.v, ((b.det[k] || []).find((y) => y.code === x.code) || {}).v || 0, 'sub')).join('') : '');
      return bar + `<div class="card"><div class="row mb no-print"><h3 style="flex:1;margin:0"><i class="fas fa-chart-line"></i>${t('قائمة الأرباح أو الخسائر')} <span class="faint" style="font-size:.78rem">IAS 1 — ${t('حسب الوظيفة')}</span></h3><label class="sw"><input type="checkbox" ${st.det ? 'checked' : ''} onchange="SP.set('statements',{det:this.checked})"><span></span></label><span style="font-size:.84rem">${t('إظهار تفاصيل الحسابات')}</span></div>
        <table class="tbl fin" data-title="${esc(t('قائمة الأرباح أو الخسائر'))}">${head(t('البند'), c1, c2)}<tbody>${R(t('الإيرادات'), a.rev, b.rev)}${det('rev')}${R(t('تكلفة المبيعات'), a.cos, b.cos)}${det('cos')}${R(t('مجمل الربح'), a.gross, b.gross, 'b')}${R(t('مصروفات البيع والتوزيع'), a.dist, b.dist)}${det('dist')}${R(t('المصروفات الإدارية'), a.adm, b.adm)}${det('adm')}${R(t('إيرادات / مصروفات تشغيلية أخرى'), a.oi, b.oi)}${det('oi')}${R(t('الربح التشغيلي'), a.op, b.op, 'b')}${R(t('تكاليف التمويل'), a.fin, b.fin)}${R(t('الربح قبل الضريبة'), a.pbt, b.pbt, 'b')}${R(t('مصروف ضريبة الدخل'), a.tax, b.tax)}${R(t('ربح / خسارة الفترة'), a.profit, b.profit, 'b tot')}${R(t('الدخل الشامل الآخر'), 0, 0)}${R(t('إجمالي الدخل الشامل للفترة'), a.profit, b.profit, 'b tot')}</tbody></table></div>`;
    }
    if (st.tab === 'sofp') {
      const cmpTo = st.cmp === 'pp' ? cr.to : (+st.to.slice(0, 4) - 1) + '-12-31'; const a = sofp(st.to), b = sofp(cmpTo);
      const sec = (k, n, tn) => `<tr class="g"><td colspan="3">${esc(t(n))}</td></tr>${[...new Set(a.S[k].map((x) => x.code).concat(b.S[k].map((x) => x.code)))].map((c) => { const x = a.S[k].find((y) => y.code === c), y = b.S[k].find((z) => z.code === c); return R(esc((x || y).name), x ? x.v : 0, y ? y.v : 0); }).join('')}${R(t(tn), a.T[k], b.T[k], 'b')}`;
      return bar + `<div class="alert ${a.ok ? 'ok' : 'bad'} mb"><i class="fas fa-scale-balanced"></i>${t(a.ok ? 'القائمة متوازنة: الأصول = الالتزامات + حقوق الملكية' : 'القائمة غير متوازنة — راجع القيود')}</div><div class="card"><h3><i class="fas fa-building-columns"></i>${t('قائمة المركز المالي')} <span class="faint" style="font-size:.78rem">IAS 1 — ${t('كما في')} ${U.fdate(st.to)}</span></h3>
        <table class="tbl fin" data-title="${esc(t('قائمة المركز المالي'))}">${head(t('البند'), U.fdate(st.to), U.fdate(cmpTo))}<tbody>${sec('nca', 'الأصول غير المتداولة', 'إجمالي الأصول غير المتداولة')}${sec('ca', 'الأصول المتداولة', 'إجمالي الأصول المتداولة')}${R(t('إجمالي الأصول'), a.T.A, b.T.A, 'b tot')}
        ${sec('eq', 'حقوق الملكية', 'إجمالي حقوق الملكية')}${sec('ncl', 'الالتزامات غير المتداولة', 'إجمالي الالتزامات غير المتداولة')}${sec('cl', 'الالتزامات المتداولة', 'إجمالي الالتزامات المتداولة')}${R(t('إجمالي الالتزامات'), a.T.L, b.T.L, 'b')}${R(t('إجمالي حقوق الملكية والالتزامات'), a.T.LE, b.T.LE, 'b tot')}</tbody></table></div>`;
    }
    if (st.tab === 'cfi') {
      const a = cfi(st.from, st.to), b = cfi(cr.from, cr.to); const m = (xs, ys) => [...new Set(xs.map((x) => x.name).concat(ys.map((x) => x.name)))].map((n) => { const x = xs.find((z) => z.name === n), y = ys.find((z) => z.name === n); return R(esc(n), x ? x.v : 0, y ? y.v : 0, (x || y).b ? 'b' : ''); }).join('');
      return bar + `${a.ok ? '' : `<div class="alert warn mb"><i class="fas fa-triangle-exclamation"></i>${t('فرق في مطابقة النقد — راجع تصنيف الحسابات في دليل الحسابات')}</div>`}<div class="card"><h3><i class="fas fa-money-bill-transfer"></i>${t('قائمة التدفقات النقدية')} <span class="faint" style="font-size:.78rem">IAS 7 — ${t('الطريقة غير المباشرة')}</span></h3>
        <table class="tbl fin" data-title="${esc(t('قائمة التدفقات النقدية'))}">${head(t('البند'), c1, c2)}<tbody><tr class="g"><td colspan="3">${t('التدفقات النقدية من الأنشطة التشغيلية')}</td></tr>${m(a.op, b.op)}${R(t('صافي النقد من الأنشطة التشغيلية'), a.O, b.O, 'b')}
        <tr class="g"><td colspan="3">${t('التدفقات النقدية من الأنشطة الاستثمارية')}</td></tr>${m(a.inv, b.inv)}${R(t('صافي النقد من الأنشطة الاستثمارية'), a.I, b.I, 'b')}
        <tr class="g"><td colspan="3">${t('التدفقات النقدية من الأنشطة التمويلية')}</td></tr>${m(a.fin, b.fin)}${R(t('صافي النقد من الأنشطة التمويلية'), a.F, b.F, 'b')}
        ${R(t('صافي التغير في النقد وما في حكمه'), a.net, b.net, 'b tot')}${R(t('النقد وما في حكمه في بداية الفترة'), a.open, b.open)}${R(t('النقد وما في حكمه في نهاية الفترة'), a.close, b.close, 'b tot')}</tbody></table></div>`;
    }
    if (st.tab === 'soce') {
      const a = soce(st.from, st.to);
      return `<div class="card"><h3><i class="fas fa-layer-group"></i>${t('قائمة التغيرات في حقوق الملكية')} <span class="faint" style="font-size:.78rem">IAS 1 — ${c1}</span></h3><div class="tbl-wrap"><table class="tbl fin" data-title="${esc(t('قائمة التغيرات في حقوق الملكية'))}"><thead><tr><th>${t('البيان')}</th>${a.cols.map((c) => `<th class="n">${esc(t(c[1]))}</th>`).join('')}<th class="n">${t('الإجمالي')}</th></tr></thead><tbody>${a.rows.map((r) => `<tr class="${r.b ? 'b' : ''}"><td>${esc(r.n)}</td>${a.cols.map((c) => `<td class="n">${N(r.v[c[0]] || 0)}</td>`).join('')}<td class="n"><b>${N(U.sum(a.cols, (c) => r.v[c[0]] || 0))}</b></td></tr>`).join('')}</tbody></table></div></div>`;
    }
    return '';
  };

  // ---------- أقسام التقرير الشامل (Word / Excel / طباعة) ----------
  const reportSections = (from, to) => {
    const a = pl(from, to); const s = sofp(to); const c = cfi(from, to); const e = soce(from, to);
    const out = [];
    out.push({ title: t('قائمة الأرباح أو الخسائر') + ' (IFRS)', table: { headers: [t('البند'), t('المبلغ')], rows: [[t('الإيرادات'), a.rev], [t('تكلفة المبيعات'), a.cos], [t('مجمل الربح'), a.gross], [t('مصروفات البيع والتوزيع'), a.dist], [t('المصروفات الإدارية'), a.adm], [t('إيرادات / مصروفات تشغيلية أخرى'), a.oi], [t('الربح التشغيلي'), a.op], [t('تكاليف التمويل'), a.fin], [t('الربح قبل الضريبة'), a.pbt], [t('مصروف ضريبة الدخل'), a.tax], [t('ربح / خسارة الفترة'), a.profit]].map((r) => [r[0], U.r2(r[1])]), money: [1], bold: [2, 6, 8, 10] } });
    const sr = []; [['nca', 'الأصول غير المتداولة'], ['ca', 'الأصول المتداولة']].forEach(([k, n]) => { sr.push([t(n), '']); s.S[k].forEach((x) => sr.push(['   ' + x.name, x.v])); sr.push([t('إجمالي') + ' ' + t(n), s.T[k]]); }); sr.push([t('إجمالي الأصول'), s.T.A]);
    [['eq', 'حقوق الملكية'], ['ncl', 'الالتزامات غير المتداولة'], ['cl', 'الالتزامات المتداولة']].forEach(([k, n]) => { sr.push([t(n), '']); s.S[k].forEach((x) => sr.push(['   ' + x.name, x.v])); sr.push([t('إجمالي') + ' ' + t(n), s.T[k]]); }); sr.push([t('إجمالي حقوق الملكية والالتزامات'), s.T.LE]);
    out.push({ title: t('قائمة المركز المالي') + ' (IFRS) — ' + t('كما في') + ' ' + to, table: { headers: [t('البند'), t('المبلغ')], rows: sr, money: [1] } });
    const cr = [[t('التدفقات النقدية من الأنشطة التشغيلية'), '']].concat(c.op.map((x) => [x.name, x.v]), [[t('صافي النقد من الأنشطة التشغيلية'), c.O], [t('التدفقات النقدية من الأنشطة الاستثمارية'), '']], c.inv.map((x) => [x.name, x.v]), [[t('صافي النقد من الأنشطة الاستثمارية'), c.I], [t('التدفقات النقدية من الأنشطة التمويلية'), '']], c.fin.map((x) => [x.name, x.v]), [[t('صافي النقد من الأنشطة التمويلية'), c.F], [t('صافي التغير في النقد'), c.net], [t('النقد في بداية الفترة'), c.open], [t('النقد في نهاية الفترة'), c.close]]);
    out.push({ title: t('قائمة التدفقات النقدية') + ' (IFRS)', table: { headers: [t('البند'), t('المبلغ')], rows: cr, money: [1] } });
    out.push({ title: t('قائمة التغيرات في حقوق الملكية') + ' (IFRS)', table: { headers: [t('البيان')].concat(e.cols.map((x) => t(x[1])), [t('الإجمالي')]), rows: e.rows.map((r) => [r.n].concat(e.cols.map((x) => U.r2(r.v[x[0]] || 0)), [U.r2(U.sum(e.cols, (x) => r.v[x[0]] || 0))])), money: [1, 2, 3, 4, 5] } });
    return out;
  };

  window.SPIFRS = { IFRS_K, CF_K, cls, monthly, depTo, depMonths, assetEntries, pl, sofp, cfi, soce, tab, reportSections, cmpRange };

  // ================= سجل الأصول الثابتة =================
  const CATS = [['building', 'مباني'], ['vehicle', 'سيارات ومركبات'], ['equipment', 'آلات ومعدات'], ['furniture', 'أثاث وتجهيزات'], ['it', 'أجهزة حاسب وتقنية'], ['other', 'أخرى']];
  SP.page('fixed_assets', { t: 'الأصول الثابتة', i: 'building-circle-check', g: 'finance', roles: ['accountant'],
    render() {
      const st = SP.state('fixed_assets', { s: '', st: 'active' }); let rows = DB.all('fixed_assets'); if (st.st !== 'all') rows = rows.filter((a) => (a.status || 'active') === st.st);
      if (st.s) { const q = st.s.toLowerCase(); rows = rows.filter((a) => [a.code, a.name, a.serial, a.location, a.category].join(' ').toLowerCase().includes(q)); }
      const act = DB.all('fixed_assets').filter((a) => a.status !== 'disposed'); const cost = U.sum(act, (a) => +a.cost || 0), dep = U.sum(act, (a) => depTo(a));
      return SP.head('الأصول الثابتة', 'building-circle-check', SP.canWrite('fixed_assets') ? `<button class="btn pri" onclick="SP.editAsset()"><i class="fas fa-plus"></i>${t('أصل جديد')}</button>` : '', { sub: t('IAS 16 — القسط الثابت، يُرحّل الإهلاك شهرياً تلقائياً إلى دفتر الأستاذ') }) +
        UI.kpis([{ t: 'عدد الأصول', i: 'boxes-stacked', v: act.length }, { t: 'التكلفة التاريخية', i: 'coins', v: U.money(cost) }, { t: 'مجمع الإهلاك', i: 'arrow-trend-down', v: U.money(dep) }, { t: 'صافي القيمة الدفترية', i: 'scale-balanced', v: U.money(cost - dep) }, { t: 'إهلاك الشهر', i: 'calendar', v: U.money(U.sum(act.filter((a) => depMonths(a) < (+a.life_months || 0)), monthly)) }]) +
        `<div class="row mb">${UI.seg([['active', 'قيد الاستخدام'], ['disposed', 'مستبعدة'], ['all', 'الكل']], st.st, "SP.set('fixed_assets',{st:'$'})")}${UI.search('faS', 'بحث بالكود أو الاسم أو الرقم التسلسلي', "SP.st.fixed_assets.s=this.value;SP.renderSoon()", st.s)}</div>
        <div class="card export-area">${UI.table([{ t: 'الكود', f: (a) => `<span class="mono">${esc(a.code || '')}</span>` }, { t: 'الأصل', f: (a) => `<b data-nt>${esc(a.name)}</b><div class="faint" style="font-size:.72rem">${esc(t((CATS.find((c) => c[0] === a.category) || [, ''])[1]))} ${a.location ? '· ' + esc(a.location) : ''}</div>` }, { t: 'تاريخ الاقتناء', f: (a) => U.fdate(a.acquired) }, { t: 'العمر (شهر)', n: 1, k: 'life_months' },
          { t: 'التكلفة', n: 1, f: (a) => U.n(a.cost), sum: 1, sv: (a) => +a.cost || 0 }, { t: 'الإهلاك الشهري', n: 1, f: (a) => U.n(monthly(a)) }, { t: 'مجمع الإهلاك', n: 1, f: (a) => U.n(depTo(a)), sum: 1, sv: (a) => depTo(a) }, { t: 'صافي القيمة الدفترية', n: 1, f: (a) => `<b>${U.n((+a.cost || 0) - depTo(a))}</b>`, sum: 1, sv: (a) => (+a.cost || 0) - depTo(a) }, { t: 'الحالة', f: (a) => UI.st(a.status || 'active') }], rows,
          { title: t('سجل الأصول الثابتة'), empty: 'لا توجد أصول ثابتة', actions: (a) => `<button class="btn xs" title="${esc(t('جدول الإهلاك'))}" onclick="SP.assetSchedule('${a.id}')"><i class="fas fa-table-list"></i></button>${SP.canWrite('fixed_assets') && a.status !== 'disposed' ? `<button class="btn xs" onclick="SP.editAsset('${a.id}')"><i class="fas fa-pen"></i></button><button class="btn xs bad" title="${esc(t('استبعاد / بيع'))}" onclick="SP.disposeAsset('${a.id}')"><i class="fas fa-right-from-bracket"></i></button>` : ''}` })}</div>`;
    } });
  const accSel = (pred) => () => DB.all('accounting_accounts').filter((a) => !a.is_group && pred(a)).sort((a, b) => (a.code > b.code ? 1 : -1)).map((a) => [a.code, a.code + ' — ' + a.name]);
  const lockChk = (d) => { const l = DB.settings().lock_date; if (l && U.dkey(d) <= l) throw new Error(t('الفترة مقفلة حتى') + ' ' + l + ' — ' + t('لا يمكن التسجيل بتاريخ سابق')); };
  SP.lockChk = lockChk;
  SP.editAsset = (id) => SP.crud('fixed_assets', [{ k: 'code', t: 'كود الأصل', ltr: true, req: true }, { k: 'name', t: 'اسم الأصل', req: true }, { k: 'category', t: 'الفئة', type: 'select', opts: CATS }, { k: 'cost_center_id', t: 'مركز التكلفة / المشروع', type: 'select', opts: () => [['', '—']].concat(L.ccOpts()) }, { k: 'vehicle_id', t: 'المركبة المرتبطة (أسطول التوصيل)', type: 'ref', ref: 'vehicles', label: (v) => [v.plate, v.model].filter(Boolean).join(' — ') }, { k: 'acquired', t: 'تاريخ الاقتناء', type: 'date', req: true }, { k: 'cost', t: 'التكلفة', type: 'money', req: true }, { k: 'salvage', t: 'القيمة المتبقية', type: 'money' }, { k: 'life_months', t: 'العمر الإنتاجي (شهر)', type: 'int', req: true },
    { k: 'paid_from', t: 'طريقة الشراء', type: 'select', opts: accSel((a) => ['1100', '1110', '2100', '2500', '3100'].includes(a.code) || L.typeOf(a.code) === 'liability') }, { k: 'asset_acc', t: 'حساب الأصل', type: 'select', opts: accSel((a) => cls(a.code).ifrs === 'nca' && a.code !== '1510') }, { k: 'accdep_acc', t: 'حساب مجمع الإهلاك', type: 'select', opts: accSel((a) => cls(a.code).ifrs === 'nca') }, { k: 'dep_acc', t: 'حساب مصروف الإهلاك', type: 'select', opts: accSel((a) => L.typeOf(a.code) === 'expense') },
    { k: 'supplier_id', t: 'المورد', type: 'ref', ref: 'suppliers' }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'department_id', t: 'القسم', type: 'ref', ref: 'departments' }, { k: 'serial', t: 'الرقم التسلسلي', ltr: true }, { k: 'location', t: 'الموقع' }, { k: 'note', t: 'ملاحظات', full: true }],
    id ? DB.get('fixed_assets', id) : null, { size: 'lg', icon: 'building-circle-check', defaults: { code: 'FA-' + String(DB.all('fixed_assets').length + 1).padStart(3, '0'), acquired: U.today(), life_months: 60, category: 'equipment', paid_from: '1110', asset_acc: '1500', accdep_acc: '1510', dep_acc: '6950', status: 'active' },
      before: (v) => { lockChk(v.acquired); if (!(+v.life_months > 0)) throw new Error(t('أدخل العمر الإنتاجي')); if (+v.salvage > +v.cost) throw new Error(t('القيمة المتبقية أكبر من التكلفة')); v.status = v.status || 'active'; } });
  SP.disposeAsset = (id) => { const a = DB.get('fixed_assets', id); UI.formModal({ title: t('استبعاد / بيع أصل') + ' — ' + a.name, icon: 'right-from-bracket', size: 'sm', fields: [{ k: 'disposed', t: 'تاريخ الاستبعاد', type: 'date', req: true }, { k: 'disposal_value', t: 'قيمة البيع (صفر للإتلاف)', type: 'money' }, { k: 'paid_from', t: 'حساب التحصيل', type: 'select', opts: [['1100', 'الصندوق'], ['1110', 'البنك'], ['1200', 'ذمم العملاء']] }], values: { disposed: U.today(), disposal_value: 0, paid_from: '1110' },
    save: async (v) => { lockChk(v.disposed); if (v.disposed < a.acquired) throw new Error(t('تاريخ الاستبعاد قبل الاقتناء')); await DB.update('fixed_assets', id, { status: 'disposed', disposed: v.disposed, disposal_value: +v.disposal_value || 0, note: [a.note, t('تحصيل') + ': ' + v.paid_from].filter(Boolean).join(' — ') }); L.audit('dispose', 'fixed_assets', id); UI.toast('تم استبعاد الأصل'); } }); };
  SP.assetSchedule = (id) => {
    const a = DB.get('fixed_assets', id); const rows = []; let ym = a.acquired.slice(0, 7); let acc = 0; const m = monthly(a);
    for (let i = 1; i <= (+a.life_months || 0); i++) { ym = nextM(ym); const v = i === +a.life_months ? U.r2(Math.max(0, (+a.cost || 0) - (+a.salvage || 0)) - acc) : U.r2(m); acc = U.r2(acc + v); rows.push({ i, ym, v, acc, nbv: U.r2((+a.cost || 0) - acc), done: U.monthEnd(ym) <= U.today() }); }
    UI.modal({ title: t('جدول الإهلاك') + ' — ' + a.name, icon: 'table-list', size: 'lg', buttons: [{ t: 'إغلاق' }, { t: 'طباعة', icon: 'print', fn: (el) => UI.printHtml(t('جدول الإهلاك') + ' — ' + a.name, el.querySelector('.modal-b').innerHTML) }],
      body: UI.table([{ t: '#', n: 1, k: 'i' }, { t: 'الشهر', f: (r) => U.fmonth(r.ym) }, { t: 'قسط الإهلاك', n: 1, f: (r) => U.n(r.v), sum: 1, sv: 'v' }, { t: 'مجمع الإهلاك', n: 1, f: (r) => U.n(r.acc) }, { t: 'صافي القيمة الدفترية', n: 1, f: (r) => U.n(r.nbv) }, { t: 'الحالة', f: (r) => (r.done ? UI.badge(t('مرحّل'), 'ok') : UI.badge(t('مستقبلي'), 'mute')) }], rows, { mascot: false, title: t('جدول الإهلاك') }) });
  };

  // ================= مكتب المحاسب: قائمة الإقفال الشهري وإقفال السنة =================
  SP.page('acc_desk', { t: 'مكتب المحاسب', i: 'list-check', g: 'finance', roles: ['accountant'],
    render() {
      const st = SP.state('acc_desk', { month: U.prevMonth(U.month()) }); const s = DB.settings(); const from = U.monthStart(st.month), to = U.monthEnd(st.month);
      const je = DB.all('journal_entries'); const drafts = je.filter((j) => j.status === 'draft'), appr = je.filter((j) => j.status === 'approved');
      const tb = L.balances(null, to); const dr = U.sum(Object.values(tb), 'dr'), cr = U.sum(Object.values(tb), 'cr');
      const pay = DB.all('payroll').filter((p) => p.month === st.month); const emps = DB.all('employees').filter((e) => e.status !== 'inactive');
      const negCash = Object.keys(tb).filter((c) => CASH(c) && tb[c].dr - tb[c].cr < -0.01);
      const drv = U.sum(DB.all('drivers'), (d) => L.driverCustody(d.id));
      const s1 = sofp(to); const cf = cfi(from, to); const unmapped = DB.all('accounting_accounts').filter((a) => !a.is_group && !a.ifrs);
      const stockNeg = L.products ? L.products().filter((p) => L.qty && L.qty(p.id) < 0).length : 0;
      const items = [
        [Math.abs(dr - cr) < 0.05, 'ميزان المراجعة متوازن', U.n(dr) + ' / ' + U.n(cr), 'accounting', 'tb'],
        [s1.ok, 'قائمة المركز المالي متوازنة', U.n(s1.T.A) + ' = ' + U.n(s1.T.LE), 'statements', 'sofp'],
        [cf.ok, 'مطابقة النقد في قائمة التدفقات', U.n(cf.close), 'statements', 'cfi'],
        [!drafts.length && !appr.length, 'لا توجد قيود يدوية معلّقة (مسودة أو بانتظار الترحيل)', drafts.length + ' / ' + appr.length, 'accounting', 'manual'],
        [!emps.length || pay.filter((p) => ['approved', 'paid'].includes(p.status)).length >= emps.length, 'اعتماد رواتب الشهر', pay.filter((p) => ['approved', 'paid'].includes(p.status)).length + ' / ' + emps.length, 'payroll', null],
        [!negCash.length, 'لا توجد أرصدة نقدية سالبة في الصندوق أو البنك', negCash.map((c) => L.accName(c)).join('، ') || '—', 'accounting', 'tb'],
        [Math.abs(drv) < 0.01, 'تسوية عهد السائقين النقدية', U.money(drv), 'deliveries', null],
        [!stockNeg, 'لا توجد أصناف برصيد سالب', String(stockNeg), 'products', null],
        [!unmapped.length, 'كل الحسابات مصنفة وفق IFRS', unmapped.length ? unmapped.length + ' ' + t('حساب') : '—', 'accounting', 'coa'],
        [!!s.lock_date && s.lock_date >= to, 'إقفال الفترة لمنع التعديل بأثر رجعي', s.lock_date || t('غير مقفلة'), null, null]];
      const done = items.filter((x) => x[0]).length;
      return SP.head('مكتب المحاسب', 'list-check', SP.monthPicker('acc_desk', st.month), { sub: t('قائمة الإقفال الشهري والتحقق قبل إصدار القوائم المالية') }) +
        UI.kpis([{ t: 'نسبة الجاهزية', i: 'gauge-high', v: U.pct((done / items.length) * 100, 0), tone: done === items.length ? 'ok' : 'warn' }, { t: 'قيود مسودة', i: 'file-pen', v: drafts.length, tone: drafts.length ? 'warn' : 'ok' }, { t: 'بانتظار الترحيل', i: 'hourglass-half', v: appr.length, tone: appr.length ? 'warn' : 'ok' }, { t: 'تاريخ الإقفال', i: 'lock', v: s.lock_date ? U.fdate(s.lock_date) : '—' }]) +
        `<div class="g g2"><div class="card export-area"><h3><i class="fas fa-list-check"></i>${t('قائمة إقفال الشهر')} ${U.fmonth(st.month)}</h3><ul class="chk-list" data-title="${esc(t('قائمة إقفال الشهر'))}">${items.map(([ok, l, v, pg, tb2]) => `<li class="chk ${ok ? 'ok' : 'no'}"><i class="fas fa-${ok ? 'circle-check' : 'circle-exclamation'}"></i><span style="flex:1">${esc(t(l))}<div class="faint" style="font-size:.76rem" data-nt>${esc(v)}</div></span>${pg ? `<button class="btn xs no-print" onclick="${tb2 ? `SP.set('${pg}',{tab:'${tb2}'});` : ''}SP.go('${pg}')">${t('فتح')}</button>` : ''}</li>`).join('')}</ul></div>
        <div><div class="card"><h3><i class="fas fa-lock"></i>${t('إقفال الفترات')}</h3><p class="faint" style="font-size:.84rem">${t('بعد الإقفال لا يمكن إنشاء أو تعديل قيود يدوية أو أصول بتاريخ يسبق تاريخ الإقفال.')}</p><div class="row"><input type="date" class="in" id="lockD" style="width:auto" value="${esc(s.lock_date || to)}"><button class="btn pri" onclick="SP.setLock(document.getElementById('lockD').value)"><i class="fas fa-lock"></i>${t('إقفال حتى هذا التاريخ')}</button>${s.lock_date && L.isAdmin() ? `<button class="btn" onclick="SP.setLock('')"><i class="fas fa-lock-open"></i>${t('فتح الفترات')}</button>` : ''}</div>
          <div class="fld mt"><label class="sw"><input type="checkbox" ${s.je_approval ? 'checked' : ''} onchange="DB.saveSettings({je_approval:this.checked}).then(()=>UI.toast('تم الحفظ'))"><span></span></label> ${t('اعتماد القيود اليدوية من مستخدم آخر قبل الترحيل (فصل المهام)')}</div></div>
        <div class="card"><h3><i class="fas fa-calendar-check"></i>${t('إقفال السنة المالية')}</h3><p class="faint" style="font-size:.84rem">${t('يُنشئ قيد إقفال يرحّل أرصدة الإيرادات والمصروفات إلى الأرباح المحتجزة في 31 ديسمبر، ثم يقفل السنة. قوائم الدخل لا تتأثر بقيد الإقفال.')}</p>
          <div class="row"><select class="in" id="ycY" data-nosearch style="width:auto">${[0, 1, 2, 3].map((i) => new Date().getFullYear() - i).map((y) => `<option ${y === new Date().getFullYear() - 1 ? 'selected' : ''}>${y}</option>`).join('')}</select><button class="btn" onclick="SP.yearClose(document.getElementById('ycY').value)"><i class="fas fa-calendar-check"></i>${t('إقفال السنة')}</button></div>
          ${DB.all('journal_entries').filter((j) => j.source === 'closing' && j.status === 'posted').map((j) => `<div class="faint mt" style="font-size:.8rem"><i class="fas fa-check ok"></i> ${esc(j.memo)} — <span class="mono">${esc(j.no)}</span></div>`).join('')}</div></div></div>`;
    } });
  SP.setLock = async (d) => { if (d && DB.all('journal_entries').some((j) => ['draft', 'approved'].includes(j.status) && U.dkey(j.date) <= d) && !(await UI.confirm(t('توجد قيود غير مرحّلة قبل هذا التاريخ. الإقفال سيمنع ترحيلها. متابعة؟')))) return; await DB.saveSettings({ lock_date: d || null }); L.audit('lock', 'settings', null, { lock_date: d }); UI.toast(d ? t('تم الإقفال حتى') + ' ' + d : t('تم فتح الفترات')); SP.render(); };
  SP.yearClose = async (y) => {
    const to = y + '-12-31'; if (DB.all('journal_entries').some((j) => j.source === 'closing' && j.status === 'posted' && U.dkey(j.date) === to)) return UI.toast(t('تم إقفال هذه السنة مسبقاً'), 'warn');
    const b = L.balances(y + '-01-01', to, { noClosing: true }); const lines = []; let net = 0;
    Object.entries(b).forEach(([c, x]) => { const ty = L.typeOf(c); if (ty !== 'revenue' && ty !== 'expense') return; const bal = U.r2(x.dr - x.cr); if (Math.abs(bal) < 0.005) return; lines.push(bal > 0 ? { acc: c, dr: 0, cr: bal } : { acc: c, dr: -bal, cr: 0 }); net += -bal; });
    if (!lines.length) return UI.toast(t('لا توجد أرصدة إيرادات أو مصروفات لهذه السنة'), 'warn');
    net = U.r2(net); lines.push(net >= 0 ? { acc: '3300', dr: 0, cr: net } : { acc: '3300', dr: -net, cr: 0 });
    if (!(await UI.confirm(t('سيتم إنشاء قيد إقفال السنة') + ' ' + y + ' — ' + t('صافي الربح المرحّل') + ': ' + U.money(net) + '. ' + t('ثم تُقفل السنة. متابعة؟')))) return;
    await DB.insert('journal_entries', { no: await DB.nextNo('CLS'), date: to, memo: t('قيد إقفال السنة المالية') + ' ' + y, lines, source: 'closing', status: 'posted', approved_by: DB.user.id, approved_at: new Date().toISOString() });
    const s = DB.settings(); if (!s.lock_date || s.lock_date < to) await DB.saveSettings({ lock_date: to }); L.audit('year_close', 'journal_entries', null, { year: y, net }); UI.toast(t('تم إقفال السنة') + ' ' + y);
  };
})();
