'use strict';
/* Maintenance meeting, fleet, faults, services, hand receipt + CDO gear */

V.maint = { t: 'Maintenance meeting', r() {
  const S = Store.get();
  const veh = S.vehicles.filter(v => Store.canSee(v, SC.vehicles));
  const vs = veh.map(v => ({ v, st: Store.vehicleStatus(v) }));
  const nmc = vs.filter(x => x.st.nmc), fmc = veh.length - nmc.length;
  const down = [];
  for (const { v, st } of nmc) {
    for (const f of st.faults) down.push({ id: f.id, sc: 'faults', bumper: v.bumper, type: v.type, fault: f.fault, since: f.found, part: f.part, ps: f.partStatus, fix: f.estFix, owner: f.owner });
    for (const sv of st.late) down.push({ id: sv.id, sc: 'services', bumper: v.bumper, type: v.type, fault: `${sv.service} service past variance`, since: Store.serviceStatus(sv).variance, part: '', ps: '', fix: sv.scheduled, owner: '' });
  }
  down.sort((a, b) => (a.since || '').localeCompare(b.since || ''));
  const dcols = [{ l: 'Bumper', v: r => r.bumper, h: r => `<b>${U.esc(r.bumper)}</b>` }, { l: 'Type', v: r => r.type }, { l: 'Fault', v: r => r.fault },
    { l: 'Days down', v: r => -(U.daysLeft(r.since) ?? 0), h: r => { const n = -(U.daysLeft(r.since) ?? 0); return U.pill(`${n}d`, n > 30 ? 'red' : 'amber'); } },
    { l: 'Part', v: r => r.part }, { l: 'Part status', v: r => r.ps, h: r => r.ps === 'Not ordered yet' ? U.pill(r.ps, 'red') : U.esc(r.ps) }, { l: 'Est. fix', v: r => r.fix, h: r => U.fmt(r.fix) }, { l: 'Owner', v: r => r.owner }];
  const svc = S.services.filter(x => Store.canSee(x, SC.services) && !x.done && ['amber', 'red'].includes(Store.serviceStatus(x).c));
  const notOrdered = S.faults.filter(f => !f.fixed && f.partStatus === 'Not ordered yet' && Store.canSee(f, SC.faults));
  const gaps = veh.filter(v => (+v.goal || 0) > (+v.drivers || 0));
  return `${UI.head(`Weekly maintenance meeting`, `${U.esc(S.meta.unit)} · ${veh.length} vehicles · as of ${U.fmtLong(U.today())}. Your motor sergeant and your maintenance SOP win.`, '<button class="btn" data-act="print">Print</button>')}
    <div class="kpis">${UI.kpi('Combat power', `${fmc}/${veh.length}`, nmc.length ? 'amber' : 'green', '', veh.length ? `${Math.round(fmc / veh.length * 100)}% FMC` : '')}
      ${UI.kpi('NMC', nmc.length, nmc.length ? 'red' : 'green')}${UI.kpi('Parts not ordered', notOrdered.length, notOrdered.length ? 'red' : 'green')}
      ${UI.kpi('Services due / late', svc.length, svc.length ? 'amber' : 'green', '#/services')}${UI.kpi('Driver gaps', gaps.length, gaps.length ? 'amber' : 'green', '#/fleet')}</div>
    ${UI.card('A. Down (NMC), oldest first', UI.table('mDown', down, dcols, { rowAttr: r => `data-act="edit" data-sc="${r.sc}" data-id="${r.id}"`, empty: 'Every vehicle is FMC.' }))}
    <div class="cols2">
      ${UI.card('B. Services due in 30 days or late', UI.table('mSvc', svc, SC.services.cols.map(c => typeof c === 'string' ? UI.colFromField(SC.services, c) : c), { sc: 'services', sortCol: 0, empty: 'Nothing due.' }))}
      ${UI.card('C. Driver licensing gaps', UI.table('mGap', gaps, [{ l: 'Bumper', v: r => r.bumper }, { l: 'Type', v: r => r.type }, { l: 'Licensed', v: r => +r.drivers }, { l: 'Goal', v: r => +r.goal }, { l: 'Gap', v: r => r.goal - r.drivers, h: r => U.pill(r.goal - r.drivers, 'amber') }], { sc: 'vehicles', empty: 'No gaps.' }))}
    </div>
    ${UI.card('Ask your motor sergeant', `<ol class="qs"><li>What's our combat power, and what's the next truck to come back?</li><li>Which parts haven't been ordered yet, and why?</li><li>What services come due in the next 30 days?</li><li>Is every fault written on the 5988-E?</li><li>Who needs a license, and when is the next driver's training?</li></ol>
      <p class="muted small">Walk the line too: -10 open on every truck, before-operations PMCS done, every fault on the 5988-E.</p>`)}`;
} };

V.fleet = { t: 'Fleet', r() {
  const cols = [{ l: 'Status', v: r => Store.vehicleStatus(r).nmc ? 0 : 1, h: r => Store.vehicleStatus(r).nmc ? U.pill('NMC', 'red') : U.pill('FMC', 'green') },
    ...['bumper', 'type', 'squad', 'drivers', 'goal'].map(k => UI.colFromField(SC.vehicles, k)),
    { l: 'Open faults', v: r => Store.openFaults(r.bumper).length, h: r => { const n = Store.openFaults(r.bumper).length; return n ? U.pill(n, 'amber') : ''; } }];
  return `${UI.head('Fleet', 'One row per vehicle. Status turns NMC when an open fault makes it NMC or a service is past variance.')}${UI.list('vehicles', { cols })}`;
} };
V.faults = { t: 'Faults (5988-E)', r() {
  const S = Store.get(), st = UI.vs('faults'), all = st.tab === 'all';
  return `${UI.head('Faults: the 5988-E log', 'One row per fault. Type the date fixed to close it; never delete a row.', UI.tabs('faults', [['open', 'Open'], ['all', 'All']], all ? 'all' : 'open'))}
    ${UI.list('faults', { rows: S.faults.filter(f => all || !f.fixed) })}`;
} };
V.services = { t: 'Services', r: () => `${UI.head('Services', 'Variance ends at the due date + 10% of the interval. Past variance makes the vehicle NMC.')}${UI.list('services')}` };

V.hr = { t: 'Hand receipt & CDO gear', r() {
  const S = Store.get(), st = UI.vs('items'), cat = st.tab || 'All';
  const vis = S.items.filter(i => Store.canSee(i, SC.items));
  const cats = ['All', 'Weapon', 'Optic', 'NODs', 'Comms', 'CDO', 'Other'];
  const n = c => vis.filter(i => c === 'All' || i.cat === c).length;
  const noSig = vis.filter(i => !i.signed).length;
  return `${UI.head('Hand receipt & CDO gear', 'What each Soldier is signed for: weapons, optics, NODs and civil disturbance gear. Serial numbers here are made up.')}
    <div class="kpis">${cats.slice(1).map(c => UI.kpi(c, n(c))).join('')}${UI.kpi('No signature date', noSig, noSig ? 'amber' : 'green')}</div>
    ${UI.tabs('items', cats.map(c => [c, c]), cat)}
    ${UI.list('items', { rows: S.items.filter(i => cat === 'All' || i.cat === cat) })}`;
} };
