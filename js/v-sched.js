'use strict';
/* Drill attendance + RST, troop to task, duty roster, taskings, drill schedule */

const drillLabel = d => `${d.kind === 'AT' ? 'AT' : 'Drill'} ${U.fmt(d.start)}${d.end !== d.start ? `–${U.fmt(d.end)}` : ''}`;

V.attendance = { t: 'Drill attendance & RST', r() {
  const S = Store.get(), st = UI.vs('att'), T = U.today();
  const drills = S.drills.filter(d => d.kind === 'Drill' && d.start <= U.addDays(T, 60)).sort((a, b) => b.start.localeCompare(a.start));
  if (!drills.length) return UI.head('Drill attendance') + '<p>Add drills on the Drill schedule page.</p>';
  const cur = drills.find(d => d.id === st.drill) || drills.find(d => d.start <= T) || drills[drills.length - 1];
  const a = S.attendance[cur.id] || {}, sold = Store.soldiers();
  const opts = [['P', 'Present'], ['E', 'Excused'], ['R', 'Excused + RST'], ['U', 'Unexcused']];
  const cnt = k => sold.filter(s => a[s.id] === k).length, unmarked = sold.filter(s => !a[s.id]).length;
  const rows = sold.map(s => {
    const v = a[s.id], ab = Store.awayOn(s.id, cur.start) || Store.awayOn(s.id, cur.end), n = Store.unexPeriods(s.id), can = Store.canEdit(s, SC.soldiers);
    const owed = S.rst.filter(r => r.soldierId === s.id && r.status !== 'Completed').length;
    return `<tr><td><a href="#/soldier/${s.id}">${U.esc(Store.label(s.id))}</a> <small class="muted">${U.esc(s.squad)}</small>${ab ? ' ' + U.pill(ab.code, 'gray') : ''}</td>
      <td><div class="seg att">${opts.map(([k, l]) => `<button title="${l}" data-act="att" data-d="${cur.id}" data-s="${s.id}" data-v="${k}" class="${v === k ? 'on a' + k : ''}"${can ? '' : ' disabled'}>${k}</button>`).join('')}</div></td>
      <td>${n ? U.pill(`${n} periods`, n >= S.meta.unexMax ? 'red' : n >= S.meta.unexWarn ? 'amber' : 'gray') : ''}</td><td>${owed ? U.pill(`${owed} RST open`, 'amber') : ''}</td></tr>`;
  }).join('');
  const watch = sold.map(s => [s, Store.unexPeriods(s.id)]).filter(x => x[1] >= S.meta.unexWarn).sort((x, y) => y[1] - x[1]);
  return `${UI.head('Drill attendance & RST', 'P present · E excused · R excused, rescheduled training owed · U unexcused. Marking R creates an RST record for you.')}
    <div class="bar"><select data-act="attDrill" aria-label="Drill">${drills.map(d => `<option value="${d.id}"${d.id === cur.id ? ' selected' : ''}>${drillLabel(d)}${d.start > T ? ' (upcoming)' : ''}</option>`).join('')}</select>
    <span class="muted">${U.esc(cur.focus)}</span>${Store.isLeader() || Store.mySquad() ? `<button class="btn" data-act="attAllP" data-d="${cur.id}">Mark unmarked present</button>` : ''}</div>
    <div class="kpis">${UI.kpi('Present', cnt('P'), 'green')}${UI.kpi('Excused', cnt('E') + cnt('R'), '')}${UI.kpi('Unexcused', cnt('U'), cnt('U') ? 'red' : '')}${UI.kpi('Not marked', unmarked, unmarked ? 'amber' : '')}
    ${UI.kpi('Attendance', sold.length ? Math.round(cnt('P') / sold.length * 100) + '%' : '-', '')}</div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Soldier</th><th>This drill</th><th>Unexcused (12 mo)</th><th>RST</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${UI.card(`Unsatisfactory participation watch <span class="muted">(${watch.length})</span>`, watch.length ? `<ul class="todo">${watch.map(([s, n]) => `<li><a href="#/soldier/${s.id}">${U.pill(`${n}`, n >= S.meta.unexMax ? 'red' : 'amber')} ${U.esc(Store.label(s.id))} · ${n >= S.meta.unexMax ? 'at or past the limit' : 'getting close'}</a></li>`).join('')}</ul>` : '<p class="muted">Nobody close to the limit.</p>')}
    <p class="note">Rule of thumb: ${S.meta.unexMax} or more unexcused drill periods in 12 months can make a Soldier an unsatisfactory participant (AR 135-91). Check the current regulation and your unit's policy. Each MUTA counts as periods; a weekend drill is usually MUTA-4.</p>
    <h2 class="sect">Rescheduled training (RST)</h2>${UI.list('rst')}`;
} };
Object.assign(ACTS, {
  attDrill: el => { UI.vs('att').drill = el.value; App.render(); },
  att: el => {
    const S = Store.get(), d = el.dataset.d, sid = el.dataset.s, v = el.dataset.v;
    S.attendance[d] = S.attendance[d] || {};
    if (S.attendance[d][sid] === v) delete S.attendance[d][sid]; else S.attendance[d][sid] = v;
    if (S.attendance[d][sid] === 'R' && !S.rst.some(r => r.soldierId === sid && r.drillId === d)) {
      const dr = S.drills.find(x => x.id === d);
      S.rst.push({ id: U.uid(), soldierId: sid, drillId: d, periods: dr.muta || 4, makeup: '', status: 'Not scheduled', notes: '' });
      UI.toast('RST record added');
    }
    Store.save(); App.render();
  },
  attAllP: el => {
    const S = Store.get(), d = el.dataset.d; S.attendance[d] = S.attendance[d] || {};
    let n = 0; for (const s of Store.soldiers()) if (!S.attendance[d][s.id] && Store.canEdit(s, SC.soldiers)) { S.attendance[d][s.id] = 'P'; n++; }
    Store.save(); App.render(); UI.toast(`${n} marked present`);
  },
});

