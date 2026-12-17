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
  const meals = () => (window.NUTRI && NUTRI.meals ? NUTRI.meals() : []) || [];
  const rerun = () => { if (window.__planView) window.__planView(); };
  const R = n => Math.round((+n || 0) * 10) / 10;

  const st = document.createElement('style');
  st.textContent = `.mtk{margin-top:10px;border-top:1px dashed var(--line);padding-top:8px;font-size:13px}
.mtk .mtkH{color:var(--mut);line-height:1.45}.mtk .mtkH b{color:inherit;font-weight:700}
.mtk .mtkA{margin:0 0 6px;padding:6px 8px;border-radius:10px;background:var(--bg);border:1px solid var(--line)}.mtk .mtkA div{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.mtk .mtkA small{color:var(--mut)}.mtk .mtkA i{font-style:normal;font-size:11px;color:var(--blu);font-weight:700}
.mtk .mtkB{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.mtk .mtkB button,.mtk .mtkF button{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}
.mtk .mtkF{display:flex;flex-direction:column;gap:6px;margin-top:6px}.mtk .mtkF input{min-height:38px;border:1px solid var(--line);border-radius:10px;padding:6px 10px;font:inherit;background:var(--bg);color:inherit;width:100%;box-sizing:border-box}
.mtk .mtkF div{display:flex;gap:6px;flex-wrap:wrap}.mtk .mtkF .ok{background:var(--blu);border-color:var(--blu);color:#fff;font-weight:700}`;
  document.head.appendChild(st);

  /* ---------- righe degli ultimi 21 giorni (una sola lettura, poi in memoria) ---------- */
  let H = null, loading = null, uidH = null;
  function load(force) {
    if (!on()) return Promise.resolve([]); const uid = dc().me.id;
    if (H && !force && uidH === uid) return Promise.resolve(H); if (loading) return loading;
    loading = dc().sb.from('food_diary').select('id,day,meal,kind,name,note,data,created_at,grams,kcal').eq('client_id', uid).gte('day', iso(Date.now() - 20 * 864e5))
      .order('day', { ascending: false }).order('created_at', { ascending: false }).limit(400)
      .then(r => { loading = null; H = r.error ? (H || []) : (r.data || []); uidH = uid; return H; }, () => { loading = null; return H || []; });
    return loading;
  }
  const mine = (m, x) => (x.meal || '') === (m.n || '');
  const pvToday = m => (H || []).filter(x => x.day === today() && mine(m, x) && x.data && x.data.src === 'pv' && !x.data.off);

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
    return { day: today(), meal: String(m.n || 'Pasto').slice(0, 200), kind: 'plan', name: d.name, note: d.note, kcal: R(m.kcal), p: R(m.p), c: R(m.c), f: R(m.f),
      data: { src: 'pv', mi: i, di: d.c.day, dayName: d.c.dayName, opt: d.c.opt, optName: d.c.optName, alts: d.c.alts, foods: d.c.foods, plan: P.name || P.title || '' } };
  }
  async function mark(i) {
    const m = meals()[i]; if (!m || !on()) return; await load();
    if (pvToday(m).length) return update(i);
    const d = dc(), row = Object.assign(rowFor(m, i), { client_id: d.me.id, pro_id: d.prof.pro_id || null });
    const tmp = Object.assign({ id: 'tmp' + Date.now(), created_at: new Date().toISOString() }, row); H = [tmp, ...(H || [])]; rerun();
    const r = await d.sb.from('food_diary').insert(row).select('id,day,meal,kind,name,note,data,created_at,grams,kcal').single();
    const k = H.indexOf(tmp); if (r.error) { if (k >= 0) H.splice(k, 1); rerun(); return toast('Scelta non salvata: ' + r.error.message); }
    if (k >= 0) H[k] = r.data; rerun(); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function unmark(i) {
    const m = meals()[i]; if (!m || !on()) return; await load();
    const L = pvToday(m).filter(x => !/^tmp/.test(String(x.id))); if (!L.length) return;
    const before = H; H = H.filter(x => !L.includes(x)); rerun();
    const r = await dc().sb.from('food_diary').delete().in('id', L.map(x => x.id)).eq('client_id', dc().me.id);
    if (r.error) { H = before; rerun(); return toast('Non tolto: ' + r.error.message); }
    if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function update(i) {
    const m = meals()[i]; if (!m || !on()) return; await load(); const L = pvToday(m).filter(x => !/^tmp/.test(String(x.id))); if (!L.length) return;
    const nw = rowFor(m, i), x = L[0]; Object.assign(x, { name: nw.name, note: nw.note, data: nw.data }); rerun();
    const r = await dc().sb.from('food_diary').update({ name: nw.name, note: nw.note, data: nw.data }).eq('id', x.id).eq('client_id', dc().me.id);
    if (r.error) return toast('Scelta non aggiornata: ' + r.error.message);
    if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }
  async function other(i, txt) {
    const m = meals()[i]; txt = String(txt || '').trim(); if (!m || !txt) return toast('Scrivi cosa hai mangiato'); if (!on()) return;
    if (editing.has(i)) { // modifica di un "altro" già salvato: aggiorna solo il testo, la riga resta
      const id = editing.get(i), x = (H || []).find(z => z.id === id); if (!x) { editing.delete(i); return toast('Voce non trovata: ricarica'); }
      const r = await dc().sb.from('food_diary').update({ name: txt.slice(0, 300) }).eq('id', id).eq('client_id', dc().me.id).select('id,day,meal,kind,name,note,data,created_at,grams,kcal').single();
      if (r.error) return toast('Non salvato: ' + r.error.message);
      Object.assign(x, r.data); editing.delete(i); formOpen.delete(i); rerun(); toast('Modificato: il coach vede la versione nuova'); if (window.DIARY && DIARY.refresh) DIARY.refresh(); return;
    }
    const d = dc(), P = (window.NUTRI && NUTRI.plan && NUTRI.plan()) || {};
    const row = { day: today(), meal: String(m.n || 'Pasto').slice(0, 200), kind: 'food', name: txt.slice(0, 300), note: 'Fuori piano', kcal: 0, p: 0, c: 0, f: 0,
      data: { src: 'pv', off: 1, mi: i, di: P._day > 0 ? P._day : 0 }, client_id: d.me.id, pro_id: d.prof.pro_id || null };
    const r = await d.sb.from('food_diary').insert(row).select('id,day,meal,kind,name,note,data,created_at,grams,kcal').single();
    if (r.error) return toast('Non salvato: ' + r.error.message);
    H = [r.data, ...(H || [])]; formOpen.delete(i); rerun(); toast('Salvato nel diario: il coach lo vede'); if (window.DIARY && DIARY.refresh) DIARY.refresh();
  }

  /* ---------- sotto ogni pasto: storico delle scelte e "Ho mangiato altro" ---------- */
  const formOpen = new Set(), editing = new Map(); let asked = false;
  const DW = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  const dLbl = s => { if (s === today()) return 'oggi'; if (s === iso(Date.now() - 864e5)) return 'ieri'; const d = new Date(s + 'T12:00'); return DW[d.getDay()] + ' ' + d.getDate(); };
  const what = x => x.data && x.data.src === 'pv' ? (x.data.off ? 'altro: ' + x.name : x.name + ((x.data.foods || []).some(f => f.of) ? ' con ' + x.data.foods.filter(f => f.of).map(f => f.name).join(', ') : '') + ((x.data.foods || []).some(f => f.eaten) ? ' (quantità cambiate)' : ''))
    : x.kind === 'plan' ? 'come da piano' : x.kind === 'partial' ? x.name : 'altro: ' + x.name;
  function html(m, i) {
    if (!on()) return '';
    if (!H) { if (!asked) { asked = true; load().then(rerun); } return ''; }
    const L = H.filter(x => mine(m, x)), days = []; L.forEach(x => { let d = days.find(z => z.d === x.day); if (!d) days.push(d = { d: x.day, w: [] }); const t = what(x); if (!d.w.includes(t)) d.w.push(t); });
    const hist = days.slice(0, 7).map(d => `<b>${esc(dLbl(d.d))}</b> ${esc(d.w.join(' + '))}`).join(' · ');
    const f = formOpen.has(i), ed = editing.has(i) ? (H.find(z => z.id === editing.get(i)) || {}).name || '' : '';
    // le note "Ho mangiato altro" degli ultimi 7 giorni si possono correggere
    const offs = L.filter(x => x.data && x.data.off && days.slice(0, 7).some(d => d.d === x.day));
    // alimenti aggiunti oggi a questo pasto ("Ho mangiato altro" o ricerca del Diario): in lista sotto quelli del piano (segnalazione #11)
    const add = L.filter(x => x.day === today() && (x.kind === 'food' || (x.data && x.data.off)));
    const addH = add.length ? `<div class="mtkA"><small>Aggiunti da te oggi</small>${add.map(x => `<div><b>${esc(x.name)}</b>${x.grams ? ` <small>${esc(String(Math.round(x.grams)))} g</small>` : ''}${+x.kcal ? ` <small>· ${Math.round(+x.kcal)} kcal</small>` : ''} <i>aggiunto</i></div>`).join('')}</div>` : '';
    return `<div class="mtk" data-mtk="${i}">${addH}<div class="mtkH">${hist ? 'Le tue scelte: ' + hist : 'Quando segni il pasto come fatto, qui resta cosa hai scelto (opzione e alternative) e lo vede anche il coach.'}</div>
      ${f ? `<div class="mtkF"><input data-mtki="${i}" value="${esc(ed)}" placeholder="Cosa hai mangiato al posto del piano o in più?" maxlength="300" aria-label="Cosa hai mangiato"><div><button type="button" class="ok" data-mtks="${i}">${ed ? 'Salva la modifica' : 'Salva'}</button>${!ed && window.DIARY && DIARY.pick ? `<button type="button" data-mtkd="${i}">Cerca l'alimento con i valori</button>` : ''}<button type="button" data-mtkx="${i}">Annulla</button></div></div>`
        : `<div class="mtkB"><button type="button" data-mtko="${i}">✎ Ho mangiato altro</button>${offs.map(x => `<button type="button" data-mtke="${i}" data-id="${esc(String(x.id))}" title="Modifica il testo">✎ ${esc(dLbl(x.day))}: ${esc(String(x.name).slice(0, 40))}</button>`).join('')}</div>`}</div>`;
  }

  // la spunta del pasto (app.js la gestisce in #meals): leggiamo lo stato prima che cambi
  document.addEventListener('click', e => {
    const b = e.target.closest('#meals [data-m]'); if (!b || !on()) return;
    const i = +b.dataset.m, was = b.classList.contains('on'); if (!isFinite(i)) return;
    setTimeout(() => (was ? unmark(i) : mark(i)), 0);
  }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mtko],[data-mtks],[data-mtkx],[data-mtkd],[data-mtke]'); if (!b) return;
    if (b.dataset.mtke != null) { const i = +b.dataset.mtke, id = (H || []).find(z => String(z.id) === b.dataset.id); if (!id) return; editing.set(i, id.id); formOpen.add(i); rerun(); setTimeout(() => { const x = document.querySelector(`[data-mtki="${i}"]`); if (x) { x.focus(); x.select(); } }, 30); return; }
    if (b.dataset.mtko != null) { editing.delete(+b.dataset.mtko); formOpen.add(+b.dataset.mtko); rerun(); setTimeout(() => { const x = document.querySelector(`[data-mtki="${b.dataset.mtko}"]`); if (x) x.focus(); }, 30); return; }
    if (b.dataset.mtkx != null) { formOpen.delete(+b.dataset.mtkx); editing.delete(+b.dataset.mtkx); return rerun(); }
    if (b.dataset.mtks != null) { const i = +b.dataset.mtks, x = document.querySelector(`[data-mtki="${i}"]`); return other(i, x && x.value); }
    if (b.dataset.mtkd != null) { const i = +b.dataset.mtkd, m = meals()[i]; formOpen.delete(i); rerun(); if (m && window.DIARY && DIARY.pick) DIARY.pick(m.n); }
  });
  document.addEventListener('keydown', e => { const x = e.target.closest && e.target.closest('[data-mtki]'); if (x && e.key === 'Enter') { e.preventDefault(); other(+x.dataset.mtki, x.value); } });
  // cambio di opzione o variante dopo la spunta: aggiorna la riga di oggi
  addEventListener('dc-plsel', e => { const k = String((e.detail || {}).key || '').split(':'); const i = +k[1]; if (isFinite(i)) update(i); });
  addEventListener('dc-diary', () => load(true).then(rerun));
  addEventListener('dc-auth', () => { H = null; asked = false; });
  window.MEALTRACK = { html, load, mark, unmark };
})();
