/**
 * fg-boot.js — الشاملة برو 8.1
 * ------------------------------------------------------------------
 * الأدوات لم تعد صفحات مستقلة: كل أداة تعمل داخل البرنامج نفسه (app.html) بدون إطار،
 * يقرأ js/sp/toolhost.js محتوى tools/toolN.html ويشغّل js/tools/toolN.js داخل الصفحة.
 * هذا الملف يبقى فقط لتحويل أي رابط قديم مباشر للأداة إلى رابط البرنامج الموحد
 * (رابط واحد، مرجعية واحدة، برنامج واحد).
 */
(function () {
    "use strict";
    var meta = document.querySelector('meta[name="fg-tool"]');
    var tool = meta ? meta.getAttribute("content") : "";
    var qs = new URLSearchParams(location.search);
    var study = qs.get("study");
    if (qs.get("lang")) { try { localStorage.setItem("appLanguage", qs.get("lang")); localStorage.setItem("sp_lang", qs.get("lang")); } catch (e) {} }
    document.documentElement.style.visibility = "hidden";
    location.replace("../app.html#/tool?id=" + encodeURIComponent(tool || "") + (study ? "&study=" + encodeURIComponent(study) : ""));
})();
