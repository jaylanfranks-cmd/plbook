'use strict';
/* Shared building blocks: tables, list pages, forms, modal, toast. */
const UI = (() => {
  const state = {};
  const vs = key => state[key] || (state[key] = {});
  const fieldOf = (sc, k) => sc.fields.find(f => f.k === k);
  const opts = f => (typeof f.o === 'function' ? f.o() : f.o || []).map(x => Array.isArray(x) ? x : [x, x]);
  function text(f, v) {
    if (v == null || v === '') return '';
    if (f.t === 'soldier') return Store.label(v);
    if (f.t === 'date') return U.fmt(v);
    if (f.t === 'select') { const o = opts(f).find(x => String(x[0]) === String(v)); return o ? o[1] : v; }
    return String(v);
  }
  const soldierLink = id => id ? `<a href="#/soldier/${id}">${U.esc(Store.label(id))}</a>` : '';
  function colFromField(sc, k) {
    const f = fieldOf(sc, k);
    if (!f) return { l: k, v: r => r[k] ?? '' };
    return {
      l: f.l.replace(/ \(.*\)$/, ''),
      v: r => f.t === 'soldier' ? Store.label(r[k]) : f.t === 'select' ? text(f, r[k]) : r[k] ?? '',
      h: r => f.t === 'soldier' ? soldierLink(r[k]) : f.t === 'tel' && r[k] ? `<a href="tel:${U.esc(r[k])}">${U.esc(r[k])}</a>` : U.esc(text(f, r[k])),
    };
  }
  const colsOf = sc => (sc.cols || sc.fields.slice(0, 6).map(f => f.k)).map(c => typeof c === 'string' ? colFromField(sc, c) : c);
  function cmp(a, b) {
    const ea = a === '' || a == null, eb = b === '' || b == null;
    if (ea || eb) return ea && eb ? 0 : ea ? 1 : -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), undefined, { numeric: true });
  }

  function table(key, rows, cols, o = {}) {
    const st = vs(key);
    const si = st.sort ?? o.sortCol;
    const dir = st.dir || 1;
    if (si != null && cols[si]) { const c = cols[si]; rows = [...rows].sort((a, b) => cmp(c.v(a), c.v(b)) * dir); }
    const head = cols.map((c, i) => `<th data-act="sort" data-key="${key}" data-i="${i}"${si === i ? ' class="sorted"' : ''}>${U.esc(c.l)}${si === i ? (dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('');
    const body = rows.map(r => {
      const attr = o.rowAttr ? o.rowAttr(r) : o.sc ? `data-act="edit" data-sc="${o.sc}" data-id="${r.id}"` : '';
      const cls = o.rowClass ? o.rowClass(r) : '';
      return `<tr ${attr}${cls ? ` class="${cls}"` : ''}>${cols.map(c => `<td>${c.h ? c.h(r) : U.esc(c.v(r))}</td>`).join('')}</tr>`;
    }).join('');
    return `<div class="tbl-wrap"><table class="tbl${o.cls ? ' ' + o.cls : ''}"><thead><tr>${head}</tr></thead><tbody>${body ||
      `<tr><td colspan="${cols.length}" class="empty">${o.empty || 'Nothing here yet.'}</td></tr>`}</tbody></table></div>`;
  }

  function filterRows(key, rows, cols, sc) {
    const st = vs(key);
    if (st.q) { const q = st.q.toLowerCase(); rows = rows.filter(r => cols.some(c => String(c.v(r)).toLowerCase().includes(q))); }
    if (st.squad && sc) rows = rows.filter(r => Store.squadOf(r, sc) === st.squad);
    return rows;
  }
  function squadSelect(key) {
    const cur = vs(key).squad || '';
    return `<select data-act="squadf" data-key="${key}" aria-label="Squad filter"><option value="">All squads</option>${Store.get().meta.squads
      .map(s => `<option${s === cur ? ' selected' : ''}>${U.esc(s)}</option>`).join('')}</select>`;
  }
  function toolbar(key, o = {}) {
    return `<div class="bar"><input type="search" id="q-${key}" placeholder="Search…" value="${U.esc(vs(key).q || '')}" data-act="search" data-key="${key}">`
      + `${o.squads ? squadSelect(key) : ''}${o.extra || ''}<span class="muted count">${o.count ?? ''}</span>`
      + `${o.add ? `<button class="btn primary" data-act="new" data-sc="${o.add}">+ Add</button>` : ''}</div>`;
  }
  const canAdd = sc => Store.isLeader() || !(sc.leaderEdit || sc.leaderOnly);

  /* A complete searchable, sortable, filterable list for one schema */
  function list(scKey, o = {}) {
    const sc = SC[scKey], S = Store.get();
    let rows = (o.rows || S[sc.coll]).filter(r => Store.canSee(r, sc));
    if (sc.sort) { const [k, d] = sc.sort; rows = [...rows].sort((a, b) => cmp(a[k], b[k]) * d); }
    const cols = o.cols || colsOf(sc);
    rows = filterRows(scKey, rows, cols, sc);
    const bar = o.noBar ? '' : toolbar(scKey, { add: canAdd(sc) && !o.noAdd ? scKey : '', squads: (sc.soldier || sc.squadOf) && Store.isLeader(), count: `${rows.length} shown`, extra: o.extra });
    return `${bar}${sc.note ? `<p class="note">${U.esc(sc.note)}</p>` : ''}${table(scKey, rows, cols, { sc: scKey, sortCol: sc.sortCol, empty: o.empty, rowClass: o.rowClass })}`;
  }

  /* ---------- modal + forms ---------- */
  const $m = () => document.getElementById('modal');
  function modal(html, wide) {
    const m = $m();
    m.innerHTML = `<div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    m.hidden = false;
    document.body.classList.add('modal-open');
    const first = m.querySelector('input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])');
    if (first && matchMedia('(pointer:fine)').matches) first.focus();
  }
  function close() { const m = $m(); m.hidden = true; m.innerHTML = ''; document.body.classList.remove('modal-open'); if (typeof Refs !== 'undefined') Refs.close(); }

  function input(f, v, dis) {
    const d = `${dis ? ' disabled' : ''} aria-label="${U.esc(f.l)}"`, req = f.req ? ' required' : '';
    let el;
    if (f.t === 'select') el = `<select name="${f.k}"${d}${req}><option value=""></option>${opts(f).map(([val, lab]) => `<option value="${U.esc(val)}"${String(val) === String(v ?? '') ? ' selected' : ''}>${U.esc(lab)}</option>`).join('')}</select>`;
    else if (f.t === 'soldier') el = `<select name="${f.k}"${d}${req}><option value=""></option>${Store.soldiers().map(s => `<option value="${s.id}"${s.id === v ? ' selected' : ''}>${U.esc(Store.label(s.id))} · ${U.esc(s.squad)}</option>`).join('')}${v && !Store.seesSquad((Store.soldier(v) || {}).squad) ? `<option value="${v}" selected>${U.esc(Store.label(v))}</option>` : ''}</select>`;
    else if (f.t === 'textarea') el = `<textarea name="${f.k}" rows="3"${d}>${U.esc(v)}</textarea>`;
    else el = `<input name="${f.k}" type="${{ number: 'number', date: 'date', tel: 'tel' }[f.t] || 'text'}" value="${U.esc(v)}"${d}${req}${f.t === 'number' ? ' inputmode="numeric"' : ''}>`;
    return `<label class="${f.t === 'textarea' ? 'wide' : ''}"><span>${U.esc(f.l)}${f.req ? ' *' : ''}</span>${el}</label>`;
  }
  function openForm(scKey, id, defaults = {}) {
    const sc = SC[scKey], S = Store.get();
    const rec = id ? S[sc.coll].find(r => r.id === id) : null;
    if (id && !rec) return toast('That record is gone.');
    const data = rec ? { ...rec } : { ...Object.fromEntries(sc.fields.filter(f => f.def).map(f => [f.k, f.def()])), ...defaults };
    const can = rec ? Store.canEdit(rec, sc) : canAdd(sc);
    modal(`<form class="form" data-sc="${scKey}" data-id="${id || ''}">
      <h2>${id ? (can ? 'Edit' : 'View') : 'Add'} ${U.esc(sc.title.toLowerCase())}</h2>${sc.note ? `<p class="note">${U.esc(sc.note)}</p>` : ''}
      <div class="fgrid">${sc.fields.map(f => input(f, data[f.k], !can)).join('')}</div>
      <div class="factions">${can ? '<button class="btn primary" type="submit">Save</button>' : '<span class="muted">View only for your role.</span>'}
      ${id && can ? '<button type="button" class="btn danger" data-act="del">Delete</button>' : ''}<button type="button" class="btn" data-act="close">Close</button></div></form>`);
    if (typeof Refs !== 'undefined') Refs.formOpened($m().querySelector('form'));   // training events: show matching TMs and regs
  }
  function saveForm(form) {
    const sc = SC[form.dataset.sc], S = Store.get(), id = form.dataset.id;
    const fd = new FormData(form);
    const rec = id ? S[sc.coll].find(r => r.id === id) : null;
    const next = { ...(rec || { id: U.uid() }) };
    for (const f of sc.fields) {
      if (!fd.has(f.k)) continue;
      let v = String(fd.get(f.k)).trim();
      if (f.t === 'number') v = v === '' ? '' : Number(v);
      next[f.k] = v;
    }
    if (!Store.canEdit(next, sc)) return toast('Your role can only change your own squad.');
    if (rec) Object.assign(rec, next); else S[sc.coll].push(next);
    Store.save(); close(); App.render(); toast('Saved');
  }
  function deleteFromForm(form) {
    const sc = SC[form.dataset.sc], S = Store.get(), id = form.dataset.id;
    if (!confirm(`Delete this ${sc.title.toLowerCase()}? This cannot be undone.`)) return;
    S[sc.coll] = S[sc.coll].filter(r => r.id !== id);
    if (sc.coll === 'soldiers') {
      for (const k of Object.keys(SC)) if (SC[k].soldier) S[SC[k].coll] = S[SC[k].coll].filter(r => r.soldierId !== id);
      delete S.readiness[id];
    }
    Store.save(); close(); App.render(); toast('Deleted');
  }

  let tt;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1800);
  }

  /* small layout helpers */
  const kpi = (label, value, c = '', href = '', sub = '') =>
    `<${href ? `a href="${href}"` : 'div'} class="kpi ${c}"><b>${value}</b><span>${U.esc(label)}</span>${sub ? `<small>${sub}</small>` : ''}</${href ? 'a' : 'div'}>`;
  const card = (title, body, actions = '') => `<section class="card"><header><h3>${title}</h3>${actions}</header>${body}</section>`;
  const head = (title, sub = '', actions = '') => `<div class="vhead"><div><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div><div class="vactions">${actions}</div></div>`;
  const tabs = (key, items, cur) => `<div class="seg">${items.map(([k, l]) => `<button data-act="tab" data-key="${key}" data-v="${k}" class="${k === cur ? 'on' : ''}">${U.esc(l)}</button>`).join('')}</div>`;

  return { state, vs, table, list, toolbar, squadSelect, filterRows, colsOf, colFromField, cmp, modal, close, openForm, saveForm, deleteFromForm,
    toast, kpi, card, head, tabs, text, soldierLink, canAdd, input };
})();
