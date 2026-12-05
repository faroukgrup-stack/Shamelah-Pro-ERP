/* ============================================================
   Shamelah Pro ERP — محرك التقارير الاحترافية
   غلاف + رأس صفحة بشعار الشركة + جداول منسقة + رسوم بيانية + تذييل وتوقيعات
   المخرجات: طباعة A4 / Word / Excel (ExcelJS) — لأي صفحة وللتقرير الشامل
   ============================================================ */
(function () {
  const U = SPUtil; const h = U.esc;
  const GOLD = '#b48554';
  const INNER = 'table{border-collapse:collapse;width:100%;margin:6px 0 12px}th,td{border:1px solid #d9d2c6;padding:5px 7px;text-align:start;vertical-align:top}th{background:#f3ece1}tfoot td{font-weight:700;background:#faf6ef}.n{text-align:end;white-space:nowrap}' +
    '.kpis{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}.kpi{border:1px solid #e8dccb;background:#fdfaf5;border-radius:8px;padding:8px 12px;min-width:130px}.kpi .k-t{font-size:10.5px;color:#7a6a55}.kpi .k-v{font-size:14px;font-weight:700;color:#1f2937}.kpi .k-s{font-size:9.5px;color:#888}.doc-paper h2{color:#8a6430}.bar{display:none}.empty img{display:none}' +
    '.dhead{display:table;width:100%;border-bottom:2px solid #b48554;padding-bottom:6px;margin-bottom:10px}.dhead>div{display:table-cell;vertical-align:middle;border:0}.dhead .l{text-align:left;color:#666;font-size:10px;line-height:1.5}[dir=ltr] .dhead .l{text-align:right}.dhead img{max-height:46px;max-width:120px;vertical-align:middle;margin-inline-end:10px}.dhead b{font-size:15px;color:#1f2937}.dhead .m{color:#666;font-size:10px}' +
    'h1.dt{font-size:19px;color:#b48554;margin:6px 0 2px}.dsub{color:#666;font-size:11px;margin-bottom:10px}' +
    'h2.st{font-size:14px;color:#8a6430;border-inline-start:4px solid #b48554;padding:4px 10px;margin:18px 0 8px;page-break-after:avoid;background:#fbf6ef}h3{font-size:12.5px;color:#374151;margin:10px 0 6px}' +
    'table.kp{width:100%;border-collapse:separate;border-spacing:6px;margin:2px 0 8px}table.kp td{border:1px solid #e8dccb;background:#fdfaf5;padding:8px 6px;text-align:center;width:25%;vertical-align:middle}' +
    'table.kp .v{font-size:14.5px;font-weight:bold;color:#1f2937;display:block}table.kp .k{font-size:10px;color:#7a6a55;display:block}table.kp .s{font-size:9.5px;color:#888;display:block}' +
    'table.t{width:100%;border-collapse:collapse;margin:4px 0 12px;font-size:10.5px}table.t th{background:#b48554;color:#fff;padding:6px 5px;font-weight:bold;text-align:start;border:1px solid #a87a4a}' +
    'table.t td{padding:5px;border:1px solid #e5e7eb;text-align:start;vertical-align:top;color:#1f2937}table.t tr:nth-child(even) td{background:#faf7f2}table.t .n{text-align:end;white-space:nowrap}' +
    'table.t tfoot td{font-weight:bold;background:#f3eadc;border-top:2px solid #b48554}table.t tr{page-break-inside:avoid}table.t thead{display:table-header-group}' +
    '.chart{text-align:center;margin:8px 0 12px;page-break-inside:avoid}.chart img{max-width:100%;max-height:88mm;border:1px solid #eee}' +
    '.note{color:#666;font-size:10.5px;margin:2px 0 8px}.pb{page-break-before:always}.badge{display:inline-block;padding:1px 7px;border:1px solid #d6c3a5;border-radius:8px;font-size:9.5px;color:#5b4a33}' +
    '.dfoot{margin-top:18px;border-top:1px solid #ddd;padding-top:6px;color:#999;font-size:9.5px;text-align:center}.sign{width:100%;margin-top:34px;border-collapse:collapse}.sign td{text-align:center;color:#555;padding-top:26px;border:0;border-top:1px dotted #aaa;background:none;width:33%}' +
    '.muted,.faint{color:#666}.empty{color:#888;text-align:center;padding:10px}.no-print,.act,button,.seg,.search,.exports,.fc-ss,input,select{display:none!important}';
  const CSS = '@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:"IBM Plex Sans Arabic",Tahoma,"Segoe UI",Arial,sans-serif;color:#1f2937;margin:0;font-size:11.5px;line-height:1.55;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.cover{page-break-after:always;text-align:center;padding:24mm 12mm 0;min-height:262mm;border:1.5px solid #b48554;position:relative;background:#fffdf9}' +
    '.cover .logo img{max-height:96px;max-width:230px}.cover .rname{font-size:25px;font-weight:bold;color:#1f2937;margin:16px 0 4px}.cover .rsub{color:#777;font-size:12.5px}' +
    '.cover .bar{width:70mm;height:3px;background:#b48554;margin:16px auto}.cover .title{font-size:30px;font-weight:bold;color:#b48554;margin:30mm 0 8px}.cover .csub{font-size:14px;color:#555}' +
    '.cover table.meta{margin:24mm auto 0;border-collapse:collapse;font-size:12.5px;min-width:120mm}.cover table.meta td{padding:7px 14px;border:0;border-bottom:1px solid #eadfce;background:none;text-align:start}.cover table.meta td:first-child{color:#8a6430;font-weight:bold;width:40%}' +
    '.cover .brand{position:absolute;bottom:10mm;left:0;right:0;font-size:10px;color:#999}' + INNER;

  const dir = () => document.documentElement.dir || 'rtl';
  const lang = () => (window.SPI18n && SPI18n.lang) || 'ar';
  const LOC = () => (lang() === 'tr' ? 'tr-TR' : lang() === 'en' ? 'en-US' : 'ar-SA-u-nu-latn');
  const now = () => new Date().toLocaleString(LOC(), { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const brand = () => {
    const c = (window.DB && DB.company) || {};
    return { name: c.name || 'Shamelah Pro ERP', logo: c.logo_url || '', taxNo: c.tax_no || '', cr: c.cr_no || '', phone: c.phone || '', address: [c.address, c.city, c.country].filter(Boolean).join('، '), email: c.email || '' };
  };
  const actor = () => { const p = (window.DB && DB.profile) || {}; return p.full_name || p.username || p.email || ''; };
  const plain = (v) => { const d = document.createElement('div'); d.innerHTML = String(v == null ? '' : v); return d.textContent.replace(/\s+/g, ' ').trim(); };
  const nf = (v, d) => (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

  // ---------- عناصر HTML ----------
  function kpis(list) {
    if (!list || !list.length) return '';
    let out = '<table class="kp"><tbody>';
    for (let i = 0; i < list.length; i += 4) {
      const row = list.slice(i, i + 4);
      out += '<tr>' + row.map((k) => `<td><span class="k">${h(k[0])}</span><span class="v">${k[1] == null ? '' : k[1]}</span>${k[2] ? `<span class="s">${k[2]}</span>` : ''}</td>`).join('') + (row.length < 4 && list.length > 4 ? '<td style="border:none;background:none"></td>'.repeat(4 - row.length) : '') + '</tr>';
    }
    return out + '</tbody></table>';
  }
  function fmt(tb, i, v) {
    if (v === null || v === undefined || v === '') return '';
    if ((tb.money || []).includes(i)) return h(U.money(v));
    if ((tb.pct || []).includes(i)) return nf(v, 1) + '%';
    if ((tb.qty || []).includes(i) || typeof v === 'number') return nf(v, +v % 1 ? 2 : 0);
    return tb.html ? String(v) : h(v);
  }
  const isN = (tb, i) => (tb.money || []).concat(tb.qty || [], tb.pct || [], tb.num || []).includes(i);
  function foot(tb) {
    if (tb.foot === 'sum') return tb.headers.map((x, i) => (i === 0 ? t('الإجمالي') : (tb.money || []).includes(i) || (tb.qty || []).includes(i) ? U.r2(tb.rows.reduce((s, r) => s + (parseFloat(r[i]) || 0), 0)) : ''));
    return tb.foot || null;
  }
  function table(tb) {
    if (!tb || !tb.rows || !tb.rows.length) return `<p class="note">${h((tb && tb.empty) || t('لا توجد بيانات'))}</p>`;
    const f = foot(tb);
    return '<table class="t"><thead><tr>' + tb.headers.map((x, i) => `<th${isN(tb, i) ? ' class="n"' : ''}>${h(x)}</th>`).join('') + '</tr></thead><tbody>' +
      tb.rows.map((r) => '<tr>' + r.map((v, i) => `<td${isN(tb, i) ? ' class="n"' : ''}>${fmt(tb, i, v)}</td>`).join('') + '</tr>').join('') + '</tbody>' +
      (f ? '<tfoot><tr>' + f.map((v, i) => `<td${isN(tb, i) ? ' class="n"' : ''}>${i === 0 ? h(v) : fmt(tb, i, v)}</td>`).join('') + '</tr></tfoot>' : '') + '</table>';
  }
  function section(s) {
    return (s.pb ? '<div class="pb"></div>' : '') + (s.title ? `<h2 class="st">${h(s.title)}</h2>` : '') + (s.intro ? `<p class="note">${h(s.intro)}</p>` : '') +
      kpis(s.kpis) + (s.chart ? `<div class="chart"><img src="${s.chart}"></div>` : '') + (s.table ? table(s.table) : '') + (s.html || '');
  }
  function cover(o, b) {
    const meta = [[t('المنشأة'), h(b.name)]].concat(o.period ? [[t('الفترة'), h(o.period)]] : [], [[t('تاريخ الإصدار'), h(now())]], actor() ? [[t('أعدّه'), h(actor())]] : [], b.taxNo ? [[t('الرقم الضريبي'), h(b.taxNo)]] : [], b.cr ? [[t('السجل التجاري'), h(b.cr)]] : []);
    return `<div class="cover">${b.logo ? `<div class="logo"><img src="${h(b.logo)}"></div>` : ''}<div class="rname">${h(b.name)}</div>${b.address || b.phone ? `<div class="rsub">${h([b.address, b.phone, b.email].filter(Boolean).join(' · '))}</div>` : ''}
      <div class="title">${h(o.title)}</div>${o.subtitle ? `<div class="csub">${h(o.subtitle)}</div>` : ''}<div class="bar"></div>
      <table class="meta">${meta.map((m) => `<tr><td>${m[0]}</td><td>${m[1]}</td></tr>`).join('')}</table>
      <div class="brand">${t('تقرير صادر من منصة')} Shamelah Pro ERP | ${t('الشاملة برو')} · ${h(b.name)}</div></div>`;
  }
  function head(b) {
    const ids = [b.taxNo ? t('الرقم الضريبي') + ': ' + b.taxNo : '', b.cr ? t('السجل التجاري') + ': ' + b.cr : ''].filter(Boolean).join(' · ');
    return `<div class="dhead"><div>${b.logo ? `<img src="${h(b.logo)}">` : ''}<b>${h(b.name)}</b>${ids ? `<div class="m">${h(ids)}</div>` : ''}</div><div class="l">${h([b.address, b.phone].filter(Boolean).join(' · '))}<br>${h(now())}${actor() ? ' · ' + h(actor()) : ''}</div></div>`;
  }
  // o = { title, subtitle, period, cover, kpis, sections, bodyHtml, signature, file }
  function docHtml(o) {
    const b = brand();
    const body = (o.cover ? cover(o, b) : '') + head(b) + `<h1 class="dt">${h(o.title)}</h1>` +
      ((o.subtitle && !o.cover) || o.period ? `<div class="dsub">${h([o.cover ? '' : o.subtitle, o.period ? t('الفترة') + ': ' + o.period : ''].filter(Boolean).join(' · '))}</div>` : '') +
      kpis(o.kpis) + (o.sections || []).map(section).join('') + (o.bodyHtml || '') +
      (o.signature !== false ? `<table class="sign"><tr><td>${t('المحاسب')}</td><td>${t('المدير')}</td><td>${t('الختم')}</td></tr></table>` : '') +
      `<div class="dfoot">${h(b.name)} · ${h(o.title)} · ${t('طُبع في')} ${h(now())} · Shamelah Pro ERP</div>`;
    return `<!DOCTYPE html><html dir="${dir()}" lang="${lang()}"><head><meta charset="utf-8"><title>${h(o.title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
  }
  const fileName = (o, ext) => String(o.file || o.title || 'report').replace(/[\\/:*?"<>|]/g, '-') + '_' + U.today() + '.' + ext;

  function print(o) {
    const w = window.open('', '_blank', 'width=900,height=900');
    if (!w) return UI.toast(t('اسمح بالنوافذ المنبثقة للطباعة'), 'bad');
    w.document.write(docHtml(o).replace('</body>', '<script>window.onload=function(){var im=[].slice.call(document.images),n=0;function go(){setTimeout(function(){window.print();},300);}if(!im.length)return go();im.forEach(function(i){if(i.complete){if(++n===im.length)go();}else{i.onload=i.onerror=function(){if(++n===im.length)go();};}});};<\/script></body>'));
    w.document.close();
  }
  function word(o) {
    const html = docHtml(o).replace('<html ', '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" ')
      .replace('<style>', '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>@page Section1{size:21cm 29.7cm;margin:1.5cm;mso-header-margin:.8cm;mso-footer-margin:.8cm}div.Section1{page:Section1}')
      .replace(/<body>([\s\S]*)<\/body>/, '<body><div class="Section1">$1</div></body>');
    U.download(fileName(o, 'doc'), new Blob(['\ufeff' + html], { type: 'application/msword' }));
    UI.toast(t('تم تصدير ملف Word'));
  }

  // ---------- Excel ----------
  const X = { gold: 'FFB48554', soft: 'FFFBF6EF', line: 'FFE5D5BD', zebra: 'FFFAF7F2', foot: 'FFF3EADC' };
  const border = (c) => { const s = { style: 'thin', color: { argb: X.line } }; c.border = { top: s, bottom: s, left: s, right: s }; };
  const sheetName = (wb, name) => { const base = String(name || 'Sheet').replace(/[\[\]:*?/\\]/g, ' ').slice(0, 28).trim() || 'Sheet'; let n = base, i = 2; while (wb.getWorksheet(n)) n = base.slice(0, 25) + ' ' + i++; return n; };
  const rtl = () => dir() === 'rtl';
  function setup(ws, landscape, title) {
    ws.pageSetup = { paperSize: 9, orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: 0.4, right: 0.4, top: 0.7, bottom: 0.6, header: 0.3, footer: 0.3 } };
    const b = brand(); const q = (s) => String(s || '').replace(/&/g, '&&');
    ws.headerFooter = { oddHeader: `&L&8${q(U.today())}&C&B&10${q(b.name)}&R&8${q(title || '')}`, oddFooter: `&L&8Shamelah Pro ERP&C&8${q(t('صفحة'))} &P / &N&R&8${q(actor())}` };
  }
  let logoCache = null;
  async function logoData() {
    const url = brand().logo; if (!url) return null;
    if (logoCache && logoCache.url === url) return logoCache;
    try {
      let b64, ext = 'png';
      if (url.startsWith('data:image')) { b64 = url.split(',')[1]; ext = /jpe?g/.test(url.slice(0, 30)) ? 'jpeg' : 'png'; }
      else { const r = await fetch(url); const bl = await r.blob(); ext = /jpe?g/.test(bl.type) ? 'jpeg' : 'png'; b64 = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(bl); }); }
      const dims = await new Promise((res) => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([200, 200]); im.src = 'data:image/' + ext + ';base64,' + b64; });
      logoCache = { url, b64, ext, w: dims[0], h: dims[1] }; return logoCache;
    } catch (e) { return null; }
  }
  async function putLogo(wb, ws, col, row, maxH) {
    const L = await logoData(); if (!L) return false;
    const hh = maxH || 44; const ww = Math.round((L.w / L.h) * hh) || hh;
    const id = wb.addImage({ base64: L.b64, extension: L.ext });
    ws.addImage(id, { tl: { col, row }, ext: { width: Math.min(ww, 180), height: hh } });
    return true;
  }
  async function titleBlock(wb, ws, cols, title, sub) {
    const b = brand();
    ws.mergeCells(1, 1, 1, cols); const a = ws.getCell(1, 1); a.value = b.name; a.font = { bold: true, size: 13, color: { argb: 'FF1F2937' } }; a.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(1).height = 36;
    ws.mergeCells(2, 1, 2, cols); const m = ws.getCell(2, 1); m.value = [b.taxNo ? t('الرقم الضريبي') + ': ' + b.taxNo : '', b.cr ? t('السجل التجاري') + ': ' + b.cr : '', b.phone, b.address].filter(Boolean).join(' · '); m.font = { size: 9, color: { argb: 'FF777777' } }; m.alignment = { horizontal: 'center' };
    ws.mergeCells(3, 1, 3, cols); const c = ws.getCell(3, 1); c.value = title; c.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.gold } }; c.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(3).height = 26;
    ws.mergeCells(4, 1, 4, cols); const s = ws.getCell(4, 1); s.value = sub || ''; s.font = { size: 9.5, color: { argb: 'FF666666' } }; s.alignment = { horizontal: 'center' };
    await putLogo(wb, ws, rtl() ? Math.max(0, cols - 1) + 0.1 : 0.1, 0.1, 40);
  }
  function xKpis(ws, list) {
    if (!list || !list.length) return;
    list.forEach((k, i) => {
      if (i % 2 === 0) ws.addRow([]);
      const r = ws.lastRow; const base = (i % 2) * 2 + 1; const a = r.getCell(base), b = r.getCell(base + 1);
      a.value = plain(k[0]); b.value = plain(k[1]); a.font = { bold: true, color: { argb: 'FF8A6430' } }; a.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.soft } };
      b.font = { bold: true }; border(a); border(b); b.alignment = { horizontal: 'center' };
    });
    ws.addRow([]);
  }
  async function xImage(wb, ws, dataUrl, row) {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return;
    const id = wb.addImage({ base64: dataUrl.split(',')[1], extension: 'png' });
    ws.addImage(id, { tl: { col: 0, row }, ext: { width: 620, height: 300 } });
  }
  async function xSheet(wb, s, period) {
    const tb = s.table || { headers: [], rows: [] }; const cols = Math.max(4, tb.headers.length);
    const ws = wb.addWorksheet(sheetName(wb, s.sheet || s.title), { views: [{ rightToLeft: rtl(), showGridLines: false }] });
    setup(ws, tb.headers.length > 6, s.title);
    await titleBlock(wb, ws, cols, s.title || '', [period ? t('الفترة') + ': ' + period : '', now()].filter(Boolean).join(' · '));
    ws.addRow([]); xKpis(ws, s.kpis);
    if (tb.headers.length) {
      const hr = ws.addRow(tb.headers.map(plain)); hr.height = 22;
      hr.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.gold } }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; border(c); });
      const headRow = hr.number; const nf2 = '#,##0.00';
      const put = (vals, bold, zebra) => {
        const row = ws.addRow(vals.map((v) => (typeof v === 'string' ? plain(v) : v)));
        row.eachCell({ includeEmpty: true }, (c, ci) => {
          const i = ci - 1; if (i >= tb.headers.length) return; border(c);
          if ((tb.money || []).includes(i) && typeof c.value === 'number') c.numFmt = nf2;
          if ((tb.pct || []).includes(i) && typeof c.value === 'number') c.numFmt = '0.0"%"';
          if (bold) { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.foot } }; } else if (zebra) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.zebra } };
          c.alignment = { vertical: 'middle', horizontal: typeof c.value === 'number' ? 'center' : rtl() ? 'right' : 'left', wrapText: true };
        });
      };
      (tb.rows || []).forEach((r, i) => put(r, false, i % 2 === 1));
      const f = foot(tb); if (f) put(f, true);
      ws.views = [{ rightToLeft: rtl(), showGridLines: false, state: 'frozen', ySplit: headRow }];
      ws.pageSetup.printTitlesRow = headRow + ':' + headRow;
      ws.autoFilter = { from: { row: headRow, column: 1 }, to: { row: headRow, column: tb.headers.length } };
      tb.headers.forEach((x, i) => { let w = String(x).length + 4; (tb.rows || []).slice(0, 300).forEach((r) => { const v = r[i]; const l = (typeof v === 'number' ? nf(v, 2) : plain(v)).length + 2; if (l > w) w = l; }); ws.getColumn(i + 1).width = Math.min(50, Math.max(11, w)); });
    } else for (let i = 1; i <= cols; i++) ws.getColumn(i).width = 22;
    if (s.chart) await xImage(wb, ws, s.chart, ws.rowCount + 1);
    const fr = ws.addRow([]); ws.addRow([]); const sg = ws.addRow([t('المحاسب'), '', t('المدير'), '', t('الختم')]); sg.font = { color: { argb: 'FF777777' } }; void fr;
    return ws;
  }
  async function xCover(wb, o) {
    const b = brand();
    const ws = wb.addWorksheet(sheetName(wb, t('الغلاف')), { views: [{ rightToLeft: rtl(), showGridLines: false }] });
    setup(ws, false, o.title); ws.columns = [{ width: 26 }, { width: 26 }, { width: 26 }, { width: 26 }];
    for (let i = 1; i <= 5; i++) ws.addRow([]); ws.getRow(1).height = 20;
    const hasLogo = await putLogo(wb, ws, 1.3, 0.4, 90);
    const R = hasLogo ? 7 : 2;
    ws.mergeCells(R, 1, R, 4); const n = ws.getCell(R, 1); n.value = b.name; n.font = { bold: true, size: 20, color: { argb: 'FF1F2937' } }; n.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(R).height = 36;
    ws.mergeCells(R + 1, 1, R + 1, 4); const a = ws.getCell(R + 1, 1); a.value = [b.address, b.phone, b.email].filter(Boolean).join(' · '); a.alignment = { horizontal: 'center' }; a.font = { color: { argb: 'FF777777' } };
    ws.mergeCells(R + 3, 1, R + 3, 4); const tt = ws.getCell(R + 3, 1); tt.value = o.title; tt.font = { bold: true, size: 22, color: { argb: 'FFFFFFFF' } }; tt.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.gold } }; tt.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(R + 3).height = 46;
    ws.mergeCells(R + 4, 1, R + 4, 4); const st = ws.getCell(R + 4, 1); st.value = o.subtitle || ''; st.alignment = { horizontal: 'center' }; st.font = { size: 12, color: { argb: 'FF8A6430' } };
    let r = R + 6;
    [[t('الفترة'), o.period || '—'], [t('تاريخ الإصدار'), now()], [t('أعدّه'), actor() || '—']].concat(b.taxNo ? [[t('الرقم الضريبي'), b.taxNo]] : [], b.cr ? [[t('السجل التجاري'), b.cr]] : []).forEach((m) => {
      const row = ws.getRow(r++); row.getCell(2).value = m[0]; row.getCell(3).value = m[1];
      [2, 3].forEach((i) => { const c = row.getCell(i); border(c); c.alignment = { horizontal: 'center' }; }); row.getCell(2).font = { bold: true, color: { argb: 'FF8A6430' } }; row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.soft } };
    });
    if (o.kpis && o.kpis.length) { ws.getRow(r + 1).getCell(1).value = t('ملخص'); ws.getRow(r + 1).getCell(1).font = { bold: true, color: { argb: 'FF8A6430' } }; let rr = r + 2; o.kpis.forEach((k, i) => { const row = ws.getRow(rr + Math.floor(i / 2)); const base = (i % 2) * 2 + 1; const c1 = row.getCell(base), c2 = row.getCell(base + 1); c1.value = plain(k[0]); c2.value = plain(k[1]); border(c1); border(c2); c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: X.soft } }; c1.font = { bold: true, color: { argb: 'FF8A6430' } }; c2.font = { bold: true }; c2.alignment = { horizontal: 'center' }; }); r = rr + Math.ceil(o.kpis.length / 2) + 1; }
    ws.mergeCells(r + 2, 1, r + 2, 4); const br = ws.getCell(r + 2, 1); br.value = t('تقرير صادر من منصة') + ' Shamelah Pro ERP | ' + t('الشاملة برو'); br.alignment = { horizontal: 'center' }; br.font = { size: 9, color: { argb: 'FF999999' } };
  }
  async function excel(o) {
    if (!window.ExcelJS) return UI.toast(t('مكتبة Excel غير محملة'), 'bad');
    UI.toast(t('جارٍ تجهيز ملف Excel'));
    const wb = new ExcelJS.Workbook(); wb.creator = 'Shamelah Pro ERP'; wb.company = brand().name; wb.created = new Date();
    await xCover(wb, o);
    const secs = (o.sections || []).filter((s) => s.table || s.kpis);
    for (const s of secs) await xSheet(wb, s, o.period);
    for (const s of o.raw || []) await xSheet(wb, s, o.period);
    const buf = await wb.xlsx.writeBuffer();
    U.download(fileName(o, 'xlsx'), new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    UI.toast(t('تم تصدير ملف Excel'));
  }

  // ---------- تحويل الصفحة المعروضة إلى تقرير ----------
  function fromDom(root, title) {
    const secs = []; const k = [];
    root.querySelectorAll('.kpi').forEach((el) => { const a = el.querySelector('.k-t,.t'); const b = el.querySelector('.k-v,.v'); const c = el.querySelector('.k-s,.s'); if (a && b) k.push([plain(a.innerHTML), h(plain(b.innerHTML)), c ? h(plain(c.innerHTML)) : '']); });
    const charts = [...root.querySelectorAll('canvas')].map((cv) => { try { const tmp = document.createElement('canvas'); tmp.width = cv.width; tmp.height = cv.height; const x = tmp.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, tmp.width, tmp.height); x.drawImage(cv, 0, 0); return { img: tmp.toDataURL('image/png'), title: plain((cv.closest('.card') || {}).querySelector ? ((cv.closest('.card').querySelector('h3') || {}).innerHTML || '') : '') }; } catch (e) { return null; } }).filter(Boolean);
    charts.forEach((c) => secs.push({ title: c.title || t('رسم بياني'), chart: c.img }));
    root.querySelectorAll('table').forEach((tb, ti) => {
      if (tb.closest('.no-print')) return;
      const cl = tb.cloneNode(true); cl.querySelectorAll('.act,.no-print,button,input,select').forEach((x) => x.remove());
      const ths = [...cl.querySelectorAll('thead th')]; let skip = new Set();
      ths.forEach((th, i) => { if (!plain(th.innerHTML) && th.closest('tr')) skip.add(i); });
      const headers = ths.map((x) => plain(x.innerHTML)).filter((x, i) => !skip.has(i));
      const rows = [...cl.querySelectorAll('tbody tr')].map((tr) => [...tr.children].filter((x, i) => !skip.has(i)).map((td) => toVal(plain(td.innerHTML)))).filter((r) => r.length && !(r.length === 1 && !r[0]));
      const fr = [...cl.querySelectorAll('tfoot tr')].map((tr) => [...tr.children].map((td) => plain(td.innerHTML)));
      const card = tb.closest('.card'); const ttl = tb.dataset.title || (card && card.querySelector('h3') ? plain(card.querySelector('h3').innerHTML) : '') || (ti ? title + ' ' + (ti + 1) : title);
      const num = headers.map((x, i) => i).filter((i) => rows.length && rows.every((r) => typeof r[i] === 'number' || r[i] === ''));
      if (headers.length || rows.length) secs.push({ title: ttl, table: { headers: headers.length ? headers : rows[0].map((x, i) => '#' + (i + 1)), rows, num, foot: fr[0] && fr[0].length === headers.length ? fr[0] : null } });
    });
    return { title, kpis: k, sections: secs };
  }
  // نص رقمي (مع عملة أو % اختيارية) يتحول إلى رقم؛ التواريخ والأكواد تبقى نصاً
  function toVal(s) {
    if (!s || /^\d{4}-\d{2}/.test(s) || /^0\d/.test(s)) return s;
    const m = s.match(/^(-?[\d,]+(?:\.\d+)?)\s*([^\d\s]{0,6})$/);
    if (!m || (m[1].replace(/[^\d]/g, '').length > 13)) return s;
    const n = +m[1].replace(/,/g, ''); return isNaN(n) ? s : n;
  }
  function exportPage(kind, title) {
    const root = document.querySelector('#page .export-area') || document.querySelector('#page');
    const o = fromDom(root, title); o.subtitle = t('تقرير') + ' — ' + title; o.cover = kind !== 'print';
    if (kind === 'excel') return excel(o);
    if (kind === 'word') return word(o);
    return print(o);
  }

  // ---------- التقرير الشامل ----------
  function chartImg(type, labels, data, label) {
    try {
      if (!window.Chart) return null;
      const cv = document.createElement('canvas'); cv.width = 1100; cv.height = 460; cv.style.cssText = 'position:fixed;left:-3000px;top:0;width:1100px;height:460px'; document.body.appendChild(cv);
      const ch = new Chart(cv, { type, data: { labels, datasets: [{ label, data, backgroundColor: type === 'line' ? 'rgba(180,133,84,.18)' : UI.palette, borderColor: GOLD, borderWidth: 2, fill: type === 'line', tension: 0.3 }] }, options: { animation: false, responsive: false, devicePixelRatio: 1, plugins: { legend: { display: type === 'doughnut', position: 'right', labels: { color: '#333' } } }, scales: type === 'doughnut' ? {} : { x: { ticks: { color: '#333' } }, y: { ticks: { color: '#333' }, beginAtZero: true } } } });
      const ctx = cv.getContext('2d'); ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/png'); ch.destroy(); cv.remove(); return url;
    } catch (e) { return null; }
  }
  const TN = () => (window.SP && SP.TABLE_NAMES) || {};
  function rawSheets() {
    const out = []; const S = SP_SCHEMA.SCHEMA;
    SP_SCHEMA.TABLES.forEach((tn) => {
      if (['backups'].includes(tn)) return;
      const rows = DB.raw(tn); if (!rows.length) return;
      const cols = Object.keys(S[tn].c).filter((c) => !['lines', 'settings', 'webauthn', 'counts', 'attachments', 'photo', 'image', 'signature', 'items', 'proof', 'read_by'].includes(c) && !/(_url|photo|signature|image)$/.test(c));
      out.push({ title: t(TN()[tn] || tn), sheet: t(TN()[tn] || tn), table: { headers: cols.map((c) => c), rows: rows.map((r) => cols.map((c) => { const v = r[c]; if (v == null) return ''; if (typeof v === 'object') return JSON.stringify(v).slice(0, 300); if (/_id$/.test(c) && typeof v === 'string' && v.length === 36) { const ref = { customer_id: 'customers', supplier_id: 'suppliers', product_id: 'products', employee_id: 'employees', branch_id: 'branches', warehouse_id: 'warehouses', department_id: 'departments', driver_id: 'drivers', vehicle_id: 'vehicles', category_id: 'product_categories', brand_id: 'brands' }[c]; return ref ? L.nm(ref, v) || v.slice(0, 8) : v.slice(0, 8); } return v; })) } });
    });
    return out;
  }
  function fullSections() {
    const y = new Date().getFullYear(); const from = y + '-01-01'; const to = U.today();
    const S = [];
    const inv = DB.all('invoices').filter((i) => i.status !== 'void' && i.kind !== 'return' && U.inRange(i.date, from, to));
    const p = L.pnl(from, to); const bs = L.bs(to);
    // 1) ملخص تنفيذي
    S.push({ title: t('الملخص التنفيذي'), kpis: [[t('صافي الإيرادات'), U.money(p.revenue)], [t('تكلفة المبيعات'), U.money(p.cogs)], [t('مجمل الربح'), U.money(p.gross), U.pct(p.gm)], [t('صافي الربح'), U.money(p.net)],
      [t('عدد الفواتير'), U.int(inv.length)], [t('قيمة المخزون'), U.money(L.stockValue())], [t('إجمالي الأصول'), U.money(bs.A)], [t('حقوق الملكية'), U.money(bs.E)]] });
    // 2) المبيعات الشهرية
    const months = []; for (let m = 1; m <= new Date().getMonth() + 1; m++) months.push(y + '-' + String(m).padStart(2, '0'));
    const mrows = months.map((m) => { const xs = inv.filter((i) => U.month(i.date) === m); return [U.fmonth(m), xs.length, U.r2(U.sum(xs, (i) => i.total - i.vat)), U.r2(U.sum(xs, 'vat')), U.r2(U.sum(xs, 'total'))]; });
    S.push({ title: t('المبيعات الشهرية'), pb: true, chart: chartImg('bar', mrows.map((r) => r[0]), mrows.map((r) => r[4]), t('المبيعات')), table: { headers: [t('الشهر'), t('عدد الفواتير'), t('الصافي'), t('الضريبة'), t('الإجمالي')], rows: mrows, qty: [1], money: [2, 3, 4], foot: 'sum' } });
    // 3) المبيعات حسب التصنيف
    const byCat = {}; inv.forEach((i) => (i.lines || []).forEach((l) => { const pr = DB.get('products', l.product_id); const c = (pr && L.nm('product_categories', pr.category_id)) || t('بدون تصنيف'); byCat[c] = byCat[c] || { q: 0, v: 0 }; byCat[c].q += +l.qty || 0; byCat[c].v += (+l.qty || 0) * (+l.price || 0); }));
    const crows = Object.entries(byCat).sort((a, b) => b[1].v - a[1].v).map(([k, v]) => [k, U.r2(v.q), U.r2(v.v)]);
    S.push({ title: t('المبيعات حسب التصنيف'), chart: crows.length ? chartImg('doughnut', crows.slice(0, 10).map((r) => r[0]), crows.slice(0, 10).map((r) => r[2]), '') : null, table: { headers: [t('التصنيف'), t('الكمية'), t('القيمة')], rows: crows, qty: [1], money: [2], foot: 'sum' } });
    // 4) أفضل المنتجات
    const byP = {}; inv.forEach((i) => (i.lines || []).forEach((l) => { const k = l.name || L.nm('products', l.product_id); byP[k] = byP[k] || { q: 0, v: 0 }; byP[k].q += +l.qty || 0; byP[k].v += (+l.qty || 0) * (+l.price || 0); }));
    S.push({ title: t('الأصناف الأعلى مبيعاً'), table: { headers: [t('الصنف'), t('الكمية'), t('القيمة')], rows: Object.entries(byP).sort((a, b) => b[1].v - a[1].v).slice(0, 30).map(([k, v]) => [k, U.r2(v.q), U.r2(v.v)]), qty: [1], money: [2] } });
    // 5) المخزون
    const prods = L.products();
    S.push({ title: t('المخزون الحالي'), pb: true, kpis: [[t('عدد الأصناف'), U.int(prods.length)], [t('قيمة المخزون'), U.money(L.stockValue())], [t('أصناف تحت حد الطلب'), U.int(L.lowStock().length)], [t('قريبة الانتهاء'), U.int(L.expiring(30).length)]],
      table: { headers: [t('الكود'), t('الصنف'), t('التصنيف'), t('الكمية'), t('التكلفة'), t('القيمة')], rows: prods.map((x) => [x.sku || x.barcode || '', x.name, L.nm('product_categories', x.category_id) || '', U.r2(L.qty(x.id)), U.r2(+x.cost || 0), U.r2(L.qty(x.id) * (+x.cost || 0))]), qty: [3], money: [4, 5], foot: 'sum' } });
    // 6) العملاء والذمم
    const cust = DB.all('customers').map((c) => [c.name, c.phone || '', U.r2(L.custBalance(c.id))]).filter((r) => r[2]);
    S.push({ title: t('أرصدة العملاء'), table: { headers: [t('العميل'), t('الجوال'), t('الرصيد')], rows: cust, money: [2], foot: 'sum' } });
    const sup = DB.all('suppliers').map((c) => [c.name, c.phone || '', U.r2(L.suppBalance(c.id))]).filter((r) => r[2]);
    S.push({ title: t('أرصدة الموردين'), table: { headers: [t('المورد'), t('الجوال'), t('الرصيد')], rows: sup, money: [2], foot: 'sum' } });
    // 7) القوائم المالية (IFRS)
    if (window.SPIFRS) SPIFRS.reportSections(from, to).forEach((s, i) => S.push(Object.assign({ pb: i === 0 }, s)));
    else {
      S.push({ title: t('قائمة الدخل'), pb: true, table: { headers: [t('البند'), t('المبلغ')], rows: [[t('صافي الإيرادات'), p.revenue], [t('تكلفة المبيعات'), -p.cogs], [t('مجمل الربح'), p.gross]].concat(p.opex.map((o) => [o.name, -o.v]), [[t('إيرادات أخرى'), p.other], [t('صافي الربح'), p.net]]), money: [1] } });
    }
    // 8) ميزان المراجعة
    const b = L.balances(null, to); const tb = Object.keys(b).sort().map((c) => [c, L.accName(c), U.r2(b[c].dr), U.r2(b[c].cr), U.r2(b[c].dr - b[c].cr)]);
    S.push({ title: t('ميزان المراجعة'), table: { headers: [t('الحساب'), t('الاسم'), t('مدين'), t('دائن'), t('الرصيد')], rows: tb, money: [2, 3, 4], foot: 'sum' } });
    // 9) الموارد البشرية
    const emps = DB.all('employees');
    S.push({ title: t('الموظفون والرواتب'), pb: true, kpis: [[t('عدد الموظفين'), U.int(emps.length)], [t('إجمالي الرواتب الشهرية'), U.money(U.sum(emps, (e) => L.salaryTotal(e)))]], table: { headers: [t('الموظف'), t('المسمى'), t('القسم'), t('الراتب الأساسي'), t('إجمالي الراتب')], rows: emps.map((e) => [e.full_name, e.job_title || '', L.nm('departments', e.department_id) || '', +e.base_salary || 0, U.r2(L.salaryTotal(e))]), money: [3, 4], foot: 'sum' } });
    const m = U.month(); const att = DB.all('attendance').filter((a) => U.month(a.date) === m);
    S.push({ title: t('الحضور والانصراف — الشهر الحالي'), table: { headers: [t('الموظف'), t('أيام الحضور'), t('دقائق التأخير'), t('ساعات العمل'), t('ساعات إضافية')], rows: emps.map((e) => { const xs = att.filter((a) => a.employee_id === e.id && a.check_in); return [e.full_name, xs.length, U.sum(xs, 'late_min'), U.r2(U.sum(xs, 'work_min') / 60), U.r2(U.sum(xs, 'overtime_min') / 60)]; }), qty: [1, 2, 3, 4], foot: 'sum' } });
    // 10) أهداف المناديب
    const reps = L.reps();
    if (reps.length) S.push({ title: t('أهداف المناديب — الشهر الحالي'), table: { headers: [t('المندوب'), t('الهامش المطلوب'), t('الهامش المحقق'), t('نسبة تحقيق الهامش'), t('الهدف البيعي'), t('صافي المبيعات')], rows: reps.map((e) => { const r = L.repMonth(e, m); return [e.full_name, U.r2(r.cmGoal), U.r2(r.contribution), U.r2(r.ach), U.r2(r.target), U.r2(r.net)]; }), money: [1, 2, 4, 5], pct: [3] } });
    // 11) الموازنات
    const bst = L.budgetStatus(m);
    if (bst && bst.length) S.push({ title: t('الموازنات — الشهر الحالي'), table: { headers: [t('القسم'), t('الموازنة'), t('الفعلي'), t('النسبة')], rows: bst.map((x) => [L.nm('departments', x.department_id) || x.name || '', U.r2(+x.amount || 0), U.r2(x.actual), U.r2(x.pct)]), money: [1, 2], pct: [3] } });
    // 12) التوصيل
    const dl = DB.all('deliveries');
    S.push({ title: t('الشحنات والتوصيل'), table: { headers: [t('الحالة'), t('العدد')], rows: Object.entries(U.group(dl, 'status')).map(([k, v]) => [t(k), v.length]), qty: [1], foot: 'sum' } });
    // 13) الأصول الثابتة
    const fa = DB.all('fixed_assets');
    if (fa.length && window.SPIFRS) S.push({ title: t('سجل الأصول الثابتة'), table: { headers: [t('الكود'), t('الأصل'), t('تاريخ الاقتناء'), t('التكلفة'), t('مجمع الإهلاك'), t('القيمة الدفترية')], rows: fa.map((a) => { const d = SPIFRS.depTo(a, to); return [a.code || '', a.name, a.acquired || '', +a.cost || 0, U.r2(d), U.r2((+a.cost || 0) - d)]; }), money: [3, 4, 5], foot: 'sum' } });
    return { sections: S.map((s) => { if (s.table && s.table.rows) s.table.rows = s.table.rows.map((r) => r.map((v, i) => (s.table.money || []).includes(i) && typeof v === 'number' ? U.r2(v) : v)); return s; }), period: U.fdate(from) + ' — ' + U.fdate(to) };
  }
  async function full(kind) {
    try {
      const f = fullSections();
      const o = { title: t('التقرير الشامل'), subtitle: t('جميع أقسام المنشأة: المبيعات والمخزون والمالية والموارد البشرية والتوصيل'), period: f.period, cover: true, sections: f.sections, file: 'Shamelah-Full-Report' };
      o.kpis = (f.sections[0] || {}).kpis;
      if (kind === 'excel') { o.raw = rawSheets(); await excel(o); } else if (kind === 'print') print(o); else word(o);
      L.audit('report', 'companies', null, { kind: 'full_' + kind });
    } catch (e) { UI.err(e); }
  }

  window.SPReport = { docHtml, print, word, excel, table, kpis, fromDom, exportPage, brand, fullSections, fullExcel: () => full('excel'), fullWord: () => full('word'), fullPrint: () => full('print'), chartImg, logoData };
})();
