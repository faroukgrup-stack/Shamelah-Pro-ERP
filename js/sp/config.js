/* ============================================================
   الشاملة برو — الإعدادات العامة للبرنامج (ERP)
   مشروع Supabase موحّد مع المنصة الشاملة: القيم تُقرأ من js/fg-config.js
   (يجب تحميل js/fg-config.js قبل هذا الملف) — لا تضع service_role هنا أبداً
   ============================================================ */
(function () {
  var F = window.FG_CONFIG || {};
  window.SP_CONFIG = {
    APP_NAME: 'Shamelah Pro',
    APP_NAME_AR: 'الشاملة برو',
    APP_VERSION: '8.2.0',
    SUPABASE_URL: F.SUPABASE_URL,
    SUPABASE_ANON_KEY: F.SUPABASE_ANON_KEY,
    FUNCTIONS_URL: (F.SUPABASE_URL || '') + '/functions/v1',
    STORAGE_KEY: 'fg-auth', // نفس جلسة الدخول في البوابة وصفحات الأدوات
    PUBLIC_APP_URL: F.PUBLIC_APP_URL || 'https://shamelah-pro.com', // روابط وQR المتجر
    // نطاقات المنصة نفسها. أي نطاق آخر يفتح الصفحة يُعامل كنطاق خاص لمتجر مشترك
    APP_HOSTS: F.APP_HOSTS || ['shamelah-pro.com', 'www.shamelah-pro.com', 'portal.farouk-grup.com', 'localhost', '127.0.0.1'],
    STORE_CNAME: F.STORE_CNAME || 'shamelah-pro.com',
    // الاشتراك والتجديد يتمّان عبر بوابة المنصة (index.html) ورابط الدفع نفسه
    RENEW_URL: F.RENEW_URL || '',
    PORTAL_URL: 'index.html',
    SUPPORT_WHATSAPP: '905550196682',
    SUPPORT_EMAIL: F.SUPPORT_EMAIL || 'faroukgrup@gmail.com',
    OFFICIAL_URL: F.OFFICIAL_URL || 'https://www.farouk-grup.com/',
    SURVEY_URL: F.SURVEY_URL || { ar: 'survey.html?lang=ar', en: 'survey.html?lang=en', tr: 'survey.html?lang=tr' },
    DEFAULT_LANG: 'ar'
  };
  // وضع الاختبار الآلي فقط (لا يُفعَّل للمشتركين): تحقنه أدوات الاختبار قبل تحميل الصفحة
  window.SP_CONFIG.DEMO = !!window.SP_TEST_MODE;
})();
