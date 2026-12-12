/* ============================================================
   sb.js — عميل Supabase مصغّر (بدون أي مكتبة خارجية)
   يتصل بـ: GoTrue (/auth/v1) و PostgREST (/rest/v1) عبر fetch فقط.
   لهذا لا تحتاج البوابة إلى أي CDN أو خدمة أخرى غير Supabase وGitHub.
   ============================================================ */
(function (global) {
  "use strict";

  var cfg = global.SP_CONFIG || {};
  var BASE = String(cfg.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  var KEY = String(cfg.SUPABASE_ANON_KEY || "").trim();
  var STORE = "sp_gateway_session_v1";

  var configured =
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(BASE) &&
    KEY.length > 40 &&
    !/YOUR|REPLACE|EXAMPLE/i.test(BASE + KEY);

  function read() {
    try {
      var raw = global.localStorage.getItem(STORE);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.access_token) return null;
      return s;
    } catch (e) { return null; }
  }

  function write(payload, fallbackEmail) {
    var prev = read();
    var s = {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token || (prev ? prev.refresh_token : ""),
      expires_at: Date.now() + ((Number(payload.expires_in) || 3600) * 1000) - 60000,
      email: (payload.user && payload.user.email) || fallbackEmail || (prev ? prev.email : "")
    };
    global.localStorage.setItem(STORE, JSON.stringify(s));
    return s;
  }

  function clear() {
    try { global.localStorage.removeItem(STORE); } catch (e) {}
  }

  function session() { return read(); }
  function email() { var s = read(); return s ? s.email : ""; }
  function accessToken() { var s = read(); return s ? s.access_token : ""; }

  async function parse(res) {
    var text = "";
    try { text = await res.text(); } catch (e) { text = ""; }
    if (!text) return null;
    try { return JSON.parse(text); } catch (e) { return text; }
  }

  function pickMessage(data) {
    if (!data) return "";
    if (typeof data === "string") return data;
    return (
      data.message || data.msg || data.error_description ||
      data.error || data.hint || data.details || ""
    );
  }

  function friendly(raw, status, kind) {
    var m = String(pickMessage(raw) || "");
    var low = m.toLowerCase();

    if (low.indexOf("invalid login credentials") >= 0) return "البريد أو كلمة المرور غير صحيحة";
    if (low.indexOf("email not confirmed") >= 0) return "بريدك لم يُؤكَّد بعد — افتح رسالة التأكيد ثم أعد المحاولة";
    if (low.indexOf("user already registered") >= 0) return "هذا البريد مسجّل مسبقاً — سجّل الدخول بكلمة مرورك السابقة";
    if (low.indexOf("password should be") >= 0) return "كلمة المرور أقصر من المسموح (6 أحرف على الأقل)";
    if (low.indexOf("signups not allowed") >= 0 || low.indexOf("signup is disabled") >= 0)
      return "التسجيل مغلق حالياً في إعدادات Supabase — راجع إعداد Auth";
    if (low.indexOf("rate limit") >= 0 || low.indexOf("too many") >= 0)
      return "محاولات كثيرة خلال وقت قصير — انتظر قليلاً ثم أعد المحاولة";
    if (low.indexOf("permission denied") >= 0 || status === 401 || status === 403)
      return "لا تملك صلاحية تنفيذ هذا الإجراء";
    if ((low.indexOf("function") >= 0 && low.indexOf("does not exist") >= 0) ||
        low.indexOf("could not find the function") >= 0)
      return "دوال البوابة غير مثبّتة في قاعدة البيانات — نفّذ ملف 0100_gateway.sql أولاً";
    if (low.indexOf("relation") >= 0 && low.indexOf("does not exist") >= 0)
      return "جداول البوابة غير مثبّتة في قاعدة البيانات — نفّذ ملف 0100_gateway.sql أولاً";
    if (m && m.length < 220 && !/^pgrst/i.test(m)) return m;
    if (kind === "auth") return "تعذر إتمام العملية — تحقق من الإعدادات";
    return "تعذر إكمال الطلب (" + status + ")";
  }

  async function authPost(path, body) {
    if (!configured) throw new Error("اتصال Supabase غير مضبوط في js/config.js");
    var res = await fetch(BASE + path, {
      method: "POST",
      headers: { "apikey": KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    var data = await parse(res);
    if (!res.ok) {
      var err = new Error(friendly(data, res.status, "auth"));
      err.status = res.status;
      err.raw = data;
      throw err;
    }
    return data;
  }

  async function signIn(mail, password) {
    var data = await authPost("/auth/v1/token?grant_type=password", {
      email: mail, password: password
    });
    return write(data, mail);
  }

  /**
   * إنشاء هوية في Supabase Auth.
   * قد يعيد needsConfirm=true حين يكون تأكيد البريد مفعّلاً،
   * وduplicate=true حين يكون البريد مسجّلاً مسبقاً (Supabase يخفي التفاصيل).
   */
  async function signUp(mail, password) {
    var data = await authPost("/auth/v1/signup", { email: mail, password: password });
    if (data && data.session) {
      write(data.session, mail);
      return { needsConfirm: false, duplicate: false };
    }
    var dup = !!(data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0);
    return { needsConfirm: !dup, duplicate: dup };
  }

  async function refresh() {
    var s = read();
    if (!s || !s.refresh_token) return null;
    try {
      var res = await fetch(BASE + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: { "apikey": KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: s.refresh_token })
      });
      if (!res.ok) { clear(); return null; }
      var data = await parse(res);
      return write(data, s.email);
    } catch (e) { return null; }
  }

  async function callRpc(fn, args, token) {
    var headers = { "apikey": KEY, "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(BASE + "/rest/v1/rpc/" + encodeURIComponent(fn), {
      method: "POST",
      headers: headers,
      body: JSON.stringify(args || {})
    });
  }

  async function rpc(fn, args) {
    if (!configured) throw new Error("اتصال Supabase غير مضبوط في js/config.js");
    var s = read();
    if (s && Date.now() > s.expires_at) s = await refresh();

    var res = await callRpc(fn, args, s ? s.access_token : "");
    if (res.status === 401 && s) {
      s = await refresh();
      if (s) res = await callRpc(fn, args, s.access_token);
    }
    var data = await parse(res);
    if (!res.ok) {
      var err = new Error(friendly(data, res.status, "rpc"));
      err.status = res.status;
      err.raw = data;
      throw err;
    }
    return data;
  }

  /**
   * نداء Edge Function (مثل erp-api). يتولى تجديد الجلسة مرة واحدة عند 401،
   * ويترجم أخطاء النشر (دالة غير منشورة) وأخطاء SQL إلى رسائل عربية.
   */
  function fnUrl(name) { return BASE + "/functions/v1/" + encodeURIComponent(name); }

  function friendlyFn(status, data, code) {
    var msg = (data && data.error && data.error.message) || pickMessage(data) || "";
    var low = String(msg).toLowerCase();

    if (status === 401) return "انتهت جلسة الدخول — سجّل الدخول من جديد.";
    if (code === "SQL_MISSING" || low.indexOf("could not find the function") >= 0 ||
        low.indexOf("sql_missing") >= 0)
      return /[\u0600-\u06FF]/.test(msg) ? msg
        : "دالة قراءة الشركة غير مثبّتة — نفّذ supabase/0103_erp_screen.sql أولاً";
    if (status === 404 || low.indexOf("requested function was not found") >= 0 ||
        low.indexOf("failed to send a request") >= 0)
      return "الدالة erp-api غير منشورة على Supabase — انشرها من الطرفية ثم أعد المحاولة";
    if (msg && /[\u0600-\u06FF]/.test(msg)) return msg;
    if (msg && msg.length < 200 && !/^pgrst/i.test(msg)) return msg;
    if (status === 403) return "لا تملك صلاحية عرض بيانات هذه الشركة.";
    return "تعذر تحميل بيانات الشركة (" + status + ")";
  }

  async function callFn(name, payload) {
    if (!configured) throw new Error("اتصال Supabase غير مضبوط في js/config.js");
    var s = read();
    if (s && Date.now() > s.expires_at) s = await refresh();

    async function once(token) {
      var headers = { "apikey": KEY, "Content-Type": "application/json" };
      if (token) headers.Authorization = "Bearer " + token;
      return fetch(fnUrl(name), {
        method: "POST",
        headers: headers,
        body: JSON.stringify(payload || {})
      });
    }

    var res = await once(s ? s.access_token : "");
    if (res.status === 401 && s) {
      s = await refresh();
      if (s) res = await once(s.access_token);
    }

    var data = await parse(res);
    var objectBody = data && typeof data === "object";
    if (!res.ok || (objectBody && data.ok === false)) {
      var code = (objectBody && data.error && data.error.code) || "";
      var err = new Error(friendlyFn(res.status, data, code));
      err.status = res.status;
      err.code = code;
      err.raw = data;
      throw err;
    }
    if (!objectBody || data.ok !== true) {
      var bad = new Error("استجابة غير متوقعة من الدالة (" + res.status + ")");
      bad.status = res.status;
      throw bad;
    }
    return data;
  }

  async function signOut() {
    var s = read();
    if (s && configured) {
      try {
        await fetch(BASE + "/auth/v1/logout", {
          method: "POST",
          headers: { "apikey": KEY, "Authorization": "Bearer " + s.access_token }
        });
      } catch (e) {}
    }
    clear();
  }

  global.SB = {
    configured: configured,
    base: BASE,
    session: session,
    email: email,
    token: accessToken,
    signIn: signIn,
    signUp: signUp,
    signOut: signOut,
    refresh: refresh,
    rpc: rpc,
    fn: callFn,
    me: function () { return rpc("gateway_me", {}); }
  };
})(window);