/* ---------- troop to task ---------- */
const codeColor = (() => { const m = {}; let n = 0; return c => m[c] ?? (m[c] = 'c' + (n++ % 8)); })();
function t2tWindow() {
  const S = Store.get(), st = UI.vs('t2t');
  const list = S.drills.filter(d => d.end >= U.addDays(U.today(), -60)).sort((a, b) => a.start.localeCompare(b.start));
  const cur = list.find(d => d.id === st.drill) || Store.upcomingDrill() || list[0];
  const days = [];
  if (cur) for (let d = cur.start; d <= cur.end && days.length < 16; d = U.addDays(d, 1)) days.push(d);
  return { list, cur, days, slots: days.flatMap(d => ['AM', 'PM'].map(b => ({ d, b, key: `${d}|${b}` }))) };
}
V.t2t = { t: 'Troop to task', r() {
  const S = Store.get(), { list, cur, slots } = t2tWindow();
  if (!cur) return UI.head('Troop to task') + '<p>Add a drill first.</p>';
  const sold = Store.soldiers();
  const tasks = S.t2tTasks.filter(t => t.date >= cur.start && t.date <= cur.end);
  const assigned = (slot, code) => sold.filter(s => S.t2tCells[`${slot.key}|${s.id}`] === code).length;
  const head = `<tr><th class="sticky">Soldier</th>${slots.map(x => `<th class="${x.b === 'AM' ? 'dstart' : ''}">${x.b === 'AM' ? `<div>${U.dow(x.d)} ${U.fmt(x.d).slice(0, 6)}</div>` : '<div>&nbsp;</div>'}<small>${x.b}</small></th>`).join('')}</tr>`;
  const body = sold.map(s => `<tr><td class="sticky"><a href="#/soldier/${s.id}">${U.esc(Store.short(s.id))}</a> <small class="muted">${U.esc(s.position)}</small></td>${slots.map(x => {
    const ab = Store.awayOn(s.id, x.d), code = S.t2tCells[`${x.key}|${s.id}`], hasTasks = tasks.some(t => t.date === x.d && t.block === x.b);
    const cls = ab && code ? 'conflict' : ab ? 'away' : code ? codeColor(code) : hasTasks ? 'open' : '';
    return `<td class="tc ${cls}${x.b === 'AM' ? ' dstart' : ''}" data-act="t2tCell" data-slot="${x.key}" data-s="${s.id}">${ab ? U.esc(ab.code) + (code ? '!' : '') : U.esc(code || '')}</td>`;
  }).join('')}</tr>`).join('');
  const foot = [['Needed', x => U.sum(tasks.filter(t => t.date === x.d && t.block === x.b).map(t => t.needed))],
    ['Here', x => sold.filter(s => !Store.awayOn(s.id, x.d)).length],
    ['Assigned', x => sold.filter(s => S.t2tCells[`${x.key}|${s.id}`] && !Store.awayOn(s.id, x.d)).length]];
  const short = x => { let n = 0; for (const t of tasks.filter(t => t.date === x.d && t.block === x.b)) n += Math.max(0, t.needed - sold.filter(s => S.t2tCells[`${x.key}|${s.id}`] === t.code && !Store.awayOn(s.id, x.d)).length); return n; };
  const footer = foot.map(([l, f]) => `<tr class="foot"><td class="sticky">${l}</td>${slots.map(x => `<td class="${x.b === 'AM' ? 'dstart' : ''}">${f(x) || ''}</td>`).join('')}</tr>`).join('')
    + `<tr class="foot"><td class="sticky"><b>SHORT</b></td>${slots.map(x => { const n = short(x); return `<td class="${n ? 'short' : ''}${x.b === 'AM' ? ' dstart' : ''}">${n || ''}</td>`; }).join('')}</tr>`;
  const trows = tasks.map(t => ({ ...t, have: sold.filter(s => S.t2tCells[`${t.date}|${t.block}|${s.id}`] === t.code && !Store.awayOn(s.id, t.date)).length }));
  const tcols = [{ l: 'Code', v: r => r.code, h: r => `<span class="tag ${codeColor(r.code)}">${U.esc(r.code)}</span>` }, { l: 'Task', v: r => r.name }, { l: 'When', v: r => r.date + r.block, h: r => `${U.dow(r.date)} ${U.fmt(r.date)} ${r.block}` },
    { l: 'Needed', v: r => +r.needed }, { l: 'Assigned', v: r => r.have }, { l: 'Short', v: r => r.needed - r.have, h: r => r.needed - r.have > 0 ? U.pill(`SHORT ${r.needed - r.have}`, 'red') : U.pill('OK', 'green') }, { l: 'From', v: r => r.source || '' }];
  return `${UI.head('Troop to task', 'Who you have, for each job, each block, and where you are short. Absences from Who\'s out gray out automatically.',
    Store.isLeader() ? `<button class="btn" data-act="t2tAuto">Auto-fill</button><button class="btn" data-act="t2tClear">Clear</button><button class="btn primary" data-act="new" data-sc="t2tTasks" data-def='${JSON.stringify({ date: cur.start, block: 'AM' })}'>+ Task</button>` : '')}
    <div class="bar"><select data-act="t2tDrill" aria-label="Drill or event">${list.map(d => `<option value="${d.id}"${d.id === cur.id ? ' selected' : ''}>${drillLabel(d)}</option>`).join('')}</select>
    <span class="legend"><span class="tc away">LV</span> away <span class="tc open"></span> open with tasks <span class="tc conflict">!</span> tasked while away</span></div>
    <div class="tbl-wrap grid"><table class="tbl t2t"><thead>${head}</thead><tbody>${body}${footer}</tbody></table></div>
    ${UI.card('Tasks this event', UI.table('t2tT', trows, tcols, { sc: 't2tTasks', empty: 'No tasks yet. Add them from the CONOP, the training schedule and every order from higher.' }))}
    <p class="note">SHORT numbers are what you take to your commander.</p>`;
} };
Object.assign(ACTS, {
  t2tDrill: el => { UI.vs('t2t').drill = el.value; App.render(); },
  t2tCell: el => {
    const S = Store.get(), [d, b] = el.dataset.slot.split('|'), sid = el.dataset.s, s = Store.soldier(sid);
    if (!Store.canEdit(s, SC.soldiers)) return UI.toast('View only for your role');
    const key = `${el.dataset.slot}|${sid}`, cur = S.t2tCells[key], ab = Store.awayOn(sid, d);
    const tasks = S.t2tTasks.filter(t => t.date === d && t.block === b);
    const sold = Store.get().soldiers;
    UI.modal(`<h2>${U.esc(Store.label(sid))}</h2><p class="muted">${U.fmtLong(d)} · ${b}${ab ? ` · <b>Away: ${U.esc(ab.code)}</b>` : ''}</p>
      <div class="picklist">${tasks.map(t => { const have = sold.filter(x => S.t2tCells[`${d}|${b}|${x.id}`] === t.code).length;
        return `<button class="btn ${t.code === cur ? 'primary' : ''}" data-act="t2tSet" data-key="${key}" data-v="${U.esc(t.code)}"><span class="tag ${codeColor(t.code)}">${U.esc(t.code)}</span> ${U.esc(t.name)} <small>${have}/${t.needed}</small></button>`; }).join('') || '<p class="muted">No tasks in this block. Add one with + Task.</p>'}
      <button class="btn" data-act="t2tSet" data-key="${key}" data-v="">Clear (available)</button></div><div class="factions"><button class="btn" data-act="close">Close</button></div>`);
  },
  t2tSet: el => { const S = Store.get(); if (el.dataset.v) S.t2tCells[el.dataset.key] = el.dataset.v; else delete S.t2tCells[el.dataset.key]; Store.save(); UI.close(); App.render(); },
  t2tAuto: () => {
    const S = Store.get(), { slots, cur } = t2tWindow(), sold = Store.soldiers(); let n = 0;
    for (const x of slots) {
      const tasks = S.t2tTasks.filter(t => t.date === x.d && t.block === x.b).sort((a, b) => a.needed - b.needed);
      for (const t of tasks) {
        let have = sold.filter(s => S.t2tCells[`${x.key}|${s.id}`] === t.code && !Store.awayOn(s.id, x.d)).length;
        for (const s of sold) {
          if (have >= t.needed) break;
          const k = `${x.key}|${s.id}`;
          if (!S.t2tCells[k] && !Store.awayOn(s.id, x.d)) { S.t2tCells[k] = t.code; have++; n++; }
        }
      }
    }
    Store.save(); App.render(); UI.toast(`${n} assignments filled for ${drillLabel(cur)}`);
  },
  t2tClear: () => {
    const S = Store.get(), { slots } = t2tWindow();
    if (!confirm('Clear every assignment for this event?')) return;
    for (const k of Object.keys(S.t2tCells)) if (slots.some(x => k.startsWith(x.key + '|'))) delete S.t2tCells[k];
    Store.save(); App.render();
  },
});

