/* ============================================================
   admin.js — مراجعة طلبات التسجيل واعتمادها/رفضها
   كل القراءة والكتابة عبر دوال gateway_* المحمية في قاعدة البيانات.
   ============================================================ */
(function () {
  "use strict";

  var state = { status: "pending", rejectId: null, rejectCompany: "" };

  var elLogin = SPUI.$("#admin-login");
  var elDash = SPUI.$("#admin-dash");
  var elList = SPUI.$("#request-list");
  var dlg = SPUI.$("#reject-dialog");

  function showLogin(msg) {
    elDash.classList.add("hidden");
    elLogin.classList.remove("hidden");
    if (msg) SPUI.setMsg("#admin-login-msg", msg, "error");
  }

  function showDash(me) {
    elLogin.classList.add("hidden");
    elDash.classList.remove("hidden");
    SPUI.text(SPUI.$("#admin-who"), me.email || SB.email() || "—");
  }

  function line(label, value) {
    var div = document.createElement("div");
    var span = document.createElement("span");
    span.textContent = label + ": ";
    div.appendChild(span);
    div.appendChild(document.createTextNode(value == null || value === "" ? "—" : String(value)));
    return div;
  }

  function actionBtn(label, cls, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn " + cls + " small";
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function renderRequest(r) {
    var card = document.createElement("article");
    card.className = "request";

    var top = document.createElement("div");
    top.className = "request-top";

    var info = document.createElement("div");
    var title = document.createElement("p");
    title.className = "request-title";
    title.textContent = r.company_name || r.tenant_name || "شركة";
    var meta = document.createElement("p");
    meta.className = "request-meta";
    meta.textContent = [r.owner_name, r.owner_email, r.phone].filter(Boolean).join(" • ");
    info.appendChild(title);
    info.appendChild(meta);

    var badgeWrap = document.createElement("div");
    badgeWrap.appendChild(SPUI.statusBadge(r.status));

    top.appendChild(info);
    top.appendChild(badgeWrap);
    card.appendChild(top);

    var body = document.createElement("div");
    body.className = "request-body";
    body.appendChild(line("رمز الشركة", r.tenant_code));
    body.appendChild(line("العملة", r.currency));
    body.appendChild(line("تاريخ الطلب", SPUI.fmtDate(r.created_at)));
    if (r.decided_at) body.appendChild(line("تاريخ القرار", SPUI.fmtDate(r.decided_at)));
    if (r.decided_by) body.appendChild(line("قرّره", r.decided_by));
    card.appendChild(body);

    if (r.note) {
      var n = document.createElement("div");
      n.className = "request-note";
      n.textContent = "ملاحظة صاحب الطلب: " + r.note;
      card.appendChild(n);
    }
    if (r.reject_reason) {
      var rr = document.createElement("div");
      rr.className = "request-note";
      rr.textContent = "سبب الرفض: " + r.reject_reason;
      card.appendChild(rr);
    }

    if (r.status === "pending") {
      var actions = document.createElement("div");
      actions.className = "request-actions";

      actions.appendChild(actionBtn("اعتماد", "", async function (ev) {
        if (!window.confirm('اعتماد طلب "' + (r.company_name || "") + '" وإنشاء الشركة كاملة؟')) return;
        var b = ev.currentTarget;
        SPUI.busy(b, true, "جارٍ الاعتماد…");
        try {
          await SB.rpc("gateway_approve", { p_id: r.id });
          SPUI.toast("تم اعتماد الطلب وتهيئة الشركة", "ok");
          load();
        } catch (err) {
          SPUI.toast(err.message || "تعذر الاعتماد", "error");
          SPUI.busy(b, false);
        }
      }));

      actions.appendChild(actionBtn("رفض", "secondary", function () {
        state.rejectId = r.id;
        state.rejectCompany = r.company_name || "";
        SPUI.$("#reject-reason").value = "";
        SPUI.setMsg("#reject-msg", "");
        if (typeof dlg.showModal === "function") dlg.showModal();
        else dlg.setAttribute("open", "");
      }));

      card.appendChild(actions);
    }

    return card;
  }

  function updateCounts(counts) {
    if (!counts) return;
    SPUI.$$("#admin-tabs [data-count]").forEach(function (el) {
      var n = counts[el.getAttribute("data-count")];
      el.textContent = n == null ? "" : " (" + n + ")";
    });
  }

  async function load() {
    SPUI.setMsg("#admin-msg", "");
    elList.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
    try {
      var res = await SB.rpc("gateway_list_signups", { p_status: state.status });
      var reqs = (res && res.requests) || [];
      updateCounts(res && res.counts);

      elList.innerHTML = "";
      if (!reqs.length) {
        var empty = document.createElement("div");
        empty.className = "empty";
        empty.textContent = state.status === "pending"
          ? "لا توجد طلبات قيد المراجعة."
          : "لا توجد طلبات في هذه الحالة.";
        elList.appendChild(empty);
        return;
      }
      reqs.forEach(function (r) { elList.appendChild(renderRequest(r)); });
    } catch (err) {
      elList.innerHTML = "";
      var e = document.createElement("div");
      e.className = "empty";
      e.textContent = "تعذر تحميل الطلبات.";
      elList.appendChild(e);
      SPUI.setMsg("#admin-msg", err.message || "خطأ غير متوقع", "error");
    }
  }

  async function boot() {
    if (!SB.session()) { showLogin(); return; }
    try {
      var me = await SB.me();
      if (!me || !me.is_admin) {
        showLogin("هذا الحساب ليس من إدارة المنصة.");
        return;
      }
      showDash(me);
      await load();
    } catch (err) {
      showLogin(err.message || "تعذر التحقق من الجلسة.");
    }
  }

  var loginForm = SPUI.$("#admin-login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      if (!SPUI.requireConfig()) return;
      var mail = SPUI.val("admin-email").toLowerCase();
      var pass = SPUI.$("#admin-pass").value;
      if (!mail || !pass) { SPUI.setMsg("#admin-login-msg", "أدخل البريد وكلمة المرور.", "error"); return; }

      var btn = SPUI.$("#admin-login-btn");
      SPUI.busy(btn, true, "جارٍ التحقق…");
      SPUI.setMsg("#admin-login-msg", "");
      try {
        await SB.signIn(mail, pass);
        var me = await SB.me();
        if (!me || !me.is_admin) {
          await SB.signOut();
          SPUI.setMsg("#admin-login-msg", "هذا الحساب ليس من إدارة المنصة.", "error");
          return;
        }
        showDash(me);
        await load();
      } catch (err) {
        SPUI.setMsg("#admin-login-msg", err.message || "تعذر تسجيل الدخول.", "error");
      } finally {
        SPUI.busy(btn, false);
      }
    });
  }

  SPUI.$$("#admin-tabs [data-status]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      state.status = tab.getAttribute("data-status");
      SPUI.$$("#admin-tabs [data-status]").forEach(function (t) {
        t.setAttribute("aria-selected", t === tab ? "true" : "false");
      });
      load();
    });
  });

  var refresh = SPUI.$("#admin-refresh");
  if (refresh) refresh.addEventListener("click", load);

  var logout = SPUI.$("#admin-logout");
  if (logout) logout.addEventListener("click", async function () {
    await SB.signOut();
    window.location.href = "index.html";
  });

  var rejectForm = SPUI.$("#reject-form");
  if (rejectForm) {
    rejectForm.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      var reason = SPUI.val("reject-reason");
      if (!reason) { SPUI.setMsg("#reject-msg", "سبب الرفض مطلوب.", "error"); return; }

      var btn = SPUI.$("#reject-confirm");
      SPUI.busy(btn, true, "جارٍ الرفض…");
      try {
        await SB.rpc("gateway_reject", { p_id: state.rejectId, p_reason: reason });
        dlg.close();
        SPUI.toast("تم رفض الطلب", "ok");
        load();
      } catch (err) {
        SPUI.setMsg("#reject-msg", err.message || "تعذر رفض الطلب.", "error");
      } finally {
        SPUI.busy(btn, false);
      }
    });
  }

  var cancel = SPUI.$("#reject-cancel");
  if (cancel) cancel.addEventListener("click", function () { dlg.close(); });

  boot();
})();
