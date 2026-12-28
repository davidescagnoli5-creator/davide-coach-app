/* Piano alimentare del cliente: la scelta del pasto viene registrata.
   - "Segna come fatto" scrive nel Diario (food_diary, kind 'plan') l'opzione e le varianti scelte: il coach la vede nel diario del cliente.
   - Cambiando opzione o variante dopo averlo segnato, la riga di oggi si aggiorna (non se ne crea un'altra).
   - Togliere la spunta toglie solo la riga creata da quella spunta (data.src = 'pv'), mai le altre voci del diario.
   - "Ho mangiato altro": testo libero (riga 'food' con nota "Fuori piano") oppure ricerca alimenti del Diario con i valori.
   - Sotto ogni pasto: le scelte degli ultimi giorni per quel pasto, prese dal diario.
   Nessuna tabella nuova: usa food_diary e le sue regole di accesso (cliente scrive le sue righe, coach legge). */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const today = () => iso(new Date());
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 3500); } };
  const on = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role === 'client'); };
  const roBlock = () => { if (window.VIEWAS && VIEWAS.frame) { toast('Vista sola lettura: qui vedi come il cliente, il salvataggio è bloccato. Il cliente lo registra dalla sua app.'); return true; } return false; };
  const meals = () => (window.NUTRI && NUTRI.meals ? NUTRI.meals() : []) || [];
  const rerun = () => { if (window.__planView) window.__planView(); };
  const R = n => Math.round((+n || 0) * 10) / 10;

  const st = document.createElement('style');
  st.textContent = `.lkTile small.mtkTag,.lkC small.mtkTag{color:var(--blu);font-weight:700;overflow-wrap:anywhere}.mtk{margin-top:10px;border-top:1px dashed var(--line);padding-top:8px;font-size:13px}
.mtk .mtkH{color:var(--mut);line-height:1.45}.mtk .mtkH b{color:inherit;font-weight:700}
.mtk .mtkA{margin:0 0 6px;padding:6px 8px;border-radius:10px;background:var(--bg);border:1px solid var(--line)}.mtk .mtkA div{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.mtk .mtkA small{color:var(--mut);font-size:13px}.mtk .mtkA i{font-style:normal;font-size:11px;color:var(--blu);font-weight:700}
.mtk .mtkB{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.mtk .mtkPair{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:6px}.mtk .mtkPair button{width:100%;min-height:44px;font-weight:700}
.mtk .mtkX{margin-left:auto;border:1px solid var(--line);background:var(--bg);color:#c0392b;border-radius:99px;padding:3px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;min-height:30px}.mtk .mtkX.ask{background:#c0392b;color:#fff;border-color:#c0392b}
.mtk .mtkT{margin-top:6px;font-size:12.5px}.mtk .mtkNv{display:block;margin-top:4px;color:var(--mut)}
#mtkDay{margin:0 0 14px;padding:12px 14px;border:1px solid var(--line);border-radius:16px;background:var(--bg)}#mtkDay .h{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline}#mtkDay .h b{font-size:15px}
#mtkDay .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-top:8px}#mtkDay .g div{font-size:12.5px}#mtkDay .g b{font-size:14px}
#mtkDay .bar{height:6px;border-radius:9px;background:var(--line);overflow:hidden;margin-top:4px}#mtkDay .bar i{display:block;height:100%;background:var(--blu)}#mtkDay .bar i.over{background:#e67e22}#mtkDay small{color:var(--mut);font-size:13px}
#mtkDay .prev{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px}#mtkDay .prev b{font-size:13px}#mtkDay .prev button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:38px}#mtkDay .prev input{min-height:38px;border:1.5px solid var(--line);border-radius:99px;padding:5px 10px;background:var(--bg);color:inherit;font:inherit}
.mtk .mtkB button,.mtk .mtkF button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}
.mtk .mtkF{display:flex;flex-direction:column;gap:6px;margin-top:6px}.mtk .mtkF input{min-height:38px;border:1px solid var(--line);border-radius:10px;padding:6px 10px;font:inherit;background:var(--bg);color:inherit;width:100%;box-sizing:border-box}
.mtk .mtkF div{display:flex;gap:6px;flex-wrap:wrap}.mtk .mtkF .ok{background:var(--blu);border-color:var(--blu);color:#fff;font-weight:700}`;
  document.head.appendChild(st);

  /* ---------- righe degli ultimi 21 giorni (una sola lettura, poi in memoria) ---------- */
  let H = null, loading = null, uidH = null;
  // r331: anche gli alimenti ancora solo nel telefono (diary.js li invia appena può) si vedono e contano nel pasto
  const isLoc = x => /^l/.test(String(x.id));
  const withLoc = L => { const B = L.filter(x => !isLoc(x)), from = iso(Date.now() - 20 * 864e5); return (window.DIARY && DIARY.pending ? DIARY.pending().concat(DIARY.pendingPv ? DIARY.pendingPv() : []).filter(x => x.day >= from && !(x.kind === 'plan' && B.some(y => y.day === x.day && y.kind === 'plan' && (y.meal || '') === (x.meal || '')))) : []).concat(B); };
  function load(force) {
    if (!on()) return Promise.resolve([]); const uid = dc().me.id;
    if (H && !force && uidH === uid) return Promise.resolve(H); if (loading) return loading;
    loading = dc().sb.from('food_diary').select('id,day,meal,kind,name,note,data,created_at,grams,kcal,p,c,f').eq('client_id', uid).gte('day', iso(Date.now() - 20 * 864e5))
      .order('day', { ascending: false }).order('created_at', { ascending: false }).limit(400)
      .then(r => { loading = null; H = withLoc(r.error ? (uidH === uid && H || []) : (r.data || [])); uidH = uid; restore(); return H; }, () => { loading = null; return H = withLoc(uidH === uid && H || []); });
    return loading;
  }
  const mine = (m, x) => (x.meal || '') === (m.n || '');
  // r334: scelte dei pasti già segnati oggi riprese dal Diario (plans.js selRestore), anche se fatte su un altro dispositivo
  const touched = new Set();
  function restore() {
    if (!H || !on() || !window.PLANS || !PLANS.selRestore) return false;
    return PLANS.selRestore(H.filter(x => x.day === today() && x.kind === 'plan' && x.data && x.data.src === 'pv' && !/^(tmp|l)/.test(String(x.id))).reverse(), touched);
  }
  const saved = x => { const p = (x.data.di || 0) + ':' + x.data.mi + ':'; [...touched].forEach(k => k.startsWith(p) && touched.delete(k)); if (window.PLANS && PLANS.selSeen) PLANS.selSeen(x); };
  const pvToday = m => (H || []).filter(x => x.day === today() && mine(m, x) && x.data && x.data.src === 'pv' && !x.data.off);
  const planToday = m => (H || []).filter(x => x.day === today() && mine(m, x) && (x.kind === 'plan' || x.kind === 'partial'));
  const weekRo = () => { const P = window.NUTRI && NUTRI.plan && NUTRI.plan(); return !!(P && P._ro); };

  // testo della scelta: "Porridge: Fiocchi d'avena 30 g, Skyr 150 g (al posto di Yogurt greco)"
  function describe(m, i) {
    const c = window.PLANS && PLANS.cliChoice ? PLANS.cliChoice(m, i) : { foods: [], alts: {}, opt: 0, optName: '' };
    const sw = c.foods.filter(f => f.of).map(f => `${f.name} al posto di ${f.of}`);
    const gr = c.foods.filter(f => f.eaten).map(f => `${f.name} ${f.eaten} (piano ${f.qty})`);
    const nt = [sw.length ? 'Varianti: ' + sw.join(', ') : '', gr.length ? 'Quantità diverse: ' + gr.join(', ') : ''].filter(Boolean).join(' · ');
    return { c, name: (c.optName || 'Come da piano').slice(0, 300), note: (nt || 'Come da piano').slice(0, 1000) };
  }
  function rowFor(m, i) {
    const d = describe(m, i), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {};
    // r149: calorie e macro di quello che è stato davvero mangiato (varianti, grammi, "non l'ho mangiato"), non sempre quelle del piano
    const t = window.PLANS && PLANS.cliTot ? PLANS.cliTot(m, i) : { kcal: m.kcal, p: m.p, c: m.c, f: m.f };
    return { day: today(), meal: String(m.n || 'Pasto').slice(0, 200), kind: 'plan', name: d.name, note: d.note, kcal: R(t.kcal), p: R(t.p), c: R(t.c), f: R(t.f),
      data: { src: 'pv', mi: i, di: d.c.day, dayName: d.c.dayName, opt: d.c.opt, optName: d.c.optName, alts: d.c.alts, foods: d.c.foods, plan: P.name || P.title || '' } };
  }
  async function mark(i) {
    if (roBlock()) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso per segnare i pasti.');
    const m = meals()[i]; if (!m || !on()) return; await load();
    if (pvToday(m).length) return update(i); if (planToday(m).length) { rerun(); return toast('Pasto già segnato nel Diario: non lo conto due volte.'); }
    const d = dc(), row = Object.assign(rowFor(m, i), { client_id: d.me.id, pro_id: d.prof.pro_id || null });
    const tmp = Object.assign({ id: 'tmp' + Date.now(), created_at: new Date().toISOString() }, row); H = [tmp, ...(H || [])]; rerun();
    const r = await DIARY.put(row);
    const k = H.indexOf(tmp); if (r.error) { if (k >= 0) H.splice(k, 1); rerun(); return toast('Scelta non salvata: ' + r.error.message); }
    if (k >= 0) H[k] = r.data; saved(r.data); rerun(); if (r.local) toast('Segnato nel telefono: arriva al coach appena torna la connessione'); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function unmark(i) {
    if (roBlock()) return;
    const m = meals()[i]; if (!m || !on()) return; await load();
    const L = pvToday(m).filter(x => !/^tmp/.test(String(x.id))); if (!L.length) return;
    const before = H; H = H.filter(x => !L.includes(x)); rerun();
    L.filter(isLoc).forEach(x => DIARY.delLocal(x.day, x.id)); const S = L.filter(x => !isLoc(x)); if (!S.length) return;
    const r = await dc().sb.from('food_diary').delete().in('id', S.map(x => x.id)).eq('client_id', dc().me.id);
    if (r.error) { H = before; rerun(); return toast('Non tolto: ' + r.error.message); }
    if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function update(i) {
    const m = meals()[i]; if (!m || !on()) return; await load(); const L = pvToday(m).filter(x => !/^tmp/.test(String(x.id))); if (!L.length) return;
    const nw = rowFor(m, i), x = L[0], up = { name: nw.name, note: nw.note, data: nw.data, kcal: nw.kcal, p: nw.p, c: nw.c, f: nw.f }; Object.assign(x, up); rerun();
    if (isLoc(x)) { DIARY.delLocal(x.day, x.id); H = H.filter(z => z !== x); return mark(i); } // non ancora partita: si riscrive con la scelta nuova
    const r = await dc().sb.from('food_diary').update(up).eq('id', x.id).eq('client_id', dc().me.id);
    if (r.error) return toast('Scelta non aggiornata: ' + r.error.message); saved(x);
    if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function other(i, txt, vals) {
    if (roBlock()) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso.');
    const m = meals()[i]; txt = String(txt || '').trim(); if (!m || !txt) return toast('Scrivi cosa hai mangiato'); if (!on()) return;
    if (editing.has(i)) { // modifica di un "altro" già salvato: aggiorna solo il testo, la riga resta
      const id = editing.get(i), x = (H || []).find(z => z.id === id); if (!x) { editing.delete(i); return toast('Voce non trovata: ricarica'); }
      const r = await dc().sb.from('food_diary').update({ name: txt.slice(0, 300) }).eq('id', id).eq('client_id', dc().me.id).select('id,day,meal,kind,name,note,data,created_at,grams,kcal,p,c,f').single();
      if (r.error) return toast('Non salvato: ' + r.error.message);
      Object.assign(x, r.data); editing.delete(i); formOpen.delete(i); rerun(); toast('Modificato: il coach vede la versione nuova'); if (window.DIARY && DIARY.refresh) DIARY.refresh(); return;
    }
    const d = dc(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {};
    const row = { day: today(), meal: String(m.n || 'Pasto').slice(0, 200), kind: 'food', name: txt.slice(0, 300), note: 'Fuori piano', kcal: R(vals && vals.kcal), p: R(vals && vals.p), c: R(vals && vals.c), f: R(vals && vals.f),
      data: { src: 'pv', off: 1, mi: i, di: P._day > 0 ? P._day : 0 }, client_id: d.me.id, pro_id: d.prof.pro_id || null };
    const r = await DIARY.put(row);
    if (r.error) return toast('Non salvato: ' + r.error.message);
    if (window.SAVE) SAVE.formDone('mtk:' + i); H = [r.data, ...(H || []).filter(x => x.id !== r.data.id)]; formOpen.delete(i); rerun(); toast(r.local ? 'Salvato nel telefono: arriva al coach appena torna la connessione' : 'Salvato nel diario: il coach lo vede'); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }

  /* ---------- togliere un'aggiunta (r149, Mirko): solo righe 'food' di oggi del cliente, mai quelle del piano ---------- */
  let delAsk = null, delT = 0;
  async function del(id) {
    if (roBlock()) return;
    if (!on()) return; const x = (H || []).find(z => String(z.id) === String(id)); if (!x || x.kind !== 'food' || x.day !== today()) return;
    if (delAsk !== String(id)) { delAsk = String(id); clearTimeout(delT); delT = setTimeout(() => { delAsk = null; rerun(); paintDay(); dispatchEvent(new Event('dc-mtk')); }, 4000); rerun(); dispatchEvent(new Event('dc-mtk')); return; }
    delAsk = null; clearTimeout(delT); const before = H; H = H.filter(z => z !== x); rerun(); paintDay(); dispatchEvent(new Event('dc-mtk'));
    if (isLoc(x)) { DIARY.delLocal(x.day, x.id); return toast('Tolto: ' + x.name); }
    const r = await dc().sb.from('food_diary').delete().eq('id', x.id).eq('client_id', dc().me.id).eq('kind', 'food');
    if (r.error) { H = before; rerun(); paintDay(); dispatchEvent(new Event('dc-mtk')); return toast('Non tolto: ' + r.error.message); }
    if (window.MEALAI) MEALAI.drop(x); toast('Tolto: ' + x.name); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }

  /* ---------- "Mangiato oggi" in cima al Piano (r149, Mirko): pasti segnati + aggiunte, contro l'obiettivo del piano ---------- */
  function dayHtml() {
    const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || null; if (!P || !H) return '';
    const sk = P.show_kcal !== false, sm = P.show_macros !== false; if (!sk && !sm) return '';
    const T = H.filter(x => x.day === today()), s = T.reduce((a, x) => { a.kcal += +x.kcal || 0; a.p += +x.p || 0; a.c += +x.c || 0; a.f += +x.f || 0; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
    const nv = T.filter(x => x.kind === 'food' && !(+x.kcal)).length, nm = T.filter(x => x.kind === 'plan').length;
    const cell = (lab, v, g, u) => { const pc = g > 0 ? Math.round(v / g * 100) : 0; return `<div>${lab}<br><b>${Math.round(v)}</b>${g ? ` <small>/ ${Math.round(g)}${u}</small>` : ''}<div class="bar"><i class="${pc > 105 ? 'over' : ''}" style="width:${Math.min(100, pc)}%"></i></div></div>`; };
    const cells = [sk && cell('Kcal', s.kcal, +P.kcal, ''), sm && cell('Proteine', s.p, +P.p, ' g'), sm && cell('Carboidrati', s.c, +P.c, ' g'), sm && cell('Grassi', s.f, +P.f, ' g')].filter(Boolean).join('');
    const sub = T.length ? `${nm} ${nm === 1 ? 'pasto segnato' : 'pasti segnati'}${T.length - nm ? ' · ' + (T.length - nm) + (T.length - nm === 1 ? ' aggiunta' : ' aggiunte') : ''}${nv ? ' · ' + nv + ' senza calorie' : ''}` : 'Segna i pasti fatti e aggiungi gli extra: qui vedi il totale della giornata.';
    return `<div class="h"><b>Mangiato oggi</b><small>${sub}</small></div><div class="g">${cells}</div><div class="prev"><b>Giorni precedenti</b><button type="button" data-mtkprev="-1">‹ Ieri</button><label><small>Scegli giorno</small> <input type="date" data-mtkpick="1" max="${today()}" aria-label="Scegli il giorno precedente da modificare"></label><small>Si apre il Diario di quel giorno: lì puoi segnare, aggiungere, cambiare ed eliminare i pasti.</small></div>`;
  }
  function paintDay() {
    const meals = document.getElementById('meals'), piano = document.getElementById('nPiano'); let b = document.getElementById('mtkDay');
    const h = on() && meals && piano ? dayHtml() : ''; if (!h) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'mtkDay'; } if (b.nextElementSibling !== meals) meals.before(b);
    if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  let pdq = 0; const paintSoon = () => { cancelAnimationFrame(pdq); pdq = requestAnimationFrame(() => { if (!H && on() && document.getElementById('meals')) { if (!asked) { asked = true; load().then(() => { rerun(); paintDay(); }); } return; } if (restore()) rerun(); paintDay(); }); };
  // il Piano ridisegna #meals spesso (e i pasti chiusi non chiamano html()): il riquadro si rimette al suo posto da solo
  new MutationObserver(() => { const d = document.getElementById('mtkDay'), m = document.getElementById('meals'); if (m && (!d || d.nextElementSibling !== m)) paintSoon(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('dc-auth', () => setTimeout(paintSoon, 800));

  /* ---------- sotto ogni pasto: storico delle scelte e "Ho mangiato altro" ---------- */
  const formOpen = new Set(), editing = new Map(); let asked = false;
  const DW = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  const dLbl = s => { if (s === today()) return 'oggi'; if (s === iso(Date.now() - 864e5)) return 'ieri'; const d = new Date(s + 'T12:00'); return DW[d.getDay()] + ' ' + d.getDate(); };
  const what = x => x.data && x.data.src === 'pv' ? (x.data.off ? 'altro: ' + x.name : x.name + ((x.data.foods || []).some(f => f.of) ? ' con ' + x.data.foods.filter(f => f.of).map(f => f.name).join(', ') : '') + ((x.data.foods || []).some(f => f.eaten) ? ' (quantità cambiate)' : ''))
    : x.kind === 'plan' ? 'come da piano' : x.kind === 'partial' ? x.name : 'altro: ' + x.name;
  const isAi = x => !!(window.MEALAI && x && x.data && (x.data.ai || (x.data.media || []).length)); // pasto da foto o vocale (mealai.js)
  function html(m, i) {
    // Davide 19/12: i controlli del pasto devono leggersi sempre nel Piano (anche vista cliente del coach,
    // dati non ancora caricati o settimana in sola lettura): mai sparire. I click restano bloccati in sola lettura.
    paintSoon();
    if (!H) { if (!asked && on()) { asked = true; load().then(rerun); } H = H || []; }
    const L = H.filter(x => mine(m, x)), days = []; L.forEach(x => { let d = days.find(z => z.d === x.day); if (!d) days.push(d = { d: x.day, w: [] }); const t = what(x); if (!d.w.includes(t)) d.w.push(t); });
    const hist = days.slice(0, 7).map(d => `<b>${esc(dLbl(d.d))}</b> ${esc(d.w.join(' + '))}`).join(' · ');
    const f = formOpen.has(i), ed = editing.has(i) ? (H.find(z => z.id === editing.get(i)) || {}).name || '' : '';
    // le note "Ho mangiato altro" degli ultimi 7 giorni si possono correggere
    const offs = L.filter(x => x.data && x.data.off && !isLoc(x) && days.slice(0, 7).some(d => d.d === x.day));
    // alimenti aggiunti oggi a questo pasto ("Ho mangiato altro" o ricerca del Diario): in lista sotto quelli del piano (segnalazione #11)
    const add = L.filter(x => x.day === today() && (x.kind === 'food' || (x.data && x.data.off)));
    // r149 (Mirko): ogni aggiunta si può togliere (✕) e le sue calorie entrano nel totale del pasto e in "Mangiato oggi"
    const pv = pvToday(m)[0], addK = add.reduce((a, x) => a + (+x.kcal || 0), 0), noVal = add.filter(x => !(+x.kcal)).length;
    // foto o vocale con il pasto del piano non segnato: il piano non si somma, si conta solo quello mangiato davvero
    const totH = addK > 0 && !pv && !planToday(m).length && add.some(isAi) ? `<div class="mtkT">Mangiato in questo pasto: <b>${Math.round(addK)} kcal</b>. Il pasto del piano (${Math.round(+m.kcal || 0)} kcal) non è segnato, quindi non conta.</div>` : addK > 0 ? `<div class="mtkT">Pasto ${pv ? 'segnato' : 'da piano'} ${Math.round(+(pv ? pv.kcal : m.kcal) || 0)} kcal + aggiunte ${Math.round(addK)} kcal = <b>${Math.round((+(pv ? pv.kcal : m.kcal) || 0) + addK)} kcal</b></div>` : '';
    const addH = add.length ? `<div class="mtkA"><small>Aggiunti da te oggi</small>${add.map(x => `<div><b>${esc(x.name)}</b>${x.grams ? ` <small>${esc(String(Math.round(x.grams)))} g</small>` : ''}${+x.kcal ? ` <small>· ${Math.round(+x.kcal)} kcal</small>` : ' <small>· senza valori</small>'} <i>${isLoc(x) ? 'da inviare' : 'aggiunto'}</i>${/^tmp/.test(String(x.id)) ? '' : `<button type="button" class="mtkX${delAsk === String(x.id) ? ' ask' : ''}" data-mtkdel="${esc(String(x.id))}" aria-label="Togli ${esc(x.name)}">${delAsk === String(x.id) ? 'Tocca ancora per togliere' : '✕ Togli'}</button>${isAi(x) ? `<button type="button" class="mtkX" style="margin-left:0;color:inherit" data-mtkaied="${esc(String(x.id))}" aria-label="Modifica ${esc(x.name)}">✎ Modifica</button>` : ''}`}${window.MEALAI ? MEALAI.media(x) : ''}</div>`).join('')}${totH}${noVal ? `<small class="mtkNv">${noVal === 1 ? 'Un\'aggiunta è' : noVal + ' aggiunte sono'} senza calorie: per contarle usa «Cerca l'alimento con i valori».</small>` : ''}</div>` : '';
    return `<div class="mtk" data-mtk="${i}">${addH}<div class="mtkH">${hist ? 'Le tue scelte: ' + hist : 'Quando segni il pasto come fatto, qui resta cosa hai scelto (opzione e alternative) e lo vede anche il coach.'}</div>
      ${f ? `<div class="mtkF"><input data-mtki="${i}" value="${esc(ed)}" placeholder="Cosa hai mangiato al posto del piano o in più?" maxlength="300" aria-label="Cosa hai mangiato"><div style="display:flex;gap:6px;flex-wrap:wrap">${[['kcal','Kcal'],['p','Proteine g'],['c','Carboidrati g'],['f','Grassi g']].map(v=>`<input data-mtkv="${v[0]}" inputmode="decimal" placeholder="${v[1]}" aria-label="${v[1]}" style="flex:1;min-width:90px">`).join('')}</div><small>Se sai i valori, aggiungili: contano nei totali del giorno.</small><div><button type="button" class="ok" data-mtks="${i}">${ed ? 'Salva la modifica' : 'Salva'}</button>${!ed && window.DIARY && DIARY.pick ? `<button type="button" data-mtkd="${i}">Cerca l'alimento con i valori</button>` : ''}<button type="button" data-mtkx="${i}">Annulla</button></div></div>`
        : `${weekRo() ? '<div class="mtkH">Settimana in sola lettura: Cerca alimento, Scansiona, Foto, Vocale e Ho mangiato altro sono attivi nella settimana in corso.</div>' : ''}<div class="mtkPair"><button type="button" data-mtkd="${i}">Cerca alimento</button><button type="button" data-mtkscan="${i}">Scansiona</button></div>${window.MEALAI ? MEALAI.btns('data-mtkai') : ''}<div class="mtkB"><button type="button" data-mtko="${i}">✎ Ho mangiato altro (scrivilo)</button>${offs.map(x => `<button type="button" data-mtke="${i}" data-id="${esc(String(x.id))}" title="Modifica il testo">✎ ${esc(dLbl(x.day))}: ${esc(String(x.name).slice(0, 40))}</button>`).join('')}</div>`}</div>`;
  }

  /* r334 (Mirko 26/12): nella finestrella chiusa del pasto si leggono gli alimenti aggiunti e quelli cambiati, senza doverla aprire */
  function tag(m) {
    if (!H || !on() || weekRo()) return ''; const A = H.filter(x => x.day === today() && mine(m, x) && x.kind === 'food'), pv = pvToday(m)[0];
    const n = pv ? (pv.data.foods || []).filter(f => f.of || f.eaten).length : 0, k = A.reduce((a, x) => a + (+x.kcal || 0), 0);
    return (A.length ? `<small class="mtkTag">+ ${esc(A.map(x => x.name).join(', '))}${k ? ' · ' + Math.round(k) + ' kcal' : ''}</small>` : '') + (n ? `<small class="mtkTag">${n === 1 ? '1 alimento cambiato' : n + ' alimenti cambiati'} da te</small>` : '');
  }

  // la spunta del pasto (app.js la gestisce in #meals): leggiamo lo stato prima che cambi
  document.addEventListener('click', e => {
    const b = e.target.closest('#meals [data-m]'); if (!b || !on()) return;
    const i = +b.dataset.m, was = b.classList.contains('on'); if (!isFinite(i)) return;
    setTimeout(() => (was ? unmark(i) : mark(i)), 0);
  }, true);
  document.addEventListener('click', e => {
    const dd = e.target.closest('[data-mtkdel]'); if (dd) { e.preventDefault(); return del(dd.dataset.mtkdel); }
    const ae = e.target.closest('[data-mtkaied]'); if (ae) { e.preventDefault(); const x = (H || []).find(z => String(z.id) === ae.dataset.mtkaied); if (x) MEALAI.open({ row: x }); return; }
    const ai = e.target.closest('[data-mtkai]'); if (ai) { // foto o vocale del pasto
      e.preventDefault(); const i = +(ai.closest('[data-mtk]') || { dataset: {} }).dataset.mtk, m = meals()[i]; if (!m) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso.');
      const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, c = window.PLANS && PLANS.cliChoice ? PLANS.cliChoice(m, i) : { foods: [] };
      return MEALAI.open({ meal: m.n || 'Pasto', day: today(), start: ai.dataset.mtkai, meta: { src: 'pv', off: 1, mi: i, di: P._day > 0 ? P._day : 0 }, plan: c.foods.map(f => ({ name: f.name, qty: f.eaten || f.qty })) });
    }
    const b = e.target.closest('[data-mtko],[data-mtks],[data-mtkx],[data-mtkd],[data-mtke],[data-mtkscan]'); if (!b) return; if (!on() && b.dataset.mtkx == null) { roBlock(); if (!(window.VIEWAS && VIEWAS.frame)) toast('Vista sola lettura: il cliente lo registra dalla sua app.'); return; }
    if (b.dataset.mtkscan != null) { const i = +b.dataset.mtkscan, m = meals()[i]; if (weekRo()) return toast('Settimana in sola lettura.'); if (m && window.DIARY && DIARY.pick) DIARY.pick(m.n, 'scan', { src: 'pv', off: 1, mi: i }); return; }
    if (b.dataset.mtke != null) { const i = +b.dataset.mtke, id = (H || []).find(z => String(z.id) === b.dataset.id); if (!id) return; if (isAi(id)) return MEALAI.open({ row: id }); editing.set(i, id.id); formOpen.add(i); rerun(); setTimeout(() => { const x = document.querySelector(`[data-mtki="${i}"]`); if (x) { x.focus(); x.select(); } }, 30); return; }
    if (b.dataset.mtko != null) { editing.delete(+b.dataset.mtko); formOpen.add(+b.dataset.mtko); rerun(); setTimeout(() => { const x = document.querySelector(`[data-mtki="${b.dataset.mtko}"]`); if (x) x.focus(); }, 30); return; }
    if (b.dataset.mtkx != null) { formOpen.delete(+b.dataset.mtkx); editing.delete(+b.dataset.mtkx); return rerun(); }
    if (b.dataset.mtks != null) { const i = +b.dataset.mtks, x = document.querySelector(`[data-mtki="${i}"]`), vals = {}; document.querySelectorAll('[data-mtkv]').forEach(v => vals[v.dataset.mtkv] = parseFloat(String(v.value).replace(',', '.')) || 0); return other(i, x && x.value, vals); }
    if (b.dataset.mtkd != null) { const i = +b.dataset.mtkd, m = meals()[i]; formOpen.delete(i); rerun(); if (weekRo()) return toast('Settimana in sola lettura.'); if (m && window.DIARY && DIARY.pick) DIARY.pick(m.n, 'cerca', { src: 'pv', off: 1, mi: i }); }
  });
  document.addEventListener('keydown', e => { const x = e.target.closest && e.target.closest('[data-mtki]'); if (x && e.key === 'Enter') { e.preventDefault(); other(+x.dataset.mtki, x.value); } });
  // r253 (Mirko 21/12): modificare i pasti dei giorni precedenti dal Piano
  document.addEventListener('click', e => { const b = e.target.closest('[data-mtkprev]'); if (!b) return; if (window.DIARY && DIARY.openDay) DIARY.openDay(iso(Date.now() + (+b.dataset.mtkprev || -1) * 864e5)); });
  document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.mtkpick && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && window.DIARY && DIARY.openDay) DIARY.openDay(e.target.value); });
  // cambio di opzione o variante dopo la spunta: aggiorna la riga di oggi
  addEventListener('dc-plsel', e => { const k = String((e.detail || {}).key || '').split(':'); touched.add(k.slice(0, 4).join(':')); const i = +k[1]; if (isFinite(i)) update(i); });
  addEventListener('dc-diary', () => load(true).then(() => { rerun(); paintSoon(); dispatchEvent(new Event('dc-mtk')); }));
  addEventListener('dc-auth', () => { H = null; asked = false; touched.clear(); });
  window.MEALTRACK = { html, tag, load, mark, unmark, del, rows: () => H || [], today, delAsk: () => delAsk, done: (m, i) => on() && H ? planToday(m).length > 0 : null };
})();
