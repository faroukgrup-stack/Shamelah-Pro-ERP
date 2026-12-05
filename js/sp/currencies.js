/* Shamelah Pro — كل عملات العالم (ISO 4217)
   القيمة المحفوظة = رمز العرض (العربي للعملات العربية، أو الرمز المعروف، أو الكود)
   الاسم يُعرض بلغة الواجهة تلقائياً عبر Intl.DisplayNames */
(function () {
  const ALL = 'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWL'.split(' ');
  // رموز العرض: العربية للعملات العربية كما في مطعمي برو
  const SYM = { SAR: 'ر.س', AED: 'د.إ', KWD: 'د.ك', QAR: 'ر.ق', OMR: 'ر.ع', BHD: 'د.ب', JOD: 'د.أ', EGP: 'ج.م', IQD: 'د.ع', LYD: 'د.ل', TND: 'د.ت', DZD: 'د.ج', MAD: 'د.م', SYP: 'ل.س', LBP: 'ل.ل', YER: 'ر.ي', SDG: 'ج.س', MRU: 'أ.م', SOS: 'ش.ص', DJF: 'ف.ج', KMF: 'ف.ق',
    TRY: '₺', USD: '$', EUR: '€', GBP: '£', JPY: '¥', CNY: 'CN¥', INR: '₹', RUB: '₽', KRW: '₩', ILS: '₪', UAH: '₴', NGN: '₦', PHP: '₱', VND: '₫', THB: '฿', AZN: '₼', GEL: '₾', KZT: '₸', PKR: 'Rs', BDT: '৳' };
  // الأكثر استخداماً أولاً
  const TOP = ['SAR', 'AED', 'KWD', 'QAR', 'OMR', 'BHD', 'JOD', 'EGP', 'IQD', 'SYP', 'LBP', 'LYD', 'TND', 'DZD', 'MAD', 'YER', 'SDG', 'TRY', 'USD', 'EUR', 'GBP'];
  // أسماء احتياطية إن لم يدعم المتصفح Intl.DisplayNames
  const AR = { SAR: 'ريال سعودي', AED: 'درهم إماراتي', KWD: 'دينار كويتي', QAR: 'ريال قطري', OMR: 'ريال عماني', BHD: 'دينار بحريني', JOD: 'دينار أردني', EGP: 'جنيه مصري', IQD: 'دينار عراقي', SYP: 'ليرة سورية', LBP: 'ليرة لبنانية', LYD: 'دينار ليبي', TND: 'دينار تونسي', DZD: 'دينار جزائري', MAD: 'درهم مغربي', YER: 'ريال يمني', SDG: 'جنيه سوداني', TRY: 'ليرة تركية', USD: 'دولار أمريكي', EUR: 'يورو', GBP: 'جنيه إسترليني' };
  const lang = () => (window.SPI18n && SPI18n.lang) || 'ar';
  let dn = null, dnL = null;
  const name = (code) => {
    const l = lang();
    try { if (dnL !== l) { dn = new Intl.DisplayNames([l === 'ar' ? 'ar' : l], { type: 'currency' }); dnL = l; } const n = dn.of(code); if (n && n !== code) return n; } catch (e) {}
    return l === 'ar' && AR[code] ? AR[code] : code;
  };
  const codes = () => { let L = ALL; try { if (Intl.supportedValuesOf) L = [...new Set([...ALL, ...Intl.supportedValuesOf('currency')])].filter((c) => /^[A-Z]{3}$/.test(c) && !/^X(AG|AU|BA|BB|BC|BD|DR|PD|PT|SU|TS|UA|XX)$/.test(c)); } catch (e) {} return [...TOP, ...L.filter((c) => !TOP.includes(c)).sort()]; };
  const sym = (code) => SYM[code] || code;
  // تحويل قيمة محفوظة (رمز أو كود) إلى الكود
  const BY_SYM = Object.fromEntries(Object.entries(SYM).map(([k, v]) => [v, k])); Object.assign(BY_SYM, { 'ل.ت': 'TRY', 'TL': 'TRY' });
  const codeOf = (v) => (v == null ? '' : BY_SYM[v] || (/^[A-Z]{3}$/.test(v) ? v : ''));
  const list = () => codes().map((c) => ({ code: c, sym: sym(c), name: name(c) }));
  const opts = () => list().map((x) => [x.sym, x.name + ' — ' + x.code + (x.sym !== x.code ? ' (' + x.sym + ')' : '')]);
  const optionsHtml = (sel) => { const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); const o = opts(); if (sel && !o.some((x) => x[0] === sel)) o.unshift([sel, sel]); return o.map(([v, l]) => `<option value="${e(v)}"${v === sel ? ' selected' : ''} data-nt>${e(l)}</option>`).join(''); };
  // خانة بحث بسيطة فوق القائمة (للصفحات التي لا تحمل ux.js)
  const attachFilter = (selId, inpId) => { const s = document.getElementById(selId), i = document.getElementById(inpId); if (!s || !i) return; let en = null; try { en = new Intl.DisplayNames(['en'], { type: 'currency' }); } catch (e) {}
    const all = [...s.options].map((o) => { const m = o.text.match(/ — ([A-Z]{3})/); const c = m ? m[1] : ''; let k = o.text + ' ' + o.value; try { if (en && c) k += ' ' + en.of(c); } catch (e) {} if (AR[c]) k += ' ' + AR[c]; return [o.value, o.text, k.toLowerCase()]; });
    i.addEventListener('input', () => { const q = i.value.trim().toLowerCase(); const cur = s.value; const f = all.filter((x) => !q || x[2].includes(q)); s.innerHTML = f.map(([v, l]) => `<option value="${v.replace(/"/g, '&quot;')}" data-nt>${l.replace(/</g, '&lt;')}</option>`).join(''); if (f.some((x) => x[0] === cur)) s.value = cur; }); };
  window.SPCur = { codes, list, opts, optionsHtml, sym, name, codeOf, attachFilter };
})();
