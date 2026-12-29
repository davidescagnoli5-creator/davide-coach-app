/* "+ Aggiungi un pasto o uno spuntino" nel Piano di oggi (Mirko, 17/12: c'era nell'app precedente, utile per spuntini imprevisti
   o quando un pasto si spezza in due). Solo clienti. Salva nel Diario come gli altri "fuori piano" (food_diary kind 'food',
   nota "Fuori piano", data.extra=1): il coach lo vede nel diario del cliente. Con "Cerca alimento" apre la ricerca del Diario
   sul pasto con il nome scritto, così si salvano anche calorie e macro. Non tocca il piano né le righe già salvate. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const on = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role === 'client'); };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const st = document.createElement('style');
  st.textContent = `.amB{margin:12px 0 4px}.amB>button.amO{width:100%;border:1.5px dashed var(--blu,#1572e8);background:var(--bg,#fff);color:var(--blu,#1572e8);border-radius:14px;padding:12px;font:inherit;font-weight:700;cursor:pointer;min-height:46px}
.amF{border:1.5px solid var(--line,#d6e2f0);border-radius:14px;padding:12px;background:var(--bg,#fff);display:grid;gap:8px}
.amL{border:1px solid var(--line,#d6e2f0);border-radius:14px;padding:8px 10px;margin-bottom:8px;display:grid;gap:8px;font-size:14px}.amL>div{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.amL small{color:var(--mut,#667);font-size:13px}.amL>div>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}
.amX{border:1px solid var(--line,#d6e2f0);background:var(--bg,#fff);color:#c0392b;border-radius:99px;padding:3px 10px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;min-height:30px;white-space:nowrap;flex:none;width:auto}.amX.ask{background:#c0392b;color:#fff;border-color:#c0392b}
.amF input,.amF textarea{width:100%;box-sizing:border-box}.amF .amR{display:flex;gap:8px;flex-wrap:wrap}.amF .amR button{flex:1 1 auto;min-height:40px}`;
  document.head.appendChild(st);
  let open = false;
  // r149: pasti/spuntini extra di oggi (non legati a un pasto del piano) in lista, ognuno con ✕ Togli
  function extras() {
    const T = window.MEALTRACK && MEALTRACK.rows ? MEALTRACK.rows() : [], td = window.MEALTRACK && MEALTRACK.today ? MEALTRACK.today() : iso(new Date());
    const names = ((window.NUTRI && NUTRI.meals && NUTRI.meals()) || []).map(m => m.n || '');
    return T.filter(x => x.day === td && x.kind === 'food' && !names.includes(x.meal || ''));
  }
  function listH() {
    const L = extras(); if (!L.length) return ''; const ask = window.MEALTRACK && MEALTRACK.delAsk ? MEALTRACK.delAsk() : null;
    return `<div class="amL"><small>Extra di oggi</small>${L.map(x => `<div><span><b>${esc(x.meal)}</b> · ${esc(x.name)}${+x.kcal ? ` <small>${Math.round(+x.kcal)} kcal</small>` : ' <small>senza valori</small>'}${/^l/.test(String(x.id)) ? ' <small>· da inviare</small>' : ''}${window.MEALAI ? MEALAI.media(x) : ''}</span>${/^tmp/.test(String(x.id)) ? '' : `<button type="button" class="amX${ask === String(x.id) ? ' ask' : ''}" data-mtkdel="${esc(String(x.id))}">${ask === String(x.id) ? 'Tocca ancora per togliere' : '✕ Togli'}</button>${window.MEALTRACK && MEALTRACK.extraBtns ? (MEALTRACK.isAi(x) ? `<button type="button" class="amX" style="color:inherit" data-mtkaied="${esc(String(x.id))}">✎ Modifica</button>` : MEALTRACK.extraBtns(x).replace(/class="mtkX"/g, 'class="amX"')) : ''}`}</div>`).join('')}</div>`;
  }
  function html() {
    if (!open) return listH() + '<button type="button" class="amO" data-am="open">+ Aggiungi un pasto o uno spuntino</button>';
    return `<div class="amF"><b>Pasto o spuntino fuori piano</b>
      <input data-am-n placeholder="Nome, es. Spuntino delle 17" maxlength="80" value="Spuntino extra">
      <textarea data-am-t rows="2" maxlength="300" placeholder="Cosa hai mangiato, es. una mela e 20 g di mandorle"></textarea>
      <div class="amR"><button type="button" class="btn" data-am="${window.MEALAI ? 'calc' : 'save'}">${window.MEALAI ? 'Calcola calorie e macro' : 'Salva'}</button></div>${window.MEALAI ? MEALAI.btns('data-am') : ''}<div class="amR"><button type="button" class="chip" data-am="find">Cerca alimento</button><button type="button" class="chip" data-am="scan">Scansiona</button></div><div class="amR">${window.MEALAI ? '<button type="button" class="chip" data-am="save">Salva senza calorie</button>' : ''}<button type="button" class="chip" data-am="x">Annulla</button></div></div>`;
  }
  function draw() {
    const piano = document.getElementById('nPiano'), meals = document.getElementById('meals');
    let b = document.getElementById('amBox');
    if (!on() || !piano || !meals) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'amBox'; b.className = 'amB'; meals.after(b); }
    const h = html(); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; }
  }
  async function save() {
    if (window.VIEWAS && VIEWAS.frame) return toast('Vista sola lettura: qui vedi come il cliente, il salvataggio è bloccato. Il cliente lo registra dalla sua app.');
    const d = dc(), b = document.getElementById('amBox'); if (!b || !on()) return;
    const name = (b.querySelector('[data-am-n]').value || '').trim() || 'Spuntino extra', txt = (b.querySelector('[data-am-t]').value || '').trim();
    if (!txt) return toast('Scrivi cosa hai mangiato');
    const row = { day: iso(new Date()), meal: name.slice(0, 200), kind: 'food', name: txt.slice(0, 300), note: 'Fuori piano', kcal: 0, p: 0, c: 0, f: 0,
      data: { src: 'pv', off: 1, extra: 1 }, client_id: d.me.id, pro_id: d.prof.pro_id || null };
    const r = window.DIARY && DIARY.put ? await DIARY.put(row) : await d.sb.from('food_diary').insert(row);
    if (r.error) return toast('Non salvato: ' + r.error.message);
    if (window.SAVE) SAVE.formDone('am'); if (r.local) { open = false; draw(); toast('Salvato nel telefono: arriva al coach appena torna la connessione'); return dispatchEvent(new Event('dc-diary')); }
    open = false; draw(); toast('Salvato nel diario: il coach lo vede. Per contare le calorie tocca «Calcola con l\'AI»'); dispatchEvent(new Event('dc-diary'));
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-am]'); if (!x) return; const a = x.dataset.am;
    if (a === 'open') { open = true; draw(); const t = document.querySelector('[data-am-t]'); if (t) t.focus(); return; }
    if (a === 'x') { open = false; return draw(); }
    if (a === 'save') return save();
    if (a === 'calc') { const v = s => ((document.querySelector(s) || {}).value || '').trim(), t = v('[data-am-t]'); if (!t) return toast('Scrivi cosa hai mangiato, oppure usa foto o vocale'); return MEALAI.open({ meal: v('[data-am-n]') || 'Spuntino extra', day: iso(new Date()), note: t, auto: 1, meta: { src: 'pv', off: 1, extra: 1 }, done: () => { if (window.SAVE) SAVE.formDone('am'); open = false; draw(); } }); }
    if (a === 'foto' || a === 'voce') { const n = ((document.querySelector('[data-am-n]') || {}).value || '').trim() || 'Spuntino extra'; return MEALAI.open({ meal: n, day: iso(new Date()), start: a, meta: { src: 'pv', off: 1, extra: 1 }, done: () => { open = false; draw(); } }); }
    if (a === 'find' || a === 'scan') { const n = (document.querySelector('[data-am-n]') || {}).value || 'Spuntino extra'; open = false; draw(); if (window.DIARY && DIARY.pick) DIARY.pick(n.trim() || 'Spuntino extra', a === 'scan' ? 'scan' : 'cerca'); }
  });
  let q = 0; new MutationObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { const b = document.getElementById('amBox'), m = document.getElementById('meals'); if (!b || b.previousElementSibling !== m) { if (b) b.remove(); draw(); } }); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('dc-auth', draw); addEventListener('dc-mtk', draw); setTimeout(draw, 1200);
})();
