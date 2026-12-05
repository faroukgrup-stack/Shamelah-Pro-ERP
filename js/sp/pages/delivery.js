/* Shamelah Pro — التوصيل: الشحنات والتسليم بالـQR، السائقون والمركبات وعهدة النقد، المرتجعات */
(function () {
  const U = SPUtil, esc = U.esc;
  const myDrv = () => (L.role() === 'driver' ? L.myDriver() : null);

  // ================= الشحنات =================
  SP.page('shipments', { t: 'الشحنات والتوصيل', i: 'truck-fast', g: 'delivery', roles: ['branch_manager', 'warehouse', 'driver', 'accountant', 'sales_rep'],
    badge: () => { const d = myDrv(); return DB.all('deliveries').filter((x) => ['loaded', 'out'].includes(x.status) && (!d || x.driver_id === d.id)).length; },
    render(el, q) {
      if (q.id) { const id = q.id; q.id = null; setTimeout(() => SP.viewDelivery(id), 30); }
      const st = SP.state('shipments', { f: 'active', from: U.addDays(U.today(), -30), to: U.today() }); const d0 = myDrv();
      let ds = DB.all('deliveries').sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : b.no > a.no ? 1 : -1));
      if (d0) ds = ds.filter((d) => d.driver_id === d0.id);
      if (st.f === 'active') ds = ds.filter((d) => d.status !== 'closed'); else ds = ds.filter((d) => U.inRange(d.date, st.from, st.to));
      const active = DB.all('deliveries').filter((d) => d.status === 'out' && (!d0 || d.driver_id === d0.id));
      const k = d0 ? L.driverStats(d0, U.monthStart(U.month()), U.today()) : null;
      const kp = d0 ? [{ t: 'رحلات الشهر', i: 'route', v: k.trips }, { t: 'نسبة التسليم الناجح', i: 'circle-check', v: U.pct(k.rate), tone: k.rate >= 90 ? 'ok' : 'warn' }, { t: 'قيمة ما سلّمت', i: 'box-open', v: U.money(k.dv) }, { t: 'عهدة النقد معي', i: 'wallet', v: U.money(k.custody), tone: k.custody > 0 ? 'warn' : '' }]
        : [{ t: 'شحنات في الطريق', i: 'truck-fast', v: active.length }, { t: 'قيد التحميل', i: 'truck-loading', v: DB.all('deliveries').filter((d) => ['preparing', 'loaded'].includes(d.status)).length }, { t: 'تسليمات اليوم', i: 'circle-check', v: DB.all('delivery_items').filter((i) => i.delivered_at && U.dkey(i.delivered_at) === U.today() && i.status === 'delivered').length, tone: 'ok' }, { t: 'عهد نقدية لدى السائقين', i: 'wallet', v: U.money(U.sum(DB.all('drivers'), (d) => L.driverCustody(d.id))), tone: 'warn' }];
      const card = (d) => { const x = L.dTotals(d); const its = L.dItems(d); const done = its.filter((i) => ['delivered', 'partial', 'rejected'].includes(i.status)).length;
        return `<div class="task" style="cursor:pointer" onclick="SP.viewDelivery('${d.id}')"><h4><i class="fas fa-truck gold"></i><span class="mono">${esc(d.no)}</span><span data-nt>${esc(L.nm('drivers', d.driver_id))}</span><span class="faint">${esc(L.nm('vehicles', d.vehicle_id, 'plate'))}</span><span style="flex:1"></span>${UI.st(d.status)}</h4>
        <div class="meta"><span><i class="far fa-calendar"></i> ${U.fdate(d.date)}</span><span>${done} / ${its.length} ${t('عملاء')}</span><span>${t('محمّل')} ${U.int(x.loaded)}</span><span>${t('مسلّم')} ${U.int(x.delivered)}</span>${x.returned ? `<span class="bad">${t('مرتجع')} ${U.int(x.returned)}</span>` : ''}<span>${t('محصّل')} ${U.money(x.collected)}</span></div>
        <div class="mt">${UI.bar((done / (its.length || 1)) * 100)}</div></div>`; };
      return SP.head('الشحنات والتوصيل', 'truck-fast', `<button class="btn pri" onclick="SP.scanShipment()"><i class="fas fa-qrcode"></i>${t(d0 ? 'مسح QR للتسليم' : 'مسح شحنة أو طلب')}</button>${d0 ? `<a class="btn" href="driver.html"><i class="fas fa-mobile-screen"></i>${t('وضع الجوال')}</a>` : SP.canWrite('deliveries') ? `<button class="btn" onclick="SP.newDelivery()"><i class="fas fa-plus"></i>${t('شحنة جديدة')}</button>` : ''}`) +
        UI.kpis(kp) + `<div class="row mb">${UI.seg([['active', 'النشطة'], ['all', 'السجل']], st.f, "SP.set('shipments',{f:'$'})")}${st.f === 'all' ? SP.rangePicker('shipments', st) : ''}</div>
        <div class="export-area">${st.f === 'active' ? (ds.length ? ds.map(card).join('') : UI.empty(d0 ? 'لا توجد شحنات مخصصة لك حالياً' : 'لا توجد شحنات نشطة', 'mascot-hero')) :
          `<div class="card">${UI.table([{ t: 'الشحنة', f: (d) => `<span class="mono">${esc(d.no)}</span>` }, { t: 'التاريخ', f: (d) => U.fdate(d.date) }, { t: 'السائق', f: (d) => esc(L.nm('drivers', d.driver_id)) }, { t: 'العملاء', n: 1, f: (d) => L.dItems(d).length }, { t: 'محمّل', n: 1, f: (d) => U.int(L.dTotals(d).loaded) }, { t: 'مسلّم', n: 1, f: (d) => U.int(L.dTotals(d).delivered) }, { t: 'مرتجع', n: 1, f: (d) => U.int(L.dTotals(d).returned) }, { t: 'المكان الآن', f: (d) => `<span class="badge b-${L.shipWhere(d).k === 'returned' ? 'bad' : L.shipWhere(d).k === 'vehicle' ? 'warn' : L.shipWhere(d).k === 'delivered' ? 'ok' : 'info'}">${esc(t(L.shipWhere(d).t))}</span>` }, { t: 'المحصّل', n: 1, f: (d) => U.n(L.dTotals(d).collected), sum: 1, sv: (d) => L.dTotals(d).collected }, { t: 'الحالة', f: (d) => UI.st(d.status) }], ds, { click: (d) => `SP.viewDelivery('${d.id}')`, title: t('سجل الشحنات') })}</div>`}</div>`;
    } });

  // خط زمني موحد للشحنة: مستودع ← سيارة ← استلام السائق ← طريق ← تسليم/إرجاع
  const shipSteps = (d) => [
    { t: 'تحضير في المستودع', i: 'warehouse', at: d.date, on: true },
    { t: 'تحميل في سيارة السائق', i: 'truck-ramp-box', at: d.loaded_at, on: !!d.loaded_at || ['loaded', 'out', 'partial', 'completed', 'closed', 'returned'].includes(d.status) },
    { t: 'استلام السائق للشحنة', i: 'hand-holding', at: d.received_by_driver_at || d.started_at, on: !!d.started_at },
    { t: 'في الطريق للعملاء', i: 'truck-fast', at: d.started_at, on: ['out', 'partial', 'completed', 'closed', 'returned'].includes(d.status) },
    { t: d.status === 'returned' ? 'إرجاع كامل للمستودع' : 'تسليم وإغلاق', i: d.status === 'returned' ? 'rotate-left' : 'circle-check', at: d.completed_at, on: ['completed', 'closed', 'returned'].includes(d.status) }
  ];
  const shipBody = (d) => {
    const its = L.dItems(d), x = L.dTotals(d), drv = DB.get('drivers', d.driver_id);
    const wh = L.shipWhere(d); const isDrv = L.role() === 'driver'; const mgr = SP.isMgr() || L.role() === 'accountant';
    const canDeliver = d.status === 'out' && (isDrv || mgr);
    return `<div class="g g2"><div><div class="alert ${wh.k === 'returned' ? 'bad' : wh.k === 'vehicle' ? 'warn' : wh.k === 'delivered' ? 'ok' : 'info'}"><i class="fas fa-${wh.i}"></i><b style="flex:1">${esc(t(wh.t))}</b>${UI.st(d.status)}</div>
      <div class="list-item"><i class="fas fa-id-card gold"></i><b style="flex:1" data-nt>${esc(drv ? drv.name : '—')}</b><span class="ltr">${esc(drv ? drv.phone : '')}</span></div>
      <div class="list-item"><i class="fas fa-truck gold"></i><b style="flex:1">${esc(L.nm('vehicles', d.vehicle_id, 'plate'))}</b><span class="faint">${esc(L.nm('warehouses', d.warehouse_id))}</span></div>
      ${drv && !drv.user_id ? `<div class="alert warn"><i class="fas fa-user-slash"></i><span>${t('السائق غير مرتبط بحساب دخول — لن تظهر الشحنة في تطبيقه حتى يتم الربط من شاشة السائقين')}</span></div>` : ''}
      <div class="kpis mt" style="grid-template-columns:repeat(2,1fr)">${UI.kpis([{ t: 'محمّل', i: 'boxes-stacked', v: U.int(x.loaded) + ' / ' + U.int(x.qty) }, { t: 'مسلّم', i: 'circle-check', v: U.int(x.delivered), tone: 'ok' }, { t: 'مرتجع', i: 'rotate-left', v: U.int(x.returned), tone: x.returned ? 'bad' : '' }, { t: 'محصّل نقداً', i: 'wallet', v: U.money(x.collected) }]).replace(/^<div class="kpis">/, '<div class="kpis" style="grid-template-columns:repeat(2,1fr)">').replace(/<\/div>$/, '')}</div></div>
      <div style="text-align:center"><div class="qrbox">${UI.qrSvg(d.code, 160)}<b class="mono">${esc(d.code)}</b><span style="font-size:.78rem">${t('نفس الرمز يُستخدم في التحضير والتحميل والتسليم والتنقلات')}</span></div></div></div>
      <div class="mt">${shipSteps(d).map((s) => `<div class="list-item" style="opacity:${s.on ? 1 : .45}"><i class="fas fa-${s.on ? 'circle-check' : 'circle'} ${s.on ? 'ok' : 'faint'}"></i><b style="flex:1">${esc(t(s.t))}</b><span class="faint" style="font-size:.78rem">${s.at ? U.fdt(s.at) : ''}</span></div>`).join('')}</div>
      ${d.return_reason ? `<div class="alert bad mt"><i class="fas fa-rotate-left"></i><span>${esc(t('سبب الإرجاع'))}: ${esc(d.return_reason)}</span></div>` : ''}
      <h4 class="mt">${t('محطات التسليم')}</h4><div class="timeline">${its.map((it) => { const o = DB.get('sales_orders', it.order_id) || {}; const tot = U.sum(it.lines, (l) => l.qty * l.price);
        const can = canDeliver && ['loaded', 'pending', 'assigned'].includes(it.status);
        return `<div class="list-item" style="align-items:flex-start"><span class="avatar">${it.seq}</span><div style="flex:1"><b data-nt>${esc(L.custName(o))}</b> <span class="mono faint">${esc(o.no || '')}</span> ${UI.st(it.status)}<div class="faint" style="font-size:.8rem">${esc(o.address || '')} ${o.phone ? '· <span class="ltr">' + esc(o.phone) + '</span>' : ''}</div>
        <div style="font-size:.8rem">${it.lines.map((l) => `${esc(l.name)} × ${l.qty}${it.status !== 'loaded' && it.status !== 'pending' && it.status !== 'assigned' ? ` (${t('سُلّم')} ${+l.delivered || 0}${l.returned ? ' / ' + t('رجع') + ' ' + l.returned : ''})` : ''}`).join('، ')}</div>
        ${it.delivered_at ? `<div class="faint" style="font-size:.76rem"><i class="far fa-clock"></i> ${U.fdt(it.delivered_at)} ${it.receiver_name ? '· ' + t('المستلم') + ': ' + esc(it.receiver_name) : ''} ${it.lat ? `· <a href="https://maps.google.com/?q=${it.lat},${it.lng}" target="_blank" rel="noopener"><i class="fas fa-location-dot"></i> ${t('الموقع')}</a>` : ''} ${it.reason ? '· ' + esc(it.reason) : ''}</div>` : ''}
        ${it.proof_photo || it.signature ? `<div class="row mt">${it.proof_photo ? `<img src="${esc(it.proof_photo)}" class="photo-prev" alt="">` : ''}${it.signature ? `<img src="${esc(it.signature)}" class="photo-prev" style="background:#fff" alt="">` : ''}</div>` : ''}</div>
        <div class="col" style="align-items:flex-end;gap:6px"><b class="num">${U.n(tot)}</b>${o.payment_status ? UI.st(o.payment_status === 'partial' ? 'partial' : o.payment_status) : ''}${can ? `<button class="btn sm pri" onclick="SP.deliverStop('${it.id}')"><i class="fas fa-hand-holding-box"></i>${t('تسليم')}</button>` : ''}${o.address ? `<a class="btn xs" target="_blank" rel="noopener" href="https://maps.google.com/?q=${encodeURIComponent((o.address || '') + ' ' + (o.city || ''))}"><i class="fas fa-map-location-dot"></i></a>` : ''}</div></div>`; }).join('')}</div>`;
  };
  // بطاقة موحدة: تُفتح بنفس الشكل من أي مسح (شحنة أو طلب أو فاتورة)
  SP.shipmentCard = (x) => {
    let d = null, ord = null;
    if (typeof x === 'string') {
      const byId = DB.get('deliveries', x);
      if (byId) d = byId;
      else { const r = L.resolveScan(x); d = r.delivery; ord = r.order; if (r.kind === 'product') { UI.toast(t('صنف') + ': ' + L.nm('products', r.product.id)); return; } }
    }
    else d = x;
    if (!d) { if (ord) { SP.viewOrder(ord.id); return; } UI.toast(t('لا توجد شحنة مرتبطة بهذا الرمز')); return; }
    const mgr = SP.isMgr() || L.role() === 'accountant'; const isDrv = L.role() === 'driver'; const whRole = ['warehouse', 'branch_manager'].includes(L.role());
    const me = L.myDriver(); const mine = !!(me && d.driver_id === me.id);
    const btns = [{ t: 'إغلاق' }, { t: 'QR للطباعة', icon: 'qrcode', fn: () => UI.qrModal(d.code, t('شحنة') + ' ' + d.no, t('يُمسح في كل مراحل الشحنة')) }, { t: 'بيان التحميل', icon: 'print', fn: () => SP.printManifest(d.id) }];
    if (d.status === 'loaded' && mine) btns.push({ t: 'استلمت الشحنة — بدء الرحلة', cls: 'pri', icon: 'hand-holding', fn: () => SP.shipStart(d.id) });
    else if (d.status === 'loaded' && mgr) btns.push({ t: 'تأكيد استلام السائق', cls: 'pri', icon: 'hand-holding', fn: () => SP.shipStart(d.id, true) });
    if (['preparing'].includes(d.status) && (whRole || mgr)) btns.push({ t: 'تحميل بالمسح', icon: 'qrcode', fn: () => SP.loadDelivery(d.id) });
    if (['completed', 'partial', 'out'].includes(d.status) && mgr && L.dItems(d).every((i) => !['loaded', 'pending', 'assigned'].includes(i.status))) btns.push({ t: 'إغلاق واستلام النقد', cls: 'ok', icon: 'lock', fn: () => SP.closeShipment(d.id) });
    if (!['completed', 'closed', 'returned', 'cancelled'].includes(d.status) && (mgr || whRole || isDrv)) btns.push({ t: 'إرجاع للمستودع', cls: 'bad', icon: 'rotate-left', fn: () => SP.returnShipment(d.id) });
    UI.modal({ title: t('شحنة') + ' ' + d.no, icon: 'truck-fast', size: 'xl', buttons: btns, body: shipBody(d) });
  };
  SP.viewDelivery = (id) => { const d = DB.get('deliveries', id); if (d) SP.shipmentCard(d); };
  // استلام السائق: لا تصبح «في الطريق» إلا بتأكيد السائق، والمدير يؤكد نيابةً عنه صراحةً
  SP.shipStart = async (id, byManager) => {
    const d = DB.get('deliveries', id); if (!d) return;
    if (byManager) { if (!(await UI.confirm(t('تأكيد استلام السائق للشحنة نيابةً عنه؟ سيتم تسجيل أن المدير أكّد الاستلام.')))) return; }
    else if (!(await UI.confirm(t('تأكيد استلام البضاعة وبدء الرحلة؟ ستظهر الشحنة «في الطريق» لدى الجميع.')))) return;
    try { await L.startTrip(DB.get('deliveries', id), { byManager: !!byManager }); UI.toast(t('تم استلام الشحنة — بدأت الرحلة')); SP.shipmentCard(DB.get('deliveries', id)); }
    catch (e) { UI.toast(e.message, 'bad'); }
  };
  // إرجاع الشحنة بالكامل للمستودع مع خيار إلغاء الفاتورة (رفض العميل / إلغاء الطلب)
  SP.returnShipment = (id) => {
    const d = DB.get('deliveries', id); if (!d) return; const x = L.dTotals(d);
    const its = L.dItems(d); const hasDelivered = its.some((i) => i.lines.some((l) => +l.delivered > 0));
    UI.formModal({ title: t('إرجاع شحنة للمستودع') + ' ' + d.no, icon: 'rotate-left', size: 'lg',
      top: `<div class="alert warn mb"><i class="fas fa-warehouse"></i><span>${t('ستعود كل الكميات غير المسلّمة من سيارة السائق إلى مستودع الشحنة')} (${U.int(x.loaded - x.delivered)} ${t('وحدة')})${hasDelivered ? ' — ' + t('يوجد تسليم سابق ولن تُلغى فواتيره') : ''}</span></div>`,
      fields: [{ k: 'reason', t: 'سبب الإرجاع', type: 'select', opts: [['رفض العميل الاستلام', 'رفض العميل الاستلام'], ['العميل غير متواجد', 'العميل غير متواجد'], ['إلغاء الطلب / الفاتورة', 'إلغاء الطلب / الفاتورة'], ['خطأ في التحميل', 'خطأ في التحميل'], ['أخرى', 'أخرى']] },
        ...(hasDelivered ? [] : [{ k: 'cancelInvoice', t: 'إلغاء الفاتورة والطلب', type: 'switch', hint: 'يُستخدم عند رفض العميل أو إلغاء الطلب' }]),
        { k: 'note', t: 'ملاحظة', full: true }],
      values: { reason: 'رفض العميل الاستلام', cancelInvoice: false },
      save: async (v) => {
        try { const r = await L.returnShipment(DB.get('deliveries', id), { reason: v.reason + (v.note ? ' — ' + v.note : ''), cancelInvoice: !!v.cancelInvoice }); UI.toast(t('تم إرجاع الشحنة للمستودع') + ' (' + U.int(r.qty) + ')'); }
        catch (e) { UI.toast(e.message, 'bad'); return false; }
      } });
  };

  // التسليم للعميل: تأكيد بالمسح ثم اختيار كامل / جزئي / رفض مع الإثبات
  SP.deliverStop = (itemId, opts = {}) => {
    const it = DB.get('delivery_items', itemId); if (!it) return; const o = DB.get('sales_orders', it.order_id);
    const dv0 = DB.get('deliveries', it.delivery_id); const me0 = L.myDriver();
    if (L.role() === 'driver' && me0 && dv0 && dv0.driver_id !== me0.id) { UI.toast(t('هذه الشحنة ليست ضمن شحناتك'), 'bad'); return; }
    if (dv0 && dv0.status !== 'out') { UI.toast(t('لا يمكن التسليم قبل استلام السائق للشحنة'), 'bad'); SP.shipmentCard(dv0); return; } const inv = o.invoice_id && DB.get('invoices', o.invoice_id);
    const due = inv ? L.invRemaining(inv) : U.sum(it.lines, (l) => (+l.loaded || 0) * l.price); const isCredit = o.payment_method === 'credit';
    const st = { mode: 'full', qtys: {}, verified: !!opts.verified };
    const m = UI.modal({ title: t('تسليم الطلب') + ' ' + o.no + ' — ' + L.custName(o), icon: 'hand-holding-box', size: 'lg', sticky: true, noFocus: true,
      body: `<div id="dvVer" class="alert ${st.verified ? 'ok' : 'warn'}"><i class="fas fa-${st.verified ? 'circle-check' : 'qrcode'}"></i><span style="flex:1">${t(st.verified ? 'تم التحقق من الطلب بالمسح' : 'امسح QR الطلب أو الطرد للتأكد من تسليمه للعميل الصحيح')}</span>${st.verified ? '' : `<button class="btn sm" id="dvScan"><i class="fas fa-qrcode"></i>${t('مسح')}</button>`}</div>
        <div class="row mt">${UI.seg([['full', 'تسليم كامل'], ['partial', 'تسليم جزئي'], ['rejected', 'رفض الاستلام']], 'full', "SP._dvMode('$')").replace(/<div class="seg no-print">/, '<div class="seg no-print" id="dvSeg">')}</div>
        <div id="dvLines" class="mt"></div>
        <div class="form mt">${UI.field({ k: 'receiver', t: 'اسم المستلم' }, o.customer_name || L.custName(o))}${UI.field({ k: 'collected', t: isCredit ? 'تحصيل نقدي (آجل — اختياري)' : 'المبلغ المحصّل نقداً', type: 'money' }, isCredit || o.payment_status === 'paid' ? 0 : U.r2(due))}
          <div class="fld hide" id="dvReasonW"><label>${t('سبب الرفض / الإرجاع')}</label><select class="in" id="f_reason">${['', 'العميل غير متواجد', 'تلف في المنتج', 'منتج غير مطابق', 'العميل غيّر رأيه', 'عدم توفر المبلغ', 'عنوان خاطئ', 'أخرى'].map((r) => `<option value="${r}">${t(r || '—')}</option>`).join('')}</select></div>
          ${UI.field({ k: 'note', t: 'ملاحظة' })}</div>
        <div class="g g2 mt"><div><label class="faint" style="font-size:.82rem">${t('صورة إثبات التسليم')}</label><div class="row mt"><label class="btn sm"><i class="fas fa-camera"></i>${t('التقاط صورة')}<input type="file" accept="image/*" capture="environment" class="hide" id="dvPhoto"></label><img id="dvPrev" class="photo-prev hide" alt=""></div></div>
          <div><label class="faint" style="font-size:.82rem">${t('توقيع العميل')}</label><canvas class="sig-pad" id="dvSig"></canvas><button class="btn xs mt" id="dvClr"><i class="fas fa-eraser"></i>${t('مسح التوقيع')}</button></div></div>
        <div class="faint mt" style="font-size:.78rem" id="dvGeo"><i class="fas fa-location-crosshairs"></i> ${t('جاري تحديد الموقع')}</div>`,
      buttons: [{ t: 'إلغاء' }, { t: 'تأكيد التسليم', cls: 'pri', icon: 'check', fn: async (el) => {
        if (!st.verified && !(await UI.confirm(t('لم يتم مسح QR الطلب. متابعة التسليم بدون تحقق؟')))) return false;
        const reason = el.querySelector('#f_reason').value; if (st.mode !== 'full' && !reason) throw new Error(t('اختر السبب'));
        await L.deliver(DB.get('delivery_items', itemId), { mode: st.mode, qtys: st.qtys, photo: st.photo, signature: sig.data(), receiver: el.querySelector('#f_receiver').value, collected: st.mode === 'rejected' ? 0 : +el.querySelector('#f_collected').value || 0, note: el.querySelector('#f_note').value, reason, lat: st.geo && st.geo.lat, lng: st.geo && st.geo.lng });
        const d = DB.get('deliveries', it.delivery_id); const left = L.dItems(d).filter((x) => ['loaded', 'pending', 'assigned'].includes(x.status)).length;
        if (!left) { await DB.update('deliveries', d.id, { status: L.dItems(d).some((x) => x.status !== 'delivered') ? 'partial' : 'completed', completed_at: new Date().toISOString() }); L.notify({ target_role: 'warehouse', title: t('السائق أنهى الرحلة'), body: d.no + ' — ' + L.nm('drivers', d.driver_id), kind: 'delivery', link: 'warehouse_ops' }); }
        UI.toast(st.mode === 'full' ? 'تم التسليم' : st.mode === 'partial' ? 'تم التسليم الجزئي وتسجيل المرتجع' : 'تم تسجيل الرفض — البضاعة في عهدة السائق');
        if (opts.after) opts.after();
      } }] });
    const sig = UI.sigPad(m.el.querySelector('#dvSig')); m.el.querySelector('#dvClr').onclick = () => sig.clear();
    U.geo().then((g) => { st.geo = g; const e = m.el.querySelector('#dvGeo'); if (e) e.innerHTML = g ? `<i class="fas fa-location-dot"></i> ${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}` : `<i class="fas fa-location-dot"></i> ${t('الموقع غير متاح')}`; });
    m.el.querySelector('#dvPhoto').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; st.photo = await DB.upload(f, 'proofs'); const p = m.el.querySelector('#dvPrev'); p.src = st.photo; p.classList.remove('hide'); };
    const draw = () => { m.el.querySelector('#dvLines').innerHTML = `<table class="tbl"><thead><tr><th>${t('الصنف')}</th><th class="n">${t('محمّل')}</th><th class="n">${t('يُسلّم')}</th><th class="n">${t('يرجع')}</th></tr></thead><tbody>${it.lines.map((l) => { const ld = +l.loaded || 0; const v = st.mode === 'full' ? ld : st.mode === 'rejected' ? 0 : st.qtys[l.product_id] ?? ld; return `<tr><td data-nt>${esc(l.name)}</td><td class="n">${ld}</td><td class="n">${st.mode === 'partial' ? `<input class="in sm ltr" type="number" min="0" max="${ld}" style="width:80px" data-p="${l.product_id}" value="${v}">` : v}</td><td class="n ${ld - v > 0 ? 'bad' : ''}">${U.int(ld - v)}</td></tr>`; }).join('')}</tbody></table>`; };
    SP._dvMode = (k) => { st.mode = k; m.el.querySelectorAll('#dvSeg button').forEach((b) => b.classList.toggle('on', b.getAttribute('onclick').includes(`'${k}'`))); m.el.querySelector('#dvReasonW').classList.toggle('hide', k === 'full'); if (k === 'rejected') m.el.querySelector('#f_collected').value = 0; draw(); };
    m.el.querySelector('#dvLines').addEventListener('input', (e) => { const p = e.target.dataset.p; if (!p) return; const l = it.lines.find((x) => x.product_id === p); st.qtys[p] = Math.max(0, Math.min(+l.loaded || 0, +e.target.value || 0)); const tr = e.target.closest('tr'); tr.lastElementChild.textContent = U.int((+l.loaded || 0) - st.qtys[p]); });
    draw();
    const sb = m.el.querySelector('#dvScan'); if (sb) sb.onclick = () => UI.scanner({ title: 'التحقق من الطلب', hint: 'امسح QR الطلب SO:... أو رقم التتبع', onCode: async (c) => { const up = c.toUpperCase(); const rr = L.resolveScan(c); if ((rr.order && rr.order.id === o.id) || (rr.delivery && rr.delivery.id === it.delivery_id) || [('SO:' + o.no).toUpperCase(), o.no.toUpperCase(), String(o.track_code || '').toUpperCase()].includes(up)) { st.verified = true; const v = m.el.querySelector('#dvVer'); v.className = 'alert ok'; v.innerHTML = `<i class="fas fa-circle-check"></i>${t('تم التحقق من الطلب بالمسح')}`; L.scanLog({ code: c, kind: 'order', action: 'deliver', ref_type: 'sales_orders', ref_id: o.id, result: 'ok' }); return { ok: true, msg: 'مطابق', close: true }; } return { ok: false, msg: 'هذا الرمز لا يخص هذا الطلب' }; } });
  };
  // مسح موحّد: نفس البطاقة لأي رمز شحنة/طلب/فاتورة — تُظهر الحالة والمكان والتفاصيل
  SP.scanShipment = (after) => UI.scanner({ title: 'مسح QR موحّد', hint: 'امسح QR الشحنة أو الطلب — تظهر نفس التفاصيل وأين الشحنة الآن', onCode: async (c, m) => {
    const r = L.resolveScan(c);
    if (r.kind === 'product' || r.kind === 'batch') return { ok: false, msg: 'هذا رمز صنف — استخدم مسح التحميل أو التسليم' };
    if (r.kind === 'delivery' || r.kind === 'invoice') { m.close(); SP.shipmentCard(r.delivery || c); return { ok: true, close: true }; }
    if (r.kind === 'order') {
      const it = DB.all('delivery_items').find((x) => x.order_id === r.order.id && ['loaded', 'pending', 'assigned'].includes(x.status));
      if (!it) { m.close(); SP.viewOrder(r.order.id); return { ok: true, close: true }; }
      const dd = DB.get('deliveries', it.delivery_id);
      if (dd.status !== 'out') { m.close(); SP.shipmentCard(dd); return { ok: true, msg: 'الشحنة لم تُستلم بعد', close: true }; }
      m.close(); SP.deliverStop(it.id, { verified: true, after }); return { ok: true, close: true };
    }
    return { ok: false, msg: 'رمز غير معروف' };
  } });
  SP.closeShipment = (id) => {
    const d = DB.get('deliveries', id); const x = L.dTotals(d); const bal = L.vehicleBalance(d); const left = Object.values(bal).filter((q) => q > 0.001).length;
    UI.formModal({ title: t('إغلاق الشحنة') + ' ' + d.no, icon: 'lock', top: `${left ? `<div class="alert warn mb"><i class="fas fa-triangle-exclamation"></i>${t('توجد أصناف لم تُفرغ من السيارة بعد — سيتم إعادتها للمستودع تلقائياً عند الإغلاق')}</div>` : ''}<div class="alert info mb"><i class="fas fa-wallet"></i>${t('المحصّل نقداً في هذه الشحنة')}: <b>${U.money(x.collected)}</b> — ${t('إجمالي عهدة السائق')}: <b>${U.money(L.driverCustody(d.driver_id))}</b></div>`,
      fields: [{ k: 'handed', t: 'المبلغ المستلم من السائق للصندوق', type: 'money' }], values: { handed: Math.max(0, L.driverCustody(d.driver_id)) },
      save: async (v) => { if (left) await L.unload(d); await L.closeDelivery(DB.get('deliveries', id), v.handed); UI.toast('تم إغلاق الشحنة'); } });
  };

  // ================= السائقون والمركبات =================
  SP.page('fleet', { t: 'السائقون والمركبات', i: 'id-card', g: 'delivery', roles: ['branch_manager', 'accountant'],
    render() {
      const st = SP.state('fleet', { tab: 'drv', month: U.month() }); const from = U.monthStart(st.month), to = U.monthEnd(st.month); let body = '';
      if (st.tab === 'drv') {
        const rows = DB.all('drivers').map((d) => Object.assign({ s: L.driverStats(d, from, to) }, d));
        body = `<div class="card">${UI.table([{ t: 'السائق', f: (d) => `<b data-nt>${esc(d.name)}</b><div class="faint ltr" style="font-size:.74rem">${esc(d.phone || '')}</div>` }, { t: 'المركبة', f: (d) => esc(L.nm('vehicles', d.vehicle_id, 'plate')) }, { t: 'الحالة', f: (d) => UI.st(d.status) }, { t: 'الرحلات', n: 1, f: (d) => d.s.trips }, { t: 'المحطات', n: 1, f: (d) => d.s.stops }, { t: 'نسبة النجاح', n: 1, f: (d) => U.pct(d.s.rate) }, { t: 'قيمة المستلم', n: 1, f: (d) => U.n(d.s.rv), sum: 1, sv: (d) => d.s.rv }, { t: 'قيمة المسلّم', n: 1, f: (d) => U.n(d.s.dv), sum: 1, sv: (d) => d.s.dv }, { t: 'مرتجع (كمية)', n: 1, f: (d) => U.int(d.s.bq) }, { t: 'المحصّل', n: 1, f: (d) => U.n(d.s.coll), sum: 1, sv: (d) => d.s.coll }, { t: 'العهدة الحالية', n: 1, f: (d) => `<b class="${d.s.custody > 0 ? 'warn' : ''}">${U.n(d.s.custody)}</b>`, sum: 1, sv: (d) => d.s.custody }, { t: 'انتهاء الرخصة', f: (d) => `<span class="${d.license_expiry && d.license_expiry < U.addDays(U.today(), 30) ? 'bad' : ''}">${U.fdate(d.license_expiry)}</span>` }], rows,
          { title: t('أداء السائقين'), actions: (d) => `${L.driverCustody(d.id) > 0 && SP.canWrite('payments') ? `<button class="btn xs" onclick="SP.takeCustody('${d.id}')"><i class="fas fa-hand-holding-dollar"></i>${t('استلام العهدة')}</button>` : ''}${SP.canWrite('drivers') ? `<button class="btn xs" onclick="SP.editDriver('${d.id}')"><i class="fas fa-pen"></i></button>` : ''}` })}</div>`;
      } else {
        body = `<div class="card">${UI.table([{ t: 'اللوحة', f: (v) => `<b class="mono">${esc(v.plate)}</b>` }, { t: 'الطراز', k: 'model' }, { t: 'النوع', f: (v) => esc(t({ van: 'فان', truck: 'شاحنة', pickup: 'بيك أب', bike: 'دراجة نارية', car: 'سيارة' }[v.kind] || v.kind || '')) }, { t: 'الحمولة (كغ)', n: 1, k: 'capacity_kg' }, { t: 'السائق', f: (v) => esc((DB.all('drivers').find((d) => d.vehicle_id === v.id) || {}).name || '—') }, { t: 'مستودع السيارة', f: (v) => esc(L.nm('warehouses', v.warehouse_id) || '—') }, { t: 'البضاعة حالياً', n: 1, f: (v) => { const b = (L.stockIdx().byWh || {})[v.warehouse_id] || {}; return U.int(U.sum(Object.values(b), (q) => q)); } }, { t: 'الحالة', f: (v) => UI.st(v.status) }], DB.all('vehicles'),
          { title: t('المركبات'), actions: (v) => `<button class="btn xs" onclick="UI.qrModal('WH:VEH-${esc(v.plate)}','${esc(v.plate)}')"><i class="fas fa-qrcode"></i></button>${SP.canWrite('vehicles') ? `<button class="btn xs" onclick="SP.editVehicle('${v.id}')"><i class="fas fa-pen"></i></button>` : ''}` })}</div>`;
      }
      return SP.head('السائقون والمركبات', 'id-card', `${SP.monthPicker('fleet', st.month)}${st.tab === 'drv' ? `<button class="btn pri" onclick="SP.editDriver()"><i class="fas fa-plus"></i>${t('سائق جديد')}</button>` : `<button class="btn pri" onclick="SP.editVehicle()"><i class="fas fa-plus"></i>${t('مركبة جديدة')}</button>`}`) +
        `<div class="row mb">${UI.seg([['drv', 'السائقون'], ['veh', 'المركبات']], st.tab, "SP.set('fleet',{tab:'$'})")}</div><div class="export-area">${body}</div>`;
    } });
  SP.editDriver = (id) => SP.crud('drivers', [{ k: 'name', t: 'اسم السائق', req: true }, { k: 'phone', t: 'الهاتف', type: 'tel' }, { k: 'employee_id', t: 'ملف الموظف', type: 'ref', ref: 'employees', label: (e) => e.full_name }, { k: 'user_id', t: 'حساب الدخول', type: 'select', opts: () => [['', '—']].concat(DB.all('users_profiles').filter((u) => u.role === 'driver').map((u) => [u.user_id, u.full_name])) }, { k: 'vehicle_id', t: 'المركبة', type: 'ref', ref: 'vehicles', label: (v) => v.plate + ' — ' + (v.model || '') }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'license_no', t: 'رقم الرخصة', ltr: true }, { k: 'license_expiry', t: 'انتهاء الرخصة', type: 'date' }, { k: 'status', t: 'الحالة', type: 'select', opts: [['available', 'متاح'], ['busy', 'مشغول'], ['off', 'خارج الدوام']] }], id ? DB.get('drivers', id) : null, { defaults: { status: 'available' } });
  SP.editVehicle = (id) => SP.crud('vehicles', [{ k: 'plate', t: 'رقم اللوحة', req: true, ltr: true }, { k: 'model', t: 'الطراز' }, { k: 'kind', t: 'النوع', type: 'select', opts: [['van', 'فان'], ['truck', 'شاحنة'], ['pickup', 'بيك أب'], ['car', 'سيارة'], ['bike', 'دراجة نارية']] }, { k: 'capacity_kg', t: 'الحمولة (كغ)', type: 'number' }, { k: 'capacity_m3', t: 'السعة (م3)', type: 'number' }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'status', t: 'الحالة', type: 'select', opts: [['active', 'نشط'], ['maintenance', 'صيانة'], ['inactive', 'غير نشط']] }, { k: 'note', t: 'ملاحظات', full: true }], id ? DB.get('vehicles', id) : null,
    { defaults: { kind: 'van', status: 'active' }, after: async (v) => { await L.vehicleWh(v.id); } });
  SP.takeCustody = (drvId) => UI.formModal({ title: t('استلام عهدة نقدية من') + ' ' + L.nm('drivers', drvId), icon: 'hand-holding-dollar', size: 'sm', fields: [{ k: 'amount', t: 'المبلغ', type: 'money', req: true }], values: { amount: L.driverCustody(drvId) },
    save: async (v) => { await DB.insert('payments', { no: await DB.nextNo('TRF'), direction: 'transfer', party_type: 'driver', party_id: drvId, amount: +v.amount, method: 'cash', account_code: '1100', date: new Date().toISOString(), collected_by: DB.user.id, status: 'posted', note: t('تسليم عهدة نقدية') }); UI.toast('تم استلام العهدة'); } });

  // ================= المرتجعات =================
  SP.page('returns', { t: 'المرتجعات', i: 'rotate-left', g: 'delivery', roles: ['branch_manager', 'warehouse', 'accountant', 'sales_rep', 'cashier'],
    render() {
      const st = SP.state('returns', { f: 'all', from: U.addDays(U.today(), -60), to: U.today() });
      let rs = DB.all('returns').filter((r) => U.inRange(r.date, st.from, st.to)).sort((a, b) => (b.date > a.date ? 1 : -1)); if (st.f !== 'all') rs = rs.filter((r) => r.status === st.f);
      const val = (r) => U.sum(r.lines || [], (l) => l.qty * (l.price || 0));
      return SP.head('المرتجعات', 'rotate-left', SP.canWrite('invoices') ? `<button class="btn pri" onclick="SP.posReturn()"><i class="fas fa-plus"></i>${t('مرتجع من فاتورة')}</button>` : '') +
        UI.kpis([{ t: 'مرتجعات الفترة', i: 'rotate-left', v: rs.length }, { t: 'قيمتها', i: 'coins', v: U.money(U.sum(rs, val)), tone: 'bad' }, { t: 'في سيارات السائقين', i: 'truck', v: DB.all('returns').filter((r) => r.status === 'in_vehicle').length, tone: 'warn' }, { t: 'نسبة المرتجع من المبيعات', i: 'percent', v: U.pct((U.sum(rs, val) / (U.sum(DB.all('invoices').filter((i) => i.kind === 'sale' && U.inRange(i.date, st.from, st.to)), 'total') || 1)) * 100) }]) +
        `<div class="row mb">${UI.seg([['all', 'الكل'], ['in_vehicle', 'في السيارة'], ['received', 'استلمه المستودع'], ['restocked', 'أعيد للمخزون'], ['damaged', 'تالف']], st.f, "SP.set('returns',{f:'$'})")}${SP.rangePicker('returns', st)}</div>
        <div class="card export-area">${UI.table([{ t: 'الرقم', f: (r) => `<span class="mono">${esc(r.no)}</span>` }, { t: 'التاريخ', f: (r) => U.fdt(r.date) }, { t: 'العميل', f: (r) => esc(L.nm('customers', r.customer_id) || '—') }, { t: 'المصدر', f: (r) => (r.delivery_id ? `<i class="fas fa-truck"></i> ${esc(L.nm('drivers', r.driver_id))}` : `<i class="fas fa-store"></i> ${t('صالة / فاتورة')}`) }, { t: 'الأصناف', f: (r) => (r.lines || []).map((l) => esc(l.name) + ' × ' + l.qty).join('، ') }, { t: 'السبب', k: 'reason' }, { t: 'القيمة', n: 1, f: (r) => U.n(val(r)), sum: 1, sv: val }, { t: 'رد مبلغ', n: 1, f: (r) => U.n(r.refund_amount) }, { t: 'الحالة', f: (r) => UI.st(r.status) }], rs,
          { title: t('المرتجعات'), empty: 'لا توجد مرتجعات في هذه الفترة', actions: (r) => (r.status === 'in_vehicle' && SP.canWrite('returns') ? `<button class="btn xs" onclick="SP.unloadAll('${r.delivery_id}')"><i class="fas fa-dolly"></i>${t('استلام للمستودع')}</button>` : ['restocked', 'received'].includes(r.status) && SP.canWrite('returns') ? `<button class="btn xs bad" title="${t('تحويل إلى تالف')}" onclick="SP.markDamaged('${r.id}')"><i class="fas fa-heart-crack"></i></button>` : '') })}</div>`;
    } });
  SP.markDamaged = async (id) => { const r = DB.get('returns', id); if (!(await UI.confirm(t('تسجيل أصناف هذا المرتجع كتالفة وإخراجها من المخزون؟')))) return; const wh = r.warehouse_id || (L.mainWh() || {}).id; await L.move((r.lines || []).map((l) => ({ type: 'damage', product_id: l.product_id, qty: l.qty, unit_cost: +(DB.get('products', l.product_id) || {}).cost_price || 0, from_wh: wh, ref_type: 'returns', ref_id: r.id, ref_no: r.no, note: t('مرتجع تالف') }))); await DB.update('returns', id, { status: 'damaged' }); UI.toast('تم'); };
})();
