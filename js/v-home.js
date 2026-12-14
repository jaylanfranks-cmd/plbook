'use strict';
/* Dashboard, calendar, alert roster */

/* Everything that needs a leader's attention, from every module, in one sorted list */
function actionItems() {
  const S = Store.get(), out = [], T = U.today();
  const sold = Store.soldiers(), ids = new Set(sold.map(s => s.id));
  for (const it of Store.allItems()) {
    let red = 0, amber = 0;
    for (const s of sold) { const st = Store.itemStatus(s.id, it); if (st.c === 'red') red++; else if (st.c === 'amber') amber++; }
    if (red) out.push({ left: -1, c: 'red', text: `${it.l}: ${red} overdue${amber ? `, ${amber} due soon` : ''}`, href: '#/readiness' });
    else if (amber) out.push({ left: 10, c: 'amber', text: `${it.l}: ${amber} due soon`, href: '#/readiness' });
  }
  for (const t of S.tasks) if (Store.canSee(t, SC.tasks)) {
    const f = Store.taskFlag(t); if (f.c !== 'red' && f.c !== 'amber') continue;
    const tk = S.taskings.find(x => x.id === t.taskingId) || {};
    out.push({ left: f.left, c: f.c, text: `${t.squad}: ${t.what} for ${tk.title || 'tasking'}`, href: '#/taskings' });
  }
  for (const e of S.evals) if (ids.has(e.soldierId)) {
    const c = Store.evalCalc(e); if (!['OVERDUE', 'RED'].includes(c.flag)) continue;
    out.push({ left: c.left, c: 'red', text: `${e.report} ${Store.short(e.soldierId)}: ${e.status}`, href: '#/evals' });
  }
  for (const r of S.rst) if (ids.has(r.soldierId) && r.status === 'Not scheduled') out.push({ left: 0, c: 'red', text: `RST not scheduled: ${Store.short(r.soldierId)}`, href: '#/attendance' });
  for (const s of sold) { const n = Store.unexPeriods(s.id); if (n >= S.meta.unexWarn) out.push({ left: n >= S.meta.unexMax ? -5 : 3, c: n >= S.meta.unexMax ? 'red' : 'amber', text: `${Store.short(s.id)}: ${n} unexcused periods (12 mo)`, href: '#/attendance' }); }
  for (const f of S.faults) if (!f.fixed && f.partStatus === 'Not ordered yet' && Store.canSee(f, SC.faults)) out.push({ left: -2, c: 'red', text: `${f.bumper}: part not ordered (${f.fault})`, href: '#/maint' });
  for (const sv of S.services) if (Store.canSee(sv, SC.services)) { const x = Store.serviceStatus(sv); if (x.c === 'red') out.push({ left: x.left, c: 'red', text: `${sv.bumper}: ${sv.service} service past variance`, href: '#/services' }); }
  for (const a of S.awards) if (ids.has(a.soldierId) && !['Approved', 'Presented'].includes(a.status) && a.due && U.daysLeft(a.due) <= 30) out.push({ left: U.daysLeft(a.due), c: U.daysLeft(a.due) <= 14 ? 'red' : 'amber', text: `${a.award} for ${Store.short(a.soldierId)} is ${a.status.toLowerCase()}`, href: '#/awards' });
  for (const p of S.profiles) if (ids.has(p.soldierId) && p.kind === 'Temporary' && p.end && p.end < T) out.push({ left: 1, c: 'amber', text: `Expired profile still open: ${Store.short(p.soldierId)}`, href: '#/profiles' });
  if (Store.isLeader()) for (const p of S.plan90) if (!['Done', 'Dropped'].includes(p.status)) {
    const due = U.addDays(S.meta.planStart, p.dueDay - 1), left = U.daysLeft(due);
    if (left <= 3) out.push({ left, c: left < 0 ? 'red' : 'amber', text: `90-day: ${p.task}`, href: '#/plan90' });
  }
  return out.sort((a, b) => (a.left ?? 0) - (b.left ?? 0));
}

