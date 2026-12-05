/* ============================================================
   Shamelah Pro ERP — تحسينات الواجهة العامة
   1) بحث داخل كل القوائم المنسدلة (حتى داخل الجداول: القيد اليدوي، التحويلات، البنود)
   2) حقل باركود: كاميرا + قارئ باركود (Keyboard wedge) بدون إرسال النموذج
   3) نافذة اختيار متعددة الأزرار UI.choice
   ============================================================ */
(function () {
  const esc = SPUtil.esc;
  // ---------------- 1) البحث داخل القوائم المنسدلة ----------------
  const MIN = 6;
  function eligible(sel) {
    if (!sel || sel.tagName !== 'SELECT' || sel.multiple || sel.__ss || sel.hasAttribute('data-nosearch')) return false;
    if (sel.closest('.lang-pick, .seg, .fc-ss-pop, .no-ss')) return false;
    return sel.options.length >= MIN || sel.hasAttribute('data-search');
  }
  let pop = null, popFor = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } if (popFor) { popFor.__ssBtn.classList.remove('open'); popFor = null; } }
  const labelOf = (sel) => { const o = sel.options[sel.selectedIndex]; return o ? o.text : ''; };
  function sync(sel) { const b = sel.__ssBtn; if (!b) return; b.querySelector('span').textContent = labelOf(sel) || '—'; b.disabled = sel.disabled; b.classList.toggle('empty', !sel.value); }
  function place(btn, p) {
    const r = btn.getBoundingClientRect(), vh = innerHeight, vw = innerWidth;
    const below = vh - r.bottom - 8, above = r.top - 8; const hh = Math.min(340, Math.max(below, above)); const w = Math.max(r.width, 260);
    p.style.width = w + 'px'; p.style.left = Math.max(6, Math.min(r.left, vw - w - 6)) + 'px';
    p.querySelector('.fc-ss-list').style.maxHeight = Math.max(120, hh - 56) + 'px';
    if (below >= 220 || below >= above) { p.style.top = r.bottom + 4 + 'px'; p.style.bottom = ''; } else { p.style.top = ''; p.style.bottom = vh - r.top + 4 + 'px'; }
  }
  const norm = (s) => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '');
  function openPop(sel) {
    closePop();
    const btn = sel.__ssBtn; popFor = sel; btn.classList.add('open');
    pop = document.createElement('div'); pop.className = 'fc-ss-pop';
    pop.innerHTML = `<div class="fc-ss-q"><i class="fas fa-magnifying-glass"></i><input type="search" class="in" autocomplete="off" placeholder="${esc(t('بحث...'))}"></div><div class="fc-ss-list" role="listbox"></div>`;
    (sel.closest('.ov') || document.body).appendChild(pop);
    const q = pop.querySelector('input'), list = pop.querySelector('.fc-ss-list');
    let act = -1, vis = [];
    const draw = () => {
      const s = norm(q.value.trim()); const parts = s.split(/\s+/).filter(Boolean);
      vis = Array.from(sel.options).map((o, i) => ({ o, i })).filter((x) => !x.o.hidden && (!parts.length || parts.every((p) => norm(x.o.text + ' ' + (x.o.dataset.k || '') + ' ' + x.o.value).includes(p))));
      list.innerHTML = vis.length ? vis.slice(0, 400).map((x, k) => `<div class="fc-ss-o${x.i === sel.selectedIndex ? ' sel' : ''}${x.o.disabled ? ' dis' : ''}" data-k="${k}" role="option">${esc(x.o.text)}</div>`).join('') : `<div class="fc-ss-none">${esc(t('لا توجد نتائج'))}</div>`;
      act = vis.length && parts.length ? 0 : -1; hi();
    };
    const pick = (k) => {
      const x = vis[k]; if (!x || x.o.disabled) return;
      sel.selectedIndex = x.i; sync(sel); closePop();
      sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
      btn.focus();
    };
    const hi = () => list.querySelectorAll('.fc-ss-o').forEach((el, k) => { el.classList.toggle('act', k === act); if (k === act) el.scrollIntoView({ block: 'nearest' }); });
    q.addEventListener('input', draw);
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); act = Math.min(vis.length - 1, act + 1); hi(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, act - 1); hi(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); pick(act >= 0 ? act : vis.length === 1 ? 0 : -1); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(); btn.focus(); }
      else if (e.key === 'Tab') closePop();
    });
    list.addEventListener('mousedown', (e) => e.preventDefault());
    list.addEventListener('click', (e) => { const o = e.target.closest('[data-k]'); if (o) pick(+o.dataset.k); });
    draw(); place(btn, pop);
    const s = list.querySelector('.sel'); if (s) s.scrollIntoView({ block: 'center' });
    setTimeout(() => q.focus(), 0);
  }
  function enhance(sel) {
    if (!eligible(sel)) return;
    sel.__ss = true;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fc-ss-btn in' + (sel.classList.contains('sm') ? ' sm' : '');
    btn.innerHTML = '<span></span><i class="fas fa-magnifying-glass"></i>';
    if (sel.style.width) btn.style.width = sel.style.width; if (sel.style.minWidth) btn.style.minWidth = sel.style.minWidth;
    sel.__ssBtn = btn; sel.classList.add('fc-ss-src'); sel.after(btn); sync(sel);
    btn.addEventListener('click', (e) => { e.preventDefault(); if (popFor === sel) closePop(); else openPop(sel); });
    btn.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openPop(sel); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openPop(sel); setTimeout(() => { if (pop) { const q = pop.querySelector('input'); q.value = e.key; q.dispatchEvent(new Event('input')); } }, 5); }
    });
    sel.addEventListener('change', () => sync(sel));
    new MutationObserver(() => { sync(sel); }).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const di = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
    try {
      Object.defineProperty(sel, 'value', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); sync(this); } });
      Object.defineProperty(sel, 'selectedIndex', { configurable: true, get() { return di.get.call(this); }, set(v) { di.set.call(this, v); sync(this); } });
    } catch (e) { /* */ }
  }
  function scan(root) { if (root.tagName === 'SELECT') enhance(root); else if (root.querySelectorAll) root.querySelectorAll('select').forEach(enhance); }
  let qd = false; const pending = new Set();
  new MutationObserver((ls) => {
    ls.forEach((l) => { l.addedNodes.forEach((n) => { if (n.nodeType === 1) pending.add(n); }); if (l.target && l.target.tagName === 'SELECT') pending.add(l.target); });
    if (!qd) { qd = true; requestAnimationFrame(() => { qd = false; if (popFor && !popFor.isConnected) closePop(); pending.forEach((n) => { if (n.isConnected) scan(n); }); pending.clear(); }); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('mousedown', (e) => { if (pop && !e.target.closest('.fc-ss-pop') && !e.target.closest('.fc-ss-btn')) closePop(); });
  addEventListener('resize', closePop); addEventListener('scroll', (e) => { if (pop && !(e.target.closest && e.target.closest('.fc-ss-pop'))) closePop(); }, true);
  window.SPSearchSelect = { enhance, close: closePop };

  // ---------------- 2) الباركود: قارئ + كاميرا ----------------
  // UI.barcodeInput(input, onCode?) : يمنع Enter من إرسال النموذج، ويلتقط إدخال القارئ السريع، ويضيف زر كاميرا
  UI.barcodeInput = (inp, onCode) => {
    if (!inp || inp.__bc) return; inp.__bc = true;
    inp.setAttribute('autocomplete', 'off'); inp.classList.add('ltr');
    let buf = '', last = 0;
    inp.addEventListener('keydown', (e) => {
      const n = Date.now();
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const v = inp.value.trim(); if (v && onCode) onCode(v, inp); inp.dispatchEvent(new Event('change', { bubbles: true })); buf = ''; return; }
      if (e.key.length === 1) { buf = n - last > 60 ? e.key : buf + e.key; last = n; }
    });
    const wrap = document.createElement('div'); wrap.className = 'bc-wrap';
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm bc-cam'; b.title = t('مسح بالكاميرا'); b.innerHTML = '<i class="fas fa-camera"></i>';
    b.onclick = () => UI.scanOnce({ title: t('مسح الباركود'), onCode: (c) => { inp.value = c; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); if (onCode) onCode(c, inp); } });
    wrap.appendChild(b);
  };
  // نافذة مسح لمرة واحدة بالكاميرا (QR + EAN/UPC/Code128...)
  UI.scanOnce = (o) => {
    let h5 = null; let done = false;
    const m = UI.modal({ title: o.title || t('مسح الباركود'), icon: 'barcode', size: 'md', noFocus: true,
      body: `<div id="spOnceCam" class="scan-video" style="min-height:240px"></div><div class="fld mt"><label>${esc(t('أو أدخل الرمز يدوياً / بقارئ الباركود'))}</label><input class="in ltr" id="spOnceIn" autocomplete="off"></div>`,
      buttons: [{ t: 'إغلاق' }], onClose: () => { try { if (h5) h5.stop().catch(() => {}); } catch (e) {} } });
    const fin = (c) => { if (done || !c) return; done = true; UI.beep && UI.beep(true); try { navigator.vibrate && navigator.vibrate(60); } catch (e) {} o.onCode(String(c).trim()); m.close(); };
    const inp = m.el.querySelector('#spOnceIn'); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); fin(inp.value); } });
    setTimeout(() => inp.focus(), 50);
    if (!window.Html5Qrcode) return m;
    try {
      const F = window.Html5QrcodeSupportedFormats; const fm = F ? [F.QR_CODE, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.CODE_93, F.ITF, F.CODABAR, F.DATA_MATRIX].filter((x) => x !== undefined) : undefined;
      const host = m.el.querySelector('#spOnceCam');
      UI.camStart('spOnceCam', (txt) => fin(txt), { formats: fm, box: (w, h) => ({ width: Math.min(w, 360), height: Math.min(h, 220) }) })
        .then((h) => { h5 = h; host.insertAdjacentHTML('afterend', '<div class="cam-tools mt" id="spOnceTools"></div>'); UI.camTools(h, host, 'spOnceTools'); })
        .catch((e) => { host.innerHTML = `<div class="alert warn"><i class="fas fa-video-slash"></i>${esc(t('تعذر تشغيل الكاميرا'))}: ${esc(e && e.message || e)}</div>`; });
    } catch (e) { /* */ }
    return m;
  };
  // تفعيل تلقائي لكل حقل يحمل data-barcode
  new MutationObserver(() => document.querySelectorAll('input[data-barcode]').forEach((i) => UI.barcodeInput(i))).observe(document.documentElement, { childList: true, subtree: true });

  // ---------------- 3) اختيار متعدد ----------------
  // opts: [[value, label, cls, icon]]
  UI.choice = (msg, opts, o = {}) => new Promise((res) => {
    let done = false;
    UI.modal({ title: o.title || t('تأكيد'), icon: o.icon || 'circle-question', size: 'sm', body: `<p>${esc(msg)}</p>`, onClose: () => { if (!done) res(null); },
      buttons: opts.map(([v, l, cls, ic]) => ({ t: l, cls: cls || '', icon: ic, fn: () => { done = true; res(v); } })) });
  });
})();
