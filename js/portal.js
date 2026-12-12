/* ============================================================
   portal.js — بوابة المشترك: تعرض حالة الحساب وبيانات الشركة
   ============================================================ */
(function () {
  "use strict";

  var PLANS = { trial: "تجريبية", standard: "أساسية", professional: "احترافية", enterprise: "مؤسسية" };

  function show(id, on) { SPUI.show(id, on); }

  function setKv(id, value) { SPUI.text(SPUI.$("#" + id), value || "—"); }

  function render(me) {
    show("portal-login-prompt", false);
    show("portal-main", true);

    var badgeWrap = SPUI.$("#p-badge");
    badgeWrap.innerHTML = "";
    badgeWrap.appendChild(SPUI.statusBadge(me.status));

    setKv("p-email", me.email);
    setKv("p-since", SPUI.fmtDate(me.request_created_at));

    var erp = SPUI.$("#portal-erp-link");
    var companyLink = SPUI.$("#portal-company-link");
    var erpNote = SPUI.$("#portal-erp-note");
    var adminLink = SPUI.$("#portal-admin-link");

    erp.hidden = true;
    companyLink.hidden = true;
    erpNote.classList.add("hidden");
    adminLink.hidden = !me.is_admin;

    if (me.status === "active") {
      SPUI.text(SPUI.$("#p-tenant"), me.tenant_name || "شركتك");
      SPUI.text(SPUI.$("#p-sub"), "حساب نشط — " + (me.tenant_code || ""));
      setKv("p-code", me.tenant_code);
      setKv("p-plan", PLANS[me.plan] || me.plan);

      companyLink.hidden = false;

      var cfg = window.SP_CONFIG || {};
      if (cfg.ERP_APP_URL) {
        erp.href = cfg.ERP_APP_URL;
        erp.hidden = false;
      } else {
        erpNote.textContent =
          "حسابك جاهز. تعرض «شاشة الشركة» بيانات شركتك عبر Edge Function، " +
          "أما بقية شاشات ERP فتحتاج مسارات مشابهة لكل شاشة.";
        erpNote.classList.remove("hidden");
      }
      return;
    }

    // حالات غير نشطة
    SPUI.text(SPUI.$("#p-tenant"), me.company_name || "طلب التسجيل");
    setKv("p-code", me.tenant_code);
    setKv("p-plan", "—");

    if (me.status === "pending") {
      SPUI.text(SPUI.$("#p-sub"), "قيد المراجعة");
      SPUI.setMsg("#portal-msg", "طلبك قيد المراجعة من إدارة المنصة. لا تحتاج إلى إجراء الآن.", "warn");
    } else if (me.status === "rejected") {
      SPUI.text(SPUI.$("#p-sub"), "مرفوض");
      SPUI.setMsg("#portal-msg", "تم رفض الطلب" + (me.reject_reason ? ": " + me.reject_reason : "."), "error");
    } else {
      SPUI.text(SPUI.$("#p-sub"), "لا يوجد طلب");
      SPUI.setMsg("#portal-msg", "لا يوجد طلب تسجيل مرتبط بهذا البريد.", "info");
    }
  }

  function setLogoutVisible(on) {
    var b = SPUI.$("#portal-logout");
    if (b) b.classList.toggle("hidden", !on);
  }

  async function init() {
    if (!SB.configured) { setLogoutVisible(false); show("portal-login-prompt", true); return; }
    if (!SB.session()) { setLogoutVisible(false); show("portal-login-prompt", true); return; }
    setLogoutVisible(true);

    try {
      var me = await SB.me();
      if (!me || me.status === "anonymous") { show("portal-login-prompt", true); return; }
      render(me);
    } catch (err) {
      show("portal-login-prompt", true);
      if (err && err.status === 401) await SB.signOut();
    }
  }

  var logout = SPUI.$("#portal-logout");
  if (logout) {
    logout.addEventListener("click", async function () {
      await SB.signOut();
      window.location.href = "index.html";
    });
  }

  init();
})();
