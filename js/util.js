'use strict';
/* Small helpers: dates are stored as 'YYYY-MM-DD' strings (local time). */
const U = (() => {
  const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => {
    if (!s || typeof s !== 'string') return null;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); if (!d) return ''; d.setDate(d.getDate() + n); return iso(d); };
  const addMonths = (s, n) => { const d = parse(s); if (!d) return ''; d.setMonth(d.getMonth() + n); return iso(d); };
  /* whole days from a to b (b - a) */
  const diff = (a, b) => { const x = parse(a), y = parse(b); return x && y ? Math.round((y - x) / 864e5) : null; };
  const daysLeft = s => diff(today(), s);
  const fmt = s => { const d = parse(s); return d ? `${pad(d.getDate())} ${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}` : ''; };
  const fmtLong = s => { const d = parse(s); return d ? `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : ''; };
  const dow = s => { const d = parse(s); return d ? DOW[d.getDay()] : ''; };
  const mon = s => { const d = parse(s); return d ? `${MON[d.getMonth()]} ${d.getFullYear()}` : ''; };
  const isWeekend = s => { const d = parse(s); return d ? d.getDay() === 0 || d.getDay() === 6 : false; };
  const inRange = (s, a, b) => s && a && s >= a && (!b || s <= b);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pill = (t, c) => `<span class="pill ${c || ''}">${esc(t)}</span>`;
  /* days-left → color. warn = amber threshold, red = red threshold */
  const ragOf = (left, warn = 30, red = 0) => left == null ? 'gray' : left < red ? 'red' : left <= red && red > 0 ? 'red' : left <= warn ? 'amber' : 'green';
  const leftText = n => n == null ? '' : n < 0 ? `${-n}d late` : n === 0 ? 'today' : `${n}d`;
  const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  const cells = t => lines(t).map(l => l.split('|').map(x => x.trim()));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const sum = a => a.reduce((x, y) => x + (+y || 0), 0);
  return { iso, parse, today, addDays, addMonths, diff, daysLeft, fmt, fmtLong, dow, mon, isWeekend, inRange,
    esc, uid, pill, ragOf, leftText, lines, cells, debounce, sum, MON };
})();
