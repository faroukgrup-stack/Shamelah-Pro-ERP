/* ============================================================
   Shamelah Pro ERP — منطق الأعمال
   المخزون، الطلبات، التجهيز والتحميل والتسليم بالـQR، الفواتير، المقبوضات،
   المشتريات، المرتجعات، دفتر الأستاذ (IFRS)، أهداف المناديب، الموازنات، الإشعارات
   ============================================================ */
(function () {
  const U = SPUtil;
  const L = {};
  const S = () => DB.settings();
  const isOn = (r) => r && r.is_active !== false;

  // ---------------- أسماء ومراجع ----------------
  L.nm = (t, id, k) => { const r = DB.get(t, id); return r ? r[k || 'name'] || r.full_name || r.no || r.plate || '' : ''; };
  L.user = (uid) => DB.all('users_profiles').find((p) => p.user_id === uid) || null;
  L.userName = (uid) => { const p = L.user(uid); return p ? p.full_name : uid ? '—' : t('النظام / العميل'); };
  L.emp = (id) => DB.get('employees', id) || null;
  L.empName = (id) => { if (!id) return '—'; const e = L.emp(id); if (e) return e.full_name; const p = DB.all('users_profiles').find((x) => x.employee_id === id); return p ? p.full_name : '—'; };
  L.role = () => (DB.profile && DB.profile.role) || 'employee';
  L.isAdmin = () => ['owner', 'admin'].includes(L.role());
  L.myEmp = () => DB.profile && DB.profile.employee_id;
  // ربط حساب الدخول بالسائق: user_id ثم ملف الموظف ثم البريد/الهاتف — حتى لا تختفي شحنات السائق
  L.myDriver = () => {
    const u = (DB.user || {}); const prof = L.user(u.id) || {};
    const ds = DB.all('drivers');
    let d = ds.find((x) => x.user_id && x.user_id === u.id); if (d) return d;
    const empId = prof.employee_id || u.employee_id || L.myEmp();
    if (empId) { d = ds.find((x) => x.employee_id && x.employee_id === empId); if (d) return d; }
    const mail = String(u.email || prof.email || '').trim().toLowerCase();
    if (mail) { d = ds.find((x) => String(x.email || '').trim().toLowerCase() === mail); if (d) return d; }
    const ph = String(u.phone || prof.phone || '').replace(/\D/g, '').slice(-9);
    if (ph.length >= 9) { d = ds.find((x) => String(x.phone || '').replace(/\D/g, '').slice(-9) === ph); if (d) return d; }
    return null;
  };
  // ربط سائق بهذا الحساب (من شاشة السائق عندما لا يتعرف النظام عليه)
  L.linkMyDriver = async (driverId) => {
    const d = DB.get('drivers', driverId); if (!d) throw new Error('السائق غير موجود');
    if (d.user_id && d.user_id !== DB.user.id) throw new Error('هذا السائق مرتبط بحساب آخر');
    await DB.update('drivers', d.id, { user_id: DB.user.id });
    L.audit('link_user', 'drivers', d.id, { user_id: DB.user.id });
    return DB.get('drivers', d.id);
  };
  L.driverShipments = (drvId, statuses) => DB.all('deliveries')
    .filter((x) => x.driver_id === drvId && (!statuses || statuses.includes(x.status)));
  // أين توجد الشحنة الآن؟ المستودع / السيارة / العميل / مرتجعة
  L.shipWhere = (d) => {
    if (!d) return { k: 'unknown', t: 'غير معروفة', i: 'circle-question' };
    if (d.status === 'returned') return { k: 'returned', t: 'مرتجعة للمستودع', i: 'rotate-left' };
    if (['completed', 'closed'].includes(d.status)) return { k: 'delivered', t: 'تم التسليم للعملاء', i: 'circle-check' };
    if (d.status === 'out') return { k: 'vehicle', t: 'في سيارة السائق', i: 'truck-fast' };
    if (d.status === 'partial') return { k: 'vehicle', t: 'جزئية — الباقي في السيارة', i: 'truck-fast' };
    if (d.status === 'loaded') return { k: 'vehicle', t: 'محمّلة في السيارة — بانتظار استلام السائق', i: 'truck-ramp-box' };
    if (d.status === 'cancelled') return { k: 'cancelled', t: 'ملغاة', i: 'ban' };
    return { k: 'warehouse', t: 'في المستودع — قيد التحضير', i: 'warehouse' };
  };
  L.ROLE_NAMES = { owner: 'مالك الحساب', admin: 'مدير عام', branch_manager: 'مدير فرع', accountant: 'محاسب', warehouse: 'أمين مستودع', sales_rep: 'مندوب مبيعات', driver: 'سائق توصيل', cashier: 'كاشير / نقطة بيع', employee: 'موظف' };
  L.ACTIVITIES = [['grocery', 'بقالة'], ['market', 'سوبر ماركت'], ['warehouse', 'مستودعات'], ['distribution', 'شركة توزيع'], ['pharmacy', 'صيدلية'], ['retail', 'متجر تجزئة'], ['wholesale', 'جملة B2B'], ['services', 'شركة خدمات'], ['contracting', 'مقاولات وإنشاءات'], ['manufacturing', 'مصنع / إنتاج'], ['trading', 'شركة تجارية'], ['logistics', 'نقل وخدمات لوجستية'], ['restaurant', 'مطاعم ومقاهي'], ['other', 'أخرى']];

  // ---------------- الحسابات المالية للمستند ----------------
  L.vatOf = (p) => (p && p.vat_rate != null && p.vat_rate !== '' ? +p.vat_rate : +(DB.company && DB.company.vat_rate) || 0);
  L.calc = (lines, o = {}) => {
    const incl = o.incl != null ? o.incl : S().prices_include_vat !== false;
    const qk = o.qtyKey || 'qty';
    let sub = 0, cogs = 0;
    const g = lines.map((l) => { const q = +l[qk] || 0; const v = q * (+l.price || 0) * (1 - (+l.discount || 0) / 100); sub += v; cogs += q * (+l.cost || 0); return v; });
    const disc = Math.min(+o.discount || 0, sub); const ds = sub ? disc / sub : 0; let vat = 0;
    lines.forEach((l, i) => { const r = (+l.vat_rate || 0) / 100; const v = g[i] * (1 - ds); vat += incl ? v - v / (1 + r) : v * r; });
    vat = U.r2(vat); const fee = +o.delivery_fee || 0;
    const total = U.r2(incl ? sub - disc + fee : sub - disc + vat + fee);
    return { subtotal: U.r2(sub), discount: U.r2(disc), vat, delivery_fee: fee, total, net: U.r2(total - vat - fee), cogs: U.r2(cogs) };
  };
  L.lineFromProduct = (p, qty = 1, priceList) => ({
    product_id: p.id, name: p.name + (p.variant_label ? ' - ' + p.variant_label : ''), sku: p.sku || '', unit: p.unit || '', qty,
    price: +(priceList === 'wholesale' && +p.wholesale_price ? p.wholesale_price : p.sale_price) || 0, cost: +p.cost_price || 0,
    vat_rate: L.vatOf(p), discount: 0, picked: 0, loaded: 0, delivered: 0, returned: 0
  });

  // ---------------- المخزون ----------------
  let idxVer = -1, idx = null;
  L.stockIdx = () => {
    if (idxVer === DB.ver && idx) return idx;
    const byWh = {}, last = {}, veh = new Set(DB.all('warehouses').filter((w) => w.kind === 'vehicle').map((w) => w.id));
    const add = (wh, pid, q) => { if (!wh) return; (byWh[wh] = byWh[wh] || {}); byWh[wh][pid] = (byWh[wh][pid] || 0) + q; };
    DB.all('inventory_movements').forEach((m) => {
      add(m.to_wh, m.product_id, +m.qty); add(m.from_wh, m.product_id, -m.qty);
      if (!last[m.product_id] || m.date > last[m.product_id]) last[m.product_id] = m.date;
    });
    const total = {}, inVeh = {};
    Object.entries(byWh).forEach(([wh, ps]) => Object.entries(ps).forEach(([pid, q]) => { if (veh.has(wh)) inVeh[pid] = (inVeh[pid] || 0) + q; else total[pid] = (total[pid] || 0) + q; }));
    idx = { byWh, total, inVeh, last }; idxVer = DB.ver; return idx;
  };
  L.qty = (pid, wh) => { const i = L.stockIdx(); return U.r2(wh ? (i.byWh[wh] || {})[pid] || 0 : i.total[pid] || 0); };
  L.qtyVeh = (pid) => U.r2(L.stockIdx().inVeh[pid] || 0);
  L.products = () => DB.all('products').sort((a, b) => (a.sort || 0) - (b.sort || 0) || String(a.name).localeCompare(b.name, 'ar'));
  L.stockValue = () => U.sum(DB.all('products'), (p) => L.qty(p.id) * (+p.cost_price || 0)) + U.sum(DB.all('products'), (p) => L.qtyVeh(p.id) * (+p.cost_price || 0));
  L.lowStock = () => DB.all('products').filter((p) => +p.min_stock > 0 && L.qty(p.id) <= +p.min_stock);
  L.stagnant = (days) => { days = days || S().low_stock_days || 60; const lim = new Date(Date.now() - days * 864e5).toISOString(); const i = L.stockIdx(); return DB.all('products').filter((p) => L.qty(p.id) > 0 && (!i.last[p.id] || i.last[p.id] < lim || !DB.all('inventory_movements').some((m) => m.product_id === p.id && m.from_wh && m.date >= lim))); };
  L.expiring = (days = 30) => { const lim = U.addDays(U.today(), days); return DB.all('batches').filter((b) => b.expiry_date && b.expiry_date <= lim && +b.qty > 0); };
  L.mainWh = () => DB.all('warehouses').find((w) => w.kind === 'main') || DB.all('warehouses').find((w) => w.kind !== 'vehicle');
  L.stores = () => DB.all('warehouses').filter((w) => w.kind !== 'vehicle');
  L.move = (rows) => DB.insert('inventory_movements', rows.map((r) => Object.assign({ date: U.nowIso ? U.nowIso() : new Date().toISOString(), user_id: DB.user.id }, r)));
  L.vehicleWh = async (vehicleId) => {
    const v = DB.get('vehicles', vehicleId); if (!v) throw new Error('المركبة غير موجودة');
    let w = v.warehouse_id && DB.get('warehouses', v.warehouse_id);
    if (!w) { w = await DB.insert('warehouses', { name: t('سيارة') + ' ' + v.plate, code: 'VEH-' + v.plate, kind: 'vehicle', vehicle_id: v.id, branch_id: v.branch_id }); await DB.update('vehicles', v.id, { warehouse_id: w.id }); }
    return w;
  };
  // البحث عن منتج بالرمز: P:SKU أو SKU أو الباركود أو رقم التشغيلة B:...
  L.findByCode = (code) => {
    code = String(code || '').trim(); const up = code.toUpperCase();
    if (/^B:/i.test(code)) { const b = DB.all('batches').find((x) => String(x.batch_no).toUpperCase() === up.slice(2)); return b ? { product: DB.get('products', b.product_id), batch: b } : null; }
    const k = up.replace(/^P:/, '');
    const p = DB.all('products').find((x) => String(x.sku || '').toUpperCase() === k || String(x.barcode || '') === code.replace(/^P:/i, '') || x.id === code);
    if (p) return { product: p };
    const q = DB.all('qr_codes').find((x) => String(x.code).toUpperCase() === up);
    if (q && q.kind === 'product') return { product: DB.get('products', q.ref_id) };
    return null;
  };
  L.productCode = (p) => 'P:' + (p.sku || p.barcode || p.id);

  // ---------------- إشعارات وسجل التدقيق ----------------
  L.notify = (o) => DB.insert('notifications', Object.assign({ kind: 'info', read_by: [] }, o)).catch((e) => console.warn(e));
  L.audit = (action, table, id, details) => DB.insert('audit_logs', { user_id: DB.user.id, action, table_name: table, row_id: id || null, details: details || {}, at: new Date().toISOString() }).catch(() => {});
  L.myNotifs = () => {
    const uid = DB.user.id, r = L.role();
    return DB.all('notifications').filter((n) => n.user_id === uid || (!n.user_id && (!n.target_role || n.target_role === r || L.isAdmin() || (n.target_role === 'branch_manager' && r === 'branch_manager')))).sort((a, b) => (b.created_at > a.created_at ? 1 : -1));
  };
  L.unread = () => L.myNotifs().filter((n) => !(n.read_by || []).includes(DB.user.id));
  L.scanLog = (o) => DB.insert('scans', Object.assign({ user_id: DB.user.id, at: new Date().toISOString(), qty: 1 }, o)).catch(() => {});

  // ---------------- الطلبات ----------------
  L.createOrder = async (o) => {
    const c = L.calc(o.lines, o);
    const row = Object.assign({ source: 'manual', status: 'new', date: new Date().toISOString(), payment_status: 'unpaid', paid_amount: 0, delivery_required: false, warehouse_id: (L.mainWh() || {}).id }, o, c, {
      no: await DB.nextNo('SO'), track_code: DB.uuid().replace(/-/g, '').slice(0, 10).toUpperCase(),
      lines: o.lines.map((l) => Object.assign({ picked: 0, loaded: 0, delivered: 0, returned: 0 }, l))
    });
    if (!row.branch_id && row.warehouse_id) row.branch_id = (DB.get('warehouses', row.warehouse_id) || {}).branch_id || null;
    const ord = await DB.insert('sales_orders', row);
    L.audit('create', 'sales_orders', ord.id, { no: ord.no, total: ord.total });
    if (ord.delivery_required && S().notify.new_order !== false) L.notify({ target_role: 'warehouse', title: t('طلب جديد للتجهيز'), body: ord.no + ' — ' + (ord.customer_name || L.nm('customers', ord.customer_id)), kind: 'order', link: 'warehouse_ops', ref_id: ord.id });
    return ord;
  };
  L.custName = (o) => o.customer_name || L.nm('customers', o.customer_id) || t('عميل نقدي');
  L.setOrder = (o, patch) => DB.update('sales_orders', o.id, patch);
  // التجهيز: مسح QR المنتج يزيد الكمية المجهزة
  L.pickScan = async (orderId, code, qty = 1) => {
    const o = DB.get('sales_orders', orderId); const f = L.findByCode(code);
    if (!f || !f.product) return { ok: false, msg: 'رمز غير معروف' };
    const lines = JSON.parse(JSON.stringify(o.lines)); const ln = lines.find((l) => l.product_id === f.product.id && (+l.picked || 0) < +l.qty);
    if (!ln) return { ok: false, msg: lines.some((l) => l.product_id === f.product.id) ? 'تم تجهيز الكمية كاملة لهذا الصنف' : 'الصنف ليس ضمن هذا الطلب' };
    ln.picked = Math.min(+ln.qty, (+ln.picked || 0) + qty);
    const done = lines.every((l) => +l.picked >= +l.qty);
    await L.setOrder(o, { lines, status: done ? 'ready' : 'picking', picked_by: DB.user.id, picked_at: new Date().toISOString() });
    L.scanLog({ code, kind: 'product', action: 'pick', ref_type: 'sales_orders', ref_id: o.id, qty, result: 'ok' });
    return { ok: true, msg: f.product.name + ' (' + ln.picked + '/' + ln.qty + ')' + (done ? ' — ' + t('الطلب جاهز للتحميل') : '') };
  };
  L.pickAll = async (o) => { const lines = o.lines.map((l) => Object.assign({}, l, { picked: +l.qty })); await L.setOrder(o, { lines, status: 'ready', picked_by: DB.user.id, picked_at: new Date().toISOString() }); };

  // ---------------- الفواتير والمقبوضات ----------------
  L.invoiceFromOrder = async (o, qk = 'qty', extra = {}) => {
    const lines = o.lines.filter((l) => +l[qk] > 0).map((l) => Object.assign({}, l, { qty: +l[qk] }));
    if (!lines.length) return null;
    const ratio = U.sum(lines, (l) => l.qty * l.price) / (U.sum(o.lines, (l) => l.qty * l.price) || 1);
    const c = L.calc(lines, { discount: (+o.discount || 0) * ratio, delivery_fee: qk === 'qty' || ratio > 0 ? +o.delivery_fee || 0 : 0 });
    const inv = await DB.insert('invoices', Object.assign({ no: await DB.nextNo('INV'), kind: 'sale', order_id: o.id, customer_id: o.customer_id, rep_id: o.rep_id, branch_id: o.branch_id, pos_id: o.pos_id, date: new Date().toISOString(), lines, status: 'posted', paid: 0 }, c, extra));
    await L.setOrder(o, { invoice_id: inv.id });
    return inv;
  };
  L.returnInvoice = async (o, lines, note) => {
    lines = lines.filter((l) => +l.qty > 0); if (!lines.length) return null;
    const c = L.calc(lines, {});
    return DB.insert('invoices', Object.assign({ no: await DB.nextNo('RET'), kind: 'return', order_id: o && o.id, ref_invoice_id: o && o.invoice_id, customer_id: o && o.customer_id, rep_id: o && o.rep_id, branch_id: o && o.branch_id, pos_id: o && o.pos_id, date: new Date().toISOString(), lines, status: 'posted', paid: 0, note: note || '' }, c, { delivery_fee: 0 }));
  };
  L.invRemaining = (i) => U.r2((+i.total || 0) - (+i.paid || 0));
  L.syncOrderPay = async (orderId) => {
    const o = DB.get('sales_orders', orderId); if (!o) return;
    const paid = U.sum(DB.all('payments').filter((p) => p.direction === 'in' && (p.invoice_id === o.invoice_id && o.invoice_id)), 'amount');
    const tot = o.invoice_id ? +(DB.get('invoices', o.invoice_id) || {}).total : +o.total;
    await L.setOrder(o, { paid_amount: paid, payment_status: paid <= 0 ? 'unpaid' : paid + 0.01 >= tot ? 'paid' : 'partial' });
  };
  // تحصيل: إذا لم تُحدد فاتورة يوزَّع المبلغ على أقدم الفواتير المفتوحة للعميل
  L.receive = async ({ customer_id, invoice_id, amount, method = 'cash', account_code, collected_by, delivery_id, note, date }) => {
    amount = U.r2(amount); if (amount <= 0) throw new Error('المبلغ غير صحيح');
    const acc = account_code || (method === 'cash' ? '1100' : '1110');
    let targets = invoice_id ? [DB.get('invoices', invoice_id)] : DB.all('invoices').filter((i) => i.customer_id === customer_id && i.kind === 'sale' && i.status !== 'void' && L.invRemaining(i) > 0.009).sort((a, b) => (a.date > b.date ? 1 : -1));
    let left = amount; const out = [];
    for (const inv of targets) {
      if (left <= 0.009) break; const take = Math.min(left, Math.max(L.invRemaining(inv), invoice_id ? left : 0)); if (take <= 0) continue;
      out.push(await DB.insert('payments', { no: await DB.nextNo('RCV'), direction: 'in', party_type: 'customer', party_id: customer_id || inv.customer_id, invoice_id: inv.id, amount: U.r2(take), method, account_code: acc, date: date || new Date().toISOString(), collected_by: collected_by || DB.user.id, delivery_id, status: 'posted', note }));
      await DB.update('invoices', inv.id, { paid: U.r2((+inv.paid || 0) + take) }); left = U.r2(left - take);
      if (inv.order_id) await L.syncOrderPay(inv.order_id);
    }
    if (left > 0.009) out.push(await DB.insert('payments', { no: await DB.nextNo('RCV'), direction: 'in', party_type: 'customer', party_id: customer_id, amount: left, method, account_code: acc, date: date || new Date().toISOString(), collected_by: collected_by || DB.user.id, delivery_id, status: 'posted', note: note || t('دفعة مقدمة / غير موزعة') }));
    return out;
  };

  // بيع مباشر (نقطة البيع أو طلب بدون توصيل): إخراج من المخزن + فاتورة + تحصيل
  L.completeSale = async (o, pay) => {
    const wh = o.warehouse_id || (L.mainWh() || {}).id;
    await L.move(o.lines.map((l) => ({ type: 'sale_out', product_id: l.product_id, qty: +l.qty, unit_cost: +l.cost || 0, from_wh: wh, ref_type: 'sales_orders', ref_id: o.id, ref_no: o.no })));
    const lines = o.lines.map((l) => Object.assign({}, l, { picked: l.qty, delivered: l.qty }));
    await L.setOrder(o, { lines, status: 'completed' });
    const inv = await L.invoiceFromOrder(Object.assign({}, o, { lines }), 'qty');
    if (pay && pay.amount > 0) await L.receive({ customer_id: o.customer_id, invoice_id: inv.id, amount: Math.min(pay.amount, inv.total), method: pay.method, note: o.pos_id ? t('نقطة بيع') : '' });
    return inv;
  };

  // ---------------- الشحنات: التحميل في سيارة السائق والتسليم بالـQR ----------------
  L.createDelivery = async ({ driver_id, vehicle_id, order_ids, date, note }) => {
    if (!order_ids || !order_ids.length) throw new Error('اختر طلباً واحداً على الأقل');
    const drv = DB.get('drivers', driver_id); vehicle_id = vehicle_id || (drv && drv.vehicle_id);
    if (!vehicle_id) throw new Error('حدد المركبة');
    await L.vehicleWh(vehicle_id);
    const no = await DB.nextNo('SH');
    const firstOrder = DB.get('sales_orders', order_ids[0]);
    const d = await DB.insert('deliveries', { no, code: no, driver_id, vehicle_id, warehouse_id: (firstOrder && firstOrder.warehouse_id) || (L.mainWh() || {}).id, date: date || U.today(), status: 'preparing', order_ids, note });
    let seq = 1;
    for (const oid of order_ids) {
      const o = DB.get('sales_orders', oid);
      await DB.insert('delivery_items', { delivery_id: d.id, order_id: o.id, customer_id: o.customer_id, seq: seq++, status: 'pending', lines: o.lines.map((l) => ({ product_id: l.product_id, name: l.name, sku: l.sku, qty: +l.qty, price: +l.price, cost: +l.cost, vat_rate: l.vat_rate, discount: l.discount || 0, loaded: 0, delivered: 0, returned: 0 })) });
      await L.setOrder(o, { status: 'assigned', delivery_id: d.id });
    }
    if (drv) await DB.update('drivers', drv.id, { status: 'busy' });
    L.audit('create', 'deliveries', d.id, { no });
    return d;
  };
  L.dItems = (d) => DB.all('delivery_items').filter((i) => i.delivery_id === d.id).sort((a, b) => a.seq - b.seq);
  L.dTotals = (d) => {
    const items = L.dItems(d); let qty = 0, loaded = 0, delivered = 0, returned = 0, value = 0, dval = 0;
    items.forEach((i) => i.lines.forEach((l) => { qty += +l.qty; loaded += +l.loaded || 0; delivered += +l.delivered || 0; returned += +l.returned || 0; value += (+l.loaded || 0) * l.price; dval += (+l.delivered || 0) * l.price; }));
    return { items: items.length, qty, loaded, delivered, returned, value, dval, collected: U.sum(items, (i) => +i.collected_amount || 0), done: items.filter((i) => ['delivered', 'partial', 'rejected', 'returned'].includes(i.status)).length };
  };
  // مسح عند التحميل: QR الشحنة يعرضها، QR المنتج يزيد الكمية المحمّلة
  L.loadScan = async (d, code) => {
    if (String(code).toUpperCase() === String(d.code).toUpperCase()) return { ok: true, msg: 'شحنة' + ' ' + d.no };
    const f = L.findByCode(code); if (!f || !f.product) return { ok: false, msg: 'رمز غير معروف' };
    for (const it of L.dItems(d)) {
      const lines = JSON.parse(JSON.stringify(it.lines)); const ln = lines.find((l) => l.product_id === f.product.id && (+l.loaded || 0) < +l.qty);
      if (!ln) continue; ln.loaded = (+ln.loaded || 0) + 1;
      await DB.update('delivery_items', it.id, { lines, status: lines.every((l) => +l.loaded >= +l.qty) ? 'loaded' : 'pending' });
      L.scanLog({ code, kind: 'product', action: 'load', ref_type: 'deliveries', ref_id: d.id, result: 'ok' });
      return { ok: true, msg: f.product.name + ' (' + ln.loaded + '/' + ln.qty + ') — ' + L.custName(DB.get('sales_orders', it.order_id)) };
    }
    return { ok: false, msg: 'الصنف غير مطلوب في هذه الشحنة أو تم تحميله بالكامل' };
  };
  L.loadAllItems = async (d) => { for (const it of L.dItems(d)) await DB.update('delivery_items', it.id, { lines: it.lines.map((l) => Object.assign({}, l, { loaded: +l.qty })), status: 'loaded' }); };
  // تأكيد التحميل: نقل المخزون من المستودع إلى مستودع السيارة (عهدة السائق)
  L.confirmLoad = async (d) => {
    const v = await L.vehicleWh(d.vehicle_id); const moves = [];
    for (const it of L.dItems(d)) it.lines.forEach((l) => { if (+l.loaded > 0) moves.push({ type: 'load', product_id: l.product_id, qty: +l.loaded, unit_cost: +l.cost || 0, from_wh: d.warehouse_id, to_wh: v.id, ref_type: 'deliveries', ref_id: d.id, ref_no: d.no }); });
    if (!moves.length) throw new Error('لم يتم تحميل أي صنف بعد');
    await L.move(moves);
    for (const it of L.dItems(d)) {
      const o = DB.get('sales_orders', it.order_id);
      await L.setOrder(o, { status: 'loaded', lines: o.lines.map((l) => { const x = it.lines.find((y) => y.product_id === l.product_id); return Object.assign({}, l, { loaded: x ? x.loaded : 0 }); }) });
      if (S().sale_recognition === 'dispatch') { const oo = DB.get('sales_orders', o.id); if (!oo.invoice_id) await L.invoiceFromOrder(oo, 'loaded'); }
    }
    await DB.update('deliveries', d.id, { status: 'loaded', loaded_at: new Date().toISOString(), loaded_by: DB.user.id });
    const drv = DB.get('drivers', d.driver_id);
    if (drv && drv.user_id) L.notify({ user_id: drv.user_id, title: t('شحنة جاهزة للانطلاق'), body: d.no + ' — ' + L.dItems(d).length + ' ' + t('عميل'), kind: 'delivery', link: 'shipments', ref_id: d.id });
    L.notify({ target_role: 'branch_manager', title: t('تم تحميل شحنة'), body: d.no + ' — ' + (drv ? drv.name : ''), kind: 'delivery', link: 'shipments', ref_id: d.id });
    L.audit('load', 'deliveries', d.id, { moves: moves.length });
  };
  // بضاعة الشحنة المتبقية داخل السيارة (لكل صنف)
  L.shipPending = (d) => {
    const out = {};
    L.dItems(d).forEach((it) => it.lines.forEach((l) => {
      const q = Math.max(0, (+l.loaded || 0) - (+l.delivered || 0) - (+l.returned || 0));
      if (q > 0) out[l.product_id] = U.r2((out[l.product_id] || 0) + q);
    }));
    return out;
  };
  // استلام السائق للشحنة: لا تصبح «في الطريق» إلا بعد تأكيد السائق (أو تأكيد المدير نيابةً عنه صراحةً)
  L.startTrip = async (d, o = {}) => {
    d = DB.get('deliveries', d.id) || d;
    if (!['loaded', 'preparing'].includes(d.status)) throw new Error(t('لا يمكن بدء الرحلة في هذه الحالة'));
    const drv = DB.get('drivers', d.driver_id);
    const me = L.myDriver();
    const isDrv = !!(drv && me && drv.id === me.id) || (drv && drv.user_id && drv.user_id === DB.user.id);
    const byManager = !!o.byManager;
    if (!isDrv && !byManager) throw new Error(t('استلام الشحنة متاح للسائق المخصص فقط — أو يؤكده المدير نيابةً عنه'));
    const at = new Date().toISOString();
    await DB.update('deliveries', d.id, {
      status: 'out', started_at: at, received_by_driver_at: at,
      received_by: isDrv ? DB.user.id : (o.byManager ? DB.user.id : null)
    });
    for (const it of L.dItems(d)) await L.setOrder(DB.get('sales_orders', it.order_id), { status: 'out' });
    if (drv && drv.user_id && !isDrv) L.notify({ user_id: drv.user_id, title: t('شحنة خرجت في الطريق'), body: d.no + ' — ' + t('بدأت الرحلة'), kind: 'delivery', link: 'shipments', ref_id: d.id });
    L.audit('start_trip', 'deliveries', d.id, { by: isDrv ? 'driver' : 'manager', items: Object.keys(L.shipPending(d)).length });
    return true;
  };
  // إرجاع الشحنة بالكامل إلى المستودع (رفض العميل / إلغاء الفاتورة / إلغاء الرحلة)
  L.returnShipment = async (d, o = {}) => {
    d = DB.get('deliveries', d.id) || d;
    if (['completed', 'closed', 'returned', 'cancelled'].includes(d.status)) throw new Error(t('لا يمكن إرجاع شحنة منتهية'));
    const reason = o.reason || t('إرجاع للمستودع');
    const items = L.dItems(d);
    const bal = d.vehicle_id ? L.vehicleBalance(d) : {};
    const pend = L.shipPending(d);
    // إعادة ما في السيارة إلى مستودع الشحنة (لا أكثر من الرصيد الفعلي للسيارة)
    const moves = [];
    Object.entries(pend).forEach(([pid, q]) => {
      const take = Math.min(+q, +(bal[pid] || 0));
      if (take > 0) moves.push({ type: 'return_to_wh', product_id: pid, qty: take, unit_cost: +(DB.get('products', pid) || {}).cost_price || 0, from_wh: (DB.get('vehicles', d.vehicle_id) || {}).warehouse_id, to_wh: d.warehouse_id, ref_type: 'deliveries', ref_id: d.id, ref_no: d.no, note: reason });
    });
    if (moves.length) await L.move(moves);
    // تحديث المرتجعات المسجلة في السيارة إلى مستلمة بالمستودع
    for (const r of DB.all('returns').filter((x) => x.delivery_id === d.id && x.status === 'in_vehicle')) {
      await DB.update('returns', r.id, { status: 'restocked', received_by: DB.user.id, received_at: new Date().toISOString(), warehouse_id: d.warehouse_id });
    }
    let anyDelivered = false;
    for (const it of items) {
      const lines = it.lines.map((l) => Object.assign({}, l, { returned: U.r2((+l.returned || 0) + Math.max(0, (+l.loaded || 0) - (+l.delivered || 0) - (+l.returned || 0))) }));
      const delivered = lines.some((l) => +l.delivered > 0);
      anyDelivered = anyDelivered || delivered;
      await DB.update('delivery_items', it.id, { lines, status: delivered ? 'partial' : 'returned', reason: it.reason || reason });
      const ord = DB.get('sales_orders', it.order_id);
      if (!ord) continue;
      const inv = ord.invoice_id ? DB.get('invoices', ord.invoice_id) : null;
      if (o.cancelInvoice && !delivered) {
        // لم يُسلّم شيء: إلغاء الفاتورة وإرجاع الطلب — ويبقى الصنف مخزوناً بالمستودع
        if (inv && inv.status !== 'void' && !(+inv.paid > 0)) await DB.update('invoices', inv.id, { status: 'void', note: ((inv.note || '') + ' — ' + reason).trim() });
        else if (inv && inv.status !== 'void') await L.returnInvoice(ord, ord.lines.map((l) => Object.assign({}, l, { qty: +l.qty })), reason);
        await L.setOrder(ord, { status: 'cancelled' });
        L.notify({ target_role: 'sales_rep', title: t('إلغاء طلب ومرتجع'), body: ord.no + ' — ' + L.custName(ord) + ' — ' + reason, kind: 'return', link: 'orders', ref_id: ord.id });
      } else {
        await L.setOrder(ord, { status: delivered ? 'partial' : 'returned' });
        L.notify({ target_role: 'sales_rep', title: t('شحنة مرتجعة'), body: ord.no + ' — ' + L.custName(ord) + ' — ' + reason, kind: 'return', link: 'orders', ref_id: ord.id });
      }
    }
    await DB.update('deliveries', d.id, {
      status: 'returned', returned_at: new Date().toISOString(), unloaded_at: new Date().toISOString(),
      return_reason: reason, invoice_cancelled: !!o.cancelInvoice, completed_at: new Date().toISOString()
    });
    const drv = DB.get('drivers', d.driver_id);
    if (drv && drv.status === 'busy' && !DB.all('deliveries').some((x) => x.driver_id === drv.id && x.id !== d.id && ['loaded', 'out', 'partial'].includes(x.status))) await DB.update('drivers', drv.id, { status: 'available' });
    L.notify({ target_role: 'warehouse', title: t('شحنة عادت للمستودع'), body: d.no + ' — ' + reason, kind: 'return', link: 'warehouse_ops', ref_id: d.id });
    L.notify({ target_role: 'branch_manager', title: t('إرجاع شحنة'), body: d.no + ' — ' + reason, kind: 'return', link: 'shipments', ref_id: d.id });
    L.audit('return_shipment', 'deliveries', d.id, { reason, cancelInvoice: !!o.cancelInvoice, moves: moves.length });
    return { moves: moves.length, qty: U.r2(U.sum(moves, 'qty')), anyDelivered };
  };
  // QR موحّد: رقم الشحنة/الطلب/الفاتورة/الصنف يعطي نفس بطاقة الشحنة أينما مُسح
  L.resolveScan = (code) => {
    const raw = String(code == null ? '' : code).trim(); const norm = (x) => String(x || '').toUpperCase().replace(/[\s:_-]/g, '');
    const up = norm(raw); const out = { code: raw, kind: null, delivery: null, order: null, product: null, batch: null, warehouse: null, vehicle: null };
    if (!up) return out;
    const ds = DB.all('deliveries');
    let d = ds.find((x) => norm(x.code) === up || norm(x.no) === up || norm('SH' + x.no) === up);
    if (d) { out.kind = 'delivery'; out.delivery = d; }
    if (!d) {
      const o = DB.all('sales_orders').find((x) => norm(x.no) === up || norm(x.track_code) === up || norm('SO' + x.no) === up);
      if (o) { out.kind = 'order'; out.order = o; if (o.delivery_id) out.delivery = DB.get('deliveries', o.delivery_id); }
    }
    if (!out.kind) {
      const inv = DB.all('invoices').find((x) => norm(x.no) === up);
      if (inv) { out.kind = 'invoice'; out.order = DB.all('sales_orders').find((o) => o.invoice_id === inv.id) || null; if (out.order && out.order.delivery_id) out.delivery = DB.get('deliveries', out.order.delivery_id); out.invoice = inv; }
    }
    if (!out.kind) {
      const f = L.findByCode(raw) || {};
      if (f.product) { out.kind = 'product'; out.product = f.product; }
      else if (f.batch) { out.kind = 'batch'; out.batch = f.batch; }
      else if (f.warehouse) { out.kind = 'warehouse'; out.warehouse = f.warehouse; }
      else if (f.vehicle) { out.kind = 'vehicle'; out.vehicle = f.vehicle; }
    }
    return out;
  };
  // التسليم للعميل: كامل / جزئي / رفض — مع إثبات صورة وتوقيع وموقع، وتحصيل نقدي اختياري
  L.deliver = async (it, o) => {
    const d = DB.get('deliveries', it.delivery_id); const ord = DB.get('sales_orders', it.order_id); const v = await L.vehicleWh(d.vehicle_id);
    const lines = it.lines.map((l) => {
      const loaded = +l.loaded || 0;
      const del = o.mode === 'full' ? loaded : o.mode === 'rejected' ? 0 : Math.min(loaded, Math.max(0, +((o.qtys || {})[l.product_id] ?? loaded)));
      return Object.assign({}, l, { delivered: del, returned: U.r2(loaded - del) });
    });
    const status = o.mode === 'rejected' ? 'rejected' : lines.every((l) => l.returned <= 0) ? 'delivered' : lines.some((l) => l.delivered > 0) ? 'partial' : 'rejected';
    const moves = lines.filter((l) => l.delivered > 0).map((l) => ({ type: 'sale_out', product_id: l.product_id, qty: l.delivered, unit_cost: +l.cost || 0, from_wh: v.id, ref_type: 'sales_orders', ref_id: ord.id, ref_no: ord.no }));
    if (moves.length) await L.move(moves);
    await DB.update('delivery_items', it.id, { lines, status, proof_photo: o.photo || '', signature: o.signature || '', receiver_name: o.receiver || '', note: o.note || '', reason: o.reason || '', lat: o.lat || null, lng: o.lng || null, delivered_at: new Date().toISOString(), collected_amount: +o.collected || 0 });
    const olines = ord.lines.map((l) => { const x = lines.find((y) => y.product_id === l.product_id); return Object.assign({}, l, { delivered: x ? x.delivered : 0, returned: x ? x.returned : 0 }); });
    await L.setOrder(ord, { status, lines: olines });
    let inv = ord.invoice_id ? DB.get('invoices', ord.invoice_id) : null;
    const fresh = DB.get('sales_orders', ord.id);
    if (!inv && status !== 'rejected') inv = await L.invoiceFromOrder(fresh, 'delivered');
    else if (inv && S().sale_recognition === 'dispatch') { const back = lines.filter((l) => l.returned > 0).map((l) => Object.assign({}, l, { qty: l.returned })); if (back.length) await L.returnInvoice(fresh, back, t('مرتجع عند التسليم')); }
    const back = lines.filter((l) => l.returned > 0);
    if (back.length) {
      await DB.insert('returns', { no: await DB.nextNo('RT'), order_id: ord.id, invoice_id: inv && inv.id, delivery_id: d.id, customer_id: ord.customer_id, driver_id: d.driver_id, date: new Date().toISOString(), lines: back.map((l) => ({ product_id: l.product_id, name: l.name, qty: l.returned, price: l.price, cost: l.cost })), reason: o.reason || (status === 'rejected' ? t('رفض الاستلام') : t('تسليم جزئي')), status: 'in_vehicle', warehouse_id: d.warehouse_id });
    }
    if (+o.collected > 0 && inv) await L.receive({ customer_id: ord.customer_id, invoice_id: inv.id, amount: Math.min(+o.collected, inv.total), method: 'cash', account_code: '1150', collected_by: DB.user.id, delivery_id: d.id, note: t('تحصيل عند التسليم') + ' ' + d.no });
    L.scanLog({ code: ord.no, kind: 'order', action: 'deliver', ref_type: 'delivery_items', ref_id: it.id, result: status, lat: o.lat, lng: o.lng });
    // إشعارات المدير والمستودع والمندوب
    const msg = ord.no + ' — ' + L.custName(ord) + ' — ' + UI.stLabel(status);
    if (S().notify.delivery !== false) L.notify({ target_role: 'branch_manager', title: t('تحديث تسليم'), body: msg, kind: 'delivery', link: 'shipments', ref_id: d.id });
    if (back.length) L.notify({ target_role: 'warehouse', title: t('مرتجع في سيارة السائق'), body: msg, kind: 'return', link: 'returns', ref_id: d.id });
    const rep = ord.rep_id && DB.all('users_profiles').find((p) => p.employee_id === ord.rep_id);
    if (rep) L.notify({ user_id: rep.user_id, title: t('تحديث تسليم لعميلك'), body: msg, kind: 'delivery', link: 'orders', ref_id: ord.id });
    // اكتمال الشحنة
    const all = L.dItems(DB.get('deliveries', d.id));
    if (all.every((x) => ['delivered', 'partial', 'rejected', 'returned'].includes(x.status))) {
      await DB.update('deliveries', d.id, { status: all.some((x) => x.status !== 'delivered') ? 'partial' : 'completed', completed_at: new Date().toISOString(), cash_collected: U.sum(all, 'collected_amount') });
    } else await DB.update('deliveries', d.id, { cash_collected: U.sum(all, 'collected_amount') });
    return status;
  };
  // تفريغ المرتجعات من السيارة إلى المستودع (بالمسح أو دفعة واحدة)
  L.vehicleBalance = (d) => { const v = DB.get('vehicles', d.vehicle_id); const w = v && v.warehouse_id; return w ? (L.stockIdx().byWh[w] || {}) : {}; };
  L.unload = async (d, qtys) => {
    const v = await L.vehicleWh(d.vehicle_id); const bal = L.vehicleBalance(d); const moves = [];
    Object.entries(qtys || bal).forEach(([pid, q]) => { q = Math.min(+q, bal[pid] || 0); if (q > 0) moves.push({ type: 'return_to_wh', product_id: pid, qty: q, unit_cost: +(DB.get('products', pid) || {}).cost_price || 0, from_wh: v.id, to_wh: d.warehouse_id, ref_type: 'deliveries', ref_id: d.id, ref_no: d.no }); });
    if (moves.length) await L.move(moves);
    for (const r of DB.all('returns').filter((x) => x.delivery_id === d.id && x.status === 'in_vehicle')) await DB.update('returns', r.id, { status: 'received', received_by: DB.user.id, received_at: new Date().toISOString(), warehouse_id: d.warehouse_id });
    await DB.update('deliveries', d.id, { unloaded_at: new Date().toISOString() });
    return moves.length;
  };
  // إغلاق الشحنة: تسليم النقدية من عهدة السائق إلى الصندوق
  L.closeDelivery = async (d, handed) => {
    handed = U.r2(handed);
    if (handed > 0) await DB.insert('payments', { no: await DB.nextNo('TRF'), direction: 'transfer', party_type: 'driver', party_id: d.driver_id, amount: handed, method: 'cash', account_code: '1100', date: new Date().toISOString(), collected_by: DB.user.id, delivery_id: d.id, status: 'posted', note: t('تسليم عهدة نقدية') + ' ' + d.no });
    await DB.update('deliveries', d.id, { status: 'closed', cash_handed: U.r2((+d.cash_handed || 0) + handed) });
    const drv = DB.get('drivers', d.driver_id); if (drv) await DB.update('drivers', drv.id, { status: 'available' });
  };
  L.driverCustody = (driverId) => {
    const drv = DB.get('drivers', driverId); if (!drv) return 0;
    const coll = U.sum(DB.all('payments').filter((p) => p.account_code === '1150' && p.direction === 'in' && (p.collected_by === drv.user_id || DB.all('deliveries').some((d) => d.id === p.delivery_id && d.driver_id === driverId))), 'amount');
    const handed = U.sum(DB.all('payments').filter((p) => p.direction === 'transfer' && p.party_id === driverId), 'amount');
    return U.r2(coll - handed);
  };

  // ---------------- المشتريات والمخزون ----------------
  L.receivePO = async (po, qtys) => {
    const wh = po.warehouse_id || (L.mainWh() || {}).id; const lines = po.lines.map((l) => Object.assign({}, l, { received: +((qtys || {})[l.product_id] ?? l.qty) }));
    const moves = [];
    for (const l of lines) {
      if (!(l.received > 0)) continue; const p = DB.get('products', l.product_id);
      if (p) { const oldQ = Math.max(0, L.qty(p.id) + L.qtyVeh(p.id)); const avg = oldQ + l.received > 0 ? (oldQ * (+p.cost_price || 0) + l.received * +l.price) / (oldQ + l.received) : +l.price; await DB.update('products', p.id, { cost_price: U.r2(avg) }); }
      moves.push({ type: 'purchase_in', product_id: l.product_id, qty: l.received, unit_cost: +l.price, to_wh: wh, ref_type: 'purchase_orders', ref_id: po.id, ref_no: po.no });
      if (l.batch_no) await DB.insert('batches', { product_id: l.product_id, batch_no: l.batch_no, expiry_date: l.expiry || null, warehouse_id: wh, qty: l.received, supplier_id: po.supplier_id });
    }
    if (!moves.length) throw new Error('لا توجد كميات للاستلام');
    await L.move(moves);
    const c = L.calc(lines.map((l) => Object.assign({}, l, { qty: l.received })), { incl: false, discount: po.discount });
    await DB.update('purchase_orders', po.id, Object.assign({ status: 'received', received_at: new Date().toISOString(), received_by: DB.user.id, lines }, { subtotal: c.subtotal, vat: c.vat, total: c.total }));
    L.audit('receive', 'purchase_orders', po.id, { no: po.no });
  };
  L.supplierPay = async (supplier_id, amount, method, purchase_id, note) => DB.insert('payments', { no: await DB.nextNo('PAY'), direction: 'out', party_type: 'supplier', party_id: supplier_id, purchase_id, amount: U.r2(amount), method, account_code: method === 'cash' ? '1100' : '1110', date: new Date().toISOString(), status: 'posted', note })
    .then(async (p) => { if (purchase_id) { const po = DB.get('purchase_orders', purchase_id); await DB.update('purchase_orders', po.id, { paid: U.r2((+po.paid || 0) + amount) }); } return p; });
  L.transfer = async (from, to, lines, note) => {
    if (from === to) throw new Error('اختر مستودعين مختلفين');
    const ref = await DB.nextNo('TR');
    await L.move(lines.filter((l) => +l.qty > 0).map((l) => ({ type: 'transfer', product_id: l.product_id, qty: +l.qty, unit_cost: +(DB.get('products', l.product_id) || {}).cost_price || 0, from_wh: from, to_wh: to, ref_type: 'transfer', ref_no: ref, note })));
    return ref;
  };
  L.approveCount = async (c) => {
    const moves = [];
    c.lines.forEach((l) => { const diff = U.r2((+l.counted || 0) - L.qty(l.product_id, c.warehouse_id)); if (Math.abs(diff) > 0.0001) moves.push({ type: 'adjust', product_id: l.product_id, qty: Math.abs(diff), unit_cost: +(DB.get('products', l.product_id) || {}).cost_price || 0, from_wh: diff < 0 ? c.warehouse_id : null, to_wh: diff > 0 ? c.warehouse_id : null, ref_type: 'stock_counts', ref_id: c.id, ref_no: c.no, note: t('تسوية جرد') }); });
    if (moves.length) await L.move(moves);
    await DB.update('stock_counts', c.id, { status: 'approved', approved_by: DB.user.id });
    return moves.length;
  };
  // مرتجع عميل بعد البيع (من نقطة البيع أو الفاتورة)
  L.customerReturn = async ({ invoice, lines, warehouse_id, refund, method, reason }) => {
    const o = invoice.order_id ? DB.get('sales_orders', invoice.order_id) : { id: null, customer_id: invoice.customer_id, rep_id: invoice.rep_id, branch_id: invoice.branch_id, pos_id: invoice.pos_id, invoice_id: invoice.id };
    const ri = await L.returnInvoice(Object.assign({}, o, { invoice_id: invoice.id }), lines, reason);
    await L.move(lines.filter((l) => +l.qty > 0).map((l) => ({ type: 'customer_return', product_id: l.product_id, qty: +l.qty, unit_cost: +l.cost || 0, to_wh: warehouse_id, ref_type: 'invoices', ref_id: ri.id, ref_no: ri.no })));
    await DB.insert('returns', { no: await DB.nextNo('RT'), order_id: o.id, invoice_id: invoice.id, customer_id: invoice.customer_id, date: new Date().toISOString(), lines, reason, status: 'restocked', warehouse_id, refund_amount: +refund || 0, received_by: DB.user.id, received_at: new Date().toISOString() });
    if (+refund > 0) await DB.insert('payments', { no: await DB.nextNo('REF'), direction: 'out', party_type: 'customer', party_id: invoice.customer_id, invoice_id: ri.id, amount: +refund, method: method || 'cash', account_code: method === 'bank' ? '1110' : '1100', date: new Date().toISOString(), status: 'posted', note: t('رد مبلغ مرتجع') });
    if (S().notify.returns !== false) L.notify({ target_role: 'branch_manager', title: t('مرتجع عميل'), body: ri.no + ' — ' + U.money(ri.total), kind: 'return', link: 'returns' });
    return ri;
  };

  // ---------------- دفتر الأستاذ العام (IFRS) — يُشتق من المستندات ----------------
  L.ACC = () => { const m = {}; DB.all('accounting_accounts').forEach((a) => (m[a.code] = a)); return m; };
  L.accName = (c) => { const a = L.ACC()[c]; return a ? a.name : c; };
  L.journal = (from, to, opt) => {
    const E = []; const inR = (d) => U.inRange(d, from, to);
    const add = (date, no, memo, src, lines, ref) => { const ls = lines.filter((l) => Math.abs(l[1] || 0) > 0.0049 || Math.abs(l[2] || 0) > 0.0049).map(([acc, dr, cr]) => ({ acc, dr: U.r2(dr || 0), cr: U.r2(cr || 0) })); if (ls.length && inR(date)) E.push({ date: U.dkey(date), no, memo, src, lines: ls, ref, cc: (ref && CC[ref]) || null }); };
    const open = DB.company && DB.company.created_at ? DB.company.created_at : '2000-01-01';
    // V8: مركز التكلفة لكل مستند (المصروفات، الفواتير، المشتريات، القيود، الأصول، رواتب موظفي المركز)
    const CC = {}; const ccOf = (tb, f) => DB.all(tb).forEach((r) => { const c = f ? f(r) : r.cost_center_id; if (c) CC[r.id] = c; });
    ['expenses', 'invoices', 'purchase_orders', 'fixed_assets'].forEach((tb) => ccOf(tb));
    ccOf('journal_entries', (j) => j.cost_center_id || (j.cost_center && DB.get('cost_centers', j.cost_center) ? j.cost_center : null));
    ccOf('payroll', (p) => (DB.get('employees', p.employee_id) || {}).cost_center_id);
    DB.all('customers').forEach((c) => +c.opening_balance && add(open, 'OB', t('رصيد افتتاحي') + ' — ' + c.name, 'opening', [['1200', +c.opening_balance, 0], ['3900', 0, +c.opening_balance]]));
    DB.all('suppliers').forEach((s) => +s.opening_balance && add(open, 'OB', t('رصيد افتتاحي') + ' — ' + s.name, 'opening', [['3900', +s.opening_balance, 0], ['2100', 0, +s.opening_balance]]));
    DB.all('invoices').filter((i) => i.status !== 'void').forEach((i) => {
      const net = U.r2(i.total - i.vat - (+i.delivery_fee || 0));
      if (i.kind === 'return') add(i.date, i.no, t('مردودات مبيعات'), 'invoice', [['4150', net, 0], ['2200', +i.vat, 0], ['1200', 0, +i.total], ['1300', +i.cogs, 0], ['5100', 0, +i.cogs]], i.id);
      else add(i.date, i.no, t('فاتورة مبيعات') + ' — ' + (L.nm('customers', i.customer_id) || t('نقدي')), 'invoice', [['1200', +i.total, 0], ['4100', 0, net], ['2200', 0, +i.vat], ['4200', 0, +i.delivery_fee || 0], ['5100', +i.cogs, 0], ['1300', 0, +i.cogs]], i.id);
    });
    DB.all('payments').filter((p) => p.status !== 'void').forEach((p) => {
      const a = p.account_code || '1100';
      if (p.direction === 'in') add(p.date, p.no, t('تحصيل من عميل'), 'payment', [[a, +p.amount, 0], ['1200', 0, +p.amount]], p.id);
      else if (p.direction === 'transfer') add(p.date, p.no, t('تسليم عهدة السائق للصندوق'), 'payment', [['1100', +p.amount, 0], ['1150', 0, +p.amount]], p.id);
      else if (p.party_type === 'supplier') add(p.date, p.no, t('سداد لمورد'), 'payment', [['2100', +p.amount, 0], [a, 0, +p.amount]], p.id);
      else if (p.party_type === 'customer') add(p.date, p.no, t('رد مبلغ لعميل'), 'payment', [['1200', +p.amount, 0], [a, 0, +p.amount]], p.id);
    });
    DB.all('purchase_orders').filter((p) => p.status === 'received').forEach((p) => add(p.received_at || p.date, p.no, t('فاتورة مشتريات') + ' — ' + L.nm('suppliers', p.supplier_id), 'purchase', [['1300', U.r2(p.total - p.vat), 0], ['1400', +p.vat, 0], ['2100', 0, +p.total]], p.id));
    DB.all('expenses').filter((e) => e.status !== 'void').forEach((e) => add(e.date, e.no || 'EXP', t('مصروف') + ' — ' + (e.note || L.accName(e.account_code)), 'expense', [[e.account_code || '6900', +e.amount, 0], ['1400', +e.vat || 0, 0], [e.paid_from || '1100', 0, U.r2(+e.amount + (+e.vat || 0))]], e.id));
    DB.all('payroll').filter((p) => ['approved', 'paid'].includes(p.status)).forEach((p) => {
      const gross = U.r2(+p.base + +p.allowances + +p.bonuses); const nm = L.empName(p.employee_id); const d = U.monthEnd(p.month);
      add(d, 'PR-' + p.month, t('رواتب') + ' ' + p.month + ' — ' + nm, 'payroll', [['6100', gross, 0], ['6110', +p.commission, 0], ['1250', 0, +p.advances], ['4900', 0, +p.deductions], ['2300', 0, +p.net]], p.id);
      if (p.status === 'paid') add(p.paid_date || d, 'PRP-' + p.month, t('صرف راتب') + ' — ' + nm, 'payroll', [['2300', +p.net, 0], ['1100', 0, +p.net]], p.id);
    });
    DB.all('employee_txns').filter((x) => x.kind === 'advance').forEach((x) => add(x.date, 'ADV', t('سلفة موظف') + ' — ' + L.empName(x.employee_id), 'hr', [['1250', +x.amount, 0], ['1100', 0, +x.amount]], x.id));
    DB.all('inventory_movements').forEach((m) => {
      const v = U.r2((+m.qty || 0) * (+m.unit_cost || 0)); if (!v) return;
      if (m.type === 'opening') add(m.date, m.ref_no || 'OB', t('مخزون افتتاحي'), 'stock', [['1300', v, 0], ['3900', 0, v]], m.id);
      if (m.type === 'adjust' && m.to_wh) add(m.date, m.ref_no || 'ADJ', t('فائض جرد'), 'stock', [['1300', v, 0], ['5200', 0, v]], m.id);
      if ((m.type === 'adjust' || m.type === 'damage') && m.from_wh && !m.to_wh) add(m.date, m.ref_no || 'ADJ', m.type === 'damage' ? t('إتلاف مخزون') : t('عجز جرد'), 'stock', [['5200', v, 0], ['1300', 0, v]], m.id);
    });
    // القيود اليدوية: تدخل الدفاتر بعد الاعتماد/الترحيل فقط (المسودات لا تؤثر)
    DB.all('journal_entries').filter((j) => !j.status || j.status === 'posted').forEach((j) => { if (j.source === 'closing' && opt && opt.noClosing) return; add(j.date, j.no, j.memo, j.source === 'closing' ? 'closing' : 'manual', (j.lines || []).map((l) => [l.acc, +l.dr || 0, +l.cr || 0]), j.id); });
    // الأصول الثابتة (IAS 16): الاقتناء + الإهلاك الشهري بطريقة القسط الثابت + الاستبعاد
    if (window.SPIFRS) SPIFRS.assetEntries(add);
    return E.sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0));
  };
  L.balances = (from, to, opt) => { const b = {}; L.journal(from, to, opt).forEach((e) => e.lines.forEach((l) => { b[l.acc] = b[l.acc] || { dr: 0, cr: 0 }; b[l.acc].dr += l.dr; b[l.acc].cr += l.cr; })); return b; };
  L.typeOf = (code) => { const a = L.ACC()[code]; if (a) return a.type; const c = String(code)[0]; return { 1: 'asset', 2: 'liability', 3: 'equity', 4: 'revenue', 5: 'expense', 6: 'expense' }[c] || 'expense'; };
  // V8: تقرير مراكز التكلفة / المشاريع — الإيرادات والتكاليف من نفس دفتر الأستاذ (يشمل المراكز الفرعية)
  L.ccTree = (id) => { const out = [id]; const walk = (p) => DB.all('cost_centers').filter((c) => c.parent_id === p && !out.includes(c.id)).forEach((c) => { out.push(c.id); walk(c.id); }); walk(id); return out; };
  L.ccReport = (from, to, J) => {
    const jr = J || L.journal(from, to); const m = {};
    DB.all('cost_centers').forEach((c) => { m[c.id] = { cc: c, rev: 0, cost: 0, cogs: 0, labor: 0, dep: 0, purch: 0, invoiced: 0, collected: 0, entries: 0 }; });
    jr.forEach((e) => { const r = e.cc && m[e.cc]; if (!r) return; r.entries++;
      e.lines.forEach((l) => { const ty = L.typeOf(l.acc); if (ty === 'revenue') r.rev += l.cr - l.dr; else if (ty === 'expense') { const v = l.dr - l.cr; r.cost += v; if (l.acc === '5100') r.cogs += v; else if (/^61/.test(l.acc)) r.labor += v; else if (l.acc === '6950') r.dep += v; } }); });
    DB.all('purchase_orders').filter((p) => p.cost_center_id && m[p.cost_center_id] && p.status === 'received' && U.inRange(p.received_at || p.date, from, to)).forEach((p) => { m[p.cost_center_id].purch += U.r2((+p.total || 0) - (+p.vat || 0)); });
    DB.all('invoices').filter((i) => i.cost_center_id && m[i.cost_center_id] && i.status !== 'void' && i.kind !== 'return' && U.inRange(i.date, from, to)).forEach((i) => { const r = m[i.cost_center_id]; r.invoiced += +i.total || 0; r.collected += Math.min(+i.paid || 0, +i.total || 0); });
    Object.values(m).forEach((r) => { ['rev', 'cost', 'cogs', 'labor', 'dep', 'purch', 'invoiced', 'collected'].forEach((k) => (r[k] = U.r2(r[k]))); r.total = U.r2(r.cost + r.purch); r.profit = U.r2(r.rev - r.total); r.margin = r.rev ? (r.profit / r.rev) * 100 : 0;
      r.budgetUse = +r.cc.budget ? (r.total / +r.cc.budget) * 100 : 0; r.billed = +r.cc.contract_value ? (r.invoiced / +r.cc.contract_value) * 100 : 0; });
    return m;
  };
  L.ccOpts = () => DB.all('cost_centers').filter((c) => c.status !== 'closed' && c.is_active !== false).sort((a, b) => String(a.code || '').localeCompare(String(b.code || ''))).map((c) => [c.id, (c.code ? c.code + ' — ' : '') + c.name]);
  L.pnl = (from, to) => {
    const b = L.balances(from, to, { noClosing: true }); const v = (c) => (b[c] ? b[c].cr - b[c].dr : 0); const e = (c) => (b[c] ? b[c].dr - b[c].cr : 0);
    const sales = v('4100'), returns = -v('4150'), delivery = v('4200'), other = v('4900');
    const revenue = sales - returns + delivery; const cogs = e('5100') + e('5200'); const gross = revenue - cogs;
    const opex = Object.keys(b).filter((c) => c[0] === '6' || c[0] === '7').map((c) => ({ code: c, name: L.accName(c), v: e(c) })).filter((x) => Math.abs(x.v) > 0.004);
    const opexT = U.sum(opex, 'v');
    return { sales, returns, delivery, revenue, cogs, shrink: e('5200'), gross, opex, opexT, other, net: gross - opexT + other, gm: revenue ? (gross / revenue) * 100 : 0 };
  };
  L.bs = (asOf) => {
    const b = L.balances(null, asOf); const rows = { asset: [], liability: [], equity: [] }; let earn = 0;
    Object.entries(b).forEach(([c, x]) => { const ty = L.typeOf(c); const bal = x.dr - x.cr; if (ty === 'revenue' || ty === 'expense') earn += -bal; else rows[ty].push({ code: c, name: L.accName(c), v: ty === 'asset' ? bal : -bal }); });
    rows.equity.push({ code: '3300*', name: t('أرباح الفترة الحالية'), v: earn });
    Object.values(rows).forEach((r) => r.sort((a, b) => (a.code > b.code ? 1 : -1)));
    const A = U.sum(rows.asset, 'v'), Li = U.sum(rows.liability, 'v'), Eq = U.sum(rows.equity, 'v');
    return { rows, A, L: Li, E: Eq, ok: Math.abs(A - Li - Eq) < 0.05 };
  };
  L.cashflow = (from, to) => {
    const cats = {}; const add = (k, v) => (cats[k] = (cats[k] || 0) + v);
    L.journal(from, to).forEach((e) => e.lines.forEach((l) => { if (!['1100', '1110'].includes(l.acc)) return; const v = l.dr - l.cr; const k = { payment: v > 0 ? 'تحصيلات العملاء' : 'مدفوعات الموردين والردود', expense: 'المصروفات التشغيلية', payroll: 'الرواتب', hr: 'سلف الموظفين', manual: 'قيود يدوية' }[e.src] || 'أخرى'; add(e.memo && e.src === 'payment' && /عهدة/.test(e.memo) ? 'عهدة السائقين المسلَّمة' : k, v); }));
    return cats;
  };
  L.vatReport = (from, to) => { const b = L.balances(from, to); const out = b['2200'] ? b['2200'].cr - b['2200'].dr : 0; const inp = b['1400'] ? b['1400'].dr - b['1400'].cr : 0; return { out, inp, net: out - inp }; };
  L.custBalance = (id) => {
    const c = DB.get('customers', id); let b = +(c && c.opening_balance) || 0;
    DB.all('invoices').filter((i) => i.customer_id === id && i.status !== 'void').forEach((i) => (b += i.kind === 'return' ? -i.total : +i.total));
    DB.all('payments').filter((p) => p.party_type === 'customer' && p.party_id === id && p.status !== 'void').forEach((p) => (b += p.direction === 'in' ? -p.amount : +p.amount));
    return U.r2(b);
  };
  L.suppBalance = (id) => {
    const s = DB.get('suppliers', id); let b = +(s && s.opening_balance) || 0;
    DB.all('purchase_orders').filter((p) => p.supplier_id === id && p.status === 'received').forEach((p) => (b += +p.total));
    DB.all('payments').filter((p) => p.party_type === 'supplier' && p.party_id === id && p.status !== 'void').forEach((p) => (b -= +p.amount));
    return U.r2(b);
  };
  L.aging = (kind) => {
    const today = Date.now(); const out = [];
    const rows = kind === 'supplier' ? DB.all('suppliers') : DB.all('customers');
    rows.forEach((p) => {
      const bal = kind === 'supplier' ? L.suppBalance(p.id) : L.custBalance(p.id); if (Math.abs(bal) < 0.01) return;
      const docs = kind === 'supplier' ? DB.all('purchase_orders').filter((x) => x.supplier_id === p.id && x.status === 'received').map((x) => ({ d: x.received_at || x.date, v: +x.total })) : DB.all('invoices').filter((x) => x.customer_id === p.id && x.kind === 'sale' && x.status !== 'void').map((x) => ({ d: x.date, v: +x.total }));
      docs.sort((a, b) => (a.d < b.d ? 1 : -1)); let left = bal; const bk = [0, 0, 0, 0];
      for (const d of docs) { if (left <= 0) break; const take = Math.min(left, d.v); const age = (today - new Date(d.d)) / 864e5; bk[age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3] += take; left -= take; }
      if (left > 0) bk[3] += left;
      out.push({ id: p.id, name: p.name, phone: p.phone, bal, b0: bk[0], b1: bk[1], b2: bk[2], b3: bk[3], limit: +p.credit_limit || 0 });
    });
    return out.sort((a, b) => b.bal - a.bal);
  };

  // ---------------- أهداف المناديب: الراتب × 3 أو نقطة التعادل (أيهما أعلى) ----------------
  L.reps = () => DB.all('employees').filter((e) => e.role_kind === 'sales_rep' && e.status !== 'inactive');
  L.salaryTotal = (e) => U.r2((+e.base_salary || 0) + (+e.housing || 0) + (+e.transport || 0) + (+e.phone_allow || 0) + (+e.other_allow || 0));
  L.netPrice = (p) => { const r = L.vatOf(p) / 100; return S().prices_include_vat !== false ? (+p.sale_price || 0) / (1 + r) : +p.sale_price || 0; };
  L.productCM = (p, commissionPct = 0) => { const np = L.netPrice(p); const vc = (+p.cost_price || 0) + np * ((+p.variable_cost_pct || 0) + (+commissionPct || 0)) / 100; const cm = np - vc; return { np, vc, cm, ratio: np ? cm / np : 0 }; };
  L.cmRatio = (emp, month) => {
    const from = U.monthStart(U.prevMonth(month, 2)), to = U.monthEnd(month); const cp = +(emp && emp.commission_pct) || 0;
    let net = 0, cm = 0;
    DB.all('invoices').filter((i) => i.status !== 'void' && (!emp || i.rep_id === emp.id) && U.inRange(i.date, from, to)).forEach((i) => {
      const sign = i.kind === 'return' ? -1 : 1; const n = i.total - i.vat - (+i.delivery_fee || 0);
      const vcost = U.sum(i.lines, (l) => { const p = DB.get('products', l.product_id) || {}; const lnNet = (l.qty * l.price * (1 - (+l.discount || 0) / 100)); return lnNet * ((+p.variable_cost_pct || 0) + cp) / 100; });
      net += sign * n; cm += sign * (n - i.cogs - vcost);
    });
    if (net > 0 && cm > 0) return { ratio: cm / net, source: 'history' };
    const ps = DB.all('products').filter((p) => +p.sale_price > 0); if (!ps.length) return { ratio: 0.25, source: 'default' };
    const r = U.sum(ps, (p) => L.productCM(p, cp).ratio) / ps.length; return { ratio: r > 0 ? r : 0.25, source: 'catalog' };
  };
  L.targetFor = (emp, month) => {
    month = month || U.month(); const saved = DB.all('sales_targets').find((x) => x.employee_id === emp.id && x.month === month);
    const mult = +(saved && saved.multiplier) || +S().target_multiplier || 3;
    const salary = L.salaryTotal(emp); const fixed = U.r2(salary + (+emp.extra_costs || 0));
    const cmr = saved && +saved.cm_ratio > 0 ? { ratio: +saved.cm_ratio, source: 'saved' } : L.cmRatio(emp, month);
    // هامش المساهمة هو أساس الهدف: المبيعات ليست هدفاً بحد ذاتها، بل الهامش بعد خصم تكلفة البضاعة
    const ratio = cmr.ratio > 0 ? cmr.ratio : 0;
    const cmMin = U.r2(salary * mult);          // هامش المساهمة المطلوب = مجموع الراتب الكامل × المضاعف
    const cmBe = U.r2(fixed);                    // هامش المساهمة اللازم لتغطية التكاليف الثابتة
    const cmRequired = U.r2(Math.max(cmMin, cmBe)); // الهامش المطلوب بالقاعدة (راتب×مضاعف ولا يقل عن التكاليف الثابتة)
    const toSales = (cm) => (ratio > 0 ? U.r2(cm / ratio) : 0);
    const beSales = toSales(cmBe);               // نقطة التعادل بالمبيعات (للعرض فقط)
    const manual = +(saved && saved.manual_target) || 0;
    const autoTarget = toSales(cmRequired);      // الهدف البيعي المكافئ للهامش المطلوب
    const target = manual > 0 ? U.r2(manual) : autoTarget;
    // الهدف المعتمد للتحقيق: إن وُجد هدف يدوي فهامشه المقابل هو الهدف، وإلا الهامش المطلوب بالقاعدة
    const cmGoal = manual > 0 && ratio > 0 ? U.r2(target * ratio) : cmRequired;
    return {
      salary, fixed, cm: ratio, cmSource: cmr.source, mult,
      cmMin, cmBe, cmGoal, cmRequired, cmRatioMissing: ratio <= 0,
      be: cmBe, beSales, minT: cmMin, autoTarget, target, manual,
      targetCm: cmGoal,
      basis: manual > 0 ? 'manual' : cmBe > cmMin ? 'breakeven' : 'salary', saved
    };
  };
  L.repStats = (empId, from, to) => {
    const inv = DB.all('invoices').filter((i) => i.rep_id === empId && i.status !== 'void' && U.inRange(i.date, from, to));
    const sales = U.sum(inv.filter((i) => i.kind === 'sale'), (i) => i.total - i.vat - (+i.delivery_fee || 0));
    const returns = U.sum(inv.filter((i) => i.kind === 'return'), (i) => i.total - i.vat);
    const cogs = U.sum(inv, (i) => (i.kind === 'return' ? -i.cogs : +i.cogs));
    const custIds = new Set(DB.all('customers').filter((c) => c.rep_id === empId).map((c) => c.id));
    const invIds = new Set(DB.all('invoices').filter((i) => i.rep_id === empId).map((i) => i.id));
    const coll = U.sum(DB.all('payments').filter((p) => p.direction === 'in' && U.inRange(p.date, from, to) && (invIds.has(p.invoice_id) || (!p.invoice_id && custIds.has(p.party_id)))), 'amount');
    const q = DB.all('quotes').filter((x) => x.rep_id === empId && U.inRange(x.date, from, to));
    const won = q.filter((x) => ['accepted', 'converted'].includes(x.status));
    return {
      sales: U.r2(sales), returns: U.r2(returns), net: U.r2(sales - returns), contribution: U.r2(sales - returns - cogs), collections: U.r2(coll),
      quotes: q.length, quotesSent: q.filter((x) => x.status !== 'draft').length, quotesValue: U.r2(U.sum(q, 'total')), won: won.length, wonValue: U.r2(U.sum(won, 'total')),
      conv: q.length ? (won.length / q.length) * 100 : 0, visits: DB.all('visits').filter((v) => v.rep_id === empId && U.inRange(v.date, from, to)).length,
      orders: DB.all('sales_orders').filter((o) => o.rep_id === empId && U.inRange(o.date, from, to)).length, invoices: inv.filter((i) => i.kind === 'sale').length, customers: custIds.size
    };
  };
  L.repMonth = (emp, month) => {
    month = month || U.month(); const tg = L.targetFor(emp, month); const st = L.repStats(emp.id, U.monthStart(month), U.monthEnd(month));
    // التحقيق يُقاس بهامش المساهمة، والهدف البيعي مجرد مكافئ لعرضه
    const cm = st.contribution;
    const ach = tg.cmGoal ? (cm / tg.cmGoal) * 100 : 0;          // نسبة تحقيق الهامش
    const achSales = tg.target ? (st.net / tg.target) * 100 : 0;  // نسبة تحقيق المبيعات (ثانوية)
    const remainingCm = U.r2(Math.max(0, tg.cmGoal - cm));
    const remaining = tg.cm > 0 ? U.r2(remainingCm / tg.cm) : U.r2(Math.max(0, tg.target - st.net));
    const isCur = month === U.month(); const dleft = isCur ? U.daysInMonth(month) - new Date().getDate() + 1 : 0;
    // العمولة على ما يتجاوز الهدف البيعي (نسبة من المبيعات الزائدة)
    const commission = (+emp.commission_pct || 0) > 0 && st.net > tg.target ? U.r2((st.net - tg.target) * (+emp.commission_pct) / 100) : 0;
    return Object.assign({ emp, month, ach, achCm: ach, achSales, remaining, remainingCm, perDay: dleft > 0 ? remaining / dleft : 0, dleft, commission, profitAfterRep: U.r2(st.contribution - tg.fixed) }, tg, st);
  };

  // ---------------- الموازنات: الموازنة مقابل الفعلي ----------------
  L.deptActual = (deptId, month, branchId) => {
    const inM = (d) => U.month(d) === month;
    const exp = U.sum(DB.all('expenses').filter((e) => e.status !== 'void' && e.department_id === deptId && (!branchId || e.branch_id === branchId) && inM(e.date)), (e) => +e.amount);
    const emps = new Set(DB.all('employees').filter((e) => e.department_id === deptId).map((e) => e.id));
    const pay = U.sum(DB.all('payroll').filter((p) => p.month === month && emps.has(p.employee_id) && p.status !== 'draft'), (p) => +p.base + +p.allowances + +p.bonuses + +p.commission);
    const pur = U.sum(DB.all('purchase_orders').filter((p) => p.department_id === deptId && p.status === 'received' && inM(p.received_at || p.date)), (p) => p.total - p.vat);
    return { exp, pay, pur, total: U.r2(exp + pay + pur) };
  };
  L.budgetStatus = (month) => DB.all('budgets').filter((b) => b.month === month).map((b) => {
    const a = L.deptActual(b.department_id, month, b.branch_id); const pct = b.amount ? (a.total / b.amount) * 100 : 0;
    return Object.assign({}, b, { actual: a.total, parts: a, pct, left: U.r2(b.amount - a.total), state: pct >= 100 ? 'over' : pct >= (+b.alert_pct || 80) ? 'near' : 'ok' });
  });
  L.checkBudget = async (deptId, month) => {
    if (S().notify.budget === false) return;
    const b = L.budgetStatus(month).find((x) => x.department_id === deptId); if (!b || b.state === 'ok') return;
    L.notify({ target_role: 'accountant', title: b.state === 'over' ? t('تجاوز الموازنة') : t('اقتراب من سقف الموازنة'), body: L.nm('departments', deptId) + ' — ' + U.pct(b.pct), kind: 'budget', link: 'budgets' });
  };

  // ---------------- نشاط الأشخاص (لوحة المدير) ----------------
  L.driverStats = (drv, from, to) => {
    const ds = DB.all('deliveries').filter((d) => d.driver_id === drv.id && U.inRange(d.loaded_at || d.date, from, to));
    let rq = 0, rv = 0, dq = 0, dv = 0, bq = 0, stops = 0, okStops = 0;
    ds.forEach((d) => L.dItems(d).forEach((it) => { stops++; if (it.status === 'delivered') okStops++; it.lines.forEach((l) => { rq += +l.loaded || 0; rv += (+l.loaded || 0) * l.price; dq += +l.delivered || 0; dv += (+l.delivered || 0) * l.price; bq += +l.returned || 0; }); }));
    const coll = U.sum(DB.all('payments').filter((p) => p.account_code === '1150' && p.direction === 'in' && ds.some((d) => d.id === p.delivery_id)), 'amount');
    return { trips: ds.length, stops, okStops, rate: stops ? (okStops / stops) * 100 : 0, rq, rv, dq, dv, bq, coll, custody: L.driverCustody(drv.id) };
  };
  L.staffStats = (uid, from, to) => {
    const inR = (d) => U.inRange(d, from, to);
    const picked = DB.all('sales_orders').filter((o) => o.picked_by === uid && inR(o.picked_at));
    const loads = DB.all('deliveries').filter((d) => d.loaded_by === uid && inR(d.loaded_at));
    const recv = DB.all('purchase_orders').filter((p) => p.received_by === uid && inR(p.received_at));
    const rets = DB.all('returns').filter((r) => r.received_by === uid && inR(r.received_at));
    const out = U.sum(DB.all('inventory_movements').filter((m) => m.user_id === uid && m.from_wh && inR(m.date) && ['sale_out', 'load', 'transfer'].includes(m.type)), 'qty');
    const inn = U.sum(DB.all('inventory_movements').filter((m) => m.user_id === uid && m.to_wh && inR(m.date) && ['purchase_in', 'return_to_wh', 'customer_return'].includes(m.type)), 'qty');
    return { picked: picked.length, loads: loads.length, recv: recv.length, rets: rets.length, out, inn, scans: DB.all('scans').filter((s) => s.user_id === uid && inR(s.at)).length };
  };
  L.posStats = (posId, from, to) => {
    const inv = DB.all('invoices').filter((i) => i.pos_id === posId && i.status !== 'void' && U.inRange(i.date, from, to));
    const q = DB.all('quotes').filter((x) => x.pos_id === posId && U.inRange(x.date, from, to));
    return { sales: U.r2(U.sum(inv, (i) => (i.kind === 'return' ? -1 : 1) * (i.total - i.vat - (+i.delivery_fee || 0)))), count: inv.filter((i) => i.kind === 'sale').length, quotes: q.length, quotesValue: U.sum(q, 'total'), won: q.filter((x) => ['accepted', 'converted'].includes(x.status)).length };
  };
  L.salesBetween = (from, to, f) => U.r2(U.sum(DB.all('invoices').filter((i) => i.status !== 'void' && U.inRange(i.date, from, to) && (!f || f(i))), (i) => (i.kind === 'return' ? -1 : 1) * (i.total - i.vat - (+i.delivery_fee || 0))));

  // ---------------- الرواتب ----------------
  L.payrollDraft = (emp, month) => {
    const tx = DB.all('employee_txns').filter((x) => x.employee_id === emp.id && (x.month === month || (!x.month && U.month(x.date) === month)) && !x.settled);
    const bonuses = U.sum(tx.filter((x) => x.kind === 'bonus'), 'amount') + U.sum(tx.filter((x) => x.kind === 'allowance'), 'amount');
    const deductions = U.sum(tx.filter((x) => x.kind === 'deduction'), 'amount');
    const absent = DB.all('attendance').filter((a) => a.employee_id === emp.id && a.status === 'absent' && U.month(a.date) === month).length;
    const absDed = U.r2(absent * (+emp.base_salary || 0) / 30);
    const allowances = U.r2((+emp.housing || 0) + (+emp.transport || 0) + (+emp.phone_allow || 0) + (+emp.other_allow || 0));
    const commission = emp.role_kind === 'sales_rep' ? L.repMonth(emp, month).commission : 0;
    const gross = (+emp.base_salary || 0) + allowances + commission + bonuses - deductions - absDed;
    const advances = U.r2(Math.max(0, Math.min(L.advanceBalance(emp.id), gross)));
    const net = U.r2(gross - advances);
    return { month, employee_id: emp.id, base: +emp.base_salary || 0, allowances, commission, bonuses, deductions: U.r2(deductions + absDed), advances, net, status: 'draft', note: absent ? absent + ' ' + t('يوم غياب') : '' };
  };
  L.advanceBalance = (empId) => U.r2(U.sum(DB.all('employee_txns').filter((x) => x.employee_id === empId && x.kind === 'advance'), 'amount') - U.sum(DB.all('payroll').filter((p) => p.employee_id === empId && p.status !== 'draft'), 'advances'));

  window.L = L;
})();
