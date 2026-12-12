/* ============================================================
   إعدادات البوابة — الملف الوحيد الذي تعدّله قبل النشر.
   لا تكتب هنا أي مفتاح سري (secret / service_role). المفتاح العام فقط.
   ============================================================ */
window.SP_CONFIG = {
  /* من: Supabase > Project Settings > API
     Project URL مثال: https://abcdefghijklmno.supabase.co */
  SUPABASE_URL: "https://xlazeqjloclgychcdbcz.supabase.co",

  /* المفتاح العام publishable — آمن للنشر في المتصفح. لا تضع secret هنا. */
  SUPABASE_ANON_KEY: "sb_publishable_OOi6FUtLzF7Db_c7Q9N2Og_cKGkrpz2",

  /* اسم المنصة كما يظهر في العناوين */
  BRAND_AR: "الشاملة برو",
  BRAND_EN: "SHAMELAH PRO",

  /* اسم Edge Function التي تخدم شاشة الشركة (supabase/functions/erp-api). */
  ERP_FUNCTION: "erp-api",

  /* رابط نظام ERP بعد ربط واجهته بـSupabase (اتركه فارغاً الآن).
     إن تُرك فارغاً تظهر في بوابة المشترك ملاحظة أن الواجهة قيد الربط. */
  ERP_APP_URL: "",

  /* قنوات الدعم (اختياري) */
  SUPPORT_EMAIL: "",
  SUPPORT_WHATSAPP: ""
};