/* ---------- duty roster: longest wait goes first ---------- */
V.duty = { t: 'Duty roster', r() {
  const S = Store.get(), st = UI.vs('duty'), up = Store.upcomingDrill(), date = st.date || (up ? up.start : U.today());
  const sold = Store.soldiers(), firstLog = S.dutyLog.reduce((m, x) => !m || x.date < m ? x.date : m, '') || date;
  const busy = new Set(S.dutyLog.filter(x => x.date === date).map(x => x.soldierId));
  const cards = S.dutyDetails.map(det => {
    const ranks = String(det.ranks || '').split(',').map(x => x.trim()).filter(Boolean);
    const line = sold.filter(s => !ranks.length || ranks.includes(s.rank)).map(s => {
      const last = S.dutyLog.filter(x => x.soldierId === s.id && x.detail === det.name && x.date < date).reduce((m, x) => x.date > m ? x.date : m, '');
      return { s, last, wait: U.diff(last || firstLog, date) + (last ? 0 : 1000), away: Store.awayOn(s.id, date), busy: busy.has(s.id) };
    }).sort((a, b) => b.wait - a.wait);
    const ready = line.filter(x => !x.away && !x.busy).slice(0, 5), skipped = line.filter(x => x.away || x.busy).length;
    const already = S.dutyLog.filter(x => x.detail === det.name && x.date === date);
    return UI.card(U.esc(det.name), `${already.length ? `<p>${U.pill('Filled', 'green')} ${already.map(x => U.esc(Store.label(x.soldierId))).join(', ')}</p>` : ''}
      <ol class="next">${ready.map(x => `<li><span><b>${U.esc(Store.label(x.s.id))}</b> <small class="muted">${x.last ? `last ${U.fmt(x.last)} · ${U.diff(x.last, date)}d wait` : 'never pulled'}</small></span>
      ${Store.canEdit(x.s, SC.soldiers) ? `<button class="btn small" data-act="dutyAssign" data-det="${U.esc(det.name)}" data-s="${x.s.id}" data-date="${date}">Assign</button>` : ''}</li>`).join('') || '<li class="muted">Nobody eligible.</li>'}</ol>
      <p class="muted small">${ranks.join(', ')} · ${skipped} skipped (away or already on duty that day)</p>`);
  }).join('');
  const counts = sold.map(s => ({ id: s.id, s, by: Object.fromEntries(S.dutyDetails.map(d => [d.name, S.dutyLog.filter(x => x.soldierId === s.id && x.detail === d.name).length])) }));
  counts.forEach(c => { c.total = U.sum(Object.values(c.by)); });
  const pool = counts.filter(c => S.dutyDetails.some(d => String(d.ranks).split(',').map(x => x.trim()).includes(c.s.rank)));
  const avg = pool.length ? U.sum(pool.map(c => c.total)) / pool.length : 0;
  const fcols = [{ l: 'Soldier', v: r => Store.label(r.id), h: r => UI.soldierLink(r.id) }, ...S.dutyDetails.map(d => ({ l: d.name, v: r => r.by[d.name] || 0, h: r => r.by[d.name] || '' })),
    { l: 'Total', v: r => r.total, h: r => `${r.total}${avg && r.total >= avg * 1.5 ? ' ' + U.pill('HEAVY', 'red') : avg && r.total <= avg * 0.5 && pool.includes(r) ? ' ' + U.pill('LIGHT', 'amber') : ''}` }];
  return `${UI.head('Duty roster', 'Longest wait goes first. Away Soldiers and anyone already on duty that day are skipped.')}
    <div class="bar"><label class="inline">Duty date <input type="date" value="${date}" data-act="dutyDate"></label><span class="muted">${U.fmtLong(date)}</span></div>
    <div class="cards3">${cards}</div>
    ${UI.card(`Fairness <span class="muted">average ${avg.toFixed(1)} per eligible Soldier</span>`, UI.table('dutyF', pool, fcols, { sortCol: fcols.length - 1 }))}
    <h2 class="sect">Duty log</h2>${UI.list('dutyLog')}
    <h2 class="sect">Details</h2>${UI.list('dutyDetails', { cols: UI.colsOf(SC.dutyDetails) })}
    <p class="note">This is a tracking aid, not the official DA Form 6. It counts days waited; DA Form 6 counts turns, so the order can differ. Check your unit SOP.</p>`;
} };
Object.assign(ACTS, {
  dutyDate: el => { UI.vs('duty').date = el.value; App.render(); },
  dutyAssign: el => { const S = Store.get(); S.dutyLog.push({ id: U.uid(), detail: el.dataset.det, soldierId: el.dataset.s, date: el.dataset.date, notes: '' }); Store.save(); App.render(); UI.toast(`${Store.short(el.dataset.s)} assigned`); },
});

