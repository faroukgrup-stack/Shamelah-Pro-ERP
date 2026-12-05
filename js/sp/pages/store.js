/* Shamelah Pro — المتجر الإلكتروني: الإعدادات والرابط وQR، الكوبونات، التقييمات */
(function () {
  const U = SPUtil, esc = U.esc;
  const storeUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'store.html?c=' + encodeURIComponent((DB.company || {}).slug || '');

  SP.page('store_settings', { t: 'المتجر الإلكتروني', i: 'store', g: 'store', roles: ['branch_manager'],
    render() {
      const st = SP.state('store_settings', { tab: 'set' }); const s = DB.settings().store || {}; const url = storeUrl();
      const so = DB.all('sales_orders').filter((o) => o.source === 'store'); const m = U.month(); const mo = so.filter((o) => U.month(o.date) === m && o.status !== 'cancelled');
      let body = '';
      if (st.tab === 'set') {
        const f = [{ k: 'enabled', t: 'المتجر مفتوح لاستقبال الطلبات', type: 'switch' }, { k: 'delivery_fee', t: 'رسوم التوصيل', type: 'money' }, { k: 'min_order', t: 'الحد الأدنى للطلب', type: 'money' }, { k: 'free_over', t: 'توصيل مجاني للطلبات فوق', type: 'money' },
          { k: 'cod', t: 'الدفع عند الاستلام', type: 'switch' }, { k: 'transfer', t: 'التحويل البنكي', type: 'switch' }, { k: 'pickup', t: 'الاستلام من الفرع', type: 'switch' }, { k: 'reviews_auto', t: 'نشر التقييمات تلقائياً بدون مراجعة', type: 'switch' }, { k: 'show_stock', t: 'إظهار حالة التوفر للعميل', type: 'switch' },
          { k: 'whatsapp', t: 'رقم واتساب للتواصل', type: 'tel' }, { k: 'bank_info', t: 'بيانات الحساب البنكي للتحويل', full: true }, { k: 'banner', t: 'صورة الواجهة', type: 'image', full: true }, { k: 'headline', t: 'العنوان الرئيسي في الواجهة', full: true }, { k: 'about', t: 'نبذة عن الشركة', type: 'textarea', full: true }];
        body = `<div class="g g2"><div class="card"><h3><i class="fas fa-sliders"></i>${t('إعدادات المتجر')}</h3><div id="stF">${UI.form(f, s)}</div><div class="row mt"><span class="sp" style="flex:1"></span><button class="btn pri" onclick="SP.saveStore()"><i class="fas fa-check"></i>${t('حفظ')}</button></div></div>
          <div><div class="card" style="text-align:center"><h3><i class="fas fa-link"></i>${t('رابط المتجر')}</h3><div class="qrbox">${UI.qrSvg(url, 200)}</div><div class="row mt" style="justify-content:center"><input class="in ltr" readonly value="${esc(url)}" style="flex:1;min-width:200px"><button class="btn" onclick="navigator.clipboard.writeText('${esc(url)}');UI.toast('تم النسخ')"><i class="fas fa-copy"></i></button><a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square"></i>${t('فتح')}</a></div>
            <div class="row mt" style="justify-content:center;flex-wrap:wrap"><button class="btn" onclick="UI.qrModal('${esc(url)}','${t('امسح للطلب من متجرنا')}','${esc((DB.company || {}).name || '')}')"><i class="fas fa-print"></i>${t('طباعة ملصق QR للمتجر')}</button>${L.isAdmin() ? `<button class="btn" onclick="SP.editSlug()"><i class="fas fa-pen"></i>${t('تعديل رابط المتجر')}</button>` : ''}<button class="btn" onclick="SP.embedCode()"><i class="fas fa-code"></i>${t('تضمين في موقعك الحالي')}</button></div>
            <p class="faint mt" style="font-size:.8rem">${t('هذا الرابط مجاني وجاهز فوراً على المنصة، ولا تحتاج إلى نطاق أو استضافة لتشغيل متجرك.')}</p></div>
            ${domainCard()}
            <div class="alert info"><i class="fas fa-circle-info"></i>${t('طلبات المتجر تصل مباشرة إلى قسم الطلبات وعمليات المستودع، ثم تُجهّز بالمسح وتُحمّل في سيارة السائق ويُسلّم العميل بالـQR. يستطيع العميل تتبع طلبه برقم التتبع.')}</div></div></div>`;
      } else {
        body = `<div class="card">${UI.table([{ t: 'الكوبون', f: (c) => `<b class="mono">${esc(c.code)}</b>` }, { t: 'الخصم', f: (c) => (c.kind === 'pct' ? U.pct(c.value, 0) : U.money(c.value)) }, { t: 'الحد الأدنى', n: 1, f: (c) => U.n(c.min_total) }, { t: 'من', f: (c) => U.fdate(c.starts) }, { t: 'إلى', f: (c) => U.fdate(c.ends) }, { t: 'الاستخدام', n: 1, f: (c) => `${c.used || 0}${c.max_uses ? ' / ' + c.max_uses : ''}` }, { t: 'الحالة', f: (c) => { const td = U.today(); const on = (!c.starts || c.starts <= td) && (!c.ends || c.ends >= td) && (!c.max_uses || (c.used || 0) < c.max_uses); return UI.st(on ? 'active' : 'expired'); } }], DB.all('coupons'),
          { title: t('الكوبونات'), empty: 'لا توجد كوبونات', actions: (c) => `<button class="btn xs" onclick="SP.editCoupon('${c.id}')"><i class="fas fa-pen"></i></button><button class="btn xs bad" onclick="SP.del('coupons','${c.id}')"><i class="fas fa-trash"></i></button>` })}</div>`;
      }
      return SP.head('المتجر الإلكتروني', 'store', st.tab === 'cp' ? `<button class="btn pri" onclick="SP.editCoupon()"><i class="fas fa-plus"></i>${t('كوبون جديد')}</button>` : `<a class="btn" href="#/orders"><i class="fas fa-list"></i>${t('طلبات المتجر')}</a>`) +
        UI.kpis([{ t: 'طلبات المتجر هذا الشهر', i: 'bag-shopping', v: mo.length }, { t: 'قيمتها', i: 'coins', v: U.money(U.sum(mo, 'total')) }, { t: 'متوسط الطلب', i: 'receipt', v: U.money(mo.length ? U.sum(mo, 'total') / mo.length : 0) }, { t: 'أصناف منشورة', i: 'box-open', v: DB.all('products').filter((p) => p.is_published).length }, { t: 'تقييمات بانتظار المراجعة', i: 'star-half-stroke', v: DB.all('reviews').filter((r) => r.status === 'pending').length, tone: DB.all('reviews').some((r) => r.status === 'pending') ? 'warn' : '', go: "SP.go('reviews')" }]) +
        `<div class="row mb">${UI.seg([['set', 'الإعدادات والرابط'], ['cp', 'الكوبونات']], st.tab, "SP.set('store_settings',{tab:'$'})")}</div><div class="export-area">${body}</div>`;
    } });

  // ================= رابط المتجر والنطاق الخاص =================
  const DOM_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
  const cleanDomain = (x) => String(x || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/^www\./, '');
  const cname = () => (window.SP_CONFIG && (SP_CONFIG.STORE_CNAME || (SP_CONFIG.PUBLIC_APP_URL || '').replace(/^https?:\/\//, ''))) || location.hostname;
  function domainCard() {
    const c = DB.company || {}; const d = c.custom_domain || ''; const adm = L.isAdmin();
    const copy = (v) => `<button class="btn xs" onclick="navigator.clipboard.writeText('${esc(v)}');UI.toast('تم النسخ')"><i class="fas fa-copy"></i></button>`;
    return `<div class="card mt"><h3><i class="fas fa-globe"></i>${t('ربط نطاقك الخاص')}</h3>
      <p class="faint" style="font-size:.85rem;line-height:1.8">${t('اختياري: إن كان لديك نطاق خاص (دومين) يمكنك ربطه ليفتح متجرك عليه مباشرة، مثل shop.mycompany.com. إن لم يكن لديك نطاق استخدم الرابط المجاني أعلاه.')}</p>
      <div class="row mt" style="flex-wrap:wrap"><input class="in ltr" id="cDom" placeholder="shop.mycompany.com" value="${esc(d)}" style="flex:1;min-width:200px" ${adm ? '' : 'disabled'}>
        ${adm ? `<button class="btn pri" onclick="SP.saveDomain()"><i class="fas fa-check"></i>${t('حفظ النطاق')}</button>${d ? `<button class="btn bad" onclick="SP.saveDomain(true)"><i class="fas fa-link-slash"></i>${t('إلغاء الربط')}</button>` : ''}` : ''}</div>
      ${d ? `<div class="alert ok mt"><i class="fas fa-circle-check"></i><span>${t('النطاق المحفوظ')}: <b class="ltr" data-nt>${esc(d)}</b> — <a href="https://${esc(d)}" target="_blank" rel="noopener">${t('فتح')}</a></span></div>` : ''}
      <h4 class="mt" style="font-size:.92rem">${t('خطوات الربط')}</h4>
      <ol style="line-height:2;padding-inline-start:20px;font-size:.86rem">
        <li>${t('اكتب النطاق أعلاه واضغط حفظ النطاق.')}</li>
        <li>${t('من لوحة شركة النطاق (GoDaddy أو Namecheap أو غيرها) أضف سجل DNS التالي:')}
          <div class="tbl-wrap mt"><table class="tbl"><thead><tr><th>${t('النوع')}</th><th>${t('الاسم')}</th><th>${t('القيمة')}</th></tr></thead><tbody>
          <tr><td class="ltr" data-nt>CNAME</td><td class="ltr" data-nt>${esc(d ? (d.split('.').length > 2 ? d.split('.')[0] : 'www') : 'shop')}</td><td class="ltr" data-nt>${esc(cname())} ${copy(cname())}</td></tr></tbody></table></div></li>
        <li>${t('أرسل اسم النطاق للدعم الفني لتفعيله وإصدار شهادة الأمان SSL، ويعمل خلال 24 ساعة غالباً.')} ${window.SP_CONFIG && SP_CONFIG.SUPPORT_WHATSAPP ? `<a class="btn xs" target="_blank" rel="noopener" href="https://wa.me/${esc(SP_CONFIG.SUPPORT_WHATSAPP)}?text=${encodeURIComponent('Shamelah Pro — custom domain: ' + (d || '') + ' — store: ' + (c.slug || ''))}"><i class="fab fa-whatsapp"></i>${t('واتساب الدعم')}</a>` : ''}</li>
      </ol>
      <div class="alert info"><i class="fas fa-circle-info"></i>${t('لديك موقع جاهز؟ يمكنك أيضاً وضع متجرك داخل صفحة في موقعك الحالي أو إضافة زر يفتحه، من زر تضمين في موقعك الحالي.')}</div></div>`;
  }
  SP.saveDomain = async (clear) => {
    try {
      const v = clear ? '' : cleanDomain(document.getElementById('cDom').value);
      if (!clear && !v) throw new Error(t('اكتب النطاق'));
      if (v && !DOM_RE.test(v)) throw new Error(t('النطاق غير صحيح، اكتبه بهذا الشكل: shop.mycompany.com'));
      const host = cname().toLowerCase(); if (v && (v === host || (SP_CONFIG.APP_HOSTS || []).includes(v))) throw new Error(t('هذا نطاق المنصة، اكتب نطاقك الخاص'));
      await DB.updateCompany({ custom_domain: v || null }); L.audit('update', 'companies', DB.company.id, { custom_domain: v || null });
      UI.toast(clear ? 'تم إلغاء ربط النطاق' : 'تم حفظ النطاق'); SP.render && SP.render();
    } catch (e) { UI.err(/duplicate|unique|23505/i.test(e.message) ? new Error(t('هذا النطاق مربوط بشركة أخرى')) : e); }
  };
  SP.editSlug = () => UI.formModal({ title: 'تعديل رابط المتجر', icon: 'link', fields: [{ k: 'slug', t: 'رابط المتجر', req: true, ltr: true, hint: 'أحرف إنجليزية صغيرة وأرقام وشرطة' }], values: { slug: (DB.company || {}).slug || '' }, ok: 'حفظ',
    save: async (v) => {
      const sl = String(v.slug || '').trim().toLowerCase(); if (!/^[a-z0-9][a-z0-9-]{2,40}$/.test(sl)) throw new Error(t('رابط المتجر يجب أن يكون أحرفاً إنجليزية صغيرة وأرقاماً (3 أحرف على الأقل)'));
      try { await DB.updateCompany({ slug: sl }); } catch (e) { throw /duplicate|unique|23505/i.test(e.message) ? new Error(t('رابط المتجر مستخدم، اختر رابطاً آخر')) : e; }
      L.audit('update', 'companies', DB.company.id, { slug: sl }); UI.toast('تم حفظ رابط المتجر'); SP.render && SP.render();
    } });
  SP.embedCode = () => {
    const url = storeUrl(); const nm = esc((DB.company || {}).name || '');
    const ifr = `<iframe src="${url}" style="width:100%;height:90vh;border:0;border-radius:12px" title="${nm}" loading="lazy" allow="clipboard-write"></iframe>`;
    const btn = `<a href="${url}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 22px;background:#c8a24a;color:#111;border-radius:10px;font-weight:700;text-decoration:none">${t('تسوق من متجرنا')}</a>`;
    const box = (id, label, code) => `<div class="fld full"><label>${t(label)}</label><textarea class="in ltr" id="${id}" rows="4" readonly data-nt>${esc(code)}</textarea><div class="row mt"><button class="btn sm" type="button" onclick="navigator.clipboard.writeText(document.getElementById('${id}').value);UI.toast('تم النسخ')"><i class="fas fa-copy"></i>${t('نسخ الكود')}</button></div></div>`;
    UI.modal({ title: 'تضمين في موقعك الحالي', icon: 'code', size: 'lg', body: `<p class="faint" style="line-height:1.8">${t('انسخ أحد الكودين وألصقه في صفحة موقعك (مثل صفحة المتجر). الطلبات تصل مباشرة إلى النظام.')}</p>${box('emb1', 'عرض المتجر كاملاً داخل صفحة', ifr)}${box('emb2', 'زر يفتح المتجر', btn)}` });
  };
  SP.saveStore = async () => { const f = ['enabled', 'delivery_fee', 'min_order', 'free_over', 'cod', 'transfer', 'pickup', 'reviews_auto', 'show_stock', 'whatsapp', 'bank_info', 'banner', 'headline', 'about']; const types = { enabled: 'switch', cod: 'switch', transfer: 'switch', pickup: 'switch', reviews_auto: 'switch', show_stock: 'switch', delivery_fee: 'money', min_order: 'money', free_over: 'money' };
    try { const v = UI.read(document.getElementById('stF'), f.map((k) => ({ k, type: types[k] }))); await DB.saveSettings({ store: Object.assign({}, DB.settings().store, v) }); L.audit('update', 'settings', null, { store: true }); UI.toast('تم حفظ إعدادات المتجر'); } catch (e) { UI.err(e); } };
  SP.editCoupon = (id) => SP.crud('coupons', [{ k: 'code', t: 'رمز الكوبون', req: true, ltr: true }, { k: 'kind', t: 'النوع', type: 'select', opts: [['pct', 'نسبة مئوية'], ['fixed', 'مبلغ ثابت']] }, { k: 'value', t: 'القيمة', type: 'number', req: true }, { k: 'min_total', t: 'الحد الأدنى للطلب', type: 'money' }, { k: 'starts', t: 'يبدأ', type: 'date' }, { k: 'ends', t: 'ينتهي', type: 'date' }, { k: 'max_uses', t: 'أقصى عدد استخدامات', type: 'int' }], id ? DB.get('coupons', id) : null,
    { defaults: { kind: 'pct', value: 10, used: 0, starts: U.today() }, before: (v) => { v.code = String(v.code).trim().toUpperCase(); if (DB.all('coupons').some((c) => c.code === v.code && c.id !== id)) throw new Error(t('الرمز مستخدم')); } });

  // ================= التقييمات =================
  SP.page('reviews', { t: 'التقييمات', i: 'star-half-stroke', g: 'store', roles: ['branch_manager', 'sales_rep'],
    badge: () => DB.all('reviews').filter((r) => r.status === 'pending').length,
    render() {
      const st = SP.state('reviews', { f: 'pending', tg: '' }); let rs = DB.all('reviews').sort((a, b) => (b.created_at > a.created_at ? 1 : -1)); const all = rs;
      if (st.f !== 'all') rs = rs.filter((r) => r.status === st.f); if (st.tg) rs = rs.filter((r) => r.target === st.tg);
      const ap = all.filter((r) => r.status === 'approved'); const avg = ap.length ? U.sum(ap, 'rating') / ap.length : 0; const can = SP.canWrite('reviews');
      const dist = [5, 4, 3, 2, 1].map((n) => [n, ap.filter((r) => Math.round(r.rating) === n).length]);
      return SP.head('التقييمات', 'star-half-stroke', '') +
        `<div class="g g2"><div class="card" style="display:flex;gap:18px;align-items:center"><div style="text-align:center"><div class="num" style="font-size:2.4rem;font-weight:800">${avg.toFixed(1)}</div>${UI.stars(avg)}<div class="faint" style="font-size:.8rem">${ap.length} ${t('تقييم منشور')}</div></div><div style="flex:1">${dist.map(([n, c]) => `<div class="row" style="gap:8px;flex-wrap:nowrap"><span class="num" style="width:14px">${n}</span><div style="flex:1">${UI.bar(ap.length ? (c / ap.length) * 100 : 0, 'ok')}</div><span class="num faint" style="width:28px">${c}</span></div>`).join('')}</div></div>
        ${UI.kpis([{ t: 'بانتظار المراجعة', i: 'hourglass-half', v: all.filter((r) => r.status === 'pending').length, tone: 'warn' }, { t: 'تقييمات الشركة', i: 'building', v: all.filter((r) => r.target === 'company').length }, { t: 'تقييمات المنتجات', i: 'box', v: all.filter((r) => r.target === 'product').length }, { t: 'سلبية (أقل من 3)', i: 'thumbs-down', v: all.filter((r) => r.rating < 3).length, tone: 'bad' }])}</div>
        <div class="row mb">${UI.seg([['pending', 'بانتظار المراجعة'], ['approved', 'منشورة'], ['hidden', 'مخفية'], ['all', 'الكل']], st.f, "SP.set('reviews',{f:'$'})")}${UI.seg([['', 'الكل'], ['company', 'الشركة والخدمة'], ['product', 'المنتجات']], st.tg, "SP.set('reviews',{tg:'$'})")}</div>
        <div class="export-area">${rs.length ? rs.map((r) => `<div class="card"><div class="row"><span class="avatar">${esc(U.initials(r.customer_name))}</span><div style="flex:1"><b data-nt>${esc(r.customer_name)}</b> ${UI.stars(r.rating)} ${UI.st(r.status)}<div class="faint" style="font-size:.78rem">${U.fdt(r.created_at)} · ${r.target === 'product' ? `<i class="fas fa-box"></i> <span data-nt>${esc(L.nm('products', r.product_id))}</span>` : `<i class="fas fa-building"></i> ${t('الشركة والخدمة')}`}${r.order_id ? ' · ' + esc(L.nm('sales_orders', r.order_id, 'no')) : ''}</div></div>
          ${can ? `${r.status !== 'approved' ? `<button class="btn sm ok" onclick="SP.revSet('${r.id}','approved')"><i class="fas fa-check"></i>${t('نشر')}</button>` : ''}${r.status !== 'hidden' ? `<button class="btn sm" onclick="SP.revSet('${r.id}','hidden')"><i class="fas fa-eye-slash"></i>${t('إخفاء')}</button>` : ''}<button class="btn sm" onclick="SP.revReply('${r.id}')"><i class="fas fa-reply"></i>${t('رد')}</button>` : ''}</div>
          <p style="margin:10px 0 0">${esc(r.comment || '')}</p>${r.reply ? `<div class="bubble me mt" style="max-width:100%"><b>${t('رد الشركة')}:</b> ${esc(r.reply)}</div>` : ''}</div>`).join('') : UI.empty('لا توجد تقييمات هنا', 'mascot-wave')}</div>`;
    } });
  SP.revSet = async (id, s) => { await DB.update('reviews', id, { status: s }); UI.toast('تم'); };
  SP.revReply = (id) => { const r = DB.get('reviews', id); UI.formModal({ title: 'الرد على التقييم', icon: 'reply', size: 'sm', fields: [{ k: 'reply', t: 'الرد', type: 'textarea', full: true, req: true }], values: r, save: async (v) => { await DB.update('reviews', id, { reply: v.reply, replied_at: new Date().toISOString(), status: r.status === 'pending' ? 'approved' : r.status }); UI.toast('تم نشر الرد'); } }); };
})();
