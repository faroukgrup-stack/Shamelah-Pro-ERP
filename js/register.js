/* ============================================================
   register.js — إنشاء هوية الدخول + طلب تسجيل شركة
   الترتيب: Supabase Auth (كلمة المرور) ← ثم gateway_signup (الطلب)
   ============================================================ */
(function () {
  "use strict";

  var form = SPUI.$("#register-form");
  var btn = SPUI.$("#reg-btn");
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var CODE_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;

  function fail(text) { SPUI.setMsg("#reg-msg", text, "error"); }

  if (!form) return;

  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    if (!SPUI.requireConfig()) return;

    var company = SPUI.val("reg-company");
    var owner = SPUI.val("reg-owner");
    var email = SPUI.val("reg-email").toLowerCase();
    var phone = SPUI.val("reg-phone");
    var currency = SPUI.val("reg-currency") || "SAR";
    var pass = SPUI.$("#reg-pass").value;
    var pass2 = SPUI.$("#reg-pass2").value;
    var code = SPUI.val("reg-code").toLowerCase();
    var note = SPUI.val("reg-note");
    var terms = SPUI.$("#reg-terms").checked;

    if (company.length < 2) return fail("أدخل اسم الشركة (حرفان على الأقل).");
    if (owner.length < 2) return fail("أدخل اسم المالك (حرفان على الأقل).");
    if (!EMAIL_RE.test(email)) return fail("البريد الإلكتروني غير صالح.");
    if (phone.length > 32) return fail("رقم الجوال أطول من المسموح.");
    if (pass.length < 10) return fail("كلمة المرور يجب أن تكون ١٠ أحرف على الأقل.");
    if (pass !== pass2) return fail("كلمة المرور وتأكيدها غير متطابقين.");
    if (code && !CODE_RE.test(code)) return fail("رمز الشركة: حروف لاتينية صغيرة وأرقام وشرطات، ٣–٣٢ محرفاً.");
    if (!terms) return fail("يجب الإقرار بصحة البيانات قبل الإرسال.");

    SPUI.busy(btn, true, "جارٍ إرسال الطلب…");
    SPUI.setMsg("#reg-msg", "");

    var signup;
    try {
      signup = await SB.signUp(email, pass);
    } catch (err) {
      SPUI.busy(btn, false);
      fail(err.message || "تعذر إنشاء هوية الدخول.");
      return;
    }

    try {
      var res = await SB.rpc("gateway_signup", {
        p_company_name: company,
        p_owner_name: owner,
        p_email: email,
        p_phone: phone,
        p_currency: currency,
        p_note: note,
        p_tenant_code: code || null
      });

      form.classList.add("hidden");
      SPUI.show("register-success", true);
      SPUI.text(SPUI.$("#success-code"), (res && res.tenant_code) || "—");

      var noteEl = SPUI.$("#success-note");
      var parts = [];
      parts.push("طلب شركة «" + company + "» صار قيد المراجعة.");
      if (signup && signup.needsConfirm) {
        parts.push("أرسلنا رسالة تأكيد إلى " + email + " — أكّد بريدك ثم انتظر اعتماد الطلب.");
      } else if (signup && signup.duplicate) {
        parts.push("هذا البريد له هوية دخول سابقة؛ استخدم كلمة المرور السابقة عند الدخول.");
      } else {
        parts.push("بعد اعتماد الإدارة، ادخل بنفس البريد وكلمة المرور.");
      }
      noteEl.textContent = parts.join(" ");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      fail(err.message || "تعذر تسجيل الطلب.");
    } finally {
      SPUI.busy(btn, false);
    }
  });
})();
