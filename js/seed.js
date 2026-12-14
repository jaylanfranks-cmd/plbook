'use strict';
/* Fake filler data for a National Guard MP platoon. Every name, number and unit is made up. */
const Seed = (() => {
  const VERSION = 4;
  function rng(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const READINESS = [
    { k: 'pha', l: 'PHA', g: 'Medical', days: 365, warn: 45, nd: 1 },
    { k: 'dental', l: 'Dental', g: 'Medical', days: 365, warn: 45, nd: 1 },
    { k: 'hearing', l: 'Hearing', g: 'Medical', days: 365, warn: 30, nd: 0 },
    { k: 'vision', l: 'Vision', g: 'Medical', days: 365, warn: 30, nd: 0 },
    { k: 'hiv', l: 'HIV', g: 'Medical', days: 730, warn: 45, nd: 1 },
    { k: 'flu', l: 'Flu shot', g: 'Medical', days: 365, warn: 30, nd: 0 },
    { k: 'aft', l: 'AFT', g: 'Training', days: 365, warn: 45, nd: 0 },
    { k: 'htwt', l: 'Ht/Wt', g: 'Training', days: 180, warn: 30, nd: 0 },
    { k: 'wpn', l: 'Weapons qual', g: 'Training', days: 365, warn: 45, nd: 0 },
    { k: 'sharp', l: 'SHARP', g: 'Training', days: 365, warn: 30, nd: 0 },
    { k: 'eo', l: 'EO', g: 'Training', days: 365, warn: 30, nd: 0 },
    { k: 'ace', l: 'ACE-SP', g: 'Training', days: 365, warn: 30, nd: 0 },
    { k: 'cyber', l: 'Cyber', g: 'Training', days: 365, warn: 30, nd: 0 },
    { k: 'oc', l: 'OC spray', g: 'MP quals', days: 365, warn: 45, nd: 0 },
    { k: 'taser', l: 'Taser', g: 'MP quals', days: 365, warn: 45, nd: 0 },
    { k: 'asp', l: 'ASP baton', g: 'MP quals', days: 365, warn: 45, nd: 0 },
    { k: 'cdo', l: 'CDO cert', g: 'MP quals', days: 365, warn: 45, nd: 0 },
    { k: 'crew', l: 'Crew qual', g: 'MP quals', days: 365, warn: 45, nd: 0 },
    { k: 'lic', l: 'Driver lic', g: 'MP quals', days: 730, warn: 60, nd: 0 },
    { k: 'dd93', l: 'DD 93', g: 'Admin', days: 365, warn: 30, nd: 0 },
    { k: 'sglv', l: 'SGLV', g: 'Admin', days: 365, warn: 30, nd: 0 },
  ];

  const AWAY = [
    { c: 'LV', l: 'Leave' }, { c: 'SCH', l: 'School' }, { c: 'EXC', l: 'Excused absence (approved)' },
    { c: 'ORD', l: 'Other orders (ADOS / SAD)' }, { c: 'MED', l: 'Medical / profile' },
    { c: 'APPT', l: 'Appointment' }, { c: 'CIV', l: 'Civilian job conflict' }, { c: 'DET', l: 'Detail / tasking' },
  ];

  function secondSat(y, m) {
    const first = new Date(y, m, 1);
    const off = (6 - first.getDay() + 7) % 7;
    return U.iso(new Date(y, m, 1 + off + 7));
  }

  function make() {
    const r = rng(1776);
    const T = U.today(), D = n => U.addDays(T, n);
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pick = a => a[Math.floor(r() * a.length)];
    const id = (() => { let n = 0; return p => `${p}${(++n).toString(36)}`; })();

    const LAST = ['Alvarez','Bennett','Brooks','Carter','Chen','Diaz','Ellis','Flores','Foster','Garcia','Grant','Hale','Hayes','Hughes',
      'Irwin','Jackson','Kim','King','Lopez','Martin','Mason','Nguyen','Ortiz','Owens','Patel','Price','Reed','Reyes','Rivera','Ross',
      'Shaw','Silva','Tate','Turner','Vance','Walker'];
    const FIRST = ['Alex','Jordan','Casey','Riley','Morgan','Taylor','Jamie','Drew','Quinn','Avery','Parker','Reese','Skyler','Rowan',
      'Cameron','Dakota','Emerson','Hayden','Logan','Peyton','Sam','Kai','Blake','Devin','Jesse','Robin','Shawn','Terry','Lee','Noel'];
    const EMPLOYERS = ['County Sheriff\'s Office','State DOT','City Police Dept','UPS','Regional hospital','Walmart DC','Student, State U',
      'Self-employed','Construction co.','Corrections (state)','Amazon FC','Electric co-op','Student, community college','Auto shop'];
    const TOWNS = ['Riverton','Oak Hill','Fairview','Lakeside','Milford','Clinton','Georgetown','Brookfield','Salem','Ashland'];
    const phone = () => `(555) 01${ri(0, 9)}-${String(ri(0, 9999)).padStart(4, '0')}`;

    const soldiers = [];
    let li = 0;
    const add = (rank, squad, team, position, mos, extra = {}) => {
      const s = { id: id('s'), rank, last: LAST[li++ % LAST.length], first: pick(FIRST), squad, team, position, mos,
        phone: phone(), employer: pick(EMPLOYERS), hometown: pick(TOWNS), driveMin: ri(15, 140),
        dor: D(-ri(120, 900)), arrived: D(-ri(60, 1500)), ets: D(ri(90, 1800)), notes: '', ...extra };
      soldiers.push(s); return s;
    };
    const pl = add('2LT', 'PLT HQ', 'HQ', 'Platoon leader', '31A', { last: 'Doe', first: 'Jordan', notes: 'This is you (sample).' });
    const psg = add('SFC', 'PLT HQ', 'HQ', 'Platoon sergeant', '31B', { last: 'Roe', first: 'Casey' });
    add('SPC', 'PLT HQ', 'HQ', 'RTO', '31B');
    add('SPC', 'PLT HQ', 'HQ', 'PL driver', '31B');
    const squads = ['1st SQD', '2nd SQD', '3rd SQD'];
    for (const sq of squads) {
      add('SSG', sq, 'HQ', 'Squad leader', '31B');
      for (const tm of ['A', 'B', 'C']) {
        add('SGT', sq, tm, 'Team leader', '31B');
        add(pick(['SPC', 'SPC', 'PFC']), sq, tm, 'Gunner', '31B');
        add(pick(['PFC', 'PV2', 'SPC']), sq, tm, 'Driver', '31B');
      }
    }

    /* readiness dates */
    const readiness = {};
    for (const s of soldiers) {
      const rec = {};
      for (const it of READINESS) {
        const x = r();
        if (x < (it.nd ? 0.012 : 0.03)) continue;                   // missing
        if (it.k === 'lic' && s.position !== 'Driver' && s.position !== 'PL driver' && r() < 0.5) { rec[it.k] = 'NA'; continue; }
        if (it.k === 'crew' && s.squad === 'PLT HQ' && s.position !== 'PL driver') { rec[it.k] = 'NA'; continue; }
        const span = it.days + (r() < (it.nd ? 0.04 : 0.08) ? ri(5, 60) : -ri(5, Math.min(it.days - 5, 330)));
        rec[it.k] = D(-span);
      }
      readiness[s.id] = rec;
    }

    /* drills: 2nd weekend each month, AT in June */
    const drills = [];
    const base = U.parse(T);
    for (let i = -6; i <= 12; i++) {
      const y = base.getFullYear(), m = base.getMonth() + i;
      const d = new Date(y, m, 1);
      if (d.getMonth() === 5) {
        const start = secondSat(d.getFullYear(), 5);
        drills.push({ id: id('d'), kind: 'AT', start: U.addDays(start, -7), end: U.addDays(start, 7), muta: 0,
          location: 'Training site (sample)', focus: 'Annual training: MP lanes, gunnery, CDO certification' });
        continue;
      }
      const start = secondSat(d.getFullYear(), d.getMonth());
      drills.push({ id: id('d'), kind: 'Drill', start, end: U.addDays(start, 1), muta: 4, location: 'Armory',
        focus: pick(['CDO lanes and non-lethals', 'Weapons qual', 'Police ops: traffic control points', 'Mounted patrol + PMCS',
          'Detainee ops refresher', 'Land nav + 9-line', 'AFT + Ht/Wt', 'Annual training briefings (SHARP, EO, ACE)']) });
    }

    /* attendance for drills that already started */
    const attendance = {};
    const chronic = soldiers[17].id, warnS = soldiers[25].id;
    let chronicCount = 0, warnCount = 0;
    for (const d of drills.filter(x => x.kind === 'Drill' && x.start <= T)) {
      const a = {};
      for (const s of soldiers) {
        const x = r();
        a[s.id] = x < 0.9 ? 'P' : x < 0.96 ? 'E' : 'R';
        if (s.id === chronic && chronicCount < 3 && d.start < T) { a[s.id] = 'U'; chronicCount++; }
        if (s.id === warnS && warnCount < 1 && d.start < T) { a[s.id] = 'U'; warnCount++; }
      }
      attendance[d.id] = a;
    }
    const pastDrills = drills.filter(x => x.kind === 'Drill' && x.end < T);
    const rst = [];
    for (const d of pastDrills) for (const [sid, st] of Object.entries(attendance[d.id] || {})) {
      if (st === 'R') rst.push({ id: id('r'), soldierId: sid, drillId: d.id, periods: 4,
        makeup: r() < 0.6 ? D(ri(-40, 30)) : '', status: r() < 0.5 ? 'Completed' : 'Scheduled', notes: '' });
    }
    for (const x of rst) if (x.status === 'Completed' && (!x.makeup || x.makeup > T)) x.makeup = D(-ri(3, 40));
    for (const x of rst) if (x.status === 'Scheduled' && !x.makeup) x.status = 'Not scheduled';

    const nextDrill = drills.find(x => x.start > T);
    const nd = nextDrill ? nextDrill.start : D(27);
    const S = i => soldiers[i].id;

    const absences = [
      { id: id('a'), soldierId: S(9), code: 'SCH', start: D(-10), end: D(40), notes: 'BLC (sample)' },
      { id: id('a'), soldierId: S(21), code: 'ORD', start: D(-30), end: D(60), notes: 'ADOS orders (sample)' },
      { id: id('a'), soldierId: S(14), code: 'EXC', start: nd, end: U.addDays(nd, 1), notes: 'Approved by CO; RST owed' },
      { id: id('a'), soldierId: S(30), code: 'MED', start: D(-5), end: D(25), notes: 'Profile; no details here' },
      { id: id('a'), soldierId: S(6), code: 'CIV', start: U.addDays(nd, 1), end: U.addDays(nd, 1), notes: 'Shift conflict, Sunday only' },
    ];

    const counselings = [];
    for (const s of soldiers) {
      if (s.id === pl.id) continue;
      let d = D(-ri(5, 140));
      for (let k = 0; k < ri(1, 3); k++) {
        counselings.push({ id: id('c'), soldierId: s.id, date: d, type: k === 0 ? pick(['Quarterly', 'Performance', 'Event']) : 'Quarterly',
          by: s.squad === 'PLT HQ' ? '2LT Doe' : 'SSG ' + soldiers.find(x => x.squad === s.squad && x.position === 'Squad leader').last,
          points: 'Sample: goals for the quarter, drill attendance, civilian job, next school.', followUp: U.addDays(d, 90), followDone: 'No' });
        d = U.addDays(d, -ri(80, 100));
      }
    }

    const STATUSES = ['Not Started', 'In Progress', 'Pending Rater Action', 'Pending Senior Rater Action', 'Pending Rated Soldier Action', 'Pending Submission', 'Submitted', 'Accepted/Completed'];
    const evals = [];
    for (const s of soldiers.filter(x => ['SGT', 'SSG', 'SFC', '2LT'].includes(x.rank))) {
      const from = D(-ri(200, 420));
      const isOff = s.rank === '2LT';
      evals.push({ id: id('e'), soldierId: s.id, report: isOff ? 'OER' : 'NCOER', type: r() < 0.85 ? 'Annual' : 'Change of Rater', from, thru: '',
        status: pick(STATUSES), rater: s.position === 'Team leader' ? 'SSG (SL)' : s.position === 'Squad leader' ? 'SFC Roe' : isOff ? 'CPT (CO)' : '2LT Doe',
        sr: s.position === 'Team leader' ? 'SFC Roe' : s.position === 'Squad leader' ? '2LT Doe' : 'CPT (CO)', supp: 'N', submitted: '', notes: '' });
    }

    const awards = [
      { id: id('w'), soldierId: S(5), award: 'AAM', reason: 'Achievement', status: 'Drafted', due: D(20), notes: 'Top shot at qual' },
      { id: id('w'), soldierId: S(12), award: 'ARCOM', reason: 'ETS', status: 'At company', due: D(45), notes: '' },
      { id: id('w'), soldierId: S(2), award: 'AAM', reason: 'Achievement', status: 'Not started', due: D(9), notes: 'State flood response' },
      { id: id('w'), soldierId: S(19), award: 'State award', reason: 'Other', status: 'At battalion', due: D(30), notes: 'Sample state service ribbon' },
    ];

    const promotions = soldiers.filter(x => ['PV2', 'PFC', 'SPC', 'SGT'].includes(x.rank)).slice(0, 12).map(s => ({
      id: id('p'), soldierId: s.id, eligible: r() < 0.6 ? 'Yes' : 'No', board: r() < 0.3 ? D(ri(20, 120)) : '',
      points: s.rank === 'SPC' || s.rank === 'SGT' ? String(ri(220, 520)) : '', school: s.rank === 'SPC' ? 'BLC' : s.rank === 'SGT' ? 'ALC' : 'None',
      schoolStatus: pick(['Not started', 'Scheduled', 'In progress', 'Complete']), schoolDate: r() < 0.4 ? D(ri(10, 200)) : '' }));

    const profiles = [
      { id: id('f'), soldierId: S(30), kind: 'Temporary', end: D(25), aft: 'No' },
      { id: id('f'), soldierId: S(11), kind: 'Temporary', end: D(-3), aft: 'Alternate event' },
      { id: id('f'), soldierId: S(27), kind: 'Permanent', end: '', aft: 'Alternate event' },
    ];

    /* vehicles */
    const vehicles = [];
    const vt = ['M1151 HMMWV', 'M1151 HMMWV', 'M1167 HMMWV', 'M1117 ASV'];
    vehicles.push({ id: id('v'), bumper: '1-6', type: 'M1151 HMMWV', squad: 'PLT HQ', drivers: 2, goal: 2 });
    vehicles.push({ id: id('v'), bumper: '1-7', type: 'M1151 HMMWV', squad: 'PLT HQ', drivers: 1, goal: 2 });
    squads.forEach((sq, i) => ['1', '2', '3'].forEach(n => vehicles.push({ id: id('v'), bumper: `1-${i + 1}${n}`, type: pick(vt), squad: sq, drivers: ri(1, 3), goal: 2 })));
    const B = i => vehicles[i].bumper;
    const faults = [
      { id: id('x'), bumper: B(3), fault: 'Coolant leak at water pump', found: D(-19), nmc: 'Yes', part: 'Water pump', partStatus: 'Ordered', estFix: D(9), owner: 'SGT ' + soldiers[5].last, fixed: '' },
      { id: id('x'), bumper: B(7), fault: 'Turret traverse inoperable', found: D(-33), nmc: 'Yes', part: 'Traverse gearbox', partStatus: 'Not ordered yet', estFix: '', owner: 'SSG ' + soldiers[14].last, fixed: '' },
      { id: id('x'), bumper: B(9), fault: 'Brake light out (left)', found: D(-6), nmc: 'No', part: 'Lamp', partStatus: 'In bin', estFix: D(2), owner: 'SGT ' + soldiers[21].last, fixed: '' },
      { id: id('x'), bumper: B(10), fault: 'Batteries will not hold charge', found: D(-11), nmc: 'Yes', part: 'Batteries (x2)', partStatus: 'Shipped', estFix: D(4), owner: 'SGT ' + soldiers[28].last, fixed: '' },
      { id: id('x'), bumper: B(1), fault: 'Seat belt retractor sticks', found: D(-40), nmc: 'No', part: 'Retractor', partStatus: 'Ordered', estFix: D(15), owner: 'SFC Roe', fixed: '' },
      { id: id('x'), bumper: B(5), fault: 'Fuel filter', found: D(-60), nmc: 'Yes', part: 'Filter', partStatus: 'Installed', estFix: '', owner: 'SGT ' + soldiers[11].last, fixed: D(-52) },
    ];
    const services = [];
    vehicles.forEach((v, i) => {
      services.push({ id: id('y'), bumper: v.bumper, service: 'Annual', interval: 365, due: D(ri(-30, 330)), scheduled: '', done: '' });
      if (i % 3 === 0) services.push({ id: id('y'), bumper: v.bumper, service: 'Semiannual', interval: 182, due: D(ri(-5, 60)), scheduled: '', done: '' });
    });
    services.forEach(x => { if (U.daysLeft(x.due) < 40 && r() < 0.5) x.scheduled = U.addDays(T, ri(1, 20)); });

    /* hand receipt and CDO gear */
    const items = [];
    soldiers.forEach((s, i) => {
      const ser = p => `${p}${String(10000 + i * 37 + ri(0, 30)).slice(-5)}`;
      const signed = D(-ri(20, 600));
      const leader = ['2LT', 'SFC', 'SSG'].includes(s.rank);
      items.push({ id: id('i'), soldierId: s.id, cat: 'Weapon', nomen: s.position === 'Gunner' ? 'M249 SAW' : 'M4A1 carbine', serial: ser('W'), signed });
      if (leader) items.push({ id: id('i'), soldierId: s.id, cat: 'Weapon', nomen: 'M17 pistol', serial: ser('P'), signed });
      items.push({ id: id('i'), soldierId: s.id, cat: 'Optic', nomen: pick(['M68 CCO', 'M150 RCO']), serial: ser('O'), signed });
      items.push({ id: id('i'), soldierId: s.id, cat: 'NODs', nomen: 'AN/PVS-14', serial: ser('N'), signed });
      items.push({ id: id('i'), soldierId: s.id, cat: 'CDO', nomen: 'M50 protective mask', serial: ser('M'), signed });
      if (r() < 0.85) items.push({ id: id('i'), soldierId: s.id, cat: 'CDO', nomen: 'Riot shield + face shield + baton', serial: '', signed });
    });

    /* taskings */
    const orders = [
      { id: id('o'), code: 'WTO 27-02', received: D(-12), issuedBy: 'CO HQ (sample)', notes: 'Monthly tasking order' },
      { id: id('o'), code: 'WTO 27-03', received: D(-3), issuedBy: 'BN S3 (sample)', notes: '' },
      { id: id('o'), code: 'FRAGO 27-01', received: D(-1), issuedBy: 'State JFHQ (sample)', notes: 'Winter storm readiness' },
    ];
    const taskings = [
      { id: id('t'), orderId: orders[0].id, code: 'TO 02-01', title: 'Funeral honors detail (7 PAX)', exec: nd, people: 7, equip: 'Class A, rifles (blank)', notes: '' },
      { id: id('t'), orderId: orders[0].id, code: 'TO 02-02', title: 'Armory open house / recruiting support', exec: U.addDays(nd, 1), people: 4, equip: 'Static display HMMWV', notes: '' },
      { id: id('t'), orderId: orders[1].id, code: 'TO 03-01', title: 'Range detail (ammo point + road guards)', exec: D(40), people: 6, equip: 'LMTV x1', notes: '' },
      { id: id('t'), orderId: orders[1].id, code: 'TO 03-02', title: 'Color guard, state ceremony', exec: D(19), people: 4, equip: 'Colors, Class A', notes: '' },
      { id: id('t'), orderId: orders[2].id, code: 'FR 01-01', title: 'Alert roster call-down test', exec: D(5), people: 0, equip: '', notes: 'Report % reached within 2 hrs' },
      { id: id('t'), orderId: orders[2].id, code: 'FR 01-02', title: 'SAD go-bag inspection', exec: nd, people: 0, equip: '72-hr bag', notes: '' },
    ];
    const tk = i => taskings[i].id;
    const tasks = [
      [0, '1st SQD', 'SSG ' + soldiers[4].last, 'Names submitted', D(-2), 'Done', D(-3)],
      [0, '1st SQD', 'SSG ' + soldiers[4].last, 'Rehearsal done', U.addDays(nd, -1), 'Not started', ''],
      [0, 'PLT HQ', 'SFC Roe', 'Uniform inspection', U.addDays(nd, -1), 'Not started', ''],
      [1, '2nd SQD', 'SSG ' + soldiers[14].last, 'Names submitted', D(1), 'Working', ''],
      [1, 'PLT HQ', 'SFC Roe', 'Vehicle request', D(-1), 'Working', ''],
      [2, '3rd SQD', 'SSG ' + soldiers[24].last, 'Names submitted', D(20), 'Not started', ''],
      [2, '3rd SQD', 'SSG ' + soldiers[24].last, 'Risk assessment', D(30), 'Not started', ''],
      [3, '2nd SQD', 'SSG ' + soldiers[14].last, 'Names submitted', D(2), 'Submitted', ''],
      [3, '2nd SQD', 'SSG ' + soldiers[14].last, 'Rehearsal done', D(17), 'Not started', ''],
      [4, '1st SQD', 'SSG ' + soldiers[4].last, 'Call-down report', D(5), 'Not started', ''],
      [4, '2nd SQD', 'SSG ' + soldiers[14].last, 'Call-down report', D(5), 'Not started', ''],
      [4, '3rd SQD', 'SSG ' + soldiers[24].last, 'Call-down report', D(5), 'Not started', ''],
      [4, 'PLT HQ', 'SPC ' + soldiers[2].last, 'Alert roster updated', D(0), 'Working', ''],
      [5, '1st SQD', 'SSG ' + soldiers[4].last, 'Go-bag checklist', U.addDays(nd, -3), 'Not started', ''],
      [5, '3rd SQD', 'SSG ' + soldiers[24].last, 'Go-bag checklist', U.addDays(nd, -3), 'Working', ''],
    ].map(([t, squad, owner, what, suspense, status, done]) => ({ id: id('k'), taskingId: tk(t), squad, owner, what, suspense, status, done, notes: '' }));

    /* troop to task for the next drill */
    const t2tTasks = [
      { id: id('q'), code: 'CDO', name: 'CDO lanes (formations, non-lethals)', date: nd, block: 'AM', needed: 22, source: 'Training schedule' },
      { id: id('q'), code: 'FHD', name: 'Funeral honors detail', date: nd, block: 'AM', needed: 7, source: 'WTO 27-02' },
      { id: id('q'), code: 'CDO', name: 'CDO lanes (formations, non-lethals)', date: nd, block: 'PM', needed: 22, source: 'Training schedule' },
      { id: id('q'), code: 'PMCS', name: 'PMCS + 5988-E', date: nd, block: 'PM', needed: 6, source: 'Command maintenance' },
      { id: id('q'), code: 'RNG', name: 'M17 qual (leaders)', date: U.addDays(nd, 1), block: 'AM', needed: 8, source: 'Training schedule' },
      { id: id('q'), code: 'OPN', name: 'Armory open house', date: U.addDays(nd, 1), block: 'AM', needed: 4, source: 'WTO 27-02' },
      { id: id('q'), code: 'SAD', name: 'Go-bag inspection + call-down brief', date: U.addDays(nd, 1), block: 'AM', needed: 18, source: 'FRAGO 27-01' },
      { id: id('q'), code: 'AAR', name: 'Recovery + AAR', date: U.addDays(nd, 1), block: 'PM', needed: 34, source: 'Training schedule' },
    ];
    const t2tCells = {};
    const awayOn = (sid, date) => absences.some(a => a.soldierId === sid && date >= a.start && date <= a.end);
    for (const date of [nd, U.addDays(nd, 1)]) for (const block of ['AM', 'PM']) {
      const here = soldiers.filter(s => !awayOn(s.id, date));
      let p = 0;
      for (const t of t2tTasks.filter(x => x.date === date && x.block === block).sort((a, b) => a.needed - b.needed)) {
        for (let k = 0; k < t.needed && p < here.length; k++, p++) t2tCells[`${date}|${block}|${here[p].id}`] = t.code;
      }
    }

    const dutyDetails = [
      { id: id('u'), name: 'CQ (drill)', ranks: 'PV2,PFC,SPC,SGT', days: 1 },
      { id: id('u'), name: 'Armory guard', ranks: 'PV2,PFC,SPC', days: 1 },
      { id: id('u'), name: 'Staff duty NCO (AT)', ranks: 'SGT,SSG', days: 1 },
      { id: id('u'), name: 'Fire guard (AT)', ranks: 'PV2,PFC,SPC', days: 1 },
    ];
    const dutyLog = [];
    for (const d of pastDrills.slice(-5)) {
      for (const det of dutyDetails.slice(0, 2)) {
        const pool = soldiers.filter(s => det.ranks.split(',').includes(s.rank));
        dutyLog.push({ id: id('l'), detail: det.name, soldierId: pick(pool).id, date: d.start, notes: '' });
      }
    }

    const plan90 = [
      ['1. Before your first drill', 'Call the commander and 1SG', 'Get their intent, top priorities and how they want updates before you change anything.', 'PL', 1, 5],
      ['1. Before your first drill', 'Call your PSG; agree who owns what', 'Rule one: never surprise each other in public. Agree how you talk between drills.', 'PL + PSG', 1, 5],
      ['1. Before your first drill', 'Get the alert roster and test it', 'In the Guard, the alert roster is how you reach the platoon between drills. Verify every phone.', 'PL + PSG', 1, 10],
      ['1. Before your first drill', 'Read the training schedule and the next 3 drill plans', 'Find what is already locked so you plan around it.', 'PL', 1, 10],
      ['1. Before your first drill', 'Learn every Soldier\'s civilian job and hometown', 'M-day Soldiers juggle work and school. Knowing it explains attendance problems before they start.', 'PL', 1, 14],
      ['2. First drill weekend', 'Joint inventory and sign the hand receipt', 'Count everything with the outgoing PL. Weapons, NODs and CDO gear by serial number. Once you sign, it is yours.', 'PL', 10, 20],
      ['2. First drill weekend', '1-on-1 with every NCO (20 to 30 min)', 'Ask the 6 questions. Take notes. Do not argue, defend or promise.', 'PL', 10, 20],
      ['2. First drill weekend', 'Walk the armory, motor pool and supply cage', 'Soldiers tell you more where they work than in an office.', 'PL', 10, 20],
      ['2. First drill weekend', 'Pull your Day 1 numbers', 'Drill attendance, medical readiness, quals current, combat power, AFT average. You cannot show progress without a start point.', 'PL + PSG', 10, 20],
      ['3. Between drills (Days 15-45)', 'Pick 3 to 5 quick wins with the PSG', 'A small fix done fast shows them you listened.', 'PL + PSG', 15, 30],
      ['3. Between drills (Days 15-45)', 'Fix the RST backlog', 'Every excused absence needs rescheduled training on the books. Unexcused absences stack toward unsatisfactory participation.', 'PSG', 15, 40],
      ['3. Between drills (Days 15-45)', 'Start a monthly NCO call before drill (1 hr, no slides)', 'Problems, missions, lessons, recommendations. NCOs speak first, you speak last.', 'PL', 15, 30],
      ['3. Between drills (Days 15-45)', 'Initial counseling for the PSG; senior-rater talks with SLs', 'Sets goals and what good looks like.', 'PL', 15, 45],
      ['3. Between drills (Days 15-45)', 'Give each NCO a program to run', 'Alert roster, CDO gear, motor pool, MP quals. One owner each, with a task, a standard and a due date.', 'PL + PSG', 20, 45],
      ['3. Between drills (Days 15-45)', 'Draft leadership philosophy; PSG and SLs mark it up', 'Write it after you listen, so it fits this platoon.', 'PL', 20, 40],
      ['4. Second and third drill (Days 46-90)', 'Publish the leadership philosophy', 'Short and practical: standards, accountability, communication.', 'PL', 46, 50],
      ['4. Second and third drill (Days 46-90)', 'Program owners brief at NCO call', 'Each NCO shows progress on their program.', 'SLs', 46, 75],
      ['4. Second and third drill (Days 46-90)', 'Run a CDO lane you planned yourself', 'Use the CONOP builder. Certify squad leaders as lane OICs.', 'PL + PSG', 46, 80],
      ['4. Second and third drill (Days 46-90)', 'Start AT planning', 'Annual training comes fast. Resource requests go in early.', 'PL', 50, 90],
      ['4. Second and third drill (Days 46-90)', 'Day 90 numbers and the 90-day AAR', 'What worked, what did not, what to keep. NCOs speak first.', 'PL + PSG', 85, 90],
      ['4. Second and third drill (Days 46-90)', 'Brief the commander: results and next 90 days', 'Close the loop with the boss you called on Day 1.', 'PL', 88, 90],
    ].map(([phase, task, why, owner, startDay, dueDay], i) => ({ id: id('n'), phase, task, why, owner, startDay, dueDay,
      status: i < 3 ? 'Done' : i < 5 ? 'In progress' : 'Not started', done: i < 3 ? D(-ri(2, 8)) : '', notes: '' }));

    const nco = [
      { id: id('m'), soldierId: psg.id, date: D(-9), well: 'Squads know CDO formations cold', frustrates: 'RST backlog; awards late', never: 'Saturday NCO huddle', fixFirst: 'Get the overdue awards out', goals: 'MSG, first sergeant', help: 'Back me when I enforce standards', followUp: 'Check award status with readiness NCO', followDone: 'No' },
    ];
    const quickwins = [
      { id: id('w'), problem: 'Alert roster has 6 bad phone numbers', type: 'Admin', owner: 'SPC ' + soldiers[2].last, found: D(-8), target: D(6), status: 'In progress', closed: 'No' },
      { id: id('w'), problem: 'Riot shields stored wet, straps rotting', type: 'Equipment', owner: 'SSG ' + soldiers[24].last, found: D(-8), target: D(20), status: 'Not started', closed: 'No' },
    ];

    const at = drills.find(x => x.kind === 'AT');
    const atStatus = {};
    soldiers.forEach(s => { const x = r(); atStatus[s.id] = x < 0.7 ? 'Going' : x < 0.8 ? 'Excused' : 'Pending'; });
    const packing = ['OCP uniform x4', 'Boots (2 pair)', 'PT uniform x3', 'Eye pro + ear pro', 'Gloves (work + cold)', 'Rain jacket (IPFU/GORE-TEX)',
      'Sleeping system', 'Hygiene kit (14 days)', 'Medications (14 days)', 'ID card + ID tags', 'Assault pack + rucksack', 'Hydration bladder',
      'Helmet + plate carrier', 'M50 mask + carrier', 'Riot shield + baton (if issued)', 'Headlamp (red lens)', 'Phone charger', 'Cash for PX',
      'Copy of orders', 'Civilian employer letter (USERRA)'].map(t => ({ id: id('z'), item: t, done: false }));
    const milestones = [
      [-180, 'Training objectives to the commander'], [-120, 'Resource requests in (ranges, ammo, land, transport)'], [-90, 'Confirm resources; draft CONOP'],
      [-60, 'Packing list and AT roster out; employer letters'], [-45, 'Leader recon of the training site'], [-30, 'Risk assessment (DD 2977) approved'],
      [-14, 'Rehearsals and PCC/PCI standard published'], [-7, 'Load plan; final roster to company'], [0, 'AT starts'],
    ].map(([d, what]) => ({ id: id('j'), tminus: d, what, status: 'Not started' }));

    const docs = {
      conop: {
        unit: '1ST PLT, 999TH MP CO (SAMPLE)', event: 'CIVIL DISTURBANCE OPERATIONS (CDO) LANES', date: nd, location: 'Armory training area', briefer: '2LT DOE',
        mission: `1st PLT, 999th MP CO conducts civil disturbance operations training at the armory training area on ${U.fmt(nd)} IOT certify every squad on crowd control formations and non-lethal capabilities in support of state DSCA readiness.`,
        task: 'Conduct crowd control formations; employ non-lethal capabilities', standard: 'IAW unit CDO SOP and ATP 3-39.33',
        timeline: '0700 | Accountability, draw weapons + CDO gear\n0730 | PCCs / PCIs\n0800 | Safety brief, OC + baton refresher\n0900 | Lane 1: formations and movements\n1130 | Chow\n1230 | Lane 2: crowd control with role players\n1530 | AAR\n1600 | Gear turn-in, recovery\n1630 | Formation, release',
        support: 'OIC | 2LT DOE\nNCOIC | SFC ROE\nSafety | SSG ' + soldiers[4].last.toUpperCase() + '\nCLS | One per squad\nRole players | 3RD SQD (rotating)\nRTO | SPC ' + soldiers[2].last.toUpperCase(),
        pace: 'P | ASIP radio, PLT net\nA | Unit-approved group text\nC | Runner to the CP\nE | 911 / armory front desk',
        endState: 'Every squad certified on formations and non-lethals, gear turned in and accounted for, zero injuries, AAR complete.',
        concept: 'PHASE I, PREP | Rehearsals, gear layout, PCCs, safety brief\nPHASE II, EXECUTE | Lane 1 formations, Lane 2 crowd control with role players\nPHASE III, RECOVER | Gear accountability, cleaning, AAR, sustain/improve',
        eightStep: `Plan event | ${U.fmt(U.addDays(nd, -42))}\nTrain + certify leaders | ${U.fmt(U.addDays(nd, -28))}\nRecon site | ${U.fmt(U.addDays(nd, -21))}\nIssue OPORD | ${U.fmt(U.addDays(nd, -14))}\nRehearse | ${U.fmt(U.addDays(nd, -1))}\nExecute | ${U.fmt(nd)}\nAAR | ${U.fmt(nd)}\nRetrain | ${U.fmt(U.addDays(nd, 28))}`,
        resources: 'Riot shields x30 | G | Locked in\nInert OC trainers | A | Requested\nRole player pads | G | Locked in\nCLS bags x3 | G | Locked in\nMREs + water | R | Not requested',
        keyTasks: 'Certify squad leaders as lane OICs\n100% PCCs on CDO gear\nEvery Soldier through both lanes\nZero injuries; 100% sensitive item accountability',
        medical: 'CLS: one per squad, CLS bags staged at each lane\nNearest ER: county hospital, 12 min\nEvac: POV/ground per SOP; 911 for urgent\nCold weather: warming area in the drill hall',
        risks: 'Cold weather injury | Warming area, layers, leaders check hands and feet\nBlunt trauma in formations | Pads, walk-through first, safety on every lane\nOC exposure | Inert trainers only, decon station on site',
      },
      taskord: {
        marking: 'UNCLASSIFIED', hq: '999th MP CO (SAMPLE)', place: 'Armory (sample)', dtg: '', number: '27-04', event: 'Armory open house',
        refs: '(a) WTO 27-02 (sample)\n(b) Unit SOP\n(c) Armory floor plan',
        tz: 'ROMEO (Eastern Standard Time)',
        why: 'The company hosts an armory open house during January drill to support recruiting and community relations.',
        higher: 'Company directs 1st PLT to provide a static display, a guide team and setup support.',
        who: '1st PLT; supply; recruiting and retention NCO',
        limits: 'Event runs 0900 to 1300 Sunday. No weapons on display without a guard.',
        assumptions: 'Recruiter provides handouts.',
        mission: `1st PLT provides static display and guide support for the armory open house on ${U.fmt(U.addDays(nd, 1))} IOT support recruiting and community relations.`,
        intent: 'Purpose: show the public a professional, squared-away platoon. Key tasks: clean static display, trained guides, accountability of all equipment. End state: event complete, equipment recovered, no incidents.',
        concept: 'Phase 1 plan (now to T-7). Phase 2 prepare (T-7 to T-1). Phase 3 execute (event day). Phase 4 recover and AAR.',
        unitTasks: `1st SQD | Provide a 4-person guide team; rehearse the guide route | ${U.fmt(U.addDays(nd, -3))}\n2nd SQD | Prepare and stage the static display HMMWV | ${U.fmt(nd)}\n3rd SQD | Provide a 2-person equipment guard | ${U.fmt(U.addDays(nd, 1))}`,
        staffTasks: `Supply | Issue display equipment; sign for it on a hand receipt | ${U.fmt(nd)}\nRecruiting NCO | Bring handouts and a sign-in sheet | ${U.fmt(U.addDays(nd, 1))}`,
        coord: 'Timeline: see Annex B\nRehearsal: Saturday 1500, drill hall\nUniform: OCP, patrol cap\nReporting: squad leaders report complete or at risk to the PSG by text',
        logistics: 'Supply issues the display equipment. Water at the guide station.',
        personnel: 'Accountability at 0800 and 1300 formations.',
        medical: 'CLS on site. Nearest ER: county hospital, 12 min.',
        command: 'OIC 2LT Doe; NCOIC SFC Roe. PSG takes over if the OIC is out.',
        control: 'Check-in point: armory front desk.',
        signal: 'P: cell phone; A: unit group text; C: runner; E: 911. POC: 2LT Doe (sample).',
        ack: 'Squad leaders acknowledge to the PSG by text within 24 hours.',
        signer: 'DOE', signerRank: '2LT', signerTitle: 'Platoon Leader',
        annexA: `Stage the static display HMMWV | 2nd SQD | Display ready | ${U.fmt(nd)} | PSG | A\nRehearse the guide route | 1st SQD | Rehearsal done | ${U.fmt(U.addDays(nd, -3))} | PSG | G\nIssue display equipment | Supply | Hand receipt signed | ${U.fmt(nd)} | PSG | G`,
        timelineB: `${U.fmt(U.addDays(nd, -10))} | TASKORD published | PL\n${U.fmt(U.addDays(nd, -9))} | Acknowledgments due | All tasked\n${U.fmt(nd)} | Rehearsal | 1st SQD, 2nd SQD\n${U.fmt(U.addDays(nd, 1))} | Event | All\n${U.fmt(U.addDays(nd, 1))} | AAR | All`,
      },
      trainplan: {
        unit: '1ST PLT, 999TH MP CO (SAMPLE)', pl: '2LT DOE', psg: 'SFC ROE',
        endState: 'Battle tasks trained (T) by annual training. Ready for a state DSCA mission on short notice.',
        mets: 'Conduct Police Operations\nConduct Security and Mobility Support\nConduct Civil Disturbance Operations (DSCA)',
        crosswalk: 'Collective | Conduct a mounted patrol\nCollective | Establish a traffic control point\nCollective | Conduct crowd control operations\nCollective | Conduct a cordon and search\nIndividual | Employ non-lethal capabilities (OC, Taser, baton)\nIndividual | Perform tactical combat casualty care',
        battle: 'Conduct crowd control operations | P | T\nEstablish a traffic control point | U | T\nConduct a mounted patrol | P | T',
        year: 'JAN | CDO lanes + M17 qual\nFEB | TCP lanes\nMAR | Weapons qual (M4/M249)\nAPR | Mounted patrol + PMCS\nMAY | AT prep: CDO certification\nJUN | ANNUAL TRAINING\nJUL | Recovery + AAR\nAUG | AFT + Ht/Wt\nSEP | Detainee ops refresher\nOCT | Land nav + 9-line\nNOV | Gunnery prep\nDEC | Holiday drill: annual briefings',
        resources: 'Training land + ranges | S3 | T-16 | R\nAmmunition (Class V) | S3 | Annual | A\nRole players | BN | T-16 | A\nTransport | BN S4 | T-9 | G\nInert OC / Taser cartridges | S4 | T-9 | R',
        checks: 'Risk assessment (DD 2977) | T-6\nLeader certifications | T-4\nRehearsals | T-3\nRadio checks | T-1\nSensitive item accountability plan | T-1',
      },
    };

    return {
      v: VERSION,
      meta: { unit: '1st PLT, 999th MP CO (SAMPLE)', company: '999th MP CO', battalion: '000th MP BN (sample)', state: 'State (sample)',
        pl: '2LT Doe', psg: 'SFC Roe', armory: 'Armory (sample)', role: 'PL', planStart: D(-12), amberDays: 3,
        squads: ['PLT HQ', ...squads], teams: ['HQ', 'A', 'B', 'C'], counselDays: 90, counselWarn: 14, evalSuspense: 30, unexWarn: 5, unexMax: 9 },
      readinessItems: READINESS, awayCodes: AWAY, forms: [], soldiers, readiness, counselings, evals, awards, promotions, profiles, absences,
      drills, attendance, rst, t2tTasks, t2tCells, dutyDetails, dutyLog, orders, taskings, tasks, vehicles, faults, services, items,
      plan90, nco, quickwins, atStatus, packing, milestones, docs, recall: { started: '', reached: {} },
    };
  }
  return { make, VERSION };
})();
