/* Piano alimentare del cliente: la scelta del pasto viene registrata.
   - "Segna come fatto" scrive nel Diario (food_diary, kind 'plan') l'opzione e le varianti scelte: il coach la vede nel diario del cliente.
   - Cambiando opzione o variante dopo averlo segnato, la riga di oggi si aggiorna (non se ne crea un'altra).
   - Togliere la spunta toglie solo la riga creata da quella spunta (data.src = 'pv'), mai le altre voci del diario.
   - "½ In parte" come nel Diario (kind 'partial', percentuale e nota), sulle scelte fatte nel Piano.
   - "Aggiungi alimento" (fino a r360 "Ho mangiato altro"; Mirko 29/12, r361): finestra di mealai.js (foto, vocale, testo calcolati dall'AI) più ricerca, scansione e valori a mano. Righe 'food', nota "Fuori piano".
   - Testi lunghi chiusi: indicazioni del coach e scelte passate si aprono in una finestrella (Davide 29/12, difficoltà di Tiziano, r360pa).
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
  st.textContent = `.lkTile small.mtkTag,.lkC small.mtkTag{color:var(--blu);font-weight:700;overflow-wrap:anywhere}.mtk{margin-top:12px;font-size:13px}
.mtk .mtkH{color:var(--mut);line-height:1.45}.mtk .mtkH b{color:inherit;font-weight:700}
.mtk .mtkA{margin:0 0 6px;padding:6px 8px;border-radius:10px;background:var(--bg);border:1px solid var(--line)}.mtk .mtkA div{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.mtk .mtkA .mtkT{display:block}.mtk .mtkA small{color:var(--mut);font-size:13px}.mtk .mtkA i{font-style:normal;font-size:11px;color:var(--blu);font-weight:700}
.mtkFd{list-style:none;margin:4px 0 2px;padding:0;width:100%}.mtkFd li{display:flex;gap:4px 10px;justify-content:space-between;padding:4px 0;border-top:1px dashed var(--line);font-size:14px;line-height:1.35}.mtkFd li span:first-child{min-width:0;overflow-wrap:anywhere}.mtkFd li span:last-child{flex:none;color:var(--mut);white-space:nowrap}
.mtk .mtkB{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.mtk .mtkPair{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:6px}.mtk .mtkPair button{width:100%;min-height:44px;font-weight:700}
.mtk .mtkX{margin-left:auto;border:1px solid var(--line);background:var(--bg);color:#c0392b;border-radius:99px;padding:3px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;min-height:30px}.mtk .mtkX.ask{background:#c0392b;color:#fff;border-color:#c0392b}
.mtk .mtkT{margin-top:6px;font-size:12.5px}.mtk .mtkNv{display:block;margin-top:4px;color:var(--mut)}
#mtkDay{margin:0 0 14px;padding:12px 14px;border:1px solid var(--line);border-radius:16px;background:var(--bg)}#mtkDay .h{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline}#mtkDay .h b{font-size:15px}
#mtkDay .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-top:8px}#mtkDay .g div{font-size:12.5px}#mtkDay .g b{font-size:14px}
#mtkDay .bar{height:6px;border-radius:9px;background:var(--line);overflow:hidden;margin-top:4px}#mtkDay .bar i{display:block;height:100%;background:var(--blu)}#mtkDay .bar i.over{background:#e67e22}#mtkDay small{color:var(--mut);font-size:13px}
#mtkDay .prev{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px}#mtkDay .prev b{font-size:13px}#mtkDay .prev button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:38px}#mtkDay .prev input{min-height:38px;border:1.5px solid var(--line);border-radius:99px;padding:5px 10px;background:var(--bg);color:inherit;font:inherit}
.mtkBox{border:1.5px solid var(--line);border-radius:18px;padding:8px;background:var(--bg)}.mtk .mtkBox>button{display:block;width:100%;min-height:46px;border:0;border-radius:12px;background:var(--ice);color:var(--blu2,var(--blu));font:inherit;font-size:15px;font-weight:800;cursor:pointer}.mtk .mtkBox>button small{display:block;font-size:12.5px;font-weight:500;color:var(--mut);margin-top:1px}
.mtk .mtkQ{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.mtk .mtkQ .pfvP{display:contents}.mtk .mtkQ button,.mtk .mtkQ .pfvP button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:auto;flex:1 1 calc(25% - 3px);min-width:min-content;min-height:58px;padding:4px 2px;border:0;border-radius:12px;background:none;color:inherit;font:inherit;font-size:12.5px;font-weight:700;line-height:1.2;text-align:center;cursor:pointer}.mtk .mtkQ button:hover{background:var(--ice)}.mtk .mtkQ button::before{content:attr(data-e);font-size:20px;line-height:1.15}.mtk .mtkQ .pfvP button{display:block;word-spacing:100vw;overflow:hidden}.mtk .mtkQ .pfvP button::before{content:none}.mtk .mtkQ .pfvP button::first-line{font-size:20px}.mtk .mtkQ .pfvP button{padding-top:0}
.mtkL{display:flex;flex-wrap:wrap;gap:2px 16px;margin-top:8px}.mtkL button,.dyP button.mtkN{border:0;background:none;color:var(--blu2,var(--blu));font:inherit;font-size:14px;font-weight:700;text-decoration:underline;text-underline-offset:3px;padding:6px 0;min-height:40px;cursor:pointer}
.mtkW p{white-space:pre-line;line-height:1.55;margin:12px 0 0;overflow-wrap:anywhere}.mtkW .d{border-top:1px solid var(--line);padding:10px 0;font-size:14.5px}.mtkW .d:first-of-type{border-top:0}.mtkW .d b{display:block}.mtkW .d button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;margin:6px 6px 0 0;min-height:38px;cursor:pointer}
.mtkW .mtkF{display:grid;gap:10px;margin-top:12px}.mtkW .mtkV{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mtkW .mtkF .btn{width:100%;min-height:48px;margin:0}.mtkPt{display:grid;gap:8px;margin:0 0 10px;padding:10px;border:1px solid var(--line);border-radius:14px;font-size:14px}.mtkPt div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.mtkPt button{min-height:44px;border:1.5px solid var(--blu);border-radius:12px;background:var(--bg);color:var(--blu);font:inherit;font-weight:700;cursor:pointer}.mtkPt input{width:100%;box-sizing:border-box}
.mtk .mtkB button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}`;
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
      .then(r => { loading = null; H = withLoc(r.error ? (uidH === uid && H || []) : (r.data || [])); uidH = uid; restore(); if (!exSig || exSig.d !== today() || exSig.u !== uid) exSig = exNow(); return H; }, () => { loading = null; return H = withLoc(uidH === uid && H || []); });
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
  function rowFor(m, i, part, txt) {
    const d = describe(m, i), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {};
    // r149: calorie e macro di quello che è stato davvero mangiato (varianti, grammi, "non l'ho mangiato"), non sempre quelle del piano
    const t = window.PLANS && PLANS.cliTot ? PLANS.cliTot(m, i) : { kcal: m.kcal, p: m.p, c: m.c, f: m.f }, q = part ? part / 100 : 1;
    return { day: today(), meal: String(m.n || 'Pasto').slice(0, 200), kind: part ? 'partial' : 'plan', name: part ? `In parte (${part}%)` : d.name, note: part ? String(txt || '').trim().slice(0, 1000) : d.note, kcal: R(t.kcal * q), p: R(t.p * q), c: R(t.c * q), f: R(t.f * q),
      data: { src: 'pv', mi: i, di: d.c.day, dayName: d.c.dayName, opt: d.c.opt, optName: d.c.optName, alts: d.c.alts, foods: d.c.foods, plan: P.name || P.title || '', ...(part ? { part } : {}) } };
  }
  // Diario di oggi: «Come da piano» e «In parte» registrano la stessa riga del Piano, con opzione, varianti e grammi scelti lì
  function planRow(name, part, txt) { const L = meals(), i = L.findIndex(m => m.n === name); return i < 0 || !on() || weekRo() ? null : rowFor(L[i], i, part, txt); }
  async function mark(i, part, txt) {
    if (roBlock()) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso per segnare i pasti.');
    const m = meals()[i]; if (!m || !on()) return; await load();
    if (pvToday(m).length) return update(i); if (planToday(m).length) { rerun(); return toast('Pasto già segnato nel Diario: non lo conto due volte.'); }
    const d = dc(), row = Object.assign(rowFor(m, i, part, txt), { client_id: d.me.id, pro_id: d.prof.pro_id || null });
    const tmp = Object.assign({ id: 'tmp' + Date.now(), created_at: new Date().toISOString() }, row); H = [tmp, ...(H || [])]; rerun();
    const r = await DIARY.put(row);
    const k = H.indexOf(tmp); if (r.error) { if (k >= 0) H.splice(k, 1); rerun(); return toast('Scelta non salvata: ' + r.error.message); }
    if (k >= 0) H[k] = r.data; if (!part) saved(r.data); rerun(); if (window.PLANS && PLANS.exMode && PLANS.exMode(i) === 'rep') PLANS.askExtra(i); if (r.local) toast('Segnato nel telefono: arriva al coach appena torna la connessione'); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function unmark(i) {
    if (roBlock()) return;
    const m = meals()[i]; if (!m || !on()) return; await load();
    const L = planToday(m).filter(x => !/^tmp/.test(String(x.id))); if (!L.length) return; // anche se segnato dal Diario
    const before = H; H = H.filter(x => !L.includes(x)); rerun();
    L.filter(isLoc).forEach(x => DIARY.delLocal(x.day, x.id)); const S = L.filter(x => !isLoc(x)); if (!S.length) return;
    const r = await dc().sb.from('food_diary').delete().in('id', S.map(x => x.id)).eq('client_id', dc().me.id);
    if (r.error) { H = before; rerun(); return toast('Non tolto: ' + r.error.message); }
    if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function update(i) {
    const m = meals()[i]; if (!m || !on()) return; await load(); const L = pvToday(m).filter(x => !/^tmp/.test(String(x.id))); if (!L.length) return;
    const x = L[0], pt = x.kind === 'partial' ? +(x.data.part || (/(\d+)%/.exec(x.name || '') || [])[1]) || 0 : 0; if (x.kind === 'partial' && !pt) return; // «in parte» resta in parte
    const nw = rowFor(m, i, pt, x.note), up = { name: nw.name, note: nw.note, data: nw.data, kcal: nw.kcal, p: nw.p, c: nw.c, f: nw.f }; Object.assign(x, up); rerun();
    if (isLoc(x)) { DIARY.delLocal(x.day, x.id); H = H.filter(z => z !== x); return mark(i, pt, x.note); } // non ancora partita: si riscrive con la scelta nuova
    const r = await dc().sb.from('food_diary').update(up).eq('id', x.id).eq('client_id', dc().me.id);
    if (r.error) return toast('Scelta non aggiornata: ' + r.error.message); if (!pt) saved(x);
    if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function other(i, txt, vals, id) {
    if (roBlock()) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso.');
    const m = meals()[i]; txt = String(txt || '').trim(); if (!m || !txt) return toast('Scrivi cosa hai mangiato'); if (!on()) return;
    if (id) { // modifica di un "altro" già salvato: testo e valori, la riga resta
      const x = (H || []).find(z => String(z.id) === String(id)); if (!x) return toast('Voce non trovata: ricarica');
      const r = await dc().sb.from('food_diary').update({ name: txt.slice(0, 300), kcal: R(vals && vals.kcal), p: R(vals && vals.p), c: R(vals && vals.c), f: R(vals && vals.f) }).eq('id', x.id).eq('client_id', dc().me.id).select('id,day,meal,kind,name,note,data,created_at,grams,kcal,p,c,f').single();
      if (r.error) return toast('Non salvato: ' + r.error.message);
      Object.assign(x, r.data); shut(); rerun(); exCheck(); toast('Modificato: il coach vede la versione nuova'); if (window.DIARY && DIARY.refresh) DIARY.refresh(); return;
    }
    const d = dc(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {};
    const row = { day: today(), meal: String(m.n || 'Pasto').slice(0, 200), kind: 'food', name: txt.slice(0, 300), note: 'Fuori piano', kcal: R(vals && vals.kcal), p: R(vals && vals.p), c: R(vals && vals.c), f: R(vals && vals.f),
      data: { src: 'pv', off: 1, mi: i, di: P._day > 0 ? P._day : 0 }, client_id: d.me.id, pro_id: d.prof.pro_id || null };
    const r = await DIARY.put(row);
    if (r.error) return toast('Non salvato: ' + r.error.message);
    if (window.SAVE) SAVE.formDone('mtk:' + i); H = [r.data, ...(H || []).filter(x => x.id !== r.data.id)]; shut(); rerun(); exCheck(); toast(r.local ? 'Salvato nel telefono: arriva al coach appena torna la connessione' : 'Salvato nel diario: il coach lo vede'); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }

  /* ---------- togliere un'aggiunta (r149, Mirko): solo righe 'food' di oggi del cliente, mai quelle del piano ---------- */
  let delAsk = null, delT = 0;
  async function del(id) {
    if (roBlock()) return;
    if (!on()) return; const x = (H || []).find(z => String(z.id) === String(id)); if (!x || x.kind !== 'food' || x.day !== today()) return;
    if (delAsk !== String(id)) { delAsk = String(id); clearTimeout(delT); delT = setTimeout(() => { delAsk = null; rerun(); paintDay(); dispatchEvent(new Event('dc-mtk')); }, 4000); rerun(); dispatchEvent(new Event('dc-mtk')); return; }
    delAsk = null; clearTimeout(delT); const before = H; H = H.filter(z => z !== x); rerun(); paintDay(); dispatchEvent(new Event('dc-mtk'));
    if (isLoc(x)) { DIARY.delLocal(x.day, x.id); exCheck(); return toast('Tolto: ' + x.name); }
    const r = await dc().sb.from('food_diary').delete().eq('id', x.id).eq('client_id', dc().me.id).eq('kind', 'food');
    if (r.error) { H = before; rerun(); paintDay(); dispatchEvent(new Event('dc-mtk')); return toast('Non tolto: ' + r.error.message); }
    exCheck(); if (window.MEALAI) MEALAI.drop(x); toast('Tolto: ' + x.name); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }

  /* ---------- "Mangiato oggi" in cima al Piano (r149, Mirko): pasti segnati + aggiunte, contro l'obiettivo del piano ---------- */
  function dayHtml() {
    const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || null; if (!P || !H) return '';
    const sk = P.show_kcal !== false, sm = P.show_macros !== false; const none = !sk && !sm;
    const T = H.filter(x => x.day === today()), s = T.reduce((a, x) => { a.kcal += +x.kcal || 0; a.p += +x.p || 0; a.c += +x.c || 0; a.f += +x.f || 0; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
    const nv = T.filter(x => x.kind === 'food' && !(+x.kcal)).length, nm = T.filter(x => x.kind === 'plan' || x.kind === 'partial').length;
    const cell = (lab, v, g, u) => { const pc = g > 0 ? Math.round(v / g * 100) : 0; return `<div>${lab}<br><b>${Math.round(v)}</b>${g ? ` <small>/ ${Math.round(g)}${u}</small>` : ''}<div class="bar"><i class="${pc > 105 ? 'over' : ''}" style="width:${Math.min(100, pc)}%"></i></div></div>`; };
    const cells = [sk && cell('Kcal', s.kcal, +P.kcal, ''), sm && cell('Proteine', s.p, +P.p, ' g'), sm && cell('Carboidrati', s.c, +P.c, ' g'), sm && cell('Grassi', s.f, +P.f, ' g')].filter(Boolean).join('');
    const sub = T.length ? `${nm} ${nm === 1 ? 'pasto segnato' : 'pasti segnati'}${T.length - nm ? ' · ' + (T.length - nm) + (T.length - nm === 1 ? ' aggiunta' : ' aggiunte') : ''}${nv ? ' · ' + nv + ' senza calorie' : ''}` : 'Segna i pasti fatti e aggiungi gli extra: qui vedi il totale della giornata.';
    return `<div class="h"><b>Mangiato oggi</b><small>${sub}</small></div>${none ? '' : `<div class="g">${cells}</div>`}<div class="prev"><b>Giorni precedenti</b><button type="button" data-mtkprev="-1">‹ Ieri</button><label><small>Scegli giorno</small> <input type="date" data-mtkpick="1" max="${today()}" aria-label="Scegli il giorno precedente da modificare: si apre il Diario di quel giorno"></label><button type="button" data-mtkmy="1">Alimenti e ricette</button></div>`;
  }
  function paintDay() {
    const meals = document.getElementById('meals'), piano = document.getElementById('nPiano'); let b = document.getElementById('mtkDay');
    const h = on() && meals && piano ? dayHtml() : ''; if (!h) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'mtkDay'; } if (b.nextElementSibling !== meals) meals.before(b);
    if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  let pdq = 0; const paintSoon = () => { cancelAnimationFrame(pdq); pdq = requestAnimationFrame(() => { if (!H && on() && document.getElementById('meals')) { if (!asked) { asked = true; load().then(() => { rerun(); paintDay(); }); } return; } if (restore()) rerun(); if (H && exSig && exSig.n !== meals().map(m => m.n).join('|')) exSig = exNow(); paintDay(); }); };
  // il Piano ridisegna #meals spesso (e i pasti chiusi non chiamano html()): il riquadro si rimette al suo posto da solo
  new MutationObserver(() => { const d = document.getElementById('mtkDay'), m = document.getElementById('meals'); if (m && (!d || d.nextElementSibling !== m)) paintSoon(); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('dc-auth', () => setTimeout(paintSoon, 800));

  /* ---------- sotto ogni pasto: storico delle scelte e "Ho mangiato altro" ---------- */
  let asked = false;
  const DW = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  const dLbl = s => { if (s === today()) return 'oggi'; if (s === iso(Date.now() - 864e5)) return 'ieri'; const d = new Date(s + 'T12:00'); return DW[d.getDay()] + ' ' + d.getDate(); };
  const what = x => x.data && x.data.src === 'pv' ? (x.data.off ? 'altro: ' + nameF(x) : x.name + ((x.data.foods || []).some(f => f.of) ? ' con ' + x.data.foods.filter(f => f.of).map(f => f.name).join(', ') : '') + ((x.data.foods || []).some(f => f.eaten) ? ' (quantità cambiate)' : ''))
    : x.kind === 'plan' ? 'come da piano' : x.kind === 'partial' ? x.name : 'altro: ' + nameF(x);
  const isAi = x => !!(window.MEALAI && x && x.data && (x.data.ai || (x.data.media || []).length)); // pasto da foto o vocale (mealai.js)
  /* r367 (Mirko 30/12): cosa c'è dentro un'aggiunta fatta con foto, vocale o ricetta, alimento per alimento. Prima si vedeva solo il totale. */
  function foodsIn(x) {
    const D = (x && x.data) || {}, A = D.ai && Array.isArray(D.ai.items) && D.ai.items.length ? D.ai.items : Array.isArray(D.ingredients) ? D.ingredients : [];
    return A.filter(f => f && f.name).map(f => { const k = f.per100 && f.per100.kcal != null ? f.per100.kcal * (+f.g || 0) / 100 : null; return { name: String(f.name), g: Math.round(+f.g || 0), kcal: k != null && isFinite(k) ? Math.round(k) : null }; });
  }
  const foodsHtml = x => { const F = foodsIn(x); return F.length ? `<ul class="mtkFd" aria-label="Alimenti in ${esc(x.name)}">${F.map(f => `<li><span>${esc(f.name)}</span><span>${[f.g ? f.g + ' g' : '', f.kcal != null ? f.kcal + ' kcal' : ''].filter(Boolean).join(' · ')}</span></li>`).join('')}</ul>` : ''; };
  const nameF = x => { const F = foodsIn(x); return F.length ? F.map(f => f.name).join(', ') : x.name; };
  function html(m, i) {
    // Davide 19/12: i controlli del pasto devono leggersi sempre nel Piano (anche vista cliente del coach,
    // dati non ancora caricati o settimana in sola lettura): mai sparire. I click restano bloccati in sola lettura.
    paintSoon();
    if (!H) { if (!asked && on()) { asked = true; load().then(rerun); } H = H || []; }
    const L = H.filter(x => mine(m, x));
    // alimenti aggiunti oggi a questo pasto ("Ho mangiato altro" o ricerca del Diario): in lista sotto quelli del piano (segnalazione #11)
    const add = L.filter(x => x.day === today() && (x.kind === 'food' || (x.data && x.data.off)));
    // r149 (Mirko): ogni aggiunta si può togliere (✕) e le sue calorie entrano nel totale del pasto e in "Mangiato oggi"
    const pv = pvToday(m)[0], addK = add.reduce((a, x) => a + (+x.kcal || 0), 0);
    // foto o vocale con il pasto del piano non segnato: il piano non si somma, si conta solo quello mangiato davvero
    const totH = addK > 0 && !pv && !planToday(m).length && add.some(isAi) ? `<div class="mtkT">Mangiato in questo pasto: <b>${Math.round(addK)} kcal</b>. Il pasto del piano (${Math.round(+m.kcal || 0)} kcal) non è segnato, quindi non conta.</div>` : addK > 0 ? `<div class="mtkT">Pasto ${pv ? 'segnato' : 'da piano'} ${Math.round(+(pv ? pv.kcal : m.kcal) || 0)} kcal + aggiunte ${Math.round(addK)} kcal = <b>${Math.round((+(pv ? pv.kcal : m.kcal) || 0) + addK)} kcal</b></div>` : '';
    const addH = add.length ? `<div class="mtkA"><small>Aggiunti da te oggi</small>${add.map(x => `<div><b>${esc(x.name)}</b>${x.grams ? ` <small>${esc(String(Math.round(x.grams)))} g</small>` : ''}${+x.kcal ? ` <small>· ${Math.round(+x.kcal)} kcal</small>` : ' <small>· senza valori</small>'} <i>${isLoc(x) ? 'da inviare' : 'aggiunto'}</i>${/^tmp/.test(String(x.id)) ? '' : `<button type="button" class="mtkX${delAsk === String(x.id) ? ' ask' : ''}" data-mtkdel="${esc(String(x.id))}" aria-label="Togli ${esc(x.name)}">${delAsk === String(x.id) ? 'Tocca ancora per togliere' : '✕ Togli'}</button>${isAi(x) ? `<button type="button" class="mtkX" style="margin-left:0;color:inherit" data-mtkaied="${esc(String(x.id))}" aria-label="Modifica ${esc(x.name)}">✎ Modifica</button>` : extraBtns(x)}`}${foodsHtml(x)}${window.MEALAI ? MEALAI.media(x) : ''}</div>`).join('')}${totH}</div>` : '';
    const done = planToday(m)[0], pt = done && done.kind === 'partial' ? `<div class="mtkA"><div><b>${esc(done.name)}</b>${+done.kcal ? ` <small>· ${Math.round(+done.kcal)} kcal</small>` : ''}${done.note ? ` <small>· ${esc(done.note)}</small>` : ''}</div></div>` : '';
    const ask = partOpen === i && !done ? `<div class="mtkPt"><b>Quanto ne hai mangiato?</b><input data-mtkpn placeholder="Cosa hai cambiato (facoltativo)" maxlength="300" aria-label="Cosa hai cambiato"><div>${[25, 50, 75].map(v => `<button type="button" data-mtkpp="${v}">${v}%</button>`).join('')}</div></div>` : '';
    return `<div class="mtk" data-mtk="${i}">${pt}${addH}${weekRo() ? '<div class="mtkH" style="margin-bottom:6px">Settimana in sola lettura: per segnare torna a quella in corso.</div>' : ''}
      <div class="mtkBox"><button type="button" data-mtko="${i}">+ Aggiungi alimento<small>in più o al posto del pasto</small></button><div class="mtkQ">${window.MEALAI ? MEALAI.btns('data-mtkai') : ''}<button type="button" data-e="🔍" data-mtkd="${i}">Cerca alimento</button><button type="button" data-e="🏷️" data-mtkscan="${i}">Scansiona</button></div></div>${ask}</div>`;
  }
  // in fondo al pasto, dopo «Segna come fatto»: scelte passate e ricette
  const links = (m, i) => `<div class="mtk" data-mtk="${i}" style="margin-top:4px"><div class="mtkL">${(H || []).some(x => mine(m, x)) ? `<button type="button" data-mtkh="${i}">Le tue scelte</button>` : ''}<button type="button" data-rc="${i}">Ricette per questo pasto</button></div></div>`;
  /* r361: alimenti aggiunti oggi a un pasto, per riadattare i pasti successivi (plans.js) */
  function extra(m) {
    if (!H || !on()) return null; const A = H.filter(x => x.day === today() && mine(m, x) && x.kind === 'food'), P = planToday(m)[0], n = A.filter(x => +x.kcal > 0).length;
    const s = q => A.reduce((a, x) => a + (+x[q] || 0), 0); return { n, kcal: s('kcal'), p: s('p'), c: s('c'), f: s('f'), marked: !!P, ai: A.some(isAi), part: P && P.kind === 'partial' && +P.kcal > 0 ? P : null };
  }
  let exSig = null; const exNow = () => { const d = today(); return { d, u: uidH, L: meals().map(m => { const x = extra(m); return x ? [x.kcal, x.p, x.c, x.f].map(Math.round).join() : ''; }), n: meals().map(m => m.n).join('|') }; };
  function exCheck() { // un'aggiunta nuova, cambiata o tolta: si propone di riadattare i pasti successivi
    if (!H || !on() || weekRo()) return; const a = exSig, b = exSig = exNow(); if (!a || a.d !== b.d || a.u !== b.u || a.n !== b.n || !window.PLANS || !PLANS.askExtra) return;
    const i = b.L.findIndex((x, j) => x !== a.L[j]); if (i >= 0) PLANS.askExtra(i);
  }
  // stessi comandi del Diario su un alimento aggiunto: grammi, oppure valori a mano o con l'AI se mancano
  const extraBtns = x => { const b = (a, t) => `<button type="button" class="mtkX" style="margin-left:0;color:inherit" ${a}="${esc(String(x.id))}" aria-label="${t}: ${esc(x.name)}">✎ ${t}</button>`;
    return +x.grams > 0 && window.DIARY && DIARY.grams ? b('data-mtkg', 'Grammi') : isLoc(x) ? '' : (!(+x.kcal) && window.MEALAI ? b('data-mtkcalc', 'Calcola con l\'AI') : '') + b('data-mtke', 'Modifica'); };
  let partOpen = null;

  /* ---------- finestrelle: indicazioni del coach, scelte passate, valori a mano ---------- */
  function shut() { document.querySelectorAll('.mtkW').forEach(x => x.remove()); }
  function win(title, body) {
    shut(); const o = document.createElement('div'); o.className = 'dyO mtkW'; o.innerHTML = `<div class="bx" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="hd"><h2>${esc(title)}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>${body}</div>`;
    o.addEventListener('click', e => { if (e.target.closest('[data-x]') || (e.target === o && !window.OUTCLOSE)) o.remove(); }); document.body.appendChild(o); return o;
  }
  const noteWin = (title, t) => win('Il coach consiglia', `<div class="note" style="margin-top:4px">${esc(title)}</div><p>${esc(t)}</p>`);
  function histWin(m) {
    const D = []; (H || []).filter(x => mine(m, x)).forEach(x => { let d = D.find(z => z.d === x.day); if (!d) D.push(d = { d: x.day, L: [] }); d.L.push(x); });
    win('Le tue scelte', `<div class="note" style="margin-top:4px">${esc(m.n)}, ultimi giorni. Le vede anche il coach.</div>${D.slice(0, 7).map(d => `<div class="d"><b>${esc(dLbl(d.d))}</b>${esc([...new Set(d.L.map(what))].join(' + '))}<div>${d.L.filter(x => x.data && x.data.off && !isLoc(x)).map(x => `<button type="button" data-mtke="${esc(String(x.id))}">✎ ${esc(String(x.name).slice(0, 40))}</button>`).join('')}</div></div>`).join('')}`);
  }
  // valori scritti a mano: alimento nuovo o modifica di uno già salvato (x)
  function manual(i, x, txt) {
    const v = k => x && +x[k] ? String(R(x[k])).replace('.', ',') : '';
    const o = win(x ? 'Modifica' : 'Inserisci i valori', `<div class="mtkF"><input data-mtki="${i}" value="${esc(x ? x.name : '')}" placeholder="Cosa hai mangiato" maxlength="300" aria-label="Cosa hai mangiato"><div class="mtkV">${[['kcal', 'Kcal'], ['p', 'Proteine g'], ['c', 'Carboidrati g'], ['f', 'Grassi g']].map(z => `<input data-mtkv="${z[0]}" inputmode="decimal" value="${v(z[0])}" placeholder="${z[1]}" aria-label="${z[1]}">`).join('')}</div>
      <button type="button" class="btn" data-mtks="${i}"${x ? ` data-id="${esc(String(x.id))}"` : ''}>${x ? 'Salva la modifica' : 'Salva'}</button>${window.MEALAI ? `<button type="button" class="btn ghost" data-mtkm="${i}"${x ? ` data-id="${esc(String(x.id))}"` : ''}>Non li so: calcola con l'AI</button>` : ''}</div>`);
    const n = o.querySelector('[data-mtki]'); if (txt) { n.value = txt; n.dispatchEvent(new Event('input', { bubbles: true })); } setTimeout(() => n.focus(), 30);
  }
  function aiOpen(i, start, note) { // stessa finestra del Diario, con in più gli altri modi di inserire
    const m = meals()[i]; if (!m) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso.');
    const P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}, c = window.PLANS && PLANS.cliChoice ? PLANS.cliChoice(m, i) : { foods: [] }, meta = { src: 'pv', off: 1, mi: i, di: P._day > 0 ? P._day : 0 };
    return MEALAI.open({ meal: m.n || 'Pasto', day: today(), start, note, meta, plan: c.foods.map(f => ({ name: f.name, qty: f.eaten || f.qty })),
      more: start === 'altro' ? [['Cerca alimento', () => DIARY.pick(m.n, 'cerca', meta)], ['Scansiona', () => DIARY.pick(m.n, 'scan', meta)], ['Inserisci i valori', t => manual(i, null, t)]] : null });
  }

  /* r334 (Mirko 26/12): nella finestrella chiusa del pasto si leggono gli alimenti aggiunti e quelli cambiati, senza doverla aprire */
  function tag(m) {
    if (!H || !on() || weekRo()) return ''; const A = H.filter(x => x.day === today() && mine(m, x) && x.kind === 'food'), pv = pvToday(m)[0];
    const n = pv ? (pv.data.foods || []).filter(f => f.of || f.eaten).length : 0, k = A.reduce((a, x) => a + (+x.kcal || 0), 0);
    return (A.length ? `<small class="mtkTag">+ ${esc(A.map(nameF).join(', '))}${k ? ' · ' + Math.round(k) + ' kcal' : ''}</small>` : '') + (n ? `<small class="mtkTag">${n === 1 ? '1 alimento cambiato' : n + ' alimenti cambiati'} da te</small>` : '');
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
    const nb = e.target.closest('[data-mtkn],[data-mtkh]'); if (nb) { // solo lettura: anche nella vista del coach
      e.preventDefault(); const h = nb.dataset.mtkh != null, i = +(h ? nb.dataset.mtkh : nb.dataset.mtkn), m = meals()[i]; if (!m) return; return h ? histWin(m) : noteWin(m.n, window.PLANS && PLANS.cliNote ? PLANS.cliNote(m, i) : m.note); }
    const ai = e.target.closest('[data-mtkai]'); if (ai) { e.preventDefault(); return aiOpen(+(ai.closest('[data-mtk]') || { dataset: {} }).dataset.mtk, ai.dataset.mtkai); }
    const b = e.target.closest('[data-mtko],[data-mtks],[data-mtkd],[data-mtke],[data-mtkscan],[data-mtkg],[data-mtkcalc],[data-mtkm],[data-mtkpa],[data-mtkpp],[data-mtkmy]'); if (!b) return;
    if (!on()) { if (!roBlock()) toast('Vista sola lettura: il cliente lo registra dalla sua app.'); return; }
    const D = b.dataset, find = id => (H || []).find(z => String(z.id) === String(id));
    if (D.mtkmy) return window.DIARY && DIARY.pick && DIARY.pick(null, 'my');
    if (D.mtkg) { const x = find(D.mtkg); return x && DIARY.grams(x); }
    if (D.mtkcalc) { const x = find(D.mtkcalc); return x && MEALAI.open({ row: x, note: x.name, auto: 1 }); }
    if (D.mtke) { const x = find(D.mtke); if (!x) return; shut(); return isAi(x) ? MEALAI.open({ row: x }) : manual(x.data && x.data.mi != null ? x.data.mi : 0, x); }
    if (D.mtkm != null) { const t = (document.querySelector('.mtkW [data-mtki]') || {}).value || '', x = D.id && find(D.id); if (!t.trim()) return toast('Scrivi cosa hai mangiato'); shut(); return x ? MEALAI.open({ row: x, note: t.trim(), auto: 1 }) : aiOpen(+D.mtkm, 'auto', t.trim()); }
    if (D.mtks != null) { const w = b.closest('.mtkF'), vals = {}; w.querySelectorAll('[data-mtkv]').forEach(v => vals[v.dataset.mtkv] = parseFloat(String(v.value).replace(',', '.')) || 0); return other(+D.mtks, w.querySelector('[data-mtki]').value, vals, D.id); }
    if (D.mtkpa != null) { if (roBlock()) return; if (weekRo()) return toast('Settimana in sola lettura: torna alla settimana in corso per segnare i pasti.'); partOpen = partOpen === +D.mtkpa ? null : +D.mtkpa; return rerun(); }
    if (D.mtkpp) { const i = +b.closest('[data-mtk]').dataset.mtk, t = (b.closest('.mtkPt').querySelector('[data-mtkpn]') || {}).value; partOpen = null; return mark(i, +D.mtkpp, t); }
    if (D.mtko != null) return window.MEALAI ? aiOpen(+D.mtko, 'altro') : manual(+D.mtko);
    const i = +(D.mtkd != null ? D.mtkd : D.mtkscan), m = meals()[i]; if (weekRo()) return toast('Settimana in sola lettura.'); if (m && window.DIARY && DIARY.pick) DIARY.pick(m.n, D.mtkd != null ? 'cerca' : 'scan', { src: 'pv', off: 1, mi: i });
  });
  document.addEventListener('keydown', e => { const x = e.target.closest && e.target.closest('[data-mtki]'); if (x && e.key === 'Enter') { e.preventDefault(); const b = x.closest('.mtkF').querySelector('[data-mtks]'); if (b) b.click(); } });
  // r253 (Mirko 21/12): modificare i pasti dei giorni precedenti dal Piano
  document.addEventListener('click', e => { const b = e.target.closest('[data-mtkprev]'); if (!b) return; if (window.DIARY && DIARY.openDay) DIARY.openDay(iso(Date.now() + (+b.dataset.mtkprev || -1) * 864e5)); });
  document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.mtkpick && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && window.DIARY && DIARY.openDay) DIARY.openDay(e.target.value); });
  // cambio di opzione o variante dopo la spunta: aggiorna la riga di oggi
  addEventListener('dc-plsel', e => { const k = String((e.detail || {}).key || '').split(':'); touched.add(k.slice(0, 4).join(':')); const i = +k[1]; if (isFinite(i)) update(i); });
  addEventListener('dc-diary', () => load(true).then(() => { rerun(); exCheck(); paintSoon(); dispatchEvent(new Event('dc-mtk')); }));
  addEventListener('dc-auth', () => { H = null; exSig = null; asked = false; touched.clear(); });
  window.MEALTRACK = { html, links, extra, win, planRow, noteWin, extraBtns, isAi, partBtn: (m, i) => H && planToday(m).length ? '' : `<button type="button" class="chip mtkPa" data-mtkpa="${i}" aria-expanded="${partOpen === i}">½ In parte</button>`, partial: m => !!(H && planToday(m).some(x => x.kind === 'partial')), tag, load, mark, unmark, del, rows: () => H || [], today, delAsk: () => delAsk, done: (m, i) => on() && H ? planToday(m).length > 0 : null };
})();
