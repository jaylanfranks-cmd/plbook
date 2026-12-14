'use strict';
/* Data layer. Today: browser storage. Later: the same calls go to the shared online database. */
const RANKS = ['PV1','PV2','PFC','SPC','CPL','SGT','SSG','SFC','MSG','1SG','SGM','CSM','WO1','CW2','CW3','CW4','CW5','2LT','1LT','CPT','MAJ','LTC','COL'];
const ROLE_ORDER = { 'Platoon leader': 0, 'Platoon sergeant': 1, 'Squad leader': 2, 'Team leader': 3 };

const Store = (() => {
  const KEY = 'plbook.v1';
  let s = null, smap = new Map();

  function load() {
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || s.v !== Seed.VERSION) { s = Seed.make(); persist(); }
    fill(); index();
    return s;
  }
  function fill() { if (!s.forms) s.forms = []; }   // lists added after the first release
  function index() { smap = new Map(s.soldiers.map(x => [x.id, x])); }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.error(e); } }
  const persistSoon = U.debounce(persist, 120);
  const tellSync = () => { if (typeof Sync !== 'undefined') Sync.changed(); };
  const tellFiles = () => { if (typeof Files !== 'undefined') Files.changed(); };   // computer version: Office files follow every change, local or synced
  /* fromRemote = the change came from the online database, so do not send it back */
  function save(fromRemote) { index(); persistSoon(); if (!fromRemote) tellSync(); tellFiles(); }
  function reset() { const role = s && s.meta.role; s = Seed.make(); if (role) s.meta.role = role; persist(); index(); tellSync(); tellFiles(); }
  function replace(obj, fromRemote) {
    if (!obj || !obj.soldiers) throw new Error('Not a PL Book file');
    const role = s && s.meta.role; s = obj; s.v = Seed.VERSION; if (role && !fromRemote) s.meta.role = role;
    fill(); persist(); index(); if (!fromRemote) tellSync(); tellFiles();
  }

  const get = () => s;
  const soldier = id => smap.get(id);
  const label = id => { const x = smap.get(id); return x ? `${x.rank} ${x.last}, ${x.first[0]}.` : '(removed)'; };
  const short = id => { const x = smap.get(id); return x ? `${x.rank} ${x.last}` : '(removed)'; };

  /* ---------- roles: PL and PSG see all; SL sees own squad ---------- */
  const mySquad = () => (s.meta.role || '').startsWith('SL:') ? s.meta.role.slice(3) : null;
  const isLeader = () => !mySquad();
  const seesSquad = sq => { const m = mySquad(); return !m || m === sq; };
  function squadOf(rec, sc) {
    if (!sc) return null;
    if (sc.soldier) { const x = smap.get(rec.soldierId); return x ? x.squad : null; }
    if (sc.squadOf) return sc.squadOf(rec);
    return null;
  }
  function canSee(rec, sc) {
    if (sc && sc.leaderOnly && !isLeader()) return false;
    const sq = squadOf(rec, sc);
    return sq == null ? true : seesSquad(sq);
  }
  function canEdit(rec, sc) {
    if (isLeader()) return true;
    if (sc && (sc.leaderOnly || sc.leaderEdit)) return false;
    const sq = rec ? squadOf(rec, sc) : null;
    return sq != null && sq === mySquad();
  }
  function seniority(a, b) {
    const sq = s.meta.squads;
    return (sq.indexOf(a.squad) - sq.indexOf(b.squad)) || (a.team === 'HQ' ? -1 : 0) - (b.team === 'HQ' ? -1 : 0) || a.team.localeCompare(b.team)
      || ((ROLE_ORDER[a.position] ?? 9) - (ROLE_ORDER[b.position] ?? 9)) || (RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank)) || a.last.localeCompare(b.last);
  }
  const soldiers = () => s.soldiers.filter(x => seesSquad(x.squad)).sort(seniority);

  /* ---------- computed status ---------- */
  function lastCounsel(sid) {
    let d = '';
    for (const c of s.counselings) if (c.soldierId === sid && c.date > d) d = c.date;
    return d;
  }
  function itemStatus(sid, it) {
    if (it.k === 'counsel') {
      const last = lastCounsel(sid);
      if (!last) return { t: 'NONE', c: 'gray', left: null, last: '' };
      const due = U.addDays(last, s.meta.counselDays), left = U.daysLeft(due);
      return { last, due, left, t: left < 0 ? 'LATE' : left <= s.meta.counselWarn ? 'DUE SOON' : 'OK', c: left < 0 ? 'red' : left <= s.meta.counselWarn ? 'amber' : 'green' };
    }
    const last = (s.readiness[sid] || {})[it.k];
    if (last === 'NA') return { t: 'N/A', c: 'na', left: null, last };
    if (!last) return { t: 'MISSING', c: 'gray', left: null, last: '' };
    const due = U.addDays(last, it.days), left = U.daysLeft(due);
    return { last, due, left, t: left < 0 ? 'OVERDUE' : left <= it.warn ? 'DUE SOON' : 'OK', c: left < 0 ? 'red' : left <= it.warn ? 'amber' : 'green' };
  }
  const COUNSEL_ITEM = () => ({ k: 'counsel', l: 'Counseling', g: 'Admin', days: s.meta.counselDays, warn: s.meta.counselWarn, nd: 0 });
  const allItems = () => [...s.readinessItems, COUNSEL_ITEM()];

  function activeProfile(sid) {
    const T = U.today();
    return s.profiles.find(p => p.soldierId === sid && (p.kind === 'Permanent' || (p.end && p.end >= T)));
  }
  function deployable(sid) {
    const reasons = [];
    for (const it of s.readinessItems) if (it.nd) { const st = itemStatus(sid, it); if (st.c === 'red' || st.t === 'MISSING') reasons.push(`${it.l} ${st.t.toLowerCase()}`); }
    const p = activeProfile(sid);
    if (p && (p.kind === 'Permanent' || p.aft === 'No')) reasons.push(`${p.kind.toLowerCase()} profile`);
    return { ok: reasons.length === 0, reasons };
  }
  function awayOn(sid, date) { return s.absences.find(a => a.soldierId === sid && date >= a.start && date <= (a.end || a.start)); }
  function unexPeriods(sid) {
    const from = U.addDays(U.today(), -365); let n = 0;
    for (const d of s.drills) if (d.start >= from && d.start <= U.today()) { if ((s.attendance[d.id] || {})[sid] === 'U') n += d.muta || 4; }
    return n;
  }
  const nextDrill = () => s.drills.filter(d => d.end >= U.today()).sort((a, b) => a.start.localeCompare(b.start))[0];
  const upcomingDrill = () => s.drills.filter(d => d.start > U.today()).sort((a, b) => a.start.localeCompare(b.start))[0];

  const EVAL_DONE = ['Accepted/Completed'], EVAL_SENT = ['Submitted'];
  function evalCalc(e) {
    let thru = e.thru;
    if (!thru && e.type === 'Annual' && e.from) thru = U.addDays(U.addMonths(e.from, 12), -1);
    const due = thru ? U.addDays(thru, s.meta.evalSuspense) : '';
    const left = due ? U.daysLeft(due) : null;
    let flag, c;
    if (EVAL_DONE.includes(e.status)) { flag = 'DONE'; c = 'na'; }
    else if (EVAL_SENT.includes(e.status)) { flag = 'SENT'; c = 'blue'; }
    else if (left == null) { flag = 'NEED DATE'; c = 'gray'; }
    else if (left < 0) { flag = 'OVERDUE'; c = 'red'; }
    else if (left <= 14) { flag = 'RED'; c = 'red'; }
    else if (left <= 60) { flag = 'YELLOW'; c = 'amber'; }
    else { flag = 'GREEN'; c = 'green'; }
    return { thru, due, left, flag, c, hqda: thru ? U.addDays(thru, 90) : '' };
  }
  function taskFlag(t) {
    if (t.status === 'Done') return { t: 'DONE', c: 'na', left: null };
    if (!t.suspense) return { t: 'NO DATE', c: 'gray', left: null };
    const left = U.daysLeft(t.suspense);
    return { left, t: left <= 0 ? 'RED' : left <= s.meta.amberDays ? 'AMBER' : 'GREEN', c: left <= 0 ? 'red' : left <= s.meta.amberDays ? 'amber' : 'green' };
  }
  const openFaults = bumper => s.faults.filter(f => f.bumper === bumper && !f.fixed);
  function serviceStatus(sv) {
    if (sv.done) return { t: 'Done', c: 'na', left: null };
    if (!sv.due) return { t: 'No date', c: 'gray', left: null };
    const variance = U.addDays(sv.due, Math.floor((+sv.interval || 0) * 0.1));
    const left = U.daysLeft(sv.due);
    if (U.today() > variance) return { t: 'PAST VARIANCE (NMC)', c: 'red', left, variance };
    if (left < 0) return { t: 'In variance', c: 'amber', left, variance };
    if (left <= 30) return { t: 'Due in 30 days', c: 'amber', left, variance };
    return { t: 'OK', c: 'green', left, variance };
  }
  function vehicleStatus(v) {
    const nmcF = openFaults(v.bumper).filter(f => f.nmc === 'Yes');
    const late = s.services.filter(x => x.bumper === v.bumper && serviceStatus(x).c === 'red');
    return { nmc: nmcF.length > 0 || late.length > 0, faults: nmcF, late };
  }
  const vehicleSquad = bumper => (s.vehicles.find(v => v.bumper === bumper) || {}).squad || null;
  const taskingSquads = tid => [...new Set(s.tasks.filter(t => t.taskingId === tid).map(t => t.squad))];

  return { load, save, reset, replace, get, soldier, label, short, soldiers, seniority, mySquad, isLeader, seesSquad, canSee, canEdit, squadOf,
    itemStatus, allItems, lastCounsel, activeProfile, deployable, awayOn, unexPeriods, nextDrill, upcomingDrill, evalCalc, taskFlag,
    openFaults, serviceStatus, vehicleStatus, vehicleSquad, taskingSquads, KEY };
})();
