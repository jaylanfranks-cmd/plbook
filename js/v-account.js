'use strict';
/* Sign in with an emailed code, create the platoon, invite and manage leaders */
V.account = { t: 'Account', g: 'Settings', r() {
  const S = Store.get(), st = UI.vs('account');
  if (!Sync.enabled) return `${UI.head('Online account')}${UI.card('Not set up yet', '<p>The online database is not connected yet. Until it is, everything saves on this device only.</p>')}`;
  const ses = Sync.session, m = Sync.member;
  if (!ses) {
    return `<div class="crest"><img src="icons/icon.svg" alt="" width="64" height="64"><h1>PL Book</h1><p>${U.esc(S.meta.unit)}</p></div>
      <div class="signin">${UI.card(st.sent ? `Email sent to ${U.esc(st.email)}` : 'Sign in', st.sent
        ? `<p><b>Open the email on this device and tap the link.</b> It brings you right back here, signed in.</p>
           <p class="muted small">If the email shows a code instead of a link, enter it here:</p>
           <form data-submit="accVerify" class="inlineform"><input name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Code from email" aria-label="Code from email" required><button class="btn">Sign in with code</button></form>
           <p class="muted small">Check spam if it doesn't show up within a minute. <a href="#" data-act="accBack">Use a different email</a></p>`
        : `<form data-submit="accSend" class="inlineform"><input name="email" type="email" autocomplete="email" placeholder="you@example.com" aria-label="Email" required value="${U.esc(st.email || '')}"><button class="btn primary">Email me a sign-in link</button></form>
           <p class="muted small">No password. We email you a one-time sign-in link. Your PL adds your email first; then you sign in here and see your squad.</p>`)}</div>`;
  }
  if (!m) {
    return `${UI.head('Almost there', `Signed in as ${U.esc(ses.user.email)}`, '<button class="btn" data-act="accOut">Sign out</button>')}
      ${UI.card('Joining a platoon?', `<p>Your email isn't on a platoon yet. Ask your platoon leader to add <b>${U.esc(ses.user.email)}</b> on their Account page, then <a href="#" data-act="accRetry">check again</a>.</p>`)}
      ${UI.card('Starting the platoon? (platoon leader)', `<form data-submit="accCreate"><div class="fgrid"><label><span>Platoon name</span><input name="name" required value="${U.esc(S.meta.unit)}" aria-label="Platoon name"></label>
        <label><span>Start with</span><select name="keep" aria-label="Start with"><option value="1">What's on this device now (sample data)</option><option value="">An empty platoon</option></select></label></div>
        <div class="factions"><button class="btn primary">Create platoon (you become PL)</button></div></form>`)}`;
  }
  const lead = m.role === 'PL';
  const roleTxt = r => ({ PL: 'Platoon leader', PSG: 'Platoon sergeant', SL: 'Squad leader' }[r] || r);
  const sqOpts = cur => S.meta.squads.filter(q => q !== 'PLT HQ').map(q => `<option${q === cur ? ' selected' : ''}>${U.esc(q)}</option>`).join('');
  const roleSel = (cur, attrs) => `<select ${attrs} aria-label="Role">${['PL', 'PSG', 'SL'].map(r => `<option value="${r}"${r === cur ? ' selected' : ''}>${roleTxt(r)}</option>`).join('')}</select>`;
  const mem = Sync.members.map(x => `<tr><td>${U.esc(x.email || x.user_id)}${x.user_id === ses.user.id ? ' <span class="muted">(you)</span>' : ''}</td>
    <td>${lead && x.user_id !== ses.user.id ? roleSel(x.role, `data-act="accRole" data-u="${x.user_id}"`) : roleTxt(x.role)}</td>
    <td>${x.role === 'SL' ? (lead ? `<select data-act="accSquad" data-u="${x.user_id}" aria-label="Squad">${sqOpts(x.squad)}</select>` : U.esc(x.squad || '')) : ''}</td>
    <td>${lead && x.user_id !== ses.user.id ? `<button class="btn small danger" data-act="accRemove" data-u="${x.user_id}">Remove</button>` : ''}</td></tr>`).join('');
  const inv = Sync.invites.map(x => `<tr><td>${U.esc(x.email)}</td><td>${roleTxt(x.role)}</td><td>${U.esc(x.squad || '')}</td><td>${U.pill('Waiting for first sign-in', 'amber')} ${lead ? `<button class="btn small" data-act="accUninvite" data-e="${U.esc(x.email)}">Cancel</button>` : ''}</td></tr>`).join('');
  return `${UI.head('Account & members', `${U.esc(ses.user.email)} · ${roleTxt(m.role)}${m.squad ? ` · ${U.esc(m.squad)}` : ''} · ${U.esc(Sync.unitName)}`, '<button class="btn" data-act="accSync">Sync now</button><button class="btn" data-act="accOut">Sign out</button>')}
    <div class="kpis">${UI.kpi('Sync', Sync.LABEL[Sync.status], Sync.status === 'ok' ? 'green' : Sync.status === 'error' ? 'red' : 'amber', '', U.esc(Sync.statusMsg))}</div>
    ${lead ? UI.card('Add a leader', `<form data-submit="accInvite"><div class="fgrid"><label><span>Email</span><input name="email" type="email" required aria-label="Email to invite"></label>
      <label><span>Role</span>${roleSel('SL', 'name="role"')}</label><label><span>Squad (squad leaders only)</span><select name="squad" aria-label="Squad">${sqOpts('')}</select></label></div>
      <div class="factions"><button class="btn primary">Add</button><span class="muted small">Then tell them the web address. They sign in with that email and see only what their role allows.</span></div></form>`) : ''}
    ${UI.card('Members', `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Email</th><th>Role</th><th>Squad</th><th></th></tr></thead><tbody>${mem || '<tr><td colspan="4" class="empty">Loading…</td></tr>'}${inv}</tbody></table></div>
      <p class="muted small">PL and PSG see and edit everything. Squad leaders see their own squad plus platoon-wide items (drills, taskings, documents) and can only change their own squad. The database enforces this, not just the app.</p>`)}`;
} };

const accTry = fn => async (el, e) => { try { await fn(el, e); } catch (err) { UI.toast(err.message || String(err)); console.error(err); } };
Object.assign(ACTS, {
  accSend: accTry(async f => { const email = f.elements.email.value.trim(); const st = UI.vs('account'); st.email = email; await Sync.sendCode(email); st.sent = true; App.render(); UI.toast('Sent. Check your email.'); }),
  accVerify: accTry(async f => { await Sync.verify(UI.vs('account').email, f.elements.code.value.trim()); UI.vs('account').sent = false; }),
  accBack: () => { UI.vs('account').sent = false; App.render(); },
  accRetry: accTry(async () => { location.reload(); }),
  accOut: accTry(async () => { if (confirm('Sign out on this device? Local copy is cleared; your data stays online.')) await Sync.signOut(); }),
  accSync: accTry(async () => { await Sync.push(); UI.toast(Sync.LABEL[Sync.status]); }),
  accCreate: accTry(async f => { await Sync.createUnit(f.elements.name.value.trim(), !!f.elements.keep.value); UI.toast('Platoon created. You are the PL.'); }),
  accInvite: accTry(async f => { await Sync.invite(f.elements.email.value, f.elements.role.value, f.elements.squad.value); f.reset(); UI.toast('Added. They can sign in now.'); }),
  accUninvite: accTry(async el => { await Sync.removeInvite(el.dataset.e); }),
  accRemove: accTry(async el => { if (confirm('Remove this person from the platoon? They lose access right away.')) await Sync.removeMember(el.dataset.u); }),
  accRole: accTry(async el => { const sq = el.closest('tr').querySelector('[data-act=accSquad]'); await Sync.setMember(el.dataset.u, el.value, sq ? sq.value : Store.get().meta.squads[1]); }),
  accSquad: accTry(async el => { await Sync.setMember(el.dataset.u, 'SL', el.value); }),
});
