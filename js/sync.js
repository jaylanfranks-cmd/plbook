'use strict';
/* Online sync with Supabase. The app keeps working offline from its local copy; this pushes changes up,
   pulls everyone else's changes down, and listens for live updates. The database enforces squad-level access. */
const Sync = (() => {
  const CFG = window.PLBOOK_CONFIG || {};
  const enabled = !!(CFG.supabaseUrl && CFG.supabaseKey);
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js';
  const SNAPKEY = 'plbook.snap';
  const SEP = '\u0001';
  const ARR = ['soldiers', 'counselings', 'evals', 'awards', 'promotions', 'profiles', 'absences', 'rst', 'drills', 't2tTasks', 'dutyDetails',
    'dutyLog', 'orders', 'taskings', 'tasks', 'vehicles', 'faults', 'services', 'items', 'plan90', 'nco', 'quickwins', 'milestones', 'packing', 'forms'];
  const CONFIG = ['readinessItems', 'awayCodes', 'docs'];
  let sb = null, session = null, member = null, unitName = '', status = enabled ? 'starting' : 'off', statusMsg = '';
  let snap = new Map(), pushing = false, again = false, channel = null, members = [], invites = [];

  const key = (coll, id) => coll + SEP + id;
  const schemaOf = coll => Object.values(SC).find(x => x.coll === coll);
  const sqOf = sid => { const x = Store.soldier(sid); return x ? x.squad : null; };

  /* ---------- state <-> rows ---------- */
  function flatten(s) {
    const out = new Map();
    const put = (coll, id, squad, data) => out.set(key(coll, String(id)), { coll, id: String(id), squad: squad ?? null, data });
    for (const c of ARR) {
      const sc = schemaOf(c);
      for (const r of s[c] || []) put(c, r.id, sc ? (sc.leaderOnly ? '__leaders' : Store.squadOf(r, sc)) : null, r);
    }
    for (const [sid, v] of Object.entries(s.readiness || {})) put('readiness', sid, sqOf(sid), v);
    for (const [sid, v] of Object.entries(s.atStatus || {})) put('atStatus', sid, sqOf(sid), { v });
    for (const [d, m] of Object.entries(s.attendance || {})) for (const [sid, v] of Object.entries(m)) put('attendance', `${d}|${sid}`, sqOf(sid), { v });
    for (const [k, v] of Object.entries(s.t2tCells || {})) put('t2t', k, sqOf(k.split('|')[2]), { v });
    for (const [sid, t] of Object.entries((s.recall || {}).reached || {})) put('recall', sid, sqOf(sid), { t });
    const { role, ...meta } = s.meta;
    put('config', 'meta', null, meta);
    put('config', 'recallStart', null, { started: (s.recall || {}).started || '' });
    for (const c of CONFIG) put('config', c, null, s[c]);
    return out;
  }
  const sig = r => JSON.stringify([r.squad ?? null, r.data]);
  function applyRow(s, r, del) {
    const { coll, id, data } = r;
    if (ARR.includes(coll)) {
      s[coll] = s[coll] || [];
      const i = s[coll].findIndex(x => x.id === id);
      if (del) { if (i >= 0) s[coll].splice(i, 1); } else if (i >= 0) s[coll][i] = data; else s[coll].push(data);
    } else if (coll === 'readiness') { if (del) delete s.readiness[id]; else s.readiness[id] = data; }
    else if (coll === 'atStatus') { if (del) delete s.atStatus[id]; else s.atStatus[id] = data.v; }
    else if (coll === 'attendance') { const [d, sid] = id.split('|'); s.attendance[d] = s.attendance[d] || {}; if (del) delete s.attendance[d][sid]; else s.attendance[d][sid] = data.v; }
    else if (coll === 't2t') { if (del) delete s.t2tCells[id]; else s.t2tCells[id] = data.v; }
    else if (coll === 'recall') { s.recall.reached = s.recall.reached || {}; if (del) delete s.recall.reached[id]; else s.recall.reached[id] = data.t; }
    else if (coll === 'config' && !del) {
      if (id === 'meta') s.meta = { ...s.meta, ...data, role: s.meta.role };
      else if (id === 'recallStart') s.recall.started = data.started;
      else if (CONFIG.includes(id)) s[id] = data;
    }
  }
  function skeleton(role) {
    const s = Seed.make();
    for (const c of ARR) s[c] = [];
    Object.assign(s, { readiness: {}, atStatus: {}, attendance: {}, t2tCells: {}, recall: { started: '', reached: {} } });
    s.meta.role = role;
    return s;
  }

  /* ---------- status ---------- */
  const LABEL = { off: 'This device only', starting: 'Connecting…', signedout: 'Not signed in', nounit: 'No platoon yet', ok: 'Synced', saving: 'Saving…', offline: 'Offline: saved on this device', error: 'Sync problem' };
  function setStatus(st, msg = '') {
    status = st; statusMsg = msg;
    const el = document.getElementById('sync');
    if (el) { el.className = 'sync ' + st; el.title = msg || LABEL[st]; el.querySelector('span').textContent = LABEL[st]; }
  }

  /* ---------- push / pull ---------- */
  function loadSnap() { try { const o = JSON.parse(localStorage.getItem(SNAPKEY) || 'null'); return o && o.unit === member.unit_id && o.user === session.user.id ? new Map(o.rows) : null; } catch (e) { return null; } }
  function saveSnap() { try { localStorage.setItem(SNAPKEY, JSON.stringify({ unit: member.unit_id, user: session.user.id, rows: [...snap] })); } catch (e) { /* storage full: next pull rebuilds */ } }
  const ready = () => !!(sb && session && member);

  async function push() {
    if (!ready()) return;
    if (pushing) { again = true; return; }
    pushing = true;
    try {
      const cur = flatten(Store.get()), ups = [], dels = {};
      for (const [k, r] of cur) { const j = sig(r); if (snap.get(k) !== j) ups.push({ k, j, row: { unit_id: member.unit_id, coll: r.coll, id: r.id, squad: r.squad, data: r.data } }); }
      for (const k of snap.keys()) if (!cur.has(k)) { const [coll, id] = k.split(SEP); (dels[coll] = dels[coll] || []).push({ k, id }); }
      if (!ups.length && !Object.keys(dels).length) { setStatus('ok'); return; }
      setStatus('saving');
      const denied = [];
      for (let i = 0; i < ups.length; i += 400) {
        const batch = ups.slice(i, i + 400);
        const { error } = await sb.from('records').upsert(batch.map(x => x.row));
        if (error) {
          if (!/row-level security/i.test(error.message)) throw error;
          for (const x of batch) { const r = await sb.from('records').upsert(x.row); if (r.error) denied.push(x); else snap.set(x.k, x.j); }
        } else batch.forEach(x => snap.set(x.k, x.j));
      }
      for (const [coll, list] of Object.entries(dels)) {
        for (let i = 0; i < list.length; i += 200) {
          const part = list.slice(i, i + 200);
          const { error } = await sb.from('records').delete().eq('unit_id', member.unit_id).eq('coll', coll).in('id', part.map(x => x.id));
          if (error) throw error;
          part.forEach(x => snap.delete(x.k));
        }
      }
      saveSnap();
      if (denied.length) { setStatus('error', `${denied.length} change(s) outside your squad were not saved.`); UI.toast('Some changes are outside your squad and were not saved'); denied.forEach(x => snap.set(x.k, x.j)); }
      else setStatus('ok');
    } catch (e) {
      console.error(e);
      setStatus(navigator.onLine ? 'error' : 'offline', e.message || String(e));
    } finally {
      pushing = false;
      if (again) { again = false; push(); }
    }
  }
  const pushSoon = U.debounce(push, 700);

  async function pull() {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('records').select('coll,id,squad,data').eq('unit_id', member.unit_id).order('coll').order('id').range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    const s = skeleton(roleOf(member));
    for (const r of rows) applyRow(s, r);
    Store.replace(s, true);
    snap = new Map([...flatten(Store.get())].map(([k, r]) => [k, sig(r)]));
    // rows the server has that this view does not produce (e.g. other squads' data an SL cannot see) stay untouched server-side
    saveSnap();
    return rows.length;
  }

  function subscribe() {
    if (channel) sb.removeChannel(channel);
    const rerender = U.debounce(() => { App.chrome(); App.render(); }, 250);
    channel = sb.channel('records-' + member.unit_id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `unit_id=eq.${member.unit_id}` }, p => {
        const del = p.eventType === 'DELETE', r = del ? p.old : p.new;
        if (!r || !r.coll) return;
        const k = key(r.coll, r.id);
        if (!del && snap.get(k) === sig(r)) return;            // our own echo
        if (del && !snap.has(k)) return;
        applyRow(Store.get(), r, del);
        if (del) snap.delete(k); else snap.set(k, sig(r));
        Store.save(true); saveSnap(); rerender();
      })
      .subscribe(st => { if (st === 'SUBSCRIBED') setStatus('ok'); });
  }

  const roleOf = m => m.role === 'SL' ? `SL:${m.squad}` : m.role;

  /* ---------- auth + membership ---------- */
  function loadLib() {
    if (window.supabase) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = LIB; s.onload = res; s.onerror = () => rej(new Error('Could not load the online library (offline?)')); document.head.appendChild(s); });
  }
  async function init() {
    if (!enabled) { setStatus('off'); return; }
    try {
      // a tapped sign-in link comes back as #access_token=... (or #error_description=... if it expired)
      const authHash = /access_token=|error_description=/.test(location.hash);
      const linkErr = authHash ? new URLSearchParams(location.hash.slice(1)).get('error_description') : null;
      await loadLib();
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
      const { data } = await sb.auth.getSession();
      session = data.session;
      if (authHash) history.replaceState(null, '', location.pathname + location.search + '#/account');
      if (linkErr) UI.toast(`Sign-in link didn't work: ${linkErr}. Request a new one.`);
      sb.auth.onAuthStateChange((ev, ses) => {
        const was = session && session.user.id; session = ses;
        if (ev === 'SIGNED_IN' && ses && ses.user.id !== was) afterLogin();
        if (ev === 'SIGNED_OUT') { member = null; setStatus('signedout'); App.chrome(); App.render(); }
      });
      if (session) await afterLogin(); else { setStatus('signedout'); App.render(); }
      addEventListener('online', () => push());
      setInterval(() => { if (ready() && snap.size) push(); }, 30000);
    } catch (e) { console.error(e); setStatus('offline', e.message); }
  }
  async function afterLogin() {
    try {
      setStatus('starting');
      await sb.rpc('claim_invites');
      const { data, error } = await sb.from('members').select('unit_id,role,squad,units(name)').eq('user_id', session.user.id).limit(1);
      if (error) throw error;
      member = data && data[0] || null;
      if (!member) { setStatus('nounit'); App.chrome(); App.render(); return; }
      unitName = member.units ? member.units.name : '';
      const old = loadSnap();
      if (old) { snap = old; Store.get().meta.role = roleOf(member); await push(); }
      const n = await pull();
      subscribe();
      setStatus('ok');
      App.chrome(); App.render();
      UI.toast(`Signed in · ${n} records synced`);
      if (Store.isLeader()) loadMembers();
    } catch (e) { console.error(e); setStatus('error', e.message); App.render(); }
  }
  async function sendCode(email) {
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
    if (error) throw error;
  }
  async function verify(email, token) {
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
  }
  async function signOut() {
    if (channel) sb.removeChannel(channel);
    await sb.auth.signOut();
    localStorage.removeItem(SNAPKEY);
    snap = new Map(); member = null;
    Store.reset();
    setStatus('signedout'); App.chrome(); App.render();
  }
  async function createUnit(name, keepData) {
    const { data, error } = await sb.rpc('create_unit', { unit_name: name });
    if (error) throw error;
    member = { unit_id: data, role: 'PL', squad: null };
    unitName = name;
    if (!keepData) ACTS.startFresh(true);
    Store.get().meta.role = 'PL'; Store.get().meta.unit = name;
    snap = new Map();
    await push();
    subscribe();
    App.chrome(); App.render();
    loadMembers();
  }
  async function loadMembers() {
    if (!ready()) return;
    const [m, i] = await Promise.all([sb.from('members').select('user_id,email,role,squad').eq('unit_id', member.unit_id), sb.from('invites').select('email,role,squad,created_at').eq('unit_id', member.unit_id)]);
    members = m.data || []; invites = i.data || [];
    if (location.hash.startsWith('#/account')) App.render();
  }
  async function invite(email, role, squad) {
    const { error } = await sb.from('invites').upsert({ unit_id: member.unit_id, email: email.toLowerCase().trim(), role, squad: role === 'SL' ? squad : null });
    if (error) throw error;
    await loadMembers();
  }
  async function removeInvite(email) { await sb.from('invites').delete().eq('unit_id', member.unit_id).eq('email', email); await loadMembers(); }
  async function removeMember(uid) { const { error } = await sb.from('members').delete().eq('unit_id', member.unit_id).eq('user_id', uid); if (error) throw error; await loadMembers(); }
  async function setMember(uid, role, squad) { const { error } = await sb.from('members').update({ role, squad: role === 'SL' ? squad : null }).eq('unit_id', member.unit_id).eq('user_id', uid); if (error) throw error; await loadMembers(); }

  return {
    get enabled() { return enabled; }, get status() { return status; }, get statusMsg() { return statusMsg; }, get member() { return member; },
    get session() { return session; }, get client() { return sb; }, get unitName() { return unitName; }, get members() { return members; }, get invites() { return invites; },
    _t: { flatten, applyRow, skeleton, sig }, LABEL, init, changed: () => { if (ready()) pushSoon(); }, push, sendCode, verify, signOut, createUnit, invite, removeInvite, removeMember, setMember, loadMembers, setStatus,
  };
})();
