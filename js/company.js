/* ============================================================
   company.js — شاشة الشركة الأولى (قراءة فقط)
   البيانات تصل من Edge Function erp-api، وليس من PostgREST مباشرة.
   ============================================================ */
(function () {
  "use strict";

  var PLANS = { trial: "تجريبية", standard: "أساسية", professional: "احترافية", enterprise: "مؤسسية" };
  var KINDS = { main: "رئيسي", kitchen: "مطبخ", store: "مستودع", transit: "عبور", quarantine: "حجر" };
  var PERIODS = { open: "مفتوحة", soft_closed: "إغلاق مؤقت", closed: "مغلقة" };
  var RECORD = { active: "نشط", closed: "مغلق" };
  var COUNTRIES = { SA: "السعودية", AE: "الإمارات", EG: "مصر", KW: "الكويت", QA: "قطر", BH: "البحرين", OM: "عُمان", JO: "الأردن", IQ: "العراق", TR: "تركيا" };
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  var nf = null;
  function num(value) {
    var n = Number(value);
    if (!isFinite(n)) return "—";
    if (!nf) {
      try { nf = new Intl.NumberFormat("en-US"); } catch (e) { nf = null; }
    }
    return nf ? nf.format(n) : String(n);
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function badge(text, kind) {
    var span = el("span", "badge " + (kind || "neutral"), text);
    return span;
  }

  function fillKv(id, rows, hidden) {
    var dl = SPUI.$("#" + id);
    if (!dl) return;
    dl.innerHTML = "";
    dl.classList.toggle("hidden", !!hidden);
    (rows || []).forEach(function (row) {
      var value = row[1] == null || row[1] === "" ? "—" : row[1];
      var dd = el("dd", null, value);
      if (row[2]) dd.setAttribute("dir", row[2]);
      dl.appendChild(el("dt", null, row[0]));
      dl.appendChild(dd);
    });
  }

  function day(value) {
    if (!value) return "—";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    if (!m) return SPUI.fmtDate(value);
    var month = MONTHS[Number(m[2]) - 1] || m[2];
    return String(Number(m[3])) + " " + month + " " + m[1];
  }

  function stamp(value) {
    if (!value) return "—";
    var d = new Date(value);
    if (isNaN(d.getTime())) return "—";
    function p2(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "/" + p2(d.getMonth() + 1) + "/" + p2(d.getDate()) +
      " " + p2(d.getHours()) + ":" + p2(d.getMinutes());
  }

  function currency(code) {
    var map = { SAR: "ريال سعودي", AED: "درهم إماراتي", EGP: "جنيه مصري", KWD: "دينار كويتي", QAR: "ريال قطري", USD: "دولار أمريكي", EUR: "يورو" };
    var key = String(code || "").toUpperCase();
    if (!key) return "—";
    return (map[key] ? map[key] + " (" + key + ")" : key);
  }

  function stat(label, value, hint) {
    var box = el("div", "stat");
    box.appendChild(el("div", "v", value));
    box.appendChild(el("div", "k", label));
    if (hint) box.appendChild(el("div", "h", hint));
    return box;
  }

  function row(cells) {
    var tr = document.createElement("tr");
    cells.forEach(function (cell) {
      var td = el("td");
      if (cell && cell.nodeType) td.appendChild(cell);
      else td.textContent = cell == null || cell === "" ? "—" : String(cell);
      tr.appendChild(td);
    });
    return tr;
  }

  function recordBadge(status) {
    return badge(RECORD[status] || status || "—", status === "active" ? "ok" : "neutral");
  }

  function render(data) {
    var company = data.company || {};
    var tenant = data.tenant || {};
    var counts = data.counts || {};
    var branches = Array.isArray(data.branches) ? data.branches : [];
    var warehouses = Array.isArray(data.warehouses) ? data.warehouses : [];

    SPUI.text(SPUI.$("#c-name"), company.name || tenant.name || "شركتي");
    SPUI.text(
      SPUI.$("#c-sub"),
      "رمز الشركة " + (company.code || "—") + " • " + currency(company.currency || tenant.currency)
    );

    var badges = SPUI.$("#c-badges");
    badges.innerHTML = "";
    badges.appendChild(badge(tenant.status === "active" ? "اشتراك نشط" : "اشتراك غير نشط", tenant.status === "active" ? "ok" : "bad"));
    if (tenant.plan) badges.appendChild(badge("خطة " + (PLANS[tenant.plan] || tenant.plan), "gold"));

    var stats = SPUI.$("#c-stats");
    stats.innerHTML = "";
    stats.appendChild(stat("الفروع", num(counts.branches != null ? counts.branches : branches.length)));
    stats.appendChild(stat("المخازن", num(counts.warehouses != null ? counts.warehouses : warehouses.length)));
    stats.appendChild(stat("المستخدمون", num(counts.users), "عضوية نشطة"));
    stats.appendChild(stat("الحسابات", num(counts.accounts), "دليل الحسابات"));
    stats.appendChild(stat("الفترات المفتوحة", num(counts.open_periods)));
    stats.appendChild(stat("القيود المرحّلة", num(counts.posted_entries), "مسودات: " + num(counts.draft_entries)));

    fillKv("c-info", [
      ["رمز الشركة", company.code, "ltr"],
      ["الاسم القانوني", company.legal_name],
      ["الرقم الضريبي", company.tax_no, "ltr"],
      ["الدولة", COUNTRIES[company.country] || company.country],
      ["العملة", currency(company.currency)],
      ["بداية السنة المالية", MONTHS[Number(company.fiscal_year_start_month) - 1] || company.fiscal_year_start_month],
      ["الأسعار تشمل الضريبة", company.price_includes_tax ? "نعم" : "لا"],
      ["تاريخ الإنشاء", day(company.created_at)]
    ]);

    var p = data.period;
    if (p && p.fiscal_year) {
      SPUI.show("c-period-empty", false);
      fillKv("c-period", [
        ["السنة المالية", p.fiscal_year],
        ["الفترة", p.period_no],
        ["من", day(p.starts_on)],
        ["إلى", day(p.ends_on)],
        ["الحالة", PERIODS[p.status] || p.status]
      ]);
    } else {
      fillKv("c-period", [], true);
      SPUI.show("c-period-empty", true);
    }

    var btbody = SPUI.$("#c-branches");
    btbody.innerHTML = "";
    branches.forEach(function (b) {
      btbody.appendChild(row([b.code, b.name, recordBadge(b.status)]));
    });
    SPUI.show("c-branches-wrap", branches.length > 0);
    SPUI.show("c-branches-empty", branches.length === 0);
    SPUI.text(SPUI.$("#c-branches-count"), num(counts.branches != null ? counts.branches : branches.length) + " فرع");

    var wtbody = SPUI.$("#c-warehouses");
    wtbody.innerHTML = "";
    warehouses.forEach(function (w) {
      wtbody.appendChild(row([
        w.code,
        w.name,
        KINDS[w.kind] || w.kind,
        w.branch || "—",
        recordBadge(w.status)
      ]));
    });
    SPUI.show("c-warehouses-wrap", warehouses.length > 0);
    SPUI.show("c-warehouses-empty", warehouses.length === 0);
    SPUI.text(SPUI.$("#c-warehouses-count"), num(counts.warehouses != null ? counts.warehouses : warehouses.length) + " مخزن");

    var src = SPUI.$("#c-source");
    src.innerHTML = "";
    src.appendChild(document.createTextNode("المصدر: دالة "));
    var fnCode = el("bdi", null, "erp-api");
    fnCode.setAttribute("dir", "ltr");
    src.appendChild(fnCode);
    src.appendChild(document.createTextNode(" على Supabase — قراءة فقط • آخر تحديث: "));
    var when = el("bdi", null, stamp(data.generated_at));
    when.setAttribute("dir", "ltr");
    src.appendChild(when);

    SPUI.show("screen-loading", false);
    SPUI.show("screen-prompt", false);
    SPUI.show("screen-error", false);
    SPUI.show("screen-main", true);
    SPUI.show("screen-logout", true);
  }

  function hintFor(err) {
    if (!err) return "";
    if (err.code === "SQL_MISSING") return "شغّله من SQL Editor بصلاحية postgres، ثم أعد المحاولة.";
    if (err.status === 404) return "انشر الدالة من الطرفية: supabase functions deploy erp-api --no-verify-jwt";
    if (err.status === 403) return "الحساب يجب أن يكون معتمداً واشتراكه نشطاً. راجع بوابة المشترك أو إدارة المنصة.";
    if (err.status === 409) return "أعد الاعتماد من لوحة الإدارة أو راجع تهيئة الشركة في قاعدة البيانات.";
    return "";
  }

  function showError(message, hint) {
    SPUI.setMsg("screen-error-msg", message || "تعذر تحميل البيانات.", "error");
    var hintEl = SPUI.$("#screen-error-hint");
    if (hint) {
      hintEl.textContent = hint;
      hintEl.classList.remove("hidden");
    } else {
      hintEl.textContent = "";
      hintEl.classList.add("hidden");
    }
    SPUI.show("screen-loading", false);
    SPUI.show("screen-main", false);
    SPUI.show("screen-prompt", false);
    SPUI.show("screen-error", true);
    SPUI.show("screen-logout", false);
  }

  function showPrompt() {
    SPUI.show("screen-loading", false);
    SPUI.show("screen-main", false);
    SPUI.show("screen-error", false);
    SPUI.show("screen-prompt", true);
    SPUI.show("screen-logout", false);
  }

  async function load(isRefresh) {
    SPUI.show("screen-prompt", false);
    SPUI.show("screen-error", false);
    SPUI.show("screen-main", false);
    SPUI.show("screen-loading", true);
    SPUI.show("screen-logout", true);

    var cfg = window.SP_CONFIG || {};
    var fnName = cfg.ERP_FUNCTION || "erp-api";

    try {
      var res = await SB.fn(fnName, { action: "company" });
      if (!res || !res.data) throw new Error("استجابة فارغة من الدالة.");
      render(res.data);
      if (isRefresh) SPUI.toast("تم تحديث بيانات الشركة", "ok");
    } catch (err) {
      if (err && err.status === 401) {
        showPrompt();
        return;
      }
      showError(err && err.message, hintFor(err));
    }
  }

  function init() {
    SPUI.show("screen-loading", false);
    SPUI.show("screen-main", false);
    SPUI.show("screen-error", false);
    SPUI.show("screen-prompt", false);
    SPUI.show("screen-logout", false);

    if (!SB.configured) {
      showError(
        "إعدادات Supabase ناقصة في js/config.js.",
        "أضف SUPABASE_URL وSUPABASE_ANON_KEY ثم أعد نشر الصفحة."
      );
      return;
    }
    if (!SB.session()) {
      showPrompt();
      return;
    }
    load(false);
  }

  var retry = SPUI.$("#screen-retry");
  if (retry) retry.addEventListener("click", function () { load(false); });

  var refresh = SPUI.$("#c-refresh");
  if (refresh) {
    refresh.addEventListener("click", async function () {
      SPUI.busy(refresh, true, "جارٍ التحديث…");
      await load(true);
      SPUI.busy(refresh, false);
    });
  }

  var logout = SPUI.$("#screen-logout");
  if (logout) {
    logout.addEventListener("click", async function () {
      await SB.signOut();
      window.location.href = "index.html";
    });
  }

  init();
})();
