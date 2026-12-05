/* ============================================================
   الشاملة برو 8.0 — مهامي وملاحظاتي ومواعيدي
   دمج "لوحة الأدوات والمهام" من المنصة الشاملة داخل البرنامج (منصة واحدة بلا ازدواجية)
   نفس الجدول السابق: user_workspace (todos / notes / appointments) لكل مستخدم — RLS: user_id = auth.uid()
   ============================================================ */
(function () {
  'use strict';
  const t = (s) => SPI18n.t(s);
  const U = window.SPUtil, esc = U.esc;
  const W = { loaded: false, loading: null, todos: [], notes: '', apps: [], timer: null, state: '' };
  const key = () => 'fg_ws_' + ((DB.user && DB.user.id) || 'x');

  function local() { try { return JSON.parse(localStorage.getItem(key()) || 'null'); } catch (e) { return null; } }
  function cache() { try { localStorage.setItem(key(), JSON.stringify({ todos: W.todos, notes: W.notes, appointments: W.apps, dirty: !!W.timer })); } catch (e) {} }
  function apply(d) { W.todos = Array.isArray(d && d.todos) ? d.todos : []; W.notes = (d && d.notes) || ''; W.apps = Array.isArray(d && d.appointments) ? d.appointments : []; }

  async function load() {
    if (W.loaded || W.loading) return W.loading;
    const l = local(); if (l) apply(l);
    W.loading = (async () => {
      try {
        const sb = DB.client && DB.client();
        if (sb && DB.user) {
          const { data, error } = await sb.from('user_workspace').select('todos,notes,appointments').eq('user_id', DB.user.id).maybeSingle();
          if (!error) { if (data && !(l && l.dirty)) apply(data); W.state = 'cloud'; if (l && l.dirty) await push(); }
          else W.state = 'off';
        }
      } catch (e) { W.state = 'off'; }
      W.loaded = true; W.loading = null; cache();
      if (SP.cur === 'my_desk') SP.render();
    })();
    return W.loading;
  }
  async function push() {
    clearTimeout(W.timer); W.timer = null;
    const sb = DB.client && DB.client(); if (!sb || !DB.user) return;
    const { error } = await sb.from('user_workspace').upsert({ user_id: DB.user.id, todos: W.todos.slice(0, 1000), notes: String(W.notes || '').slice(0, 200000), appointments: W.apps.slice(0, 2000) }, { onConflict: 'user_id' });
    W.state = error ? 'off' : 'cloud'; cache();
    const s = document.getElementById('wsSync'); if (s) s.innerHTML = sync();
  }
  function save() { cache(); clearTimeout(W.timer); W.timer = setTimeout(() => push().catch(() => {}), 700); }
  const sync = () => W.state === 'cloud' ? `<i class="fas fa-cloud"></i> ${t('محفوظ في حسابك')}` : W.state === 'off' ? `<i class="fas fa-cloud-arrow-up"></i> ${t('غير متصل، سيُحفظ لاحقاً')}` : '';

  SP.page('my_desk', { t: 'مهامي وملاحظاتي', i: 'list-check', g: 'main',
    render() {
      load();
      const pend = W.todos.filter((x) => !x.completed).length;
      const apps = W.apps.slice().map((a, i) => Object.assign({ i }, a)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      return SP.head('مهامي وملاحظاتي', 'list-check', `<span class="faint" id="wsSync" style="font-size:.8rem">${sync()}</span>`, { noFilter: true, sub: t('مساحة عمل خاصة بك: المهام والمواعيد والملاحظات، محفوظة في حسابك وتظهر على أي جهاز') }) +
        UI.kpis([{ t: 'مهام قيد التنفيذ', i: 'hourglass-half', v: pend }, { t: 'إجمالي المهام', i: 'list-check', v: W.todos.length }, { t: 'المواعيد القادمة', i: 'calendar-days', v: W.apps.filter((a) => String(a.date) >= U.today()).length }]) +
        `<div class="g g2"><div class="card"><h3><i class="fas fa-list-check"></i>${t('المهام')}</h3>
          <div class="row"><input class="in" id="wsTodo" maxlength="500" placeholder="${U.attr(t('أضف مهمة جديدة...'))}" style="flex:1"><button class="btn pri" onclick="SP.wsAdd()"><i class="fas fa-plus"></i>${t('إضافة')}</button></div>
          <div class="mt">${W.todos.length ? W.todos.map((x, i) => `<label class="row" style="padding:7px 0;border-bottom:1px solid var(--line-2);gap:10px"><input type="checkbox" ${x.completed ? 'checked' : ''} onchange="SP.wsToggle(${i},this.checked)"><span style="flex:1;${x.completed ? 'text-decoration:line-through;opacity:.6' : ''}" data-nt>${esc(x.text)}</span><button class="icon-btn" title="${t('حذف')}" onclick="event.preventDefault();SP.wsDel(${i})"><i class="fas fa-trash"></i></button></label>`).join('') : UI.empty('لا توجد مهام بعد', false)}</div></div>
        <div class="card"><h3><i class="fas fa-calendar-days"></i>${t('المواعيد')}</h3>
          <div class="form"><div class="fld"><label>${t('العنوان')}</label><input class="in" id="wsAT" maxlength="300"></div><div class="fld"><label>${t('التاريخ')}</label><input class="in" type="date" id="wsAD" value="${U.today()}"></div><div class="fld full"><label>${t('التفاصيل')}</label><input class="in" id="wsAX" maxlength="2000"></div></div>
          <button class="btn mt" onclick="SP.wsAddApp()"><i class="fas fa-plus"></i>${t('إضافة موعد')}</button>
          <div class="mt">${apps.length ? apps.map((a) => `<div class="row" style="padding:7px 0;border-bottom:1px solid var(--line-2);gap:10px"><span class="badge ${String(a.date) < U.today() ? 'b-mute' : 'b-gold'} num">${esc(U.fdate(a.date))}</span><span style="flex:1"><b data-nt>${esc(a.title)}</b>${a.desc ? `<div class="faint" style="font-size:.8rem" data-nt>${esc(a.desc)}</div>` : ''}</span><button class="icon-btn" title="${t('حذف')}" onclick="SP.wsDelApp(${a.i})"><i class="fas fa-trash"></i></button></div>`).join('') : UI.empty('لا توجد مواعيد', false)}</div></div></div>
        <div class="card mt"><h3><i class="fas fa-note-sticky"></i>${t('مسودة الملاحظات')}</h3><textarea class="in" id="wsNotes" rows="8" maxlength="200000" placeholder="${U.attr(t('اكتب ملاحظاتك وتوجيهاتك هنا...'))}" oninput="SP.wsNotes(this.value)" data-nt>${esc(W.notes)}</textarea></div>`;
    },
    after(el) { const i = el.querySelector('#wsTodo'); if (i) i.onkeydown = (e) => { if (e.key === 'Enter') SP.wsAdd(); }; } });

  SP.wsAdd = () => { const i = document.getElementById('wsTodo'); const v = (i && i.value.trim()) || ''; if (!v) return; W.todos.push({ text: v.slice(0, 500), completed: false }); save(); SP.render(); setTimeout(() => { const n = document.getElementById('wsTodo'); if (n) n.focus(); }, 30); };
  SP.wsToggle = (i, c) => { if (!W.todos[i]) return; W.todos[i].completed = !!c; save(); SP.render(); };
  SP.wsDel = async (i) => { if (!(await UI.confirm(t('حذف هذه المهمة؟')))) return; W.todos.splice(i, 1); save(); SP.render(); };
  SP.wsAddApp = () => { const g = (id) => (document.getElementById(id) || {}).value || ''; const ti = g('wsAT').trim(), d = g('wsAD'); if (!ti || !d) return UI.toast(t('أدخل العنوان والتاريخ'), 'warn'); W.apps.push({ title: ti.slice(0, 300), date: d, desc: g('wsAX').slice(0, 2000) }); save(); SP.render(); };
  SP.wsDelApp = async (i) => { if (!(await UI.confirm(t('حذف هذا الموعد؟')))) return; W.apps.splice(i, 1); save(); SP.render(); };
  SP.wsNotes = (v) => { W.notes = v; save(); };
  window.addEventListener('pagehide', () => { if (W.timer) push().catch(() => {}); });
})();
