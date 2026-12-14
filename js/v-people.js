'use strict';
/* Roster, Soldier page, readiness grid, counseling, evals, awards, promotions, who's out, profiles */

V.roster = { t: 'Roster', r() {
  const S = Store.get(), T = U.today();
  let rows = Store.soldiers();
  const cols = [
    { l: 'Soldier', v: r => `${r.last}, ${r.first}`, h: r => `<a href="#/soldier/${r.id}"><b>${U.esc(r.rank)} ${U.esc(r.last)}</b>, ${U.esc(r.first)}</a>` },
    { l: 'Squad', v: r => S.meta.squads.indexOf(r.squad) * 10 + S.meta.teams.indexOf(r.team), h: r => `${U.esc(r.squad)} <span class="muted">${U.esc(r.team)}</span>` },
    { l: 'Position', v: r => r.position },
    { l: 'Phone', v: r => r.phone, h: r => r.phone ? `<a href="tel:${U.esc(r.phone)}">${U.esc(r.phone)}</a>` : '' },
    { l: 'Status', v: r => (Store.deployable(r.id).ok ? 1 : 0) + (Store.awayOn(r.id, T) ? 0 : 2), h: r => { const d = Store.deployable(r.id), a = Store.awayOn(r.id, T);
      return `${d.ok ? U.pill('DEP', 'green') : U.pill('ND', 'red')}${a ? ' ' + U.pill(a.code, 'gray') : ''}`; } },
    { l: 'Overdue', v: r => Store.allItems().filter(it => Store.itemStatus(r.id, it).c === 'red').length, h: r => { const n = Store.allItems().filter(it => Store.itemStatus(r.id, it).c === 'red').length; return n ? U.pill(n, 'red') : ''; } },
    { l: 'Civilian job', v: r => r.employer || '' },
    { l: 'ETS', v: r => r.ets, h: r => { const l = U.daysLeft(r.ets); return r.ets ? `${U.fmt(r.ets)}${l != null && l < 180 ? ' ' + U.pill(`${l}d`, 'amber') : ''}` : ''; } },
  ];
  rows = UI.filterRows('roster', rows, cols, SC.soldiers);
  return `${UI.head('Roster', 'One entry per Soldier. Every other page pulls names from here.',
      UI.canAdd(SC.soldiers) ? '<button class="btn primary" data-act="addSoldier">+ Add Soldier</button>' : '')}
    ${UI.toolbar('roster', { squads: Store.isLeader(), count: `${rows.length} Soldiers` })}
    ${UI.table('roster', rows, cols, { rowAttr: r => `data-act="go" data-href="#/soldier/${r.id}"` })}`;
} };

