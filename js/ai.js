'use strict';
/* The assistant. With the AI connected (Gemini free tier by default, through the plbook-ai server function) it answers anything:
   regs, MP tactics, the app, your platoon, and drafts DA forms. Without it, it still answers from your data and the reference library. */
const Ask = (() => {
  const FN = 'plbook-ai';
  const msgs = [];              // {role, content, html?}
  let ctx = {}, busy = false, aiOk = null;
  const DATA_KEY = 'plbook.ai.data';
  const shareData = () => localStorage.getItem(DATA_KEY) !== 'off';
  const online = () => !!(Sync.client && Sync.session && Sync.member);

  /* ---------- what the AI knows about the platoon (only what your role can see; no phones) ---------- */
  function snapshot() {
    const S = Store.get(), T = U.today(), L = [];
    L.push(`Unit: ${S.meta.unit}. Today: ${U.fmtLong(T)}. You are talking to: ${document.getElementById('role')?.selectedOptions[0]?.text || 'Platoon leader'}.`);
    const nd = Store.nextDrill(); if (nd) L.push(`Next drill/event: ${nd.kind} ${U.fmt(nd.start)}-${U.fmt(nd.end)} at ${nd.location || '?'}; focus: ${(nd.focus || '').replace(/\s+/g, ' ')}`);
    const dr = S.drills.filter(d => d.start >= T).slice(0, 6).map(d => `${U.fmt(d.start)} ${d.kind}: ${(d.focus || '').slice(0, 80)}`); if (dr.length) L.push(`Upcoming: ${dr.join(' | ')}`);
    L.push('Soldiers (rank name | squad team | position MOS | status | overdue items | out):');
    for (const s of Store.soldiers()) {
      const red = Store.allItems().filter(it => Store.itemStatus(s.id, it).c === 'red').map(it => it.l), amb = Store.allItems().filter(it => Store.itemStatus(s.id, it).c === 'amber').map(it => it.l);
      const a = Store.awayOn(s.id, T), d = Store.deployable(s.id);
      L.push(`- ${s.rank} ${s.last}, ${s.first[0]}. | ${s.squad} ${s.team} | ${s.position || ''} ${s.mos || ''} | ${d.ok ? 'DEP' : 'NON-DEP'} | overdue: ${red.join(', ') || 'none'}${amb.length ? `; due soon: ${amb.join(', ')}` : ''}${a ? ` | OUT ${a.code} to ${U.fmt(a.end)}` : ''}${s.ets && U.daysLeft(s.ets) < 365 ? ` | ETS ${U.fmt(s.ets)}` : ''}`);
    }
    const ev = S.evals.filter(e => Store.canSee(e, SC.evals)).map(e => ({ e, c: Store.evalCalc(e) })).filter(x => x.c.c === 'red' || x.c.c === 'amber');
    if (ev.length) L.push(`Evals needing action: ${ev.map(x => `${Store.short(x.e.soldierId)} ${x.e.report} ${x.e.status} (${x.c.flag})`).join('; ')}`);
    const tk = S.tasks.filter(t => Store.canSee(t, SC.tasks)).map(t => ({ t, f: Store.taskFlag(t) })).filter(x => x.f.c === 'red' || x.f.c === 'amber');
    if (tk.length) L.push(`Tasks owed (red/amber): ${tk.map(x => `${x.t.squad} ${x.t.what} due ${U.fmt(x.t.suspense)} ${x.t.status}`).join('; ')}`);
    const nmc = S.vehicles.filter(v => Store.canSee(v, SC.vehicles) && Store.vehicleStatus(v).nmc);
    L.push(`Vehicles: ${S.vehicles.length} total, NMC: ${nmc.map(v => `${v.bumper} ${v.model || ''}`).join(', ') || 'none'}`);
    return L.join('\n').slice(0, 16000);
  }
  function system() {
    const forms = typeof Forms === 'undefined' ? '' : Forms.list().map(f => `${f.k} (${f.name}, ${f.title}): ${Forms.fieldsOf(f.k).map(x => x[2] === 'rows' ? `rows=[[${x[3].join(', ')}],...]` : x[0] + (x[2] === 'sel' ? `{${x[3].filter(Boolean).join('|')}}` : x[2] === 'date' ? '(YYYY-MM-DD)' : '')).join(', ')}`).join('\n');
    const pages = NAV.flatMap(([g, items]) => items.map(([k, l]) => `[${l}](#/${k})`)).join(', ');
    return `You are the PL Book assistant for a National Guard Military Police platoon's leaders (PL, PSG, squad leaders).
You are an expert in Army regulations and doctrine, MP tactics and operations (FM 3-39 and the ATP 3-39 series, detainee ops, civil disturbance, area/route security, police ops), Army training management (FM 7-0, 8-step model, T-weeks), National Guard drill rules (IDT, MUTA, RST, AT, state active duty vs Title 32 vs Title 10), maintenance (PMCS, 5988-E, services), counseling, evals, awards and property. You also know every page of this app.

How to answer:
- They read on a phone between tasks. Lead with the answer in one or two lines, then short bullets. No filler.
- Cite the publication for any reg or doctrine claim (e.g. "AR 600-8-22"). Only give chapter/paragraph numbers you are sure of. If unsure of a number or the current edition, say "verify on armypubs.army.mil".
- Say when unit SOP, the commander, the state (for state duty), or the RUF card decides instead of doctrine.
- Unclassified only. Never ask for or repeat SSNs, DoD ID numbers or medical diagnoses.
- Use the platoon data below for people and status questions; never invent Soldiers or dates.
- Link app pages like this: ${pages}.
- To fill a form, write one short line, then a fenced block with language plbook-form containing JSON: {"form":"DA4856","soldier":"SPC Tate","fields":{...}}. Use only these keys:
${forms}
- For training events, give the task(s), the references (with pub numbers), a risk/safety note, and a quick crawl-walk-run or timeline when it helps.

Reference library you can rely on (titles are current as best known; tell them to verify editions):
${Refs.all.map(r => `${r.pub}: ${r.title}`).join('\n')}

${shareData() ? `Platoon data (only what this user's role can see):\n${snapshot()}` : 'The user has turned off sharing platoon data with the AI. Answer generally and point them to the right app page.'}`;
  }

  /* ---------- answers without the AI: your data + the reference library ---------- */
  function local(q) {
    const S = Store.get(), T = U.today(), t = q.toLowerCase(), out = [];
    const wb = w => new RegExp(`(^|[^a-z])${w.toLowerCase().replace(/[^a-z0-9]+/g, '.?')}($|[^a-z])`).test(t);
    const item = Store.allItems().find(it => wb(it.l) || wb(it.k));
    const formM = t.match(/\b(?:da|dd)?\s*(?:form\s*)?(4856|31|2062|2977|638)\b/);
    if (/add (a |new )?soldier|new soldier|in-?process/.test(t)) return 'Tap below and I will ask you a few plain questions.\n\n[Add a Soldier](#/addsoldier)';
    if (formM && typeof Forms !== 'undefined') {
      const k = (formM[1] === '2977' ? 'DD' : 'DA') + formM[1], s = Store.soldiers().find(x => t.includes(x.last.toLowerCase()));
      return `Here is a ${Forms.F[k].name} ${s ? `for ${Store.short(s.id)} ` : ''}filled from the app. Finish the blanks there.\n\n\`\`\`plbook-form\n${JSON.stringify({ form: k, soldier: s ? Store.short(s.id) : '', fields: {} })}\n\`\`\``;
    }
    if (item && /overdue|due|missing|who|need/.test(t)) {
      const rows = Store.soldiers().map(s => ({ s, st: Store.itemStatus(s.id, item) })).filter(x => ['red', 'amber', 'gray'].includes(x.st.c));
      if (!rows.length) return `Everyone you can see is current on **${item.l}**.`;
      const g = c => rows.filter(x => x.st.c === c).map(x => Store.short(x.s.id));
      return `**${item.l}**\n- Overdue (${g('red').length}): ${g('red').join(', ') || 'none'}\n- Due soon (${g('amber').length}): ${g('amber').join(', ') || 'none'}\n- No date (${g('gray').length}): ${g('gray').join(', ') || 'none'}\n\n[Open readiness](#/readiness)`;
    }
    if (/overdue|non-?dep|deployable|readiness/.test(t)) {
      const nd = Store.soldiers().filter(s => !Store.deployable(s.id).ok);
      return `**${nd.length} non-deployable:** ${nd.map(s => `${Store.short(s.id)} (${Store.deployable(s.id).reasons.join(', ')})`).join('; ') || 'none'}\n\n[Open readiness](#/readiness)`;
    }
    if (/\bout\b|away|leave|missing drill|who.?s gone/.test(t)) {
      const o = Store.soldiers().map(s => ({ s, a: Store.awayOn(s.id, T) })).filter(x => x.a);
      return `**Out today (${o.length}):** ${o.map(x => `${Store.short(x.s.id)} ${x.a.code} to ${U.fmt(x.a.end)}`).join('; ') || 'nobody'}\n\n[Who's out](#/out)`;
    }
    if (/next drill|when.*drill|drill weekend|\bat\b.*when/.test(t)) {
      const d = Store.nextDrill(); return d ? `**Next: ${d.kind} ${U.fmtLong(d.start)} to ${U.fmtLong(d.end)}** at ${d.location || 'the armory'}.\nFocus: ${d.focus || 'not set'}\n\n[Drill schedule](#/drills)` : 'No drill on the calendar. [Add one](#/drills)';
    }
    if (/combat power|fmc|nmc|vehicle|truck|deadline/.test(t)) {
      const n = S.vehicles.filter(v => Store.vehicleStatus(v).nmc);
      return `**${S.vehicles.length - n.length}/${S.vehicles.length} FMC.** NMC: ${n.map(v => v.bumper).join(', ') || 'none'}\n\n[Maintenance meeting](#/maint)`;
    }
    if (/counsel/.test(t)) {
      const late = Store.soldiers().filter(s => ['red', 'gray'].includes(Store.itemStatus(s.id, Store.allItems().find(i => i.k === 'counsel')).c));
      return `**Counseling late or never done (${late.length}):** ${late.map(s => Store.short(s.id)).join(', ') || 'none'}\n\n[Counseling](#/counseling) · Say "DA 4856 for SPC Name" and I'll start the form.`;
    }
    const refs = Refs.match(q, 5);
    if (refs.length) out.push(`**References that fit:**\n${refs.map(r => `- **${r.pub}**, ${r.title}: ${r.what}`).join('\n')}\n\nCheck the current edition on armypubs before you brief from it.`);
    out.push(online() ? '' : `_For open questions (regs, tactics, writing), the AI needs to be connected: Settings > AI assistant._`);
    if (!refs.length) out.unshift("I can answer that once the AI is connected. Offline I know your platoon's data and the reference library: try \"who's overdue on PHA\", \"who's out\", \"refs for a CDO lane\" or \"DA 4856 for SPC Tate\".");
    return out.filter(Boolean).join('\n\n');
  }

  /* ---------- talking to the AI ---------- */
  async function remote() {
    const { data, error } = await Sync.client.functions.invoke(FN, { body: { system: system(), messages: msgs.filter(m => !m.local).map(m => ({ role: m.role, content: m.content })) } });
    if (error) {
      let m = error.message || String(error);
      try { const j = await error.context.json(); if (j && j.error) m = j.error; } catch (e) { /* not JSON */ }
      if (/not found|404|Failed to send/i.test(m)) m = 'The AI server function is not set up yet (Settings > AI assistant).';
      throw new Error(m);
    }
    if (data && data.error) throw new Error(data.error);
    return (data && data.reply) || '(no answer)';
  }

  async function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    msgs.push({ role: 'user', content: text });
    busy = true; draw();
    let ans, isLocal = false;
    if (online() && aiOk !== false) {
      try { ans = await remote(); aiOk = true; } catch (e) { ans = `${local(text)}\n\n_AI not reached: ${e.message}_`; isLocal = true; if (/not set up|not set yet/.test(e.message)) aiOk = false; }
    } else { ans = local(text); isLocal = true; }
    msgs.push({ role: 'assistant', content: ans, local: isLocal });
    busy = false; draw();
  }

  /* ---------- drawing ---------- */
  const pending = [];
  function md(s) {
    const blocks = [];
    s = String(s).replace(/```plbook-form\s*([\s\S]*?)```/g, (_, j) => { try { const o = JSON.parse(j); pending.push(o); blocks.push(`<button class="btn primary small" data-act="askForm" data-i="${pending.length - 1}">Open ${U.esc(o.form)}${o.soldier ? ' · ' + U.esc(o.soldier) : ''}</button>`); } catch (e) { blocks.push('<span class="muted">(form data could not be read)</span>'); } return `\u0000${blocks.length - 1}\u0000`; });
    let h = U.esc(s)
      .replace(/```[\w-]*\n?([\s\S]*?)```/g, '<pre>$1</pre>')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\W)_(.+?)_(?=\W|$)/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\((#\/[\w/-]*)\)/g, '<a href="$2" data-act="askNav">$1</a>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    h = h.split('\n').reduce((acc, line) => {
      const li = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
      if (li) { if (!acc.inList) { acc.out.push('<ul>'); acc.inList = true; } acc.out.push(`<li>${li[1]}</li>`); }
      else { if (acc.inList) { acc.out.push('</ul>'); acc.inList = false; } acc.out.push(line.trim() ? `<p>${line}</p>` : ''); }
      return acc;
    }, { out: [], inList: false });
    if (h.inList) h.out.push('</ul>');
    return h.out.join('').replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i]);
  }
  const SUGGEST = ["Who's overdue on PHA?", 'Refs and risks for a CDO lane at drill', 'Plan a 2-day drill on TCP operations', 'DA 4856 for an initial counseling', 'What does a new PL owe the commander in week 1?'];

  function draw() {
    const box = document.getElementById('ask'); if (!box || box.hidden) return;
    pending.length = 0;
    const log = box.querySelector('.asklog');
    log.innerHTML = msgs.length ? msgs.map(m => `<div class="msg ${m.role}">${m.role === 'user' ? U.esc(m.content) : md(m.content)}</div>`).join('') + (busy ? '<div class="msg assistant typing"><i></i><i></i><i></i></div>' : '')
      : `<div class="askhello"><b>Ask about regs, MP tactics, your platoon or this app.</b><p class="muted small">${online() ? (aiOk === false ? 'AI not set up yet: answering from your data and the reference library.' : 'Connected.') : 'Offline mode: answers from your data and the reference library. Sign in and connect the AI for everything else.'}</p>
        <div class="chips">${SUGGEST.map(s => `<button class="chip" data-act="askSay" data-q="${U.esc(s)}">${U.esc(s)}</button>`).join('')}</div></div>`;
    log.scrollTop = log.scrollHeight;
    box.querySelector('button[type=submit]').disabled = busy;
  }
  function open(q, c = {}) {
    ctx = c;
    let box = document.getElementById('ask');
    if (!box) {
      box = document.createElement('aside'); box.id = 'ask'; box.setAttribute('aria-label', 'Assistant');
      box.innerHTML = `<header><b>Assistant</b><span class="muted small">${shareData() ? 'sees your platoon data' : 'platoon data off'}</span><button class="x" data-act="askNew" title="New chat" aria-label="New chat">↺</button><button class="x" data-act="askClose" aria-label="Close">×</button></header>
        <div class="asklog"></div>
        <form class="askbar" data-submit="askSend"><textarea name="q" rows="1" placeholder="Ask anything…" aria-label="Question"></textarea><button class="btn primary" type="submit">Ask</button></form>
        <p class="tiny muted askfoot">AI can be wrong. Check regs on armypubs before you act on them. Fake data only until your unit OKs real PII.</p>`;
      document.body.appendChild(box);
      box.querySelector('textarea').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACTS.askSend(e.target.form); } });
    }
    box.hidden = false; document.body.classList.add('ask-open'); draw();
    const ta = box.querySelector('textarea');
    if (q) send(q); else if (matchMedia('(pointer:fine)').matches) ta.focus();
  }
  const close = () => { const b = document.getElementById('ask'); if (b) b.hidden = true; document.body.classList.remove('ask-open'); };

  function card() {
    const st = !Sync.enabled ? 'Online sync is off in this copy.' : !Sync.session ? 'Sign in first (Account), then connect the AI.' : !Sync.member ? 'Create or join your platoon first.' : aiOk === true ? 'Connected and answering.' : aiOk === false ? 'Signed in, but the server function or key is missing.' : 'Signed in. Tap Test to check the AI.';
    return UI.card('AI assistant', `<p>${U.esc(st)} Until it's connected, the assistant still answers from your platoon data and the reference library.</p>
      <label class="chkline"><input type="checkbox" data-act="askData"${shareData() ? ' checked' : ''}> <span>Send platoon data (names, readiness, status; never phone numbers) with questions. Turn off before real PII unless your unit has approved this AI.</span></label>
      <details><summary><b>One-time setup (about 10 minutes, PL only)</b></summary><ol class="small">
        <li>Get a free Gemini API key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> (Google account; free tier, daily limits). Google may use free-tier questions to improve its products, so keep platoon data off once real names are in.</li>
        <li>In your Supabase project: <b>Edge Functions</b> > <b>Deploy a new function</b> > <b>Via editor</b>. Name it <code>plbook-ai</code>, paste the code from
          <a href="https://github.com/jaylanfranks-cmd/plbook/blob/main/supabase/functions/plbook-ai/index.ts" target="_blank" rel="noopener">supabase/functions/plbook-ai/index.ts</a>, and Deploy.</li>
        <li><b>Edge Functions</b> > <b>Secrets</b>: add <code>AI_API_KEY</code> (your key: you type it there yourself; it never goes in the app),
          <code>AI_BASE_URL</code> = <code>https://generativelanguage.googleapis.com/v1beta/openai</code>, <code>AI_MODEL</code> = <code>gemini-3.8-flash</code>, <code>AI_REASONING</code> = <code>low</code>.</li>
        <li>Come back here and tap Test.</li></ol></details>
      <p><button class="btn" data-act="askTest"${online() ? '' : ' disabled'}>Test</button> <button class="btn primary" data-act="askOpen">Open the assistant</button></p>`);
  }

  Object.assign(ACTS, {
    askOpen: () => open(),
    askClose: close,
    askNew: () => { msgs.length = 0; pending.length = 0; draw(); },
    askSay: el => send(el.dataset.q),
    askSend: f => { const ta = f.elements.q; const v = ta.value; ta.value = ''; send(v); },
    askNav: () => { if (matchMedia('(max-width: 760px)').matches) close(); },
    askForm: el => {
      const o = pending[+el.dataset.i]; if (!o) return;
      const rec = ctx.formId && Store.get().forms.find(x => x.id === ctx.formId);
      if (rec && Forms.F[rec.form] && String(o.form).replace(/\W/g, '').toUpperCase() === rec.form) {
        const keys = new Set(Forms.fieldsOf(rec.form).map(f => f[0]));
        for (const [k, v] of Object.entries(o.fields || {})) if (keys.has(k) && v !== '' && v != null) rec.f[k] = k === 'rows' && Array.isArray(v) ? v.map(r => (Array.isArray(r) ? r : Object.values(r)).map(String)) : String(v);
        Store.save(); location.hash = `#/form/${rec.id}`; App.render(); UI.toast('Draft added to the form');
      } else Forms.fromAI(o);
      if (matchMedia('(max-width: 760px)').matches) close();
    },
    askData: el => { localStorage.setItem(DATA_KEY, el.checked ? 'on' : 'off'); UI.toast(el.checked ? 'Platoon data will be sent with questions' : 'Platoon data stays on this device'); },
    askTest: async () => { aiOk = null; UI.toast('Testing…'); try { const r = await Sync.client.functions.invoke(FN, { body: { system: 'Reply with the single word: ready', messages: [{ role: 'user', content: 'test' }] } });
      if (r.error) { let m = r.error.message; try { const j = await r.error.context.json(); m = j.error || m; } catch (e) { /* plain */ } throw new Error(m); }
      if (r.data && r.data.error) throw new Error(r.data.error); aiOk = true; UI.toast('AI connected'); } catch (e) { aiOk = false; UI.toast(`Not yet: ${e.message}`.slice(0, 140)); } App.render(); },
  });
  return { open, close, send, card, local, system, snapshot };
})();
