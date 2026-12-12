/* ============================================================
   survey.js — إرسال استبيان قصير إلى gateway.surveys
   ============================================================ */
(function () {
  "use strict";

  var form = SPUI.$("#survey-form");
  var btn = SPUI.$("#sv-btn");
  if (!form) return;

  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    if (!SPUI.requireConfig()) return;

    var systems = SPUI.$$("#sv-systems input:checked").map(function (el) { return el.value; });
    var email = SPUI.val("sv-email").toLowerCase();

    var answers = {
      sector: SPUI.val("sv-sector"),
      employees: SPUI.val("sv-size"),
      branches: SPUI.val("sv-branches") || "0",
      systems: systems,
      challenge: SPUI.val("sv-challenge"),
      page: "survey",
      lang: "ar"
    };

    SPUI.busy(btn, true, "جارٍ الإرسال…");
    SPUI.setMsg("#sv-msg", "");
    try {
      await SB.rpc("gateway_survey", { p_answers: answers, p_email: email });
      form.classList.add("hidden");
      SPUI.show("survey-success", true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      SPUI.setMsg("#sv-msg", err.message || "تعذر إرسال الاستبيان.", "error");
    } finally {
      SPUI.busy(btn, false);
    }
  });
})();