V.soldier = { t: 'Soldier', r(id) {
  const S = Store.get(), s = Store.soldier(id);
  if (!s || !Store.seesSquad(s.squad)) return `<div class="card"><p>Soldier not found or not in your squad.</p><a href="#/roster">Back to roster</a></div>`;
  const T = U.today(), d = Store.deployable(id), a = Store.awayOn(id, T);
  const groups = [...new Set(Store.allItems().map(i => i.g))];
  const rd = groups.map(g => `<div class="rdg"><h4>${g}</h4>${Store.allItems().filter(i => i.g === g).map(it => {
    const st = Store.itemStatus(id, it);
    const tag = it.k === 'counsel' ? 'a href="#/counseling"' : `button data-act="rd" data-s="${id}" data-k="${it.k}"`;
    return `<${tag} class="rdi ${st.c}"><span>${it.l}</span><b>${st.t === 'OK' ? U.leftText(st.left) : st.t}</b><small>${st.last && st.last !== 'NA' ? 'last ' + U.fmt(st.last) : ''}</small></${tag.split(' ')[0]}>`;
  }).join('')}</div>`).join('');
  const mini = (title, coll, scKey, cols, def) => {
    const rows = S[coll].filter(r => r.soldierId === id);
    const add = Store.canEdit({ soldierId: id }, SC[scKey]) ? `<button class="btn small" data-act="new" data-sc="${scKey}" data-def='${JSON.stringify({ soldierId: id, ...(def || {}) })}'>+ Add</button>` : '';
    return UI.card(`${title} <span class="muted">(${rows.length})</span>`, UI.table(`s-${scKey}`, rows, cols.map(c => typeof c === 'string' ? UI.colFromField(SC[scKey], c) : c), { sc: scKey, empty: 'None on file.' }), add);
  };
  const unex = Store.unexPeriods(id);
  const duty = S.dutyLog.filter(x => x.soldierId === id).sort((a, b) => b.date.localeCompare(a.date));
  const canEdit = Store.canEdit(s, SC.soldiers);
  return `${UI.head(`${U.esc(s.rank)} ${U.esc(s.last)}, ${U.esc(s.first)}`, `${U.esc(s.position)} · ${U.esc(s.squad)} ${U.esc(s.team)} · MOS ${U.esc(s.mos || '-')}`,
      `${canEdit ? `<button class="btn" data-act="edit" data-sc="soldiers" data-id="${id}">Edit</button>` : ''}<a class="btn" href="#/roster">Roster</a>`)}
    <div class="kpis">
      ${UI.kpi(d.ok ? 'Deployable' : 'Non-deployable', d.ok ? 'DEP' : 'ND', d.ok ? 'green' : 'red', '', d.reasons.join(', '))}
      ${UI.kpi('Today', a ? a.code : 'Present', a ? 'amber' : 'green', '', a ? `until ${U.fmt(a.end)}` : '')}
      ${UI.kpi('Unexcused periods (12 mo)', unex, unex >= S.meta.unexMax ? 'red' : unex >= S.meta.unexWarn ? 'amber' : 'green', '#/attendance')}
      ${UI.kpi('ETS', U.fmt(s.ets) || '-', U.daysLeft(s.ets) < 180 ? 'amber' : '', '', s.ets ? `${U.daysLeft(s.ets)} days` : '')}
    </div>
    <div class="cols2">
      ${UI.card('Contact (alert roster)', `<p><a class="btn call" href="tel:${U.esc(s.phone)}">${U.esc(s.phone || 'no phone')}</a></p>
        <dl class="dl"><dt>Civilian job</dt><dd>${U.esc(s.employer || '-')}</dd><dt>Hometown</dt><dd>${U.esc(s.hometown || '-')}</dd><dt>Drive to armory</dt><dd>${s.driveMin ? s.driveMin + ' min' : '-'}</dd>
        <dt>Date of rank</dt><dd>${U.fmt(s.dor) || '-'}</dd><dt>Arrived</dt><dd>${U.fmt(s.arrived) || '-'}</dd><dt>Notes</dt><dd>${U.esc(s.notes || '-')}</dd></dl>`)}
      ${UI.card('Readiness <span class="muted">(tap an item to update)</span>', `<div class="rdgrid">${rd}</div>`)}
    </div>
    ${mini('Counseling', 'counselings', 'counselings', ['date', 'type', 'by', 'followUp'])}
    <div class="cols2">
      ${mini('Evaluations', 'evals', 'evals', [SC.evals.cols[0], 'type', 'status'])}
      ${mini('Absences', 'absences', 'absences', ['code', 'start', 'end', 'notes'])}
      ${mini('Awards', 'awards', 'awards', ['award', 'status', 'due'])}
      ${mini('Profiles', 'profiles', 'profiles', ['kind', 'end', 'aft'])}
      ${mini('Hand receipt', 'items', 'items', ['cat', 'nomen', 'serial', 'signed'])}
      ${mini('RST owed', 'rst', 'rst', [SC.rst.cols[1], 'periods', 'makeup', SC.rst.cols[4]])}
    </div>
    ${UI.card(`Duty history <span class="muted">(${duty.length})</span>`, duty.length ? `<p>${duty.map(x => `${U.fmt(x.date)}: ${U.esc(x.detail)}`).join(' · ')}</p>` : '<p class="muted">No duty pulled yet.</p>')}`;
} };

