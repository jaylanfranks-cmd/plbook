'use strict';
/* Fillable DA form worksheets. Each one has the official form's blocks, fills itself from the app,
   saves as you type, prints clean, and the assistant can draft it. Copy onto the current official form to sign. */
const Forms = (() => {
  const PL = () => { const S = Store.get(), p = S.soldiers.find(x => x.position === 'Platoon leader'); return p ? `${p.rank} ${p.first} ${p.last}, Platoon Leader` : 'Platoon Leader'; };
  const nm = s => s ? `${s.last}, ${s.first}` : '';
  const unit = () => Store.get().meta.unit;

  // rough hazards by keyword for the risk worksheet; the leader edits them
  const HAZ = [
    [/range|live|qual|weapon|m4|m17|fire/i, 'Negligent discharge / range injury', 'Range safety brief, OIC/RSO on the line, clearing barrels, lane safeties, eye and ear protection', 'DA PAM 385-63'],
    [/heat|summer|ruck|march|pt|aft|run|june|july|august|at\b/i, 'Heat injury', 'Work/rest and water per TB MED 507, track WBGT, buddy checks, CLS and water on site', 'TB MED 507'],
    [/cold|winter|snow|january|february|december/i, 'Cold-weather injury', 'Layered uniform, warming area, buddy checks, limit exposure', 'TB MED 508'],
    [/vehicle|convoy|mounted|drive|hmmwv|motor|pmcs|dispatch/i, 'Vehicle accident / rollover', 'Licensed drivers only, ground guides, seat belts, convoy brief, rollover drills', 'AR 600-55'],
    [/cdo|civil|riot|crowd|baton|shield/i, 'Injury in CDO formations', 'Protective gear, controlled pace, trained role-players, OIC watching contact', 'ATP 3-39.33'],
    [/oc|taser|spray/i, 'Injury from nonlethal exposure', 'Certified instructor, decon station, medical screening, CLS on site', 'AR 190-14'],
    [/night|dark|nvg|nod/i, 'Reduced visibility', 'Chem lights / IR markers, walk the site in daylight, accountability checks', 'ATP 5-19'],
    [/water|river|lake|boat/i, 'Drowning', 'Water safety plan, flotation, swim test, safety boat', 'ATP 5-19'],
  ];
  const ALWAYS = [['Long drive home after drill (POV accident)', 'Release with rest, buddy drivers, no driving after 0000 without sleep, leaders check plans', 'ATP 5-19'],
    ['Slips, trips and falls', 'Site walk-through, lighting, clear walkways', 'ATP 5-19']];

  const F = {
    DA4856: { name: 'DA Form 4856', title: 'Developmental Counseling Form', ref: 'ATP 6-22.1', who: 1, parts: [
      ['Part I · Administrative data', [['name', 'Name (last, first, MI)'], ['rank', 'Rank / grade'], ['date', 'Date of counseling', 'date'], ['org', 'Organization'], ['counselor', 'Name and title of counselor']]],
      ['Part II · Background information', [['purpose', 'Purpose of counseling', 'ta']]],
      ['Part III · Summary of counseling', [['key', 'Key points of discussion', 'ta8'], ['other', 'Other instructions', 'ta']]],
      ['Part IV · Plan of action', [['plan', 'Plan of action', 'ta6'], ['agree', 'Individual counseled', 'sel', ['', 'I agree', 'I disagree']], ['remarks', 'Individual counseled remarks', 'ta'], ['leader', 'Leader responsibilities', 'ta']]],
      ['Assessment of the plan of action', [['assess', 'Assessment', 'ta'], ['assessDate', 'Date of assessment', 'date']]]],
      fill: (s, x) => {
        const c = x.counselingId && Store.get().counselings.find(r => r.id === x.counselingId);
        return { name: nm(s), rank: s && s.rank, date: (c && c.date) || U.today(), org: unit(), counselor: PL(),
          purpose: x.purpose || (c ? `${c.type} counseling` : ''), key: c ? c.points : '', assessDate: c ? c.followUp : '' };
      } },
    DA31: { name: 'DA Form 31', title: 'Request and Authority for Leave', ref: 'AR 600-8-10', who: 1, parts: [
      ['Soldier', [['name', 'Name (last, first, MI)'], ['rank', 'Rank'], ['date', 'Date of request', 'date'], ['org', 'Organization / station'], ['address', 'Leave address and phone', 'ta']]],
      ['Leave', [['type', 'Type of leave', 'sel', ['', 'Ordinary', 'Emergency', 'Permissive TDY', 'Other']], ['days', 'Number of days', 'num'], ['from', 'From', 'date'], ['to', 'To', 'date'], ['notes', 'Remarks', 'ta']]],
      ['Approval', [['sup', 'Supervisor recommendation', 'sel', ['', 'Approve', 'Disapprove']], ['approver', 'Approving authority (name, title)']]]],
      fill: s => { const a = s && Store.get().absences.filter(x => x.soldierId === s.id && x.code === 'LV' && x.end >= U.today()).sort((p, q) => p.start.localeCompare(q.start))[0];
        return { name: nm(s), rank: s && s.rank, date: U.today(), org: unit(), type: 'Ordinary', from: a ? a.start : '', to: a ? a.end : '', days: a ? U.diff(a.start, a.end) + 1 : '' }; } },
    DA2062: { name: 'DA Form 2062', title: 'Hand Receipt / Annex Number', ref: 'AR 735-5', who: 1, parts: [
      ['Header', [['from', 'From'], ['to', 'To'], ['hrn', 'Hand receipt number'], ['date', 'Date', 'date']]],
      ['Items', [['rows', 'Items', 'rows', ['Stock number', 'Item description', 'Serial #', 'U/I', 'Qty']]]]],
      fill: s => ({ from: PL(), to: s ? `${s.rank} ${s.first} ${s.last}` : '', date: U.today(),
        rows: s ? Store.get().items.filter(i => i.soldierId === s.id).map(i => ['', `${i.cat}: ${i.nomen}`, i.serial || '', 'EA', '1']) : [] }) },
    DD2977: { name: 'DD Form 2977', title: 'Deliberate Risk Assessment Worksheet', ref: 'ATP 5-19', who: 0, parts: [
      ['Mission', [['mission', 'Mission / task description', 'ta'], ['date', 'Date prepared', 'date'], ['from', 'Event begins', 'date'], ['to', 'Event ends', 'date'], ['by', 'Prepared by (name, rank, duty title)']]],
      ['Hazards and controls', [['rows', 'Hazards', 'rows', ['Subtask / step', 'Hazard', 'Initial risk', 'Control', 'Residual risk', 'Ref']]]],
      ['Overall', [['overall', 'Overall residual risk', 'sel', ['', 'Low', 'Medium', 'High', 'Extremely high']], ['supervise', 'Supervision plan / who checks controls', 'ta'], ['approver', 'Approval authority (name, rank, duty title)']]]],
      fill: (s, x) => {
        const text = x.event || '';
        const rows = HAZ.filter(h => h[0].test(text)).map(h => [text.split(/[,.;]/)[0].slice(0, 40), h[1], 'Medium', h[2], 'Low', h[3]]);
        for (const a of ALWAYS) rows.push(['All', a[0], 'Medium', a[1], 'Low', a[2]]);
        return { mission: text, date: U.today(), from: x.start || '', to: x.end || '', by: PL(), rows, overall: 'Low' };
      } },
    DA638: { name: 'DA Form 638', title: 'Recommendation for Award', ref: 'AR 600-8-22', who: 1, parts: [
      ['Soldier', [['name', 'Name (last, first, MI)'], ['rank', 'Rank'], ['org', 'Organization'], ['award', 'Award recommended', 'sel', ['', 'AAM', 'ARCOM', 'MSM', 'Other']], ['reason', 'Reason', 'sel', ['', 'Achievement', 'Service', 'Permanent change of station', 'Retirement', 'Other']], ['from', 'Period from', 'date'], ['to', 'Period to', 'date']]],
      ['Achievements', [['a1', 'Achievement 1 (bullet)', 'ta'], ['a2', 'Achievement 2 (bullet)', 'ta'], ['a3', 'Achievement 3 (bullet)', 'ta'], ['citation', 'Proposed citation', 'ta6']]],
      ['Recommender', [['recommender', 'Recommended by (name, rank, title)'], ['date', 'Date', 'date']]]],
      fill: (s, x) => { const a = x.awardId && Store.get().awards.find(r => r.id === x.awardId);
        return { name: nm(s), rank: s && s.rank, org: unit(), recommender: PL(), date: U.today(), award: a ? a.award || a.type || '' : '', reason: a ? a.reason || '' : '' }; } },
  };
  const list = () => Object.entries(F).map(([k, f]) => ({ k, ...f }));
  const fieldsOf = k => F[k].parts.flatMap(p => p[1]);

  function create(form, sid, extra = {}) {
    const S = Store.get(), s = sid ? Store.soldier(sid) : null;
    const rec = { id: U.uid(), form, soldierId: sid || '', squad: Store.mySquad() || '', date: U.today(),
      title: `${F[form].name}${s ? ' · ' + Store.short(sid) : extra.event ? ' · ' + extra.event.slice(0, 40) : ''}`, f: F[form].fill(s, extra) };
    if (!Store.canEdit(rec, SC.forms)) { UI.toast('Your role can only make forms for your own squad.'); return null; }
    S.forms.push(rec); Store.save(); return rec;
  }
  /* the assistant hands us {form, soldier, fields}; we make the record and open it */
  function fromAI(o) {
    const k = String(o.form || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (!F[k]) return UI.toast(`I don't have a worksheet for ${o.form} yet.`);
    const S = Store.get(), q = String(o.soldier || '').toLowerCase();
    const s = q ? S.soldiers.find(x => q.includes(x.last.toLowerCase()) && Store.seesSquad(x.squad)) : null;
    const rec = create(k, s ? s.id : '', { event: o.fields && o.fields.mission });
    if (!rec) return;
    const ok = new Set(fieldsOf(k).map(f => f[0]));
    for (const [key, v] of Object.entries(o.fields || {})) if (ok.has(key)) rec.f[key] = key === 'rows' && Array.isArray(v) ? v.map(r => (Array.isArray(r) ? r : Object.values(r)).map(String)) : String(v ?? '');
    Store.save(); location.hash = `#/form/${rec.id}`;
  }

  /* ---------- pages ---------- */
  const soldierOpts = (sel = '') => `<option value="">Pick a Soldier…</option>${Store.soldiers().map(s => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${U.esc(Store.label(s.id))} · ${U.esc(s.squad)}</option>`).join('')}`;

  V.forms = { t: 'DA forms', r() {
    const S = Store.get(), mine = S.forms.filter(r => Store.canSee(r, SC.forms)).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    return `${UI.head('DA forms', 'Pick a form and a Soldier. It fills in what the app already knows; you finish it, print it, or let the assistant draft it.')}
      <div class="formpick">${list().map(f => `<form class="fcard" data-submit="formStart" data-form="${f.k}">
        <b>${U.esc(f.name)}</b><span>${U.esc(f.title)}</span>
        ${f.who ? `<select name="sid" aria-label="Soldier" required>${soldierOpts()}</select>` : '<input name="event" placeholder="What is the event? (e.g. M4 qual range)">'}
        <button class="btn primary small" type="submit">Start</button></form>`).join('')}</div>
      ${UI.card(`Saved forms <small class="muted">(${mine.length})</small>`, UI.table('formsList', mine, [
        { l: 'Form', v: r => F[r.form] ? F[r.form].name : r.form }, { l: 'For', v: r => r.title }, { l: 'Started', v: r => r.date, h: r => U.fmt(r.date) }],
        { rowAttr: r => `data-act="go" data-href="#/form/${r.id}"`, empty: 'No forms yet. Start one above.' }))}
      <p class="muted small">These are worksheets with the official blocks. Copy onto the current form from armypubs.army.mil (or IPPS-A / GCSS where your unit does it) before anyone signs. Never type SSNs or medical details here.</p>`;
  } };

  function input(k, f, v, dis) {
    const [key, label, t, o] = f, id = `ff-${key}`, d = dis ? ' disabled' : '';
    const a = `id="${id}" data-act="formField" data-live="1" data-k="${key}" data-rec="${k}"${d}`;
    if (t === 'rows') {
      const rows = Array.isArray(v) ? v : [];
      return `<div class="frows wide"><table class="tbl formtbl"><thead><tr>${o.map(c => `<th>${U.esc(c)}</th>`).join('')}<th></th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr>${o.map((c, j) => `<td><input value="${U.esc(r[j] || '')}" data-act="formCell" data-live="1" data-rec="${k}" data-i="${i}" data-j="${j}" aria-label="${U.esc(c)} row ${i + 1}"${d}></td>`).join('')}
          <td>${dis ? '' : `<button class="x" data-act="formRowDel" data-rec="${k}" data-i="${i}" aria-label="Remove row">×</button>`}</td></tr>`).join('')}</tbody></table>
        ${dis ? '' : `<button class="btn small" data-act="formRowAdd" data-rec="${k}" data-n="${o.length}">+ Row</button>`}</div>`;
    }
    let el;
    if (t === 'sel') el = `<select ${a}>${o.map(x => `<option${x === v ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select>`;
    else if (t && t.startsWith('ta')) el = `<textarea rows="${+t.slice(2) || 3}" ${a}>${U.esc(v)}</textarea>`;
    else el = `<input type="${t === 'date' ? 'date' : t === 'num' ? 'number' : 'text'}" value="${U.esc(v)}" ${a}>`;
    return `<label class="${t && t.startsWith('ta') ? 'wide' : ''}"><span>${U.esc(label)}</span>${el}</label>`;
  }

  V.form = { t: 'DA form', g: 'Plan', r(id) {
    const S = Store.get(), r = S.forms.find(x => x.id === id);
    if (!r || !Store.canSee(r, SC.forms)) return `<div class="card"><p>That form is gone or not in your squad.</p><a href="#/forms">All forms</a></div>`;
    const f = F[r.form], can = Store.canEdit(r, SC.forms);
    return `<div class="noprint">${UI.head(U.esc(f.name), `${U.esc(f.title)} · fills from the app, saves as you type`,
      `<a class="btn" href="#/forms">All forms</a>${typeof Ask !== 'undefined' && can ? `<button class="btn" data-act="formAsk" data-id="${r.id}">Draft with AI</button>` : ''}
       <button class="btn" data-act="refShow" data-pub="${U.esc(f.ref)}">${U.esc(f.ref)}</button><button class="btn primary" data-act="print">Print</button>`)}</div>
      <article class="daform">
        <header><div><b>${U.esc(f.name.toUpperCase())}</b><span>${U.esc(f.title.toUpperCase())}</span></div><small>Worksheet · ${U.esc(unit())}</small></header>
        ${f.parts.map(([h, fl]) => `<section><h4>${U.esc(h)}</h4><div class="fgrid">${fl.map(x => input(r.id, x, r.f[x[0]] ?? '', !can)).join('')}</div></section>`).join('')}
        <footer>Prepared in PL Book. Transfer to the current official ${U.esc(f.name)} before signing.</footer>
      </article>
      <div class="factions noprint">${can ? `<button class="btn danger" data-act="formDel" data-id="${r.id}">Delete form</button>` : ''}
        <a class="btn" href="${Refs ? Refs.link(f.name) : '#'}" target="_blank" rel="noopener">Get the official ${U.esc(f.name)}</a></div>`;
  } };

  const saveSoon = U.debounce(() => Store.save(), 500);
  const recOf = el => Store.get().forms.find(x => x.id === el.dataset.rec);
  Object.assign(ACTS, {
    formStart: form => {
      const sid = form.elements.sid ? form.elements.sid.value : '', ev = form.elements.event ? form.elements.event.value.trim() : '';
      const r = create(form.dataset.form, sid, { event: ev }); if (r) location.hash = `#/form/${r.id}`;
    },
    formNew: el => { const r = create(el.dataset.form, el.dataset.sid || '', { purpose: el.dataset.purpose, counselingId: el.dataset.cid, awardId: el.dataset.aid, event: el.dataset.event, start: el.dataset.start, end: el.dataset.end });
      if (r) { UI.close(); location.hash = `#/form/${r.id}`; } },
    formField: el => { const r = recOf(el); if (r) { r.f[el.dataset.k] = el.value; saveSoon(); } },
    formCell: el => { const r = recOf(el); if (r) { r.f.rows[+el.dataset.i][+el.dataset.j] = el.value; saveSoon(); } },
    formRowAdd: el => { const r = recOf(el); if (r) { (r.f.rows = r.f.rows || []).push(Array(+el.dataset.n).fill('')); Store.save(); App.render(); } },
    formRowDel: el => { const r = recOf(el); if (r) { r.f.rows.splice(+el.dataset.i, 1); Store.save(); App.render(); } },
    formDel: el => { if (!confirm('Delete this form? This cannot be undone.')) return; const S = Store.get(); S.forms = S.forms.filter(x => x.id !== el.dataset.id); Store.save(); location.hash = '#/forms'; },
    formAsk: el => { const r = Store.get().forms.find(x => x.id === el.dataset.id); if (!r) return;
      Ask.open(`Draft the empty blocks of this ${F[r.form].name} (${F[r.form].title}). What's filled so far: ${JSON.stringify(r.f).slice(0, 1500)}`, { formId: r.id }); },
  });

  return { F, list, create, fromAI, fieldsOf };
})();
