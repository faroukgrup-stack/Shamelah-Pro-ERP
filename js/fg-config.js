/**
 * fg-config.js — الشاملة برو: إعدادات الاتصال بـ Supabase (الملف الوحيد الذي تعدّله عند النشر)
 * يقرؤه كل من البوابة وصفحات الأدوات والبرنامج (app.html عبر js/sp/config.js)
 * ------------------------------------------------------------------
 * من لوحة Supabase:   Project Settings ← API Keys
 *   SUPABASE_URL      = Project URL            (مثال: https://abcd1234.supabase.co)
 *   SUPABASE_ANON_KEY = Publishable key (sb_publishable_...) أو مفتاح anon public من تبويب Legacy
 *                       (آمن للمتصفح، فالحماية عبر RLS والـ Edge Functions)
 * تحذير: لا تضع هنا أبداً service_role key أو ADMIN_KEY.
 */
window.FG_CONFIG = {
    SUPABASE_URL: "https://ljysoujfhrcolncyhyfd.supabase.co",
    SUPABASE_ANON_KEY: "sb_publishable_EFcCy6PQY7KwyH39yYWTJw_l0Z6-jRp",

    DEFAULT_LANG: "ar",              // العربية هي اللغة الأساسية
    LANGS: ["ar", "en", "tr"],       // لغات احتياطية فقط، فالقائمة الفعلية تُقرأ من جدول languages
    RTL_LANGS: ["ar"],
    I18N_CACHE_MINUTES: 60,          // مدة كاش الترجمات في المتصفح
    SUB_CHECK_MINUTES: 10,           // كل كم دقيقة يُعاد فحص الاشتراك من السيرفر
    RENEW_URL: "https://www.entervia.co/checkout/77",
    PORTAL_URL: "https://portal.farouk-grup.com/",

    // الشاملة برو (البرنامج): رابط المنصة العام لروابط وQR المتجر الإلكتروني
    PUBLIC_APP_URL: "https://shamelah-pro.com",
    // نطاقات المنصة نفسها؛ أي نطاق آخر يُعامل كنطاق خاص لمتجر مشترك
    APP_HOSTS: ["shamelah-pro.com", "www.shamelah-pro.com", "portal.farouk-grup.com", "localhost", "127.0.0.1"],
    STORE_CNAME: "shamelah-pro.com",

    // الشاملة برو 8.0: الروابط السريعة أسفل القائمة الجانبية
    OFFICIAL_URL: "https://www.farouk-grup.com/",
    SURVEY_URL: { ar: "survey.html?lang=ar", en: "survey.html?lang=en", tr: "survey.html?lang=tr" },
    SUPPORT_EMAIL: "faroukgrup@gmail.com"
};

// منصة واحدة: صفحات البرنامج والبوابة لا تُفتح داخل إطار (يمنع ظهور "شاشة داخل شاشة")
(function () {
    try {
        if (window.top !== window.self && !/\/tools\//.test(location.pathname) && window.top.location.origin === location.origin) {
            window.top.location.replace(location.href);
        }
    } catch (e) {}
})();