V.dash = { t: 'Dashboard', r() {
  const S = Store.get(), sold = Store.soldiers(), T = U.today();
  const nd = sold.map(s => [s, Store.deployable(s.id)]).filter(x => !x[1].ok);
  const out = sold.filter(s => Store.awayOn(s.id, T));
  const drill = Store.nextDrill(), at = S.drills.find(d => d.kind === 'AT' && d.end >= T);
  const veh = S.vehicles.filter(v => Store.canSee(v, SC.vehicles)), nmc = veh.filter(v => Store.vehicleStatus(v).nmc).length;
  const evals = S.evals.filter(e => Store.canSee(e, SC.evals)).map(Store.evalCalc);
  const tasksRed = S.tasks.filter(t => Store.canSee(t, SC.tasks) && Store.taskFlag(t).c === 'red').length;
  const counselLate = sold.filter(s => Store.itemStatus(s.id, { k: 'counsel' }).c === 'red').length;
  const unex = sold.filter(s => Store.unexPeriods(s.id) >= S.meta.unexWarn).length;
  const items = actionItems();
  const drillTxt = !drill ? 'None scheduled' : drill.start <= T ? `NOW: ${U.fmt(drill.start)} to ${U.fmt(drill.end)}` : `${U.fmt(drill.start)} (${U.daysLeft(drill.start)}d)`;
  return `${UI.head(Store.isLeader() ? S.meta.unit : `${Store.mySquad()} · ${S.meta.unit}`, `As of ${U.fmtLong(T)} · Next drill: ${drillTxt}${at ? ` · AT in ${U.daysLeft(at.start)}d` : ''}`)}
  <div class="kpis">
    ${UI.kpi('Assigned', sold.length, '', '#/roster')}
    ${UI.kpi('Non-deployable', nd.length, nd.length ? 'red' : 'green', '#/readiness')}
    ${UI.kpi('Out today', out.length, out.length ? 'amber' : '', '#/out')}
    ${UI.kpi('Combat power', veh.length ? `${veh.length - nmc}/${veh.length}` : '-', nmc ? 'amber' : 'green', '#/maint', veh.length ? `${Math.round((veh.length - nmc) / veh.length * 100)}% FMC` : '')}
    ${UI.kpi('Evals red / late', evals.filter(c => ['RED', 'OVERDUE'].includes(c.flag)).length, evals.some(c => c.flag === 'OVERDUE') ? 'red' : '', '#/evals')}
    ${UI.kpi('Counseling late', counselLate, counselLate ? 'red' : 'green', '#/counseling')}
    ${UI.kpi('Attendance watch', unex, unex ? 'amber' : 'green', '#/attendance', 'unexcused periods')}
    ${UI.kpi('Tasks red', tasksRed, tasksRed ? 'red' : 'green', '#/taskings')}
  </div>
  <div class="cols2">
    ${UI.card(`What needs you <span class="muted">(${items.length})</span>`, items.length ? `<ul class="todo">${items.slice(0, 14).map(i => `<li><a href="${i.href}">${U.pill(i.left == null ? '!' : i.left < 0 ? 'LATE' : i.left === 0 ? 'TODAY' : `${i.left}d`, i.c)} ${U.esc(i.text)}</a></li>`).join('')}</ul>${items.length > 14 ? `<p class="muted">+${items.length - 14} more on each module's page.</p>` : ''}` : '<p class="muted">Nothing late. Go walk the motor pool.</p>')}
    ${UI.card('The 10-second test: who is non-deployable and why', nd.length ? `<ul class="todo">${nd.map(([s, d]) => `<li><a href="#/soldier/${s.id}">${U.pill('ND', 'red')} <b>${U.esc(Store.label(s.id))}</b> <span class="muted">${U.esc(s.squad)}</span> · ${U.esc(d.reasons.join(', '))}</a></li>`).join('')}</ul>` : '<p>Everyone is deployable.</p>')}
  </div>
  <div class="cols2">
    ${UI.card('Out today', out.length ? `<ul class="todo">${out.map(s => { const a = Store.awayOn(s.id, T); return `<li><a href="#/soldier/${s.id}">${U.pill(a.code, 'gray')} ${U.esc(Store.label(s.id))} <span class="muted">back ${U.fmt(U.addDays(a.end, 1))}</span></a></li>`; }).join('')}</ul>` : '<p class="muted">Everyone is present.</p>')}
    ${UI.card('Next drill', drill ? `<p><b>${U.fmtLong(drill.start)}</b> to ${U.fmtLong(drill.end)} · ${U.esc(drill.location)}</p><p>${U.esc(drill.focus)}</p>
      <p class="muted">${sold.filter(s => Store.awayOn(s.id, drill.start) || Store.awayOn(s.id, drill.end)).length} Soldiers have an absence on file for this drill.</p>
      <p><a class="btn" href="#/t2t">Troop to task</a> <a class="btn" href="#/attendance">Attendance</a></p>` : '<p class="muted">Add drills on the Drill schedule page.</p>')}
  </div>`;
} };

