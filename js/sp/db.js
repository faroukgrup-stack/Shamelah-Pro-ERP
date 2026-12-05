/* ============================================================
   Shamelah Pro ERP — طبقة البيانات
   وضعان بنفس الواجهة البرمجية:
   - supabase : قاعدة Supabase حقيقية (Auth + RLS + Realtime + Storage)
   - demo     : قاعدة محلية في المتصفح للتجربة (تتزامن بين التبويبات)
   ============================================================ */
(function () {
  const C = window.SP_CONFIG;
  const { SCHEMA, TABLES } = window.SP_SCHEMA;
  const LS_KEY = 'sp_demo_db_v1';
  const LS_SESS = 'sp_demo_session';
  const BASE = ['id', 'company_id', 'created_by', 'created_at', 'updated_at', 'is_active'];
  const listeners = new Set();

  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  }));
  const nowIso = () => new Date().toISOString();

    // رسالة خطأ مفهومة من دوال Edge (تقرأ جسم الرد بدل "non-2xx" فقط)
  async function fnError(error) {
    let msg = (error && error.message) || String(error || '');
    try {
      const ctx = error && error.context;
      if (ctx && typeof ctx.json === 'function') {
        const body = await ctx.json();
        if (body && (body.error || body.message)) msg = body.error || body.message;
      }
    } catch (e) {}
    if (/Failed to send a request|Failed to fetch|non-2xx|404/i.test(msg) && /create-staff|Edge Function/i.test(msg)) {
      msg = 'دالة الخادم create-staff غير منشورة أو غير متاحة. انشرها من مجلد المشروع: supabase functions deploy create-staff';
    }
    return msg;
  }

