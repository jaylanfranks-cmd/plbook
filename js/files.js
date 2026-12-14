'use strict';
/* Computer version only: keeps live copies of the 13 Office templates in step with the app, both ways.
   App -> files: after any change (yours, or one synced from another leader's phone) the data goes to tools/serve.ps1,
   which fills Desktop\PL\Live\ (the originals in Desktop\PL are never touched).
   Files -> app: when you save a live Excel file, the helper reads the app's columns back; this module applies them,
   and the normal online sync carries them to everyone's phone. Runs only at http://localhost (Start PL Book). */
const Files = (() => {
  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
  let on = false, info = null, status = null, busy = false, lastSigs = {}, cssText = '', timer = null, pollT = null, reg = {}, lastImport = null;

  /* ---------- value conversion ---------- */
  const xd = s => { if (s === 'NA') return 'N/A'; const d = U.parse(s); return d ? Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 864e5) : null; };
  const fromSerial = n => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
  const num = v => (v === '' || v == null) ? null : isNaN(+v) ? v : +v;
  const blank = v => v == null || String(v).trim() === '';
  const OUT = { d: v => xd(v), n: v => num(v), s: v => blank(v) ? null : v };
  const IN = {
    d: v => { if (blank(v)) return ''; if (typeof v === 'number') return fromSerial(v); const t = String(v).trim(); if (/^n\/?a$/i.test(t)) return 'NA';
      const m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0]; const d = new Date(t); return isNaN(d) ? '' : U.iso(d); },
    n: v => blank(v) ? '' : isNaN(+v) ? String(v).trim() : +v,
    s: v => blank(v) ? '' : String(typeof v === 'number' && Number.isInteger(v) ? v : v).trim(),
  };
  const norm = v => blank(v) ? '' : typeof v === 'number' ? String(+v.toFixed(6)) : String(v).trim();
  const same = (a, b) => { const x = norm(a), y = norm(b); return x === y || (x !== '' && y !== '' && !isNaN(+x) && !isNaN(+y) && +x === +y); };
  const hash = str => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };

  /* a column: heading(s), the field it maps to, its type; get/set for anything that is not a plain field; ro = read it, never write it */
  const C = (h, k, t = 's', x = {}) => ({ h: [].concat(h), k, t, ...x });

  function build() {
    const S = Store.get(), M = S.meta;
    const sold = S.soldiers.slice().sort(Store.seniority);
    const by = new Map(S.soldiers.map(x => [x.id, x]));
    const FMT = {
      rl: x => `${x.rank} ${x.last}`,                          // "SGT Kim"
      lf: x => `${x.last}, ${(x.first || ' ')[0]}.`,           // "Kim, J."
      lfull: x => `${x.last}, ${x.first}`,                     // "Kim, Jordan"
    };
    const lab = (fmt, id) => { const x = by.get(id); return x ? FMT[fmt](x) : null; };
    const names = new Map();
    for (const x of S.soldiers) for (const v of [FMT.rl(x), FMT.lf(x), FMT.lfull(x), `${x.first} ${x.last}`, `${x.rank} ${x.last}, ${(x.first || ' ')[0]}.`, `${x.rank} ${x.first} ${x.last}`])
      if (!names.has(v.toLowerCase())) names.set(v.toLowerCase(), x.id);
    const who = v => names.get(String(v || '').trim().toLowerCase().replace(/\s+/g, ' ')) || null;
    /* soldier column: shows a name, takes a name back */
    const P = (h, fmt, x = {}) => C(h, 'soldierId', 'p', { get: r => lab(fmt, r.soldierId), set: (r, v) => { const id = who(v); if (id) r.soldierId = id; else if (!blank(v)) throw new Error(`no Soldier named "${v}"`); }, ...x });
    const R = (h, k) => C(h, k, 'd', { get: s => xd((S.readiness[s.id] || {})[k]),
      set: (s, v) => { const d = IN.d(v); S.readiness[s.id] = S.readiness[s.id] || {}; if (d) S.readiness[s.id][k] = d; else delete S.readiness[s.id][k]; } });
    const awayOut = c => (S.awayCodes.find(a => a.c === c) || {}).l || c;
    const awayIn = v => { const t = String(v || '').trim().toLowerCase(); const a = S.awayCodes.find(x => x.l.toLowerCase() === t || x.c.toLowerCase() === t); return a ? a.c : String(v || '').trim(); };
    const platoon = String(M.unit || '').split(',')[0].trim();
    const openEval = sid => S.evals.filter(x => x.soldierId === sid && x.status !== 'Accepted/Completed').map(x => Store.evalCalc(x).thru).filter(Boolean).sort()[0] || '';
    const byDate = k => (a, b) => String(a[k] || '').localeCompare(String(b[k] || ''));
    const ALIGN = (h, fmt, ro) => ({ h: [].concat(h), fmt, ro });
    const files = [];
    const xlsx = (template, spec) => files.push({ kind: 'xlsx', template, out: template, cells: [], tables: [], grids: [], ...spec });

    /* ===== Leaders Book ===== */
    const items = sid => S.items.filter(i => i.soldierId === sid);
    const promo = (s, make) => { let p = S.promotions.find(x => x.soldierId === s.id); if (!p && make) { p = { id: U.uid(), soldierId: s.id, eligible: '', board: '', points: '', school: '', schoolStatus: '', schoolDate: '' }; S.promotions.push(p); } return p || {}; };
    const PR = (h, k, t) => C(h, k, t, { get: s => OUT[t](promo(s)[k]), set: (s, v) => { promo(s, true)[k] = IN[t](v); } });
    const newSoldier = () => ({ id: U.uid(), rank: 'PVT', last: '', first: '', squad: M.squads[0], team: M.teams[0], position: '', mos: '', phone: '', employer: '', hometown: '', driveMin: '', dor: '', arrived: '', ets: '', notes: '' });
    xlsx('Leaders_Book_Template.xlsx', {
      grids: [{ sheet: 'Settings', row: 21, col: 1, clearRows: 8, clearCols: 2, v: Array.from({ length: Math.max(M.squads.length, M.teams.length) }, (_, i) => [M.squads[i] ?? null, M.teams[i] ?? null]) }],
      tables: [
        { sheet: 'Roster', header: 5, first: 6, last: 65, coll: 'soldiers', rows: sold, noDelete: true, make: newSoldier, ok: r => r.last,
          cols: [C('Rank', 'rank'), C('Last name', 'last'), C('First name', 'first'), C('Squad', 'squad'), C('Team', 'team'), C('Position', 'position'), C('Date arrived', 'arrived', 'd'),
            C('ETS', 'ets', 'd'), C('Phone', 'phone'), C('Emergency contact', null, 's', { get: () => null, noBack: true }), C('Notes', 'notes')] },
        { sheet: 'Readiness', header: 5, first: 6, last: 65, rows: sold, align: ALIGN('Soldier', 'rl', true),
          cols: [R('AFT date', 'aft'), R('Ht/Wt date', 'htwt'), R('PHA date', 'pha'), R('Dental date', 'dental'), R('Weapons date', 'wpn'),
            C('Next eval thru date', null, 'd', { get: s => xd(openEval(s.id)), noBack: true })] },
        { sheet: 'Counseling', header: 5, first: 6, last: 305, coll: 'counselings', rows: S.counselings.slice().sort(byDate('date')), ok: r => r.soldierId && r.date,
          make: () => ({ id: U.uid(), soldierId: '', date: '', type: 'Event', by: M.pl, points: '', followUp: '', followDone: 'No' }),
          cols: [C('Date', 'date', 'd'), P('Soldier', 'rl'), C('Type', 'type'), C('Counseled by', 'by'), C('Key points', 'points'), C('Follow-up by', 'followUp', 'd'), C('Follow-up done?', 'followDone')] },
        { sheet: 'Promotions & Schools', header: 5, first: 6, last: 65, rows: sold, align: ALIGN('Soldier', 'rl', true),
          cols: [C('Date of rank', 'dor', 'd'), PR('Eligible for promotion?', 'eligible', 's'), PR('Board date', 'board', 'd'), PR('Promotion points', 'points', 'n'),
            PR('Next school', 'school', 's'), PR('School status', 'schoolStatus', 's'), PR('School date', 'schoolDate', 'd')] },
        { sheet: "Who's Out", header: 5, first: 6, last: 305, coll: 'absences', rows: S.absences.slice().sort(byDate('start')), ok: r => r.soldierId && r.start,
          make: () => ({ id: U.uid(), soldierId: '', code: 'LV', start: '', end: '', notes: '' }),
          cols: [P('Soldier', 'rl'), C('Type', 'code', 's', { get: r => awayOut(r.code), set: (r, v) => { r.code = awayIn(v); } }), C('Start', 'start', 'd'), C('End', 'end', 'd'), C('Notes', 'notes')] },
        { sheet: 'Profiles', header: 5, first: 6, last: 105, coll: 'profiles', rows: S.profiles, ok: r => r.soldierId,
          make: () => ({ id: U.uid(), soldierId: '', kind: 'Temporary', end: '', aft: 'No' }),
          cols: [P('Soldier', 'rl'), C('Temporary or permanent', 'kind'), C('End date', 'end', 'd'), C('Can take the AFT?', 'aft')] },
        { sheet: 'Annual Training', header: 5, first: 6, last: 65, rows: sold, align: ALIGN('Soldier', 'rl', true),
          cols: [R('SHARP date', 'sharp'), R('EO date', 'eo'), R('ACE date', 'ace'), R('Cyber date', 'cyber')] },
        { sheet: 'Awards', header: 5, first: 6, last: 105, coll: 'awards', rows: S.awards, ok: r => r.soldierId && r.award,
          make: () => ({ id: U.uid(), soldierId: '', award: '', reason: '', status: 'Not started', due: '', notes: '' }),
          cols: [P('Soldier', 'rl'), C('Award', 'award'), C('Reason', 'reason'), C('Needed by', 'due', 'd'), C('Submitted on', null, 's', { get: () => null, noBack: true }), C('Status', 'status'), C('Notes', 'notes')] },
        (() => { const w = id => items(id).filter(i => i.cat === 'Weapon'), one = (id, cat) => items(id).filter(i => i.cat === cat).map(i => i.nomen).join(', ') || null;
          const X = (h, get) => C(h, null, 's', { get, noBack: true });
          return { sheet: 'Equipment', header: 5, first: 6, last: 65, rows: sold,
            cols: [X('Weapon', s => (w(s.id)[0] || {}).nomen || null), X('Weapon serial', s => (w(s.id)[0] || {}).serial || null), X('Optic', s => one(s.id, 'Optic')), X('NODs', s => one(s.id, 'NODs')),
              X('Other sensitive items', s => items(s.id).filter(i => !['Optic', 'NODs'].includes(i.cat) && i !== w(s.id)[0]).map(i => i.serial ? `${i.nomen} (${i.serial})` : i.nomen).join('; ') || null),
              C('Hand receipt signed', null, 'd', { get: s => xd(items(s.id).map(i => i.signed).filter(Boolean).sort().pop()), noBack: true })] }; })(),
      ],
    });

    /* ===== Platoon admin ===== */
    const adminKeys = ['pha', 'dental', 'hearing', 'vision', 'hiv', 'flu', 'dd93', 'sglv', null, 'aft', 'wpn'];
    const itemDays = k => (S.readinessItems.find(i => i.k === k) || {}).days;
    const RO = (h, get) => C(h, null, 's', { get, noBack: true });
    xlsx('Platoon_Admin_Tracker.xlsx', {
      cells: [{ sheet: 'Roster', addr: 'B2', v: M.unit }, ...adminKeys.map((k, i) => k && itemDays(k) ? { sheet: 'Roster', addr: String.fromCharCode(69 + i) + '3', v: itemDays(k) } : null).filter(Boolean)],
      tables: [{ sheet: 'Roster', header: 4, first: 5, last: 44, rows: sold, align: ALIGN('Name', 'lf', false),
        cols: [RO('Rank', s => s.rank), RO('Squad', s => s.squad), R('PHA', 'pha'), R('Dental exam', 'dental'), R('Hearing', 'hearing'), R('Vision', 'vision'), R('HIV test', 'hiv'),
          R('Flu shot', 'flu'), R('DD 93 review', 'dd93'), R('SGLV review', 'sglv'),
          C('NCOER / OER thru date', null, 'd', { get: s => S.evals.some(e => e.soldierId === s.id) ? xd(openEval(s.id)) : 'N/A', noBack: true }), R('AFT', 'aft'), R('Weapons qual', 'wpn')] }],
    });

    /* ===== Duty roster ===== */
    const det = S.dutyDetails.slice(0, 8);
    xlsx('Duty_Roster_Tracker_Example.xlsx', {
      cells: [{ sheet: 'Details', addr: 'B4', v: M.unit }],
      grids: [{ sheet: 'Details', row: 8, col: 2, clearRows: 8, clearCols: 5, v: det.map(d => [d.name, +d.days || 1, 0, 'N', `Ranks: ${d.ranks}`]) },
        { sheet: 'Roster', row: 6, col: 5, clearRows: 100, clearCols: 8, v: sold.map(s => det.map(d => String(d.ranks).split(',').map(x => x.trim()).includes(s.rank) ? 'Y' : 'N')) }],
      tables: [{ sheet: 'Roster', header: 5, first: 6, last: 105, rows: sold, cols: [RO('Rank', s => s.rank), RO('Name (Last, F.)', s => FMT.lf(s)), RO('Section', s => s.squad)] },
        { sheet: 'Away', header: 5, first: 6, last: 125, coll: 'absences', rows: S.absences, ok: r => r.soldierId && r.start, make: () => ({ id: U.uid(), soldierId: '', code: 'LV', start: '', end: '', notes: '' }),
          cols: [P('Soldier (pick from list)', 'lf'), C('First day away', 'start', 'd'), C('Last day away', 'end', 'd'), C('Reason', 'code', 's', { get: r => awayOut(r.code), set: (r, v) => { r.code = awayIn(v); } })] },
        { sheet: 'Log', header: 5, first: 6, last: 405, coll: 'dutyLog', rows: S.dutyLog.slice().sort(byDate('date')), ok: r => r.soldierId && r.date && r.detail,
          make: () => ({ id: U.uid(), detail: '', soldierId: '', date: '', notes: '' }),
          cols: [C('Start date', 'date', 'd'), C('Detail (pick from list)', 'detail'), P('Soldier (pick from list)', 'lf'), C('Note', 'notes')] }],
    });

    /* ===== NCOER / OER ===== */
    const yn = v => blank(v) || v === 'N' || v === 'No' ? 'N' : 'Y';
    const named = v => !blank(v) && !['Y', 'N', 'Yes', 'No'].includes(v);
    xlsx('NCOER_OER_Tracker_Company.xlsx', {
      cells: [{ sheet: 'Lists', addr: 'G4', v: M.unit }, { sheet: 'Lists', addr: 'G5', v: +M.evalSuspense || 30 }, { sheet: 'Lists', addr: 'G10', v: 'Squad' }],
      grids: [{ sheet: 'Lists', row: 13, col: 1, clearRows: 10, clearCols: 1, v: M.squads.slice(0, 10).map(x => [x]) }],
      tables: [{ sheet: 'Tracker', header: 4, first: 5, last: 124, coll: 'evals', rows: S.evals.slice().sort((a, b) => (Store.evalCalc(a).due || '9').localeCompare(Store.evalCalc(b).due || '9')),
        ok: r => { if (!r.soldierId) return false; const x = by.get(r.soldierId); if (x && !r.report) r.report = /LT|CPT|MAJ|COL|WO|CW/.test(x.rank) ? 'OER' : 'NCOER'; return true; },
        make: () => ({ id: U.uid(), soldierId: '', report: '', type: 'Annual', from: '', thru: '', status: 'Not Started', rater: '', sr: '', supp: 'N', submitted: '', notes: '' }),
        cols: [P('Rated Soldier', 'lfull'), RO('Rank', r => (by.get(r.soldierId) || {}).rank || null), RO(['Platoon', 'Squad'], r => (by.get(r.soldierId) || {}).squad || null),
          C('Eval type', 'type'), C('FROM date', 'from', 'd'), C('THRU date (leave blank for Annual)', 'thru', 'd'),
          C('Status', 'status', 's', { get: r => r.status === 'Pending Rated Soldier Action' ? 'Pending Rated Soldier/Officer Action' : r.status,
            set: (r, v) => { r.status = /^Pending Rated Soldier/.test(String(v)) ? 'Pending Rated Soldier Action' : IN.s(v); } }),
          C('Rater', 'rater'), C('Senior Rater', 'sr'),
          C('Supp review needed?', 'supp', 's', { get: r => yn(r.supp), set: (r, v) => { if (yn(v) === 'N') r.supp = 'N'; else if (!named(r.supp)) r.supp = 'Y'; } }),
          C('Supp Reviewer', 'supp', 's', { get: r => named(r.supp) ? r.supp : null, set: (r, v) => { if (!blank(v) && yn(r.supp) === 'Y') r.supp = String(v).trim(); else if (blank(v) && named(r.supp)) r.supp = 'Y'; } }),
          C('Date sent to HQDA', 'submitted', 'd'), C('Notes', 'notes')] }],
    });

    /* ===== Maintenance ===== */
    xlsx('Maintenance_Meeting_Tracker.xlsx', {
      cells: [{ sheet: 'Start Here', addr: 'C6', v: platoon }, { sheet: 'Start Here', addr: 'C7', v: M.company }, { sheet: 'Start Here', addr: 'C8', v: M.pl }, { sheet: 'Start Here', addr: 'C9', v: M.psg }],
      tables: [{ sheet: 'Fleet', header: 4, first: 5, last: 154, coll: 'vehicles', rows: S.vehicles, ok: r => r.bumper, make: () => ({ id: U.uid(), bumper: '', type: '', squad: M.squads[0], drivers: 0, goal: 2 }),
          cols: [C('Bumper', 'bumper'), C('Type', 'type'), C('Licensed drivers', 'drivers', 'n'), C('Goal', 'goal', 'n')] },
        { sheet: 'Faults', header: 4, first: 5, last: 504, coll: 'faults', rows: S.faults.slice().sort(byDate('found')), ok: r => r.bumper && r.fault,
          make: () => ({ id: U.uid(), bumper: '', fault: '', found: U.today(), nmc: 'No', part: '', partStatus: '', estFix: '', owner: '', fixed: '' }),
          cols: [C('Bumper', 'bumper'), C('Fault (from the 5988-E)', 'fault'), C('Date found', 'found', 'd'), C('Makes it NMC?', 'nmc'), C('Part needed', 'part'), C('Part status', 'partStatus'),
            C('Est. fix', 'estFix', 'd'), C('Owner', 'owner'), C('Date fixed', 'fixed', 'd')] },
        { sheet: 'Services', header: 4, first: 5, last: 304, coll: 'services', rows: S.services.slice().sort(byDate('due')), ok: r => r.bumper && r.service,
          make: () => ({ id: U.uid(), bumper: '', service: '', interval: 365, due: '', scheduled: '', done: '' }),
          cols: [C('Bumper', 'bumper'), C('Service', 'service'), C('Interval (days)', 'interval', 'n'), C('Due date', 'due', 'd'), C('Scheduled', 'scheduled', 'd'), C('Date done', 'done', 'd')] }],
    });

    /* ===== Taskings ===== */
    const ord = new Map(S.orders.map(o => [o.id, o])), tkg = new Map(S.taskings.map(t => [t.id, t]));
    const codeOf = (m, id) => (m.get(id) || {}).code || null;
    const idOf = (list, v) => (list.find(x => String(x.code).trim().toLowerCase() === String(v || '').trim().toLowerCase()) || {}).id;
    xlsx('Tasking_Tracker.xlsx', {
      cells: [{ sheet: 'Lists', addr: 'B4', v: M.unit }, { sheet: 'Lists', addr: 'B7', v: +M.amberDays || 3 }],
      grids: [{ sheet: 'Lists', row: 22, col: 1, clearRows: 15, clearCols: 1, v: M.squads.slice(0, 15).map(x => [x]) }],
      tables: [{ sheet: 'Orders', header: 4, first: 5, last: 64, coll: 'orders', rows: S.orders, ok: r => r.code, make: () => ({ id: U.uid(), code: '', received: '', issuedBy: '', notes: '' }),
          cols: [C('Order ID', 'code'), C('Date received', 'received', 'd'), C('Issued by', 'issuedBy'), C('Notes', 'notes')] },
        { sheet: 'Taskings', header: 4, first: 5, last: 154, coll: 'taskings', rows: S.taskings, ok: r => r.code, make: () => ({ id: U.uid(), orderId: '', code: '', title: '', exec: '', people: 0, equip: '', notes: '' }),
          cols: [C('Tasking ID', 'code'), C('Order (pick)', 'orderId', 's', { get: r => codeOf(ord, r.orderId), set: (r, v) => { const id = idOf(S.orders, v); if (id) r.orderId = id; else if (!blank(v)) throw new Error(`no order "${v}"`); } }),
            C('What it is', 'title'), C('Day of execution', 'exec', 'd'), C('People needed', 'people', 'n'), C('Vehicles or equipment needed', 'equip'), C('Notes', 'notes')] },
        { sheet: 'Tasks', header: 4, first: 5, last: 404, coll: 'tasks', ok: r => r.taskingId && r.what,
          rows: S.tasks.slice().sort((a, b) => String(codeOf(tkg, a.taskingId) || '').localeCompare(String(codeOf(tkg, b.taskingId) || '')) || String(a.suspense || '').localeCompare(String(b.suspense || ''))),
          make: () => ({ id: U.uid(), taskingId: '', squad: M.squads[0], owner: '', what: '', suspense: '', status: 'Not started', done: '', notes: '' }),
          cols: [C('Tasking (pick)', 'taskingId', 's', { get: r => codeOf(tkg, r.taskingId), set: (r, v) => { const id = idOf(S.taskings, v); if (id) r.taskingId = id; else if (!blank(v)) throw new Error(`no tasking "${v}"`); } }),
            C('Unit (pick)', 'squad'), C('Owner (name)', 'owner'), C('What is due', 'what'), C('Suspense date', 'suspense', 'd'), C('Status (pick)', 'status'), C('Date done', 'done', 'd'), C('Notes', 'notes')] }],
    });

    /* ===== Troop to task: six weeks from this Monday ===== */
    const t0 = (() => { const d = U.parse(U.today()); return U.addDays(U.today(), -((d.getDay() + 6) % 7)); })();
    const slotCol = (d, b) => { const i = U.diff(t0, d); if (i == null || i < 0 || i >= 42) return -1; const w = Math.floor(i / 7), dw = i % 7; return w * 12 + (dw < 5 ? dw * 2 + (b === 'PM' ? 1 : 0) : 10 + (dw - 5)); };
    const msold = sold.slice(0, 40);
    const mrows = msold.map(s => {
      const row = new Array(72).fill(null);
      for (let i = 0; i < 42; i++) {
        const d = U.addDays(t0, i), dw = i % 7, a = (Store.awayOn(s.id, d) || {}).code || '';
        for (const b of dw < 5 ? ['AM', 'PM'] : ['AM']) {
          const task = dw < 5 ? S.t2tCells[`${d}|${b}|${s.id}`] : (S.t2tCells[`${d}|AM|${s.id}`] || S.t2tCells[`${d}|PM|${s.id}`]);
          const v = [a, task].filter(Boolean).join('/');
          if (v) row[slotCol(d, b)] = v;
        }
      }
      return row;
    });
    const mt = new Map();
    for (const t of S.t2tTasks) {
      if (slotCol(t.date, t.block) < 0) continue;
      const wk = U.isWeekend(t.date), key = `${t.code}|${t.date}|${wk ? 'DAY' : t.block}`, cur = mt.get(key);
      if (cur) cur.needed = Math.max(cur.needed, +t.needed || 0);
      else mt.set(key, { code: t.code, name: t.name, source: t.source || '', date: t.date, block: wk ? 'DAY' : t.block, needed: +t.needed || 0 });
    }
    const mtl = [...mt.values()].sort((a, b) => a.date.localeCompare(b.date) || a.block.localeCompare(b.block));
    const isAway = x => S.awayCodes.some(a => a.c.toUpperCase() === x);
    const taskIn = v => String(v ?? '').split('/').map(x => x.trim().toUpperCase()).filter(x => x && !isAway(x))[0] || '';
    xlsx('Troop_to_Task_Matrix.xlsx', {
      cells: [{ sheet: 'Matrix', addr: 'B2', v: M.unit }, { sheet: 'Matrix', addr: 'B3', v: xd(t0) }, { sheet: 'Matrix', addr: 'B4', v: `${M.pl} / ${M.psg}` }],
      grids: [{ sheet: 'Matrix', row: 9, col: 1, clearRows: 40, clearCols: 4, v: msold.map(s => [s.rank, s.last, s.position,
          [s.mos, ['lic', 'crew', 'cdo', 'taser', 'oc'].filter(k => { const r = (S.readiness[s.id] || {})[k]; return r && r !== 'NA'; }).map(k => (S.readinessItems.find(i => i.k === k) || {}).l).filter(Boolean).join(', ')].filter(Boolean).join(', ')]) },
        { sheet: 'Matrix', row: 9, col: 5, clearRows: 40, clearCols: 72, v: mrows },
        { sheet: 'Codes', row: 6, col: 1, clearRows: 20, clearCols: 2, v: S.awayCodes.slice(0, 20).map(a => [a.c, a.l]) },
        { sheet: 'Tasks', row: 6, col: 1, clearRows: 200, clearCols: 7, v: mtl.slice(0, 200).map(t => [t.code, t.name, t.source, xd(t.date), t.block, t.needed, null]) },
        /* read back: who is on which task (away codes stay in the app's Away list) */
        { sheet: 'Matrix', row: 9, col: 1, clearRows: 40, clearCols: 76, ro: true, back: true, apply: rows => {
          let n = 0;
          rows.forEach((row, ri) => {
            if (!row || blank(row[1])) return;
            const rk = String(row[0] || '').trim().toUpperCase(), ln = String(row[1]).trim().toLowerCase();
            const s = (msold[ri] && msold[ri].last.toLowerCase() === ln ? msold[ri] : null) || S.soldiers.find(x => x.last.toLowerCase() === ln && (!rk || x.rank === rk));
            if (!s) return;
            for (let i = 0; i < 42; i++) {
              const d = U.addDays(t0, i), dw = i % 7;
              if (dw < 5) for (const b of ['AM', 'PM']) {
                const k = `${d}|${b}|${s.id}`, v = taskIn(row[4 + slotCol(d, b)]);
                if (v !== (S.t2tCells[k] || '')) { if (v) S.t2tCells[k] = v; else delete S.t2tCells[k]; n++; }
              } else {
                const ka = `${d}|AM|${s.id}`, kp = `${d}|PM|${s.id}`, v = taskIn(row[4 + slotCol(d, 'AM')]);
                if (!v) { if (S.t2tCells[ka] || S.t2tCells[kp]) { delete S.t2tCells[ka]; delete S.t2tCells[kp]; n++; } }
                else if (v !== S.t2tCells[ka] && v !== S.t2tCells[kp]) { S.t2tCells[ka] = v; n++; }
              }
            }
          });
          return n;
        } }],
    });

    /* ===== Troop to task: fiscal year (from the Away list and duty log; app to file only) ===== */
    const now = U.parse(U.today()), fy = `${now.getMonth() >= 9 ? now.getFullYear() : now.getFullYear() - 1}-10-01`;
    const dutyOn = new Set(S.dutyLog.map(l => `${l.soldierId}|${l.date}`));
    xlsx('Troop_to_Task_Full_Year.xlsx', {
      cells: [{ sheet: 'Year', addr: 'C2', v: M.unit }, { sheet: 'Year', addr: 'C3', v: xd(fy) }],
      grids: [{ sheet: 'Codes', row: 4, col: 1, clearRows: 12, clearCols: 3, v: [...S.awayCodes.slice(0, 11).map(a => [a.c, a.l, 'N']), ['DTY', 'Duty (CQ, guard, staff duty)', 'N']] },
        { sheet: 'Year', row: 7, col: 2, clearRows: 40, clearCols: 3, v: sold.slice(0, 40).map(s => [s.rank, FMT.lf(s), s.squad]) },
        { sheet: 'Year', row: 7, col: 5, clearRows: 40, clearCols: 365, v: sold.slice(0, 40).map(s => {
          const row = new Array(365).fill(null);
          for (const a of S.absences.filter(x => x.soldierId === s.id)) for (let d = a.start, g = 0; d && d <= (a.end || a.start) && g < 400; d = U.addDays(d, 1), g++) { const i = U.diff(fy, d); if (i >= 0 && i < 365) row[i] = a.code; }
          for (let i = 0; i < 365; i++) if (!row[i] && dutyOn.has(`${s.id}|${U.addDays(fy, i)}`)) row[i] = 'DTY';
          return row;
        }) }],
    });

    /* ===== First 90 days ===== */
    xlsx('PL_First_90_Days_Tracker.xlsx', {
      cells: [{ sheet: 'Start Here', addr: 'B5', v: xd(M.planStart) }, { sheet: 'Start Here', addr: 'B7', v: 'Military Police (Guard)' }],
      tables: [{ sheet: '90-Day Plan', header: 4, first: 5, last: 104, coll: 'plan90', rows: S.plan90, ok: r => r.task,
          make: () => ({ id: U.uid(), phase: '', task: '', why: '', owner: 'PL', startDay: 1, dueDay: 90, status: 'Not started', done: '', notes: '' }),
          cols: [C('Phase', 'phase'), C('Task', 'task'), C('Why it matters', 'why'), C('Owner', 'owner'), C('Start day', 'startDay', 'n'), C('Due day', 'dueDay', 'n'), C('Status', 'status'),
            C('Done date', 'done', 'd'), C('Notes', 'notes')] },
        { sheet: 'NCO 1-on-1s', header: 4, first: 5, last: 24, coll: 'nco', rows: S.nco, ok: r => r.soldierId,
          make: () => ({ id: U.uid(), soldierId: '', date: '', well: '', frustrates: '', never: '', fixFirst: '', goals: '', help: '', followUp: '', followDone: 'No' }),
          cols: [P('Name', 'lfull'), RO('Rank', r => (by.get(r.soldierId) || {}).rank || null), RO('Position', r => (by.get(r.soldierId) || {}).position || null), C('Date met', 'date', 'd'),
            C('What does the PLT do well?', 'well'), C('What frustrates you?', 'frustrates'), C('What should never change?', 'never'), C('If you were PL, what would you fix first', 'fixFirst'),
            C('Career goals', 'goals'), C('How can I help you succeed?', 'help'), C('My follow-up', 'followUp'), C('Follow-up done?', 'followDone')] },
        { sheet: 'Quick Wins', header: 4, first: 5, last: 14, coll: 'quickwins', rows: S.quickwins, ok: r => r.problem,
          make: () => ({ id: U.uid(), problem: '', type: '', owner: '', found: U.today(), target: '', status: 'Not started', closed: 'No' }),
          cols: [C('Problem', 'problem'), C('Type', 'type'), C('Owner', 'owner'), C('Found on', 'found', 'd'), C('Target date', 'target', 'd'), C('Status', 'status'), C('Closed out loud?', 'closed')] }],
    });

    /* ===== First 30 days (a commander's template): Day 1 + counseling dates for your direct reports; app to file only ===== */
    const reports = sold.filter(s => s.position === 'Platoon sergeant' || s.position === 'Squad leader').slice(0, 7);
    const cAfter = (sid, from) => S.counselings.filter(c => c.soldierId === sid && c.date >= from).map(c => c.date).sort();
    xlsx('First_30_Days_of_Command_Tracker.xlsx', {
      cells: [{ sheet: 'Start here', addr: 'B5', v: xd(M.planStart) }],
      tables: [{ sheet: 'Counseling', header: 6, first: 7, last: 13, rows: reports, cols: [RO('Name', s => `${s.rank} ${(s.first || ' ')[0]}. ${s.last}`),
        RO('Position', s => s.squad === 'PLT HQ' ? s.position : `${s.squad} ${s.position.toLowerCase()}`),
        C('Initial done (date)', null, 'd', { get: s => xd(cAfter(s.id, M.planStart)[0]), noBack: true }), C('Follow-up done (date)', null, 'd', { get: s => xd(cAfter(s.id, M.planStart)[1]), noBack: true })] }],
    });

    /* ===== Documents (app to file only): same look as the builders ===== */
    if (typeof DOCS !== 'undefined') {
      const head = (title, land, extra = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${U.esc(title)}</title><style>${cssText}</style>
<style>@page{size:letter ${land ? 'landscape' : 'portrait'};margin:10mm} html,body{background:#fff} body{margin:0;padding:0} .doc{margin:0 auto;box-shadow:none}${extra}</style></head>`;
      const page = (key, land) => `${head(DOCS[key].t, land)}<body>${DOCS[key].render(S.docs[key])}</body></html>`;
      const slide = key => `${head(DOCS[key].t, true, ' html,body{width:1600px;height:1000px;overflow:hidden} .doc{position:absolute;transform-origin:0 0;border:0}')}<body>${DOCS[key].render(S.docs[key])}
<script>const d=document.querySelector('.doc');d.style.width='1500px';const s=Math.min(1560/d.offsetWidth,970/d.offsetHeight);d.style.transform='scale('+s+')';d.style.left=((1600-d.offsetWidth*s)/2)+'px';d.style.top=((1000-d.offsetHeight*s)/2)+'px';</script></body></html>`;
      const word = key => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{font-family:Arial,sans-serif;font-size:11pt} p{margin:0 0 6pt} .ind{margin-left:24pt} .ind2{margin-left:48pt} .right{text-align:right} .ctr{text-align:center}
.cls{text-align:center;font-weight:bold} h4{font-size:12pt;margin:12pt 0 6pt} table{border-collapse:collapse;width:100%} th,td{border:1px solid #000;padding:3pt 5pt;font-size:10pt;vertical-align:top}
th{background:#ddd} .pb{page-break-before:always} .dot{display:none}</style></head><body>${DOCS[key].render(S.docs[key])}</body></html>`;
      files.push({ kind: 'doc', out: 'TASKORD_Template.docx', word: word('taskord'), html: page('taskord', false), pdf: 'TASKORD_Template.pdf' });
      files.push({ kind: 'doc', out: 'CONOP_sample.pptx', html: page('conop', true), slide: slide('conop'), pdf: 'CONOP_sample.pdf' });
      files.push({ kind: 'doc', out: 'Training_Plan_sample.pptx', html: page('trainplan', true), slide: slide('trainplan'), pdf: 'Training_Plan_sample.pdf' });
    }

    /* turn the definitions into what the helper needs (values only), and keep the definitions for reading back */
    reg = {};
    const wire = files.map(f => {
      if (f.kind !== 'xlsx') return f;
      reg[f.out] = f;
      const tables = f.tables.map(t => {
        const cols = (t.align ? [{ h: t.align.h, ro: t.align.ro, key: true, get: s => FMT[t.align.fmt](s) }] : []).concat(t.cols);
        t.all = cols;
        const cap = t.last - t.first + 1;
        const back = !!(t.coll || t.align) && cols.some(c => !c.noBack && (c.set || c.k));
        return { sheet: t.sheet, header: t.header, first: t.first, last: t.last, back, ids: t.coll ? t.rows.slice(0, cap).map(r => r.id) : undefined,
          cols: cols.map(c => ({ h: c.h, ro: !!c.ro, date: c.t === 'd', back: back && (c.key || (!c.noBack && !!(c.set || c.k))),
            v: c.ro ? undefined : t.rows.slice(0, cap).map(r => c.get ? c.get(r) : OUT[c.t === 'p' ? 's' : c.t](r[c.k])) })) };
      });
      const grids = f.grids.map(g => ({ sheet: g.sheet, row: g.row, col: g.col, clearRows: g.clearRows, clearCols: g.clearCols, ro: !!g.ro, back: !!g.back, v: g.v }));
      return { kind: 'xlsx', template: f.template, out: f.out, cells: f.cells, tables, grids };
    });
    for (const f of wire) f.sig = hash(JSON.stringify(f));
    return wire;
  }

  /* ---------- Excel -> app ---------- */
  function applyFile(item) {
    const f = reg[item.file]; if (!f) return { n: 0, problems: [] };
    const S = Store.get(); let n = 0; const problems = [];
    const written = item.written || {};
    for (const rt of item.tables || []) {
      const t = f.tables[rt.i]; if (!t) continue;
      const cols = t.all, data = rt.cols || [], cap = t.last - t.first + 1;
      const val = (ci, r) => (data[ci] ? data[ci][r] : undefined);
      const getOut = (c, rec) => c.get ? c.get(rec) : (c.t === 'd' ? xd(rec[c.k]) : rec[c.k]);
      const put = (c, rec, v, row) => {
        if (c.ro || c.noBack || c.key || !(c.set || c.k) || v === undefined) return false;
        if (same(getOut(c, rec), c.t === 'd' && typeof v !== 'number' ? xd(IN.d(v)) : v)) return false;
        try { if (c.set) c.set(rec, v); else rec[c.k] = IN[c.t === 'p' ? 's' : c.t](v); return true; }
        catch (e) { problems.push(`${t.sheet} row ${t.first + row}: ${e.message}`); return false; }
      };
      if (t.align) {
        const byName = new Map(t.rows.map(s => [cols[0].get(s).toLowerCase(), s]));
        for (let r = 0; r < cap; r++) {
          const k = val(0, r); if (blank(k)) continue;
          const s = byName.get(String(k).trim().toLowerCase()); if (!s) continue;
          cols.forEach((c, ci) => { if (put(c, s, val(ci, r), r)) n++; });
        }
        continue;
      }
      if (!t.coll) continue;
      const list = S[t.coll], ids = rt.ids || [], seen = new Set();
      for (let r = 0; r < cap; r++) {
        const vals = cols.map((c, ci) => val(ci, r));
        const id = blank(ids[r]) ? '' : String(ids[r]).trim();
        if (cols.every((c, ci) => c.ro || c.noBack || blank(vals[ci]))) continue;   // empty row
        let rec = id && list.find(x => x.id === id);
        if (rec) { seen.add(id); cols.forEach((c, ci) => { if (put(c, rec, vals[ci], r)) n++; }); continue; }
        rec = t.make(); cols.forEach((c, ci) => put(c, rec, vals[ci], r));
        if (t.ok(rec)) { list.push(rec); seen.add(rec.id); n++; } else problems.push(`${t.sheet} row ${t.first + r}: not added (missing a name, date or Soldier)`);
      }
      /* rows you deleted in Excel: only ones the helper actually wrote there */
      const before = [].concat(written[String(rt.i)] || []).slice(0, cap).map(String);
      const gone = t.noDelete ? [] : before.filter(id => !seen.has(id) && list.some(x => x.id === id));
      if (gone.length > 3 && gone.length > before.length / 2) problems.push(`${t.sheet}: ${gone.length} rows missing; not deleting them in the app (did the hidden ID column get cleared?)`);
      else if (gone.length) { S[t.coll] = list.filter(x => !gone.includes(x.id)); n += gone.length; }
    }
    for (const rg of item.grids || []) { const g = f.grids[rg.i]; if (g && g.apply) n += g.apply(rg.v || []); }
    return { n, problems };
  }

  async function takeInbox() {
    let items;
    try { items = await (await api('api/inbox', {})).json(); } catch (e) { return; }
    if (!items || !items.length) return;
    build();   // fresh definitions for the current data
    let total = 0; const probs = [], names = [];
    for (const it of items) {
      try { const r = applyFile(it); total += r.n; probs.push(...r.problems); if (r.n) names.push(it.file.replace(/_/g, ' ').replace(/\.xlsx$/, '')); }
      catch (e) { console.error('Files: import failed', e); probs.push(`${it.file}: ${e.message}`); }
    }
    lastImport = { time: new Date().toISOString(), n: total, files: names, problems: probs.slice(0, 8) };
    if (total) { Store.save(); App.render(); UI.toast(`Took in ${total} change${total === 1 ? '' : 's'} from Excel`); }
    else if (probs.length) UI.toast('Excel edits had problems: see Settings');
    push(true);   // write the files back in the app's format (fixes anything that could not be taken in)
    refresh();
  }

  /* ---------- talk to the helper ---------- */
  const api = (path, body) => fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-PLBook': '1' }, body: JSON.stringify(body) });

  async function push(force) {
    if (!on) return;
    let files;
    try { files = build(); } catch (e) { console.error('Files: build failed', e); return; }
    if (!force && files.every(f => lastSigs[f.out] === f.sig)) return;
    try {
      const r = await api('api/export', { time: new Date().toISOString(), files });
      if (r.ok) { files.forEach(f => { lastSigs[f.out] = f.sig; }); busy = true; poll(); }
    } catch (e) { console.warn('Files: helper not reachable', e); }
  }
  async function poll() {
    clearTimeout(pollT);
    try {
      const j = await (await api('api/status')).json();
      status = j.status; busy = !!j.busy;
      if (j.inbox) await takeInbox();
      refresh();
    } catch (e) { busy = false; }
    pollT = setTimeout(poll, busy ? 1500 : 4000);   // also how the helper notices files you saved in Excel
  }
  function refresh() { const el = document.getElementById('filesCard'); if (el) el.outerHTML = card(); }
  function changed() { if (!on) return; clearTimeout(timer); timer = setTimeout(() => push(false), 2500); }

  async function init() {
    if (!LOCAL) return;
    try {
      const r = await api('api/ping'); if (!r.ok) return;
      info = await r.json();
      cssText = await (await fetch('css/app.css', { cache: 'no-store' })).text();
      on = true;
      await poll();       // take in anything you saved in Excel while the app was closed, first
      push(true);
    } catch (e) { /* plain web server without the helper */ }
  }

  /* ---------- Settings card ---------- */
  const STATE = { updated: ['Updated', 'green'], current: ['Up to date', 'green'], writing: ['Writing…', 'blue'], imported: ['Edits taken in', 'blue'],
    locked: ['Open in Excel', 'amber'], error: ['Problem', 'red'] };
  function card() {
    if (!LOCAL) return '';
    if (!on) return `<div id="filesCard">${UI.card('Office files on this computer', '<p class="muted">Not connected. Open PL Book with <b>Start PL Book</b> on the desktop to keep your Excel, Word and PowerPoint files in step with the app.</p>')}</div>`;
    const list = (status && status.files) || [];
    const rows = list.map(f => { const [t, c] = STATE[f.state] || [f.state, 'gray'];
      return `<tr><td>${U.esc(f.file)}</td><td>${U.pill(t, c)}</td><td class="muted small">${U.esc(f.msg || '')}</td></tr>`; }).join('');
    const when = status && status.time ? new Date(status.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const li = lastImport ? `<p class="small">From Excel at ${U.esc(new Date(lastImport.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}: ${lastImport.n} change${lastImport.n === 1 ? '' : 's'}${lastImport.files.length ? ` (${U.esc(lastImport.files.join(', '))})` : ''}.</p>
      ${lastImport.problems.length ? `<ul class="small">${lastImport.problems.map(p => `<li>${U.esc(p)}</li>`).join('')}</ul>` : ''}` : '';
    return `<div id="filesCard">${UI.card('Office files on this computer', `<p><b>Both ways.</b> Changes in the app (yours, or synced from a phone) go into the files a few seconds later.
      Edits you <b>save</b> in the Excel files come back into the app, and from there to everyone online. ${busy ? U.pill('Working…', 'blue') : when ? `<span class="muted small">Last update ${U.esc(when)}</span>` : ''}</p>
      ${li}
      <p class="muted small">Folder: ${U.esc(info.out)}. Your originals in ${U.esc(info.templates)} are never changed. Word, PDF and PowerPoint files and the full-year troop to task are made from the app only, so edit those in the app.
      Formula (gray) columns and tabs the app does not track stay as you leave them.</p>
      ${rows ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>File</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <p><button class="btn primary" data-act="filesOpen">Open the folder</button><button class="btn" data-act="filesNow">Update now</button></p>`)}</div>`;
  }

  Object.assign(ACTS, {
    filesOpen: () => api('api/open', {}),
    filesNow: () => { push(true); UI.toast('Updating your files'); },
  });

  return { init, changed, card, push, build, applyFile, get on() { return on; }, _t: { xd, IN, same } };
})();