V.agenda = { t: 'Calendar', r() {
  const S = Store.get(), T = U.today(), st = UI.vs('agenda'), span = +(st.tab || 60), end = U.addDays(T, span), ev = [];
  const add = (date, kind, text, href, c = '') => { if (date && date >= T && date <= end) ev.push({ date, kind, text, href, c }); };
  for (const d of S.drills) {
    if (d.end >= T && d.start <= end) add(d.start < T ? T : d.start, d.kind, `${d.kind === 'AT' ? 'ANNUAL TRAINING' : 'Drill'} ${U.fmt(d.start)} to ${U.fmt(d.end)}: ${d.focus}`, '#/drills', d.kind === 'AT' ? 'blue' : 'green');
  }
  for (const t of S.taskings) add(t.exec, 'Tasking', `${t.code}: ${t.title}`, '#/taskings', 'amber');
  for (const t of S.tasks) if (Store.canSee(t, SC.tasks) && t.status !== 'Done') add(t.suspense, 'Suspense', `${t.squad}: ${t.what}`, '#/taskings', Store.taskFlag(t).c);
  for (const e of S.evals) if (Store.canSee(e, SC.evals)) { const c = Store.evalCalc(e); if (c.flag !== 'DONE' && c.flag !== 'SENT') add(c.due, 'Eval', `${e.report} due: ${Store.short(e.soldierId)}`, '#/evals', c.c); }
  for (const sv of S.services) if (Store.canSee(sv, SC.services) && !sv.done) add(sv.due, 'Service', `${sv.bumper} ${sv.service} service`, '#/services', Store.serviceStatus(sv).c);
  for (const a of S.absences) if (Store.canSee(a, SC.absences)) add(a.start, 'Out', `${Store.short(a.soldierId)} out (${a.code}) until ${U.fmt(a.end)}`, '#/out', 'gray');
  for (const a of S.awards) if (Store.canSee(a, SC.awards) && !['Approved', 'Presented'].includes(a.status)) add(a.due, 'Award', `${a.award} needed: ${Store.short(a.soldierId)}`, '#/awards', 'amber');
  for (const p of S.promotions) if (Store.canSee(p, SC.promotions)) { add(p.board, 'Board', `Promotion board: ${Store.short(p.soldierId)}`, '#/promotions', 'blue'); add(p.schoolDate, 'School', `${p.school}: ${Store.short(p.soldierId)}`, '#/promotions', 'blue'); }
  for (const r of S.rst) if (Store.canSee(r, SC.rst) && r.status === 'Scheduled') add(r.makeup, 'RST', `RST make-up: ${Store.short(r.soldierId)}`, '#/attendance', 'amber');
  ev.sort((a, b) => a.date.localeCompare(b.date));
  let html = '', lastMon = '', lastDate = '';
  for (const e of ev) {
    const m = U.mon(e.date);
    if (m !== lastMon) { html += `<h3 class="mon">${m}</h3>`; lastMon = m; lastDate = ''; }
    html += `<a class="ag ${e.date === lastDate ? 'same' : ''}" href="${e.href}"><span class="agd">${e.date === lastDate ? '' : `<b>${U.parse(e.date).getDate()}</b>${U.dow(e.date)}`}</span>${U.pill(e.kind, e.c)}<span>${U.esc(e.text)}</span></a>`;
    lastDate = e.date;
  }
  return `${UI.head('Calendar', 'Drills, AT, taskings, suspenses, evals, services and absences in one list.', UI.tabs('agenda', [['30', '30 days'], ['60', '60 days'], ['120', '120 days'], ['365', 'Year']], String(span)))}
    <div class="card agenda">${html || '<p class="muted">Nothing in this window.</p>'}</div>`;
} };

