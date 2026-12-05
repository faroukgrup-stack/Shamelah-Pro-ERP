/* ============================================================
   الشاملة برو 8.0 — استيراد المنتجات من Excel (قالب جاهز + ملفات البرامج الأخرى)
   - "تحميل قالب Excel": ملف .xlsx بالأعمدة المعتمدة + ورقة تعليمات + قوائم التصنيفات والمستودعات
   - "رفع ملف المنتجات": يقرأ .xlsx أو .csv، ويتعرّف على أسماء الأعمدة بالعربية والإنجليزية والتركية
     وبأسماء الأعمدة الشائعة في برامج المحاسبة ونقاط البيع الأخرى
   - المطابقة بالـ SKU ثم الباركود: الموجود يُحدَّث (الخانات المعبأة فقط)، والجديد يُضاف
   - التصنيفات والعلامات التجارية تُنشأ تلقائياً، والكمية الافتتاحية تُسجَّل كحركة مخزون افتتاحي
   ============================================================ */
(function () {
  'use strict';
  const t = (s) => SPI18n.t(s);
  const U = window.SPUtil, esc = U.esc;

  // [المفتاح, العنوان, مطلوب, النوع, أسماء بديلة]
  const COLS = [
    ['sku', 'رمز الصنف SKU', 1, 'text', ['sku', 'code', 'itemcode', 'productcode', 'item', 'كود', 'الكود', 'رمز', 'رمزالصنف', 'رقمالصنف', 'كودالصنف', 'stokkodu', 'kod', 'urunkodu']],
    ['name', 'اسم الصنف', 1, 'text', ['name', 'productname', 'itemname', 'description1', 'اسم', 'الاسم', 'اسمالصنف', 'اسمالمنتج', 'المنتج', 'الصنف', 'urunadi', 'ad', 'stokadi']],
    ['name_en', 'الاسم بالإنجليزية', 0, 'text', ['nameen', 'englishname', 'الاسمبالإنجليزية', 'الاسمالانجليزي', 'ingilizcead']],
    ['barcode', 'الباركود', 0, 'text', ['barcode', 'ean', 'upc', 'gtin', 'باركود', 'الباركود', 'barkod']],
    ['category', 'التصنيف', 0, 'text', ['category', 'group', 'itemgroup', 'التصنيف', 'الفئة', 'المجموعة', 'القسم', 'kategori', 'grup']],
    ['brand', 'العلامة التجارية', 0, 'text', ['brand', 'manufacturer', 'العلامة', 'العلامةالتجارية', 'الماركة', 'marka']],
    ['unit', 'الوحدة', 0, 'text', ['unit', 'uom', 'الوحدة', 'وحدة', 'birim']],
    ['pack_qty', 'عدد الوحدات في العبوة', 0, 'num', ['packqty', 'pack', 'العبوة', 'عددفيالعبوة', 'koliadedi']],
    ['cost_price', 'سعر التكلفة', 0, 'num', ['cost', 'costprice', 'purchaseprice', 'buyprice', 'التكلفة', 'سعرالتكلفة', 'سعرالشراء', 'maliyet', 'alisfiyati']],
    ['sale_price', 'سعر البيع', 0, 'num', ['price', 'saleprice', 'sellingprice', 'retailprice', 'السعر', 'سعرالبيع', 'سعرالتجزئة', 'satisfiyati', 'fiyat']],
    ['wholesale_price', 'سعر الجملة', 0, 'num', ['wholesale', 'wholesaleprice', 'سعرالجملة', 'الجملة', 'toptanfiyati']],
    ['compare_price', 'السعر قبل الخصم', 0, 'num', ['compareprice', 'oldprice', 'msrp', 'السعرقبلالخصم', 'السعرالقديم']],
    ['vat_rate', 'نسبة الضريبة %', 0, 'num', ['vat', 'vatrate', 'tax', 'taxrate', 'الضريبة', 'نسبةالضريبة', 'kdv']],
    ['min_stock', 'حد إعادة الطلب', 0, 'num', ['minstock', 'reorder', 'reorderlevel', 'حدإعادةالطلب', 'الحدالأدنى', 'minstok']],
    ['max_stock', 'الحد الأعلى للمخزون', 0, 'num', ['maxstock', 'الحدالأعلى', 'maksstok']],
    ['weight', 'الوزن (كغ)', 0, 'num', ['weight', 'الوزن', 'agirlik']],
    ['opening_qty', 'الكمية الافتتاحية', 0, 'num', ['qty', 'quantity', 'stock', 'onhand', 'openingqty', 'الكمية', 'الرصيد', 'المخزون', 'الكميةالافتتاحية', 'miktar', 'stok']],
    ['warehouse', 'المستودع', 0, 'text', ['warehouse', 'store', 'location', 'المستودع', 'المخزن', 'depo']],
    ['description', 'الوصف', 0, 'text', ['description', 'details', 'notes', 'الوصف', 'التفاصيل', 'aciklama']],
    ['is_published', 'منشور في المتجر (نعم/لا)', 0, 'bool', ['published', 'ispublished', 'online', 'منشور', 'نشر', 'yayinda']],
    ['image_url', 'رابط الصورة', 0, 'text', ['image', 'imageurl', 'photo', 'الصورة', 'رابطالصورة', 'resim']]
  ];
  const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/\(.*?\)/g, (m) => m).replace(/[\s_\-.:*/\\]+/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
  const ALIAS = {}; COLS.forEach(([k, lab, , , al]) => { [k, lab, t(lab)].concat(al).forEach((a) => { ALIAS[norm(a)] = k; }); });
  function keyOf(h) {
    const s = String(h == null ? '' : h).trim(); if (!s) return null;
    const m = s.match(/\(([a-z_]+)\)\s*\*?$/i); if (m && COLS.some((c) => c[0] === m[1].toLowerCase())) return m[1].toLowerCase();
    return ALIAS[norm(s.replace(/\*$/, ''))] || ALIAS[norm(s.replace(/\(.*\)/, ''))] || null;
  }
  const cellVal = (v) => { if (v == null) return ''; if (typeof v === 'object') { if (v instanceof Date) return v.toISOString().slice(0, 10); if (v.richText) return v.richText.map((x) => x.text).join(''); if (v.text != null) return v.text; if (v.result != null) return v.result; if (v.hyperlink) return v.hyperlink; } return v; };
  const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(/[^\d.,\-]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : null; };
  const yes = (v) => /^(1|y|yes|true|نعم|ن|evet|e|✓)$/i.test(String(v).trim());

  // ---------------- القالب ----------------
  SP.productTemplate = async () => {
    if (!window.ExcelJS) return UI.toast(t('مكتبة Excel غير محملة'), 'bad');
    const wb = new ExcelJS.Workbook(); wb.creator = 'Shamelah Pro'; wb.created = new Date();
    const rtl = SPI18n.lang === 'ar';
    const ws = wb.addWorksheet(t('المنتجات'), { views: [{ state: 'frozen', ySplit: 1, rightToLeft: rtl }] });
    ws.columns = COLS.map(([k, lab, req]) => ({ header: t(lab) + ' (' + k + ')' + (req ? ' *' : ''), key: k, width: Math.max(14, t(lab).length + k.length + 6) }));
    const hr = ws.getRow(1); hr.height = 30;
    hr.eachCell((c, i) => { const req = COLS[i - 1][2]; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: req ? 'FF8A5A2B' : 'FF1F2937' } }; c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; });
    const cat = (DB.all('product_categories')[0] || {}).name || t('مواد غذائية'); const wh = (L.mainWh && L.mainWh() || {}).name || t('المستودع الرئيسي');
    ws.addRow({ sku: 'SKU-0001', name: t('مثال: صنف تجريبي'), name_en: 'Sample item', barcode: '6281000000001', category: cat, brand: '', unit: t('قطعة'), pack_qty: 1, cost_price: 10, sale_price: 15, wholesale_price: 13, vat_rate: (DB.company && DB.company.vat_rate) || 15, min_stock: 5, opening_qty: 100, warehouse: wh, description: '', is_published: t('نعم') });
    ws.getRow(2).font = { italic: true, color: { argb: 'FF6B7280' } };
    const ins = wb.addWorksheet(t('تعليمات'), { views: [{ rightToLeft: rtl }] }); ins.columns = [{ width: 34 }, { width: 90 }];
    [[t('طريقة الاستخدام'), ''], ['1', t('املأ ورقة المنتجات صفاً لكل صنف، واحذف صف المثال.')], ['2', t('الأعمدة المطلوبة: رمز الصنف SKU واسم الصنف. باقي الأعمدة اختيارية.')],
      ['3', t('إذا وُجد صنف بنفس الـ SKU أو الباركود يُحدَّث، وإلا يُضاف صنف جديد.')], ['4', t('التصنيفات والعلامات التجارية غير الموجودة تُنشأ تلقائياً.')],
      ['5', t('الكمية الافتتاحية تُسجَّل للأصناف الجديدة فقط في المستودع المكتوب أو المستودع الرئيسي.')], ['6', t('يمكن رفع ملفات Excel أو CSV مصدّرة من برامج أخرى؛ يتعرّف النظام على أسماء الأعمدة الشائعة.')]]
      .forEach((r, i) => { const row = ins.addRow(r); if (!i) row.font = { bold: true, size: 13 }; row.alignment = { wrapText: true, vertical: 'top' }; });
    const ls = wb.addWorksheet(t('القوائم'), { views: [{ rightToLeft: rtl }] }); ls.columns = [{ header: t('التصنيفات'), width: 30 }, { header: t('المستودعات'), width: 30 }, { header: t('العلامات التجارية'), width: 30 }];
    const cs = DB.all('product_categories').map((c) => c.name), ws2 = (L.stores ? L.stores() : DB.all('warehouses')).map((w) => w.name), bs = DB.all('brands').map((b) => b.name);
    for (let i = 0; i < Math.max(cs.length, ws2.length, bs.length); i++) ls.addRow([cs[i] || '', ws2[i] || '', bs[i] || '']);
    ls.getRow(1).font = { bold: true };
    const buf = await wb.xlsx.writeBuffer();
    U.download('ShamelahPro-products-template.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  };

  // ---------------- القراءة ----------------
  function parseCsv(txt) {
    const rows = []; let row = [], cur = '', q = false; const sep = (txt.split(/\r?\n/)[0].match(/;/g) || []).length > (txt.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : (/\t/.test(txt.split(/\r?\n/)[0]) ? '\t' : ',');
    for (let i = 0; i < txt.length; i++) { const ch = txt[i];
      if (q) { if (ch === '"' && txt[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; continue; }
      if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch; }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim()));
  }
  async function readFile(f) {
    if (/\.csv$|\.txt$/i.test(f.name) || f.type === 'text/csv') return parseCsv((await f.text()).replace(/^\uFEFF/, ''));
    if (!window.ExcelJS) throw new Error(t('مكتبة Excel غير محملة'));
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
    // ورقة المنتجات = أول ورقة فيها عمود اسم أو SKU
    let best = null;
    wb.eachSheet((ws) => { if (best) return; const rows = []; ws.eachRow({ includeEmpty: false }, (r) => { const a = []; r.eachCell({ includeEmpty: true }, (c, i) => { a[i - 1] = cellVal(c.value); }); rows.push(a); }); if (rows.length && rows.slice(0, 5).some((r) => r.some((h) => ['sku', 'name'].includes(keyOf(h))))) best = rows; });
    if (!best) throw new Error(t('لم يتم العثور على أعمدة المنتجات (رمز الصنف / اسم الصنف) في الملف'));
    return best;
  }
  function mapRows(rows) {
    let hi = rows.findIndex((r) => r.filter((h) => keyOf(h)).length >= 2); if (hi < 0) hi = 0;
    const map = rows[hi].map(keyOf); const out = [];
    rows.slice(hi + 1).forEach((r, i) => { const o = { _row: hi + i + 2 }; map.forEach((k, j) => { if (k) { const v = cellVal(r[j]); o[k] = typeof v === 'string' ? v.trim() : v; } }); if (Object.keys(o).some((k) => k !== '_row' && o[k] !== '' && o[k] != null)) out.push(o); });
    return { cols: map.filter(Boolean), rows: out };
  }
  function plan(rows) {
    const bySku = {}, byBar = {}; DB.all('products').forEach((p) => { if (p.sku) bySku[String(p.sku).toLowerCase()] = p; if (p.barcode) byBar[String(p.barcode)] = p; });
    const seen = new Set(); const res = { add: [], upd: [], err: [] };
    rows.forEach((r) => {
      const sku = String(r.sku == null ? '' : r.sku).trim(), bar = String(r.barcode == null ? '' : r.barcode).trim();
      if (/^sku-0001$/i.test(sku) && /صنف تجريبي|sample/i.test(String(r.name || ''))) return; // صف المثال
      if (!sku && !bar) return res.err.push([r._row, t('رمز الصنف أو الباركود مطلوب')]);
      const k = (sku || bar).toLowerCase(); if (seen.has(k)) return res.err.push([r._row, t('مكرر في الملف') + ': ' + (sku || bar)]); seen.add(k);
      const ex = (sku && bySku[sku.toLowerCase()]) || (bar && byBar[bar]) || null;
      if (!ex && !String(r.name || '').trim()) return res.err.push([r._row, t('اسم الصنف مطلوب للأصناف الجديدة')]);
      (ex ? res.upd : res.add).push(Object.assign({ _ex: ex, _sku: sku || bar }, r));
    });
    return res;
  }
  async function ensure(table, name, extra) {
    const n = String(name || '').trim(); if (!n) return null;
    const f = DB.all(table).find((x) => String(x.name || '').trim().toLowerCase() === n.toLowerCase()); if (f) return f.id;
    const r = await DB.insert(table, Object.assign({ name: n }, extra || {})); return r && r.id;
  }
  function toRow(r) {
    const o = {};
    ['name', 'name_en', 'barcode', 'unit', 'description', 'image_url'].forEach((k) => { if (r[k] != null && String(r[k]).trim() !== '') o[k] = String(r[k]).trim().slice(0, k === 'description' ? 4000 : 300); });
    ['pack_qty', 'cost_price', 'sale_price', 'wholesale_price', 'compare_price', 'vat_rate', 'min_stock', 'max_stock', 'weight'].forEach((k) => { const v = num(r[k]); if (v != null) o[k] = v; });
    if (r.is_published != null && String(r.is_published).trim() !== '') o.is_published = yes(r.is_published);
    return o;
  }
  async function apply(p, onProg) {
    const whs = L.stores ? L.stores() : DB.all('warehouses'); const main = (L.mainWh && L.mainWh()) || whs[0] || {};
    const whOf = (v) => { const s = String(v || '').trim().toLowerCase(); if (!s) return main.id; const w = whs.find((x) => String(x.name || '').toLowerCase() === s || String(x.code || '').toLowerCase() === s); return (w || main).id; };
    let done = 0; const total = p.add.length + p.upd.length; const moves = [];
    const add = [];
    for (const r of p.add) {
      const row = Object.assign({ sku: r._sku, unit: t('قطعة'), is_published: true, vat_rate: (DB.company && DB.company.vat_rate) || 0 }, toRow(r));
      row.category_id = await ensure('product_categories', r.category); row.brand_id = await ensure('brands', r.brand);
      add.push([row, num(r.opening_qty), whOf(r.warehouse)]);
    }
    for (let i = 0; i < add.length; i += 200) {
      const chunk = add.slice(i, i + 200); const ins = await DB.insert('products', chunk.map((x) => x[0]));
      ins.forEach((pr, j) => { const [row, q, wh] = chunk[j]; if (q > 0 && wh) moves.push({ type: 'opening', product_id: pr.id, qty: q, unit_cost: +row.cost_price || 0, to_wh: wh, ref_type: 'opening', ref_no: 'OB-XL', note: t('استيراد Excel') }); });
      done += chunk.length; onProg(done, total);
    }
    for (const r of p.upd) {
      const patch = toRow(r); if (r.sku && String(r.sku).trim() && r._ex.sku !== r.sku) delete patch.sku;
      if (r.category) patch.category_id = await ensure('product_categories', r.category); if (r.brand) patch.brand_id = await ensure('brands', r.brand);
      if (Object.keys(patch).length) await DB.update('products', r._ex.id, patch);
      const q = num(r.opening_qty); if (q > 0 && !DB.all('inventory_movements').some((m) => m.product_id === r._ex.id)) { const wh = whOf(r.warehouse); if (wh) moves.push({ type: 'opening', product_id: r._ex.id, qty: q, unit_cost: +(patch.cost_price != null ? patch.cost_price : r._ex.cost_price) || 0, to_wh: wh, ref_type: 'opening', ref_no: 'OB-XL', note: t('استيراد Excel') }); }
      done++; if (done % 10 === 0) onProg(done, total);
    }
    for (let i = 0; i < moves.length; i += 200) await L.move(moves.slice(i, i + 200));
    L.audit('import', 'products', null, { added: p.add.length, updated: p.upd.length, opening: moves.length });
    return { added: p.add.length, updated: p.upd.length, moves: moves.length };
  }

  // ---------------- الواجهة ----------------
  SP.importProducts = () => {
    let P = null;
    const m = UI.modal({ title: 'رفع ملف المنتجات (Excel / CSV)', icon: 'file-import', size: 'lg', sticky: true,
      body: `<div class="alert info"><i class="fas fa-circle-info"></i><div>${t('حمّل القالب واملأه، أو ارفع ملف Excel/CSV مصدّراً من برنامج آخر. المطابقة تتم برمز الصنف ثم الباركود: الموجود يُحدَّث والجديد يُضاف.')}</div></div>
        <div class="row mt"><button class="btn" type="button" id="xlTpl"><i class="fas fa-file-excel"></i>${t('تحميل قالب Excel')}</button><label class="btn pri"><i class="fas fa-upload"></i>${t('اختيار ملف')}<input type="file" hidden id="xlF" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"></label><span class="faint" id="xlN"></span></div>
        <div id="xlP" class="mt"></div>`,
      buttons: [{ t: 'إلغاء' }, { t: 'استيراد', cls: 'pri', icon: 'check', fn: async (el) => {
        if (!P || !(P.add.length + P.upd.length)) throw new Error(t('اختر ملفاً يحتوي على أصناف صالحة'));
        const pr = el.querySelector('#xlP'); pr.innerHTML = `<div class="bar"><span id="xlBar" style="width:0%"></span></div><div class="faint mt num" id="xlT"></div>`;
        const r = await apply(P, (d, n) => { const b = el.querySelector('#xlBar'); if (b) b.style.width = Math.round((d / Math.max(1, n)) * 100) + '%'; const x = el.querySelector('#xlT'); if (x) x.textContent = d + ' / ' + n; });
        UI.toast(t('تم الاستيراد') + ': ' + r.added + ' ' + t('جديد') + '، ' + r.updated + ' ' + t('محدّث') + (r.moves ? '، ' + r.moves + ' ' + t('رصيد افتتاحي') : ''), 'ok');
      } }] });
    const root = m && m.el ? m.el : document.querySelector('.ov:last-of-type') || document;
    const q = (s) => root.querySelector(s) || document.querySelector(s);
    q('#xlTpl').onclick = () => SP.productTemplate().catch(UI.err);
    q('#xlF').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return; q('#xlN').textContent = f.name; const box = q('#xlP'); box.innerHTML = `<div class="faint"><i class="fas fa-circle-notch fa-spin"></i> ${t('جارٍ قراءة الملف...')}</div>`;
      try {
        const mp = mapRows(await readFile(f)); P = plan(mp.rows);
        const miss = COLS.filter((c) => c[2] && !mp.cols.includes(c[0]) && !(c[0] === 'sku' && mp.cols.includes('barcode')));
        box.innerHTML = UI.kpis([{ t: 'أصناف جديدة', i: 'plus', v: P.add.length }, { t: 'أصناف ستُحدَّث', i: 'pen', v: P.upd.length }, { t: 'صفوف بها أخطاء', i: 'triangle-exclamation', v: P.err.length, tone: P.err.length ? 'bad' : '' }]) +
          `<div class="faint" style="font-size:.8rem">${t('الأعمدة المعروفة')}: ${mp.cols.map((k) => `<span class="badge b-gold">${esc(t((COLS.find((c) => c[0] === k) || [k, k])[1]))}</span>`).join(' ')}</div>` +
          (miss.length ? `<div class="alert warn mt"><i class="fas fa-triangle-exclamation"></i>${t('أعمدة مطلوبة غير موجودة')}: ${miss.map((c) => esc(t(c[1]))).join('، ')}</div>` : '') +
          (P.err.length ? `<div class="mt">${UI.table([{ t: 'الصف', n: 1, f: (x) => x[0] }, { t: 'الملاحظة', f: (x) => esc(x[1]) }], P.err.slice(0, 50), { maxh: 180 })}</div>` : '') +
          (P.add.length + P.upd.length ? `<div class="mt">${UI.table([{ t: 'رمز الصنف SKU', f: (r) => `<span class="mono">${esc(r._sku)}</span>` }, { t: 'اسم الصنف', f: (r) => `<span data-nt>${esc(r.name || (r._ex && r._ex.name) || '')}</span>` }, { t: 'سعر البيع', n: 1, f: (r) => (num(r.sale_price) != null ? U.n(num(r.sale_price)) : '—') }, { t: 'الكمية', n: 1, f: (r) => (num(r.opening_qty) != null ? U.n(num(r.opening_qty)) : '—') }, { t: 'الإجراء', f: (r) => (r._ex ? UI.badge(t('تحديث'), 'info') : UI.badge(t('إضافة'), 'ok')) }], P.add.concat(P.upd).slice(0, 30), { maxh: 260 })}</div>` : '');
      } catch (er) { P = null; box.innerHTML = `<div class="alert bad"><i class="fas fa-bug"></i>${esc(er.message || String(er))}</div>`; }
    };
  };
})();
