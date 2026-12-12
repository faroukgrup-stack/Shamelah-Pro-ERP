/* ============================================================
   ui.js — أدوات واجهة مشتركة (رسائل، توست، حالات، تنسيق)
   ============================================================ */
(function (global) {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function text(el, value) { if (el) el.textContent = value == null ? "" : String(value); }

  function byId(elOrId) {
    if (typeof elOrId !== "string") return elOrId;
    var id = elOrId.charAt(0) === "#" ? elOrId.slice(1) : elOrId;
    return document.getElementById(id) || $(elOrId);
  }

  function setMsg(elOrId, message, kind) {
    var el = byId(elOrId);
    if (!el) return;
    el.className = "msg" + (kind ? " " + kind : "");
    el.textContent = message || "";
    if (!message) el.className = "msg";
  }

  function toast(message, kind) {
    var host = $("#toast-host");
    if (!host) {
      host = document.createElement("div");
      host.id = "toast-host";
      host.className = "toast-host";
      document.body.appendChild(host);
    }
    var t = document.createElement("div");
    t.className = "toast" + (kind ? " " + kind : "");
    t.textContent = message;
    host.appendChild(t);
    setTimeout(function () { t.remove(); }, 4200);
  }

  function busy(btn, isBusy, busyLabel) {
    if (!btn) return;
    if (isBusy) {
      btn.dataset.label = btn.textContent;
      btn.disabled = true;
      btn.textContent = busyLabel || "جارٍ التنفيذ…";
    } else {
      btn.disabled = false;
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
    }
  }

  function fmtDate(value) {
    if (!value) return "—";
    var d = new Date(value);
    if (isNaN(d.getTime())) return "—";
    try {
      return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(d);
    } catch (e) { return d.toISOString().slice(0, 16).replace("T", " "); }
  }

  var STATUS = {
    active: { label: "نشط", cls: "ok" },
    pending: { label: "قيد المراجعة", cls: "warn" },
    approved: { label: "معتمد", cls: "ok" },
    rejected: { label: "مرفوض", cls: "bad" },
    none: { label: "لا يوجد طلب", cls: "neutral" },
    anonymous: { label: "غير مسجّل", cls: "neutral" }
  };

  function statusMeta(key) { return STATUS[key] || { label: key || "—", cls: "neutral" }; }

  function statusBadge(key) {
    var m = statusMeta(key);
    var span = document.createElement("span");
    span.className = "badge " + m.cls;
    span.textContent = m.label;
    return span;
  }

  function val(id) {
    var el = $("#" + id);
    return el ? String(el.value || "").trim() : "";
  }

  function show(id, visible) {
    var el = $("#" + id);
    if (el) el.classList.toggle("hidden", !visible);
  }

  function configBanner() {
    if (global.SB && global.SB.configured) return;
    if ($("#config-banner")) return;
    var bar = document.createElement("div");
    bar.id = "config-banner";
    bar.className = "banner-config";
    bar.innerHTML =
      '<div class="container">لم يُضبط اتصال Supabase بعد — عدّل <b>site/js/config.js</b> ' +
      "وأضف Project URL ومفتاح anon ثم أعد نشر الصفحة.</div>";
    document.body.insertBefore(bar, document.body.firstChild);
  }

  function requireConfig() {
    if (global.SB && global.SB.configured) return true;
    toast("إعدادات Supabase ناقصة في js/config.js", "error");
    return false;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", configBanner);
  } else {
    configBanner();
  }

  global.SPUI = {
    $: $, $$: $$, text: text, setMsg: setMsg, toast: toast, busy: busy,
    fmtDate: fmtDate, statusMeta: statusMeta, statusBadge: statusBadge,
    val: val, show: show, requireConfig: requireConfig, configBanner: configBanner
  };
})(window);
