'use strict';
/* Add Soldier: plain questions, one at a time, that fill in the whole profile. Or type one sentence and let it sort it out. */
const Intake = (() => {
  let D = null, step = 0, done = null;

  const POSITIONS = ['Team member', 'Driver', 'Gunner', 'Team leader', 'Squad leader', 'RTO', 'Medic'];
  const MOS = ['31B', '31E', '31K', '91B', '92Y', '88M', '25U'];
  const DRIVE = [['15', '15 min'], ['30', '30 min'], ['60', '1 hr'], ['90', '1.5 hr'], ['120', '2 hr'], ['180', '3 hr+']];
  const fresh = () => {
    const my = Store.mySquad();
    return { rank: '', first: '', last: '', squad: my || '', team: '', position: '', mos: '', phone: '', employer: '', hometown: '', driveMin: '',
      arrived: U.today(), dor: '', ets: '', notes: '', ready: {} };
  };

  /* ---------- "SPC Jane Smith, 2nd squad, A team, driver, 555 201 3344" ---------- */
  function parse(text) {
    const S = Store.get(), out = {};
    let t = ` ${String(text || '').replace(/\s+/g, ' ')} `;
    const take = re => { const m = t.match(re); if (m) t = t.replace(m[0], ' '); return m; };
    let m = take(/\(?\b(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b/);
    if (m) out.phone = `(${m[1]}) ${m[2]}-${m[3]}`;
    m = take(/\b(\d{2}[A-Za-z])\b/); if (m) out.mos = m[1].toUpperCase();
    m = take(new RegExp(`\\b(${[...RANKS, 'PVT', 'SPEC'].join('|')})\\b\\.?`, 'i'));
    if (m) { const r = m[1].toUpperCase(); out.rank = r === 'PVT' ? 'PV2' : r === 'SPEC' ? 'SPC' : r; }
    m = take(/\b(1st|first|2nd|second|3rd|third|4th|fourth|hq|headquarters|plt hq)\b\s*(squad|sqd)?/i);
    if (m) {
      const w = m[1].toLowerCase(), n = { first: '1', second: '2', third: '3', fourth: '4' }[w] || w.replace(/\D/g, '');
      out.squad = /hq|head/.test(w) ? S.meta.squads.find(q => /hq/i.test(q)) : S.meta.squads.find(q => q.startsWith(n));
    }
    m = take(/\b(alpha|bravo|charlie|a|b|c|hq)\s*(team|tm)\b/i);
    if (m) { const l = m[1].toUpperCase(); out.team = S.meta.teams.find(x => x === (l === 'HQ' ? 'HQ' : l[0])); }
    for (const p of [...POSITIONS, 'PL driver'].sort((a, b) => b.length - a.length)) {
      const re = new RegExp(`\\b${p}\\b`, 'i'); if (re.test(t)) { out.position = p; t = t.replace(re, ' '); break; }
    }
    // what's left that looks like a name
    const nameBit = t.split(/[,;]/).map(x => x.trim()).filter(x => /^[A-Za-z'’-]+( [A-Za-z'’-]+){0,2}$/.test(x) && !/\b(squad|team|from|works|at|the|and)\b/i.test(x));
    const nm = (nameBit[0] || '').split(' ').filter(Boolean);
    const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
    const nm2 = (nameBit[1] || '').split(' ').filter(Boolean);
    if (nm.length === 1 && nm2.length === 1) { out.last = cap(nm[0]); out.first = cap(nm2[0]); }   // "Ortiz, Maria"
    else if (nm.length >= 2) { out.first = cap(nm[0]); out.last = cap(nm[nm.length - 1]); } else if (nm.length === 1) out.last = cap(nm[0]);
    // "works at X" / "from X"
    m = String(text).match(/\b(?:works? (?:at|for)|job(?: at)?|student at|school at)\s+([^,;]+)/i); if (m) out.employer = m[1].trim();
    m = String(text).match(/\bfrom\s+([^,;]+)/i); if (m) out.hometown = m[1].trim();
    return out;
  }

  /* ---------- the questions ---------- */
  const chip = (k, v, l, on) => `<button type="button" class="chip big${on ? ' on' : ''}" data-act="ivPick" data-k="${k}" data-v="${U.esc(v)}">${U.esc(l ?? v)}</button>`;
  const field = (k, label, type = 'text', extra = '') => `<label class="ivf"><span>${label}</span><input id="iv-${k}" type="${type}" value="${U.esc(D[k])}" data-act="iv" data-live="1" data-k="${k}"${extra}></label>`;
  const S_ = () => Store.get();
  const who = () => D.last ? `${D.rank ? D.rank + ' ' : ''}${D.last}` : 'they';

  const STEPS = [
    { id: 'quick', q: () => 'Who are we adding?', hint: 'Type it the way you would say it, or answer one question at a time.',
      body: () => `<textarea id="iv-quick" rows="3" placeholder="SPC Jane Smith, 2nd squad, A team, driver, 31B, 555 201 3344, works at Home Depot, from Dover"></textarea>
        <div class="ivrow"><button class="btn primary" data-act="ivParse">Fill it in</button><button class="btn" data-act="ivNext">One question at a time</button></div>`, skipNext: true },
    { id: 'rank', q: () => "What's their rank?", ok: () => !!D.rank,
      body: () => `<div class="chips">${['PV1', 'PV2', 'PFC', 'SPC', 'CPL', 'SGT', 'SSG', 'SFC', '2LT', '1LT'].map(r => chip('rank', r, r, D.rank === r)).join('')}</div>
        <label class="ivf"><span>Other</span><select data-act="ivSel" data-k="rank"><option value=""></option>${RANKS.map(r => `<option${r === D.rank ? ' selected' : ''}>${r}</option>`).join('')}</select></label>` },
    { id: 'name', q: () => "What's their name?", ok: () => D.first && D.last,
      body: () => `<div class="ivgrid">${field('first', 'First name', 'text', ' autocomplete="off" autocapitalize="words"')}${field('last', 'Last name', 'text', ' autocomplete="off" autocapitalize="words"')}</div>` },
    { id: 'squad', q: () => `Which squad is ${who()} joining?`, ok: () => !!D.squad, hide: () => !!Store.mySquad(),
      body: () => `<div class="chips">${S_().meta.squads.map(q => chip('squad', q, q, D.squad === q)).join('')}</div>` },
    { id: 'team', q: () => 'Which team?', ok: () => !!D.team,
      body: () => `<div class="chips">${S_().meta.teams.map(t => chip('team', t, t === 'HQ' ? 'HQ' : `${t} team`, D.team === t)).join('')}</div>` },
    { id: 'position', q: () => `What will ${who()} do in the platoon?`,
      body: () => `<div class="chips">${POSITIONS.map(p => chip('position', p, p, D.position === p)).join('')}</div>${field('position', 'Or type it')}` },
    { id: 'mos', q: () => "What's their MOS?",
      body: () => `<div class="chips">${MOS.map(p => chip('mos', p, p, D.mos === p)).join('')}</div>${field('mos', 'Or type it', 'text', ' maxlength="5" autocapitalize="characters"')}` },
    { id: 'phone', q: () => `Best number to reach ${who()} between drills?`, hint: 'This goes on the alert roster.',
      body: () => field('phone', 'Phone', 'tel', ' inputmode="tel" autocomplete="off"') },
    { id: 'civ', q: () => 'Tell me about their civilian side.', hint: 'Helps you plan around work, school and the drive in.',
      body: () => `${field('employer', 'Where do they work or go to school?')}${field('hometown', 'Hometown')}
        <p class="ivsub">How long is the drive to the armory?</p><div class="chips">${DRIVE.map(([v, l]) => chip('driveMin', v, l, String(D.driveMin) === v)).join('')}</div>` },
    { id: 'dates', q: () => 'Key dates', hint: 'Skip any you do not know yet.',
      body: () => `<div class="ivgrid">${field('arrived', 'Arrived in the platoon', 'date')}${field('dor', 'Date of rank', 'date')}${field('ets', 'ETS', 'date')}</div>` },
    { id: 'ready', q: () => 'When were these last done?', hint: 'From their records or just ask them. Skip what you do not know: it shows as MISSING until someone fills it.',
      body: () => { const items = S_().readinessItems; const groups = [...new Set(items.map(i => i.g))];
        return groups.map(g => `<p class="ivsub">${U.esc(g)}</p><div class="ivgrid three">${items.filter(i => i.g === g).map(i =>
          `<label class="ivf"><span>${U.esc(i.l)}</span><input type="date" value="${U.esc(D.ready[i.k] || '')}" data-act="ivReady" data-live="1" data-k="${i.k}"></label>`).join('')}</div>`).join(''); } },
    { id: 'notes', q: () => 'Anything else you should know?', hint: 'Goals, family, concerns, what they are good at. Keep medical details out.',
      body: () => `<textarea id="iv-notes" rows="4" data-act="iv" data-live="1" data-k="notes">${U.esc(D.notes)}</textarea>` },
    { id: 'review', q: () => 'Look it over', review: true, body: () => review() },
  ];
  const steps = () => STEPS.filter(s => !(s.hide && s.hide()));

  function review() {
    const rows = [
      ['name', 'Soldier', `${D.rank} ${D.first} ${D.last}`.trim()], ['squad', 'Squad / team', `${D.squad || '—'} · ${D.team ? (D.team === 'HQ' ? 'HQ' : D.team + ' team') : '—'}`],
      ['position', 'Position / MOS', `${D.position || '—'} · ${D.mos || '—'}`], ['phone', 'Phone', D.phone || '—'],
      ['civ', 'Civilian', [D.employer, D.hometown, D.driveMin ? `${D.driveMin} min drive` : ''].filter(Boolean).join(' · ') || '—'],
      ['dates', 'Dates', `Arrived ${U.fmt(D.arrived) || '—'} · DOR ${U.fmt(D.dor) || '—'} · ETS ${U.fmt(D.ets) || '—'}`],
      ['ready', 'Readiness dates', `${Object.values(D.ready).filter(Boolean).length} of ${S_().readinessItems.length} filled`], ['notes', 'Notes', D.notes || '—'],
    ];
    const miss = ['rank', 'first', 'last', 'squad', 'team'].filter(k => !D[k]);
    return `<dl class="ivrev">${rows.map(([id, l, v]) => `<div><dt>${l}</dt><dd>${U.esc(v)}</dd><button class="btn small" data-act="ivGo" data-id="${id}">Change</button></div>`).join('')}</dl>
      ${miss.length ? `<p class="note">Still need: ${miss.join(', ')}.</p>` : ''}
      <div class="ivrow"><button class="btn primary big" data-act="ivSave"${miss.length ? ' disabled' : ''}>Add ${U.esc(who())} to the roster</button></div>`;
  }

  function render() {
    if (!D) D = fresh();
    if (done) {
      return `<div class="iv"><div class="ivq"><p class="ivstep">Done</p><h1>${U.esc(Store.label(done))} is on the roster.</h1>
        <p class="muted">They now show up on readiness, the alert roster, troop to task, the duty roster and the Excel files.</p>
        <div class="ivrow wrap"><a class="btn primary" href="#/soldier/${done}">Open their page</a>
        <button class="btn" data-act="new" data-sc="counselings" data-def='${JSON.stringify({ soldierId: done, type: 'Initial', by: Store.label(Store.get().soldiers.find(x => x.position === 'Platoon leader')?.id || '') })}'>Log initial counseling</button>
        ${typeof Forms !== 'undefined' ? `<button class="btn" data-act="formNew" data-form="DA4856" data-sid="${done}" data-purpose="Initial counseling">Fill DA 4856 (initial)</button>` : ''}
        <button class="btn" data-act="ivAgain">Add another Soldier</button></div></div></div>`;
    }
    const list = steps(), cur = list[Math.min(step, list.length - 1)], pct = Math.round(step / (list.length - 1) * 100);
    const can = UI.canAdd(SC.soldiers);
    if (!can) return `<div class="card"><p>Your role cannot add Soldiers.</p></div>`;
    return `<div class="iv">
      <div class="ivtop"><a href="#/roster" class="muted small">← Roster</a><div class="ivbar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span class="muted small">${step + 1} / ${list.length}</span></div>
      <div class="ivq"><p class="ivstep">Add Soldier</p><h1>${U.esc(cur.q())}</h1>${cur.hint ? `<p class="muted">${U.esc(cur.hint)}</p>` : ''}
        <div class="ivbody">${cur.body()}</div>
        ${cur.skipNext || cur.review ? '' : `<div class="ivnav">${step ? '<button class="btn" data-act="ivBack">Back</button>' : '<span></span>'}
          <button class="btn primary" data-act="ivNext">${cur.ok && !cur.ok() ? 'Skip' : 'Next'} →</button></div>`}
        ${cur.review ? '<div class="ivnav"><button class="btn" data-act="ivBack">Back</button><span></span></div>' : ''}
      </div></div>`;
  }
  function focus() {
    const el = document.querySelector('.ivbody input:not([type=date]), .ivbody textarea');
    if (el && matchMedia('(pointer:fine)').matches) el.focus();
  }
  const go = n => { step = Math.max(0, Math.min(n, steps().length - 1)); App.render(); focus(); };

  function save() {
    const S = Store.get();
    const s = { id: U.uid(), rank: D.rank, last: D.last.trim(), first: D.first.trim(), squad: D.squad, team: D.team, position: D.position.trim(), mos: D.mos.trim().toUpperCase(),
      phone: D.phone.trim(), employer: D.employer.trim(), hometown: D.hometown.trim(), driveMin: D.driveMin === '' ? '' : Number(D.driveMin), dor: D.dor, arrived: D.arrived, ets: D.ets, notes: D.notes.trim() };
    if (!Store.canEdit(s, SC.soldiers)) return UI.toast('Your role can only add to your own squad.');
    const dup = S.soldiers.find(x => x.last.toLowerCase() === s.last.toLowerCase() && x.first.toLowerCase() === s.first.toLowerCase());
    if (dup && !confirm(`${Store.label(dup.id)} is already on the roster. Add another anyway?`)) return;
    S.soldiers.push(s);
    S.readiness[s.id] = Object.fromEntries(Object.entries(D.ready).filter(([, v]) => v));
    Store.save(); done = s.id; D = null; step = 0; App.render(); UI.toast(`${Store.label(s.id)} added`);
  }

  V.addsoldier = { t: 'Add Soldier', g: 'People', r: render, after: focus };
  Object.assign(ACTS, {
    addSoldier: () => { D = fresh(); step = 0; done = null; location.hash = '#/addsoldier'; App.render(); },
    ivAgain: () => { D = fresh(); step = 0; done = null; App.render(); focus(); },
    iv: el => { D[el.dataset.k] = el.value; },
    ivReady: el => { D.ready[el.dataset.k] = el.value; },
    ivSel: el => { D[el.dataset.k] = el.value; if (el.value) go(step + 1); },
    ivPick: el => { D[el.dataset.k] = el.dataset.v; go(step + 1); },
    ivNext: () => go(step + 1),
    ivBack: () => go(step - 1),
    ivGo: el => go(steps().findIndex(s => s.id === el.dataset.id)),
    ivParse: () => {
      const got = parse(document.getElementById('iv-quick').value);
      Object.assign(D, Object.fromEntries(Object.entries(got).filter(([, v]) => v)));
      if (Store.mySquad()) D.squad = Store.mySquad();
      const n = Object.keys(got).filter(k => got[k]).length;
      // jump to the first thing still missing, or straight to review
      const list = steps(), need = list.findIndex(s => s.ok && !s.ok());
      UI.toast(n ? `Filled in ${n} thing${n > 1 ? 's' : ''}` : 'Could not pick anything out. Answer the questions instead.');
      go(need > 0 ? need : list.length - 1);
    },
    ivSave: save,
  });
  // Enter moves to the next question (not inside the notes box)
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || !e.target.closest || !e.target.closest('.iv')) return;
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return;
    e.preventDefault(); go(step + 1);
  });
  return { parse, reset: () => { D = null; step = 0; done = null; } };
})();