/* ---------- alert / recall roster ---------- */
V.alert = { t: 'Alert roster', r() {
  const S = Store.get(), sold = Store.soldiers(), rc = S.recall, reached = rc.reached || {};
  const person = (s, lvl) => {
    const r = reached[s.id];
    return `<div class="ar lvl${lvl}${r ? ' ok' : ''}">
      ${rc.started ? `<label class="chk"><input type="checkbox" data-act="reach" data-id="${s.id}"${r ? ' checked' : ''}><span></span></label>` : ''}
      <div class="arn"><a href="#/soldier/${s.id}"><b>${U.esc(Store.label(s.id))}</b></a> <span class="muted">${U.esc(s.position || '')}</span>
      <div class="muted small">${U.esc(s.hometown || '')}${s.driveMin ? ` · ${s.driveMin} min to armory` : ''} · ${U.esc(s.employer || '')}</div></div>
      <a class="btn call" href="tel:${U.esc(s.phone)}">${U.esc(s.phone || 'no phone')}</a>${r ? `<span class="pill green">${U.esc(r)}</span>` : ''}</div>`;
  };
  const by = (sq, tm, pos) => sold.filter(s => s.squad === sq && (!tm || s.team === tm) && (!pos || s.position === pos));
  let tree = '';
  const hq = sold.filter(s => s.squad === 'PLT HQ');
  const pl = hq.find(s => s.position === 'Platoon leader'), psg = hq.find(s => s.position === 'Platoon sergeant');
  if (pl) tree += person(pl, 0);
  if (psg) tree += person(psg, 1);
  hq.filter(s => s !== pl && s !== psg).forEach(s => { tree += person(s, 2); });
  for (const sq of S.meta.squads.filter(q => q !== 'PLT HQ')) {
    const sl = by(sq, null, 'Squad leader')[0];
    if (!sl && !by(sq).length) continue;
    tree += `<div class="argrp">${U.esc(sq)}</div>`;
    if (sl) tree += person(sl, 2);
    for (const tm of S.meta.teams.filter(t => t !== 'HQ')) {
      const team = by(sq, tm); if (!team.length) continue;
      const tl = team.find(s => s.position === 'Team leader') || team[0];
      tree += person(tl, 3);
      team.filter(s => s !== tl).forEach(s => { tree += person(s, 4); });
    }
  }
  const n = sold.length, got = sold.filter(s => reached[s.id]).length;
  const mins = rc.started ? Math.round((Date.now() - new Date(rc.started)) / 60000) : 0;
  return `${UI.head('Alert roster', 'Call down the chain: PL → PSG → squad leaders → team leaders → Soldiers. Tap a number to call.',
    rc.started ? `<button class="btn danger" data-act="recallEnd">End recall</button>` : `<button class="btn primary" data-act="recallStart">Start a recall test</button>`)}
    ${rc.started ? `<div class="kpis">${UI.kpi('Reached', `${got}/${n}`, got === n ? 'green' : 'amber', '', `${n ? Math.round(got / n * 100) : 0}%`)}${UI.kpi('Minutes since start', mins)}${UI.kpi('Not reached', n - got, n - got ? 'red' : 'green')}</div>` : ''}
    <div class="card">${tree}</div>
    <p class="note">Phone numbers here are made up. Before real data goes in, check your unit's rules for storing personal info.</p>`;
} };
Object.assign(ACTS, {
  recallStart: () => { const S = Store.get(); S.recall = { started: new Date().toISOString(), reached: {} }; Store.save(); App.render(); },
  recallEnd: () => {
    const S = Store.get(), n = Store.soldiers().length, got = Object.keys(S.recall.reached || {}).length;
    if (!confirm(`End the recall? ${got} of ${n} reached. Results will be cleared.`)) return;
    S.recall = { started: '', reached: {} }; Store.save(); App.render();
  },
  reach: el => {
    const S = Store.get(), id = el.dataset.id;
    if (el.checked) S.recall.reached[id] = new Date().toTimeString().slice(0, 5); else delete S.recall.reached[id];
    Store.save(); App.render();
  },
});
