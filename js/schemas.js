'use strict';
/* Every editable list is described once here. Forms, tables, search and permissions all read from it. */
const SQ = () => Store.get().meta.squads;
const TM = () => Store.get().meta.teams;
const SC = {
  soldiers: { coll: 'soldiers', title: 'Soldier', squadOf: r => r.squad, fields: [
    { k: 'rank', l: 'Rank', t: 'select', o: () => RANKS, req: 1 }, { k: 'last', l: 'Last name', req: 1 }, { k: 'first', l: 'First name', req: 1 },
    { k: 'squad', l: 'Squad', t: 'select', o: SQ, req: 1 }, { k: 'team', l: 'Team', t: 'select', o: TM, req: 1 },
    { k: 'position', l: 'Position' }, { k: 'mos', l: 'MOS' }, { k: 'phone', l: 'Phone', t: 'tel' },
    { k: 'employer', l: 'Civilian employer / school' }, { k: 'hometown', l: 'Hometown' }, { k: 'driveMin', l: 'Drive to armory (min)', t: 'number' },
    { k: 'dor', l: 'Date of rank', t: 'date' }, { k: 'arrived', l: 'Date arrived', t: 'date' }, { k: 'ets', l: 'ETS', t: 'date' },
    { k: 'notes', l: 'Notes', t: 'textarea' }] },

  counselings: { coll: 'counselings', title: 'Counseling', soldier: true, sort: ['date', -1], fields: [
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 }, { k: 'date', l: 'Date', t: 'date', req: 1, def: () => U.today() },
    { k: 'type', l: 'Type', t: 'select', o: ['Initial', 'Monthly', 'Quarterly', 'Event', 'Performance', 'Promotion', 'Separation'] },
    { k: 'by', l: 'Counseled by' }, { k: 'points', l: 'Key points', t: 'textarea' },
    { k: 'followUp', l: 'Follow-up by', t: 'date' }, { k: 'followDone', l: 'Follow-up done?', t: 'select', o: ['No', 'Yes'] }],
    cols: ['date', 'soldierId', 'type', 'by', 'followUp', { l: 'Follow-up', v: r => r.followDone === 'Yes' ? 'Done' : r.followUp ? U.daysLeft(r.followUp) : '',
      h: r => r.followDone === 'Yes' ? U.pill('Done', 'na') : r.followUp ? U.pill(U.leftText(U.daysLeft(r.followUp)), U.ragOf(U.daysLeft(r.followUp), 14)) : '' }] },

  evals: { coll: 'evals', title: 'Evaluation', soldier: true, fields: [
    { k: 'soldierId', l: 'Rated Soldier', t: 'soldier', req: 1 }, { k: 'report', l: 'Report', t: 'select', o: ['NCOER', 'OER'] },
    { k: 'type', l: 'Eval type', t: 'select', o: ['Annual', 'Change of Rater', 'Extended Annual', 'Complete the Record', 'Relief for Cause', 'Senior Rater Option', '60-Day Option', 'Change of Duty', 'Other'] },
    { k: 'from', l: 'FROM date', t: 'date' }, { k: 'thru', l: 'THRU date (blank for Annual)', t: 'date' },
    { k: 'status', l: 'Status', t: 'select', o: ['Not Started', 'In Progress', 'Pending Rater Action', 'Pending Senior Rater Action', 'Pending Supplementary Review', 'Pending Rated Soldier Action', 'Pending Submission', 'Submitted', 'Accepted/Completed', 'Returned for Corrections'] },
    { k: 'rater', l: 'Rater' }, { k: 'sr', l: 'Senior rater' }, { k: 'supp', l: 'Supp review needed?', t: 'select', o: ['N', 'Y'] },
    { k: 'submitted', l: 'Date submitted', t: 'date' }, { k: 'notes', l: 'Notes', t: 'textarea' }],
    cols: [{ l: 'Flag', v: r => Store.evalCalc(r).left ?? 9999, h: r => { const c = Store.evalCalc(r); return U.pill(c.flag, c.c); } },
      { l: 'Due (unit)', v: r => Store.evalCalc(r).due, h: r => { const c = Store.evalCalc(r); return c.due ? `${U.fmt(c.due)} <small class="muted">${U.leftText(c.left)}</small>` : ''; } },
      'soldierId', 'report', 'type', { l: 'THRU', v: r => Store.evalCalc(r).thru, h: r => U.fmt(Store.evalCalc(r).thru) }, 'status', 'rater', 'sr'],
    sortCol: 0 },

  awards: { coll: 'awards', title: 'Award', soldier: true, sort: ['due', 1], fields: [
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 }, { k: 'award', l: 'Award', t: 'select', o: ['AAM', 'ARCOM', 'MSM', 'State award', 'Other'] },
    { k: 'reason', l: 'Reason', t: 'select', o: ['Achievement', 'PCS', 'ETS', 'Retirement', 'Other'] },
    { k: 'status', l: 'Status', t: 'select', o: ['Not started', 'Drafted', 'At company', 'At battalion', 'Approved', 'Presented'] },
    { k: 'due', l: 'Need it by', t: 'date' }, { k: 'notes', l: 'Notes', t: 'textarea' }],
    cols: ['due', 'soldierId', 'award', 'reason', 'status', 'notes'] },

  promotions: { coll: 'promotions', title: 'Promotion / school', soldier: true, fields: [
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 }, { k: 'eligible', l: 'Eligible for promotion?', t: 'select', o: ['Yes', 'No'] },
    { k: 'board', l: 'Board date', t: 'date' }, { k: 'points', l: 'Promotion points', t: 'number' },
    { k: 'school', l: 'Next school', t: 'select', o: ['None', 'BLC', 'ALC', 'SLC', 'MP functional course', 'Other'] },
    { k: 'schoolStatus', l: 'School status', t: 'select', o: ['Not started', 'Scheduled', 'In progress', 'Complete'] }, { k: 'schoolDate', l: 'School date', t: 'date' }],
    cols: ['soldierId', 'eligible', 'board', 'points', 'school', 'schoolStatus', 'schoolDate'] },

  profiles: { coll: 'profiles', title: 'Profile', soldier: true, note: 'Type and end date only. No diagnosis or medical details.', fields: [
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 }, { k: 'kind', l: 'Temporary or permanent', t: 'select', o: ['Temporary', 'Permanent'] },
    { k: 'end', l: 'End date', t: 'date' }, { k: 'aft', l: 'Can take the AFT?', t: 'select', o: ['Yes', 'No', 'Alternate event'] }],
    cols: ['soldierId', 'kind', 'end', 'aft', { l: 'Status', v: r => r.kind === 'Permanent' ? 0 : U.daysLeft(r.end) ?? -9999,
      h: r => r.kind === 'Permanent' ? U.pill('Permanent', 'blue') : !r.end ? U.pill('No end date', 'gray') : U.daysLeft(r.end) < 0 ? U.pill('Expired: close it', 'amber') : U.pill(`Ends in ${U.daysLeft(r.end)}d`, 'green') }] },

  absences: { coll: 'absences', title: 'Absence', soldier: true, sort: ['start', 1], fields: [
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 }, { k: 'code', l: 'Type', t: 'select', o: () => Store.get().awayCodes.map(c => [c.c, `${c.c}: ${c.l}`]), req: 1 },
    { k: 'start', l: 'First day', t: 'date', req: 1, def: () => U.today() }, { k: 'end', l: 'Last day', t: 'date', req: 1 }, { k: 'notes', l: 'Notes' }],
    cols: [{ l: 'Status', v: r => r.start, h: r => { const T = U.today(); return r.end < T ? U.pill('Back', 'na') : r.start <= T ? U.pill('OUT NOW', 'red') : U.pill(`In ${U.daysLeft(r.start)}d`, 'amber'); } },
      'soldierId', 'code', 'start', 'end', 'notes'] },

  rst: { coll: 'rst', title: 'Rescheduled training (RST)', soldier: true, fields: [
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 },
    { k: 'drillId', l: 'Drill missed', t: 'select', o: () => Store.get().drills.filter(d => d.kind === 'Drill').map(d => [d.id, `${U.fmt(d.start)} drill`]) },
    { k: 'periods', l: 'Periods owed', t: 'number', def: () => 4 }, { k: 'makeup', l: 'Make-up date', t: 'date' },
    { k: 'status', l: 'Status', t: 'select', o: ['Not scheduled', 'Scheduled', 'Completed'] }, { k: 'notes', l: 'Notes' }],
    cols: ['soldierId', { l: 'Drill missed', v: r => (Store.get().drills.find(d => d.id === r.drillId) || {}).start, h: r => U.fmt((Store.get().drills.find(d => d.id === r.drillId) || {}).start) },
      'periods', 'makeup', { l: 'Status', v: r => r.status, h: r => U.pill(r.status, r.status === 'Completed' ? 'na' : r.status === 'Scheduled' ? 'green' : 'red') }] },

  drills: { coll: 'drills', title: 'Drill / event', leaderEdit: 1, sort: ['start', 1], fields: [
    { k: 'kind', l: 'Type', t: 'select', o: ['Drill', 'AT', 'Other'] }, { k: 'start', l: 'Start', t: 'date', req: 1 }, { k: 'end', l: 'End', t: 'date', req: 1 },
    { k: 'muta', l: 'Drill periods (MUTA)', t: 'number', def: () => 4 }, { k: 'location', l: 'Location' }, { k: 'focus', l: 'Training focus', t: 'textarea' }] },

  vehicles: { coll: 'vehicles', title: 'Vehicle', squadOf: r => r.squad, sort: ['bumper', 1], fields: [
    { k: 'bumper', l: 'Bumper #', req: 1 }, { k: 'type', l: 'Type' }, { k: 'squad', l: 'Squad', t: 'select', o: SQ },
    { k: 'drivers', l: 'Licensed drivers', t: 'number' }, { k: 'goal', l: 'Driver goal', t: 'number', def: () => 2 }] },

  faults: { coll: 'faults', title: 'Fault (5988-E)', squadOf: r => Store.vehicleSquad(r.bumper), sort: ['found', 1], fields: [
    { k: 'bumper', l: 'Bumper #', t: 'select', o: () => Store.get().vehicles.map(v => v.bumper), req: 1 }, { k: 'fault', l: 'Fault (from the 5988-E)', req: 1 },
    { k: 'found', l: 'Date found', t: 'date', def: () => U.today() }, { k: 'nmc', l: 'Makes it NMC?', t: 'select', o: ['No', 'Yes'] },
    { k: 'part', l: 'Part needed' }, { k: 'partStatus', l: 'Part status', t: 'select', o: ['Not ordered yet', 'Ordered', 'Shipped', 'In bin', 'Installed', 'No part needed'] },
    { k: 'estFix', l: 'Est. fix', t: 'date' }, { k: 'owner', l: 'Owner' }, { k: 'fixed', l: 'Date fixed (closes it)', t: 'date' }],
    cols: [{ l: 'Open', v: r => r.fixed ? 1 : 0, h: r => r.fixed ? U.pill('Closed', 'na') : r.nmc === 'Yes' ? U.pill('NMC', 'red') : U.pill('Open', 'amber') },
      'bumper', 'fault', 'found', { l: 'Days open', v: r => r.fixed ? -1 : -U.daysLeft(r.found), h: r => r.fixed ? '' : String(-U.daysLeft(r.found)) }, 'part', 'partStatus', 'estFix', 'owner'] },

  services: { coll: 'services', title: 'Service', squadOf: r => Store.vehicleSquad(r.bumper), sort: ['due', 1], fields: [
    { k: 'bumper', l: 'Bumper #', t: 'select', o: () => Store.get().vehicles.map(v => v.bumper), req: 1 },
    { k: 'service', l: 'Service', t: 'select', o: ['Annual', 'Semiannual', 'Quarterly', 'Other'] }, { k: 'interval', l: 'Interval (days)', t: 'number', def: () => 365 },
    { k: 'due', l: 'Due date', t: 'date', req: 1 }, { k: 'scheduled', l: 'Scheduled', t: 'date' }, { k: 'done', l: 'Date done', t: 'date' }],
    cols: [{ l: 'Status', v: r => Store.serviceStatus(r).left ?? 9999, h: r => { const x = Store.serviceStatus(r); return U.pill(x.t, x.c); } },
      'bumper', 'service', 'due', { l: 'Days to due', v: r => Store.serviceStatus(r).left ?? 9999, h: r => U.leftText(Store.serviceStatus(r).left) }, 'scheduled', 'done'], sortCol: 0 },

  items: { coll: 'items', title: 'Hand receipt item', soldier: true, fields: [
    { k: 'soldierId', l: 'Signed to', t: 'soldier', req: 1 }, { k: 'cat', l: 'Category', t: 'select', o: ['Weapon', 'Optic', 'NODs', 'Comms', 'CDO', 'Other'] },
    { k: 'nomen', l: 'Item', req: 1 }, { k: 'serial', l: 'Serial #' }, { k: 'signed', l: 'Hand receipt signed', t: 'date' }],
    cols: ['soldierId', 'cat', 'nomen', 'serial', 'signed'] },

  orders: { coll: 'orders', title: 'Order', leaderEdit: 1, fields: [
    { k: 'code', l: 'Order ID', req: 1 }, { k: 'received', l: 'Date received', t: 'date', def: () => U.today() }, { k: 'issuedBy', l: 'Issued by' }, { k: 'notes', l: 'Notes' }] },
  taskings: { coll: 'taskings', title: 'Tasking', leaderEdit: 1, fields: [
    { k: 'orderId', l: 'Order', t: 'select', o: () => Store.get().orders.map(o => [o.id, o.code]), req: 1 }, { k: 'code', l: 'Tasking ID', req: 1 },
    { k: 'title', l: 'What it is', req: 1 }, { k: 'exec', l: 'Day of execution', t: 'date' }, { k: 'people', l: 'People needed', t: 'number' },
    { k: 'equip', l: 'Vehicles or equipment' }, { k: 'notes', l: 'Notes' }] },
  tasks: { coll: 'tasks', title: 'Task (owed to you)', squadOf: r => r.squad, fields: [
    { k: 'taskingId', l: 'Tasking', t: 'select', o: () => Store.get().taskings.map(t => [t.id, `${t.code}: ${t.title}`]), req: 1 },
    { k: 'squad', l: 'Squad / section', t: 'select', o: () => [...SQ(), 'Supply', 'Other'], req: 1 }, { k: 'owner', l: 'Owner (name)' },
    { k: 'what', l: 'What is due', t: 'select', o: ['Names submitted', 'Risk assessment', 'Vehicle request', 'Equipment list', 'Rehearsal done', 'Uniform inspection', 'Brief back', 'Call-down report', 'Go-bag checklist', 'Alert roster updated', 'Other'] },
    { k: 'suspense', l: 'Suspense', t: 'date', req: 1 }, { k: 'status', l: 'Status', t: 'select', o: ['Not started', 'Working', 'Submitted', 'Done'] },
    { k: 'done', l: 'Date done', t: 'date' }, { k: 'notes', l: 'Notes' }] },

  t2tTasks: { coll: 't2tTasks', title: 'Troop-to-task task', leaderEdit: 1, fields: [
    { k: 'code', l: 'Code (2-5 letters)', req: 1 }, { k: 'name', l: 'Task', req: 1 }, { k: 'source', l: 'Where it came from' },
    { k: 'date', l: 'Date', t: 'date', req: 1 }, { k: 'block', l: 'Block', t: 'select', o: ['AM', 'PM'] }, { k: 'needed', l: 'People needed', t: 'number', req: 1 }] },

  dutyDetails: { coll: 'dutyDetails', title: 'Duty detail', leaderEdit: 1, fields: [
    { k: 'name', l: 'Detail name', req: 1 }, { k: 'ranks', l: 'Ranks who pull it (comma list)', def: () => 'PV2,PFC,SPC' }, { k: 'days', l: 'Days it lasts', t: 'number', def: () => 1 }] },
  dutyLog: { coll: 'dutyLog', title: 'Duty log entry', soldier: true, sort: ['date', -1], fields: [
    { k: 'date', l: 'Date', t: 'date', req: 1, def: () => U.today() }, { k: 'detail', l: 'Detail', t: 'select', o: () => Store.get().dutyDetails.map(d => d.name), req: 1 },
    { k: 'soldierId', l: 'Soldier', t: 'soldier', req: 1 }, { k: 'notes', l: 'Notes' }],
    cols: ['date', 'detail', 'soldierId', 'notes'] },

  plan90: { coll: 'plan90', title: '90-day task', leaderEdit: 1, fields: [
    { k: 'phase', l: 'Phase', req: 1 }, { k: 'task', l: 'Task', req: 1 }, { k: 'why', l: 'Why it matters', t: 'textarea' }, { k: 'owner', l: 'Owner' },
    { k: 'startDay', l: 'Start day', t: 'number' }, { k: 'dueDay', l: 'Due day', t: 'number', req: 1 },
    { k: 'status', l: 'Status', t: 'select', o: ['Not started', 'In progress', 'Done', 'Dropped'] }, { k: 'done', l: 'Done date', t: 'date' }, { k: 'notes', l: 'Notes', t: 'textarea' }] },
  nco: { coll: 'nco', title: 'NCO 1-on-1', leaderOnly: 1, fields: [
    { k: 'soldierId', l: 'NCO', t: 'soldier', req: 1 }, { k: 'date', l: 'Date met', t: 'date', def: () => U.today() },
    { k: 'well', l: 'What does the PLT do well?', t: 'textarea' }, { k: 'frustrates', l: 'What frustrates you?', t: 'textarea' },
    { k: 'never', l: 'What should never change?', t: 'textarea' }, { k: 'fixFirst', l: 'If you were PL, what would you fix first?', t: 'textarea' },
    { k: 'goals', l: 'Career goals', t: 'textarea' }, { k: 'help', l: 'How can I help you succeed?', t: 'textarea' },
    { k: 'followUp', l: 'My follow-up', t: 'textarea' }, { k: 'followDone', l: 'Follow-up done?', t: 'select', o: ['No', 'Yes'] }],
    cols: ['date', 'soldierId', 'fixFirst', 'followUp', 'followDone'] },
  quickwins: { coll: 'quickwins', title: 'Quick win', leaderEdit: 1, fields: [
    { k: 'problem', l: 'Problem', req: 1 }, { k: 'type', l: 'Type', t: 'select', o: ['Admin', 'Equipment', 'Quality of life', 'Training', 'Other'] },
    { k: 'owner', l: 'Owner' }, { k: 'found', l: 'Found on', t: 'date', def: () => U.today() }, { k: 'target', l: 'Target date', t: 'date' },
    { k: 'status', l: 'Status', t: 'select', o: ['Not started', 'In progress', 'Done', 'Dropped'] }, { k: 'closed', l: 'Closed out loud?', t: 'select', o: ['No', 'Yes'] }],
    cols: ['problem', 'type', 'owner', 'target', 'status', 'closed'] },
  milestones: { coll: 'milestones', title: 'AT milestone', leaderEdit: 1, fields: [
    { k: 'tminus', l: 'Days before AT (e.g. -90)', t: 'number', req: 1 }, { k: 'what', l: 'Milestone', req: 1 },
    { k: 'status', l: 'Status', t: 'select', o: ['Not started', 'In progress', 'Done'] }] },
  // DA form worksheets (js/forms.js draws them; this only says who sees and edits them)
  forms: { coll: 'forms', title: 'Form', squadOf: r => (Store.soldier(r.soldierId) || {}).squad || r.squad || null, fields: [] },
};
for (const [k, v] of Object.entries(SC)) v.key = k;
