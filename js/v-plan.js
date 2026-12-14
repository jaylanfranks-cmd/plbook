'use strict';
/* First 90 days, NCO 1-on-1s, quick wins, AT, document builders, settings */

V.plan90 = { t: 'First 90 days', r() {
  const S = Store.get(), T = U.today(), day = U.diff(S.meta.planStart, T) + 1;
  const phases = [...new Set(S.plan90.map(p => p.phase))];
  const flag = p => {
    if (p.status === 'Done') return U.pill('Done', 'na');
    if (p.status === 'Dropped') return U.pill('Dropped', 'na');
    const left = U.daysLeft(U.addDays(S.meta.planStart, p.dueDay - 1));
    return left < 0 ? U.pill('Overdue', 'red') : left <= 3 ? U.pill(`Due ${U.leftText(left)}`, 'amber') : U.pill(`Day ${p.dueDay}`, 'green');
  };
  const can = Store.isLeader();
  const done = S.plan90.filter(p => p.status === 'Done').length;
  return `${UI.head('First 90 days as a Guard PL', `Due dates count from your Day 1. You are on <b>Day ${day}</b>. Edit any task; the list is yours.`,
    can ? `<label class="inline">Day 1 <input type="date" value="${S.meta.planStart}" data-act="meta" data-k="planStart"></label><button class="btn primary" data-act="new" data-sc="plan90">+ Task</button>` : '')}
    <div class="kpis">${UI.kpi('Done', `${done}/${S.plan90.length}`, 'green', '', `${Math.round(done / Math.max(1, S.plan90.length) * 100)}%`)}
      ${UI.kpi('Overdue', S.plan90.filter(p => !['Done', 'Dropped'].includes(p.status) && U.daysLeft(U.addDays(S.meta.planStart, p.dueDay - 1)) < 0).length, 'red')}
      ${UI.kpi('Day', day)}</div>
    ${phases.map(ph => {
      const ps = S.plan90.filter(p => p.phase === ph).sort((a, b) => a.dueDay - b.dueDay);
      const d = ps.filter(p => p.status === 'Done').length;
      return UI.card(`${U.esc(ph)} <span class="muted">${d}/${ps.length}</span>`, `<div class="plist">${ps.map(p => `<div class="prow">
        <div class="pmain" data-act="edit" data-sc="plan90" data-id="${p.id}"><b>${U.esc(p.task)}</b><div class="muted small">${U.esc(p.why)}</div></div>
        <div class="pmeta"><span class="muted small">${U.esc(p.owner)} · ${U.fmt(U.addDays(S.meta.planStart, p.dueDay - 1))}</span> ${flag(p)}
        <select data-act="p90" data-id="${p.id}"${can ? '' : ' disabled'}>${['Not started', 'In progress', 'Done', 'Dropped'].map(o => `<option${o === p.status ? ' selected' : ''}>${o}</option>`).join('')}</select></div></div>`).join('')}</div>`);
    }).join('')}`;
} };
Object.assign(ACTS, {
  p90: el => { const p = Store.get().plan90.find(x => x.id === el.dataset.id); p.status = el.value; p.done = el.value === 'Done' ? (p.done || U.today()) : ''; Store.save(); App.render(); },
  meta: el => {
    const m = Store.get().meta, k = el.dataset.k;
    m[k] = el.dataset.num ? Number(el.value) : el.dataset.list ? el.value.split(',').map(x => x.trim()).filter(Boolean) : el.value;
    Store.save(); App.chrome(); App.render(); UI.toast('Saved');
  },
});

V.nco = { t: 'NCO 1-on-1s', r: () => `${UI.head('NCO 1-on-1s', 'Listen first. Take notes. Don\'t argue, don\'t defend past leaders, don\'t promise. Only the PL and PSG can see these notes.')}${UI.list('nco')}` };
V.quickwins = { t: 'Quick wins', r: () => `${UI.head('Quick wins', 'Pick 3 to 5 problems you can fix before next drill. Close each one out loud: tell the platoon what got fixed and who fixed it.')}${UI.list('quickwins')}` };