/* ---------- taskings ---------- */
V.taskings = { t: 'Taskings', r() {
  const S = Store.get(), st = UI.vs('taskings'), tab = st.tab || 'due';
  const tk = id => S.taskings.find(t => t.id === id) || {};
  const ord = id => S.orders.find(o => o.id === id) || {};
  let body = '';
  if (tab === 'due') {
    const cols = [{ l: 'Flag', v: r => r.status === 'Done' ? 9999 : Store.taskFlag(r).left ?? 9998, h: r => { const f = Store.taskFlag(r); return U.pill(f.t, f.c); } },
      { l: 'Suspense', v: r => r.suspense, h: r => `${U.fmt(r.suspense)} <small class="muted">${r.status === 'Done' ? '' : U.leftText(U.daysLeft(r.suspense))}</small>` },
      { l: 'Squad', v: r => r.squad }, { l: 'Owner', v: r => r.owner || '' }, { l: 'What is due', v: r => r.what },
      { l: 'Tasking', v: r => tk(r.taskingId).title || '', h: r => `<b>${U.esc(tk(r.taskingId).code || '')}</b> ${U.esc(tk(r.taskingId).title || '')}` },
      { l: 'Execution', v: r => tk(r.taskingId).exec || '', h: r => U.fmt(tk(r.taskingId).exec) }, { l: 'Status', v: r => r.status }];
    const showDone = st.done;
    body = UI.list('tasks', { cols, rows: S.tasks.filter(t => showDone || t.status !== 'Done'), extra: `<label class="inline"><input type="checkbox" data-act="tkDone"${showDone ? ' checked' : ''}> show done</label>` });
  } else if (tab === 'order') {
    body = S.orders.map(o => {
      const tks = S.taskings.filter(t => t.orderId === o.id);
      const rows = tks.map(t => {
        const ts = S.tasks.filter(x => x.taskingId === t.id && Store.canSee(x, SC.tasks));
        const done = ts.filter(x => x.status === 'Done').length, red = ts.filter(x => Store.taskFlag(x).c === 'red').length, amb = ts.filter(x => Store.taskFlag(x).c === 'amber').length;
        const pct = ts.length ? Math.round(done / ts.length * 100) : 0;
        return `<div class="tkrow" data-act="edit" data-sc="taskings" data-id="${t.id}"><div><b>${U.esc(t.code)}</b> ${U.esc(t.title)}<div class="muted small">Execution ${U.fmt(t.exec)}${t.exec ? ` (${U.leftText(U.daysLeft(t.exec))})` : ''}${t.people ? ` · ${t.people} people` : ''}${t.equip ? ` · ${U.esc(t.equip)}` : ''}</div></div>
          <div class="tkstat">${red ? U.pill(`${red} red`, 'red') : ''}${amb ? U.pill(`${amb} amber`, 'amber') : ''}<div class="bar-pct"><i style="width:${pct}%"></i></div><small>${done}/${ts.length} done</small></div></div>`;
      }).join('');
      return UI.card(`${U.esc(o.code)} <span class="muted">${U.esc(o.issuedBy)} · received ${U.fmt(o.received)}</span>`, rows || '<p class="muted">No taskings yet.</p>',
        Store.isLeader() ? `<button class="btn small" data-act="edit" data-sc="orders" data-id="${o.id}">Edit</button><button class="btn small" data-act="new" data-sc="taskings" data-def='${JSON.stringify({ orderId: o.id })}'>+ Tasking</button>` : '');
    }).join('') + (Store.isLeader() ? `<button class="btn primary" data-act="new" data-sc="orders">+ Order</button>` : '');
  } else if (tab === 'orders') body = UI.list('orders', { cols: UI.colsOf(SC.orders) });
  else body = UI.list('taskings', { cols: ['code', { l: 'Order', v: r => ord(r.orderId).code || '' }, 'title', 'exec', 'people', 'equip'].map(c => typeof c === 'string' ? UI.colFromField(SC.taskings, c) : c) });
  return `${UI.head('Taskings', `Order from higher → taskings inside it → what each squad owes you, by when. Amber at ${S.meta.amberDays} days or fewer, red on the day it is due.`,
    UI.tabs('taskings', [['due', 'Due list'], ['order', 'By order'], ['orders', 'Orders'], ['list', 'Taskings']], tab))}${body}`;
} };
ACTS.tkDone = el => { UI.vs('taskings').done = el.checked; App.render(); };

V.drills = { t: 'Drill schedule', r() {
  const S = Store.get();
  const cols = ['kind', 'start', 'end', 'muta', 'location', 'focus'].map(k => UI.colFromField(SC.drills, k));
  cols.push({ l: 'Attendance', v: r => { const a = S.attendance[r.id]; return a ? Object.values(a).filter(x => x === 'P').length : -1; },
    h: r => { const a = S.attendance[r.id]; if (!a) return ''; const p = Object.values(a).filter(x => x === 'P').length; return `${Math.round(p / S.soldiers.length * 100)}%`; } });
  return `${UI.head('Drill schedule', 'Drill weekends, AT and other events. Everything else (attendance, troop to task, calendar) reads from here.')}${UI.list('drills', { cols })}`;
} };