const DB = {
    mode: C.DEMO ? 'demo' : 'supabase',
    cache: {}, company: null, profile: null, user: null, ver: 0, sb: null, ready: false,
    uuid, nowIso
  };
  TABLES.forEach((t) => (DB.cache[t] = []));

  function emit(t, row) { DB.ver++; listeners.forEach((f) => { try { f(t, row); } catch (e) { console.error(e); } }); }
  DB.on = (f) => { listeners.add(f); return () => listeners.delete(f); };

  function clean(t, row) {
    const def = SCHEMA[t]; if (!def) throw new Error('جدول غير معروف: ' + t);
    const o = {};
    for (const k of Object.keys(row)) if (BASE.includes(k) || k in def.c) o[k] = row[k];
    for (const [k, ty] of Object.entries(def.c)) {
      if (!(k in o)) continue;
      if ((ty === 'num' || ty === 'int') && o[k] !== null && o[k] !== undefined && o[k] !== '') o[k] = Number(o[k]) || 0;
      if ((ty === 'num' || ty === 'int') && o[k] === '') o[k] = k === 'vat_rate' ? null : 0;
      if ((ty === 'uuid' || ty === 'date' || ty === 'ts') && o[k] === '') o[k] = null;
      if (ty === 'bool') o[k] = !!o[k];
    }
    return o;
  }
  DB.clean = clean;

  // ---------------- قراءة من الذاكرة ----------------
  DB.all = (t) => (DB.cache[t] || []).filter((r) => r.is_active !== false);
  DB.raw = (t) => DB.cache[t] || [];
  DB.get = (t, id) => (id ? (DB.cache[t] || []).find((r) => r.id === id) || null : null);
  DB.by = (t, k, v) => DB.all(t).filter((r) => r[k] === v);
  DB.one = (t, k, v) => DB.all(t).find((r) => r[k] === v) || null;
  DB.settings = () => Object.assign({
    target_multiplier: 3, sale_recognition: 'delivery', prices_include_vat: true, theme: 'system', low_stock_days: 60,
    store: { enabled: true, delivery_fee: 0, min_order: 0, cod: true, transfer: true, card: false, reviews_auto: false, banner: '', about: '', color: '' },
    notify: { new_order: true, low_stock: true, budget: true, delivery: true, returns: true }
  }, (DB.company && DB.company.settings) || {});

  // ============================================================
  //                       الوضع التجريبي
  // ============================================================
  let master = null;
  function mLoad() { try { master = JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { master = null; } return master; }
  function mSave() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(master)); }
    catch (e) { console.error(e); alert('مساحة التخزين المحلية ممتلئة. صدّر نسخة احتياطية أو احذف صوراً كبيرة.'); }
  }
  function mFilter() {
    const cid = DB.company && DB.company.id;
    TABLES.forEach((t) => (DB.cache[t] = (master.t[t] || []).filter((r) => r.company_id === cid)));
    DB.company = master.companies.find((c) => c.id === cid) || DB.company;
  }
  window.addEventListener('storage', (e) => {
    if (DB.mode !== 'demo' || e.key !== LS_KEY || !DB.company) return;
    mLoad(); if (!master) return; mFilter(); emit('*');
  });
  DB.demoMaster = () => master;
  DB.demoInit = (data) => { master = data; mSave(); };

  const demo = {
    async init() {
      mLoad();
      if (!master || !master.v) { master = window.SPSeed ? window.SPSeed.build() : { v: 1, companies: [], auth: [], t: {}, counters: {} }; mSave(); }
      TABLES.forEach((t) => (master.t[t] = master.t[t] || []));
      const s = JSON.parse(localStorage.getItem(LS_SESS) || 'null');
      if (s && s.uid) return this.bind(s.uid);
      return false;
    },
    bind(userId) {
      const prof = (master.t.users_profiles || []).find((p) => p.user_id === userId && p.is_active !== false);
      if (!prof) return false;
      DB.user = { id: userId, email: prof.email };
      DB.profile = prof;
      DB.company = master.companies.find((c) => c.id === prof.company_id);
      mFilter(); DB.ready = true;
      localStorage.setItem(LS_SESS, JSON.stringify({ uid: userId }));
      return true;
    },
    async login(email, pw) {
      mLoad();
      const id = String(email).trim().toLowerCase();
      const up = (master.t.users_profiles || []).find((p) => (p.username || '').toLowerCase() === id);
      const a = master.auth.find((x) => x.email.toLowerCase() === (up ? up.email : id).toLowerCase());
      if (!a || a.password !== pw) throw new Error('البريد أو كلمة المرور غير صحيحة');
      if (!this.bind(a.id)) throw new Error('هذا الحساب غير مرتبط بشركة');
      return true;
    },
    async logout() { localStorage.removeItem(LS_SESS); DB.ready = false; },
    async signup({ email, password, company, slug, full_name, activity, currency, vat }) {
      mLoad();
      if (master.auth.some((x) => x.email.toLowerCase() === email.toLowerCase())) throw new Error('البريد مسجل مسبقاً');
      if (master.companies.some((c) => (c.slug || '').toLowerCase() === slug.toLowerCase())) throw new Error('رابط المتجر مستخدم');
      const u = { id: uuid(), email: email.toLowerCase(), password };
      master.auth.push(u);
      window.SPSeed.newCompany(master, { uid: u.id, email: u.email, name: company, slug, full_name, activity, currency, vat });
      mSave();
      return this.bind(u.id);
    },
    async insert(t, rows) {
      mLoad(); const out = [];
      for (const r of rows) {
        master.t[t].push(r); out.push(r);
      }
      mSave(); mFilter(); return out;
    },
    async update(t, id, patch) {
      mLoad(); const r = master.t[t].find((x) => x.id === id); if (!r) throw new Error('السجل غير موجود');
      Object.assign(r, patch); mSave(); mFilter(); return r;
    },
    async remove(t, id) { mLoad(); master.t[t] = master.t[t].filter((x) => x.id !== id); mSave(); mFilter(); },
    async updateCompany(patch) {
      mLoad(); const c = master.companies.find((x) => x.id === DB.company.id); Object.assign(c, patch, { updated_at: nowIso() }); mSave(); DB.company = c; return c;
    },
    async nextNo(kind) {
      mLoad(); const y = new Date().getFullYear(); const k = DB.company.id + ':' + kind.toUpperCase() + ':' + y;
      master.counters = master.counters || {}; master.counters[k] = (master.counters[k] || 0) + 1; mSave();
      return kind.toUpperCase() + '-' + y + '-' + String(master.counters[k]).padStart(5, '0');
    },
    async createUser({ email, username, password, profile }) {
      mLoad(); email = String(email || '').trim() || (username ? username + '@staff.shamelah-pro.app' : '');
      if (!email) throw new Error('أدخل اسم مستخدم أو بريداً إلكترونياً');
      if (master.auth.some((x) => x.email.toLowerCase() === email.toLowerCase())) throw new Error('البريد مسجل مسبقاً');
      if (username) profile = Object.assign({}, profile, { username });
      const u = { id: uuid(), email: email.toLowerCase(), password: password || '123456' }; master.auth.push(u); mSave();
      return DB.insert('users_profiles', Object.assign({ user_id: u.id, email: u.email }, profile));
    },
    async upload(file) { return window.SPUtil ? SPUtil.fileToDataUrl(file, 640) : ''; },
    async replaceAll(tables) {
      mLoad(); const cid = DB.company.id;
      TABLES.forEach((t) => {
        if (!(t in tables)) return;
        master.t[t] = (master.t[t] || []).filter((r) => r.company_id !== cid).concat((tables[t] || []).map((r) => Object.assign({}, r, { company_id: cid })));
      });
      mSave(); mFilter();
    },
    // ---------- دوال المتجر العام (مطابقة لدوال SQL) ----------
    async factoryReset(keepStaff, keepSettings) {
      mLoad(); const cid = DB.company.id;
      const keep = ['users_profiles', 'accounting_accounts', 'message_groups', 'backups', 'audit_logs'].concat(keepStaff ? ['employees', 'drivers', 'vehicles'] : []).concat(keepSettings ? ['branches', 'warehouses', 'departments', 'pos_points', 'product_categories'] : []);
      let n = 0; TABLES.forEach((t) => { if (keep.includes(t)) return; master.t[t] = (master.t[t] || []).filter((r) => r.company_id !== cid); n++; });
      if (!keepStaff) master.t.users_profiles = master.t.users_profiles.filter((p) => p.company_id !== cid || ['owner', 'admin'].includes(p.role));
      master.counters = master.counters || {}; Object.keys(master.counters).forEach((k) => { if (k.startsWith(cid)) delete master.counters[k]; });
      mSave(); mFilter(); emit('*'); return { tables: n };
    },
    async rpc(name, a) {
      if (name === 'store_slug_by_domain') {
        mLoad(); const h = String((a && a.p_host) || '').toLowerCase().replace(/^www\./, '');
        const c = master.companies.find((x) => x.custom_domain && String(x.custom_domain).toLowerCase() === h); return c ? c.slug : null;
      }
      if (name === 'attendance_punch') {
        mLoad(); const emp = DB.profile.employee_id; if (!emp) throw new Error('حسابك غير مرتبط بملف موظف. اطلب من المدير ربطه');
        const e = master.t.employees.find((x) => x.id === emp); const now = new Date(); const pad = (n) => String(n).padStart(2, '0');
        const d = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()); const tm = pad(now.getHours()) + ':' + pad(now.getMinutes());
        const mins = (x) => { const [h, m] = String(x || '0:0').split(':').map(Number); return h * 60 + m; };
        const grace = +((DB.company.settings || {}).att_grace ?? 10);
        let r = master.t.attendance.find((x) => x.company_id === DB.company.id && x.employee_id === emp && x.date === d && x.is_active !== false);
        if (a.p_kind === 'in') {
          if (r && r.check_in) throw new Error('تم تسجيل الحضور لهذا اليوم مسبقاً');
          const late = e.shift_start ? Math.max(0, mins(tm) - mins(e.shift_start) - grace) : 0;
          if (!r) { r = { id: uuid(), company_id: DB.company.id, employee_id: emp, date: d, created_at: nowIso(), updated_at: nowIso(), is_active: true, created_by: DB.user.id }; master.t.attendance.push(r); }
          Object.assign(r, { check_in: tm, status: late > 0 ? 'late' : 'present', in_src: a.p_src || 'self', late_min: late });
        } else {
          if (!r || !r.check_in) throw new Error('لم يتم تسجيل الحضور لهذا اليوم بعد');
          if (r.check_out) throw new Error('تم تسجيل الانصراف لهذا اليوم مسبقاً');
          Object.assign(r, { check_out: tm, out_src: a.p_src || 'self', work_min: Math.max(0, mins(tm) - mins(r.check_in)), overtime_min: e.shift_end ? Math.max(0, mins(tm) - mins(e.shift_end)) : 0 });
        }
        mSave(); mFilter(); emit('attendance'); return r;
      }
      mLoad();
      const comp = (slug) => { const c = master.companies.find((x) => (x.slug || '').toLowerCase() === String(slug || '').toLowerCase()); if (!c) throw new Error('المتجر غير موجود'); return c; };
      const T = (t, cid) => (master.t[t] || []).filter((r) => r.company_id === cid && r.is_active !== false);
      const stockOf = (cid, pid) => {
        const wh = T('warehouses', cid).filter((w) => w.kind !== 'vehicle').map((w) => w.id); let q = 0;
        T('inventory_movements', cid).forEach((m) => { if (m.product_id !== pid) return; if (wh.includes(m.to_wh)) q += +m.qty; if (wh.includes(m.from_wh)) q -= +m.qty; });
        return q;
      };
      if (name === 'store_catalog') {
        const c = comp(a.p_slug); const st = Object.assign({ enabled: true }, (c.settings || {}).store);
        if (st.enabled === false) throw new Error('المتجر مغلق حالياً');
        return {
          company: { id: c.id, name: c.name, name_en: c.name_en, slug: c.slug, logo_url: c.logo_url, phone: c.phone, address: c.address, city: c.city, currency: c.currency, vat_rate: c.vat_rate, activity: c.activity, store: st, prices_include_vat: (c.settings || {}).prices_include_vat !== false },
          categories: T('product_categories', c.id).sort((x, y) => (x.sort || 0) - (y.sort || 0)),
          products: T('products', c.id).filter((p) => p.is_published).map((p) => ({ id: p.id, parent_id: p.parent_id, variant_label: p.variant_label, sku: p.sku, name: p.name, name_en: p.name_en, description: p.description, category_id: p.category_id, unit: p.unit, sale_price: p.sale_price, compare_price: p.compare_price, vat_rate: p.vat_rate, image_url: p.image_url, images: p.images, is_featured: p.is_featured, in_stock: stockOf(c.id, p.id) > 0 })),
          reviews: T('reviews', c.id).filter((r) => r.status === 'approved').sort((x, y) => (y.created_at > x.created_at ? 1 : -1)).slice(0, 200)
        };
      }
      if (name === 'store_place_order') {
        const c = comp(a.p_slug); const o = a.p_order || {}; const set = c.settings || {}; const st = Object.assign({}, set.store);
        if (!String(o.name || '').trim() || !String(o.phone || '').trim()) throw new Error('الاسم ورقم الهاتف مطلوبان');
        const incl = set.prices_include_vat !== false; let sub = 0, vat = 0, disc = 0, fee = 0; const lines = [];
        (o.lines || []).forEach((ln) => {
          const q = Math.max(+ln.qty || 0, 0); if (!q) return;
          const p = T('products', c.id).find((x) => x.id === ln.product_id && x.is_published); if (!p) return;
          const r = (p.vat_rate == null || p.vat_rate === '' ? +c.vat_rate || 0 : +p.vat_rate) / 100;
          lines.push({ product_id: p.id, name: p.name + (p.variant_label ? ' - ' + p.variant_label : ''), sku: p.sku, qty: q, price: +p.sale_price, cost: +p.cost_price, vat_rate: r * 100, discount: 0, picked: 0, delivered: 0, returned: 0 });
          sub += q * p.sale_price; vat += incl ? q * p.sale_price - (q * p.sale_price) / (1 + r) : q * p.sale_price * r;
        });
        if (!lines.length) throw new Error('السلة فارغة');
        if (sub < (+st.min_order || 0)) throw new Error('أقل من الحد الأدنى للطلب');
        if (o.coupon) {
          const today = new Date().toISOString().slice(0, 10);
          const cp = T('coupons', c.id).find((x) => x.code.toUpperCase() === String(o.coupon).toUpperCase() && (!x.starts || x.starts <= today) && (!x.ends || x.ends >= today) && (!x.max_uses || x.used < x.max_uses) && sub >= (+x.min_total || 0));
          if (cp) { disc = cp.kind === 'pct' ? Math.round(sub * cp.value) / 100 : Math.min(cp.value, sub); vat = vat * (1 - disc / sub); cp.used = (cp.used || 0) + 1; }
        }
        if (o.delivery !== false) fee = +st.delivery_fee || 0;
        vat = Math.round(vat * 100) / 100; const total = Math.round((incl ? sub - disc + fee : sub - disc + vat + fee) * 100) / 100;
        let cust = T('customers', c.id).find((x) => x.phone === o.phone);
        const base = () => ({ id: uuid(), company_id: c.id, created_at: nowIso(), updated_at: nowIso(), is_active: true, created_by: null });
        if (!cust) { cust = Object.assign(base(), { name: o.name, kind: 'individual', phone: o.phone, email: o.email || '', address: o.address || '', city: o.city || '', price_list: 'retail', opening_balance: 0, credit_limit: 0 }); master.t.customers.push(cust); }
        const wh = T('warehouses', c.id).find((w) => w.kind === 'main');
        const y = new Date().getFullYear(); const k = c.id + ':SO:' + y; master.counters[k] = (master.counters[k] || 0) + 1;
        const no = 'SO-' + y + '-' + String(master.counters[k]).padStart(5, '0');
        const code = uuid().replace(/-/g, '').slice(0, 10).toUpperCase();
        const ord = Object.assign(base(), { no, track_code: code, source: 'store', warehouse_id: wh && wh.id, branch_id: wh && wh.branch_id, customer_id: cust.id, date: nowIso(), status: 'new', lines, subtotal: sub, discount: disc, vat, delivery_fee: fee, total, payment_method: o.payment_method || 'cod', payment_status: 'unpaid', paid_amount: 0, delivery_required: o.delivery !== false, customer_name: o.name, phone: o.phone, address: o.address || '', city: o.city || '', coupon: o.coupon || '', note: String(o.note || '').slice(0, 500) });
        master.t.sales_orders.push(ord);
        ['warehouse', 'branch_manager'].forEach((role) => master.t.notifications.push(Object.assign(base(), { target_role: role, title: 'طلب جديد من المتجر الإلكتروني', body: no + ' — ' + o.name, kind: 'order', link: 'orders', ref_id: ord.id, read_by: [] })));
        mSave(); if (DB.company && DB.company.id === c.id) { mFilter(); emit('*'); }
        return { id: ord.id, no, track_code: code, total };
      }
      if (name === 'store_track') {
        const o = Object.values(master.t.sales_orders).find((x) => x.track_code === String(a.p_code || '').toUpperCase());
        if (!o) throw new Error('رقم التتبع غير صحيح');
        const c = master.companies.find((x) => x.id === o.company_id);
        return { no: o.no, status: o.status, date: o.date, total: o.total, subtotal: o.subtotal, vat: o.vat, discount: o.discount, delivery_fee: o.delivery_fee, payment_status: o.payment_status, customer_name: o.customer_name, lines: (o.lines || []).map((l) => ({ name: l.name, qty: l.qty, price: l.price, delivered: l.delivered })), company: { name: c.name, phone: c.phone, currency: c.currency, slug: c.slug } };
      }
      if (name === 'store_submit_review') {
        const c = comp(a.p_slug); const r = a.p_review || {}; const st = Object.assign({}, (c.settings || {}).store);
        const status = st.reviews_auto ? 'approved' : 'pending';
        const base = { id: uuid(), company_id: c.id, created_at: nowIso(), updated_at: nowIso(), is_active: true };
        master.t.reviews.push(Object.assign({}, base, { target: r.product_id ? 'product' : 'company', product_id: r.product_id || null, customer_name: String(r.name || 'عميل').slice(0, 80), phone: r.phone || '', rating: Math.min(Math.max(+r.rating || 5, 1), 5), comment: String(r.comment || '').slice(0, 1000), status }));
        master.t.notifications.push(Object.assign({}, base, { id: uuid(), target_role: 'branch_manager', title: 'تقييم جديد', body: (r.rating || 5) + '/5 — ' + String(r.comment || '').slice(0, 80), kind: 'review', link: 'reviews', read_by: [] }));
        mSave(); if (DB.company && DB.company.id === c.id) { mFilter(); emit('*'); }
        return { status };
      }
      throw new Error('دالة غير معروفة: ' + name);
    }
  };

  // ============================================================
  //                         Supabase
  // ============================================================
  const live = {
    client() {
      if (!DB.sb) DB.sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: C.STORAGE_KEY || 'fg-auth' } });
      return DB.sb;
    },
    async init() {
      const sb = this.client();
      const { data } = await sb.auth.getSession();
      if (!data.session) return false;
      return this.bind(data.session.user);
    },
    async bind(user) {
      const sb = this.client();
      DB.user = { id: user.id, email: user.email };
      const { data: prof, error } = await sb.from('users_profiles').select('*').eq('user_id', user.id).eq('is_active', true).maybeSingle();
      if (error) throw error;
      if (!prof) {
        DB.profile = null;
        try { const r = await DB.fn('my_request'); if (r && r.request && r.request.status === 'pending') return 'pending'; if (r && r.request && r.request.status === 'rejected') return 'rejected'; } catch (e) {}
        // الشاملة برو: مشترك المنصة الشاملة (اشتراك شخصي ساري) بلا شركة بعد = شاشة تأسيس الشركة
        try { const { data: sub } = await sb.rpc('my_subscription'); DB.sub = sub || null; } catch (e) { DB.sub = null; }
        if (DB.sub && DB.sub.status === 'active') return 'setup';
        if (DB.sub && DB.sub.status === 'pending') return 'pending';
        if (DB.sub && DB.sub.status === 'frozen') return 'frozen';
        if (DB.sub && DB.sub.status === 'expired') return 'expired';
        return 'no-company';
      }
      DB.profile = prof;
      // حالة الاشتراك (موحّدة: اشتراك الشركة المتزامن مع اشتراك المنصة الشاملة)
      try { const { data: sub } = await sb.rpc('my_subscription'); DB.sub = sub || null; } catch (e) { DB.sub = null; }
      if (DB.sub && (DB.sub.status === 'frozen' || DB.sub.status === 'cancelled')) return 'frozen';
      if (DB.sub && DB.sub.status === 'pending') return 'pending';
      if (DB.sub && (DB.sub.status === 'expired' || (DB.sub.ends && DB.sub.days_left < 0))) return 'expired';
      const { data: comp } = await sb.from('companies').select('*').eq('id', prof.company_id).single();
      DB.company = comp;
      await this.loadAll();
      this.subscribe();
      DB.ready = true;
      sb.from('users_profiles').update({ last_seen: nowIso() }).eq('id', prof.id).then(() => {});
      return true;
    },
    async fetchAll(t) {
      const sb = this.client(); let from = 0; const size = 1000; let rows = [];
      for (;;) {
        const { data, error } = await sb.from(t).select('*').order('created_at', { ascending: true }).range(from, from + size - 1);
        if (error) { console.warn(t, error.message); break; }
        rows = rows.concat(data || []); if (!data || data.length < size) break; from += size;
      }
      DB.cache[t] = rows;
    },
    async loadAll() { await Promise.all(TABLES.map((t) => this.fetchAll(t))); },
    subscribe() {
      const sb = this.client();
      if (this.ch) sb.removeChannel(this.ch);
      this.ch = sb.channel('sp-' + DB.company.id).on('postgres_changes', { event: '*', schema: 'public', filter: 'company_id=eq.' + DB.company.id }, (p) => {
        const t = p.table; if (!DB.cache[t]) return;
        if (p.eventType === 'DELETE') DB.cache[t] = DB.cache[t].filter((r) => r.id !== p.old.id);
        else { const i = DB.cache[t].findIndex((r) => r.id === p.new.id); if (i >= 0) DB.cache[t][i] = p.new; else DB.cache[t].push(p.new); }
        emit(t, p.new);
      }).subscribe();
    },
    async login(email, pw) {
      const sb = this.client();
      const id = String(email || '').trim().toLowerCase();
      if (id.includes('@')) {
        const { data, error } = await sb.auth.signInWithPassword({ email: id, password: pw });
        if (error) throw new Error('البريد أو كلمة المرور غير صحيحة');
        return this.bind(data.user);
      }
      // الدخول باسم المستخدم عبر دالة المنصة (لا يُكشف البريد للمتصفح)
      const r = await DB.fn('login', { username: id, password: pw });
      const { data, error } = await sb.auth.setSession(r.session);
      if (error) throw new Error(error.message);
      return this.bind(data.user);
    },
    async logout() { const sb = this.client(); if (this.ch) sb.removeChannel(this.ch); await sb.auth.signOut(); DB.ready = false; },
    async signup({ email, password, company, slug, full_name, activity, currency, vat }) {
      const sb = this.client();
      let { data, error } = await sb.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      if (!data.session) { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) throw new Error('تم إنشاء الحساب. فعّل بريدك الإلكتروني ثم سجّل الدخول لإكمال إنشاء الشركة'); data = r.data; }
      const { error: e2 } = await sb.rpc('create_company', { p_name: company, p_slug: slug, p_full_name: full_name, p_activity: activity, p_currency: currency, p_vat: vat });
      if (e2) throw new Error(e2.message);
      return this.bind(data.user);
    },
    async createCompanyForCurrent(o) {
      const sb = this.client();
      const { error } = await sb.rpc('create_company', { p_name: o.company, p_slug: o.slug, p_full_name: o.full_name, p_activity: o.activity, p_currency: o.currency, p_vat: o.vat });
      if (error) throw new Error(error.message);
      const { data } = await sb.auth.getUser(); return this.bind(data.user);
    },
    async insert(t, rows) {
      const { data, error } = await this.client().from(t).insert(rows).select();
      if (error) throw new Error(error.message);
      data.forEach((r) => { const i = DB.cache[t].findIndex((x) => x.id === r.id); if (i >= 0) DB.cache[t][i] = r; else DB.cache[t].push(r); });
      return data;
    },
    async update(t, id, patch) {
      const { data, error } = await this.client().from(t).update(patch).eq('id', id).select();
      if (error) throw new Error(error.message);
      const r = data && data[0]; if (!r) throw new Error('لا تملك صلاحية التعديل');
      const i = DB.cache[t].findIndex((x) => x.id === id); if (i >= 0) DB.cache[t][i] = r;
      return r;
    },
    async remove(t, id) {
      const { error } = await this.client().from(t).delete().eq('id', id);
      if (error) throw new Error(error.message);
      DB.cache[t] = DB.cache[t].filter((x) => x.id !== id);
    },
    async updateCompany(patch) {
      const { data, error } = await this.client().from('companies').update(patch).eq('id', DB.company.id).select().single();
      if (error) throw new Error(error.message); DB.company = data; return data;
    },
    async nextNo(kind) {
      const { data, error } = await this.client().rpc('next_no', { p_kind: kind });
      if (error) throw new Error(error.message); return data;
    },
    async createUser({ email, username, password, profile }) {
      const invoke = () => this.client().functions.invoke('create-staff', { body: { email, username, password, profile } });
      let { data, error } = await invoke();
      let msg = error ? await fnError(error) : (data && data.error) || '';
      // إن رفض الخادم الجلسة: جدّد التوكن ثم أعد المحاولة مرة واحدة (توكن منتهي/قديم)
      if (/جلسة|session|jwt|token/i.test(msg) && !(data && data.profile)) {
        try {
          const rf = await this.client().auth.refreshSession();
          if (rf && rf.error) { await this.client().auth.signOut().catch(() => {}); throw new Error('انتهت الجلسة. سجّل الخروج ثم الدخول من جديد وأعد المحاولة'); }
          ({ data, error } = await invoke());
          msg = error ? await fnError(error) : (data && data.error) || '';
        } catch (e) { throw e; }
      }
      if (error) throw new Error(msg);
      if (data && data.error) throw new Error(data.error);
      await this.fetchAll('users_profiles');
      return [data.profile];
    },
    async upload(file, folder) {
      const sb = this.client();
      const ext = (file.name || 'file.jpg').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const path = DB.company.id + '/' + (folder || 'media') + '/' + uuid() + '.' + ext;
      const blob = /^image\//.test(file.type) && window.SPUtil ? await SPUtil.compressImage(file, 1200) : file;
      const { error } = await sb.storage.from('media').upload(path, blob, { upsert: false, contentType: blob.type || file.type });
      if (error) throw new Error(error.message);
      return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    },
    async replaceAll(tables) {
      // الاستعادة: حذف بيانات الشركة ثم إدراجها على دفعات (بالترتيب المعكوس للحذف)
      const sb = this.client(); const order = TABLES.filter((t) => t in tables && t !== 'users_profiles');
      const payload = {}; order.forEach((t) => (payload[t] = (tables[t] || []).map((r) => { const o = clean(t, r); delete o.company_id; return o; })));
      // الطريقة الأساسية: دالة قاعدة البيانات restore_company_data تستعيد كل شيء في عملية واحدة (كل شيء أو لا شيء)
      const { error: re } = await sb.rpc('restore_company_data', { p_order: order, p_tables: payload });
      if (!re) { await this.loadAll(); return; }
      if (!/restore_company_data|PGRST202|does not exist|schema cache/i.test(re.message + ' ' + (re.code || ''))) throw new Error(re.message);
      // احتياطي إن لم يُشغَّل ملف الترحيل 8.2 بعد
      for (const t of order.slice().reverse()) { const { error } = await sb.from(t).delete().eq('company_id', DB.company.id); if (error) throw new Error(t + ': ' + error.message); }
      for (const t of order) {
        const rows = (tables[t] || []).map((r) => clean(t, Object.assign({}, r, { company_id: DB.company.id })));
        for (let i = 0; i < rows.length; i += 500) { const { error } = await sb.from(t).insert(rows.slice(i, i + 500)); if (error) throw new Error(t + ': ' + error.message); }
      }
      await this.loadAll();
    },
    async rpc(name, args) { const { data, error } = await this.client().rpc(name, args); if (error) throw new Error(error.message); return data; }
  };

  const impl = DB.mode === 'demo' ? demo : live;

  // ---------------- الواجهة الموحدة ----------------
  DB.init = () => impl.init();
  DB.login = (e, p) => impl.login(e, p);
  DB.logout = () => impl.logout();
  DB.signup = (o) => impl.signup(o);
  DB.createCompanyForCurrent = (o) => impl.createCompanyForCurrent ? impl.createCompanyForCurrent(o) : null;
  DB.nextNo = (k) => impl.nextNo(k);
  DB.rpc = (n, a) => impl.rpc(n, a);
  DB.upload = (f, folder) => impl.upload(f, folder);
  DB.createUser = (o) => impl.createUser(o);
  DB.client = () => (DB.mode === 'supabase' ? live.client() : null);
  // استدعاء دالة المنصة (الاشتراك/التفعيل/الدخول باسم المستخدم) — تعمل بدون جلسة
  DB.fn = async (fn, body = {}, headers = {}) => {
    if (DB.mode === 'demo') throw new Error('غير متاح في وضع الاختبار');
    const h = { 'Content-Type': 'application/json', apikey: C.SUPABASE_ANON_KEY };
    try { const s = DB.sb && (await DB.sb.auth.getSession()).data.session; h.Authorization = 'Bearer ' + (s ? s.access_token : C.SUPABASE_ANON_KEY); } catch (e) { h.Authorization = 'Bearer ' + C.SUPABASE_ANON_KEY; }
    const res = await fetch((C.FUNCTIONS_URL || C.SUPABASE_URL + '/functions/v1') + '/platform', { method: 'POST', headers: Object.assign(h, headers), body: JSON.stringify(Object.assign({ fn }, body)) });
    let j = {}; try { j = await res.json(); } catch (e) {}
    if (!res.ok || j.error) throw new Error(j.error || ('HTTP ' + res.status));
    return j;
  };
  DB.subInfo = () => DB.sub || null;
  DB.factoryReset = async (keepStaff, keepSettings) => {
    if (DB.mode === 'demo') return demo.factoryReset(keepStaff, keepSettings);
    const r = await live.rpc('factory_reset', { p_keep_staff: !!keepStaff, p_keep_settings: !!keepSettings });
    const { data: comp } = await live.client().from('companies').select('*').eq('id', DB.company.id).single(); if (comp) DB.company = comp;
    await live.loadAll(); emit('*'); return r;
  };
  DB.updateCompany = async (patch) => { const r = await impl.updateCompany(patch); emit('companies'); return r; };
  DB.saveSettings = async (patch) => DB.updateCompany({ settings: Object.assign({}, DB.company.settings || {}, patch) });
  DB.insert = async (t, row) => {
    const arr = (Array.isArray(row) ? row : [row]).map((r) => clean(t, Object.assign({
      id: uuid(), company_id: DB.company.id, created_by: DB.user && DB.user.id, created_at: nowIso(), updated_at: nowIso(), is_active: true
    }, r)));
    if (!arr.length) return Array.isArray(row) ? [] : null;
    const out = await impl.insert(t, arr); emit(t, out[0]);
    return Array.isArray(row) ? out : out[0];
  };
  DB.update = async (t, id, patch) => { const r = await impl.update(t, id, clean(t, Object.assign({}, patch, { updated_at: nowIso() }))); emit(t, r); return r; };
  DB.remove = async (t, id) => { await impl.remove(t, id); emit(t); };
  DB.replaceAll = async (tables) => { await impl.replaceAll(tables); emit('*'); };
  DB.refresh = async () => { if (DB.mode === 'supabase') await live.loadAll(); else { mLoad(); mFilter(); } emit('*'); };

  window.DB = DB;
})();