/* ---------- annual training ---------- */
V.at = { t: 'Annual training', r() {
  const S = Store.get(), T = U.today();
  const at = S.drills.filter(d => d.kind === 'AT').sort((a, b) => a.start.localeCompare(b.start)).find(d => d.end >= T);
  if (!at) return `${UI.head('Annual training')}<p>No upcoming AT on the drill schedule. <a href="#/drills">Add one</a> with type AT.</p>`;
  const sold = Store.soldiers(), stOf = id => S.atStatus[id] || 'Pending';
  const cnt = k => sold.filter(s => stOf(s.id) === k).length;
  const packed = S.packing.filter(p => p.done).length;
  const ms = S.milestones.map(m => ({ ...m, date: U.addDays(at.start, +m.tminus) })).sort((a, b) => a.date.localeCompare(b.date));
  const mcols = [{ l: 'Date', v: r => r.date, h: r => `${U.fmt(r.date)} <small class="muted">T${r.tminus >= 0 ? '' : ''}${r.tminus}</small>` }, { l: 'Milestone', v: r => r.what },
    { l: 'Status', v: r => r.status, h: r => { const l = U.daysLeft(r.date); return r.status === 'Done' ? U.pill('Done', 'na') : l < 0 ? U.pill('Late', 'red') : l <= 14 ? U.pill(`${l}d`, 'amber') : U.pill(r.status, 'gray'); } }];
  const can = Store.isLeader();
  return `${UI.head('Annual training', `${U.fmtLong(at.start)} to ${U.fmtLong(at.end)} · ${U.esc(at.location)} · <b>${U.daysLeft(at.start)} days out</b>`, '<button class="btn" data-act="print">Print</button>')}
    <p>${U.esc(at.focus)}</p>
    <div class="kpis">${UI.kpi('Going', cnt('Going'), 'green')}${UI.kpi('Excused', cnt('Excused'))}${UI.kpi('Not confirmed', cnt('Pending'), cnt('Pending') ? 'amber' : 'green')}${UI.kpi('Packing list', `${packed}/${S.packing.length}`)}</div>
    <div class="cols2">
      ${UI.card('Milestones (count back from AT)', UI.table('atMs', ms, mcols, { sc: 'milestones' }), can ? '<button class="btn small" data-act="new" data-sc="milestones">+ Add</button>' : '')}
      ${UI.card('Packing list', `<div class="pack">${S.packing.map(p => `<label class="chkline"><input type="checkbox" data-act="pack" data-id="${p.id}"${p.done ? ' checked' : ''}${can ? '' : ' disabled'}> <span>${U.esc(p.item)}</span>${can ? `<button class="x" data-act="packDel" data-id="${p.id}" title="Remove">×</button>` : ''}</label>`).join('')}</div>
        ${can ? '<form data-submit="packAdd" class="inlineform"><input name="item" placeholder="Add an item"><button class="btn small">Add</button></form>' : ''}<p class="muted small">Checked = covered in the packing list brief.</p>`)}
    </div>
    ${UI.card('Who is going', `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Soldier</th><th>Squad</th><th>AT status</th><th>Readiness</th></tr></thead><tbody>${sold.map(s => {
      const d = Store.deployable(s.id);
      return `<tr><td>${UI.soldierLink(s.id)}</td><td>${U.esc(s.squad)}</td><td><select data-act="atSt" data-s="${s.id}"${Store.canEdit(s, SC.soldiers) ? '' : ' disabled'}>${['Going', 'Excused', 'Pending'].map(o => `<option${o === stOf(s.id) ? ' selected' : ''}>${o}</option>`).join('')}</select></td>
        <td>${d.ok ? U.pill('OK', 'green') : U.pill(d.reasons.join(', '), 'red')}</td></tr>`; }).join('')}</tbody></table></div>`)}`;
} };
Object.assign(ACTS, {
  atSt: el => { Store.get().atStatus[el.dataset.s] = el.value; Store.save(); App.render(); },
  pack: el => { const p = Store.get().packing.find(x => x.id === el.dataset.id); p.done = el.checked; Store.save(); App.render(); },
  packDel: el => { const S = Store.get(); S.packing = S.packing.filter(x => x.id !== el.dataset.id); Store.save(); App.render(); },
  packAdd: f => { const v = f.elements.item.value.trim(); if (!v) return; Store.get().packing.push({ id: U.uid(), item: v, done: false }); Store.save(); App.render(); },
});

