'use strict';
/* Router, navigation and the one event handler for the whole app. Views register in V, actions in ACTS. */
const V = {};
const ACTS = {};
const ICON = {
  Home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  People: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17.5" cy="9" r="2.6"/><path d="M16.5 14.6c2.7.1 4.6 1.8 5 4.9"/>',
  Schedule: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  Equipment: '<path d="M2 15V8h11v7M13 10h4l3 3v2h-7"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  Plan: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v3h6V3M9 11h6M9 15h4"/>',
  Settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
};
const NAV = [
  ['Home', [['dash', 'Dashboard'], ['agenda', 'Calendar'], ['alert', 'Alert roster']]],
  ['People', [['roster', 'Roster'], ['addsoldier', 'Add Soldier'], ['readiness', 'Readiness'], ['counseling', 'Counseling'], ['evals', 'NCOER / OER'], ['awards', 'Awards'], ['promotions', 'Promotions & schools'], ['out', "Who's out"], ['profiles', 'Profiles']]],
  ['Schedule', [['attendance', 'Drill attendance & RST'], ['t2t', 'Troop to task'], ['duty', 'Duty roster'], ['taskings', 'Taskings'], ['drills', 'Drill schedule']]],
  ['Equipment', [['maint', 'Maintenance meeting'], ['fleet', 'Fleet'], ['faults', 'Faults (5988-E)'], ['services', 'Services'], ['hr', 'Hand receipt & CDO gear']]],
  ['Plan', [['plan90', 'First 90 days'], ['nco', 'NCO 1-on-1s'], ['quickwins', 'Quick wins'], ['at', 'Annual training'], ['conop', 'CONOP builder'], ['taskord', 'TASKORD builder'], ['trainplan', 'Training plan'], ['forms', 'DA forms']]],
  ['Settings', [['settings', 'Settings & data'], ['account', 'Account & members']]],
];
const GROUP_OF = Object.fromEntries(NAV.flatMap(([g, items]) => items.map(([k]) => [k, g])));
const svg = g => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[g]}</svg>`;

const App = (() => {
  let main;
  const parse = () => { const h = location.hash.replace(/^#\/?/, '').split('/'); if (h[0].includes('=')) return ['account', '']; return [h[0] || 'dash', decodeURIComponent(h[1] || '')]; };

  function roleOptions() {
    const S = Store.get(), cur = S.meta.role;
    const opts = [['PL', 'Platoon leader'], ['PSG', 'Platoon sergeant'], ...S.meta.squads.filter(q => q !== 'PLT HQ').map(q => [`SL:${q}`, `${q} leader`])];
    return opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${U.esc(l)}</option>`).join('');
  }
  function chrome() {
    const S = Store.get();
    document.getElementById('unitname').textContent = S.meta.unit;
    const roleSel = document.getElementById('role');
    roleSel.innerHTML = roleOptions();
    const locked = Sync.member && Sync.member.role !== 'PL';   // only the PL can preview other roles
    roleSel.disabled = !!locked;
    roleSel.closest('label').title = locked ? 'Your role comes from your account.' : 'Preview what each leader can see. Your real role comes from your account.';
    Sync.setStatus(Sync.status, Sync.statusMsg);
    document.getElementById('side').innerHTML = NAV.map(([g, items]) => `<div class="ngroup"><div class="nlabel">${svg(g)}${g}</div>${items.map(([k, l]) => `<a href="#/${k}" data-r="${k}">${l}</a>`).join('')}</div>`).join('');
    document.getElementById('tabbar').innerHTML = NAV.filter(([g]) => g !== 'Settings').map(([g, items]) => `<a href="#/${items[0][0]}" data-g="${g}">${svg(g)}<span>${g}</span></a>`).join('');
    document.body.classList.toggle('sl-view', !Store.isLeader());
  }
  function subnav(g, route) {
    const items = (NAV.find(x => x[0] === g) || [, []])[1];
    if (items.length < 2) return '';
    return `<nav class="subnav">${items.map(([k, l]) => `<a href="#/${k}" class="${k === route ? 'on' : ''}">${l}</a>`).join('')}</nav>`;
  }
  function render() {
    const [route, param] = parse();
    const v = V[route] || V.dash;
    const g = GROUP_OF[route] || v.g || 'Home';
    const a = document.activeElement, fid = a && a.id, pos = a && typeof a.selectionStart === 'number' ? a.selectionStart : null;
    let html;
    try { html = v.r(param); } catch (e) { console.error(e); html = `<div class="card"><h3>Something broke on this page</h3><pre>${U.esc(e.stack || e)}</pre></div>`; }
    main.innerHTML = `${subnav(g, route)}<div class="view">${html}</div>`;
    document.title = `${v.t || 'PL Book'} · PL Book`;
    document.body.dataset.route = route;
    document.querySelectorAll('#side a').forEach(x => x.classList.toggle('on', x.dataset.r === route));
    document.querySelectorAll('#tabbar a').forEach(x => x.classList.toggle('on', x.dataset.g === g));
    if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); if (pos != null) try { el.setSelectionRange(pos, pos); } catch (e) {} } }
    if (v.after) v.after(param);
  }

  function on(type, fn) { document.addEventListener(type, fn); }
  function init() {
    Store.load();
    main = document.getElementById('main');
    chrome();
    addEventListener('hashchange', () => { if (typeof Refs !== 'undefined') Refs.close(); render(); main.scrollTop = 0; window.scrollTo(0, 0); });
    on('keydown', e => {   // "/" opens the assistant from anywhere (not while typing)
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && typeof Ask !== 'undefined') { e.preventDefault(); Ask.open(); }
    });
    on('click', e => {
      const link = e.target.closest('a[href]');
      if (link && !link.dataset.act) return;                 // plain links (even inside clickable rows) just navigate
      const a = e.target.closest('[data-act]');
      if (!a) { if (e.target.id === 'modal') UI.close(); return; }
      if (a.tagName === 'SELECT' || (a.tagName === 'INPUT' && a.type !== 'button')) return;  // handled on change/input
      const h = ACTS[a.dataset.act];
      if (h) { e.preventDefault(); h(a, e); }
    });
    on('change', e => { const a = e.target; if (a.dataset && a.dataset.act && a.dataset.act !== 'search') { const h = ACTS[a.dataset.act]; if (h) h(a, e); } });
    const searchRender = U.debounce(render, 140);
    on('input', e => {
      const a = e.target;
      if (a.dataset.act === 'search') { UI.vs(a.dataset.key).q = a.value; searchRender(); }
      else if (a.dataset.doc) ACTS.docInput(a);
      else if (a.dataset.act && ACTS[a.dataset.act] && a.dataset.live) ACTS[a.dataset.act](a, e);
      if (typeof Refs !== 'undefined' && (a.name || a.dataset.doc)) Refs.onInput(a);
    });
    on('submit', e => { const f = e.target; e.preventDefault(); if (f.classList.contains('form')) UI.saveForm(f); else if (f.dataset.submit && ACTS[f.dataset.submit]) ACTS[f.dataset.submit](f, e); });
    on('keydown', e => { if (e.key === 'Escape' && !document.getElementById('modal').hidden) UI.close(); });
    document.getElementById('role').addEventListener('change', e => { Store.get().meta.role = e.target.value; Store.save(); chrome(); render(); UI.toast(`Viewing as ${e.target.selectedOptions[0].text}`); });
    render();
    Sync.init();
    if (typeof Files !== 'undefined') Files.init();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  return { init, render, chrome };
})();

