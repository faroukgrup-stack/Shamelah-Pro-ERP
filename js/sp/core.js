/* ============================================================
   Shamelah Pro ERP — الأدوات ومكونات الواجهة المشتركة
   SPUtil: تنسيق، تواريخ، ملفات      UI: نوافذ، جداول، نماذج، QR، ماسح، تصدير
   ============================================================ */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const attr = (s) => esc(s).replace(/`/g, '&#96;');
  const LOC = () => (window.SPI18n && SPI18n.lang === 'tr' ? 'tr-TR' : SPI18n && SPI18n.lang === 'en' ? 'en-US' : 'ar-SA-u-nu-latn');
  const pad = (n) => String(n).padStart(2, '0');
  const U = {
    esc, attr,
    cur: () => t((window.DB && DB.company && DB.company.currency) || 'ر.س'),
    n: (v, d = 2) => (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }),
    int: (v) => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }),
    money: (v) => U.n(v) + ' ' + U.cur(),
    pct: (v, d = 1) => (isFinite(v) ? (Number(v) || 0).toFixed(d) : '0') + '%',
    r2: (v) => Math.round((Number(v) || 0) * 100) / 100,
    sum: (arr, f) => arr.reduce((a, x) => a + (Number(typeof f === 'function' ? f(x) : x[f]) || 0), 0),
    group: (arr, f) => arr.reduce((m, x) => { const k = typeof f === 'function' ? f(x) : x[f]; (m[k] = m[k] || []).push(x); return m; }, {}),
    today: () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    month: (d) => { d = d ? new Date(d) : new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); },
    dkey: (d) => { if (!d) return ''; const x = new Date(d); if (isNaN(x)) return String(d).slice(0, 10); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); },
    addDays: (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return U.dkey(d); },
    monthStart: (m) => m + '-01',
    monthEnd: (m) => { const [y, mo] = m.split('-').map(Number); return U.dkey(new Date(y, mo, 0)); },
    prevMonth: (m, k = 1) => { const [y, mo] = m.split('-').map(Number); return U.month(new Date(y, mo - 1 - k, 15)); },
    daysInMonth: (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); },
    inRange: (d, from, to) => { const k = U.dkey(d); return (!from || k >= from) && (!to || k <= to); },
    fdate: (d) => { if (!d) return '—'; const x = new Date(String(d).length <= 10 ? d + 'T12:00:00' : d); return isNaN(x) ? esc(d) : x.toLocaleDateString(LOC(), { year: 'numeric', month: 'short', day: 'numeric' }); },
    fdt: (d) => { if (!d) return '—'; const x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleDateString(LOC(), { month: 'short', day: 'numeric' }) + ' ' + pad(x.getHours()) + ':' + pad(x.getMinutes()); },
    fmonth: (m) => { if (!m) return ''; const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 15).toLocaleDateString(LOC(), { year: 'numeric', month: 'long' }); },
    ago: (d) => { const s = (Date.now() - new Date(d)) / 1000; if (s < 60) return t('الآن'); if (s < 3600) return Math.floor(s / 60) + ' ' + t('د'); if (s < 86400) return Math.floor(s / 3600) + ' ' + t('س'); return U.fdate(d); },
    debounce: (f, ms = 250) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => f(...a), ms); }; },
    logoImg: (url) => url ? `<img src="${String(url).replace(/"/g, '&quot;')}" alt="">` : '<img class="th-l" src="assets/brand/logo-mark-sm.png" alt=""><img class="th-d" src="assets/brand/logo-mark-dark-sm.png" alt="">',
    initials: (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(''),
    download(name, content, mime) {
      const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    compressImage(file, max = 1200, q = 0.82) {
      return new Promise((res) => {
        const img = new Image(); const url = URL.createObjectURL(file);
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => { URL.revokeObjectURL(url); res(b || file); }, 'image/jpeg', q);
        };
        img.onerror = () => res(file); img.src = url;
      });
    },
    async fileToDataUrl(file, max = 640) {
      const b = /^image\//.test(file.type) ? await U.compressImage(file, max, 0.72) : file;
      return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
    },
    geo: () => new Promise((res) => { if (!navigator.geolocation) return res(null); navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 6000, maximumAge: 60000 }); })
  };
  window.SPUtil = U;

  // ============================================================
  //                         UI
  // ============================================================
  const UI = {};
  const STATUS = {
    new: ['جديد', 'info'], confirmed: ['مؤكد', 'info'], picking: ['قيد التجهيز', 'warn'], ready: ['جاهز للتحميل', 'gold'], assigned: ['مخصص لسائق', 'gold'],
    loaded: ['جاهزة — بانتظار استلام السائق', 'gold'], out: ['في الطريق', 'warn'], delivered: ['تم التسليم', 'ok'], partial: ['تسليم جزئي', 'warn'], rejected: ['مرفوض', 'bad'],
    returned: ['مرتجعة للمستودع', 'bad'], cancelled: ['ملغي', 'mute'], completed: ['مكتمل', 'ok'], preparing: ['قيد التحضير', 'info'], closed: ['مغلقة', 'mute'],
    pending: ['بانتظار', 'warn'], draft: ['مسودة', 'mute'], sent: ['مرسل', 'info'], accepted: ['مقبول', 'ok'], expired: ['منتهي', 'mute'], converted: ['محوّل لطلب', 'ok'],
    ordered: ['مطلوب من المورد', 'info'], received: ['مستلم', 'ok'], posted: ['مرحّل', 'ok'], void: ['ملغى', 'mute'], unpaid: ['غير مدفوع', 'bad'], paid: ['مدفوع', 'ok'],
    in_vehicle: ['في السيارة', 'warn'], restocked: ['أعيد للمخزون', 'ok'], damaged: ['تالف', 'bad'], approved: ['معتمد', 'info'], reversed: ['معكوس', 'mute'], disposed: ['مستبعد', 'mute'], hidden: ['مخفي', 'mute'],
    active: ['نشط', 'ok'], inactive: ['غير نشط', 'mute'], available: ['متاح', 'ok'], busy: ['مشغول', 'warn'], off: ['خارج الدوام', 'mute'], present: ['حاضر', 'ok'],
    absent: ['غائب', 'bad'], late: ['متأخر', 'warn'], leave: ['إجازة', 'info'], maintenance: ['صيانة', 'warn'], sale: ['بيع', 'ok'], return: ['مرتجع', 'bad'], on_hold: ['متوقف مؤقتاً', 'warn']
  };
  UI.STATUS = STATUS;
  UI.st = (s) => { const x = STATUS[s] || [s || '—', 'mute']; return `<span class="badge b-${x[1]}">${esc(t(x[0]))}</span>`; };
  UI.stLabel = (s) => t((STATUS[s] || [s])[0]);
  UI.badge = (txt, tone = 'mute') => `<span class="badge b-${tone}">${esc(txt)}</span>`;

  // ---------- إشعارات منبثقة ----------
  UI.toast = (msg, kind = 'ok') => {
    let box = document.querySelector('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div'); el.className = 'toast ' + kind; el.setAttribute('role', 'status');
    el.innerHTML = `<i class="fas ${kind === 'bad' ? 'fa-circle-exclamation' : kind === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-check'}"></i><span>${esc(t(msg))}</span>`;
    box.appendChild(el); setTimeout(() => el.remove(), kind === 'bad' ? 5000 : 3000);
  };
  UI.err = (e) => { console.error(e); UI.toast((e && e.message) || String(e), 'bad'); };

  // ---------- النوافذ ----------
  UI.modal = (o) => {
    const ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = `<div class="modal ${o.size || ''}" role="dialog" aria-modal="true" aria-label="${attr(o.title)}">
      <div class="modal-h"><h3>${o.icon ? `<i class="fas fa-${o.icon}"></i>` : ''}${esc(o.title)}</h3><button class="icon-btn" data-x aria-label="إغلاق"><i class="fas fa-xmark"></i></button></div>
      <div class="modal-b">${o.body || ''}</div>
      ${o.buttons && o.buttons.length ? `<div class="modal-f">${o.buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-b="${i}">${b.icon ? `<i class="fas fa-${b.icon}"></i>` : ''}${esc(b.t)}</button>`).join('')}</div>` : ''}
    </div>`;
    const prev = document.activeElement;
    const close = () => { ov.remove(); document.removeEventListener('keydown', key); if (o.onClose) o.onClose(); if (prev && prev.focus) prev.focus(); };
    const key = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { const f = ov.querySelectorAll('button,input,select,textarea,a[href],[tabindex]'); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener('keydown', key);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov && !o.sticky) close(); });
    ov.querySelector('[data-x]').onclick = close;
    (o.buttons || []).forEach((b, i) => {
      ov.querySelector(`[data-b="${i}"]`).onclick = async (ev) => {
        if (!b.fn) return close(); const btn = ev.currentTarget; btn.disabled = true;
        try { const r = await b.fn(ov, close); if (r !== false) close(); } catch (e) { UI.err(e); } finally { btn.disabled = false; }
      };
    });
    document.body.appendChild(ov);
    setTimeout(() => { const f = ov.querySelector('.modal-b input:not([type=hidden]):not([readonly]),.modal-b select,.modal-b textarea'); if (f && !o.noFocus) f.focus(); }, 30);
    if (o.onOpen) o.onOpen(ov, close);
    return { el: ov, close };
  };
  UI.confirm = (msg, o = {}) => new Promise((res) => {
    let done = false;
    UI.modal({ title: o.title || 'تأكيد', icon: o.danger ? 'triangle-exclamation' : 'circle-question', size: 'sm', body: `<p>${esc(msg)}</p>`,
      onClose: () => { if (!done) res(false); },
      buttons: [{ t: 'إلغاء', fn: () => { done = true; res(false); } }, { t: o.ok || 'تأكيد', cls: o.danger ? 'bad' : 'pri', fn: () => { done = true; res(true); } }] });
  });

  // ---------- النماذج ----------
  // f: {k, t, type, opts, ref, req, full, hint, ph, min, step, ro, def}
  UI.opts = (f) => {
    if (f.ref) {
      let rows = DB.all(f.ref); if (f.filter) rows = rows.filter(f.filter);
      const lab = f.label || ((r) => r.name || r.full_name || r.plate || r.code || r.no);
      return [['', f.none || '—']].concat(rows.map((r) => [r.id, lab(r)]));
    }
    return typeof f.opts === 'function' ? f.opts() : f.opts || [];
  };
  UI.field = (f, v) => {
    const id = 'f_' + f.k; const val = v == null ? (f.def != null ? f.def : '') : v;
    const req = f.req ? ' required' : ''; const ro = f.ro ? ' readonly' : '';
    let inp;
    switch (f.type) {
      case 'textarea': inp = `<textarea class="in" id="${id}" name="${f.k}" placeholder="${attr(f.ph || '')}"${req}${ro}>${esc(val)}</textarea>`; break;
      case 'select': case 'ref': inp = `<select class="in" id="${id}" name="${f.k}"${req}${f.ro ? ' disabled' : ''}>${UI.opts(f).map(([k, l]) => `<option value="${attr(k)}"${String(k) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`; break;
      case 'switch': return `<div class="fld ${f.full ? 'full' : ''}"><label>&nbsp;</label><label class="sw"><input type="checkbox" id="${id}" name="${f.k}"${val ? ' checked' : ''}><span class="t"></span><span>${esc(f.t)}</span></label>${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
      case 'image': inp = `<div class="row"><input type="hidden" id="${id}" name="${f.k}" value="${attr(val)}"><img id="${id}_p" src="${attr(val)}" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover;border:1px solid var(--line);${val ? '' : 'display:none'}"><label class="btn sm"><i class="fas fa-image"></i>${esc(t('اختيار صورة'))}<input type="file" accept="image/*" hidden onchange="UI._img(this,'${id}')"></label><input class="in sm" style="flex:1" placeholder="${attr(t('أو رابط الصورة'))}" value="${attr(/^data:/.test(val) ? '' : val)}" oninput="document.getElementById('${id}').value=this.value;const p=document.getElementById('${id}_p');p.src=this.value;p.style.display=this.value?'':'none'"></div>`; break;
      case 'info': inp = `<div class="in" style="height:auto;min-height:36px;opacity:.85">${val}</div>`; break;
      default: {
        const ty = { money: 'number', number: 'number', int: 'number', email: 'email', tel: 'tel', date: 'date', month: 'month', password: 'password', color: 'color', time: 'time', datetime: 'datetime-local' }[f.type] || 'text';
        const step = f.step || (f.type === 'money' || f.type === 'number' ? 'any' : f.type === 'int' ? '1' : '');
        const ltr = ['email', 'tel', 'money', 'number', 'int'].includes(f.type) || f.ltr ? ' ltr' : '';
        inp = `<input class="in${ltr}" type="${ty}" id="${id}" name="${f.k}" value="${attr(val)}" placeholder="${attr(f.ph || '')}"${step ? ` step="${step}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}${f.list ? ` list="${f.list}"` : ''}${f.barcode ? ' data-barcode' : ''}${req}${ro}>`;
      }
    }
    return `<div class="fld ${f.full ? 'full' : ''}"><label for="${id}">${esc(f.t)}${f.req ? ' *' : ''}</label>${inp}${f.hint ? `<span class="hint">${esc(f.hint)}</span>` : ''}</div>`;
  };
  UI._img = async (inp, id) => {
    const f = inp.files[0]; if (!f) return;
    try { UI.toast('جاري رفع الصورة', 'ok'); const url = await DB.upload(f, 'images'); document.getElementById(id).value = url; const p = document.getElementById(id + '_p'); p.src = url; p.style.display = ''; } catch (e) { UI.err(e); }
  };
  UI.form = (fields, v = {}, cls = '') => `<div class="form ${cls}">${fields.map((f) => (f.html ? `<div class="${f.full ? 'full' : ''}">${f.html}</div>` : UI.field(f, v[f.k]))).join('')}</div>`;
  UI.read = (root, fields) => {
    const o = {};
    for (const f of fields) {
      if (f.html || f.type === 'info') continue;
      const el = root.querySelector('#f_' + f.k); if (!el) continue;
      let v = f.type === 'switch' ? el.checked : el.value;
      if (['money', 'number', 'int'].includes(f.type)) v = v === '' ? (f.nullable ? null : 0) : Number(v);
      if (f.req && (v === '' || v == null)) { el.focus(); throw new Error(t('الحقل مطلوب') + ': ' + t(f.t)); }
      o[f.k] = v;
    }
    return o;
  };
  // نافذة نموذج سريعة
  UI.formModal = (o) => new Promise((res) => {
    let done = false;
    UI.modal({ title: o.title, icon: o.icon || 'pen', size: o.size, body: (o.top || '') + UI.form(o.fields, o.values || {}, o.cls) + (o.bottom || ''),
      onOpen: o.onOpen, onClose: () => { if (!done) res(null); },
      buttons: [{ t: 'إلغاء' }].concat(o.extra || []).concat([{ t: o.ok || 'حفظ', cls: 'pri', icon: 'check', fn: async (el) => { const v = UI.read(el, o.fields); if (o.save) { const r = await o.save(v, el); if (r === false) return false; } done = true; res(v); } }]) });
  });

  // ---------- الجداول ----------
  // cols: [{k,t,f:(row)=>html, n:true(رقمي), sum:true, cls}]
  UI.table = (cols, rows, o = {}) => {
    if (!rows.length) return UI.empty(o.empty || 'لا توجد بيانات بعد', o.mascot);
    const lim = o.limit || 500; const shown = rows.slice(0, lim);
    const head = cols.map((c) => `<th class="${c.n ? 'n' : ''}">${esc(t(c.t))}</th>`).join('') + (o.actions ? '<th class="act no-print"></th>' : '');
    const body = shown.map((r) => `<tr${o.click ? ` class="click" onclick="${o.click(r)}"` : ''}>` + cols.map((c, ci) => `<td data-label="${attr(t(c.t))}" class="${c.n ? 'n' : ''} ${ci === 0 ? 'm-title' : ''} ${c.cls || ''}">${c.f ? c.f(r) : esc(r[c.k] == null ? '' : r[c.k])}</td>`).join('') + (o.actions ? `<td class="act no-print m-actions" data-label="" onclick="event.stopPropagation()">${o.actions(r)}</td>` : '') + '</tr>').join('');
    const hasSum = cols.some((c) => c.sum);
    const foot = hasSum ? '<tfoot><tr>' + cols.map((c, i) => `<td class="${c.n ? 'n' : ''}">${c.sum ? (c.sumF ? c.sumF(U.sum(rows, c.sv || c.k)) : U.n(U.sum(rows, c.sv || c.k))) : i === 0 ? esc(t('الإجمالي')) : ''}</td>`).join('') + (o.actions ? '<td></td>' : '') + '</tr></tfoot>' : '';
    return `<div class="tbl-wrap" style="${o.maxh ? 'max-height:' + o.maxh + 'px' : ''}"><table class="tbl" data-title="${attr(o.title || '')}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table></div>` +
      (rows.length > lim ? `<div class="faint mt" style="font-size:.8rem">${esc(t('يعرض'))} ${lim} / ${rows.length}</div>` : '');
  };
  UI.empty = (msg, mascot) => `<div class="empty">${mascot !== false ? `<img src="assets/mascot/${mascot || 'mascot-thinking'}-sm.webp" alt="">` : ''}<div>${esc(t(msg))}</div></div>`;
  UI.kpis = (arr) => `<div class="kpis">${arr.map((k) => `<div class="kpi ${k.tone || ''}"${k.go ? ` style="cursor:pointer" onclick="${k.go}"` : ''}><div class="k-t">${k.i ? `<i class="fas fa-${k.i}"></i>` : ''}${esc(t(k.t))}</div><div class="k-v">${k.v}</div>${k.s ? `<div class="k-s">${k.s}</div>` : ''}</div>`).join('')}</div>`;
  UI.seg = (opts, cur, onclick) => `<div class="seg no-print">${opts.map(([k, l]) => `<button type="button" class="${k === cur ? 'on' : ''}" onclick="${onclick.replace('$', k)}">${esc(t(l))}</button>`).join('')}</div>`;
  UI.bar = (pct, tone) => `<div class="bar ${tone || (pct >= 100 ? 'ok' : pct >= 70 ? '' : pct >= 40 ? 'warn' : 'bad')}"><span style="width:${Math.max(0, Math.min(100, pct || 0))}%"></span></div>`;
  UI.sw = (id, on, label, onchange) => `<label class="sw"><input type="checkbox" id="${id}"${on ? ' checked' : ''}${onchange ? ` onchange="${onchange}"` : ''}><span class="t"></span><span>${esc(t(label))}</span></label>`;
  UI.search = (id, ph, oninput, val) => `<div class="search no-print"><i class="fas fa-magnifying-glass"></i><input class="in" id="${id}" placeholder="${attr(t(ph || 'بحث'))}" value="${attr(val || '')}" oninput="${oninput}"></div>`;
  UI.stars = (n) => `<span class="stars" aria-label="${n}/5">${'★'.repeat(Math.round(n || 0))}${'☆'.repeat(5 - Math.round(n || 0))}</span>`;

  // ---------- QR ----------
  UI.qrSvg = (text, size = 140) => {
    if (!window.qrcode) return `<div class="mono">${esc(text)}</div>`;
    const q = qrcode(0, 'M'); q.addData(String(text)); q.make();
    const n = q.getModuleCount(); const cell = Math.max(1, Math.floor(size / (n + 4)));
    return q.createSvgTag({ cellSize: cell, margin: cell * 2, scalable: false }).replace('<svg ', `<svg role="img" aria-label="QR ${attr(text)}" `);
  };
  UI.qrDataUrl = (text, size = 280) => { const q = qrcode(0, 'M'); q.addData(String(text)); q.make(); const n = q.getModuleCount(); return q.createDataURL(Math.max(2, Math.floor(size / (n + 4))), 8); };
  UI.qrModal = (code, title, sub) => UI.modal({ title: title || 'رمز QR', icon: 'qrcode', size: 'sm', body: `<div style="text-align:center"><div class="qrbox">${UI.qrSvg(code, 240)}<b class="mono" style="font-size:.9rem">${esc(code)}</b>${sub ? `<span style="font-size:.8rem">${esc(sub)}</span>` : ''}</div></div>`,
    buttons: [{ t: 'إغلاق' }, { t: 'طباعة', icon: 'print', cls: 'pri', fn: () => UI.printHtml(title || 'QR', `<div style="text-align:center;padding:30px">${UI.qrSvg(code, 320)}<h2 style="font-family:monospace">${esc(code)}</h2><p>${esc(sub || '')}</p></div>`) }] });

  // ---------- الماسح الضوئي (كاميرا + قارئ باركود + إدخال يدوي) ----------
  // o: {title, hint, onCode:async(code)=>({ok,msg}), continuous, footer}
  // ---------- كاميرا مسح محسّنة للجوال: تركيز مستمر + دقة عالية + تكبير وفلاش ----------
  UI.camStart = async (elId, onCode, o = {}) => {
    const H5 = window.Html5Qrcode; if (!H5) throw new Error(t('مكتبة الكاميرا غير متاحة'));
    const h5 = new H5(elId, o.formats ? { formatsToSupport: o.formats, verbose: false } : undefined);
    const box = o.box || ((w, h) => { const s = Math.floor(Math.min(w, h) * 0.78); return { width: s, height: s }; });
    // مهم: html5-qrcode يقبل كائن كاميرا بمفتاح واحد فقط (facingMode أو deviceId).
    // أي مفتاح إضافي (width/height/advanced) يرمي: cameraIdOrConfig should have exactly 1 key.
    const cam = { facingMode: 'environment' };
    await h5.start(cam, {
      fps: 12, qrbox: box, aspectRatio: o.aspect || 1.777, disableFlip: false,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true }
    }, onCode, o.onErr || (() => {}));
    // بعد بدء البث: تركيز مستمر ودقة أعلى عبر قيود الفيديو (تُتجاهل بهدوء إن لم يدعمها الجهاز)
    const tune = async () => {
      try { await h5.applyVideoConstraints({ facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}
      try { await h5.applyVideoConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}
    };
    await tune(); setTimeout(tune, 1500);
    return h5;
  };
  UI.camTools = (h5, host, barId) => {
    if (!h5 || !host) return;
    let caps = {}; try { caps = h5.getRunningTrackCapabilities() || {}; } catch (e) {}
    const z = caps.zoom && typeof caps.zoom === 'object' ? caps.zoom : null;
    const hasTorch = !!caps.torch;
    if (!z && !hasTorch) return;
    const bar = barId ? document.getElementById(barId) : host;
    if (!bar) return;
    bar.innerHTML = `${z ? `<button class="btn sm" data-z="-"><i class="fas fa-minus"></i></button><span class="cam-z">${esc(t('تكبير'))}</span><button class="btn sm" data-z="+"><i class="fas fa-plus"></i></button>` : ''}${hasTorch ? `<button class="btn sm" data-torch="1"><i class="fas fa-bolt"></i>${esc(t('فلاش'))}</button>` : ''}`;
    const zmin = z ? (z.min || 1) : 1, zmax = z ? (z.max || 4) : 1;
    let val = Math.round((z && z.min) || 1);
    bar.querySelectorAll('[data-z]').forEach((b) => { b.onclick = async () => {
      const step = Math.max(1, Math.round((zmax - zmin) / 6));
      val = b.dataset.z === '+' ? Math.min(zmax, val + step) : Math.max(zmin, val - step);
      try { await h5.applyVideoConstraints({ advanced: [{ zoom: val }] }); } catch (e) {}
    }; });
    const tb = bar.querySelector('[data-torch]'); let on = false;
    if (tb) tb.onclick = async () => { on = !on; try { await h5.applyVideoConstraints({ advanced: [{ torch: on }] }); tb.classList.toggle('on', on); } catch (e) { on = false; } };
  };
  UI.scanner = (o) => {
    let h5 = null; let last = ''; let lastAt = 0; let busy = false;
    const m = UI.modal({ title: o.title || 'مسح QR', icon: 'qrcode', size: 'lg', noFocus: true, sticky: true,
      body: `<div class="g g2"><div><div id="spScanCam" class="scan-video"></div><div class="row mt"><button class="btn sm pri" id="spCamBtn"><i class="fas fa-camera"></i>${esc(t('تشغيل الكاميرا'))}</button><span class="faint" style="font-size:.78rem">${esc(t('قارئ الباركود اليدوي يعمل أيضاً'))}</span></div><div class="cam-tools mt" id="spCamTools"></div></div>
        <div><div class="fld"><label>${esc(t('إدخال الرمز يدوياً أو بقارئ الباركود'))}</label><div class="row"><input class="in ltr" id="spScanIn" autocomplete="off" placeholder="P:SKU / SH-… / SO-…" style="flex:1"><button class="btn pri" id="spScanGo"><i class="fas fa-check"></i>${esc(t('تأكيد'))}</button></div></div>
        ${o.hint ? `<div class="alert info mt" style="font-size:.82rem"><i class="fas fa-circle-info"></i>${esc(t(o.hint))}</div>` : ''}
        <div class="mt" id="spScanExtra">${o.extra || ''}</div>
        <h4 class="mt" style="font-size:.85rem">${esc(t('سجل المسح'))}</h4><div class="scan-log card" id="spScanLog" style="padding:4px"></div></div></div>`,
      buttons: o.buttons || [{ t: 'إغلاق' }], onClose: () => { try { if (h5) h5.stop().catch(() => {}); } catch (e) {} if (o.onClose) o.onClose(); } });
    const inp = m.el.querySelector('#spScanIn'); const log = m.el.querySelector('#spScanLog');
    const handle = async (code) => {
      code = String(code || '').trim(); if (!code || busy) return;
      if (code === last && Date.now() - lastAt < 1800) return; last = code; lastAt = Date.now(); busy = true;
      try {
        const r = (await o.onCode(code, m)) || { ok: true };
        log.insertAdjacentHTML('afterbegin', `<div class="${r.ok ? 'ok' : 'bad'}"><i class="fas fa-${r.ok ? 'check' : 'xmark'}"></i> <span class="mono">${esc(code)}</span> — ${esc(t(r.msg || (r.ok ? 'تم' : 'غير مطابق')))}</div>`);
        try { navigator.vibrate && navigator.vibrate(r.ok ? 60 : [60, 60, 60]); } catch (e) {}
        UI.beep(r.ok);
        if (r.close) { m.close(); return; }
      } catch (e) { log.insertAdjacentHTML('afterbegin', `<div class="bad">${esc(e.message)}</div>`); }
      busy = false; inp.value = ''; inp.focus();
    };
    m.el.querySelector('#spScanGo').onclick = () => handle(inp.value);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); handle(inp.value); } });
    setTimeout(() => inp.focus(), 50);
    const startCam = async () => {
      if (!window.Html5Qrcode) return UI.toast('مكتبة الكاميرا غير متاحة', 'bad');
      try {
        h5 = await UI.camStart('spScanCam', (txt) => handle(txt), {});
        m.el.querySelector('#spCamBtn').style.display = 'none';
        UI.camTools(h5, m.el.querySelector('#spCamCam') || m.el.querySelector('#spScanCam'), 'spCamTools');
      } catch (e) { UI.toast(t('تعذر تشغيل الكاميرا') + ': ' + (e.message || e), 'bad'); }
    };
    m.el.querySelector('#spCamBtn').onclick = startCam;
    if (o.autoCam) startCam();
    m.handle = handle; m.log = log;
    return m;
  };
  let actx = null;
  UI.beep = (ok) => { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(); const g = actx.createGain(); o.frequency.value = ok ? 880 : 220; g.gain.value = 0.06; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + (ok ? 0.09 : 0.25)); } catch (e) {} };

  // ---------- توقيع ----------
  UI.sigPad = (canvas) => {
    const ctx = canvas.getContext('2d'); const r = canvas.getBoundingClientRect(); canvas.width = r.width * 2; canvas.height = r.height * 2; ctx.scale(2, 2);
    ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = '#111'; let draw = false; let dirty = false;
    const pos = (e) => { const b = canvas.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return [p.clientX - b.left, p.clientY - b.top]; };
    const down = (e) => { draw = true; dirty = true; const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); e.preventDefault(); };
    const move = (e) => { if (!draw) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); e.preventDefault(); };
    const up = () => (draw = false);
    canvas.addEventListener('mousedown', down); canvas.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    canvas.addEventListener('touchstart', down, { passive: false }); canvas.addEventListener('touchmove', move, { passive: false }); canvas.addEventListener('touchend', up);
    return { clear: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false; }, data: () => (dirty ? canvas.toDataURL('image/png') : '') };
  };

  // ---------- التصدير (طباعة / Word / Excel) من أيقونات أعلى الصفحة ----------
  // كل المخرجات تمر عبر محرك التقارير: رأس صفحة بشعار الشركة وبياناتها + تذييل
  const docShell = (title, html, o = {}) => SPReport.docHtml(Object.assign({ title, bodyHtml: html, signature: false }, o));
  UI.docShell = docShell;
  UI.printHtml = (title, html, o = {}) => SPReport.print(Object.assign({ title, bodyHtml: html, signature: false }, o));
  UI.exportWord = (title, html, o = {}) => SPReport.word(Object.assign({ title, bodyHtml: html, signature: false }, o));
  UI.exportExcel = (title, root) => { const o = SPReport.fromDom(typeof root === 'string' ? new DOMParser().parseFromString(root, 'text/html').body : root, title); o.cover = true; return SPReport.excel(o); };
  UI.exportsBar = (title) => `<div class="exports no-print"><button class="icon-btn" title="${attr(t('طباعة'))}" onclick="UI.exportCurrent('print','${attr(title)}')"><i class="fas fa-print"></i></button><button class="icon-btn" title="Word" onclick="UI.exportCurrent('word','${attr(title)}')"><i class="fas fa-file-word"></i></button><button class="icon-btn" title="Excel" onclick="UI.exportCurrent('excel','${attr(title)}')"><i class="fas fa-file-excel"></i></button></div>`;
  UI.exportCurrent = (kind, title) => SPReport.exportPage(kind, title);

  // ---------- الرسوم البيانية ----------
  UI.charts = {};
  UI.chart = (id, cfg) => {
    if (!window.Chart) return; const el = document.getElementById(id); if (!el) return;
    if (UI.charts[id]) UI.charts[id].destroy();
    const light = document.documentElement.getAttribute('data-theme') === 'light';
    Chart.defaults.color = light ? '#57534e' : '#a3b0c9'; Chart.defaults.borderColor = light ? '#e3dbcf' : 'rgba(255,255,255,.06)';
    Chart.defaults.font.family = '"IBM Plex Sans Arabic", Jost, sans-serif';
    UI.charts[id] = new Chart(el, Object.assign({ options: {} }, cfg, { options: Object.assign({ responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 12 } } } }, cfg.options || {}) }));
  };
  UI.palette = ['#cfa776', '#60a5fa', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#f87171', '#2dd4bf', '#94a3b8', '#b48554'];

  window.UI = UI;
})();