/* ---------- document builders ---------- */
const e = U.esc;
const ragDot = v => { const c = { G: 'green', A: 'amber', R: 'red' }[String(v).toUpperCase().trim()] || 'gray'; return `<i class="dot ${c}"></i>`; };
const rowsT = (t, cls = '') => `<table class="dt ${cls}">${U.cells(t).map(r => `<tr>${r.map(c => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</table>`;
const ul = (t, tag = 'ul') => `<${tag}>${U.lines(t).map(l => `<li>${e(l)}</li>`).join('')}</${tag}>`;

const DOCS = {
  conop: { t: 'CONOP builder', sub: 'Type on the left; the one-page CONOP builds on the right. Print it, or save as PDF from the print screen.',
    f: [['unit', 'Unit'], ['event', 'Event'], ['date', 'Date', 'date'], ['location', 'Location'], ['briefer', 'Briefer'], ['mission', 'Mission (who, what, when, where, why)', 'a'],
      ['task', 'Task'], ['standard', 'Conditions + standard'], ['timeline', 'Timeline: time | event (one per line)', 'a'], ['support', 'Support: role | name', 'a'], ['pace', 'Signal PACE: P | how', 'a'],
      ['endState', 'End state', 'a'], ['concept', 'Concept: phase | what happens', 'a'], ['eightStep', '8-step training model: step | date', 'a'],
      ['resources', 'Resources: item | G/A/R | status', 'a'], ['keyTasks', 'Key tasks (one per line)', 'a'], ['medical', 'Medical (one per line)', 'a'], ['risks', 'Risk | mitigation', 'a']],
    render: d => `<div class="doc conop landscape"><div class="cls">UNCLASSIFIED</div>
      <div class="dtitle">${e(d.unit)} &nbsp;|&nbsp; ${e(d.event)} &nbsp;|&nbsp; CONOP</div>
      <div class="dsub">DATE: ${e(U.fmt(d.date))} &nbsp;&nbsp; LOCATION: ${e(d.location)} &nbsp;&nbsp; BRIEFER: ${e(d.briefer)}</div>
      <div class="req">REQUEST APPROVAL TO CONDUCT: ${e(d.event)} AT ${e(String(d.location).toUpperCase())} ON ${e(U.fmt(d.date))}</div>
      <div class="cgrid">
        <section class="box s2"><h5>MISSION</h5><p>${e(d.mission)}</p><p><b>TASK:</b> ${e(d.task)}. &nbsp;<b>CONDITIONS + STANDARD:</b> ${e(d.standard)}.</p></section>
        <section class="box"><h5>END STATE</h5><p>${e(d.endState)}</p></section>
        <section class="box"><h5>TIMELINE</h5>${rowsT(d.timeline, 'tl')}</section>
        <section class="box"><h5>SUPPORT</h5>${rowsT(d.support, 'kv')}<h5>SIGNAL (PACE)</h5>${rowsT(d.pace, 'kv')}</section>
        <section class="box"><h5>CONCEPT OF THE OPERATION</h5>${U.cells(d.concept).map(r => `<p><b>${e(r[0])}:</b> ${e(r.slice(1).join(' '))}</p>`).join('')}</section>
        <section class="box"><h5>8-STEP TRAINING MODEL (FM 7-0)</h5>${rowsT(d.eightStep, 'kv')}</section>
        <section class="box"><h5>RESOURCES</h5><table class="dt">${U.cells(d.resources).map(r => `<tr><td>${ragDot(r[1])} ${e(r[0])}</td><td>${e(r[2] || '')}</td></tr>`).join('')}</table>
          <p class="small"><i class="dot green"></i> locked in <i class="dot amber"></i> requested <i class="dot red"></i> not requested</p></section>
        <section class="box"><h5>KEY TASKS</h5>${ul(d.keyTasks, 'ol')}</section>
        <section class="box"><h5>MEDICAL</h5>${ul(d.medical)}</section>
        <section class="box"><h5>RISK / MITIGATION</h5>${rowsT(d.risks, 'kv')}<p class="small">Full DRAW: DD 2977, attached.</p></section>
      </div><div class="cls">UNCLASSIFIED</div></div>` },

  taskord: { t: 'TASKORD builder', sub: 'Five-paragraph tasking order (FM 5-0 format). Start every task with a verb and end it with a suspense. Use your battalion\'s format if it has one.',
    f: [['marking', 'Classification marking'], ['hq', 'Issuing headquarters'], ['place', 'Place of issue'], ['dtg', 'Date-time group (e.g. 121500RJAN27)'], ['number', 'TASKORD number'], ['event', 'Event name'],
      ['refs', 'References (one per line)', 'a'], ['tz', 'Time zone'], ['why', '1a. Why this order', 'a'], ['higher', '1b. Higher\'s order', 'a'], ['who', '1c. Who is involved', 'a'], ['limits', '1d. Limits', 'a'], ['assumptions', '1e. Assumptions', 'a'],
      ['mission', '2. Mission', 'a'], ['intent', '3a. Commander\'s intent', 'a'], ['concept', '3b. Concept of the operation', 'a'], ['unitTasks', '3c. Tasks to units: unit | task | suspense', 'a'],
      ['staffTasks', '3d. Tasks to staff: section | task | suspense', 'a'], ['coord', '3e. Coordinating instructions (one per line)', 'a'], ['logistics', '4a. Logistics', 'a'], ['personnel', '4b. Personnel', 'a'], ['medical', '4c. Medical', 'a'],
      ['command', '5a. Command', 'a'], ['control', '5b. Control', 'a'], ['signal', '5c. Signal', 'a'], ['ack', 'Acknowledge', 'a'], ['signer', 'Signer last name'], ['signerRank', 'Signer rank'], ['signerTitle', 'Signer title'],
      ['annexA', 'Annex A: task | owner | product | suspense | report to | G/A/R', 'a'], ['timelineB', 'Annex B timeline: when | what | who', 'a']],
    extra: () => { const S = Store.get(); return `<label><span>Fill Annex A from a tasking</span><select data-act="taskordFill"><option value="">Pick a tasking…</option>${S.taskings.map(t => `<option value="${t.id}">${e(t.code)}: ${e(t.title)}</option>`).join('')}</select></label>`; },
    render: d => {
      const num = (t, a) => U.cells(t).map((r, i) => `<p class="ind2">(${i + 1}) <b>${e(r[0])}.</b> ${e(r[1] || '')}${r[2] ? ` Suspense: ${e(r[2])}.` : ''}</p>`).join('');
      return `<div class="doc order"><div class="cls">${e(d.marking)}</div>
      <p class="right">Copy __ of __ copies<br>${e(d.hq)}<br>${e(d.place)}<br>${e(d.dtg || '[DTG]')}</p>
      <h4 class="ctr">TASKORD ${e(d.number)} (${e(String(d.event).toUpperCase())})</h4>
      <p>References:</p>${U.lines(d.refs).map(l => `<p class="ind">${e(l)}</p>`).join('')}<p>Time zone used throughout this order: ${e(d.tz)}</p>
      <p><b>1. SITUATION.</b></p><p class="ind">a. Why this order. ${e(d.why)}</p><p class="ind">b. Higher's order. ${e(d.higher)}</p><p class="ind">c. Who is involved. ${e(d.who)}</p><p class="ind">d. Limits. ${e(d.limits)}</p>${d.assumptions ? `<p class="ind">e. Assumptions. ${e(d.assumptions)}</p>` : ''}
      <p><b>2. MISSION.</b> ${e(d.mission)}</p>
      <p><b>3. EXECUTION.</b></p><p class="ind">a. Commander's intent. ${e(d.intent)}</p><p class="ind">b. Concept of the operation. ${e(d.concept)}</p>
      <p class="ind">c. Tasks to subordinate units.</p>${num(d.unitTasks)}<p class="ind">d. Tasks to staff.</p>${num(d.staffTasks)}
      <p class="ind">e. Coordinating instructions.</p>${U.lines(d.coord).map((l, i) => `<p class="ind2">(${i + 1}) ${e(l)}</p>`).join('')}
      <p><b>4. SUSTAINMENT.</b></p><p class="ind">a. Logistics. ${e(d.logistics)}</p><p class="ind">b. Personnel. ${e(d.personnel)}</p><p class="ind">c. Medical. ${e(d.medical)}</p>
      <p><b>5. COMMAND AND SIGNAL.</b></p><p class="ind">a. Command. ${e(d.command)}</p><p class="ind">b. Control. ${e(d.control)}</p><p class="ind">c. Signal. ${e(d.signal)}</p>
      <p>ACKNOWLEDGE: ${e(d.ack)}</p><p class="right sig">${e(String(d.signer).toUpperCase())}<br>${e(d.signerRank)}<br>${e(d.signerTitle)}</p>
      <p>ANNEXES:<br>A - Task and suspense matrix<br>B - Timeline<br>C - Risk assessment (DD Form 2977)</p>
      <div class="pb"></div><h4 class="ctr">ANNEX A (TASK AND SUSPENSE MATRIX) TO TASKORD ${e(d.number)}</h4>
      <table class="dt grid"><tr><th>#</th><th>Task</th><th>Owner</th><th>Product</th><th>Suspense</th><th>Report to</th><th>Status</th></tr>${U.cells(d.annexA).map((r, i) => `<tr><td>${i + 1}</td>${[0, 1, 2, 3, 4].map(k => `<td>${e(r[k] || '')}</td>`).join('')}<td>${ragDot(r[5])} ${e(r[5] || '')}</td></tr>`).join('')}</table>
      <h4 class="ctr">ANNEX B (TIMELINE)</h4><table class="dt grid"><tr><th>When</th><th>What</th><th>Who</th></tr>${U.cells(d.timelineB).map(r => `<tr>${[0, 1, 2].map(k => `<td>${e(r[k] || '')}</td>`).join('')}</tr>`).join('')}</table>
      <div class="cls">${e(d.marking)}</div></div>`;
    } },

  trainplan: { t: 'Training plan', sub: 'One-page platoon training plan: METs, task crosswalk, battle tasks, the year, resources and pre-execution checks.',
    f: [['unit', 'Unit'], ['pl', 'PL'], ['psg', 'PSG'], ['endState', 'End state', 'a'], ['mets', '1. Company METs (from your commander\'s METL)', 'a'],
      ['crosswalk', '2. Task crosswalk: level | task', 'a'], ['battle', '3. Battle tasks: task | now (T/P/U) | goal', 'a'], ['year', '4. The year: month | event', 'a'],
      ['resources', '5. Resources: item | from | when | G/A/R', 'a'], ['checks', '6. Pre-execution checks: check | when', 'a']],
    render: d => `<div class="doc tplan landscape"><div class="cls">UNCLASSIFIED</div>
      <div class="dtitle">${e(d.unit)} &nbsp;|&nbsp; PLATOON TRAINING PLAN</div><div class="dsub">PL: ${e(d.pl)} &nbsp;&nbsp; PSG: ${e(d.psg)}</div>
      <div class="req">END STATE: ${e(d.endState)}</div>
      <div class="cgrid">
        <section class="box"><h5>1 COMPANY METs</h5>${ul(d.mets, 'ol')}<p class="small">Platoons have no METs. We train battle tasks that feed these.</p></section>
        <section class="box"><h5>2 TASK CROSSWALK</h5>${rowsT(d.crosswalk, 'kv')}</section>
        <section class="box"><h5>3 BATTLE TASKS (NOW &gt; GOAL)</h5><table class="dt">${U.cells(d.battle).map((r, i) => `<tr><td>${i + 1}. ${e(r[0])}</td><td class="tpu ${e((r[1] || '').toUpperCase())}">${e(r[1] || '')}</td><td>&gt;</td><td class="tpu ${e((r[2] || '').toUpperCase())}">${e(r[2] || '')}</td></tr>`).join('')}</table></section>
        <section class="box s3"><h5>4 THE YEAR</h5><div class="year">${U.cells(d.year).map(r => `<div><b>${e(r[0])}</b><span>${e(r[1] || '')}</span></div>`).join('')}</div></section>
        <section class="box s2"><h5>5 RESOURCES</h5><table class="dt">${U.cells(d.resources).map(r => `<tr><td>${ragDot(r[3])} ${e(r[0])}</td><td>${e(r[1] || '')}</td><td>${e(r[2] || '')}</td></tr>`).join('')}</table><p class="small">Identify T-16. Confirm T-9. Schedule locked T-6.</p></section>
        <section class="box"><h5>6 PRE-EXECUTION CHECKS</h5>${rowsT(d.checks, 'kv')}</section>
      </div><div class="cls">UNCLASSIFIED</div></div>` },
};
function docView(key) {
  const D = DOCS[key], d = Store.get().docs[key], can = Store.isLeader();
  const form = D.f.map(([k, l, t]) => `<label class="${t === 'a' ? 'wide' : ''}"><span>${e(l)}</span>${t === 'a'
    ? `<textarea data-doc="${key}" data-k="${k}" rows="${Math.min(9, Math.max(2, U.lines(d[k]).length + 1))}"${can ? '' : ' disabled'}>${e(d[k])}</textarea>`
    : `<input type="${t === 'date' ? 'date' : 'text'}" data-doc="${key}" data-k="${k}" value="${e(d[k])}"${can ? '' : ' disabled'}>`}</label>`).join('');
  return `${UI.head(D.t, D.sub, `<button class="btn primary" data-act="print">Print / PDF</button>${can ? `<button class="btn" data-act="docReset" data-doc="${key}">Reset to sample</button>` : ''}`)}
    <div class="builder"><div class="bform card">${D.extra && can ? D.extra() : ''}${form}</div><div class="bprev"><div id="preview">${D.render(d)}</div></div></div>`;
}
V.conop = { t: 'CONOP builder', r: () => docView('conop') };
V.taskord = { t: 'TASKORD builder', r: () => docView('taskord') };
V.trainplan = { t: 'Training plan', r: () => docView('trainplan') };
Object.assign(ACTS, {
  docInput: el => { const d = Store.get().docs[el.dataset.doc]; d[el.dataset.k] = el.value; Store.save(); document.getElementById('preview').innerHTML = DOCS[el.dataset.doc].render(d); },
  docReset: el => { if (!confirm('Replace this document with the sample text?')) return; Store.get().docs[el.dataset.doc] = Seed.make().docs[el.dataset.doc]; Store.save(); App.render(); },
  taskordFill: el => {
    const S = Store.get(), t = S.taskings.find(x => x.id === el.value); if (!t) return;
    const lines = S.tasks.filter(x => x.taskingId === t.id).map(x => { const f = Store.taskFlag(x); return `${x.what} | ${x.squad} | ${x.what} | ${U.fmt(x.suspense)} | PSG | ${f.c === 'red' ? 'R' : f.c === 'amber' ? 'A' : 'G'}`; });
    S.docs.taskord.annexA = lines.join('\n'); S.docs.taskord.event = t.title;
    Store.save(); App.render(); UI.toast(`Annex A filled with ${lines.length} tasks`);
  },
});

/* ---------- settings ---------- */
V.settings = { t: 'Settings & data', r() {
  const S = Store.get(), m = S.meta, can = Store.isLeader(), dis = can ? '' : ' disabled';
  const txt = (k, l) => `<label><span>${l}</span><input value="${e(m[k])}" data-act="meta" data-k="${k}"${dis}></label>`;
  const num = (k, l) => `<label><span>${l}</span><input type="number" value="${e(m[k])}" data-act="meta" data-k="${k}" data-num="1"${dis}></label>`;
  const ri = S.readinessItems.map((it, i) => `<tr><td><input value="${e(it.l)}" data-act="ri" data-i="${i}" data-f="l"${dis}></td>
    <td><select data-act="ri" data-i="${i}" data-f="g"${dis}>${['Medical', 'Training', 'MP quals', 'Admin'].map(g => `<option${g === it.g ? ' selected' : ''}>${g}</option>`).join('')}</select></td>
    <td><input type="number" value="${it.days}" data-act="ri" data-i="${i}" data-f="days"${dis}></td><td><input type="number" value="${it.warn}" data-act="ri" data-i="${i}" data-f="warn"${dis}></td>
    <td><input type="checkbox" data-act="ri" data-i="${i}" data-f="nd"${it.nd ? ' checked' : ''}${dis}></td><td>${can ? `<button class="x" data-act="riDel" data-i="${i}" title="Remove">×</button>` : ''}</td></tr>`).join('');
  const ac = S.awayCodes.map((c, i) => `<tr><td><input value="${e(c.c)}" data-act="ac" data-i="${i}" data-f="c"${dis}></td><td><input value="${e(c.l)}" data-act="ac" data-i="${i}" data-f="l"${dis}></td><td>${can ? `<button class="x" data-act="acDel" data-i="${i}">×</button>` : ''}</td></tr>`).join('');
  return `${UI.head('Settings & data')}
    ${UI.card('Unit', `<div class="fgrid">${txt('unit', 'Unit name (shows everywhere)')}${txt('company', 'Company')}${txt('battalion', 'Battalion')}${txt('state', 'State')}${txt('pl', 'Platoon leader')}${txt('psg', 'Platoon sergeant')}${txt('armory', 'Armory')}
      <label><span>Squads (comma list)</span><input value="${e(m.squads.join(', '))}" data-act="meta" data-k="squads" data-list="1"${dis}></label>
      <label><span>Teams (comma list)</span><input value="${e(m.teams.join(', '))}" data-act="meta" data-k="teams" data-list="1"${dis}></label></div>`)}
    ${UI.card('Rules and thresholds', `<div class="fgrid">${num('counselDays', 'Counsel every (days)')}${num('counselWarn', 'Counseling: warn days before')}${num('evalSuspense', 'Eval unit suspense: days after THRU')}
      ${num('amberDays', 'Taskings: amber at days left')}${num('unexWarn', 'Attendance: warn at unexcused periods')}${num('unexMax', 'Attendance: limit (unexcused periods / 12 mo)')}</div>`)}
    ${UI.card('Readiness items', `<p class="muted small">"Due every" counts from the date last done. ND = an overdue item makes the Soldier non-deployable.</p>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Item</th><th>Group</th><th>Due every (days)</th><th>Warn (days before)</th><th>ND</th><th></th></tr></thead><tbody>${ri}</tbody></table></div>
      ${can ? '<button class="btn small" data-act="riAdd">+ Item</button>' : ''}`)}
    ${UI.card('Away codes', `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Code</th><th>Meaning</th><th></th></tr></thead><tbody>${ac}</tbody></table></div>${can ? '<button class="btn small" data-act="acAdd">+ Code</button>' : ''}`)}
    ${typeof Files !== 'undefined' ? Files.card() : ''}
    ${UI.card('Online account', `<p>${U.esc(Sync.LABEL[Sync.status])}${Sync.member ? ` · ${U.esc(Sync.unitName)}` : ''}</p><p><a class="btn primary" href="#/account">${Sync.member ? 'Account & members' : 'Sign in'}</a></p>`)}
    ${UI.card('Your data', `<p>${Sync.member ? 'Your platoon is saved online and on this device.' : 'Everything is saved on this device right now.'} Back it up, move it to another device, or start fresh.</p>
      <p><button class="btn" data-act="export">Download a backup (.json)</button>
      <label class="btn">Restore from backup<input type="file" accept=".json,application/json" data-act="import" hidden></label>
      ${can ? '<button class="btn danger" data-act="resetSample">Reload sample data</button><button class="btn danger" data-act="startFresh">Start fresh (empty platoon)</button>' : ''}</p>
      <p class="note">All names, phone numbers and serial numbers in the sample are made up. Before you type real Soldier information, check your unit's rules on personal info (PII). Never store SSNs or medical diagnoses here.</p>`)}
    ${UI.card('Coming next', `<ul><li><b>AI assistant (version 2):</b> ask things like "who's overdue on PHA?" or "draft the CONOP for January drill".</li></ul>`)}`;
} };
Object.assign(ACTS, {
  ri: el => { const it = Store.get().readinessItems[+el.dataset.i], f = el.dataset.f; it[f] = f === 'nd' ? (el.checked ? 1 : 0) : ['days', 'warn'].includes(f) ? Number(el.value) : el.value; Store.save(); UI.toast('Saved'); },
  riAdd: () => { Store.get().readinessItems.push({ k: 'x' + U.uid(), l: 'New item', g: 'Training', days: 365, warn: 30, nd: 0 }); Store.save(); App.render(); },
  riDel: el => { const S = Store.get(); if (!confirm(`Remove "${S.readinessItems[+el.dataset.i].l}"? Its dates stay in backups but stop showing.`)) return; S.readinessItems.splice(+el.dataset.i, 1); Store.save(); App.render(); },
  ac: el => { Store.get().awayCodes[+el.dataset.i][el.dataset.f] = el.dataset.f === 'c' ? el.value.toUpperCase().trim() : el.value; Store.save(); UI.toast('Saved'); },
  acAdd: () => { Store.get().awayCodes.push({ c: 'NEW', l: 'New code' }); Store.save(); App.render(); },
  acDel: el => { Store.get().awayCodes.splice(+el.dataset.i, 1); Store.save(); App.render(); },
  export: () => {
    const blob = new Blob([JSON.stringify(Store.get(), null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `plbook-backup-${U.today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  import: el => {
    const f = el.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { if (!confirm('Replace everything on this device with the backup?')) return; Store.replace(JSON.parse(r.result)); App.chrome(); App.render(); UI.toast('Backup restored'); } catch (err) { alert('That file is not a PL Book backup.'); } };
    r.readAsText(f);
  },
  resetSample: () => { if (!confirm(`Replace everything with the sample platoon?${Sync.member ? ' This also replaces it for everyone online.' : ''}`)) return; Store.reset(); App.chrome(); App.render(); UI.toast('Sample data loaded'); },
  startFresh: el => {
    if (el !== true && !confirm(`Start an empty platoon? Settings, the 90-day plan and document templates are kept.${Sync.member ? ' This also empties it for everyone online.' : ''} Download a backup first if you need this data.`)) return;
    const S = Store.get();
    for (const k of ['soldiers', 'counselings', 'evals', 'awards', 'promotions', 'profiles', 'absences', 'rst', 't2tTasks', 'dutyLog', 'orders', 'taskings', 'tasks', 'vehicles', 'faults', 'services', 'items', 'nco', 'quickwins']) S[k] = [];
    Object.assign(S, { readiness: {}, attendance: {}, t2tCells: {}, atStatus: {}, recall: { started: '', reached: {} } });
    S.plan90.forEach(p => { p.status = 'Not started'; p.done = ''; });
    S.packing.forEach(p => { p.done = false; });
    Object.assign(S.meta, { unit: 'My platoon', pl: '', psg: '', planStart: U.today(), role: 'PL' });
    Store.save(); App.chrome(); location.hash = '#/roster'; App.render(); UI.toast('Empty platoon ready. Start with the roster.');
  },
});
