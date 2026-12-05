/* Shamelah Pro — المبيعات: نقطة البيع، الطلبات، عروض الأسعار، العملاء، أهداف المناديب، الفواتير والمقبوضات */
(function () {
  const U = SPUtil, esc = U.esc;
  const pName = (p) => p.name + (p.variant_label ? ' - ' + p.variant_label : '');

  // ================= محرر المستندات (طلب / عرض سعر / شراء) =================
  // o: {title, icon, party:'customer'|'supplier'|null, values, fields (حقول إضافية), mode:'sale'|'purchase', save:async(v)}
  SP.docModal = (o) => {
    const v0 = o.values || {}; const purchase = o.mode === 'purchase';
    let lines = JSON.parse(JSON.stringify(v0.lines || []));
    const prods = L.products();
    const partyF = o.party === 'supplier' ? { k: 'supplier_id', t: 'المورد', type: 'ref', ref: 'suppliers', req: true } : o.party === 'customer' ? { k: 'customer_id', t: 'العميل', type: 'ref', ref: 'customers', none: 'عميل نقدي', filter: L.role() === 'sales_rep' ? (c) => c.rep_id === L.myEmp() || c.created_by === DB.user.id : null } : null;
    const fields = (partyF ? [partyF] : []).concat(o.fields || []);
    const incl = purchase ? false : DB.settings().prices_include_vat !== false;
    const body = `${UI.form(fields, v0)}
      <div class="row mt"><div style="flex:1;min-width:240px"><input class="in" list="dmProds" id="dmPick" placeholder="${t('ابحث عن صنف بالاسم أو SKU أو الباركود ثم اضغط Enter')}"><datalist id="dmProds">${prods.map((p) => `<option value="${esc(p.sku)} | ${esc(pName(p))}">`).join('')}</datalist></div>
      <button class="btn" id="dmScan"><i class="fas fa-qrcode"></i>${t('مسح')}</button></div>
      <div class="tbl-wrap mt"><table class="tbl"><thead><tr><th>${t('الصنف')}</th><th class="n">${t('الكمية')}</th><th class="n">${t(purchase ? 'سعر الشراء' : 'السعر')}</th><th class="n">${t('خصم %')}</th><th class="n">${t('الإجمالي')}</th><th></th></tr></thead><tbody id="dmLines"></tbody></table></div>
      <div class="g g2 mt"><div class="form">${UI.field({ k: 'discount', t: 'خصم إضافي على المستند', type: 'money' }, v0.discount || 0)}${purchase ? '' : UI.field({ k: 'delivery_fee', t: 'رسوم التوصيل', type: 'money' }, v0.delivery_fee || 0)}${UI.field({ k: 'note', t: 'ملاحظات', type: 'textarea', full: true }, v0.note)}</div>
      <div class="card" id="dmTot" style="padding:12px"></div></div>`;
    const m = UI.modal({ title: o.title, icon: o.icon || 'file-lines', size: 'xl', body, sticky: true,
      buttons: [{ t: 'إلغاء' }].concat(o.extraButtons || []).concat([{ t: o.ok || 'حفظ', icon: 'check', cls: 'pri', fn: async (el) => {
        const v = UI.read(el, fields.concat([{ k: 'discount', type: 'money' }, { k: 'delivery_fee', type: 'money' }, { k: 'note' }]));
        if (!lines.length) throw new Error(t('أضف صنفاً واحداً على الأقل'));
        v.lines = lines; Object.assign(v, L.calc(lines, { discount: v.discount, delivery_fee: v.delivery_fee, incl }));
        if (purchase) delete v.net;
        await o.save(v);
      } }]) });
    const el = m.el; const tb = el.querySelector('#dmLines');
    const pl = () => { const c = partyF && el.querySelector('#f_customer_id'); const cu = c && DB.get('customers', c.value); return cu ? cu.price_list : 'retail'; };
    const add = (p, q = 1) => {
      const ex = lines.find((l) => l.product_id === p.id); if (ex) ex.qty = +ex.qty + q;
      else { const l = L.lineFromProduct(p, q, pl()); if (purchase) { l.price = +p.cost_price || 0; l.vat_rate = L.vatOf(p); } lines.push(l); }
      draw();
    };
    const draw = () => {
      tb.innerHTML = lines.length ? lines.map((l, i) => `<tr><td><span data-nt>${esc(l.name)}</span><div class="faint mono" style="font-size:.72rem">${esc(l.sku || '')}${purchase ? '' : ' · ' + t('متاح') + ' ' + U.int(L.qty(l.product_id))}</div></td>
        <td class="n"><input class="in sm ltr" style="width:80px" type="number" step="any" value="${l.qty}" data-i="${i}" data-k="qty"></td>
        <td class="n"><input class="in sm ltr" style="width:100px" type="number" step="any" value="${l.price}" data-i="${i}" data-k="price"></td>
        <td class="n"><input class="in sm ltr" style="width:70px" type="number" step="any" value="${l.discount || 0}" data-i="${i}" data-k="discount"></td>
        <td class="n">${U.n(l.qty * l.price * (1 - (+l.discount || 0) / 100))}</td><td><button class="btn xs bad" data-del="${i}"><i class="fas fa-xmark"></i></button></td></tr>`).join('') : `<tr><td colspan="6">${UI.empty('أضف الأصناف من حقل البحث أو بمسح QR', false)}</td></tr>`;
      tot();
    };
    const tot = () => {
      const d = +el.querySelector('#f_discount').value || 0; const f = el.querySelector('#f_delivery_fee'); const c = L.calc(lines, { discount: d, delivery_fee: f ? +f.value || 0 : 0, incl });
      el.querySelector('#dmTot').innerHTML = `<div class="tot"><span>${t('المجموع')}</span><b>${U.money(c.subtotal)}</b></div><div class="tot"><span>${t('الخصم')}</span><b>${U.money(c.discount)}</b></div><div class="tot"><span>${t(incl ? 'الضريبة (ضمن السعر)' : 'الضريبة')}</span><b>${U.money(c.vat)}</b></div>${f ? `<div class="tot"><span>${t('التوصيل')}</span><b>${U.money(c.delivery_fee)}</b></div>` : ''}<div class="tot big"><span>${t('الإجمالي')}</span><b>${U.money(c.total)}</b></div>${purchase ? '' : `<div class="tot faint" style="font-size:.8rem"><span>${t('هامش الربح التقديري')}</span><span>${U.money(c.net - c.cogs)}</span></div>`}`;
    };
    tb.addEventListener('input', (e) => { const i = e.target.dataset.i; if (i == null) return; lines[i][e.target.dataset.k] = +e.target.value || 0; const tr = e.target.closest('tr'); const l = lines[i]; tr.children[4].textContent = U.n(l.qty * l.price * (1 - (+l.discount || 0) / 100)); tot(); });
    tb.addEventListener('click', (e) => { const b = e.target.closest('[data-del]'); if (b) { lines.splice(+b.dataset.del, 1); draw(); } });
    el.querySelector('#f_discount').addEventListener('input', tot); el.querySelector('#f_delivery_fee')?.addEventListener('input', tot);
    const pick = el.querySelector('#dmPick');
    pick.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const val = pick.value.split('|')[0].trim(); const f = L.findByCode(val) || { product: prods.find((p) => pName(p).includes(pick.value.trim())) }; if (f && f.product) { add(f.product); pick.value = ''; } else UI.toast('صنف غير موجود', 'warn'); });
    pick.addEventListener('change', () => { if (pick.value.includes('|')) { const f = L.findByCode(pick.value.split('|')[0].trim()); if (f) { add(f.product); pick.value = ''; } } });
    el.querySelector('#dmScan').onclick = () => UI.scanner({ title: 'مسح الأصناف', onCode: async (c) => { const f = L.findByCode(c); if (!f) return { ok: false, msg: 'رمز غير معروف' }; add(f.product); return { ok: true, msg: pName(f.product) }; } });
    draw();
    return m;
  };

  // ================= عرض مستند للطباعة =================
  SP.docHtml = (kind, d) => {
    const c = DB.company; const cust = d.customer_id ? DB.get('customers', d.customer_id) : null; const sup = d.supplier_id ? DB.get('suppliers', d.supplier_id) : null;
    const title = { invoice: d.kind === 'return' ? 'إشعار دائن — مرتجع مبيعات' : 'فاتورة ضريبية', quote: 'عرض سعر', order: 'طلب مبيعات', po: 'أمر شراء' }[kind];
    const qr = kind === 'order' ? 'SO:' + d.no : kind === 'invoice' ? 'INV:' + d.no + '|' + U.n(d.total) + '|' + U.n(d.vat) : d.no;
    return `<div class="doc-paper"><div style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1"><h2 style="margin:0">${esc(t(title))}</h2><div><b>${esc(c.name)}</b>${c.tax_no ? ' — ' + t('الرقم الضريبي') + ' ' + esc(c.tax_no) : ''}</div><div style="font-size:.8rem;color:#555">${esc(c.address || '')} ${esc(c.phone || '')}</div></div><div style="text-align:center">${UI.qrSvg(qr, 110)}</div></div>
      <table><tr><th>${t('الرقم')}</th><td>${esc(d.no)}</td><th>${t('التاريخ')}</th><td>${U.fdate(d.date)}</td></tr>
      <tr><th>${t(sup ? 'المورد' : 'العميل')}</th><td>${esc(sup ? sup.name : cust ? cust.name : d.customer_name || t('عميل نقدي'))}</td><th>${t('الهاتف')}</th><td>${esc((sup || cust || d).phone || '')}</td></tr>
      ${d.valid_until ? `<tr><th>${t('صالح حتى')}</th><td colspan="3">${U.fdate(d.valid_until)}</td></tr>` : ''}${d.address ? `<tr><th>${t('العنوان')}</th><td colspan="3">${esc(d.address)}</td></tr>` : ''}</table>
      <table><thead><tr><th>#</th><th>${t('الصنف')}</th><th>${t('الكمية')}</th><th>${t('السعر')}</th><th>${t('خصم %')}</th><th>${t('الإجمالي')}</th></tr></thead><tbody>${(d.lines || []).map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.name)}</td><td>${U.int(l.qty)}</td><td>${U.n(l.price)}</td><td>${+l.discount || 0}</td><td>${U.n(l.qty * l.price * (1 - (+l.discount || 0) / 100))}</td></tr>`).join('')}</tbody></table>
      <table style="width:320px;margin-inline-start:auto"><tr><th>${t('المجموع')}</th><td>${U.money(d.subtotal)}</td></tr>${+d.discount ? `<tr><th>${t('الخصم')}</th><td>${U.money(d.discount)}</td></tr>` : ''}<tr><th>${t('ضريبة القيمة المضافة')}</th><td>${U.money(d.vat)}</td></tr>${+d.delivery_fee ? `<tr><th>${t('التوصيل')}</th><td>${U.money(d.delivery_fee)}</td></tr>` : ''}<tr><th>${t('الإجمالي')}</th><td><b>${U.money(d.total)}</b></td></tr>${d.paid != null && kind === 'invoice' ? `<tr><th>${t('المدفوع')}</th><td>${U.money(d.paid)}</td></tr><tr><th>${t('المتبقي')}</th><td>${U.money(L.invRemaining(d))}</td></tr>` : ''}</table>
      ${d.note ? `<p style="font-size:.82rem">${esc(d.note)}</p>` : ''}<p style="font-size:.75rem;color:#777;text-align:center;margin-top:14px">Shamelah Pro ERP — ${esc(c.name)}</p></div>`;
  };
  SP.showDoc = (kind, d, extra = []) => UI.modal({ title: d.no, icon: 'file-lines', size: 'lg', body: SP.docHtml(kind, d),
    buttons: [{ t: 'إغلاق' }].concat(extra).concat([{ t: 'Word', icon: 'file-word', fn: () => { UI.exportWord(d.no, SP.docHtml(kind, d)); return false; } }, { t: 'طباعة', icon: 'print', cls: 'pri', fn: () => { UI.printHtml(d.no, SP.docHtml(kind, d)); return false; } }]) });

  // ================= نقطة البيع =================
  SP.page('pos', { t: 'نقطة البيع والصالات', i: 'cash-register', g: 'sales', roles: ['branch_manager', 'cashier', 'sales_rep'],
    render() {
      const st = SP.state('pos', { cart: [], cat: '', s: '', cust: '', pay: 'cash', pos: DB.profile.pos_id || (DB.all('pos_points').find((p) => p.kind !== 'online') || {}).id, disc: 0 });
      const pos = DB.get('pos_points', st.pos) || {}; const wh = pos.warehouse_id || (L.mainWh() || {}).id;
      let ps = L.products().filter((p) => p.is_active !== false); if (st.cat) ps = ps.filter((p) => p.category_id === st.cat);
      if (st.s) ps = ps.filter((p) => (pName(p) + ' ' + p.sku + ' ' + p.barcode).toLowerCase().includes(st.s.toLowerCase()));
      const cust = DB.get('customers', st.cust); const c = L.calc(st.cart, { discount: st.disc });
      const pd = (p) => p.image_url ? `<img src="${esc(p.image_url)}" alt="">` : `<i class="fas fa-${(DB.get('product_categories', p.category_id) || {}).icon || 'box'}"></i>`;
      return SP.head('نقطة البيع والصالات', 'cash-register', `<select class="in" style="width:auto" onchange="SP.set('pos',{pos:this.value})">${DB.all('pos_points').filter((p) => p.kind !== 'online').map((p) => `<option value="${p.id}" ${p.id === st.pos ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><button class="btn" onclick="SP.posScan()"><i class="fas fa-barcode"></i>${t('مسح')}</button><button class="btn" onclick="SP.posReturn()"><i class="fas fa-rotate-left"></i>${t('مرتجع')}</button>`, { noExport: true }) +
        `<div class="pos"><div><div class="row mb">${UI.search('posS', 'ابحث عن صنف أو امسح الباركود', "SP.st.pos.s=this.value;SP.posFilter()", st.s)}</div>
          <div class="row mb" style="gap:6px"><button class="chip ${!st.cat ? 'on' : ''}" onclick="SP.set('pos',{cat:''})">${t('الكل')}</button>${DB.all('product_categories').map((k) => `<button class="chip ${st.cat === k.id ? 'on' : ''}" onclick="SP.set('pos',{cat:'${k.id}'})"><i class="fas fa-${k.icon || 'tag'}"></i>${esc(k.name)}</button>`).join('')}</div>
          <div class="pos-grid" id="posGrid">${ps.map((p) => { const q = L.qty(p.id, wh); return `<div class="pos-item" onclick="SP.posAdd('${p.id}')" data-s="${esc((pName(p) + ' ' + p.sku + ' ' + p.barcode).toLowerCase())}"><div class="ph">${pd(p)}</div><b data-nt>${esc(pName(p))}</b><span class="pr">${U.money(p.sale_price)}</span><span class="st ${q <= 0 ? 'bad' : ''}">${t('المتاح')}: ${U.int(q)} ${esc(p.unit || '')}</span></div>`; }).join('')}</div></div>
        <div class="card cart"><h3><i class="fas fa-cart-shopping"></i>${t('السلة')}<span class="sp"></span>${st.cart.length ? `<button class="btn xs" onclick="SP.set('pos',{cart:[],disc:0})">${t('تفريغ')}</button>` : ''}</h3>
          <div class="fld mb"><select class="in" onchange="SP.set('pos',{cust:this.value})"><option value="">${t('عميل نقدي')}</option>${DB.all('customers').filter((x) => x.code !== 'C-100').map((x) => `<option value="${x.id}" ${x.id === st.cust ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
          ${st.cart.length ? st.cart.map((l, i) => `<div class="cart-line"><div><b style="font-size:.84rem" data-nt>${esc(l.name)}</b><div class="faint" style="font-size:.74rem">${U.n(l.price)}</div></div><div class="qty"><button onclick="SP.posQty(${i},-1)">-</button><b class="num">${l.qty}</b><button onclick="SP.posQty(${i},1)">+</button></div><b class="num">${U.n(l.qty * l.price)}</b></div>`).join('') : UI.empty('السلة فارغة', 'mascot-scan')}
          <div class="mt"><div class="row"><span class="faint" style="font-size:.82rem">${t('خصم')}</span><input class="in sm ltr" style="width:110px" type="number" value="${st.disc || 0}" onchange="SP.set('pos',{disc:+this.value||0})"></div>
          <div class="tot mt"><span>${t('المجموع')}</span><span>${U.money(c.subtotal)}</span></div><div class="tot"><span>${t('الضريبة المضمنة')}</span><span>${U.money(c.vat)}</span></div><div class="tot big"><span>${t('الإجمالي')}</span><span>${U.money(c.total)}</span></div></div>
          ${cust && +cust.credit_limit > 0 && L.custBalance(cust.id) + c.total > +cust.credit_limit ? `<div class="alert bad mt" style="font-size:.8rem"><i class="fas fa-triangle-exclamation"></i>${t('تجاوز حد الائتمان للعميل')}</div>` : ''}
          <div class="alert info mt" style="font-size:.8rem"><i class="fas fa-cash-register"></i>${t('الدفع في نافذة منبثقة: تختار طريقة الدفع، ويُخصم المخزون من المستودع مباشرة.')}</div>
          <button class="btn pri lg block mt" ${st.cart.length ? '' : 'disabled'} onclick="SP.posPay()"><i class="fas fa-cash-register"></i>${t('الدفع وإتمام البيع')}</button>
          <button class="btn block mt" ${st.cart.length ? '' : 'disabled'} onclick="SP.posQuote()"><i class="fas fa-file-signature"></i>${t('حفظ كعرض سعر')}</button></div></div>`;
    } });
  SP.posFilter = () => { const s = (SP.st.pos.s || '').toLowerCase(); document.querySelectorAll('#posGrid .pos-item').forEach((x) => x.classList.toggle('hide', s && !x.dataset.s.includes(s))); };
  SP.posAdd = (pid, q = 1) => { const st = SP.st.pos; const p = DB.get('products', pid); const cust = DB.get('customers', st.cust); const ex = st.cart.find((l) => l.product_id === pid); if (ex) ex.qty += q; else st.cart.push(L.lineFromProduct(p, q, cust && cust.price_list)); SP.render(); };
  SP.posQty = (i, d) => { const st = SP.st.pos; st.cart[i].qty += d; if (st.cart[i].qty <= 0) st.cart.splice(i, 1); SP.render(); };
  SP.posScan = () => UI.scanner({ title: 'مسح الأصناف إلى السلة', onCode: async (c) => { const f = L.findByCode(c); if (!f) return { ok: false, msg: 'رمز غير معروف' }; SP.posAdd(f.product.id); return { ok: true, msg: pName(f.product) }; } });
  // الدفع في نقطة البيع: نافذة منبثقة لطريقة الدفع والمستودع ثم ترحيل البيع للمخزون
  SP.posPay = () => {
    const st = SP.st.pos; const pos = DB.get('pos_points', st.pos) || {}; const cust = DB.get('customers', st.cust);
    if (!st.cart.length) return UI.toast(t('السلة فارغة'), 'bad');
    const c = L.calc(st.cart, { discount: st.disc });
    const wh = pos.warehouse_id || (L.mainWh() || {}).id;
    const stores = L.stores().length ? L.stores() : [L.mainWh()].filter(Boolean);
    UI.formModal({
      title: t('الدفع وإتمام البيع') + ' — ' + U.money(c.total), icon: 'cash-register', size: 'sm',
      top: `<div class="card" style="padding:10px"><div class="tot"><span>${t('المجموع')}</span><b class="num">${U.money(c.subtotal)}</b></div><div class="tot"><span>${t('الضريبة المضمنة')}</span><span class="num">${U.money(c.vat)}</span></div><div class="tot big"><span>${t('الإجمالي')}</span><b class="num">${U.money(c.total)}</b></div><div class="faint" style="font-size:.78rem;margin-top:6px">${t('العميل')}: ${esc(cust ? cust.name : t('عميل نقدي'))}</div></div>`,
      fields: [
        { k: 'method', t: 'طريقة الدفع', type: 'select', req: true, opts: [['cash', 'نقداً'], ['card', 'بطاقة'], ['bank', 'تحويل بنكي'], ['credit', 'آجل على حساب العميل']] },
        { k: 'wh', t: 'المستودع الذي يُخصم منه', type: 'select', req: true, opts: stores.map((w) => [w.id, w.name]) },
        { k: 'received', t: 'المبلغ المستلم من العميل', type: 'money' },
        { k: 'note', t: 'ملاحظة', full: true }
      ],
      values: { method: cust ? 'cash' : 'cash', wh, received: c.total },
      ok: t('تأكيد الدفع'),
      save: async (v) => {
        if (v.method === 'credit' && !cust) throw new Error(t('البيع الآجل يتطلب اختيار عميل'));
        if (v.method === 'cash' && +v.received > 0 && +v.received < c.total) throw new Error(t('المبلغ المستلم أقل من الإجمالي'));
        const o = await L.createOrder({ source: 'pos', pos_id: pos.id, branch_id: pos.branch_id, warehouse_id: v.wh, customer_id: cust ? cust.id : null, customer_name: cust ? cust.name : t('عميل نقدي'), rep_id: L.role() === 'sales_rep' ? L.myEmp() : null, lines: st.cart, discount: st.disc, payment_method: v.method, note: v.note || '' });
        const inv = await L.completeSale(o, v.method === 'credit' ? null : { amount: Math.min(+v.received || o.total, o.total), method: v.method });
        st.cart = []; st.disc = 0; SP.render();
        const chg = Math.max(0, (+v.received || 0) - c.total);
        UI.toast(t('تم البيع') + ' — ' + inv.no + (chg > 0 ? ' — ' + t('الباقي للعميل') + ': ' + U.money(chg) : ''));
        setTimeout(() => SP.showDoc('invoice', DB.get('invoices', inv.id)), 60);
      }
    });
  };
  SP.posQuote = async () => {
    const st = SP.st.pos; const pos = DB.get('pos_points', st.pos) || {}; const cust = DB.get('customers', st.cust); const c = L.calc(st.cart, { discount: st.disc });
    const q = await DB.insert('quotes', Object.assign({ no: await DB.nextNo('QT'), pos_id: pos.id, branch_id: pos.branch_id, rep_id: L.role() === 'sales_rep' ? L.myEmp() : null, customer_id: cust ? cust.id : null, customer_name: cust ? cust.name : '', date: U.today(), valid_until: U.addDays(U.today(), 14), lines: st.cart, status: 'draft' }, c));
    st.cart = []; SP.render(); UI.toast(t('تم حفظ عرض السعر') + ' ' + q.no); SP.showDoc('quote', q);
  };
  SP.posReturn = () => UI.formModal({ title: 'مرتجع من فاتورة', icon: 'rotate-left', size: 'sm', fields: [{ k: 'no', t: 'رقم الفاتورة', req: true, ltr: true, ph: 'INV-2026-00001' }],
    save: (v) => { const inv = DB.all('invoices').find((i) => i.no === v.no.trim().toUpperCase() && i.kind === 'sale'); if (!inv) throw new Error(t('الفاتورة غير موجودة')); setTimeout(() => SP.returnFromInvoice(inv.id), 50); } });
  SP.returnFromInvoice = (id) => {
    const inv = DB.get('invoices', id); const wh = (L.mainWh() || {}).id;
    const prev = U.group(DB.all('invoices').filter((i) => i.kind === 'return' && i.ref_invoice_id === id).flatMap((i) => i.lines), 'product_id');
    UI.modal({ title: t('مرتجع') + ' — ' + inv.no, icon: 'rotate-left', size: 'lg', body: `<table class="tbl"><thead><tr><th>${t('الصنف')}</th><th class="n">${t('المباع')}</th><th class="n">${t('مرتجع سابقاً')}</th><th class="n">${t('كمية المرتجع')}</th></tr></thead><tbody>${inv.lines.map((l, i) => { const pr = U.sum(prev[l.product_id] || [], 'qty'); return `<tr><td data-nt>${esc(l.name)}</td><td class="n">${l.qty}</td><td class="n">${pr}</td><td class="n"><input class="in sm ltr" style="width:90px" type="number" min="0" max="${l.qty - pr}" value="0" data-r="${i}"></td></tr>`; }).join('')}</tbody></table>
      <div class="form mt">${UI.field({ k: 'wh', t: 'المستودع المستلم', type: 'select', opts: L.stores().map((w) => [w.id, w.name]) }, wh)}${UI.field({ k: 'refund', t: 'المبلغ المسترد للعميل', type: 'money', hint: 'اتركه صفراً لخصمه من رصيد العميل' }, 0)}${UI.field({ k: 'method', t: 'طريقة الرد', type: 'select', opts: [['cash', 'نقداً'], ['bank', 'تحويل']] })}${UI.field({ k: 'reason', t: 'سبب المرتجع', full: true })}</div>`,
      buttons: [{ t: 'إلغاء' }, { t: 'تسجيل المرتجع', cls: 'pri', icon: 'check', fn: async (el) => {
        const lines = inv.lines.map((l, i) => Object.assign({}, l, { qty: +el.querySelector(`[data-r="${i}"]`).value || 0 })).filter((l) => l.qty > 0);
        if (!lines.length) throw new Error(t('حدد كمية المرتجع'));
        const ri = await L.customerReturn({ invoice: inv, lines, warehouse_id: el.querySelector('#f_wh').value, refund: +el.querySelector('#f_refund').value || 0, method: el.querySelector('#f_method').value, reason: el.querySelector('#f_reason').value });
        UI.toast(t('تم تسجيل المرتجع') + ' ' + ri.no);
      } }] });
  };

  // ================= الطلبات =================
  const OPEN = ['new', 'confirmed', 'picking', 'ready', 'assigned', 'loaded', 'out'];
  SP.ordersTable = (rows, o = {}) => UI.table([
    { t: 'رقم الطلب', f: (x) => `<b class="mono">${esc(x.no)}</b>` }, { t: 'التاريخ', f: (x) => U.fdt(x.date) },
    { t: 'المصدر', f: (x) => UI.badge(t({ rep: 'مندوب', pos: 'صالة', store: 'المتجر الإلكتروني', manual: 'إدخال يدوي' }[x.source] || x.source), x.source === 'store' ? 'info' : 'gold') },
    { t: 'العميل', f: (x) => `<span data-nt>${esc(L.custName(x))}</span>` }, { t: 'المندوب', f: (x) => esc(x.rep_id ? L.empName(x.rep_id) : '—') },
    { t: 'الإجمالي', n: 1, f: (x) => U.n(x.total), sum: 1, sv: 'total' }, { t: 'الدفع', f: (x) => UI.st(x.payment_status) }, { t: 'الحالة', f: (x) => UI.st(x.status) }
  ], rows, Object.assign({ click: (x) => `SP.viewOrder('${x.id}')`, title: t('الطلبات') }, o));
  SP.page('orders', { t: 'الطلبات', i: 'cart-flatbed', g: 'sales', roles: ['branch_manager', 'sales_rep', 'cashier', 'accountant', 'warehouse'],
    badge: () => DB.all('sales_orders').filter((o) => o.status === 'new').length,
    render() {
      const st = SP.state('orders', { f: 'open', src: '', s: '' });
      let rows = SP.scope(DB.all('sales_orders'), 'orders').sort((a, b) => (b.date > a.date ? 1 : -1));
      if (st.f === 'open') rows = rows.filter((o) => OPEN.includes(o.status)); else if (st.f !== 'all') rows = rows.filter((o) => o.status === st.f);
      if (st.src) rows = rows.filter((o) => o.source === st.src);
      if (st.s) rows = rows.filter((o) => (o.no + ' ' + L.custName(o) + ' ' + (o.phone || '')).toLowerCase().includes(st.s.toLowerCase()));
      return SP.head('الطلبات', 'cart-flatbed', SP.canWrite('sales_orders') && L.role() !== 'warehouse' ? `<button class="btn pri" onclick="SP.newOrder()"><i class="fas fa-plus"></i>${t('طلب جديد')}</button>` : '') +
        `<div class="row mb">${UI.seg([['open', 'المفتوحة'], ['new', 'جديد'], ['picking', 'قيد التجهيز'], ['ready', 'جاهز'], ['out', 'في الطريق'], ['delivered', 'تم التسليم'], ['completed', 'مكتمل'], ['cancelled', 'ملغي'], ['all', 'الكل']], st.f, "SP.set('orders',{f:'$'})")}
        ${UI.seg([['', 'كل المصادر'], ['rep', 'المناديب'], ['pos', 'الصالات'], ['store', 'المتجر']], st.src, "SP.set('orders',{src:'$'})")}${UI.search('oS', 'بحث برقم الطلب أو العميل', "SP.st.orders.s=this.value;SP.renderSoon()", st.s)}</div>
        <div class="card export-area">${SP.ordersTable(rows)}</div>`;
    } });
  SP.renderSoon = U.debounce(() => { const a = document.activeElement; const id = a && a.id; const pos = a && a.selectionStart; SP.render(); if (id) { const e = document.getElementById(id); if (e) { e.focus(); try { e.setSelectionRange(pos, pos); } catch (er) {} } } }, 300);
  SP.newOrder = (vals) => SP.docModal({ title: 'طلب مبيعات جديد', icon: 'cart-plus', party: 'customer', values: vals,
    fields: [{ k: 'delivery_required', t: 'يحتاج توصيل بسيارة الشركة', type: 'switch', def: true }, { k: 'warehouse_id', t: 'المستودع', type: 'select', opts: L.stores().map((w) => [w.id, w.name]), def: (L.mainWh() || {}).id }, { k: 'address', t: 'عنوان التسليم', full: true }, { k: 'payment_method', t: 'طريقة الدفع', type: 'select', opts: [['cod', 'نقداً عند الاستلام'], ['credit', 'آجل على الحساب'], ['bank', 'تحويل بنكي'], ['cash', 'نقداً']] }],
    save: async (v) => {
      const c = v.customer_id && DB.get('customers', v.customer_id);
      if (c && !v.address) v.address = c.address;
      const o = await L.createOrder(Object.assign(v, { source: L.role() === 'sales_rep' ? 'rep' : L.role() === 'cashier' ? 'pos' : 'manual', rep_id: L.role() === 'sales_rep' ? L.myEmp() : (c && c.rep_id) || null, customer_name: c ? c.name : t('عميل نقدي'), phone: c ? c.phone : '', quote_id: vals && vals.quote_id }));
      if (vals && vals.quote_id) await DB.update('quotes', vals.quote_id, { status: 'converted', order_id: o.id });
      UI.toast(t('تم إنشاء الطلب') + ' ' + o.no);
    } });
  SP.viewOrder = (id) => {
    const o = DB.get('sales_orders', id); if (!o) return; const inv = o.invoice_id && DB.get('invoices', o.invoice_id); const d = o.delivery_id && DB.get('deliveries', o.delivery_id);
    const tl = [['تم إنشاء الطلب', o.date], o.picked_at && ['تم التجهيز في المستودع بواسطة ' + L.userName(o.picked_by), o.picked_at], d && d.loaded_at && ['تم التحميل في سيارة ' + L.nm('vehicles', d.vehicle_id, 'plate') + ' — ' + L.nm('drivers', d.driver_id), d.loaded_at], d && d.started_at && ['انطلق السائق', d.started_at]].filter(Boolean);
    const di = d && DB.all('delivery_items').find((x) => x.order_id === o.id && x.delivery_id === d.id); if (di && di.delivered_at) tl.push([UI.stLabel(di.status) + (di.receiver_name ? ' — ' + t('المستلم') + ': ' + di.receiver_name : ''), di.delivered_at]);
    const canEdit = ['new', 'confirmed'].includes(o.status) && SP.canWrite('sales_orders');
    const btns = [{ t: 'إغلاق' }];
    if (canEdit) btns.push({ t: 'إلغاء الطلب', cls: 'bad', icon: 'ban', fn: async () => { if (await UI.confirm(t('إلغاء هذا الطلب؟'), { danger: true })) { await L.setOrder(o, { status: 'cancelled' }); UI.toast('تم الإلغاء'); } } });
    if (canEdit && !o.delivery_required) btns.push({ t: 'إتمام البيع وإصدار فاتورة', icon: 'file-invoice', fn: async () => { const inv = await L.completeSale(o, o.payment_method === 'credit' ? null : { amount: o.total, method: o.payment_method === 'bank' ? 'bank' : 'cash' }); UI.toast(t('تم إصدار الفاتورة') + ' ' + inv.no); } });
    if (inv) btns.push({ t: 'الفاتورة', icon: 'file-invoice', fn: () => { SP.showDoc('invoice', inv); } });
    btns.push({ t: 'طباعة', icon: 'print', cls: 'pri', fn: () => { UI.printHtml(o.no, SP.docHtml('order', o)); return false; } });
    UI.modal({ title: t('طلب') + ' ' + o.no, icon: 'cart-flatbed', size: 'lg', buttons: btns, body: `<div class="g g2"><div>
      <div class="row mb">${UI.st(o.status)}${UI.st(o.payment_status)}${o.delivery_required ? UI.badge(t('توصيل'), 'info') : ''}</div>
      <div class="col" style="font-size:.88rem"><div><span class="faint">${t('العميل')}:</span> <b data-nt>${esc(L.custName(o))}</b> ${esc(o.phone || '')}</div><div><span class="faint">${t('العنوان')}:</span> ${esc(o.address || '—')}</div><div><span class="faint">${t('المندوب')}:</span> ${esc(L.empName(o.rep_id))}</div><div><span class="faint">${t('رمز التتبع')}:</span> <span class="mono">${esc(o.track_code)}</span></div></div></div>
      <div style="text-align:center"><div class="qrbox">${UI.qrSvg('SO:' + o.no, 130)}<b class="mono" style="font-size:.8rem">SO:${esc(o.no)}</b></div></div></div>
      ${UI.table([{ t: 'الصنف', f: (l) => `<span data-nt>${esc(l.name)}</span>` }, { t: 'الكمية', n: 1, k: 'qty' }, { t: 'المجهز', n: 1, f: (l) => +l.picked || 0 }, { t: 'المحمّل', n: 1, f: (l) => +l.loaded || 0 }, { t: 'المسلَّم', n: 1, f: (l) => +l.delivered || 0 }, { t: 'المرتجع', n: 1, f: (l) => +l.returned || 0 }, { t: 'السعر', n: 1, f: (l) => U.n(l.price) }, { t: 'الإجمالي', n: 1, f: (l) => U.n(l.qty * l.price) }], o.lines)}
      <div class="row mt"><span class="sp"></span><b>${t('الإجمالي')}: ${U.money(o.total)}</b></div>
      <h4 class="mt mb">${t('مسار الطلب')}</h4><div class="timeline">${tl.map(([a, b]) => `<div><b>${esc(t(a))}</b> <span class="faint">${U.fdt(b)}</span></div>`).join('')}</div>
      ${di && (di.proof_photo || di.signature) ? `<div class="row mt">${di.proof_photo ? `<img class="photo-prev" src="${esc(di.proof_photo)}" alt="">` : ''}${di.signature ? `<img class="photo-prev" style="background:#fff" src="${esc(di.signature)}" alt="">` : ''}</div>` : ''}` });
  };

  // ================= عروض الأسعار =================
  SP.page('quotes', { t: 'عروض الأسعار', i: 'file-signature', g: 'sales', roles: ['branch_manager', 'sales_rep', 'cashier', 'accountant'],
    render() {
      const st = SP.state('quotes', { f: 'all' });
      let rows = SP.scope(DB.all('quotes'), 'quotes').sort((a, b) => (b.date > a.date ? 1 : -1)); if (st.f !== 'all') rows = rows.filter((q) => q.status === st.f);
      const all = SP.scope(DB.all('quotes'), 'quotes'); const won = all.filter((q) => ['accepted', 'converted'].includes(q.status));
      return SP.head('عروض الأسعار', 'file-signature', `<button class="btn pri" onclick="SP.editQuote()"><i class="fas fa-plus"></i>${t('عرض سعر جديد')}</button>`) + `<div class="export-area">
        ${UI.kpis([{ t: 'عدد العروض', i: 'file-signature', v: all.length }, { t: 'قيمة العروض المرسلة', i: 'paper-plane', v: U.money(U.sum(all.filter((q) => q.status === 'sent'), 'total')) }, { t: 'العروض المقبولة', i: 'circle-check', v: won.length, tone: 'ok' }, { t: 'نسبة التحويل', i: 'percent', v: U.pct(all.length ? (won.length / all.length) * 100 : 0, 0) }])}
        <div class="row mb">${UI.seg([['all', 'الكل'], ['draft', 'مسودة'], ['sent', 'مرسل'], ['accepted', 'مقبول'], ['converted', 'محوّل لطلب'], ['rejected', 'مرفوض'], ['expired', 'منتهي']], st.f, "SP.set('quotes',{f:'$'})")}</div>
        <div class="card">${UI.table([{ t: 'الرقم', f: (q) => `<b class="mono">${esc(q.no)}</b>` }, { t: 'التاريخ', f: (q) => U.fdate(q.date) }, { t: 'العميل', f: (q) => `<span data-nt>${esc(q.customer_name || L.nm('customers', q.customer_id) || '—')}</span>` },
          { t: 'المرسل', f: (q) => esc(q.rep_id ? L.empName(q.rep_id) : L.nm('pos_points', q.pos_id) || L.userName(q.created_by)) }, { t: 'القيمة', n: 1, f: (q) => U.n(q.total), sum: 1, sv: 'total' }, { t: 'صالح حتى', f: (q) => `<span class="${q.valid_until < U.today() && q.status === 'sent' ? 'bad' : ''}">${U.fdate(q.valid_until)}</span>` }, { t: 'الحالة', f: (q) => UI.st(q.status) }],
        rows, { click: (q) => `SP.viewQuote('${q.id}')`, title: t('عروض الأسعار') })}</div></div>`;
    } });
  SP.editQuote = (id) => {
    const q = id ? DB.get('quotes', id) : null;
    SP.docModal({ title: q ? t('تعديل') + ' ' + q.no : 'عرض سعر جديد', icon: 'file-signature', party: 'customer', values: q || { valid_until: U.addDays(U.today(), 14), follow_up: U.addDays(U.today(), 5) },
      fields: [{ k: 'customer_name', t: 'اسم العميل (إن لم يكن مسجلاً)' }, { k: 'valid_until', t: 'صالح حتى', type: 'date' }, { k: 'follow_up', t: 'تاريخ المتابعة', type: 'date' }],
      save: async (v) => {
        const c = v.customer_id && DB.get('customers', v.customer_id); if (c) v.customer_name = c.name;
        if (q) await DB.update('quotes', q.id, v);
        else { const r = await DB.insert('quotes', Object.assign(v, { no: await DB.nextNo('QT'), date: U.today(), status: 'draft', rep_id: L.role() === 'sales_rep' ? L.myEmp() : null, pos_id: L.role() === 'cashier' ? DB.profile.pos_id : null, branch_id: DB.profile.branch_id })); UI.toast(t('تم إنشاء العرض') + ' ' + r.no); }
      } });
  };
  SP.viewQuote = (id) => {
    const q = DB.get('quotes', id); const btns = [];
    if (['draft', 'sent'].includes(q.status)) btns.push({ t: 'تعديل', icon: 'pen', fn: () => SP.editQuote(id) });
    if (q.status === 'draft') btns.push({ t: 'تعليم كمرسل', icon: 'paper-plane', fn: async () => { await DB.update('quotes', id, { status: 'sent', sent_at: new Date().toISOString() }); UI.toast('تم'); } });
    if (q.status === 'sent') { btns.push({ t: 'مرفوض', icon: 'xmark', cls: 'bad', fn: async () => { await DB.update('quotes', id, { status: 'rejected' }); } }); btns.push({ t: 'مقبول', icon: 'check', cls: 'ok', fn: async () => { await DB.update('quotes', id, { status: 'accepted' }); } }); }
    if (['accepted', 'sent'].includes(q.status)) btns.push({ t: 'تحويل إلى طلب', icon: 'cart-plus', fn: () => SP.newOrder({ customer_id: q.customer_id, lines: q.lines, discount: q.discount, quote_id: q.id, delivery_required: true }) });
    const c = q.customer_id && DB.get('customers', q.customer_id);
    if (c && c.phone) btns.push({ t: 'واتساب', icon: 'share-nodes', fn: () => { open('https://wa.me/' + String(c.phone).replace(/\D/g, '') + '?text=' + encodeURIComponent(t('عرض سعر') + ' ' + q.no + ' — ' + U.money(q.total) + ' — ' + DB.company.name)); return false; } });
    SP.showDoc('quote', q, btns);
  };

  // ================= العملاء =================
  SP.page('customers', { t: 'العملاء', i: 'users', g: 'sales', roles: ['branch_manager', 'sales_rep', 'cashier', 'accountant'],
    render() {
      const st = SP.state('customers', { s: '', f: 'all' });
      let rows = SP.scope(DB.all('customers'), 'customers'); if (L.role() === 'sales_rep') rows = DB.all('customers').filter((c) => c.rep_id === L.myEmp() || c.created_by === DB.user.id);
      if (st.s) rows = rows.filter((c) => (c.name + ' ' + (c.phone || '') + ' ' + (c.code || '')).toLowerCase().includes(st.s.toLowerCase()));
      rows = rows.map((c) => Object.assign({ bal: L.custBalance(c.id) }, c)); if (st.f === 'debt') rows = rows.filter((c) => c.bal > 0.01); if (st.f === 'over') rows = rows.filter((c) => +c.credit_limit > 0 && c.bal > +c.credit_limit);
      return SP.head('العملاء', 'users', `<button class="btn pri" onclick="SP.editCustomer()"><i class="fas fa-user-plus"></i>${t('عميل جديد')}</button>`) +
        `<div class="row mb">${UI.seg([['all', 'الكل'], ['debt', 'عليهم رصيد'], ['over', 'تجاوزوا حد الائتمان']], st.f, "SP.set('customers',{f:'$'})")}${UI.search('cS', 'بحث بالاسم أو الهاتف', "SP.st.customers.s=this.value;SP.renderSoon()", st.s)}</div>
        <div class="card export-area">${UI.table([{ t: 'الرمز', k: 'code' }, { t: 'العميل', f: (c) => `<b data-nt>${esc(c.name)}</b>` }, { t: 'الهاتف', f: (c) => `<span class="ltr">${esc(c.phone || '')}</span>` }, { t: 'المدينة', k: 'city' }, { t: 'المندوب', f: (c) => esc(L.empName(c.rep_id)) },
          { t: 'قائمة الأسعار', f: (c) => esc(t(c.price_list === 'wholesale' ? 'جملة' : 'تجزئة')) }, { t: 'حد الائتمان', n: 1, f: (c) => U.n(c.credit_limit) }, { t: 'الرصيد', n: 1, f: (c) => `<b class="${c.bal > 0 ? 'warn' : ''}">${U.n(c.bal)}</b>`, sum: 1, sv: 'bal' }],
        rows, { click: (c) => `SP.custCard('${c.id}')`, title: t('العملاء'), actions: (c) => `<button class="btn xs" onclick="SP.receiveFrom('${c.id}')"><i class="fas fa-hand-holding-dollar"></i>${t('تحصيل')}</button><button class="btn xs" onclick="SP.editCustomer('${c.id}')"><i class="fas fa-pen"></i></button>` })}</div>`;
    } });
  SP.custFields = () => [{ k: 'name', t: 'اسم العميل', req: true }, { k: 'code', t: 'الرمز' }, { k: 'kind', t: 'النوع', type: 'select', opts: [['company', 'شركة / متجر'], ['individual', 'فرد']] }, { k: 'phone', t: 'الهاتف', type: 'tel' }, { k: 'email', t: 'البريد', type: 'email' }, { k: 'city', t: 'المدينة' }, { k: 'address', t: 'العنوان', full: true },
    { k: 'tax_no', t: 'الرقم الضريبي' }, { k: 'price_list', t: 'قائمة الأسعار', type: 'select', opts: [['retail', 'تجزئة'], ['wholesale', 'جملة']] }, { k: 'credit_limit', t: 'حد الائتمان', type: 'money' }, { k: 'opening_balance', t: 'رصيد افتتاحي', type: 'money' },
    { k: 'rep_id', t: 'المندوب المسؤول', type: 'ref', ref: 'employees', filter: (e) => e.role_kind === 'sales_rep', label: (e) => e.full_name }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'note', t: 'ملاحظات', type: 'textarea', full: true }];
  SP.editCustomer = (id) => { const c = id ? DB.get('customers', id) : null; let f = SP.custFields(); if (L.role() === 'sales_rep') f = f.filter((x) => x.k !== 'rep_id'); SP.crud('customers', f, c, { title: c ? 'تعديل عميل' : 'عميل جديد', icon: 'user', defaults: { code: 'C-' + (DB.all('customers').length + 101), kind: 'company', price_list: 'retail', rep_id: L.role() === 'sales_rep' ? L.myEmp() : null }, before: (v) => { if (L.role() === 'sales_rep' && !c) v.rep_id = L.myEmp(); } }); };
  SP.custLedger = (id) => {
    const c = DB.get('customers', id); let bal = +c.opening_balance || 0; const rows = [{ date: '', doc: t('رصيد افتتاحي'), dr: bal, cr: 0, bal }];
    const ev = DB.all('invoices').filter((i) => i.customer_id === id && i.status !== 'void').map((i) => ({ date: i.date, doc: i.no, kind: i.kind === 'return' ? t('مرتجع') : t('فاتورة'), dr: i.kind === 'return' ? 0 : +i.total, cr: i.kind === 'return' ? +i.total : 0 }))
      .concat(DB.all('payments').filter((p) => p.party_type === 'customer' && p.party_id === id && p.status !== 'void').map((p) => ({ date: p.date, doc: p.no, kind: p.direction === 'in' ? t('تحصيل') : t('رد مبلغ'), dr: p.direction === 'in' ? 0 : +p.amount, cr: p.direction === 'in' ? +p.amount : 0 }))).sort((a, b) => (a.date > b.date ? 1 : -1));
    ev.forEach((e) => { bal += e.dr - e.cr; rows.push(Object.assign(e, { bal })); });
    return rows;
  };
  SP.custCard = (id) => {
    const c = DB.get('customers', id); const rows = SP.custLedger(id); const bal = L.custBalance(id);
    const html = UI.table([{ t: 'التاريخ', f: (r) => (r.date ? U.fdate(r.date) : '') }, { t: 'المستند', f: (r) => esc(r.doc) }, { t: 'البيان', f: (r) => esc(r.kind || '') }, { t: 'مدين', n: 1, f: (r) => U.n(r.dr), sum: 1, sv: 'dr' }, { t: 'دائن', n: 1, f: (r) => U.n(r.cr), sum: 1, sv: 'cr' }, { t: 'الرصيد', n: 1, f: (r) => U.n(r.bal) }], rows, { maxh: 380, title: t('كشف حساب') + ' ' + c.name });
    UI.modal({ title: c.name, icon: 'user', size: 'lg', body: UI.kpis([{ t: 'الرصيد الحالي', v: U.money(bal), tone: bal > 0 ? 'warn' : 'ok' }, { t: 'حد الائتمان', v: U.money(c.credit_limit) }, { t: 'عدد الفواتير', v: DB.all('invoices').filter((i) => i.customer_id === id && i.kind === 'sale').length }, { t: 'المندوب', v: esc(L.empName(c.rep_id)) }]) + html,
      buttons: [{ t: 'إغلاق' }, { t: 'تسجيل زيارة', icon: 'location-dot', fn: () => SP.addVisit(id) }, { t: 'تحصيل', icon: 'hand-holding-dollar', fn: () => SP.receiveFrom(id) }, { t: 'طباعة الكشف', icon: 'print', cls: 'pri', fn: () => { UI.printHtml(t('كشف حساب') + ' — ' + c.name, html); return false; } }] });
  };
  SP.addVisit = (cid) => UI.formModal({ title: 'تسجيل زيارة عميل', icon: 'location-dot', fields: [{ k: 'purpose', t: 'الغرض', type: 'select', opts: [['زيارة دورية', 'زيارة دورية'], ['عرض منتجات جديدة', 'عرض منتجات جديدة'], ['تحصيل', 'تحصيل'], ['متابعة طلب', 'متابعة طلب']] }, { k: 'outcome', t: 'النتيجة' }, { k: 'note', t: 'ملاحظات', type: 'textarea', full: true }],
    save: async (v) => { const g = await U.geo(); await DB.insert('visits', Object.assign(v, { customer_id: cid, rep_id: L.myEmp() || (DB.get('customers', cid) || {}).rep_id, date: new Date().toISOString(), lat: g && g.lat, lng: g && g.lng })); UI.toast('تم تسجيل الزيارة'); } });
  SP.receiveFrom = (cid, invId) => {
    const c = cid && DB.get('customers', cid); const inv = invId && DB.get('invoices', invId);
    const open = DB.all('invoices').filter((i) => i.customer_id === cid && i.kind === 'sale' && L.invRemaining(i) > 0.009);
    UI.formModal({ title: t('تحصيل من') + ' ' + (c ? c.name : ''), icon: 'hand-holding-dollar', top: `<div class="alert info mb"><i class="fas fa-circle-info"></i>${t('الرصيد المستحق')}: <b>${U.money(L.custBalance(cid))}</b></div>`,
      fields: [{ k: 'invoice_id', t: 'الفاتورة', type: 'select', opts: [['', 'توزيع تلقائي على أقدم الفواتير']].concat(open.map((i) => [i.id, i.no + ' — ' + U.n(L.invRemaining(i))])) }, { k: 'amount', t: 'المبلغ', type: 'money', req: true }, { k: 'method', t: 'طريقة الدفع', type: 'select', opts: [['cash', 'نقداً'], ['bank', 'تحويل بنكي'], ['card', 'بطاقة'], ['cheque', 'شيك']] }, { k: 'note', t: 'ملاحظات' }],
      values: { invoice_id: invId || '', amount: inv ? L.invRemaining(inv) : '' },
      save: async (v) => { await L.receive({ customer_id: cid, invoice_id: v.invoice_id || null, amount: v.amount, method: v.method, account_code: v.method === 'cash' ? '1100' : '1110', note: v.note }); UI.toast('تم تسجيل التحصيل'); } });
  };

  // ================= أهداف المناديب =================
  SP.page('targets', { t: 'أهداف المناديب', i: 'bullseye', g: 'sales', roles: ['branch_manager', 'accountant', 'sales_rep'],
    render() {
      const st = SP.state('targets', { month: U.month(), tab: 'reps' });
      let reps = L.reps(); if (L.role() === 'sales_rep') reps = reps.filter((e) => e.id === L.myEmp());
      const rows = reps.map((e) => L.repMonth(e, st.month)); const canEdit = SP.canWrite('sales_targets');
      const basisL = { salary: 'الراتب × المضاعف', breakeven: 'نقطة التعادل', manual: 'يدوي' };
      let body = '';
      if (st.tab === 'reps') {
        body = rows.length ? rows.map((x) => `<div class="card"><h3><i class="fas fa-user"></i><span data-nt>${esc(x.emp.full_name)}</span><span class="sp"></span>${UI.badge(t(basisL[x.basis]), 'gold')}${canEdit ? `<button class="btn xs" onclick="SP.editTarget('${x.emp.id}','${st.month}')"><i class="fas fa-sliders"></i>${t('ضبط')}</button>` : ''}</h3>
          <div class="g g4"><div><div class="faint" style="font-size:.78rem">${t('مجموع الراتب الكامل')}</div><b class="num">${U.money(x.salary)}</b><div class="faint" style="font-size:.72rem">${t('أساسي')} ${U.n(x.emp.base_salary)} + ${t('بدلات')} ${U.n(x.salary - x.emp.base_salary)}</div></div>
          <div><div class="faint" style="font-size:.78rem">${t('هامش المساهمة المطلوب = الراتب ×')} ${x.mult}</div><b class="num gold">${U.money(x.cmMin)}</b><div class="faint" style="font-size:.72rem">${t('بعد خصم تكلفة البضاعة والمتغيرات — وليس مبيعات')}</div></div>
          <div><div class="faint" style="font-size:.78rem">${t('هامش المساهمة للتعادل = التكاليف الثابتة')}</div><b class="num">${U.money(x.cmBe)}</b><div class="faint" style="font-size:.72rem">${t('مبيعات التعادل')} ${U.money(x.beSales)} ÷ ${U.pct(x.cm * 100)} (${t({ history: 'من المبيعات الفعلية', catalog: 'من أسعار الأصناف', saved: 'محددة يدوياً', default: 'افتراضية' }[x.cmSource])})</div></div>
          <div><div class="faint" style="font-size:.78rem">${t('الهدف البيعي المكافئ')}</div><b class="num">${U.money(x.target)}</b><div class="faint" style="font-size:.72rem">${t('الهامش المستهدف')} ${U.money(x.cmGoal)} ÷ ${U.pct(x.cm * 100)}</div></div></div>
          <div class="mt">${UI.bar(x.ach)}</div>
          <div class="g g5 mt" style="font-size:.84rem"><div>${t('هامش المساهمة المحقق')}: <b class="${x.contribution >= x.cmGoal ? 'ok' : ''}">${U.money(x.contribution)}</b></div><div>${t('تحقيق الهامش')}: <b>${U.pct(x.ach, 0)}</b></div><div>${t('المتبقي هامشاً')}: <b>${U.money(x.remainingCm)}</b></div><div>${t('المتبقي مبيعات')}: <b>${U.money(x.remaining)}</b></div><div>${t('المطلوب يومياً')}: <b>${U.money(x.perDay)}</b></div></div>
          <div class="row mt faint" style="font-size:.78rem"><span>${t('صافي المبيعات')} ${U.money(x.net)}</span><span>${t('تحقيق المبيعات')} ${U.pct(x.achSales, 0)}</span><span>${t('عمولة فوق الهدف')} ${U.money(x.commission)}</span></div></div>`).join('') : UI.empty('لا يوجد مناديب مبيعات. أضف موظفاً بنوع مندوب مبيعات من شؤون الموظفين');
        body = `<div class="alert info mb"><i class="fas fa-calculator"></i><span>${t('الهدف يُقاس بهامش المساهمة = صافي المبيعات − تكلفة البضاعة − التكاليف المتغيرة. المطلوب = مجموع الراتب الكامل (الأساسي + البدلات) × المضاعف، وأيضاً لا يقل عن التكاليف الثابتة (نقطة التعادل). الهدف البيعي المعروض هو المكافئ: الهامش المطلوب ÷ نسبة هامش المساهمة، وليس هدفاً بحد ذاته.')}</span></div>` + body;
        if (rows.length) body += `<div class="card"><h3><i class="fas fa-table"></i>${t('ملخص الشهر')}</h3>${UI.table([{ t: 'المندوب', f: (x) => esc(x.emp.full_name) }, { t: 'الراتب', n: 1, f: (x) => U.n(x.salary) }, { t: 'الهامش المطلوب', n: 1, f: (x) => U.n(x.cmMin) }, { t: 'هامش التعادل', n: 1, f: (x) => U.n(x.cmBe) }, { t: 'الهدف البيعي', n: 1, f: (x) => U.n(x.target), sum: 1, sv: 'target' }, { t: 'الهامش المحقق', n: 1, f: (x) => U.n(x.contribution), sum: 1, sv: 'contribution' }, { t: 'المبيعات', n: 1, f: (x) => U.n(x.net), sum: 1, sv: 'net' }, { t: 'تحقيق الهامش', n: 1, f: (x) => U.pct(x.ach, 0) }, { t: 'المتبقي هامشاً', n: 1, f: (x) => U.n(x.remainingCm), sum: 1, sv: 'remainingCm' }, { t: 'العمولة', n: 1, f: (x) => U.n(x.commission), sum: 1, sv: 'commission' }], rows, { title: t('أهداف المناديب') + ' ' + st.month })}</div>`;
      } else if (st.tab === 'cm') {
        const ps = L.products().map((p) => Object.assign({ p }, L.productCM(p)));
        body = `<div class="card">${UI.table([{ t: 'الصنف', f: (x) => `<span data-nt>${esc(pName(x.p))}</span>` }, { t: 'سعر البيع', n: 1, f: (x) => U.n(x.p.sale_price) }, { t: 'الصافي بدون ضريبة', n: 1, f: (x) => U.n(x.np) }, { t: 'التكلفة المتغيرة', n: 1, f: (x) => U.n(x.vc) }, { t: 'هامش المساهمة للوحدة', n: 1, f: (x) => `<b class="${x.cm < 0 ? 'bad' : ''}">${U.n(x.cm)}</b>` }, { t: 'نسبة الهامش', n: 1, f: (x) => U.pct(x.ratio * 100) }, { t: 'وحدات للتعادل لكل 10,000', n: 1, f: (x) => (x.cm > 0 ? U.int(Math.ceil(10000 / x.cm)) : '—') }], ps.sort((a, b) => b.ratio - a.ratio), { title: t('تحليل هامش المساهمة للأصناف') })}</div>`;
      } else {
        const ms = []; for (let i = 5; i >= 0; i--) ms.push(U.prevMonth(st.month, i));
        const hist = []; reps.forEach((e) => ms.forEach((m) => { const x = L.repMonth(e, m); hist.push({ e, m, x }); }));
        body = `<div class="card">${UI.table([{ t: 'المندوب', f: (r) => esc(r.e.full_name) }, { t: 'الشهر', f: (r) => U.fmonth(r.m) }, { t: 'الهامش المطلوب', n: 1, f: (r) => U.n(r.x.cmGoal) }, { t: 'الهامش المحقق', n: 1, f: (r) => U.n(r.x.contribution) }, { t: 'الهدف البيعي', n: 1, f: (r) => U.n(r.x.target) }, { t: 'المبيعات', n: 1, f: (r) => U.n(r.x.net) }, { t: 'تحقيق الهامش', f: (r) => `<div class="row" style="flex-wrap:nowrap">${UI.bar(r.x.ach)}<b class="num">${U.pct(r.x.ach, 0)}</b></div>` }, { t: 'التحصيلات', n: 1, f: (r) => U.n(r.x.collections) }, { t: 'العمولة', n: 1, f: (r) => U.n(r.x.commission) }], hist, { title: t('التقرير الشهري للمناديب') })}</div>`;
      }
      return SP.head('أهداف المناديب', 'bullseye', SP.monthPicker('targets', st.month) + (canEdit ? `<button class="btn" onclick="SP.snapshotTargets('${st.month}')"><i class="fas fa-floppy-disk"></i>${t('اعتماد وحفظ تقرير الشهر')}</button>` : '')) +
        `<div class="row mb">${UI.seg([['reps', 'الأهداف'], ['history', 'التقارير الشهرية'], ['cm', 'هامش المساهمة للأصناف']], st.tab, "SP.set('targets',{tab:'$'})")}</div><div class="export-area">${body}</div>`;
    } });
  SP.editTarget = (empId, month) => {
    const e = L.emp(empId); const s = DB.all('sales_targets').find((x) => x.employee_id === empId && x.month === month);
    UI.formModal({ title: t('ضبط هدف') + ' ' + e.full_name, icon: 'sliders', fields: [{ k: 'multiplier', t: 'مضاعف الراتب', type: 'number', hint: 'الافتراضي 3' }, { k: 'cm_ratio', t: 'نسبة هامش المساهمة (0.25 = 25%)', type: 'number', hint: 'اتركها صفراً للحساب التلقائي من المبيعات' }, { k: 'manual_target', t: 'هدف يدوي', type: 'money', hint: 'اتركه صفراً للحساب التلقائي' }, { k: 'note', t: 'ملاحظات', full: true }],
      values: s || { multiplier: DB.settings().target_multiplier || 3, cm_ratio: 0, manual_target: 0 },
      save: async (v) => { const tg = L.targetFor(e, month); v = Object.assign(v, { employee_id: empId, month }); if (s) await DB.update('sales_targets', s.id, v); else await DB.insert('sales_targets', v); const n = L.targetFor(e, month); await DB.update('sales_targets', (s || DB.all('sales_targets').find((x) => x.employee_id === empId && x.month === month)).id, { salary_total: n.salary, fixed_costs: n.fixed, min_target: n.autoTarget, breakeven: n.beSales, cm_target: n.cmGoal, cm_breakeven: n.cmBe, target: n.target }); UI.toast('تم الحفظ'); return tg; } });
  };
  SP.snapshotTargets = async (month) => {
    for (const e of L.reps()) {
      const x = L.repMonth(e, month); const row = { employee_id: e.id, month, sales: x.sales, returns: x.returns, net_sales: x.net, collections: x.collections, contribution: x.contribution, target: x.target, achievement: U.r2(x.ach), achievement_sales: U.r2(x.achSales), cm_goal: x.cmGoal, quotes: x.quotes, quotes_value: x.quotesValue, quotes_won: x.won, visits: x.visits, orders: x.orders };
      const ex = DB.all('sales_performance').find((p) => p.employee_id === e.id && p.month === month); if (ex) await DB.update('sales_performance', ex.id, row); else await DB.insert('sales_performance', row);
      const tg = DB.all('sales_targets').find((p) => p.employee_id === e.id && p.month === month); const tr = { employee_id: e.id, month, salary_total: x.salary, fixed_costs: x.fixed, cm_ratio: U.r2(x.cm * 10000) / 10000, multiplier: x.mult, min_target: x.autoTarget, breakeven: x.beSales, cm_target: x.cmGoal, cm_breakeven: x.cmBe, target: x.target };
      if (tg) await DB.update('sales_targets', tg.id, Object.assign(tr, { manual_target: tg.manual_target, cm_ratio: tg.cm_ratio || tr.cm_ratio })); else await DB.insert('sales_targets', tr);
    }
    UI.toast('تم اعتماد تقرير الشهر وحفظه');
  };

  // ================= الفواتير والمقبوضات =================
  SP.page('invoices', { t: 'الفواتير والمقبوضات', i: 'file-invoice-dollar', g: 'sales', roles: ['branch_manager', 'accountant', 'sales_rep', 'cashier'],
    render() {
      const st = SP.state('invoices', { tab: 'inv', f: 'all', from: U.monthStart(U.month()), to: U.today(), s: '' });
      let body = '';
      if (st.tab === 'inv') {
        let rows = SP.scope(DB.all('invoices'), 'invoices').filter((i) => U.inRange(i.date, st.from, st.to)).sort((a, b) => (b.date > a.date ? 1 : -1));
        if (st.f === 'unpaid') rows = rows.filter((i) => i.kind === 'sale' && L.invRemaining(i) > 0.009); if (st.f === 'return') rows = rows.filter((i) => i.kind === 'return');
        if (st.s) rows = rows.filter((i) => (i.no + ' ' + L.nm('customers', i.customer_id)).toLowerCase().includes(st.s.toLowerCase()));
        body = UI.kpis([{ t: 'صافي المبيعات', v: U.money(U.sum(rows, (i) => (i.kind === 'return' ? -1 : 1) * (i.total - i.vat - (+i.delivery_fee || 0)))) }, { t: 'ضريبة القيمة المضافة', v: U.money(U.sum(rows, (i) => (i.kind === 'return' ? -1 : 1) * i.vat)) }, { t: 'غير المحصل', v: U.money(U.sum(rows.filter((i) => i.kind === 'sale'), L.invRemaining)), tone: 'warn' }]) +
          `<div class="card">${UI.table([{ t: 'الرقم', f: (i) => `<b class="mono">${esc(i.no)}</b>` }, { t: 'النوع', f: (i) => UI.st(i.kind) }, { t: 'التاريخ', f: (i) => U.fdate(i.date) }, { t: 'العميل', f: (i) => `<span data-nt>${esc(L.nm('customers', i.customer_id) || t('نقدي'))}</span>` }, { t: 'المصدر', f: (i) => esc(i.rep_id ? L.empName(i.rep_id) : L.nm('pos_points', i.pos_id) || '—') },
            { t: 'قبل الضريبة', n: 1, f: (i) => U.n(i.total - i.vat), sum: 1, sv: (i) => i.total - i.vat }, { t: 'الضريبة', n: 1, f: (i) => U.n(i.vat), sum: 1, sv: 'vat' }, { t: 'الإجمالي', n: 1, f: (i) => U.n(i.total), sum: 1, sv: 'total' }, { t: 'المدفوع', n: 1, f: (i) => U.n(i.paid), sum: 1, sv: 'paid' }, { t: 'المتبقي', n: 1, f: (i) => (i.kind === 'sale' ? `<span class="${L.invRemaining(i) > 0 ? 'warn' : ''}">${U.n(L.invRemaining(i))}</span>` : '—') }],
          rows, { click: (i) => `SP.viewInvoice('${i.id}')`, title: t('الفواتير') })}</div>`;
      } else {
        let rows = SP.scope(DB.all('payments'), 'payments').filter((p) => U.inRange(p.date, st.from, st.to)).sort((a, b) => (b.date > a.date ? 1 : -1));
        if (st.f !== 'all') rows = rows.filter((p) => p.direction === st.f);
        const party = (p) => p.party_type === 'customer' ? L.nm('customers', p.party_id) : p.party_type === 'supplier' ? L.nm('suppliers', p.party_id) : p.party_type === 'driver' ? L.nm('drivers', p.party_id) : '';
        body = UI.kpis([{ t: 'المقبوضات', v: U.money(U.sum(rows.filter((p) => p.direction === 'in'), 'amount')), tone: 'ok' }, { t: 'المدفوعات', v: U.money(U.sum(rows.filter((p) => p.direction === 'out'), 'amount')), tone: 'bad' }, { t: 'تسليم عهد السائقين', v: U.money(U.sum(rows.filter((p) => p.direction === 'transfer'), 'amount')) }]) +
          `<div class="card">${UI.table([{ t: 'الرقم', f: (p) => `<span class="mono">${esc(p.no)}</span>` }, { t: 'التاريخ', f: (p) => U.fdt(p.date) }, { t: 'الاتجاه', f: (p) => UI.badge(t({ in: 'قبض', out: 'صرف', transfer: 'تحويل عهدة' }[p.direction]), p.direction === 'in' ? 'ok' : p.direction === 'out' ? 'bad' : 'info') }, { t: 'الطرف', f: (p) => `<span data-nt>${esc(party(p))}</span>` },
            { t: 'الطريقة', f: (p) => esc(t({ cash: 'نقداً', bank: 'تحويل', card: 'بطاقة', cheque: 'شيك' }[p.method] || p.method)) }, { t: 'الحساب', f: (p) => esc(L.accName(p.account_code)) }, { t: 'بواسطة', f: (p) => esc(L.userName(p.collected_by || p.created_by)) }, { t: 'المبلغ', n: 1, f: (p) => U.n(p.amount), sum: 1, sv: 'amount' }], rows, { title: t('المقبوضات والمدفوعات') })}</div>`;
      }
      return SP.head('الفواتير والمقبوضات', 'file-invoice-dollar', SP.rangePicker('invoices', st) + (SP.canWrite('payments') ? `<button class="btn pri" onclick="SP.pickCustomerReceive()"><i class="fas fa-hand-holding-dollar"></i>${t('سند قبض')}</button>` : '')) +
        `<div class="row mb">${UI.seg([['inv', 'الفواتير'], ['pay', 'سندات القبض والصرف']], st.tab, "SP.set('invoices',{tab:'$',f:'all'})")}${st.tab === 'inv' ? UI.seg([['all', 'الكل'], ['unpaid', 'غير مسددة'], ['return', 'مرتجعات']], st.f, "SP.set('invoices',{f:'$'})") : UI.seg([['all', 'الكل'], ['in', 'قبض'], ['out', 'صرف'], ['transfer', 'عهد']], st.f, "SP.set('invoices',{f:'$'})")}${st.tab === 'inv' ? UI.search('iS', 'بحث', "SP.st.invoices.s=this.value;SP.renderSoon()", st.s) : ''}</div><div class="export-area">${body}</div>`;
    } });
  SP.pickCustomerReceive = () => UI.formModal({ title: 'سند قبض', icon: 'hand-holding-dollar', size: 'sm', fields: [{ k: 'c', t: 'العميل', type: 'ref', ref: 'customers', req: true, filter: L.role() === 'sales_rep' ? (c) => c.rep_id === L.myEmp() : null }], ok: 'متابعة', save: (v) => { setTimeout(() => SP.receiveFrom(v.c), 50); } });
  SP.viewInvoice = (id) => {
    const i = DB.get('invoices', id); const btns = [];
    if (i.kind === 'sale' && L.invRemaining(i) > 0.009 && SP.canWrite('payments')) btns.push({ t: 'تحصيل', icon: 'hand-holding-dollar', fn: () => SP.receiveFrom(i.customer_id, i.id) });
    if (i.kind === 'sale' && SP.canWrite('returns')) btns.push({ t: 'مرتجع', icon: 'rotate-left', fn: () => SP.returnFromInvoice(i.id) });
    if (SP.can('cost_centers') && SP.canWrite('invoices') && DB.all('cost_centers').length) btns.push({ t: i.cost_center_id ? t('مركز التكلفة') + ': ' + L.nm('cost_centers', i.cost_center_id) : 'ربط بمركز تكلفة', icon: 'diagram-project', fn: () => { setTimeout(() => SP.setCC('invoices', i.id), 50); } });
    SP.showDoc('invoice', i, btns);
  };
})();
