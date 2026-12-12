/* ============================================================
   index.js — دخول المشتركين من صفحة الهبوط
   ============================================================ */
(function () {
  "use strict";

  var form = SPUI.$("#login-form");
  var btn = SPUI.$("#login-btn");

  function message(kind, text, linkHref, linkText) {
    var box = SPUI.$("#login-msg");
    SPUI.setMsg(box, text, kind);
    if (linkHref) {
      box.appendChild(document.createTextNode(" "));
      var a = document.createElement("a");
      a.href = linkHref;
      a.textContent = linkText || "هنا";
      box.appendChild(a);
    }
  }

  function route(me) {
    if (!me) return;
    if (me.status === "active") { window.location.replace("portal.html"); return; }
    if (me.is_admin) { window.location.replace("admin.html"); return; }
    if (me.status === "pending") {
      message("warn", "طلبك قيد المراجعة من إدارة المنصة. سجّل الدخول مرة أخرى بعد الاعتماد.", "register.html", "تفاصيل التسجيل");
      return;
    }
    if (me.status === "rejected") {
      message("error", "تم رفض طلبك" + (me.reject_reason ? ": " + me.reject_reason : "") + ".", "register.html", "إعادة التسجيل");
      return;
    }
    message("info", "لا يوجد طلب تسجيل بهذا البريد.", "register.html", "سجّل شركتك الآن");
  }

  // جلسة سابقة: تحقق من الحالة مباشرة
  if (SB.session()) {
    var mail = SPUI.$("#login-email");
    if (mail) mail.value = SB.email();
    SB.me().then(route).catch(function () { /* تبقى الصفحة قابلة للدخول */ });
  }

  if (form) {
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      if (!SPUI.requireConfig()) return;

      var mail = SPUI.val("login-email").toLowerCase();
      var pass = SPUI.val("login-password");
      if (!mail || !pass) { message("error", "أدخل البريد وكلمة المرور."); return; }

      SPUI.busy(btn, true, "جارٍ التحقق…");
      SPUI.setMsg("#login-msg", "");
      try {
        await SB.signIn(mail, pass);
        var me = await SB.me();
        route(me);
      } catch (err) {
        message("error", err.message || "تعذر تسجيل الدخول.");
      } finally {
        SPUI.busy(btn, false);
      }
    });
  }
})();
