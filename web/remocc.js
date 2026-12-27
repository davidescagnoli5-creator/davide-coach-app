/* Promemoria datati (27/12: «quando do l'ok rimangono le vecchie, quali dei giorni precedenti»).
   Una occorrenza = un promemoria, un giorno, un orario: riga di client_reminder_log (unica per reminder_id, day, slot) e notifica con ref rem:ID:GIORNO:ORA.
   - Notifiche del cliente: «Oggi da confermare», «Scaduti dei giorni scorsi» (raggruppati per giorno, si segnano o si archiviano), «Storico promemoria».
   - Scheda cliente del coach (Diario): gli stessi dati e gli stessi conteggi, in sola lettura.
   - Una risposta (da qui, da Oggi, dalla notifica, da un altro dispositivo) segna letta solo la notifica di quella occorrenza (trigger, step 78);
     qui numeri, elenco e centro notifiche del telefono si aggiornano subito.
   Niente viene cancellato: archiviare scrive archived_at, lo storico resta tutto. */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 3500); } };
  const rome = (d = new Date()) => { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(x => { p[x.type] = x.value; }); return { day: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` }; };
  const today = () => rome().day;
  const back = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const isCli = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role !== 'pro'); };
  const ro = () => !!(window.VIEWAS && VIEWAS.frame);
  const PAGE = 14; // giorni di storico mostrati alla volta

  /* ---------- riconoscere e datare ---------- */
  const parse = ref => { const m = /^rem:(\d+):(\d{4}-\d\d-\d\d):(\d\d:\d\d)$/.exec(ref || ''); return m ? { rid: +m[1], day: m[2], slot: m[3] } : null; };
  const stale = ref => { const o = parse(ref); return !!o && o.day < today(); }; // di un giorno passato: sta tra gli scaduti, non nel numero
  function dayName(day) {
    const t = today(), s = new Date(day + 'T12:00:00Z').toLocaleDateString('it-IT', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) !== t.slice(0, 4) ? { year: 'numeric' } : {}) });
    return (day === t ? 'oggi, ' : day === back(t, 1) ? 'ieri, ' : '') + s;
  }
  // già confermato, saltato o rimandato (anche se la risposta è ancora in coda nel telefono senza rete)
  const closed = ref => { const o = parse(ref), me = dc().me, L = o && me && S[me.id] && S[me.id].log, l = L && L.find(x => x.reminder_id === o.rid && x.day === o.day && x.slot === o.slot); return !!l && ['ok', 'skip', 'moved'].includes(state(l)); };
  const when = (day, slot) => `${dayName(day)}, ore ${slot}`;
  const stamp = ts => { const r = rome(new Date(ts)); return `${dayName(r.day)}, ${r.hm}`; };
  const KIND = { water: ['💧', 'Acqua'], supp: ['💊', 'Integratori'], custom: ['✅', 'Promemoria'] };
  const name = r => r ? (r.kind === 'water' ? 'Acqua' : r.label || (KIND[r.kind] || KIND.custom)[1]) : 'Promemoria';
  // un solo stato per occorrenza, uguale per cliente, coach e conteggi
  function state(l) {
    if (l.status === 'done') return 'ok'; if (l.status === 'skip') return l.moved_to ? 'moved' : 'skip';
    if (l.day < today()) return l.archived_at ? 'arch' : 'late'; return l.status === 'pending' ? 'wait' : 'todo';
  }
  function text(l) {
    const s = state(l), h = l.at ? rome(new Date(l.at)) : null, at = h ? (h.day === l.day ? 'alle ' + h.hm : `il ${new Date(h.day + 'T12:00:00Z').toLocaleDateString('it-IT', { timeZone: 'UTC', day: 'numeric', month: 'long' })} alle ${h.hm}`) : '';
    return { ok: `✓ Confermato${l.amount_ml ? ' · ' + l.amount_ml + ' ml' : ''} ${at}`, skip: `Saltato ${at}`, moved: `Rimandato alle ${l.moved_to}`, wait: 'Rimandato: arriva alle ' + l.slot, todo: 'Da confermare', late: 'Scaduto, non confermato', arch: 'Scaduto, archiviato' }[s].trim();
  }
  const count = L => { const c = { todo: 0, late: 0, ok: 0 }; L.forEach(l => { const s = state(l); if (s in c && (s !== 'ok' || l.day === today())) c[s]++; }); return c; };

  /* ---------- lettura ---------- */
  const S = {}; // per persona: { rem, log, days, more, n }
  const st = uid => S[uid] = S[uid] || { rem: [], log: null, days: PAGE, more: false, f: 'all', open: {} };
  async function load(uid) {
    const { sb } = dc(), s = st(uid), n = s.n = (s.n || 0) + 1, from = back(today(), s.days - 1), T = () => sb.from('client_reminder_log').select('*').eq('user_id', uid).gt('id', -1).not('slot', 'like', 'man:%');
    // storico a finestre di giorni; gli scaduti ancora aperti si leggono tutti, anche più vecchi
    const [a, b, c, o] = await Promise.all([sb.from('client_reminders').select('*').eq('user_id', uid).order('id'),
      T().gte('day', from).order('day', { ascending: false }).limit(1000), T().lt('day', from).in('status', ['sent', 'pending']).is('archived_at', null).order('day', { ascending: false }).limit(1000),
      T().lt('day', from).order('day', { ascending: false }).limit(1)]);
    if (s.n !== n) return s; if (a.error || b.error) { s.err = true; return s; }
    const by = new Map(); (b.data || []).concat(c.data || []).forEach(l => { if (!/^\d\d:\d\d$/.test(l.slot || '')) return; by.set(l.reminder_id + '|' + l.day + '|' + l.slot, l); }); // una riga per occorrenza, sempre
    s.err = false; s.rem = a.data || []; s.log = [...by.values()].sort((x, y) => (y.day + y.slot).localeCompare(x.day + x.slot)); s.more = !!(o.data && o.data.length); s.from = from; s.old = s.more ? o.data[0].day : null; return s;
  }

  /* ---------- disegno ---------- */
  const css = document.createElement('style');
  css.textContent = `.roB{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin:0 0 14px}.roS{border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--bg);min-width:0}
.roS h2{font-size:17px;margin:0 0 6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.roS>summary{font-weight:700;font-size:16px;cursor:pointer;min-height:44px;display:flex;gap:8px;align-items:center;list-style:none}.roS>summary::-webkit-details-marker{display:none}
.roS>summary::after{content:'▾';margin-left:auto;transition:transform .15s}.roS:not([open])>summary::after{transform:rotate(-90deg)}
.roN{background:#c62828;color:#fff;border-radius:99px;font-size:12px;font-weight:800;padding:0 8px;line-height:20px}.roN.z{background:var(--ice,#e8f3fb);color:var(--ink,#111)}
.roD{font-size:14px;margin:12px 0 4px;font-weight:700}.roD::first-letter{text-transform:uppercase}
.roI{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding:9px 0}.roI .g{flex:1 1 180px;min-width:0;overflow-wrap:anywhere}.roI .g b,.roI .g small{display:block}.roI .g small{font-size:13px;color:var(--mut)}.roI .w::first-letter{text-transform:uppercase}
.roI.ok .g .s{color:#157a41;font-weight:700}.roI.late .g .s{color:var(--tx-warn,#9a5b00);font-weight:700}
.roB button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:14px;cursor:pointer;min-height:40px}.roB button.p{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff);font-weight:700}.roB button.on{border-color:var(--blu);background:var(--ice,#e8f3fb);font-weight:700}.roB button:disabled{opacity:.5}
.roF{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}`;
  document.head.appendChild(css);
  const key = l => l.reminder_id + '|' + l.day + '|' + l.slot;
  function row(s, l, act) {
    const r = s.rem.find(x => x.id === l.reminder_id), k = r ? r.kind : 'custom', z = state(l), can = act && !ro();
    const b = !can ? '' : z === 'todo' || z === 'late' ? `<span class="roF" style="margin:0">${k === 'water' ? `<button type="button" class="p" data-ro="ml" data-k="${key(l)}">✓ 250 ml</button><button type="button" data-ro="open" data-k="${key(l)}">Altro…</button>` : `<button type="button" class="p" data-ro="done" data-k="${key(l)}">✓ ${k === 'supp' ? 'Preso' : 'Fatto'}</button>${z === 'todo' ? `<button type="button" data-ro="open" data-k="${key(l)}">Altro…</button>` : ''}`}${z === 'late' ? `<button type="button" data-ro="arch" data-k="${key(l)}">Archivia</button>` : ''}</span>` : '';
    return `<div class="roI ${z}" data-occ="${key(l)}"><span aria-hidden="true">${(KIND[k] || KIND.custom)[0]}</span><span class="g"><b>${esc(name(r))} · ${esc(l.slot)}</b><small class="w">${esc(when(l.day, l.slot))}</small><small class="s">${esc(text(l))}</small></span>${b}</div>`;
  }
  const byDay = (s, L, act) => { let d = ''; return L.map(l => (l.day !== d ? `<div class="roD">${esc(dayName(d = l.day))}</div>` : '') + row(s, l, act)).join(''); };
  const FL = [['all', 'Tutti'], ['ok', 'Confermati'], ['late', 'Scaduti'], ['skip', 'Saltati e rimandati']];
  function html(uid, act) {
    const s = st(uid); if (!s.log) return s.err ? '<p class="note">Promemoria: non riesco a caricarli ora.</p>' : ''; if (!s.log.length) return act ? '' : '<div class="roS"><h2>Promemoria acqua e integratori</h2><p class="note" style="margin:0">Nessun promemoria inviato finora.</p></div>';
    const T = today(), c = count(s.log), now = s.log.filter(l => l.day === T && ['todo', 'wait'].includes(state(l))), late = s.log.filter(l => state(l) === 'late');
    const H = s.log.filter(l => l.day >= s.from && !['todo', 'wait'].includes(state(l)) && (s.f === 'all' || (s.f === 'ok' ? state(l) === 'ok' : s.f === 'late' ? ['late', 'arch'].includes(state(l)) : ['skip', 'moved'].includes(state(l)))));
    const n = (x, z) => `<span class="roN${z || !x ? ' z' : ''}">${x}</span>`;
    return `<div class="roB" data-nosearch data-pt-keep>${act ? '' : '<h2 style="margin:0;font-size:18px">Promemoria acqua e integratori</h2>'}
      <section class="roS" data-ros="now"><h2>Promemoria di oggi, da confermare ${n(c.todo)}</h2>${now.length ? now.map(l => row(s, l, act)).join('') : `<p class="note" style="margin:0">Niente da confermare adesso.</p>`}${c.ok ? `<p class="note" style="margin:6px 0 0">Confermati oggi: ${c.ok}. Li trovi nello storico.</p>` : ''}</section>
      ${late.length ? `<details class="roS" data-ros="late" ${s.open.late ? 'open' : ''}><summary>Scaduti dei giorni scorsi ${n(c.late, 1)}</summary><p class="note" style="margin:0">${act ? 'Non confermati nel loro giorno. Non contano nel numero rosso. Se avevi bevuto o preso, segnalo: va nel giorno giusto.' : 'Non confermati nel loro giorno.'}</p>${act && !ro() ? `<div class="roF"><button type="button" data-ro="archall">${s.ask ? `Tocca ancora: ${c.late} nello storico` : `Archivia tutti (${c.late})`}</button></div>` : ''}${byDay(s, late, act)}</details>` : ''}
      <details class="roS" data-ros="hist" ${s.open.hist ? 'open' : ''}><summary>Storico promemoria</summary><div class="roF" role="group" aria-label="Filtra lo storico">${FL.map(f => `<button type="button" data-ro="f" data-f="${f[0]}" class="${s.f === f[0] ? 'on' : ''}" aria-pressed="${s.f === f[0]}">${f[1]}</button>`).join('')}</div>
        ${H.length ? byDay(s, H, false) : `<p class="note">Nessun promemoria di questo tipo dal ${esc(dayName(s.from))}.</p>`}${s.more ? '<div class="roF"><button type="button" data-ro="more">Mostra i giorni prima</button></div>' : ''}</details></div>`;
  }
  function paint(uid) {
    document.querySelectorAll(`[data-remocc="${uid}"]`).forEach(el => { const h = html(uid, el.dataset.act === '1'); if (el._h !== h) { el._h = h; el.innerHTML = h; } });
    if (isCli() && uid === dc().me.id) dispatchEvent(new CustomEvent('dc-remocc', { detail: count(st(uid).log || []) }));
  }
  async function mount(el, uid, act) {
    el.dataset.remocc = uid; el.dataset.act = act ? '1' : ''; el._h = null; const s = st(uid);
    if (act) try { if (sessionStorage.getItem('roGo')) { sessionStorage.removeItem('roGo'); setTimeout(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }), 400); } } catch (e) {}
    if (s.log) paint(uid); await load(uid); paint(uid); if (act) tray();
  }
  document.addEventListener('toggle', e => { const d = e.target, el = d.closest && d.closest('[data-remocc]'); if (el && d.dataset.ros) st(el.dataset.remocc).open[d.dataset.ros] = d.open; }, true);
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-remocc] [data-ro]'); if (!b || b.disabled) return; const uid = b.closest('[data-remocc]').dataset.remocc, s = st(uid), a = b.dataset.ro;
    if (a === 'f') { s.f = b.dataset.f; return paint(uid); }
    if (a === 'more') { b.disabled = true; do s.days += PAGE; while (s.old && back(today(), s.days - 1) > s.old); /* salta i periodi vuoti: ogni tocco mostra qualcosa */ await load(uid); document.querySelectorAll(`[data-remocc="${uid}"]`).forEach(x => { x._h = null; }); return paint(uid); }
    if (!isCli() || uid !== dc().me.id || ro()) return;
    if (a === 'archall') { if (!s.ask) { s.ask = 1; setTimeout(() => { s.ask = 0; paint(uid); }, 4000); return paint(uid); } s.ask = 0; return archive(uid, s.log.filter(l => state(l) === 'late')); }
    const l = (s.log || []).find(x => key(x) === b.dataset.k); if (!l) return; b.disabled = true; // un tocco, una risposta
    if (a === 'arch') return archive(uid, [l]);
    if (a === 'open') { b.disabled = false; return REMIND.sheet(l.reminder_id, l.slot, l.day); }
    if (!window.REMIND) return; if (!REMIND.list().length) await REMIND.load();
    if (a === 'ml') { const k = l.day === today() ? await REMIND.water(250, l.slot, l.reminder_id) : await REMIND.water(250, l.slot, l.reminder_id, { day: l.day, at: new Date().toISOString() }); if (!k) { await load(uid); paint(uid); } }
    else if (!await REMIND.setSlot(l.reminder_id, l.slot, 'done', null, l.day)) { s.log = s.log.slice(); document.querySelectorAll(`[data-remocc="${uid}"]`).forEach(x => { x._h = null; }); paint(uid); }
    if (REMIND.draw) REMIND.draw();
  });
  async function archive(uid, L) {
    const { sb } = dc(), ids = L.map(l => l.id).filter(x => typeof x === 'number'), at = new Date().toISOString(); let bad = '';
    for (let i = 0; i < ids.length && !bad; i += 200) { const r = await sb.from('client_reminder_log').update({ archived_at: at }).eq('user_id', uid).in('id', ids.slice(i, i + 200)); if (r.error) bad = r.error.message; }
    toast(bad ? 'Non archiviati: ' + bad : ids.length === 1 ? 'Archiviato: resta nello storico' : ids.length + ' archiviati: restano nello storico');
    await load(uid); document.querySelectorAll(`[data-remocc="${uid}"]`).forEach(x => { x._h = null; }); paint(uid); if (window.NB) NB.notifySync();
  }

  /* ---------- una occorrenza è cambiata su questo dispositivo ---------- */
  function changed(l, undone) {
    const { me } = dc(); if (!me) return; const s = st(me.id), ref = `rem:${l.reminder_id}:${l.day}:${l.slot}`;
    if (undone || l.status === 'sent') { if (window.NB && NB.unanswered) NB.unanswered(ref); if (s.log) load(me.id).then(() => paint(me.id)); return; }
    if (s.log) { const k = key(l), old = s.log.find(x => key(x) === k); s.log = s.log.filter(x => key(x) !== k).concat(Object.assign({}, old, l, { id: typeof l.id === 'number' ? l.id : old && old.id })).sort((x, y) => (y.day + y.slot).localeCompare(x.day + x.slot)); paint(me.id); }
    if (['done', 'skip'].includes(l.status) && window.NB && NB.answered) NB.answered(ref); else if (window.NB) NB.notifySync();
    tray();
  }
  /* centro notifiche del telefono o del computer: via quelle già risposte o di giorni passati, così resta solo ciò che serve adesso */
  async function tray() {
    try {
      if (!isCli() || ro() || !navigator.serviceWorker) return; const g = await navigator.serviceWorker.getRegistration(); if (!g || !g.getNotifications) return;
      const N = (await g.getNotifications()).filter(n => /[&?]rem=\d+/.test((n.data || {}).url || '')); if (!N.length) return; const uid = dc().me.id, s = st(uid); if (!s.log) await load(uid); if (!s.log) return;
      const T = rome();
      N.forEach(n => { const m = /[&?]rem=(\d+)&slot=([0-9:]{5})(?:&day=(\d{4}-\d\d-\d\d))?/.exec(n.data.url); if (!m) return;
        const day = m[3] || (n.timestamp ? rome(new Date(n.timestamp)).day : m[2] > T.hm ? back(T.day, 1) : T.day), l = s.log.find(x => key(x) === `${m[1]}|${day}|${m[2]}`);
        if (day < T.day || (l && ['ok', 'skip', 'moved'].includes(state(l)))) n.close(); });
    } catch (e) {}
  }
  // risposta data altrove (altro dispositivo, tasto nella notifica): il trigger aggiorna notifications, qui arriva l'evento
  let t = null;
  const refresh = () => { clearTimeout(t); t = setTimeout(async () => { if (!isCli() || document.hidden) return; const uid = dc().me.id; if (!st(uid).log && !document.querySelector('[data-remocc]')) return tray(); await load(uid); paint(uid); if (window.REMIND && /^(#oggi.*)?$/.test(location.hash)) REMIND.draw(true); tray(); }, 500); };
  addEventListener('dc-notif-any', refresh); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  addEventListener('dc-auth', () => { const me = dc().me; Object.keys(S).forEach(k => { if (!me || k !== me.id) delete S[k]; }); if (isCli()) setTimeout(tray, 3000); });
  window.REMOCC = { parse, stale, closed, when, stamp, name, state, text, count, mount, changed, refresh, tray, today, of: uid => st(uid).log,
    rem: id => (window.REMIND && REMIND.of && REMIND.of(id)) || null,
    // titolo datato di una notifica di promemoria, anche delle vecchie senza giorno nel testo
    title: n => { const o = parse(n.ref); if (!o) return ''; const r = REMOCC.rem(o.rid), base = r ? name(r) : /bere|acqua/i.test(n.title || '') ? 'Acqua' : /integrator/i.test(n.title || '') ? 'Integratori' : 'Promemoria'; return `${base} · ${when(o.day, o.slot)}`; } };
})();
