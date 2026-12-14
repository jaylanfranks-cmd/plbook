'use strict';
/* Reference library: which TM / FM / ATP / AR / form fits a training event. Powers the pop-up on event forms
   and gives the AI assistant its reading list. Pub numbers change: every card says to check the current edition. */
const Refs = (() => {
  const STOP = new Set(['of', 'for', 'the', 'and', 'to', 'a', 'an', 'in', 'on']);
  // [pub, title, what it's for, keywords]
  const R = [
    ['FM 7-0', 'Training', 'How to plan, prepare, execute and assess training (the 8-step model, T-weeks, AARs).', 'train training plan meeting schedule aar after action review crawl walk run t-week event drill weekend lane'],
    ['AR 350-1', 'Army Training and Leader Development', 'Mandatory training list and how often (SHARP, EO, cyber, etc.).', 'mandatory annual sharp eo equal opportunity cyber ace suicide threat awareness briefing classes'],
    ['NGR 350-1', 'Army National Guard Training', 'Guard training rules: IDT, MUTAs, RST, AT.', 'drill idt muta rst rescheduled annual training guard weekend'],
    ['AR 135-91', 'Participation Requirements and Enforcement', 'Unexcused absences, unsatisfactory participation, make-up training.', 'attendance absence unexcused unsat unsatisfactory participation rst make-up'],
    ['STP 21-1-SMCT', "Soldier's Manual of Common Tasks (Warrior Skills Level 1)", 'Task, conditions and standards for common Soldier tasks.', 'common task warrior skill individual task standards evaluate go no-go sergeants time'],
    ['ATP 5-19', 'Risk Management', 'The 5-step risk process behind every event. Pair it with DD Form 2977.', 'risk safety hazard control deliberate risk assessment dd 2977 crm range convoy night water cold heat live fire'],
    ['AR 385-10', 'The Army Safety Program', 'Unit safety program and accident reporting.', 'safety accident mishap report'],
    ['DA PAM 385-63', 'Range Safety', 'Range setup, surface danger zones, range officer and RSO duties.', 'range live fire qualification qual sdz rso oic ammunition ammo firing'],
    ['TC 3-20.40', 'Training and Qualification, Individual Weapons', 'Zero, practice and qualification tables for M4/M17 and other individual weapons.', 'weapon weapons qual qualification m4 m17 rifle pistol carbine marksmanship zero range pmi emi'],
    ['TM 9-1005-319-10', 'Operator Manual, M16/M4 series rifles', 'Operator PMCS, clearing, cleaning and troubleshooting.', 'm4 m16 rifle weapon cleaning pmcs clear malfunction armory maintenance'],
    ['AR 190-11', 'Physical Security of Arms, Ammunition and Explosives', 'Arms room, keys, inventories and AA&E transport.', 'arms room armory ammo ammunition key control inventory aa&e sensitive items weapons draw'],
    ['FM 7-22', 'Holistic Health and Fitness', 'PT programs, H2F, and the fitness test events.', 'pt physical fitness aft acft h2f run ruck workout exercise'],
    ['AR 600-9', 'The Army Body Composition Program', 'Height/weight and body fat standards.', 'ht wt height weight tape body fat abcp'],
    ['TB MED 507', 'Heat Stress Control and Heat Casualty Management', 'Work/rest and water tables, heat casualty care.', 'heat summer hot water hydration ruck june july august outdoor road march'],
    ['TB MED 508', 'Prevention and Management of Cold-Weather Injuries', 'Cold-weather risk and injuries.', 'cold winter snow freezing frostbite december january february'],
    ['TC 4-02.1', 'First Aid', 'Buddy aid and combat lifesaver skills.', 'first aid cls tccc tourniquet casualty medical buddy aid lifesaver'],
    ['ATP 4-02.2', 'Medical Evacuation', 'The 9-line MEDEVAC request and evacuation planning.', '9-line nine line medevac casevac evacuation casualty'],
    ['TC 3-25.26', 'Map Reading and Land Navigation', 'Map, compass, terrain association and land nav courses.', 'land nav navigation map compass grid azimuth terrain'],
    ['ATP 6-02.53', 'Techniques for Tactical Radio Operations', 'Radio setup, procedures and PACE planning.', 'radio comms communications sincgars pace net call sign'],
    ['ATP 3-11.32', 'CBRN Passive Defense (multi-service)', 'Masks, MOPP levels, detection and decon.', 'cbrn mask mopp gas chamber chemical decon nbc'],
    ['AR 750-1', 'Army Materiel Maintenance Policy', 'Maintenance policy and command maintenance.', 'maintenance command maintenance motor pool vehicle services policy'],
    ['DA PAM 750-8', 'The Army Maintenance Management System (TAMMS)', 'Forms and records: 5988-E, dispatch, services.', 'pmcs 5988 5988-e dispatch services fault 2404 motor pool vehicle maintenance'],
    ['AR 600-55', 'Army Driver and Operator Standardization Program', 'Driver training and licensing.', 'driver license licensing operator training hmmwv vehicle drive'],
    ['TC 21-305-20', 'Manual for the Wheeled Vehicle Operator', 'Driver training program and road tests.', 'driver training wheeled vehicle hmmwv road test rollover'],
    ['ATP 4-01.45', 'Tactical Convoy Operations (multi-service)', 'Convoy planning, briefs, battle drills on the move.', 'convoy mounted movement route vehicle march serial escort'],
    ['FM 3-39', 'Military Police Operations', 'MP disciplines and how MPs support the fight.', 'mp military police operations disciplines police'],
    ['ATP 3-39.10', 'Police Operations', 'Patrols, law enforcement, traffic and desk operations.', 'police law enforcement patrol desk traffic le road'],
    ['ATP 3-39.30', 'Security and Mobility Support', 'Area and route security, checkpoints/TCPs, MSR regulation, convoy security.', 'area security route security checkpoint tcp traffic control point msr screen mobility convoy escort'],
    ['ATP 3-39.33', 'Civil Disturbances', 'Crowd control, CDO formations, nonlethal use.', 'cdo civil disturbance riot crowd control formation shield baton nonlethal oc taser asp protest unrest'],
    ['ATP 3-39.32', 'Physical Security', 'Access control, ECPs, barriers and security plans.', 'access control ecp entry control point gate barrier physical security installation'],
    ['ATP 3-39.35', 'Protective Services', 'Personal security details and VIP protection.', 'psd protective services vip escort protection detail'],
    ['ATP 3-39.11', 'Military Police Special Reaction Teams', 'SRT organization and training.', 'srt special reaction team barricade hostage'],
    ['ATP 3-39.12', 'Law Enforcement Investigations', 'Crime scenes, evidence and interviews.', 'investigation crime scene evidence interview statement'],
    ['FM 3-63', 'Detainee Operations', 'Detainee handling, the 5 S\'s and T, internment.', 'detainee epw prisoner internment cage search segregate'],
    ['AR 190-8', 'EPWs, Retained Personnel, Civilian Internees and Other Detainees', 'Legal standards for detainee treatment.', 'detainee epw prisoner treatment geneva'],
    ['AR 190-14', 'Carrying of Firearms and Use of Force for LE and Security Duties', 'Arming and use-of-force rules for law enforcement and security.', 'use of force arming firearm escalation rules for use of force ruf deadly force guard security oc taser'],
    ['CJCSI 3121.01B', 'Standing ROE / Standing RUF for US Forces', 'Federal rules of engagement and use of force. On state duty, your state RUF card governs.', 'roe ruf rules of engagement use of force domestic'],
    ['AR 190-5', 'Motor Vehicle Traffic Supervision', 'Traffic enforcement on installations.', 'traffic speed enforcement accident vehicle installation'],
    ['ATP 3-21.8', 'Infantry Platoon and Squad', 'Battle drills, patrols and squad/team movement.', 'battle drill react to contact patrol movement formation squad team lane tactics'],
    ['TC 3-21.76', 'Ranger Handbook', 'Pocket TTPs for patrols, orders and battle drills.', 'patrol ranger handbook ambush raid recon orders'],
    ['FM 5-0', 'Planning and Orders Production', 'Troop leading procedures, OPORD/WARNO/FRAGO formats, rehearsals.', 'opord warno warnord frago conop orders tlp troop leading procedures rehearsal brief plan'],
    ['ATP 6-22.1', 'The Counseling Process', 'How to run a counseling and fill DA Form 4856.', 'counseling counsel 4856 initial monthly quarterly event performance'],
    ['FM 6-22', 'Developing Leaders', 'Leader development and coaching.', 'leader development ncodp lpd coaching mentorship'],
    ['AR 623-3', 'Evaluation Reporting System', 'NCOER/OER rules, timelines and rating chains.', 'ncoer oer evaluation rating chain rater senior rater support form'],
    ['AR 600-8-22', 'Military Awards', 'Award criteria and DA Form 638.', 'award awards aam arcom 638 recommendation impact'],
    ['AR 600-8-19', 'Enlisted Promotions and Reductions', 'Promotion points, boards and lists.', 'promotion board points slc blc school'],
    ['AR 600-8-10', 'Leaves and Passes', 'Leave rules and DA Form 31.', 'leave pass da 31 vacation'],
    ['AR 735-5', 'Property Accountability Policies', 'Hand receipts, inventories, lost property (FLIPL).', 'hand receipt 2062 inventory property flipl sub hand receipt sensitive items'],
    ['AR 670-1', 'Wear and Appearance of Army Uniforms and Insignia', 'Uniform and grooming standards.', 'uniform inspection grooming appearance ocp patch'],
    ['AR 600-20', 'Army Command Policy', 'Chain of command, SHARP and EO policy.', 'command policy sharp eo equal opportunity chain of command fraternization'],
    ['AR 40-501', 'Standards of Medical Fitness', 'Profiles and fitness for duty.', 'profile medical fitness duty limitation'],
  ].map(([pub, title, what, tags]) => ({ pub, title, what, tags: tags.split(' ').filter(x => !STOP.has(x)) }));
  // a keyword in many pubs (drill, range, training) says less than one in a single pub (tcp, cdo, 4856)
  const DF = {}; for (const r of R) for (const t of new Set(r.tags)) DF[t] = (DF[t] || 0) + 1;

  const ALWAYS = ['FM 7-0', 'ATP 5-19'];       // every event: plan it to standard and do a risk assessment
  const words = t => String(t || '').toLowerCase().replace(/[^a-z0-9.\- ]/g, ' ').split(/\s+/).filter(w => w.length > 1);

  function match(text, n = 6) {
    const w = words(text), joined = ` ${w.join(' ')} `;
    if (!w.length) return [];
    const scored = R.map(r => {
      let sc = 0;
      for (const t of new Set(r.tags)) sc += (w.includes(t) ? 2 : t.length > 3 && joined.includes(` ${t}`) ? 1 : 0) / DF[t];   // whole word beats a word that starts with it
      if (joined.includes(` ${r.pub.toLowerCase()} `)) sc += 5;
      return { r, sc };
    }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc).map(x => x.r);
    const out = scored.slice(0, n);
    const admin = out[0] && /^(AR 6|ATP 6-22|AR 735|AR 40|AR 670)/.test(out[0].pub);   // paperwork, not a training event
    if (out.length && !admin) for (const p of ALWAYS) if (!out.find(r => r.pub === p) && out.length < n + 2) out.push(R.find(r => r.pub === p));
    return out;
  }
  const find = pub => R.find(r => r.pub === pub);
  const link = pub => `https://www.google.com/search?q=${encodeURIComponent(`${pub} site:armypubs.army.mil`)}`;

  const cardHtml = (r, open) => `<details class="ref"${open ? ' open' : ''}><summary><b>${U.esc(r.pub)}</b> <span>${U.esc(r.title)}</span></summary>
    <p>${U.esc(r.what)}</p><p class="small"><a href="${link(r.pub)}" target="_blank" rel="noopener">Find the current edition</a> ·
    <a href="#" data-act="askRef" data-pub="${U.esc(r.pub)}">Ask the assistant</a> · <span class="muted">check the edition before you brief it</span></p></details>`;

  /* ---------- the pop-up that follows you while you type an event ---------- */
  // fields that describe a training event, per form
  const EVENT_FIELDS = { drills: ['focus', 'location'], t2tTasks: ['name', 'source'], taskings: ['title', 'notes'], plan90: ['task'], milestones: ['what'], quickwins: ['problem'] };
  let last = '';
  function pop(text, title = 'References for this event') {
    let box = document.getElementById('refpop');
    const list = match(text);
    if (!list.length) { if (box) box.hidden = true; last = ''; return; }
    const key = list.map(r => r.pub).join();
    if (!box) { box = document.createElement('aside'); box.id = 'refpop'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    if (key === last && !box.hidden) return;
    last = key;
    box.innerHTML = `<header><b>${U.esc(title)}</b><button class="x" data-act="refClose" aria-label="Close">×</button></header>
      <div class="chips">${list.map((r, i) => `<button type="button" class="chip ref-chip${i ? '' : ' on'}" data-act="refPeek" data-pub="${U.esc(r.pub)}" title="${U.esc(r.title)}">${U.esc(r.pub)}</button>`).join('')}</div>
      <div class="refpeek">${cardHtml(list[0], true)}</div>`;
    box.hidden = false;
  }
  const close = () => { const b = document.getElementById('refpop'); if (b) b.hidden = true; last = ''; };
  const popSoon = U.debounce(pop, 350);

  function onInput(el) {
    const form = el.closest('form.form');
    if (form) {
      const keys = EVENT_FIELDS[form.dataset.sc];
      if (!keys || !keys.includes(el.name)) return;
      popSoon(keys.map(k => (form.elements[k] || {}).value || '').join(' '));
    } else if (el.dataset.doc) popSoon(el.value, 'References for this plan');
  }

  function formOpened(form) {
    const keys = form && EVENT_FIELDS[form.dataset.sc];
    if (!keys) return close();
    const t = keys.map(k => (form.elements[k] || {}).value || '').join(' ');
    if (t.trim()) pop(t); else close();
  }

  /* references for anything with a name: used on the calendar, AT and training plan pages */
  const forText = (text, n = 4) => match(text, n);
  const chips = (text, n = 4) => match(text, n).map(r => `<button class="chip ref-chip" data-act="refShow" data-pub="${U.esc(r.pub)}" title="${U.esc(r.title)}">${U.esc(r.pub)}</button>`).join('');

  return { all: R, match, find, link, pop, close, onInput, formOpened, forText, chips, cardHtml };
})();

Object.assign(ACTS, {
  refClose: () => Refs.close(),
  refPeek: el => { const r = Refs.find(el.dataset.pub), box = el.closest('#refpop'); if (!r || !box) return;
    box.querySelectorAll('.ref-chip').forEach(c => c.classList.toggle('on', c === el)); box.querySelector('.refpeek').innerHTML = Refs.cardHtml(r, true); },
  refShow: el => { const r = Refs.find(el.dataset.pub); if (r) UI.modal(`<h2>${U.esc(r.pub)}</h2><div class="refs">${Refs.cardHtml(r, true)}</div><div class="factions"><button class="btn" data-act="close">Close</button></div>`); },
  askRef: (el, e) => { e.preventDefault(); Refs.close(); UI.close(); if (typeof Ask !== 'undefined') Ask.open(`What does ${el.dataset.pub} say I should cover, and what's the one thing new PLs miss?`); },
});