/* ---------- readiness grid ---------- */
V.readiness = { t: 'Readiness', r() {
  const S = Store.get(), st = UI.vs('readiness'), g = st.tab || 'Medical';
  const items = Store.allItems().filter(i => g === 'All' || i.g === g);
  let sold = Store.soldiers();
  if (st.squad) sold = sold.filter(s => s.squad === st.squad);
  const view = st.view || 'grid';
  const groups = ['Medical', 'Training', 'MP quals', 'Admin', 'All'];
  const bar = `${UI.tabs('readiness', groups.map(x => [x, x]), g)}<div class="bar">${Store.isLeader() ? UI.squadSelect('readiness') : ''}
    <div class="seg small"><button data-act="rview" data-v="grid" class="${view === 'grid' ? 'on' : ''}">Grid</button><button data-act="rview" data-v="due" class="${view === 'due' ? 'on' : ''}">Due list</button></div>
    <span class="muted">Red = overdue · Amber = due soon · Gray = no date · Tap a cell to type a date</span></div>`;
  if (view === 'due') {
    const rows = [];
    for (const s of sold) for (const it of items) { const x = Store.itemStatus(s.id, it); if (x.c === 'red' || x.c === 'amber' || x.t === 'MISSING') rows.push({ id: s.id + it.k, s, it, x }); }
    const cols = [{ l: 'Status', v: r => r.x.left ?? -9999, h: r => U.pill(r.x.t === 'OK' ? 'DUE SOON' : r.x.t, r.x.c) }, { l: 'Soldier', v: r => Store.label(r.s.id), h: r => UI.soldierLink(r.s.id) },
      { l: 'Squad', v: r => r.s.squad }, { l: 'Item', v: r => r.it.l }, { l: 'Due', v: r => r.x.due || '', h: r => U.fmt(r.x.due) }, { l: 'Days left', v: r => r.x.left ?? -9999, h: r => U.leftText(r.x.left) }];
    return `${UI.head('Readiness', 'Everything overdue, due soon or missing, soonest first.')}${bar}${UI.table('rdue', rows, cols, { sortCol: 0, rowAttr: r => r.it.k === 'counsel' ? '' : `data-act="rd" data-s="${r.s.id}" data-k="${r.it.k}"` })}`;
  }
  const counts = items.map(it => { let r = 0, a = 0; for (const s of sold) { const c = Store.itemStatus(s.id, it).c; if (c === 'red') r++; else if (c === 'amber') a++; } return { r, a }; });
  const head = `<tr><th class="sticky">Soldier</th>${items.map((it, i) => `<th title="${U.esc(it.l)}: every ${it.days} days"><div>${U.esc(it.l)}</div><small>${counts[i].r ? U.pill(counts[i].r, 'red') : ''}${counts[i].a ? U.pill(counts[i].a, 'amber') : ''}</small></th>`).join('')}</tr>`;
  const body = sold.map(s => `<tr><td class="sticky"><a href="#/soldier/${s.id}">${U.esc(Store.short(s.id))}</a> <small class="muted">${U.esc(s.squad.replace(' SQD', ''))}</small></td>${items.map(it => {
    const x = Store.itemStatus(s.id, it);
    const txt = x.t === 'N/A' ? 'N/A' : x.t === 'MISSING' || x.t === 'NONE' ? '—' : x.left < 0 ? `${-x.left}d late` : `${x.left}d`;
    return it.k === 'counsel' ? `<td class="rc ${x.c}"><a href="#/counseling">${txt}</a></td>` : `<td class="rc ${x.c}" data-act="rd" data-s="${s.id}" data-k="${it.k}">${txt}</td>`;
  }).join('')}</tr>`).join('');
  return `${UI.head('Readiness', 'Days left until each item is due. Intervals are set on the Settings page.')}${bar}
    <div class="tbl-wrap grid"><table class="tbl rgrid"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
} };
Object.assign(ACTS, {
  rview: el => { UI.vs('readiness').view = el.dataset.v; App.render(); },
  rd: el => {
    const S = Store.get(), sid = el.dataset.s, k = el.dataset.k, it = S.readinessItems.find(i => i.k === k), s = Store.soldier(sid);
    const can = Store.canEdit(s, SC.soldiers), cur = (S.readiness[sid] || {})[k] || '';
    UI.modal(`<form data-submit="rdSave" data-s="${sid}" data-k="${k}"><h2>${U.esc(it.l)}: ${U.esc(Store.label(sid))}</h2>
      <p class="muted">Type the date it was LAST done. Good for ${it.days} days; turns amber ${it.warn} days before due.</p>
      <label><span>Date last done</span><input type="date" name="d" value="${cur === 'NA' ? '' : U.esc(cur)}"${can ? '' : ' disabled'}></label>
      <div class="factions">${can ? `<button class="btn primary" type="submit">Save</button><button class="btn" type="button" data-act="rdQuick" data-v="today">Done today</button>
      <button class="btn" type="button" data-act="rdQuick" data-v="NA">N/A</button><button class="btn" type="button" data-act="rdQuick" data-v="">Clear</button>` : '<span class="muted">View only.</span>'}
      <button class="btn" type="button" data-act="close">Close</button></div></form>`);
  },
  rdSave: f => setRd(f.dataset.s, f.dataset.k, f.elements.d.value),
  rdQuick: el => { const f = el.closest('form'); setRd(f.dataset.s, f.dataset.k, el.dataset.v === 'today' ? U.today() : el.dataset.v); },
});
function setRd(sid, k, v) {
  const S = Store.get();
  S.readiness[sid] = S.readiness[sid] || {};
  if (v) S.readiness[sid][k] = v; else delete S.readiness[sid][k];
  Store.save(); UI.close(); App.render(); UI.toast('Updated');
}

V.counseling = { t: 'Counseling', r() {
  const S = Store.get(), sold = Store.soldiers(), it = Store.allItems().find(i => i.k === 'counsel');
  const late = sold.map(s => [s, Store.itemStatus(s.id, it)]).filter(([, x]) => x.c !== 'green');
  return `${UI.head('Counseling', `Every Soldier counseled at least every ${S.meta.counselDays} days (change on Settings). The newest date feeds Readiness.`)}
    ${late.length ? UI.card(`Due or late <span class="muted">(${late.length})</span>`, `<div class="chips">${late.sort((a, b) => (a[1].left ?? -999) - (b[1].left ?? -999)).map(([s, x]) =>
      `<button class="chip ${x.c}" data-act="new" data-sc="counselings" data-def='${JSON.stringify({ soldierId: s.id })}'>${U.esc(Store.short(s.id))} · ${x.t === 'NONE' ? 'never' : U.leftText(x.left)}</button>`).join('')}</div><p class="muted small">Tap a name to log a counseling.</p>`) : ''}
    ${UI.list('counselings')}`;
} };

V.evals = { t: 'NCOER / OER', r() {
  const S = Store.get(), ev = S.evals.filter(e => Store.canSee(e, SC.evals)).map(Store.evalCalc);
  const n = f => ev.filter(c => c.flag === f).length;
  return `${UI.head('NCOER / OER tracker', `Due = THRU date + ${S.meta.evalSuspense} days (unit suspense, Settings). HQDA due is THRU + 90 days (AR 623-3).`)}
    <div class="kpis">${UI.kpi('Overdue', n('OVERDUE'), n('OVERDUE') ? 'red' : 'green')}${UI.kpi('Due ≤ 14 days', n('RED'), n('RED') ? 'red' : '')}${UI.kpi('Due 15-60 days', n('YELLOW'), n('YELLOW') ? 'amber' : '')}
    ${UI.kpi('Submitted', n('SENT'), 'blue')}${UI.kpi('Need a date', n('NEED DATE'), n('NEED DATE') ? 'amber' : '')}</div>
    ${UI.list('evals')}`;
} };
V.awards = { t: 'Awards', r: () => `${UI.head('Awards', 'Submit PCS and ETS awards early. They take longer than you think.')}${UI.list('awards')}` };
V.promotions = { t: 'Promotions & schools', r: () => `${UI.head('Promotions & schools', 'Who is eligible, when the board is, and what school is next.')}${UI.list('promotions')}` };
V.profiles = { t: 'Profiles', r: () => `${UI.head('Profiles')}${UI.list('profiles')}` };
V.out = { t: "Who's out", r() {
  const S = Store.get(), st = UI.vs('absences'), T = U.today(), all = st.tab === 'all';
  const rows = S.absences.filter(a => all || (a.end || a.start) >= T);
  return `${UI.head("Who's out", 'Leave, school, other orders, excused absences and appointments. Absences gray out the Soldier on Troop to task.',
    UI.tabs('absences', [['now', 'Current + upcoming'], ['all', 'All']], all ? 'all' : 'now'))}${UI.list('absences', { rows })}
    <p class="note">Codes: ${S.awayCodes.map(c => `<b>${U.esc(c.c)}</b> ${U.esc(c.l)}`).join(' · ')}</p>`;
} };