/* ---------- shared actions ---------- */
Object.assign(ACTS, {
  edit: el => UI.openForm(el.dataset.sc, el.dataset.id),
  new: el => UI.openForm(el.dataset.sc, null, el.dataset.def ? JSON.parse(el.dataset.def) : {}),
  close: () => UI.close(),
  del: el => UI.deleteFromForm(el.closest('form')),
  go: el => { location.hash = el.dataset.href; },
  sort: el => { const st = UI.vs(el.dataset.key), i = +el.dataset.i; st.dir = st.sort === i ? -(st.dir || 1) : 1; st.sort = i; App.render(); },
  squadf: el => { UI.vs(el.dataset.key).squad = el.value; App.render(); },
  tab: el => { UI.vs(el.dataset.key).tab = el.dataset.v; App.render(); },
  print: () => window.print(),
  /* the + button: the things you do most, one tap each */
  quick: () => {
    const can = k => UI.canAdd(SC[k]);
    const Q = [
      ['addSoldier', '', 'Add a Soldier', 'A few plain questions', can('soldiers')],
      ['new', 'counselings', 'Log a counseling', 'Who, when, key points', can('counselings')],
      ['new', 'absences', 'Mark someone out', 'Leave, school, conflict', can('absences')],
      ['go', '#/attendance', 'Take drill attendance', 'Present / excused / unexcused', true],
      ['new', 'faults', 'Log a fault', '5988-E deficiency', can('faults')],
      ['new', 'tasks', 'Task owed to me', 'Suspense and owner', can('tasks')],
      ['go', '#/forms', 'Fill a DA form', '4856, 31, 2062, 2977, 638', true],
      ['askOpen', '', 'Ask the assistant', 'Regs, tactics, your platoon', true],
    ].filter(x => x[4]);
    UI.modal(`<h2>Quick add</h2><div class="quick">${Q.map(([a, v, l, s]) => `<button class="qa" data-act="${a}"${a === 'new' ? ` data-sc="${v}"` : a === 'go' ? ` data-href="${v}"` : ''} data-quick="1"><b>${l}</b><span>${s}</span></button>`).join('')}</div>
      <div class="factions"><button class="btn" data-act="close">Close</button></div>`);
  },
});
// buttons inside the quick-add sheet close it before they do their thing
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-quick]'); if (b && b.dataset.act !== 'new') UI.close(); }, true);

document.addEventListener('DOMContentLoaded', () => App.init());
