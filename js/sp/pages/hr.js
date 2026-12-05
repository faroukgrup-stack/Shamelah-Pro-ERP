/* Shamelah Pro — شؤون الموظفين: الملفات، الحضور والإجازات، الرواتب والسلف والمكافآت */
(function () {
  const U = SPUtil, esc = U.esc;
  const ROLEK = [['admin', 'مدير عام'], ['branch_manager', 'مدير فرع'], ['accountant', 'محاسب'], ['warehouse', 'أمين / موظف مستودع'], ['sales_rep', 'مندوب مبيعات'], ['driver', 'سائق توصيل'], ['cashier', 'كاشير / نقطة بيع'], ['employee', 'موظف']];
  const TXK = { advance: 'سلفة', bonus: 'مكافأة', allowance: 'بدل إضافي', deduction: 'خصم' };
  const LVK = { annual: 'سنوية', sick: 'مرضية', unpaid: 'بدون راتب', emergency: 'اضطرارية', other: 'أخرى' };

  // ================= الموظفون =================
  SP.page('employees', { t: 'الموظفون', i: 'users', g: 'hr', roles: ['branch_manager', 'accountant'],
    render() {
      const st = SP.state('employees', { s: '', dept: '', st: 'active' });
      let rows = DB.all('employees'); if (st.st !== 'all') rows = rows.filter((e) => (e.status || 'active') === st.st); if (st.dept) rows = rows.filter((e) => e.department_id === st.dept);
      if (st.s) rows = rows.filter((e) => (e.full_name + ' ' + e.code + ' ' + e.phone + ' ' + e.job_title).toLowerCase().includes(st.s.toLowerCase()));
      const expiring = DB.all('employees').filter((e) => e.contract_end && e.contract_end <= U.addDays(U.today(), 45) && e.status !== 'inactive');
      return SP.head('الموظفون', 'users', SP.canWrite('employees') ? `<button class="btn pri" onclick="SP.editEmployee()"><i class="fas fa-user-plus"></i>${t('موظف جديد')}</button>` : '') +
        UI.kpis([{ t: 'عدد الموظفين', i: 'users', v: DB.all('employees').filter((e) => e.status !== 'inactive').length }, { t: 'إجمالي الرواتب الشهرية', i: 'money-check-dollar', v: U.money(U.sum(DB.all('employees').filter((e) => e.status !== 'inactive'), (e) => L.salaryTotal(e))) }, { t: 'التكلفة الكاملة للعمالة', i: 'building-user', v: U.money(U.sum(DB.all('employees').filter((e) => e.status !== 'inactive'), (e) => L.salaryTotal(e) + (+e.extra_costs || 0))) }, { t: 'عقود تنتهي قريباً', i: 'file-contract', v: expiring.length, tone: expiring.length ? 'warn' : 'ok' }]) +
        `<div class="row mb">${UI.seg([['active', 'على رأس العمل'], ['inactive', 'منتهية خدمتهم'], ['all', 'الكل']], st.st, "SP.set('employees',{st:'$'})")}<select class="in" style="width:auto" onchange="SP.set('employees',{dept:this.value})"><option value="">${t('كل الأقسام')}</option>${DB.all('departments').map((d) => `<option value="${d.id}" ${st.dept === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>${UI.search('eS', 'بحث', "SP.st.employees.s=this.value;SP.renderSoon()", st.s)}</div>
        <div class="card export-area">${UI.table([{ t: 'الموظف', f: (e) => `<div class="row" style="flex-wrap:nowrap"><span class="avatar">${esc(U.initials(e.full_name))}</span><div><b data-nt>${esc(e.full_name)}</b><div class="faint" style="font-size:.74rem"><span class="mono">${esc(e.code || '')}</span> · ${esc(e.job_title || '')}</div></div></div>` }, { t: 'الدور', f: (e) => UI.badge(t((ROLEK.find((r) => r[0] === e.role_kind) || [, 'موظف'])[1]), e.role_kind === 'sales_rep' ? 'gold' : 'info') }, { t: 'القسم', f: (e) => esc(L.nm('departments', e.department_id)) }, { t: 'الفرع', f: (e) => esc(L.nm('branches', e.branch_id)) }, { t: 'الأساسي', n: 1, f: (e) => U.n(e.base_salary) }, { t: 'البدلات', n: 1, f: (e) => U.n(L.salaryTotal(e) - (+e.base_salary || 0)) }, { t: 'إجمالي الراتب', n: 1, f: (e) => `<b>${U.n(L.salaryTotal(e))}</b>`, sum: 1, sv: (e) => L.salaryTotal(e) }, { t: 'التارجت الشهري', n: 1, f: (e) => (e.role_kind === 'sales_rep' ? U.n(L.targetFor(e, U.month()).target) : '—') }, { t: 'سلف قائمة', n: 1, f: (e) => { const a = L.advanceBalance(e.id); return a ? `<span class="warn">${U.n(a)}</span>` : ''; } }, { t: 'حساب الدخول', f: (e) => (DB.all('users_profiles').some((u) => u.employee_id === e.id) ? UI.badge(t('مفعّل'), 'ok') : UI.badge(t('بدون'), 'mute')) }], rows,
          { title: t('الموظفون'), actions: (e) => `<button class="btn xs" onclick="SP.empCard('${e.id}')"><i class="fas fa-id-badge"></i></button>${SP.canWrite('employees') ? `<button class="btn xs" onclick="SP.editEmployee('${e.id}')"><i class="fas fa-pen"></i></button>${DB.all('users_profiles').some((u) => u.employee_id === e.id) ? '' : `<button class="btn xs" title="${t('إنشاء حساب دخول')}" onclick="SP.createLogin('${e.id}')"><i class="fas fa-key"></i></button>`}` : ''}` })}</div>`;
    } });
  SP.editEmployee = (id) => SP.crud('employees', [{ k: 'full_name', t: 'الاسم الكامل', req: true }, { k: 'code', t: 'الرقم الوظيفي', ltr: true }, { k: 'job_title', t: 'المسمى الوظيفي' }, { k: 'role_kind', t: 'الدور في النظام', type: 'select', opts: ROLEK }, { k: 'department_id', t: 'القسم', type: 'ref', ref: 'departments' }, { k: 'branch_id', t: 'الفرع', type: 'ref', ref: 'branches' }, { k: 'cost_center_id', t: 'مركز التكلفة / المشروع', type: 'select', opts: () => [['', '—']].concat(L.ccOpts()) }, { k: 'pos_id', t: 'الصالة / نقطة البيع', type: 'ref', ref: 'pos_points' },
    { k: 'phone', t: 'الهاتف', type: 'tel' }, { k: 'email', t: 'البريد', type: 'email' }, { k: 'national_id', t: 'رقم الهوية / الإقامة', ltr: true }, { k: 'hire_date', t: 'تاريخ التعيين', type: 'date' }, { k: 'contract_type', t: 'نوع العقد', type: 'select', opts: [['full', 'دوام كامل'], ['part', 'دوام جزئي'], ['temp', 'مؤقت'], ['commission', 'بالعمولة']] }, { k: 'contract_end', t: 'نهاية العقد', type: 'date' },
    { k: 'base_salary', t: 'الراتب الأساسي', type: 'money', req: true }, { k: 'housing', t: 'بدل السكن', type: 'money' }, { k: 'transport', t: 'بدل النقل', type: 'money' }, { k: 'phone_allow', t: 'بدل الاتصال', type: 'money' }, { k: 'other_allow', t: 'بدلات أخرى', type: 'money' }, { k: 'extra_costs', t: 'تكاليف إضافية شهرية على الشركة (تأمين، إقامة، سيارة)', type: 'money', hint: 'تدخل في حساب التارجت ونقطة التعادل' }, { k: 'commission_pct', t: 'نسبة العمولة من صافي المبيعات %', type: 'number' },
    { k: 'fingerprint_id', t: 'رقم البصمة في الجهاز', ltr: true }, { k: 'shift_start', t: 'بداية الدوام', type: 'time' }, { k: 'shift_end', t: 'نهاية الدوام', type: 'time' }, { k: 'iban', t: 'الآيبان', ltr: true }, { k: 'status', t: 'الحالة', type: 'select', opts: [['active', 'على رأس العمل'], ['inactive', 'منتهية خدمته']] }, { k: 'note', t: 'ملاحظات', type: 'textarea', full: true }],
    id ? DB.get('employees', id) : null, { size: 'lg', icon: 'user', defaults: { role_kind: 'employee', contract_type: 'full', status: 'active', hire_date: U.today(), code: 'EMP-' + String(DB.all('employees').length + 1).padStart(3, '0') },
      after: async (e) => { const pr = DB.all('users_profiles').find((u) => u.employee_id === e.id); if (pr && e.role_kind && pr.role !== e.role_kind && pr.role !== 'owner') await DB.update('users_profiles', pr.id, { role: e.role_kind, department_id: e.department_id, branch_id: e.branch_id, pos_id: e.pos_id }); } });
  SP.createLogin = (id) => { const e = DB.get('employees', id);
    UI.formModal({ title: t('إنشاء حساب دخول لـ') + ' ' + e.full_name, icon: 'key', size: 'sm', fields: [{ k: 'username', t: 'اسم المستخدم', ltr: true, hint: 'أحرف إنجليزية صغيرة وأرقام' }, { k: 'email', t: 'البريد الإلكتروني (اختياري)', type: 'email' }, { k: 'password', t: 'كلمة المرور المؤقتة', req: true, ltr: true }, { k: 'role', t: 'الصلاحية', type: 'select', opts: ROLEK }, { k: 'warehouse_id', t: 'المستودع (لأمين المستودع)', type: 'ref', ref: 'warehouses' }], values: { username: String(e.code || '').toLowerCase().replace(/[^a-z0-9._-]/g, ''), email: e.email, password: Math.random().toString(36).slice(2, 10), role: e.role_kind || 'employee' },
      save: async (v) => { if (String(v.password).length < 6) throw new Error(t('كلمة المرور قصيرة')); const un = String(v.username || '').trim().toLowerCase(); const em = String(v.email || '').trim().toLowerCase(); if (!un && !em) throw new Error(t('أدخل اسم مستخدم أو بريداً إلكترونياً')); if (un && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(un)) throw new Error(t('اسم المستخدم: أحرف إنجليزية صغيرة وأرقام (3-30)')); await DB.createUser({ email: em, username: un, password: v.password, profile: { full_name: e.full_name, email: em || null, username: un || null, phone: e.phone, role: v.role, branch_id: e.branch_id, department_id: e.department_id, warehouse_id: v.warehouse_id || null, employee_id: e.id, pos_id: e.pos_id } }); if (v.role === 'driver' && !DB.all('drivers').some((d) => d.employee_id === e.id)) { const pr = DB.all('users_profiles').find((u) => u.employee_id === e.id); await DB.insert('drivers', { employee_id: e.id, user_id: pr && pr.user_id, name: e.full_name, phone: e.phone, branch_id: e.branch_id, status: 'available' }); } UI.toast('تم إنشاء الحساب — سلّم الموظف بيانات الدخول'); } }); };
  SP.empCard = (id) => {
    const e = DB.get('employees', id); const m = U.month(); const tx = DB.all('employee_txns').filter((x) => x.employee_id === id).sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 12);
    const pr = DB.all('payroll').filter((p) => p.employee_id === id).sort((a, b) => (b.month > a.month ? 1 : -1)).slice(0, 6); const att = DB.all('attendance').filter((a) => a.employee_id === id && U.month(a.date) === m);
    const tg = e.role_kind === 'sales_rep' ? L.repMonth(e, m) : null;
    UI.modal({ title: e.full_name, icon: 'id-badge', size: 'lg', buttons: [{ t: 'إغلاق' }, { t: 'طباعة', icon: 'print', fn: (el) => UI.printHtml(e.full_name, el.querySelector('.modal-b').innerHTML) }],
      body: `<div class="g g3">${UI.kpis([{ t: 'إجمالي الراتب', v: U.money(L.salaryTotal(e)) }, { t: 'حضور الشهر', v: att.filter((a) => a.status !== 'absent').length + ' / ' + att.length }, { t: 'سلف قائمة', v: U.money(L.advanceBalance(id)) }]).replace(/^<div class="kpis">|<\/div>$/g, '')}</div>
        ${tg ? `<div class="card mt"><h3><i class="fas fa-bullseye"></i>${t('تارجت هذا الشهر')}</h3><div class="row"><b class="num">${U.n(tg.contribution)}</b><span class="faint">/ ${U.money(tg.cmGoal)} ${t('هامش المساهمة')}</span><span style="flex:1"></span><b>${U.pct(tg.ach)}</b></div>${UI.bar(tg.ach)}<div class="faint mt" style="font-size:.78rem">${t('الهدف البيعي المكافئ')}: ${U.money(tg.target)} — ${t('صافي المبيعات')}: ${U.money(tg.net)}</div></div>` : ''}
        <table class="tbl mt"><tbody>${[['المسمى الوظيفي', e.job_title], ['القسم', L.nm('departments', e.department_id)], ['الفرع', L.nm('branches', e.branch_id)], ['الهاتف', e.phone], ['تاريخ التعيين', U.fdate(e.hire_date)], ['نهاية العقد', U.fdate(e.contract_end)], ['الأساسي', U.n(e.base_salary)], ['السكن', U.n(e.housing)], ['النقل', U.n(e.transport)], ['الاتصال', U.n(e.phone_allow)], ['أخرى', U.n(e.other_allow)], ['تكاليف إضافية على الشركة', U.n(e.extra_costs)], ['الآيبان', e.iban]].map(([k, v]) => `<tr><td class="faint">${t(k)}</td><td>${esc(v || '—')}</td></tr>`).join('')}</tbody></table>
        <h4 class="mt">${t('آخر الرواتب')}</h4>${UI.table([{ t: 'الشهر', f: (p) => U.fmonth(p.month) }, { t: 'الصافي', n: 1, f: (p) => U.n(p.net) }, { t: 'الحالة', f: (p) => UI.st(p.status) }], pr, { mascot: false })}
        <h4 class="mt">${t('السلف والمكافآت والخصومات')}</h4>${UI.table([{ t: 'التاريخ', f: (x) => U.fdate(x.date) }, { t: 'النوع', f: (x) => esc(t(TXK[x.kind])) }, { t: 'المبلغ', n: 1, f: (x) => U.n(x.amount) }, { t: 'ملاحظة', k: 'note' }], tx, { mascot: false })}` });
  };

  // ================= الحضور والانصراف (زر دخول وزر خروج منفصلان + بصمة + تعديل + أجهزة البصمة) =================
  const mins = (x) => { if (!x) return null; const [h, m] = String(x).split(':').map(Number); return isNaN(h) ? null : h * 60 + (m || 0); };
  const hhmm = (m) => (m == null ? '—' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'));
  SP.attCalc = (e, cin, cout, status) => {
    const s = DB.settings(); const grace = +(s.att_grace ?? 10); const ss = mins((e && e.shift_start) || s.work_start || ''); const se = mins((e && e.shift_end) || s.work_end || '');
    const a = mins(cin), b = mins(cout); const late = a != null && ss != null ? Math.max(0, a - ss - grace) : 0;
    const work = a != null && b != null ? Math.max(0, b - a) : 0; const ot = b != null && se != null ? Math.max(0, b - se) : 0;
    const st = status && !['present', 'late'].includes(status) ? status : a != null ? (late > 0 ? 'late' : 'present') : status || 'absent';
    return { status: st, late_min: late, work_min: work, overtime_min: ot };
  };
  const attOf = (eid, d) => DB.all('attendance').find((a) => a.employee_id === eid && a.date === d);
  const bioKey = (eid) => 'sp_webauthn_' + eid;
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const bioOK = () => !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  SP.bioRegister = async () => {
    const me = L.myEmp(); if (!me) return; if (!bioOK()) return UI.toast(t('هذا الجهاز أو المتصفح لا يدعم البصمة'), 'bad');
    try {
      const cred = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Shamelah Pro ERP' }, user: { id: new TextEncoder().encode(me.id.slice(0, 32)), name: (DB.profile.username || DB.profile.email || me.full_name), displayName: me.full_name },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none' } });
      localStorage.setItem(bioKey(me.id), b64(cred.rawId)); UI.toast('تم تفعيل البصمة على هذا الجهاز'); SP.render();
    } catch (e) { UI.toast(t('لم يتم تفعيل البصمة') + ' — ' + (e.message || e.name), 'bad'); }
  };
  SP.bioRemove = () => { const me = L.myEmp(); if (me) localStorage.removeItem(bioKey(me.id)); SP.render(); };
  const bioVerify = async (eid) => {
    const id = localStorage.getItem(bioKey(eid)); if (!id) return true;
    const r = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(id) }], userVerification: 'required', timeout: 60000 } });
    return !!r;
  };
  SP.punch = async (kind) => {
    const me = L.myEmp(); if (!me) return UI.toast(t('حسابك غير مرتبط بملف موظف. اطلب من المدير ربطه'), 'bad');
    const useBio = !!localStorage.getItem(bioKey(me.id));
    try {
      if (useBio && !(await bioVerify(me.id))) return;
      await DB.rpc('attendance_punch', { p_kind: kind, p_src: useBio ? 'bio' : 'self', p_device: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || null });
      if (DB.mode === 'supabase') await DB.refresh();
      UI.toast(kind === 'in' ? 'تم تسجيل الدخول' : 'تم تسجيل الخروج'); SP.render();
    } catch (e) { UI.err(e.name === 'NotAllowedError' ? new Error(t('تم إلغاء التحقق بالبصمة')) : e); }
  };
  const punchCard = (me) => {
    const a = attOf(me.id, U.today()); const hasIn = a && a.check_in, hasOut = a && a.check_out; const bio = !!localStorage.getItem(bioKey(me.id));
    return `<div class="card punch-card"><div class="row" style="align-items:flex-start"><span class="avatar">${esc(U.initials(me.full_name))}</span><div style="flex:1"><b data-nt>${esc(me.full_name)}</b><div class="faint" style="font-size:.8rem">${t('الدوام')}: <span class="num">${esc(me.shift_start || DB.settings().work_start || '—')} - ${esc(me.shift_end || DB.settings().work_end || '—')}</span></div></div>
      <div class="clock-big num" id="attClock">${new Date().toTimeString().slice(0, 8)}</div></div>
      <div class="pgrid"><button class="pbtn in" ${hasIn ? 'disabled' : ''} onclick="SP.punch('in')"><i class="fas fa-right-to-bracket"></i><b>${t('تسجيل الدخول')}</b><span class="num">${hasIn ? esc(a.check_in) : t('اضغط عند الوصول')}</span></button>
      <button class="pbtn out" ${!hasIn || hasOut ? 'disabled' : ''} onclick="SP.punch('out')"><i class="fas fa-right-from-bracket"></i><b>${t('تسجيل الخروج')}</b><span class="num">${hasOut ? esc(a.check_out) : hasIn ? t('اضغط عند المغادرة') : t('سجّل الدخول أولاً')}</span></button></div>
      ${a ? `<div class="row mt" style="font-size:.84rem">${UI.st(a.status)}${a.late_min ? `<span class="warn">${t('تأخير')} ${hhmm(+a.late_min)}</span>` : ''}${a.work_min ? `<span>${t('ساعات العمل')} <b class="num">${hhmm(+a.work_min)}</b></span>` : ''}${a.overtime_min ? `<span class="ok">${t('إضافي')} ${hhmm(+a.overtime_min)}</span>` : ''}</div>` : ''}
      <div class="row mt" style="font-size:.82rem"><i class="fas fa-fingerprint faint"></i><span class="faint" style="flex:1">${bio ? t('البصمة مفعّلة على هذا الجهاز: سيُطلب التحقق قبل كل تسجيل') : t('يمكنك تفعيل بصمة الإصبع أو الوجه على هذا الجهاز للتحقق عند التسجيل')}</span>${bio ? `<button class="btn xs" onclick="SP.bioRemove()">${t('إلغاء البصمة')}</button>` : bioOK() ? `<button class="btn xs" onclick="SP.bioRegister()"><i class="fas fa-fingerprint"></i>${t('تفعيل البصمة')}</button>` : ''}<button class="btn xs" onclick="SP.requestLeave()"><i class="fas fa-umbrella-beach"></i>${t('طلب إجازة')}</button></div></div>`;
  };
  setInterval(() => { const c = document.getElementById('attClock'); if (c) c.textContent = new Date().toTimeString().slice(0, 8); }, 1000);

  SP.page('attendance', { t: 'الحضور والإجازات', i: 'user-clock', g: 'hr', roles: ['branch_manager', 'accountant', 'employee', 'sales_rep', 'warehouse', 'driver', 'cashier'],
    render() {
      const mgr = SP.canWrite('attendance') && (SP.isMgr() || L.role() === 'accountant'); const me = L.myEmp();
      const st = SP.state('attendance', { tab: mgr ? 'day' : 'punch', date: U.today(), month: U.month(), s: '' });
      const emps0 = mgr ? DB.all('employees').filter((e) => e.status !== 'inactive') : me ? [me] : [];
      const emps = st.s ? emps0.filter((e) => U.norm ? U.norm(e.full_name + ' ' + (e.code || '') + ' ' + (e.fingerprint_id || '')).includes(U.norm(st.s)) : (e.full_name + ' ' + (e.code || '')).toLowerCase().includes(st.s.toLowerCase())) : emps0;
      const tabs = (me ? [['punch', 'تسجيل الدخول والخروج']] : []).concat(mgr ? [['day', 'لوحة الحضور اليومية'], ['month', 'الملخص الشهري'], ['leaves', 'الإجازات'], ['device', 'أجهزة البصمة والدوام']] : [['month', 'ملخصي الشهري'], ['leaves', 'إجازاتي']]);
      const tab = tabs.some((x) => x[0] === st.tab) ? st.tab : tabs[0][0]; let body = '';
      const srch = UI.search('atS', 'بحث عن موظف', "SP.st.attendance.s=this.value;SP.renderSoon()", st.s);
      if (tab === 'punch') body = me ? punchCard(me) : '';
      else if (tab === 'day') {
        const day = DB.all('attendance').filter((a) => a.date === st.date); const cnt = (s) => day.filter((a) => a.status === s).length;
        body = UI.kpis([{ t: 'حاضر', i: 'check', v: cnt('present'), tone: 'ok' }, { t: 'متأخر', i: 'clock', v: cnt('late'), tone: 'warn' }, { t: 'غائب', i: 'xmark', v: cnt('absent'), tone: 'bad' }, { t: 'إجازة', i: 'umbrella-beach', v: cnt('leave') }, { t: 'غير مسجل', i: 'circle-question', v: Math.max(0, emps0.length - day.length) }]) +
          `<div class="row mb"><input type="date" class="in" style="width:auto" value="${st.date}" onchange="SP.set('attendance',{date:this.value})">${srch}<button class="btn sm" onclick="SP.markAllPresent()"><i class="fas fa-check-double"></i>${t('تحضير غير المسجلين')}</button><span class="faint" style="font-size:.8rem">${t('عدّل الوقت مباشرة في الخانة ويُحفظ تلقائياً')}</span></div>
          <div class="card">${UI.table([{ t: 'الموظف', f: (e) => `<b data-nt>${esc(e.full_name)}</b><div class="faint" style="font-size:.72rem">${esc(L.nm('departments', e.department_id))}</div>` },
            { t: 'الدخول', f: (e) => { const a = attOf(e.id, st.date); return `<input type="time" class="in att-time" value="${esc((a && a.check_in) || '')}" onchange="SP.attEdit('${e.id}','check_in',this.value)">${a && a.in_src && a.in_src !== 'manual' ? `<i class="fas fa-${{ bio: 'fingerprint', device: 'fingerprint', self: 'mobile-screen', qr: 'qrcode' }[a.in_src] || 'pen'} faint" title="${esc(a.in_src)}"></i>` : ''}`; } },
            { t: 'الخروج', f: (e) => { const a = attOf(e.id, st.date); return `<input type="time" class="in att-time" value="${esc((a && a.check_out) || '')}" onchange="SP.attEdit('${e.id}','check_out',this.value)">`; } },
            { t: 'تأخير', n: 1, f: (e) => { const a = attOf(e.id, st.date); return a && +a.late_min ? `<span class="warn num">${hhmm(+a.late_min)}</span>` : '—'; } },
            { t: 'ساعات العمل', n: 1, f: (e) => { const a = attOf(e.id, st.date); return a && +a.work_min ? hhmm(+a.work_min) : '—'; } },
            { t: 'إضافي', n: 1, f: (e) => { const a = attOf(e.id, st.date); return a && +a.overtime_min ? `<span class="ok">${hhmm(+a.overtime_min)}</span>` : '—'; } },
            { t: 'الحالة', f: (e) => { const a = attOf(e.id, st.date); return `<select class="in" data-nosearch style="width:auto;min-width:110px" onchange="SP.attEdit('${e.id}','status',this.value)"><option value="">${t('غير مسجل')}</option>${['present', 'late', 'absent', 'leave'].map((s) => `<option value="${s}" ${a && a.status === s ? 'selected' : ''}>${esc(UI.stLabel(s))}</option>`).join('')}</select>`; } },
            { t: 'ملاحظة', f: (e) => { const a = attOf(e.id, st.date); return `<input class="in" style="min-width:120px" value="${esc((a && a.note) || '')}" onchange="SP.attEdit('${e.id}','note',this.value)">${a && a.edited_by ? `<i class="fas fa-user-pen faint" title="${esc(t('معدّل يدوياً'))}"></i>` : ''}`; } }], emps,
            { title: t('حضور يوم') + ' ' + st.date })}</div>`;
      } else if (tab === 'month') {
        const att = DB.all('attendance').filter((a) => U.month(a.date) === st.month); const of = (e) => att.filter((a) => a.employee_id === e.id);
        body = `<div class="row mb">${SP.monthPicker('attendance', st.month)}${mgr ? srch : ''}</div><div class="card">${UI.table([{ t: 'الموظف', f: (e) => `<b data-nt>${esc(e.full_name)}</b>` }, { t: 'حاضر', n: 1, f: (e) => of(e).filter((a) => a.status === 'present').length }, { t: 'متأخر', n: 1, f: (e) => of(e).filter((a) => a.status === 'late').length }, { t: 'غائب', n: 1, f: (e) => `<span class="bad">${of(e).filter((a) => a.status === 'absent').length}</span>` }, { t: 'إجازة', n: 1, f: (e) => of(e).filter((a) => a.status === 'leave').length },
          { t: 'مجموع التأخير', n: 1, f: (e) => hhmm(U.sum(of(e), (a) => +a.late_min || 0)) }, { t: 'ساعات العمل', n: 1, f: (e) => hhmm(U.sum(of(e), (a) => +a.work_min || 0)) }, { t: 'الإضافي', n: 1, f: (e) => hhmm(U.sum(of(e), (a) => +a.overtime_min || 0)) }, { t: 'نسبة الالتزام', n: 1, f: (e) => { const r = of(e); return U.pct(r.length ? (r.filter((a) => ['present', 'leave'].includes(a.status)).length / r.length) * 100 : 0); } }], emps, { title: t('ملخص الحضور') + ' ' + st.month + ' (' + U.daysInMonth(st.month) + ' ' + t('يوم') + ')' })}</div>`;
      } else if (tab === 'leaves') {
        const lv = DB.all('leaves').filter((l) => mgr || (me && l.employee_id === me.id)).sort((a, b) => (b.date_from > a.date_from ? 1 : -1));
        body = `<div class="card">${UI.table([{ t: 'الموظف', f: (l) => esc(L.empName(l.employee_id)) }, { t: 'النوع', f: (l) => esc(t(LVK[l.kind] || l.kind)) }, { t: 'من', f: (l) => U.fdate(l.date_from) }, { t: 'إلى', f: (l) => U.fdate(l.date_to) }, { t: 'الأيام', n: 1, k: 'days' }, { t: 'ملاحظة', k: 'note' }, { t: 'الحالة', f: (l) => UI.st(l.status) }], lv,
          { title: t('الإجازات'), empty: 'لا توجد طلبات إجازة', actions: (l) => (mgr && l.status === 'pending' ? `<button class="btn xs ok" onclick="SP.leaveDecision('${l.id}','approved')"><i class="fas fa-check"></i>${t('موافقة')}</button><button class="btn xs bad" onclick="SP.leaveDecision('${l.id}','rejected')"><i class="fas fa-xmark"></i></button>` : '') })}</div>`;
      } else if (tab === 'device') body = deviceTab(emps, srch);
      return SP.head('الحضور والإجازات', 'user-clock', mgr ? `<button class="btn" onclick="SP.requestLeave(true)"><i class="fas fa-plus"></i>${t('تسجيل إجازة')}</button>` : '') +
        `<div class="row mb">${UI.seg(tabs, tab, "SP.set('attendance',{tab:'$'})")}</div><div class="export-area">${body}</div>`;
    } });

  // تعديل سجل الحضور يدوياً من لوحة المدير
  SP.attEdit = async (eid, field, val) => {
    try {
      const d = SP.st.attendance.date; const e = DB.get('employees', eid); const a = attOf(eid, d);
      const cur = Object.assign({ check_in: '', check_out: '', status: '', note: '' }, a || {}); cur[field] = val;
      if (field === 'status' && ['absent', 'leave'].includes(val)) { cur.check_in = cur.check_in || ''; }
      const calc = field === 'note' ? {} : SP.attCalc(e, cur.check_in, cur.check_out, field === 'status' ? val : (['absent', 'leave'].includes(cur.status) ? cur.status : ''));
      if (field === 'status' && !val) { if (a) await DB.remove('attendance', a.id); return; }
      const patch = Object.assign({ [field]: val || (field === 'note' ? '' : null), edited_by: DB.user.id }, calc);
      if (field === 'check_in' && !a) patch.in_src = 'manual'; if (field === 'check_out') patch.out_src = 'manual';
      if (a) await DB.update('attendance', a.id, patch); else await DB.insert('attendance', Object.assign({ employee_id: eid, date: d }, patch));
      L.audit('update', 'attendance', a && a.id, { employee: e.full_name, [field]: val }); UI.toast('تم الحفظ');
    } catch (er) { UI.err(er); }
  };
  SP.markAllPresent = async () => { const d = SP.st.attendance.date; let n = 0; for (const e of DB.all('employees').filter((x) => x.status !== 'inactive')) if (!attOf(e.id, d)) { const cin = e.shift_start || DB.settings().work_start || '09:00'; await DB.insert('attendance', Object.assign({ employee_id: e.id, date: d, check_in: cin, in_src: 'manual', edited_by: DB.user.id }, SP.attCalc(e, cin, ''))); n++; } UI.toast(t('تم تحضير') + ' ' + n); };

  // ---------- أجهزة البصمة: إعدادات الدوام، ربط رقم البصمة، الاستيراد وواجهة الربط المباشر ----------
  const deviceTab = (emps, srch) => {
    const s = DB.settings(); const C = window.SP_CONFIG || {};
    return `<div class="g g2"><div class="card"><h3><i class="fas fa-business-time"></i>${t('إعدادات الدوام')}</h3><div id="attF">${UI.form([{ k: 'work_start', t: 'بداية الدوام الافتراضية', type: 'time' }, { k: 'work_end', t: 'نهاية الدوام الافتراضية', type: 'time' }, { k: 'att_grace', t: 'سماحية التأخير (دقيقة)', type: 'int' }, { k: 'tz', t: 'المنطقة الزمنية', type: 'select', opts: ['Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Qatar', 'Asia/Amman', 'Asia/Baghdad', 'Asia/Damascus', 'Asia/Beirut', 'Europe/Istanbul', 'Africa/Cairo', 'Africa/Tripoli', 'Africa/Tunis', 'Africa/Algiers', 'Africa/Casablanca', 'Asia/Muscat', 'Asia/Bahrain', 'Asia/Aden', 'Asia/Gaza'].map((z) => [z, z]) }], Object.assign({ att_grace: 10, tz: 'Asia/Riyadh', work_start: '09:00', work_end: '17:00' }, s))}</div><button class="btn pri mt" onclick="SP.saveAttSettings()"><i class="fas fa-check"></i>${t('حفظ')}</button></div>
      <div class="card"><h3><i class="fas fa-file-import"></i>${t('استيراد سجلات جهاز البصمة')}</h3><p class="faint" style="font-size:.84rem">${t('يدعم ملف attlog.dat من أجهزة ZKTeco وملفات CSV أو Excel بالأعمدة: رقم البصمة، التاريخ والوقت، النوع (اختياري: in / out). أول بصمة في اليوم دخول وآخر بصمة خروج.')}</p>
      <label class="btn pri"><i class="fas fa-upload"></i>${t('اختيار ملف')}<input type="file" hidden accept=".dat,.txt,.csv,.xlsx" onchange="SP.attImport(this.files[0]);this.value=''"></label></div></div>
      <div class="card"><h3><i class="fas fa-plug"></i>${t('الربط المباشر مع جهاز البصمة')}</h3><p class="faint" style="font-size:.84rem">${t('يرسل برنامج الربط أو الجهاز البصمات مباشرة إلى النظام باستخدام هذا المفتاح. احتفظ بالمفتاح سرياً.')}</p>
      <div class="row"><input class="in ltr mono" readonly value="${esc(s.att_device_key || '')}" placeholder="${esc(t('لم يتم إنشاء مفتاح بعد'))}" style="flex:1"><button class="btn" onclick="SP.genDeviceKey()"><i class="fas fa-key"></i>${t(s.att_device_key ? 'تجديد المفتاح' : 'إنشاء مفتاح')}</button></div>
      <pre class="ltr mono" style="font-size:.74rem;white-space:pre-wrap;background:var(--hover);padding:10px;border-radius:8px;margin-top:10px">POST ${esc(C.SUPABASE_URL || '')}/rest/v1/rpc/device_punch
apikey: ${esc(C.SUPABASE_ANON_KEY || C.SUPABASE_KEY || '')}
Content-Type: application/json

{"p_company":"${esc((DB.company || {}).id || '')}","p_key":"${esc(s.att_device_key || 'KEY')}",
 "p_rows":[{"pin":"12","ts":"2026-12-04 08:01:00","kind":"auto"}]}</pre></div>
      <div class="card"><div class="row mb"><h3 style="margin:0;flex:1"><i class="fas fa-fingerprint"></i>${t('ربط الموظفين برقم البصمة وأوقات الدوام')}</h3>${srch}</div>${UI.table([{ t: 'الموظف', f: (e) => `<b data-nt>${esc(e.full_name)}</b><div class="faint mono" style="font-size:.72rem">${esc(e.code || '')}</div>` },
        { t: 'رقم البصمة في الجهاز', f: (e) => `<input class="in ltr" style="width:110px" value="${esc(e.fingerprint_id || '')}" onchange="SP.empAttField('${e.id}','fingerprint_id',this.value)">` },
        { t: 'بداية الدوام', f: (e) => `<input type="time" class="in att-time" value="${esc(e.shift_start || '')}" onchange="SP.empAttField('${e.id}','shift_start',this.value)">` },
        { t: 'نهاية الدوام', f: (e) => `<input type="time" class="in att-time" value="${esc(e.shift_end || '')}" onchange="SP.empAttField('${e.id}','shift_end',this.value)">` }], emps, { title: t('ربط البصمة') })}</div>`;
  };
  SP.saveAttSettings = async () => { try { const v = UI.read(document.getElementById('attF'), [{ k: 'work_start' }, { k: 'work_end' }, { k: 'att_grace', type: 'int' }, { k: 'tz' }]); await DB.saveSettings(v); UI.toast('تم الحفظ'); } catch (e) { UI.err(e); } };
  SP.empAttField = async (id, k, v) => { try { if (k === 'fingerprint_id' && v && DB.all('employees').some((e) => e.id !== id && String(e.fingerprint_id || '') === String(v).trim())) throw new Error(t('رقم البصمة مستخدم لموظف آخر')); await DB.update('employees', id, { [k]: String(v).trim() || null }); UI.toast('تم الحفظ'); } catch (e) { UI.err(e); } };
  SP.genDeviceKey = async () => { if (DB.settings().att_device_key && !(await UI.confirm(t('سيتوقف المفتاح القديم عن العمل. متابعة؟')))) return; const k = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join(''); await DB.saveSettings({ att_device_key: k }); UI.toast('تم إنشاء المفتاح'); SP.render(); };
  const normTs = (x) => { if (x instanceof Date) { const p = (n) => String(n).padStart(2, '0'); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()) + ' ' + p(x.getHours()) + ':' + p(x.getMinutes()); }
    const s = String(x || '').trim().replace('T', ' '); let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ ]+(\d{1,2}):(\d{2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')} ${m[4].padStart(2, '0')}:${m[5]}`;
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})[ ]+(\d{1,2}):(\d{2})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')} ${m[4].padStart(2, '0')}:${m[5]}`; return null; };
  SP.attParse = async (file) => {
    const rows = [];
    if (/\.xlsx$/i.test(file.name)) {
      if (!window.ExcelJS) throw new Error(t('مكتبة Excel لم تكتمل بعد، حاول مرة أخرى'));
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await file.arrayBuffer()); const ws = wb.worksheets[0];
      ws.eachRow((r) => { const v = r.values.slice(1).map((c) => (c && c.result !== undefined ? c.result : c && c.text ? c.text : c)); rows.push(v); });
    } else {
      const txt = await file.text(); txt.split(/\r?\n/).forEach((ln) => { if (!ln.trim()) return; rows.push(ln.includes('\t') ? ln.trim().split(/\t+/) : ln.split(/[,;]/).map((x) => x.trim().replace(/^"|"$/g, ''))); });
    }
    const out = [];
    rows.forEach((r) => { const pin = String(r[0] == null ? '' : r[0]).trim(); let ts = normTs(r[1]); let rest = r.slice(2);
      if (!ts && r[2] != null) { ts = normTs(String(r[1]) + ' ' + String(r[2])); rest = r.slice(3); }
      if (!pin || !ts || !/^\w+$/.test(pin)) return; const k = String(rest[0] == null ? '' : rest[0]).trim().toLowerCase();
      const kind = ['in', 'دخول', 'c/in', 'checkin'].includes(k) ? 'in' : ['out', 'خروج', 'c/out', 'checkout'].includes(k) ? 'out' : /\.dat$|\.txt$/i.test(file.name) && (k === '0' || k === '1') ? (k === '0' ? 'in' : 'out') : 'auto';
      out.push({ pin, ts, kind }); });
    return out;
  };
  SP.attImport = async (file) => {
    if (!file) return;
    try {
      const rows = await SP.attParse(file); if (!rows.length) throw new Error(t('لم يتم العثور على سجلات صالحة في الملف'));
      const byPin = {}; DB.all('employees').forEach((e) => { if (e.fingerprint_id) byPin[String(e.fingerprint_id).trim()] = e; });
      const g = {}; let unk = 0; rows.forEach((r) => { const e = byPin[r.pin]; if (!e) { unk++; return; } const d = r.ts.slice(0, 10), tm = r.ts.slice(11, 16); const k = e.id + '|' + d; g[k] = g[k] || { e, d, ins: [], outs: [], all: [] }; g[k].all.push(tm); if (r.kind === 'in') g[k].ins.push(tm); if (r.kind === 'out') g[k].outs.push(tm); });
      const list = Object.values(g); const dates = [...new Set(list.map((x) => x.d))].sort();
      if (!(await UI.confirm(`${t('سجلات صالحة')}: ${rows.length - unk} — ${t('موظفون')}: ${new Set(list.map((x) => x.e.id)).size} — ${t('أيام')}: ${dates.length} (${dates[0] || ''} - ${dates[dates.length - 1] || ''})${unk ? ' — ' + t('أرقام بصمة غير مربوطة') + ': ' + unk : ''}. ${t('سيتم تحديث سجلات الحضور لهذه الأيام. متابعة؟')}`))) return;
      let n = 0;
      for (const x of list) {
        x.all.sort(); const cin = (x.ins.sort()[0]) || x.all[0]; const outs = x.outs.sort(); let cout = outs[outs.length - 1] || (x.all.length > 1 ? x.all[x.all.length - 1] : ''); if (cout && cout <= cin) cout = '';
        const a = attOf(x.e.id, x.d); const patch = Object.assign({ check_in: cin, check_out: cout || null, in_src: 'device', out_src: cout ? 'device' : null, device: file.name.slice(0, 60) }, SP.attCalc(x.e, cin, cout));
        if (a) { if (a.status === 'leave') continue; await DB.update('attendance', a.id, patch); } else await DB.insert('attendance', Object.assign({ employee_id: x.e.id, date: x.d }, patch)); n++;
      }
      L.audit('import', 'attendance', null, { file: file.name, rows: n }); UI.toast(t('تم استيراد') + ' ' + n + ' ' + t('سجل حضور'));
    } catch (e) { UI.err(e); }
  };
  SP.requestLeave = (forOther) => UI.formModal({ title: forOther ? 'تسجيل إجازة' : 'طلب إجازة', icon: 'umbrella-beach', fields: (forOther ? [{ k: 'employee_id', t: 'الموظف', type: 'ref', ref: 'employees', label: (e) => e.full_name, req: true }] : []).concat([{ k: 'kind', t: 'نوع الإجازة', type: 'select', opts: Object.entries(LVK) }, { k: 'date_from', t: 'من', type: 'date', req: true }, { k: 'date_to', t: 'إلى', type: 'date', req: true }, { k: 'note', t: 'السبب / ملاحظة', full: true }]), values: { date_from: U.today(), date_to: U.today(), kind: 'annual' },
    save: async (v) => { const eid = forOther ? v.employee_id : (L.myEmp() || {}).id; if (!eid) throw new Error(t('لا يوجد ملف موظف مرتبط بحسابك')); if (v.date_to < v.date_from) throw new Error(t('تاريخ النهاية قبل البداية')); const days = Math.round((new Date(v.date_to) - new Date(v.date_from)) / 864e5) + 1;
      await DB.insert('leaves', { employee_id: eid, kind: v.kind, date_from: v.date_from, date_to: v.date_to, days, note: v.note, status: forOther ? 'approved' : 'pending' }); if (!forOther) L.notify({ target_role: 'branch_manager', title: t('طلب إجازة جديد'), body: L.empName(eid) + ' — ' + days + ' ' + t('يوم'), kind: 'hr', link: 'attendance' }); UI.toast(forOther ? 'تم التسجيل' : 'تم إرسال الطلب للمدير'); } });
  SP.leaveDecision = async (id, s) => { const l = DB.get('leaves', id); await DB.update('leaves', id, { status: s }); if (s === 'approved') { for (let d = l.date_from; d <= l.date_to; d = U.addDays(d, 1)) { const a = DB.all('attendance').find((x) => x.employee_id === l.employee_id && x.date === d); if (a) await DB.update('attendance', a.id, { status: 'leave' }); else await DB.insert('attendance', { employee_id: l.employee_id, date: d, status: 'leave' }); } }
    const pr = DB.all('users_profiles').find((u) => u.employee_id === l.employee_id); if (pr) L.notify({ user_id: pr.user_id, title: t(s === 'approved' ? 'تمت الموافقة على إجازتك' : 'تم رفض طلب الإجازة'), body: U.fdate(l.date_from) + ' — ' + U.fdate(l.date_to), kind: 'hr', link: 'attendance' }); UI.toast('تم'); };

  // ================= الرواتب =================
  SP.page('payroll', { t: 'الرواتب والسلف', i: 'money-check-dollar', g: 'hr', roles: ['accountant'],
    render() {
      const st = SP.state('payroll', { tab: 'run', month: U.prevMonth(U.month()) }); let body = '';
      if (st.tab === 'run') {
        const saved = DB.all('payroll').filter((p) => p.month === st.month); const emps = DB.all('employees').filter((e) => e.status !== 'inactive');
        const rows = emps.map((e) => saved.find((p) => p.employee_id === e.id) || Object.assign({ _draft: true }, L.payrollDraft(e, st.month)));
        const allPaid = saved.length && saved.every((p) => p.status === 'paid');
        body = `${UI.kpis([{ t: 'إجمالي الرواتب', i: 'money-check-dollar', v: U.money(U.sum(rows, (p) => +p.base + +p.allowances)) }, { t: 'العمولات', i: 'percent', v: U.money(U.sum(rows, 'commission')) }, { t: 'الخصومات والسلف', i: 'minus', v: U.money(U.sum(rows, (p) => +p.deductions + +p.advances)) }, { t: 'صافي المستحق', i: 'wallet', v: U.money(U.sum(rows, 'net')), tone: allPaid ? 'ok' : 'warn' }])}
          <div class="alert info mb"><i class="fas fa-circle-info"></i>${t('العمولة تُحسب تلقائياً لمندوبي المبيعات من صافي مبيعاتهم، وتُخصم السلف القائمة وأيام الغياب، وعند الاعتماد يتم إنشاء قيد الرواتب.')}</div>
          <div class="card">${UI.table([{ t: 'الموظف', f: (p) => `<b data-nt>${esc(L.empName(p.employee_id))}</b>` }, { t: 'الأساسي', n: 1, f: (p) => U.n(p.base), sum: 1, sv: 'base' }, { t: 'البدلات', n: 1, f: (p) => U.n(p.allowances), sum: 1, sv: 'allowances' }, { t: 'العمولة', n: 1, f: (p) => U.n(p.commission), sum: 1, sv: 'commission' }, { t: 'مكافآت', n: 1, f: (p) => U.n(p.bonuses), sum: 1, sv: 'bonuses' }, { t: 'خصومات', n: 1, f: (p) => U.n(p.deductions), sum: 1, sv: 'deductions' }, { t: 'سلف', n: 1, f: (p) => U.n(p.advances), sum: 1, sv: 'advances' }, { t: 'الصافي', n: 1, f: (p) => `<b>${U.n(p.net)}</b>`, sum: 1, sv: 'net' }, { t: 'ملاحظة', k: 'note' }, { t: 'الحالة', f: (p) => UI.st(p._draft ? 'draft' : p.status) }], rows,
            { title: t('مسير رواتب') + ' ' + st.month, actions: (p) => (!p._draft && p.status !== 'paid' ? `<button class="btn xs" onclick="SP.editPay('${p.id}')"><i class="fas fa-pen"></i></button>` : !p._draft ? `<button class="btn xs" onclick="SP.payslip('${p.id}')"><i class="fas fa-file-lines"></i></button>` : '') })}</div>`;
      } else {
        const tx = DB.all('employee_txns').sort((a, b) => (b.date > a.date ? 1 : -1));
        body = `<div class="card">${UI.table([{ t: 'التاريخ', f: (x) => U.fdate(x.date) }, { t: 'الموظف', f: (x) => esc(L.empName(x.employee_id)) }, { t: 'النوع', f: (x) => UI.badge(t(TXK[x.kind]), x.kind === 'deduction' ? 'bad' : x.kind === 'advance' ? 'warn' : 'ok') }, { t: 'شهر الاحتساب', f: (x) => esc(x.month || U.month(x.date)) }, { t: 'المبلغ', n: 1, f: (x) => U.n(x.amount) }, { t: 'ملاحظة', k: 'note' }], tx,
          { title: t('السلف والمكافآت والخصومات'), actions: (x) => `<button class="btn xs bad" onclick="SP.del('employee_txns','${x.id}')"><i class="fas fa-trash"></i></button>` })}</div>
          <div class="card"><h3><i class="fas fa-hand-holding-dollar"></i>${t('أرصدة السلف القائمة')}</h3>${UI.table([{ t: 'الموظف', f: (e) => esc(e.full_name) }, { t: 'الرصيد', n: 1, f: (e) => U.n(L.advanceBalance(e.id)), sum: 1, sv: (e) => L.advanceBalance(e.id) }], DB.all('employees').filter((e) => L.advanceBalance(e.id) > 0), { empty: 'لا توجد سلف قائمة', mascot: false })}</div>`;
      }
      const saved = DB.all('payroll').filter((p) => p.month === st.month);
      const acts = st.tab === 'run' ? `${SP.monthPicker('payroll', st.month)}${!saved.length ? `<button class="btn pri" onclick="SP.runPayroll()"><i class="fas fa-calculator"></i>${t('احتساب واعتماد المسير')}</button>` : ''}${saved.some((p) => p.status === 'approved') ? `<button class="btn ok" onclick="SP.payPayroll()"><i class="fas fa-money-bill-transfer"></i>${t('صرف الرواتب')}</button>` : ''}${saved.length && saved.every((p) => p.status !== 'paid') ? `<button class="btn bad" onclick="SP.resetPayroll()"><i class="fas fa-rotate-left"></i>${t('إعادة الاحتساب')}</button>` : ''}` : `<button class="btn pri" onclick="SP.addTxn()"><i class="fas fa-plus"></i>${t('سلفة / مكافأة / خصم')}</button>`;
      return SP.head('الرواتب والسلف', 'money-check-dollar', acts) + `<div class="row mb">${UI.seg([['run', 'مسير الرواتب'], ['tx', 'السلف والمكافآت والخصومات']], st.tab, "SP.set('payroll',{tab:'$'})")}</div><div class="export-area">${body}</div>`;
    } });
  SP.runPayroll = async () => { const m = SP.st.payroll.month; if (!(await UI.confirm(t('اعتماد مسير رواتب شهر') + ' ' + m + '؟'))) return;
    for (const e of DB.all('employees').filter((x) => x.status !== 'inactive')) { const d = L.payrollDraft(e, m); d.status = 'approved'; await DB.insert('payroll', d); }
    for (const x of DB.all('employee_txns').filter((x) => ['bonus', 'allowance', 'deduction'].includes(x.kind) && (x.month === m || (!x.month && U.month(x.date) === m)))) await DB.update('employee_txns', x.id, { settled: true });
    L.audit('approve', 'payroll', null, { month: m }); UI.toast('تم اعتماد المسير وإنشاء قيد الرواتب'); };
  SP.payPayroll = async () => { const m = SP.st.payroll.month; if (!(await UI.confirm(t('تأكيد صرف رواتب') + ' ' + m + '؟'))) return; for (const p of DB.all('payroll').filter((x) => x.month === m && x.status === 'approved')) await DB.update('payroll', p.id, { status: 'paid', paid_date: U.today() });
    DB.all('users_profiles').filter((u) => u.employee_id).forEach((u) => L.notify({ user_id: u.user_id, title: t('تم صرف راتب شهر') + ' ' + m, kind: 'hr', link: 'attendance' })); UI.toast('تم صرف الرواتب'); };
  SP.resetPayroll = async () => { const m = SP.st.payroll.month; if (!(await UI.confirm(t('حذف المسير المعتمد وإعادة احتسابه؟'), { danger: true }))) return; for (const p of DB.all('payroll').filter((x) => x.month === m)) await DB.remove('payroll', p.id); for (const x of DB.all('employee_txns').filter((x) => x.settled && (x.month === m || U.month(x.date) === m))) await DB.update('employee_txns', x.id, { settled: false }); UI.toast('تم'); };
  SP.editPay = (id) => { const p = DB.get('payroll', id); UI.formModal({ title: t('تعديل راتب') + ' ' + L.empName(p.employee_id), icon: 'pen', fields: [{ k: 'base', t: 'الأساسي', type: 'money' }, { k: 'allowances', t: 'البدلات', type: 'money' }, { k: 'commission', t: 'العمولة', type: 'money' }, { k: 'bonuses', t: 'مكافآت', type: 'money' }, { k: 'deductions', t: 'خصومات', type: 'money' }, { k: 'advances', t: 'سلف مستقطعة', type: 'money' }, { k: 'note', t: 'ملاحظة', full: true }], values: p,
    save: async (v) => { v.net = U.r2(v.base + v.allowances + v.commission + v.bonuses - v.deductions - v.advances); await DB.update('payroll', id, v); UI.toast('تم'); } }); };
  SP.payslip = (id) => { const p = DB.get('payroll', id); const e = DB.get('employees', p.employee_id) || {}; UI.printHtml(t('قسيمة راتب') + ' ' + p.month, `<h2>${esc(e.full_name)} — ${esc(e.code || '')}</h2><p>${esc(e.job_title || '')} · ${esc(L.nm('departments', e.department_id))} · ${t('شهر')} ${p.month}</p><table><tbody>${[['الراتب الأساسي', p.base], ['البدلات', p.allowances], ['العمولة', p.commission], ['المكافآت', p.bonuses], ['الخصومات', -p.deductions], ['السلف المستقطعة', -p.advances]].map(([k, v]) => `<tr><td>${t(k)}</td><td class="n">${U.n(v)}</td></tr>`).join('')}<tr><td><b>${t('صافي الراتب')}</b></td><td class="n"><b>${U.money(p.net)}</b></td></tr></tbody></table><p>${t('تاريخ الصرف')}: ${U.fdate(p.paid_date)}</p>`); };
  SP.addTxn = () => UI.formModal({ title: 'سلفة / مكافأة / خصم', icon: 'hand-holding-dollar', fields: [{ k: 'employee_id', t: 'الموظف', type: 'ref', ref: 'employees', label: (e) => e.full_name, req: true }, { k: 'kind', t: 'النوع', type: 'select', opts: Object.entries(TXK) }, { k: 'amount', t: 'المبلغ', type: 'money', req: true }, { k: 'date', t: 'التاريخ', type: 'date' }, { k: 'month', t: 'شهر الاحتساب في الراتب', type: 'month' }, { k: 'note', t: 'ملاحظة', full: true }], values: { kind: 'advance', date: U.today(), month: U.month() },
    save: async (v) => { await DB.insert('employee_txns', Object.assign(v, { settled: false })); const pr = DB.all('users_profiles').find((u) => u.employee_id === v.employee_id); if (pr) L.notify({ user_id: pr.user_id, title: t('حركة جديدة على راتبك') + ': ' + t(TXK[v.kind]), body: U.money(v.amount), kind: 'hr' }); UI.toast('تم'); } });
})();
