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
.rmI b{font-weight:700}.rmI small{color:var(--mut)}.rmI .grow{flex:1}.rmI.off{opacity:.55}
.rmE{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:12px;padding:10px;margin-top:6px}
.rmE input[type=text],.rmE input[type=number],.rmE input[type=time],.rmS input{min-height:36px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;font:inherit;background:var(--bg);color:inherit}
.rmE .rw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rmE .dy button{min-width:44px;padding:6px 8px}.rmE .dy button.on{background:var(--blu);border-color:var(--blu);color:#fff}
.rmS{position:fixed;inset:0;z-index:70;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center}
.rmS .bx{background:var(--card,var(--bg));color:inherit;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + var(--sab,0px));width:min(520px,100%);display:flex;flex-direction:column;gap:10px;box-shadow:0 -8px 30px rgba(0,0,0,.25)}
.rmS .rw{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rmS h3{margin:0}
@media(min-width:900px){.rmS{align-items:center}.rmS .bx{border-radius:18px}}`;
  document.head.appendChild(st);

  let R = null, Lg = [], missing = false, busy = false, edit = null;
  async function load() {
    if (!on() || missing) return false; const { sb, me } = dc();
    const [a, b] = await Promise.all([
      sb.from('client_reminders').select('*').eq('user_id', me.id).order('id'),
      sb.from('client_reminder_log').select('*').eq('user_id', me.id).eq('day', today())]);
    if (a.error) { if (/client_reminders|42P01|PGRST205|schema cache/i.test(a.error.message + (a.error.code || ''))) missing = true; return false; }
    R = a.data || []; Lg = b.data || []; return true;
  }
  const water = () => R && R.find(r => r.kind === 'water');
  const drunk = () => Lg.reduce((s, l) => s + (+l.amount_ml || 0), 0);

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
      <div class="rw" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" data-rmw="250">+ 250 ml</button><button type="button" data-rmw="500">+ 500 ml</button><button type="button" data-rmw="x">Altro…</button>${wOther ? '<span class="rmX" style="display:flex;gap:6px;align-items:center;flex-basis:100%"><input type="number" inputmode="numeric" min="1" max="3000" step="10" value="330" data-rmwi aria-label="Quanti ml hai bevuto" style="width:110px;min-height:38px;border:1px solid var(--line);border-radius:10px;padding:4px 8px;font:inherit;background:var(--bg);color:inherit"> ml <button type="button" class="ok" data-rmw="ok">Segna</button></span>' : ''}${Lg.some(l => l.amount_ml && /^man:/.test(l.slot)) ? '<button type="button" data-rmu="1">Annulla l\'ultimo</button>' : ''}</div>
      <div class="rmL">${(R || []).map(item).join('')}${edit && !edit.id ? form() : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${!water() ? '<button type="button" data-rmn="water">+ Promemoria acqua</button>' : ''}${!(R || []).some(r => r.kind === 'supp') ? '<button type="button" data-rmn="supp">+ Promemoria integratori</button>' : ''}<button type="button" data-rmn="custom">+ Altro promemoria</button></div>`;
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
    if (fresh || !R) { if (busy) return; busy = true; const ok = await load().finally(() => { busy = false; }); if (!ok) { if (box) box.hidden = true; return; } }
    if (!box) { box = document.createElement('div'); box.id = 'rmBox'; box.className = 'c rmB'; box.setAttribute('data-nosearch', ''); box.setAttribute('data-sec', 'promemoria'); box.setAttribute('data-sec-l', 'Promemoria acqua e integratori'); box.style.margin = '0 0 18px'; }
    const anchor = document.getElementById('cmpBox') || view.querySelector('.hero.hmIn') || document.getElementById('hmBox');
    if (anchor && anchor.parentNode && box.previousElementSibling !== anchor) anchor.after(box); else if (!box.parentNode) (view.querySelector('p.sub') || view.firstElementChild).after(box);
    box.hidden = false; box.innerHTML = card(); tile();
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
    localStorage.setItem(k, v); sheet(l.reminder_id, l.slot);
  }

  let wOther = false;
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-rmwi]')) { e.preventDefault(); const b = document.querySelector('[data-rmw="ok"]'); if (b) b.click(); } });
  async function addWater(ml, slot, rid) {
    const { sb, me } = dc(); const w = water(); ml = Math.round(+ml);
    if (!isFinite(ml) || ml <= 0 || ml > 3000) return toast('Scrivi i ml (da 1 a 3000)');
    const row = { reminder_id: rid || (w ? w.id : null), user_id: me.id, day: today(), slot: slot || 'man:' + Date.now(), status: 'done', amount_ml: ml };
    if (!row.reminder_id) { // nessun promemoria acqua ancora: lo creo in pausa per agganciare il registro
      const c = await sb.from('client_reminders').insert(Object.assign({ user_id: me.id, kind: 'water', active: false, days: [1, 2, 3, 4, 5, 6, 7] }, DEF.water)).select().single();
      if (c.error) return toast('Non salvato: ' + c.error.message); R.push(c.data); row.reminder_id = c.data.id;
    }
    const r = await sb.from('client_reminder_log').upsert(row, { onConflict: 'reminder_id,day,slot' }).select().single();
    if (r.error) return toast('Non salvato: ' + r.error.message);
    Lg = Lg.filter(l => l.id !== r.data.id).concat(r.data); draw(); toast(`+${ml} ml segnati`);
  }
  async function setSlot(rid, slot, status, ml) {
    const { sb, me } = dc(); const row = { reminder_id: rid, user_id: me.id, day: today(), slot, status, amount_ml: ml || null, at: new Date().toISOString() };
    const r = await sb.from('client_reminder_log').upsert(row, { onConflict: 'reminder_id,day,slot' }).select().single();
    if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    Lg = Lg.filter(l => l.id !== r.data.id).concat(r.data); return true;
  }

  /* ---------- finestrella aperta dalla notifica: #oggi&rem=ID&slot=HH:MM ---------- */
  function fromHash() {
    const m = /[&?]rem=(\d+)(?:&slot=([0-9:]{5}))?/.exec(location.hash); if (!m || !on()) return;
    const rid = +m[1], slot = m[2] || hhmm(romeNow());
    try { history.replaceState(null, '', location.hash.replace(/[&?]rem=\d+(&slot=[0-9:]{5})?/, '')); } catch (e) {}
    (R ? Promise.resolve(true) : load()).then(ok => { if (ok !== false) { localStorage.setItem('rmSeen', rid + '|' + today() + '|' + slot); sheet(rid, slot); } });
  }
  function sheet(rid, slot) {
    const r = (R || []).find(x => x.id === rid); if (!r) return toast('Promemoria non trovato');
    document.querySelectorAll('.rmS').forEach(x => x.remove());
    const isW = r.kind === 'water', lab = isW ? 'Acqua' : r.label || (r.kind === 'supp' ? 'Integratori' : 'Promemoria');
    const s = document.createElement('div'); s.className = 'rmS'; s.setAttribute('data-nosearch', ''); s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', lab);
    s.innerHTML = `<div class="bx"><h3>${esc(lab)}${/^man:/.test(slot) ? '' : ' · ' + esc(slot)}</h3>${isW ? `<div>Quanto hai bevuto?</div><div class="rw">${[150, 250, 330, 500].map(v => `<button type="button" data-ml="${v}" class="${v === 250 ? 'ok' : ''}">${v} ml</button>`).join('')}<input type="number" min="1" max="3000" step="10" placeholder="altro ml" data-mlx style="width:110px"><button type="button" data-mlgo="1">Segna</button></div>` : `<div class="rw"><button type="button" class="ok" data-done="1">✓ Preso</button></div>`}
      <div class="rw">${/^man:/.test(slot) ? '' : '<button type="button" data-snz="1">Rimanda 30 minuti</button><button type="button" data-skp="1">Salta</button>'}<button type="button" data-cls="1">Chiudi</button></div></div>`;
    const close = () => { s.remove(); draw(); };
    s.addEventListener('click', async e => {
      if (e.target === s || e.target.closest('[data-cls]')) return close();
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ml || b.dataset.mlgo) { const v = b.dataset.ml || (s.querySelector('[data-mlx]') || {}).value; if (!(+v > 0)) return toast('Scrivi i ml'); await addWater(v, slot, rid); return close(); }
      if (b.dataset.done) { if (await setSlot(rid, slot, 'done')) toast('Segnato come fatto'); return close(); }
      if (b.dataset.skp) { if (await setSlot(rid, slot, 'skip')) toast('Saltato per questa volta'); return close(); }
      if (b.dataset.snz) { const t = new Date(romeNow().getTime() + 30 * 60e3), ns = hhmm(t);
        if (ns < slot && t.getDate() !== romeNow().getDate()) return toast('Troppo tardi per rimandare a domani');
        if (await setSlot(rid, ns, 'pending')) toast('Te lo ricordo alle ' + ns); return close(); }
    });
    document.body.appendChild(s);
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('#rmBox button'); if (!b) return; const { sb, me } = dc(), ds = b.dataset;
    /* r145 (Mirko, 17/12: «non fa confermare la quantità»): «Altro…» usava prompt(), che nell'app Android non compare.
       Ora apre una casella nel riquadro con «Segna» (Invio funziona uguale) */
    if (ds.rmw) { if (ds.rmw === 'x') { wOther = !wOther; draw(); if (wOther) setTimeout(() => { const i = document.querySelector('[data-rmwi]'); if (i) { i.focus(); i.select(); } }, 30); return; }
      if (ds.rmw === 'ok') { const v = (document.querySelector('[data-rmwi]') || {}).value; if (!(+v > 0)) return toast('Scrivi i ml'); wOther = false; return addWater(v); }
      return addWater(+ds.rmw); }
    if (ds.rmu) { const L = Lg.filter(l => /^man:/.test(l.slot) && l.amount_ml).sort((a, b) => String(b.slot).localeCompare(String(a.slot)));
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
  window.REMIND = { draw, sheet, load, tile };
})();
