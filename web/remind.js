/* Promemoria acqua e integratori del cliente (segnalazione #13).
   - In Oggi un riquadro "Promemoria": acqua bevuta oggi rispetto all'obiettivo (+250 ml, +500 ml, altro),
     i promemoria con orari e giorni, da attivare, cambiare o togliere.
   - All'orario arriva la notifica (job reminders_tick, SQL step 62). Toccandola si apre una finestrella:
     acqua → quanti ml hai bevuto (cambiabili), integratori → Preso; per entrambi Rimanda 30 minuti o Salta.
   - Tabelle client_reminders e client_reminder_log; il coach le legge. Se lo step 62 non è ancora eseguito il riquadro non compare. */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const romeNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Rome' }));
  const today = () => { const d = romeNow(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 3500); } };
  const on = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role !== 'pro'); };
  const DAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
  const DEF = { water: { label: 'Acqua', times: ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'], goal_ml: 2000 }, supp: { label: 'Integratori del piano', times: ['08:00', '20:00'] } };

  const st = document.createElement('style');
  st.textContent = `.rmB h2{margin:0 0 4px}.rmW{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0}
.rmBar{flex:1 1 160px;height:10px;border-radius:99px;background:var(--line);overflow:hidden}.rmBar i{display:block;height:100%;background:var(--blu);border-radius:99px}
.rmB button,.rmS button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;min-height:36px}
.rmB .ok,.rmS .ok{background:var(--blu);border-color:var(--blu);color:#fff;font-weight:700}
.rmL{display:flex;flex-direction:column;gap:6px;margin-top:8px}.rmI{display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:8px 10px}
.rmDr{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}.rmDr button,.rmDr .p{background:var(--ice,#e8f3fb);border-radius:99px;padding:6px 12px;font-size:13px}.rmDr .p{opacity:.7;min-height:36px;display:inline-flex;align-items:center}
.rmI b{font-weight:700}.rmI small{color:var(--mut)}.rmI .grow{flex:1}.rmI.off{opacity:.55}
.rmE{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:12px;padding:10px;margin-top:6px}
.rmE input[type=text],.rmE input[type=number],.rmE input[type=time],.rmS input{min-height:36px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;font:inherit;background:var(--bg);color:inherit}
.rmE .rw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rmE .dy button{min-width:44px;padding:6px 8px}.rmE .dy button.on{background:var(--blu);border-color:var(--blu);color:#fff}
.rmS{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.rmS .bx{background:var(--card,var(--bg));color:inherit;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + var(--sab,0px));width:min(520px,100%);display:flex;flex-direction:column;gap:10px;box-shadow:0 -8px 30px rgba(0,0,0,.25)}
.rmS .rw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rmS h3{margin:0}.rmWh{background:var(--ice,#e8f3fb);border-radius:12px;padding:8px 10px;font-size:14px}.rmWh b::first-letter{text-transform:uppercase}.rmWh.ok{border:1px solid #1b8a4b}
@media(min-width:900px){.rmS{align-items:center}.rmS .bx{border-radius:18px}}`;
  document.head.appendChild(st);

  let R = null, Lg = [], missing = false, busy = false, edit = null;
  async function load() {
    if (!on() || missing) return false; const { sb, me } = dc();
    const [a, b] = await Promise.all([
      sb.from('client_reminders').select('*').eq('user_id', me.id).order('id'),
      sb.from('client_reminder_log').select('*').eq('user_id', me.id).eq('day', today())]);
    if (a.error) { if (/client_reminders|42P01|PGRST205|schema cache/i.test(a.error.message + (a.error.code || ''))) missing = true; return false; }
    const wait = Lg.filter(l => l._p), qd = qGet().filter(x => x.day === today() && !wait.some(l => l.slot === x.slot)).map(x => Object.assign({ id: 'p' + x.slot, _p: 1 }, x)); wait.push(...qd); if (qGet().length) setTimeout(qFlush, 300); R = a.data || []; Lg = (b.data || []).concat(wait.filter(p => !(b.data || []).some(x => x.slot === p.slot))); Ld = today(); return true;
  }
  /* bevute non ancora arrivate al server: restano nel telefono e ripartono da sole (rete assente, app chiusa subito) */
  const qK = () => 'waterQ:' + dc().me.id, qGet = () => { try { const L = JSON.parse(localStorage.getItem(qK()) || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } };
  const qSet = L => { try { if (L.length) localStorage.setItem(qK(), JSON.stringify(L)); else if (localStorage.getItem(qK())) { if (window.SAVE) SAVE.done(qK()); localStorage.removeItem(qK()); } } catch (e) {} };
  const qPut = r => qSet(qGet().filter(x => !(x.slot === r.slot && x.day === r.day)).concat(r)), qDel = r => qSet(qGet().filter(x => !(x.slot === r.slot && x.day === r.day)));
  let qBusy = false; const flying = new Set();
  async function qFlush() {
    if (qBusy || !on() || !R || (window.VIEWAS && VIEWAS.frame)) return; const L = qGet().filter(x => !flying.has(x.slot)); if (!L.length) return; qBusy = true; let n = 0;
    try { for (const x of L) { const id = x.reminder_id || (water() || {}).id; if (!id) { await addWater(x.amount_ml, x.slot, null, x); continue; } const row = Object.assign({}, x, { reminder_id: id }), r = await dc().sb.from('client_reminder_log').upsert(row, { onConflict: 'reminder_id,day,slot' }).select().single(); if (r.error) { if (r.error.code) qDel(x); continue; } qDel(x); n++; Lg = Lg.filter(l => !(l._p && l.slot === x.slot)); if (x.day === today()) Lg = Lg.filter(l => l.id !== r.data.id).concat(r.data); } } catch (e) {} finally { qBusy = false; }
    if (n) draw();
  }
  addEventListener('online', () => qFlush()); addEventListener('dc-live', e => { if (e.detail.keys.some(k => /^waterQ:/.test(k))) load().then(() => draw()); });
  const water = () => R && R.find(r => r.kind === 'water');
  const drunk = () => Lg.reduce((s, l) => s + (l.status === 'done' && +l.amount_ml || 0), 0);
  const goal = () => { const w = water(); return (w && w.goal_ml) || 2000; };
  const at = l => { const m = /^man:(\d+)/.exec(l.slot || ''), d = new Date(m ? +m[1] : l.at || Date.now()); return isNaN(d) ? '' : hhmm(d); };
  let Ld = ''; // giorno a cui si riferisce Lg: dopo mezzanotte si riparte da zero

  /* 24/12 (Tiziano: «non riesco a notare se è stato segnato»): ogni bevuta di oggi con orario e ml, anche quelle segnate dalla notifica; toccandola si cambia o si toglie */
  function drinks() {
    const L = Lg.filter(l => l.status === 'done' && l.amount_ml).sort((a, b) => at(a).localeCompare(at(b)));
    return L.length ? `<div class="rmDr" aria-label="Acqua segnata oggi">${L.map(l => l._p ? `<span class="p">${l.amount_ml} ml · salvo…</span>` : `<button type="button" data-rmed="${l.id}" aria-label="${at(l)}, ${l.amount_ml} ml: cambia o togli">✓ ${at(l)} · ${l.amount_ml} ml</button>`).join('')}</div>` : '<p class="note" style="margin:0 0 8px">Oggi non hai ancora segnato acqua.</p>';
  }
  function card() {
    const w = water(), g = (w && w.goal_ml) || 2000, d = drunk(), pc = Math.min(100, Math.round(d / g * 100));
    const item = r => {
      const lab = r.kind === 'water' ? 'Acqua' : r.kind === 'supp' ? (r.label || 'Integratori') : (r.label || 'Promemoria');
      const dd = (r.days || []).length === 7 ? 'tutti i giorni' : (r.days || []).map(x => DAYS[x - 1]).join(' ');
      const done = (r.times || []).filter(t => Lg.some(l => l.reminder_id === r.id && l.slot === t && l.status === 'done')).length;
      return `<div class="rmI ${r.active ? '' : 'off'}"><span class="grow"><b>${esc(lab)}</b><br><small>${esc((r.times || []).join(' · ') || 'nessun orario')} · ${esc(dd)}${r.kind !== 'water' && (r.times || []).length ? ` · oggi ${done}/${r.times.length}` : ''}</small></span>
        <button type="button" data-rmt="${r.id}">${r.active ? 'Pausa' : 'Riattiva'}</button><button type="button" data-rme="${r.id}">✎ Cambia</button></div>${edit && edit.id === r.id ? form() : ''}`;
    };
    return `<h2>Promemoria</h2><p class="note" style="margin:0">Acqua e integratori: all'orario ti arriva una notifica, la tocchi e confermi o cambi la quantità.</p>
      <div class="rmW"><span><b>${(d / 1000).toFixed(d % 1000 ? 2 : 1).replace('.', ',')} l</b> di ${(g / 1000).toFixed(1).replace('.', ',')} l oggi</span><span class="rmBar" aria-hidden="true"><i style="width:${pc}%"></i></span></div>
      ${drinks()}<div class="rw" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" data-rmw="250">+ 250 ml</button><button type="button" data-rmw="500">+ 500 ml</button><button type="button" data-rmw="x">Altro…</button>${wOther ? '<span class="rmX" style="display:flex;gap:6px;align-items:center;flex-basis:100%"><input type="number" inputmode="numeric" min="1" max="3000" step="10" value="330" data-rmwi aria-label="Quanti ml hai bevuto" style="width:110px;min-height:38px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;font:inherit;background:var(--bg);color:inherit"> ml <button type="button" class="ok" data-rmw="ok">Segna</button></span>' : ''}${Lg.some(l => l.amount_ml && !l._p && /^man:/.test(l.slot)) ? '<button type="button" data-rmu="1">Annulla l\'ultimo</button>' : ''}</div>
      <div class="rmL">${(R || []).map(item).join('')}${edit && !edit.id ? form() : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${!water() ? '<button type="button" data-rmn="water">+ Promemoria acqua</button>' : ''}${!(R || []).some(r => r.kind === 'supp') ? '<button type="button" data-rmn="supp">+ Promemoria integratori</button>' : ''}<button type="button" data-rmn="custom">+ Altro promemoria</button><button type="button" data-rmhist="1">Da confermare, scaduti e storico</button></div>`;
  }
  function form() {
    const e = edit; return `<div class="rmE" data-rmf="1">${e.kind !== 'water' ? `<label>Nome <input type="text" maxlength="80" data-rmlab value="${esc(e.label)}" placeholder="${e.kind === 'supp' ? 'Es. Omega 3 e vitamina D' : 'Es. Passeggiata'}"></label>` : `<label>Obiettivo al giorno <input type="number" min="500" max="6000" step="100" data-rmgoal value="${e.goal_ml || 2000}"> ml</label>`}
      <div class="rw">Orari: ${e.times.map((t, k) => `<span><input type="time" value="${esc(t)}" data-rmtm="${k}"> <button type="button" data-rmtx="${k}" aria-label="Togli orario">×</button></span>`).join('')}<button type="button" data-rmta="1">+ orario</button></div>
      <div class="rw dy">${DAYS.map((x, k) => `<button type="button" data-rmd="${k + 1}" class="${e.days.includes(k + 1) ? 'on' : ''}">${x}</button>`).join('')}</div>
      <div class="rw"><button type="button" class="ok" data-rms="1">Salva</button><button type="button" data-rmx="1">Annulla</button>${e.id ? '<button type="button" data-rmdel="1">Togli il promemoria</button>' : ''}</div></div>`;
  }
  function readForm() { // valori scritti ma non ancora salvati restano nel modulo quando si ridisegna
    const f = document.querySelector('[data-rmf]'); if (!f || !edit) return;
    f.querySelectorAll('[data-rmtm]').forEach(x => { edit.times[+x.dataset.rmtm] = x.value; });
    const l = f.querySelector('[data-rmlab]'); if (l) edit.label = l.value; const g = f.querySelector('[data-rmgoal]'); if (g) edit.goal_ml = +g.value || 2000;
  }

  async function draw(fresh) {
    const view = document.getElementById('v-oggi'); let box = document.getElementById('rmBox');
    if (!on() || !view) { if (box) box.hidden = true; return; }
    if (fresh || !R || (Ld && Ld !== today())) { if (Ld && Ld !== today()) Lg = []; if (busy) return; busy = true; const ok = await load().finally(() => { busy = false; }); if (!ok) { if (box) box.hidden = true; return; } }
    if (!box) { box = document.createElement('div'); box.id = 'rmBox'; box.className = 'c rmB'; box.setAttribute('data-nosearch', ''); box.setAttribute('data-sec', 'promemoria'); box.setAttribute('data-sec-l', 'Promemoria acqua e integratori'); box.style.margin = '0 0 18px'; }
    const anchor = document.getElementById('cmpBox') || view.querySelector('.hero.hmIn') || document.getElementById('hmBox');
    if (anchor && anchor.parentNode && box.previousElementSibling !== anchor) anchor.after(box); else if (!box.parentNode) (view.querySelector('p.sub') || view.firstElementChild).after(box);
    box.hidden = false; box.innerHTML = card(); tile(); if (window.SEGNATO) SEGNATO.draw();
  }
  /* r285 (Mirko, commento su #13): l'acqua di oggi in vista tra i riquadri in alto di Oggi; toccandola si segna quanto si è bevuto */
  function tile() {
    const g = document.querySelector('#hmBox .hm-g'); if (!g || !R) return; const w = water(), d = drunk(); let t = g.querySelector('[data-rmtile]');
    if (!w || (!w.active && !d)) { if (t) t.remove(); return; }
    const l = v => (v / 1000).toFixed(v % 1000 % 100 ? 2 : 1).replace('.', ','), goal = w.goal_ml || 2000;
    if (!t) { t = document.createElement('a'); t.href = '#oggi'; t.className = 'hm-t'; t.dataset.rmtile = '1'; t.setAttribute('role', 'button'); g.insertBefore(t, g.children[2] || null); }
    const h = `<span class="i">💧</span><b>Acqua</b><small>${l(d)} l di ${l(goal)} l oggi</small><span class="rmBar" aria-hidden="true" style="flex:0 0 6px;height:6px;margin-top:6px"><i style="width:${Math.min(100, Math.round(d / goal * 100))}%"></i></span>`;
    if (t.innerHTML !== h) t.innerHTML = h;
  }
  document.addEventListener('click', e => { const t = e.target.closest('[data-rmtile]'); if (!t) return; e.preventDefault(); const w = water(); if (w) sheet(w.id, 'man:' + Date.now()); });
  /* App aperta dal promemoria ma arrivata su Oggi senza finestrella (telefono lento: l'indirizzo della notifica si perde all'avvio):
     se un promemoria è partito da meno di 10 minuti e non ha risposta, si apre la sua. Una volta sola per orario, solo nell'app installata. */
  function recent() {
    if (!window.__NATIVE_APP || !R || document.querySelector('.rmS') || /[?&]/.test(location.hash) || !(location.hash === '' || location.hash === '#oggi')) return;
    const l = Lg.filter(x => x.status === 'sent' && x.at && Date.now() - new Date(x.at) < 10 * 60e3).sort((a, b) => new Date(b.at) - new Date(a.at))[0]; if (!l) return;
    const k = 'rmSeen', v = l.reminder_id + '|' + l.day + '|' + l.slot; if (localStorage.getItem(k) === v) return;
    localStorage.setItem(k, v); sheet(l.reminder_id, l.slot, l.day);
  }

  let wOther = false;
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-rmwi]')) { e.preventDefault(); const b = document.querySelector('[data-rmw="ok"]'); if (b) b.click(); } });
  async function addWater(ml, slot, rid, was) {
    const { sb, me } = dc(); const w = water(); ml = Math.round(+ml);
    if (!isFinite(ml) || ml <= 0 || ml > 3000) return toast('Scrivi i ml (da 1 a 3000)');
    while (!was && (Lg.some(l => l.slot === slot) && /^man:/.test(slot || '') || !slot)) slot = 'man:' + Math.max(Date.now(), ++lastMan);
    const row = { reminder_id: rid || (w ? w.id : null), user_id: me.id, day: today(), slot, status: 'done', amount_ml: ml, at: new Date().toISOString() }; if (was) Object.assign(row, { day: was.day, at: was.at }); qPut(row); flying.add(row.slot);
    /* 24/12: si vede subito, prima della risposta del server (con la rete lenta passavano secondi senza alcun segno e si toccava più volte) */
    const tmp = Object.assign({ id: 'p' + slot, _p: 1 }, row), old = row.day === today() ? Lg.filter(l => l.slot === slot && l.reminder_id === row.reminder_id) : [];
    if (row.day === today()) Lg = Lg.filter(l => !old.includes(l)).concat(tmp); draw(); occNow(row);
    const fail = (m, no) => { flying.delete(row.slot); if (no) occNow(row, true); if (!no) { if (!was) toast(`+${ml} ml segnati nel telefono: arrivano al coach appena torna la connessione`); return true; } qDel(row); Lg = Lg.filter(l => l !== tmp).concat(old); draw(); toast(`Acqua non segnata (${ml} ml): ${m}. Riprova.`); return false; };
    try {
      if (!row.reminder_id) { // nessun promemoria acqua ancora: lo creo in pausa per agganciare il registro (uno solo anche con tocchi ravvicinati)
        if (!mkW) mkW = Promise.resolve(sb.from('client_reminders').insert(Object.assign({ user_id: me.id, kind: 'water', active: false, days: [1, 2, 3, 4, 5, 6, 7] }, DEF.water)).select().single()).then(c => { if (c.error) throw Object.assign(c.error, { status: c.status }); if (!R.some(x => x.id === c.data.id)) R.push(c.data); return c.data; }).finally(() => { mkW = null; });
        tmp.reminder_id = row.reminder_id = (await mkW).id;
      }
      const r = await sb.from('client_reminder_log').upsert(row, { onConflict: 'reminder_id,day,slot' }).select().single();
      if (r.error) return fail(r.error.message, !!(r.error.code || r.status)); // status 0 = nessuna rete: resta in coda; il server ha risposto no: si dice e si toglie
      flying.delete(row.slot); qDel(row); if (row.day === today()) Lg = Lg.filter(l => l !== tmp && l.id !== r.data.id).concat(r.data); draw(); occNow(r.data); if (!window.SEGNATO) toast(`+${ml} ml segnati`); return true;
    } catch (e) { return fail(e.message || 'rete assente', !!(e.code || e.status)); }
  }
  let mkW = null, lastMan = 0;
  // r347 (27/12): un promemoria segnato sparisce subito da Notifiche, numeri e centro notifiche del telefono (remocc.js)
  const occNow = (row, undone) => { if (window.REMOCC && /^\d\d:\d\d$/.test(row.slot || '')) REMOCC.changed(row, undone); };
  /* «2» nella casella dei ml di solito vuol dire 2 litri: lo chiedo invece di segnare 2 ml */
  function askMl(v, go) {
    v = +String(v).replace(',', '.'); if (!(v > 0)) return toast('Scrivi i ml'); if (v > 3) return go(v);
    const n = String(v).replace('.', ','), ml = Math.round(v * 1000), s = document.createElement('div'); s.className = 'rmS'; s.style.zIndex = 72; s.setAttribute('data-nosearch', ''); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'Litri o millilitri');
    s.innerHTML = `<div class="bx"><h3>Hai scritto ${n}: litri?</h3><div class="rw"><button type="button" class="ok" data-v="${ml}">Sì, ${n} l (${ml} ml)</button>${v >= 1 ? `<button type="button" data-v="${v}">No, ${n} ml</button>` : ''}<button type="button" data-v="">Annulla</button></div></div>`;
    s.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (e.target !== s && !b) return; s.remove(); if (b && b.dataset.v) go(+b.dataset.v); }); document.body.appendChild(s);
  }
  /* cambia o togli una bevuta già segnata (anche di un giorno prima, da «Segnato oggi») */
  function editDrink(l) {
    document.querySelectorAll('.rmS').forEach(x => x.remove());
    const s = document.createElement('div'); s.className = 'rmS'; s.setAttribute('data-nosearch', ''); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', 'Modifica acqua');
    s.innerHTML = `<div class="bx"><h3>Acqua · ${at(l)}</h3><div class="rw"><input type="number" inputmode="numeric" min="1" max="3000" step="10" value="${+l.amount_ml}" data-mlx aria-label="Millilitri" style="width:110px"> ml <button type="button" class="ok" data-sv="1">Salva</button></div><div class="rw"><button type="button" data-rm="1">Togli</button><button type="button" data-cls="1">Chiudi</button></div></div>`;
    s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-cls]')) return s.remove();
      if (e.target.closest('[data-rm]')) { s.remove(); return undo(l); }
      if (e.target.closest('[data-sv]')) askMl(s.querySelector('[data-mlx]').value, async v => { v = Math.round(v); if (v > 3000) return toast('Scrivi i ml (da 1 a 3000)'); s.remove();
        const r = await dc().sb.from('client_reminder_log').update({ amount_ml: v, status: 'done' }).eq('id', l.id).eq('user_id', dc().me.id).select().single(); if (r.error) return toast('Non salvato: ' + r.error.message);
        Lg = Lg.map(x => x.id === l.id ? r.data : x); draw(); }); });
    document.body.appendChild(s);
  }
  /* togliere: le voci segnate a mano si cancellano, quelle di un orario tornano «inviate» (cancellarle farebbe ripartire la notifica) */
  async function undo(l) {
    const { sb, me } = dc(), man = /^man:/.test(l.slot || ''), T = sb.from('client_reminder_log');
    const r = await (man ? T.delete() : T.update({ status: 'sent', amount_ml: null })).eq('id', l.id).eq('user_id', me.id);
    if (r.error) return toast('Non tolto: ' + r.error.message);
    Lg = man ? Lg.filter(x => x.id !== l.id) : Lg.map(x => x.id === l.id ? Object.assign({}, x, { status: 'sent', amount_ml: null }) : x); draw(); if (!man) occNow(Object.assign({}, l, { status: 'sent', amount_ml: null })); toast('Tolto');
  }
  async function setSlot(rid, slot, status, ml, day, more) {
    const { sb, me } = dc(); const row = { reminder_id: rid, user_id: me.id, day: day || today(), slot, status, amount_ml: ml || null, at: new Date().toISOString() }; if (more) Object.assign(row, more);
    const r = await sb.from('client_reminder_log').upsert(row, { onConflict: 'reminder_id,day,slot' }).select().single();
    if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    if (row.day === today()) Lg = Lg.filter(l => l.id !== r.data.id).concat(r.data); occNow(r.data); return true;
  }

  /* ---------- finestrella aperta dalla notifica: #oggi&rem=ID&slot=HH:MM&day=AAAA-MM-GG ---------- */
  function fromHash() {
    const m = /[&?]rem=(\d+)(?:&slot=([0-9:]{5}))?(?:&day=(\d{4}-\d\d-\d\d))?/.exec(location.hash); if (!m || !on()) return;
    const rid = +m[1], slot = m[2] || hhmm(romeNow());
    try { history.replaceState(null, '', location.hash.replace(/[&?]rem=\d+(&slot=[0-9:]{5})?(&day=[\d-]{10})?/, '')); } catch (e) {}
    (R ? Promise.resolve(true) : load()).then(async ok => { if (ok === false) return; const day = m[3] || (m[2] ? await dayOf(rid, slot) : today()); localStorage.setItem('rmSeen', rid + '|' + day + '|' + slot); sheet(rid, slot, day); });
  }
  /* notifiche inviate prima di r347: nell'indirizzo manca il giorno. Se quell'ora oggi non è ancora arrivata, la notifica è dell'ultimo giorno
     in cui è partita: prima si segnava oggi, e il promemoria di oggi a quell'ora non arrivava più */
  async function dayOf(rid, slot) {
    if (slot <= hhmm(romeNow())) return today();
    const { data } = await dc().sb.from('client_reminder_log').select('day').eq('user_id', dc().me.id).eq('reminder_id', rid).eq('slot', slot).gt('id', -1).order('day', { ascending: false }).limit(1);
    return (data && data[0] && data[0].day) || today();
  }
  async function sheet(rid, slot, day) {
    const r = (R || []).find(x => x.id === rid) || (rid === 0 ? { kind: 'water' } : null); if (!r) return toast('Promemoria non trovato');
    const man = /^man:/.test(slot); day = day || today(); const past = day < today(); let was = null;
    if (!man) { was = !past && Lg.find(l => l.reminder_id === rid && l.slot === slot) || null; // stato vero: forse già segnato da un altro dispositivo
      if (!was || was.status !== 'done') try { const q = await dc().sb.from('client_reminder_log').select('*').eq('user_id', dc().me.id).eq('reminder_id', rid).eq('day', day).eq('slot', slot).gt('id', -1).limit(1); if (q.data && q.data[0] && !(was && was._p)) was = q.data[0]; } catch (e) {} }
    const isDone = !!(was && was.status === 'done');
    document.querySelectorAll('.rmS').forEach(x => x.remove());
    const isW = r.kind === 'water', lab = isW ? 'Acqua' : r.label || (r.kind === 'supp' ? 'Integratori' : 'Promemoria');
    const s = document.createElement('div'); s.className = 'rmS'; s.setAttribute('data-nosearch', ''); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', lab);
    s.innerHTML = `<div class="bx"><h3>${esc(lab)}${man ? '' : ' · ' + esc(slot)}</h3>${man ? '' : `<div class="rmWh"><b>${esc(window.REMOCC ? REMOCC.when(day, slot) : day + ' ' + slot)}</b>${past ? '<br>Promemoria di un giorno passato: quello che segni va in quel giorno, non in oggi.' : ''}</div>`}${isDone ? `<div class="rmWh ok">✓ Già segnato${was.amount_ml ? ': <b>' + was.amount_ml + ' ml</b>' : ''} alle ${at(was)}.${isW ? ' Se tocchi una quantità la cambi.' : ''}</div>` : ''}${isW ? `${past ? '' : `<div class="note">Oggi finora: <b>${(drunk() / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} l</b> di ${(goal() / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} l</div>`}<div>${past ? 'Quanto avevi bevuto?' : 'Quanto hai bevuto adesso?'}</div><div class="rw">${[150, 250, 330, 500].map(v => `<button type="button" data-ml="${v}" class="${v === 250 ? 'ok' : ''}">${v} ml</button>`).join('')}<input type="number" min="1" max="3000" step="10" placeholder="altro ml" data-mlx style="width:110px"><button type="button" data-mlgo="1">Segna</button></div>` : isDone ? '' : `<div class="rw"><button type="button" class="ok" data-done="1">✓ ${r.kind === 'supp' ? 'Preso' : 'Fatto'}</button></div>`}
      <div class="rw">${man || isDone ? '' : (past ? '' : '<button type="button" data-snz="1">Rimanda 30 minuti</button>') + '<button type="button" data-skp="1">Salta</button>'}<button type="button" data-cls="1">Chiudi</button></div></div>`;
    const close = () => { s.remove(); draw(); }, water1 = v => past ? addWater(v, slot, rid, { day, at: new Date().toISOString() }).then(k => { if (k && !window.SEGNATO) toast(`${Math.round(v)} ml segnati`); }) : addWater(v, slot, rid);
    s.addEventListener('click', async e => {
      if (e.target === s || e.target.closest('[data-cls]')) return close();
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ml || b.dataset.mlgo) { const v = b.dataset.ml || (s.querySelector('[data-mlx]') || {}).value; if (b.dataset.ml) { water1(v); return close(); } return askMl(v, x => { if (x > 3000) return toast('Scrivi i ml (da 1 a 3000)'); water1(x); close(); }); }
      if (b.dataset.done) { if (await setSlot(rid, slot, 'done', null, day) && !window.SEGNATO) toast('Segnato come fatto'); return close(); }
      if (b.dataset.skp) { if (await setSlot(rid, slot, 'skip', null, day)) toast('Saltato per questa volta'); return close(); }
      if (b.dataset.snz) { const t = new Date(romeNow().getTime() + 30 * 60e3); while (Lg.some(l => l.reminder_id === rid && l.slot === hhmm(t))) t.setMinutes(t.getMinutes() + 1); const ns = hhmm(t); // mai sopra un orario che ha già la sua risposta
        if (t.getDate() !== romeNow().getDate()) return toast('Troppo tardi per rimandare a domani');
        if (await setSlot(rid, ns, 'pending')) { toast('Te lo ricordo alle ' + ns); if (!(was && was.status === 'done')) await setSlot(rid, slot, 'skip', null, day, { moved_to: ns }); } return close(); }
    });
    document.body.appendChild(s);
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('#rmBox button'); if (!b) return; const { sb, me } = dc(), ds = b.dataset;
    /* r145 (Mirko, 17/12: «non fa confermare la quantità»): «Altro…» usava prompt(), che nell'app Android non compare.
       Ora apre una casella nel riquadro con «Segna» (Invio funziona uguale) */
    if (ds.rmw) { if (ds.rmw === 'x') { wOther = !wOther; draw(); if (wOther) setTimeout(() => { const i = document.querySelector('[data-rmwi]'); if (i) { i.focus(); i.select(); } }, 30); return; }
      if (ds.rmw === 'ok') { const v = (document.querySelector('[data-rmwi]') || {}).value; return askMl(v, x => { if (x > 3000) return toast('Scrivi i ml (da 1 a 3000)'); wOther = false; addWater(x); }); }
      return addWater(+ds.rmw); }
    if (ds.rmhist) { try { sessionStorage.setItem('roGo', '1'); } catch (e) {} location.hash = '#notifiche'; return; }
    if (ds.rmed) { const l = Lg.find(x => String(x.id) === ds.rmed); return l && editDrink(l); }
    if (ds.rmu) { const L = Lg.filter(l => /^man:/.test(l.slot) && l.amount_ml && !l._p).sort((a, b) => String(b.slot).localeCompare(String(a.slot)));
      if (!L[0]) return; const r = await sb.from('client_reminder_log').delete().eq('id', L[0].id).eq('user_id', me.id); if (r.error) return toast(r.error.message); Lg = Lg.filter(l => l !== L[0]); return draw(); }
    if (ds.rmt) { const r = R.find(x => x.id === +ds.rmt); if (!r) return; const q = await sb.from('client_reminders').update({ active: !r.active, updated_at: new Date().toISOString() }).eq('id', r.id).eq('user_id', me.id); if (q.error) return toast(q.error.message); r.active = !r.active; return draw(); }
    if (ds.rme) { const r = R.find(x => x.id === +ds.rme); edit = r ? { id: r.id, kind: r.kind, label: r.label || '', times: [...(r.times || [])], days: [...(r.days || [])], goal_ml: r.goal_ml } : null; return draw(); }
    if (ds.rmn) { const d = DEF[ds.rmn] || { label: '', times: ['09:00'] }; edit = { id: 0, kind: ds.rmn, label: d.label || '', times: [...d.times], days: [1, 2, 3, 4, 5, 6, 7], goal_ml: d.goal_ml || null }; return draw(); }
    if (ds.rmx) { edit = null; return draw(); }
    if (ds.rmta) { readForm(); edit.times.push(edit.times.length ? edit.times[edit.times.length - 1] : '09:00'); return draw(); }
    if (ds.rmtx != null) { readForm(); edit.times.splice(+ds.rmtx, 1); return draw(); }
    if (ds.rmd) { readForm(); const k = +ds.rmd; edit.days = edit.days.includes(k) ? edit.days.filter(x => x !== k) : [...edit.days, k].sort(); return draw(); }
    if (ds.rmdel) { if (ds.rmdel !== 'sure') { b.dataset.rmdel = 'sure'; b.textContent = 'Tocca ancora per togliere (quello che hai segnato resta)'; return; } // r145: niente confirm() (nell'app Android può non comparire)
      const q = await sb.from('client_reminders').update({ active: false, times: [], updated_at: new Date().toISOString() }).eq('id', edit.id).eq('user_id', me.id); // in pausa e senza orari: il registro resta
      if (q.error) return toast(q.error.message); edit = null; await load(); return draw(); }
    if (ds.rms) { readForm(); const times = [...new Set(edit.times.filter(t => /^\d\d:\d\d$/.test(t)))].sort();
      if (!times.length) return toast('Metti almeno un orario'); if (!edit.days.length) return toast('Scegli almeno un giorno');
      const row = { kind: edit.kind, label: String(edit.label || '').slice(0, 80), times, days: edit.days, goal_ml: edit.kind === 'water' ? Math.min(6000, Math.max(500, +edit.goal_ml || 2000)) : null, active: true, updated_at: new Date().toISOString() };
      const q = edit.id ? await sb.from('client_reminders').update(row).eq('id', edit.id).eq('user_id', me.id) : await sb.from('client_reminders').insert(Object.assign({ user_id: me.id }, row));
      if (q.error) return toast('Non salvato: ' + q.error.message); edit = null; await load(); draw(); toast('Promemoria salvato: arriva come notifica'); }
  });

  addEventListener('hashchange', () => { fromHash(); if (location.hash.startsWith('#oggi') || location.hash === '') draw(); });
  addEventListener('dc-auth', () => { R = null; Lg = []; missing = false; edit = null; draw(true).then(fromHash).then(() => setTimeout(recent, 4000)); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (location.hash.startsWith('#oggi') || location.hash === '')) draw(true); });
  if (window.DC) draw(true).then(fromHash);
  window.REMIND = { draw, sheet, load, setSlot, water: addWater, log: () => Lg, list: () => R || [], tile, edit: editDrink, undo, goal, tot: () => ({ ml: drunk(), goal: goal() }), of: id => (R || []).find(x => x.id === id), drink: () => { const w = water(); sheet(w ? w.id : 0, 'man:' + Date.now()); } };
})();
