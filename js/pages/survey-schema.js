/* الشاملة برو — استبيان التقييم الشامل (v8.2)
 * تعريف الأسئلة والخيارات بثلاث لغات. تُخزَّن الرموز (code) وليس النصوص حتى تبقى النتائج موحّدة بين اللغات. */
(function (w) {
  'use strict';
  function T(ar, en, tr) { return { ar: ar, en: en, tr: tr }; }
  function O(code, ar, en, tr) { return { v: code, t: T(ar, en, tr) }; }

  var MODULES = [
    O('dashboard', 'لوحة التحكم والتقارير', 'Dashboard & reports', 'Kontrol paneli ve raporlar'),
    O('sales', 'المبيعات والفواتير وعروض الأسعار', 'Sales, invoices & quotes', 'Satış, fatura ve teklifler'),
    O('pos', 'نقاط البيع والكاشير', 'Point of sale', 'Satış noktası (POS)'),
    O('store', 'المتجر الإلكتروني', 'Online store', 'Online mağaza'),
    O('stock', 'المخزون والمستودعات', 'Inventory & warehouses', 'Stok ve depolar'),
    O('purchases', 'المشتريات والموردون', 'Purchasing & suppliers', 'Satın alma ve tedarikçiler'),
    O('delivery', 'التوصيل وتطبيق السائق', 'Delivery & driver app', 'Teslimat ve sürücü uygulaması'),
    O('accounting', 'المحاسبة والقيود و IFRS', 'Accounting, journals & IFRS', 'Muhasebe, yevmiye ve UFRS'),
    O('costs', 'مراكز التكلفة والموازنات', 'Cost centers & budgets', 'Maliyet merkezleri ve bütçeler'),
    O('hr', 'شؤون الموظفين والرواتب', 'HR & payroll', 'İK ve bordro'),
    O('messages', 'المراسلات الداخلية', 'Internal messaging', 'Dahili mesajlaşma'),
    O('tools', 'الأدوات الإدارية ودراسات الجدوى', 'Management tools & feasibility studies', 'Yönetim araçları ve fizibilite'),
    O('ai', 'المساعد الذكي', 'AI assistant', 'Yapay zekâ asistanı'),
    O('users', 'المستخدمون والصلاحيات', 'Users & permissions', 'Kullanıcılar ve yetkiler'),
    O('data', 'الاستيراد والنسخ الاحتياطي', 'Import & backup', 'İçe aktarma ve yedekleme')
  ];

  var QUALITY = [
    O('ease', 'سهولة الاستخدام اليومي', 'Day-to-day ease of use', 'Günlük kullanım kolaylığı'),
    O('design', 'وضوح التصميم والشاشات', 'Clarity of design and screens', 'Tasarım ve ekran netliği'),
    O('speed', 'سرعة التحميل والاستجابة', 'Loading and response speed', 'Yükleme ve yanıt hızı'),
    O('stability', 'الاستقرار وقلة الأخطاء', 'Stability and few errors', 'Kararlılık ve az hata'),
    O('integration', 'ترابط الأقسام (البيانات تنتقل تلقائياً)', 'Connected modules (data flows automatically)', 'Bağlı modüller (veri otomatik akar)'),
    O('accuracy', 'دقة الحسابات والتقارير المالية', 'Accuracy of calculations and financial reports', 'Hesap ve finansal rapor doğruluğu'),
    O('permissions', 'التحكم بالصلاحيات والأمان', 'Permission control and security', 'Yetki kontrolü ve güvenlik'),
    O('mobile', 'التجربة على الجوال والتابلت', 'Phone and tablet experience', 'Telefon ve tablet deneyimi'),
    O('language', 'جودة اللغة والترجمة', 'Language and translation quality', 'Dil ve çeviri kalitesi'),
    O('guide', 'وضوح دليل الاستخدام والشروحات', 'Clarity of the user guide and help', 'Kullanım kılavuzu ve yardımın netliği'),
    O('support', 'سرعة وجودة الدعم الفني', 'Speed and quality of support', 'Destek hızı ve kalitesi'),
    O('value', 'القيمة مقابل السعر', 'Value for money', 'Fiyat/performans')
  ];

  var S = {
    role: [
      O('owner', 'مالك الشركة', 'Company owner', 'Şirket sahibi'),
      O('manager', 'مدير عام أو مدير فرع', 'General or branch manager', 'Genel müdür veya şube müdürü'),
      O('accountant', 'محاسب أو مسؤول مالي', 'Accountant or finance', 'Muhasebeci veya finans'),
      O('sales', 'مبيعات أو كاشير', 'Sales or cashier', 'Satış veya kasiyer'),
      O('warehouse', 'مستودعات أو مشتريات', 'Warehouse or purchasing', 'Depo veya satın alma'),
      O('hr', 'شؤون الموظفين', 'Human resources', 'İnsan kaynakları'),
      O('consultant', 'مستشار أو مدرّب', 'Consultant or trainer', 'Danışman veya eğitmen')
    ],
    rtype: [
      O('retail', 'تجارة تجزئة', 'Retail', 'Perakende'),
      O('wholesale', 'جملة وتوزيع', 'Wholesale & distribution', 'Toptan ve dağıtım'),
      O('services', 'خدمات واستشارات', 'Services & consulting', 'Hizmet ve danışmanlık'),
      O('manufacturing', 'تصنيع وإنتاج', 'Manufacturing', 'Üretim'),
      O('contracting', 'مقاولات ومشاريع', 'Contracting & projects', 'Müteahhitlik ve projeler'),
      O('hospitality', 'مطاعم وضيافة', 'Restaurants & hospitality', 'Restoran ve konaklama'),
      O('ecommerce', 'تجارة إلكترونية', 'E-commerce', 'E-ticaret'),
      O('other', 'نشاط آخر', 'Other', 'Diğer')
    ],
    branches: [O('1-5', '1 - 5 موظفين', '1 - 5 employees', '1 - 5 çalışan'), O('6-20', '6 - 20 موظفاً', '6 - 20 employees', '6 - 20 çalışan'), O('21-50', '21 - 50 موظفاً', '21 - 50 employees', '21 - 50 çalışan'), O('51-200', '51 - 200 موظف', '51 - 200 employees', '51 - 200 çalışan'), O('200+', 'أكثر من 200', 'More than 200', '200\'den fazla')],
    plan: [
      O('trial', 'تجريبي', 'Trial', 'Deneme'),
      O('monthly', 'اشتراك شهري', 'Monthly', 'Aylık'),
      O('yearly', 'اشتراك سنوي', 'Yearly', 'Yıllık'),
      O('unknown', 'لا أعرف', 'Not sure', 'Bilmiyorum')
    ],
    tenure: [
      O('lt1m', 'أقل من شهر', 'Less than a month', '1 aydan az'),
      O('1-3m', '1 - 3 أشهر', '1 - 3 months', '1 - 3 ay'),
      O('3-6m', '3 - 6 أشهر', '3 - 6 months', '3 - 6 ay'),
      O('6-12m', '6 - 12 شهراً', '6 - 12 months', '6 - 12 ay'),
      O('gt1y', 'أكثر من سنة', 'More than a year', '1 yıldan fazla')
    ],
    devices: [
      O('desktop', 'كمبيوتر', 'Computer', 'Bilgisayar'),
      O('tablet', 'تابلت', 'Tablet', 'Tablet'),
      O('phone', 'جوال', 'Phone', 'Telefon'),
      O('pos_device', 'جهاز كاشير', 'POS terminal', 'POS cihazı')
    ],
    before: [
      O('paper', 'ورق ودفاتر', 'Paper and notebooks', 'Kâğıt ve defter'),
      O('excel', 'جداول Excel', 'Excel spreadsheets', 'Excel tabloları'),
      O('other_acc', 'برنامج محاسبة آخر', 'Another accounting program', 'Başka bir muhasebe programı'),
      O('other_erp', 'نظام ERP آخر', 'Another ERP system', 'Başka bir ERP sistemi'),
      O('several', 'عدة برامج منفصلة', 'Several separate programs', 'Birden fazla ayrı program'),
      O('nothing', 'لم أكن أستخدم شيئاً', 'Nothing', 'Hiçbir şey')
    ],
    foodcost: [
      O('none', 'لا تغيير', 'No change', 'Değişiklik yok'),
      O('faster', 'أسرع قليلاً', 'A little faster', 'Biraz daha hızlı'),
      O('half', 'أسرع بالنصف تقريباً', 'About twice as fast', 'Yaklaşık iki kat hızlı'),
      O('instant', 'أصبحت التقارير فورية', 'Reports are now instant', 'Raporlar artık anında'),
      O('dk', 'لا أعرف بعد', 'Don\'t know yet', 'Henüz bilmiyorum')
    ],
    time: [
      O('0', 'لم يوفّر وقتاً', 'No time saved', 'Zaman kazandırmadı'),
      O('1-3', '1 - 3 ساعات', '1 - 3 hours', '1 - 3 saat'),
      O('3-6', '3 - 6 ساعات', '3 - 6 hours', '3 - 6 saat'),
      O('6-10', '6 - 10 ساعات', '6 - 10 hours', '6 - 10 saat'),
      O('10+', 'أكثر من 10 ساعات', 'More than 10 hours', '10 saatten fazla')
    ],
    gains: [
      O('pricing', 'التسعير وعروض الأسعار', 'Pricing and quotes', 'Fiyatlandırma ve teklifler'),
      O('stock', 'ضبط المخزون ومنع العجز', 'Stock control and avoiding shortages', 'Stok kontrolü ve eksikleri önleme'),
      O('collection', 'تحصيل الذمم ومتابعة العملاء', 'Collecting receivables', 'Alacak tahsilatı'),
      O('cash', 'متابعة النقد والسيولة', 'Cash and liquidity', 'Nakit ve likidite'),
      O('purchasing', 'قرارات الشراء والموردين', 'Purchasing and suppliers', 'Satın alma ve tedarikçiler'),
      O('staff', 'إدارة الموظفين والرواتب', 'Staff and payroll', 'Personel ve bordro'),
      O('profit', 'فهم الأرباح والقوائم المالية', 'Understanding profit and statements', 'Kâr ve tabloları anlama'),
      O('planning', 'التخطيط ودراسات الجدوى', 'Planning and feasibility', 'Planlama ve fizibilite'),
      O('team', 'تنسيق العمل بين الفريق', 'Team coordination', 'Ekip koordinasyonu')
    ],
    priorities: [
      O('tutorials', 'دروس فيديو وشروحات', 'Video tutorials and guides', 'Video eğitimler ve rehberler'),
      O('offline', 'العمل بدون إنترنت', 'Working offline', 'Çevrimdışı çalışma'),
      O('einvoice', 'الفوترة الإلكترونية الرسمية', 'Official e-invoicing', 'Resmî e-fatura'),
      O('banks', 'الربط مع البنوك', 'Bank integration', 'Banka entegrasyonu'),
      O('marketplaces', 'الربط مع منصات البيع', 'Marketplace integrations', 'Pazaryeri entegrasyonları'),
      O('payments', 'الدفع الإلكتروني داخل النظام', 'Built-in online payments', 'Dahili online ödeme'),
      O('whatsapp', 'إشعارات واتساب تلقائية', 'Automatic WhatsApp notifications', 'Otomatik WhatsApp bildirimleri'),
      O('analytics', 'تحليلات وتوقعات أعمق', 'Deeper analytics and forecasts', 'Daha derin analiz ve tahmin'),
      O('ai', 'مساعد ذكي أقوى', 'A smarter AI assistant', 'Daha akıllı yapay zekâ asistanı'),
      O('manufacturing', 'وحدة تصنيع وإنتاج', 'Manufacturing module', 'Üretim modülü'),
      O('native', 'تطبيق جوال من المتجر', 'App store mobile app', 'Mağaza mobil uygulaması'),
      O('price', 'سعر أو باقات أنسب', 'Better pricing or plans', 'Daha uygun fiyat veya paket')
    ],
    renew: [
      O('definitely', 'بالتأكيد سأجدد', 'Definitely', 'Kesinlikle'),
      O('probably', 'غالباً نعم', 'Probably', 'Muhtemelen'),
      O('unsure', 'لم أقرر بعد', 'Not decided', 'Karar vermedim'),
      O('probably_not', 'غالباً لا', 'Probably not', 'Muhtemelen hayır'),
      O('no', 'لن أجدد', 'No', 'Hayır')
    ]
  };

  w.SP_SURVEY = { T: T, MODULES: MODULES, QUALITY: QUALITY, OPTS: S };
})(window);
