/* Allenamento diviso in blocchi con nome (Davide 30/12, idea di Coach Plus): Riscaldamento, Forza, Defaticamento…
   Facoltativi: una scheda senza blocchi resta identica a prima.
   Dati, nessun SQL: ogni esercizio porta il suo blocco in items[].blk = { id, n: nome, d: nota per il cliente }.
   Un blocco è una fila di esercizi vicini con lo stesso id, quindi l'ordine e il numero degli esercizi (a cui sono legati
   allenamenti svolti, bozze del cliente e sostituzioni) non cambiano mai. I blocchi ancora vuoti stanno sull'esercizio
   vicino: blkE (prima) e, per gli ultimi, blkZ (dopo). Il cliente non li vede.
   Blocchi salvati: workout_templates kind 'workout' con data.block = { n, d }.
   window.BLK: segs, put, move, fresh, strip, sums (dati) · edWrap, edClick (editor) · cliTiles, cliTag (cliente) · pdf. */
(function () {
  if (typeof window === 'undefined' || window.BLK) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMES = ['Riscaldamento', 'Mobilità', 'Attivazione', 'Potenza', 'Forza', 'Ipertrofia', 'Complementari', 'Circuito', 'Core', 'Cardio', 'Defaticamento'];
  let seq = 0; const uid = () => 'b' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);
  const norm = b => ({ id: String(b.id || uid()).slice(0, 40), n: String(b.n || '').trim().slice(0, 80) || 'Blocco', d: String(b.d || '').trim().slice(0, 600) });
  const out = b => { const x = norm(b); if (!x.d) delete x.d; return x; };
  const nEx = n => n + (n === 1 ? ' esercizio' : ' esercizi');

  /* ---------- dati ---------- */
  const has = items => (items || []).some(i => i && i.blk);
  // segmenti in ordine: { b: blocco o null (esercizi fuori dai blocchi), L: esercizi }
  function segs(W) {
    const S = [], seen = new Set(), empty = L => (Array.isArray(L) ? L : []).forEach(b => { const x = norm(b); if (seen.has(x.id)) x.id = uid(); seen.add(x.id); S.push({ b: x, L: [] }); });
    let last; // id scritto sull'esercizio prima
    (W.items || []).forEach(i => {
      if (i.blkE) { empty(i.blkE); last = undefined; }
      const id = i.blk ? String(i.blk.id) : null, cur = S[S.length - 1];
      if (cur && last !== undefined && last === id) cur.L.push(i);
      else if (!i.blk) S.push({ b: null, L: [i] });
      else { const x = norm(i.blk); if (seen.has(x.id)) x.id = uid(); seen.add(x.id); S.push({ b: x, L: [i] }); } // stesso id in due punti staccati: due blocchi
      last = id;
      if (i.blkZ) { empty(i.blkZ); last = undefined; }
    });
    if (!(W.items || []).length) empty(W._blk);
    return S;
  }
  const active = W => segs(W).some(s => s.b);
  // riscrive W.items dai segmenti, tenendo gli stessi oggetti (l'editor li riconosce)
  function put(W, S) {
    const items = []; let wait = [];
    S.forEach(s => { if (!s.L.length) { if (s.b) wait.push(out(s.b)); return; }
      s.L.forEach(i => { delete i.blkE; delete i.blkZ; if (s.b) i.blk = out(s.b); else delete i.blk; if (wait.length) { i.blkE = wait; wait = []; } items.push(i); }); });
    delete W._blk;
    if (wait.length) { if (items.length) items[items.length - 1].blkZ = wait; else W._blk = wait; }
    W.items = items; return W;
  }
  const at = (S, item) => { for (let a = 0; a < S.length; a++) { const j = S[a].L.indexOf(item); if (j >= 0) return [a, j]; } return [-1, -1]; };
  // su/giù di un posto; al bordo di un blocco l'esercizio entra in quello accanto
  function step(W, k, dir) {
    const it = W.items[k]; if (!it) return false; const S = segs(W), [a, j] = at(S, it), s = S[a], t = j + dir;
    if (t >= 0 && t < s.L.length) { [s.L[j], s.L[t]] = [s.L[t], s.L[j]]; put(W, S); return true; }
    const n = S[a + dir];
    if (!n) { if (!s.b) return false; s.L.splice(j, 1); S.splice(dir < 0 ? a : a + 1, 0, { b: null, L: [it] }); put(W, S); return true; } // esce dal primo o dall'ultimo blocco
    s.L.splice(j, 1); if (dir < 0) n.L.push(it); else n.L.unshift(it); put(W, S); return true;
  }
  // trascinamento: next e prev sono gli esercizi visibili fra cui è stato lasciato; id = blocco sotto il dito, '' = fuori dai blocchi, undefined = non si sa
  function move(W, it, next, prev, id, down) {
    const S = segs(W), [a, j] = at(S, it); if (a < 0) return false; const was = sig(W);
    S[a].L.splice(j, 1);
    const has = (s, x) => !!x && s.L.includes(x), ins = s => { const p = has(s, next) ? s.L.indexOf(next) : has(s, prev) ? s.L.indexOf(prev) + 1 : s.L.length; s.L.splice(p, 0, it); };
    let t = null; if (id) t = S.find(s => s.b && s.b.id === id);
    else if (id === undefined) t = S.find(s => has(s, down ? prev : next)) || S.find(s => has(s, next) || has(s, prev));
    else t = S.find(s => !s.b && (has(s, next) || has(s, prev)));
    if (t) ins(t); else { const p = S.findIndex(s => has(s, prev)), n = S.findIndex(s => has(s, next)); S.splice(p >= 0 ? p + 1 : n >= 0 ? n : a, 0, { b: null, L: [it] }); }
    put(W, S); return sig(W) !== was;
  }
  const uidOf = new WeakMap(); let un = 0; const sig = W => segs(W).map(s => (s.b ? s.b.id : '-') + ':' + s.L.map(i => { if (!uidOf.has(i)) uidOf.set(i, ++un); return uidOf.get(i); })).join('|');
  function remove(W, k) { const it = W.items[k]; if (!it) return; const S = segs(W), [a, j] = at(S, it); S[a].L.splice(j, 1); put(W, S); }
  // esercizi copiati da un'altra scheda o da un modello: stessi blocchi, id nuovi (importare due volte non li fonde)
  function fresh(items) { const W = { items: items || [] }, S = segs(W); S.forEach(s => { if (s.b) s.b.id = uid(); }); return S.some(s => s.b) ? put(W, S.filter(s => s.L.length)).items : W.items; }
  const strip = i => { delete i.blk; delete i.blkE; delete i.blkZ; return i; };
  const add = (W, L) => put(W, segs(W).concat(segs({ items: L }))); // in fondo, fuori dai blocchi che ci sono già
  const addTo = (W, id, L) => { const S = segs(W), s = S.find(x => x.b && x.b.id === id); if (!s) return add(W, L); L.forEach(i => s.L.push(strip(i))); return put(W, S); };
  // chiavi da tenere al salvataggio (clean di train.js)
  const keep = i => ({ ...(i.blk ? { blk: out(i.blk) } : {}), ...(Array.isArray(i.blkE) && i.blkE.length ? { blkE: i.blkE.map(out) } : {}), ...(Array.isArray(i.blkZ) && i.blkZ.length ? { blkZ: i.blkZ.map(out) } : {}) });
  // nomi scritti dall'AI (items[].block): esercizi vicini con lo stesso nome = un blocco
  function named(items, names) { let p = null; items.forEach((i, k) => { if (names[k] === undefined) { p = i.blk || null; return; } const n = String(names[k] || '').trim(); if (!n) { delete i.blk; p = null; return; } if (i.blk && i.blk.n === n && !p) { p = i.blk; return; } i.blk = p && p.n === n ? p : i.blk && i.blk.n === n ? i.blk : { id: uid(), n }; p = i.blk; }); return items; }
  // per le viste in sola lettura: intestazione da mettere prima dell'esercizio k ('' se il blocco non cambia)
  function heads(items) { const H = [], S = segs({ items: items || [] }); let any = false, k = 0; S.forEach(s => { if (!s.L.length) return; if (s.b) any = true; H[k] = { b: s.b, n: s.L.length, k0: k }; k += s.L.length; }); return any ? H : []; }
  const headHtml = (h, cls) => h ? (h.b ? `<div class="blkR${cls ? ' ' + cls : ''}"><b>${esc(h.b.n)}</b><small>${nEx(h.n)}</small>${h.b.d ? `<p>${esc(h.b.d)}</p>` : ''}</div>` : `<div class="blkR off${cls ? ' ' + cls : ''}"></div>`) : '';
  const sums = items => { const S = segs({ items: items || [] }).filter(s => s.b && s.L.length); return S.length ? S.map(s => s.b.n).join(' · ') : ''; };

  /* ---------- stile ---------- */
  const css = document.createElement('style'); css.id = 'blkCss';
  css.textContent = `.blkS{border:1.5px solid var(--line);border-radius:18px;margin:12px 0;background:var(--bg);box-shadow:0 2px 12px rgba(11,13,18,.06);min-width:0}
.blkH{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 12px;border-radius:16px;background:var(--ice,#eef5ff);min-height:52px;cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none}
.blkS.op>.blkH{border-radius:16px 16px 0 0;border-bottom:1.5px solid var(--line)}
.blkN{flex:0 0 28px;width:28px;height:28px;border-radius:9px;background:var(--blu);color:var(--tx-onacc,#fff);font-weight:800;font-size:14px;display:inline-flex;align-items:center;justify-content:center}
.blkH .g{flex:1;min-width:0}.blkH .g b{display:block;font-size:16px;line-height:1.25;overflow-wrap:anywhere}.blkH .g small{display:block;font-size:12.5px;color:var(--mut,#666);line-height:1.35;margin-top:1px}
.blkH button{flex:0 0 42px;width:42px;height:42px;min-height:42px;padding:0;border:0;border-radius:12px;background:none;color:inherit;font:inherit;font-size:19px;cursor:pointer}
.blkH button:hover{background:color-mix(in srgb,var(--blu) 12%,transparent)}
.blkH .ch{transition:transform .18s}.blkS.op>.blkH .ch{transform:rotate(180deg)}
.blkB{padding:4px 10px 10px}.blkB>.trAcc{margin-left:0;margin-right:0}
.blkD{margin:8px 2px 4px;font-size:14px;line-height:1.45;color:var(--mut,#666);white-space:pre-wrap;overflow-wrap:anywhere}
.blkAdd{width:100%;min-height:44px;margin-top:6px;border:1.5px dashed color-mix(in srgb,var(--blu) 55%,var(--line));border-radius:14px;background:none;color:var(--blu);font:inherit;font-weight:700;font-size:14px;cursor:pointer}
.blkV{margin:8px 2px;padding:12px;border-radius:12px;font-size:14px;color:var(--mut,#666);text-align:center;background:color-mix(in srgb,var(--ice,#eef5ff) 55%,transparent)}
.blkLo{margin:10px 0}.blkLo>small{display:block;font-size:12.5px;color:var(--mut,#666);margin:0 2px 2px}
.blkS.roInto{border-color:var(--blu);box-shadow:0 0 0 3px color-mix(in srgb,var(--blu) 22%,transparent)}
.blkDrag .blkB,.blkDrag .blkLo{display:none!important}.blkDrag .blkS{margin:6px 0}.blkDrag .blkS>.blkH{border-radius:16px;border-bottom:0}
.blkDl{display:flex;flex-direction:column;gap:8px;margin:12px 0}.blkDl button{display:flex;gap:12px;align-items:center;text-align:left;width:100%;min-height:52px;padding:9px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:inherit;font:inherit;cursor:pointer}.blkDl button b{display:block;font-size:15px}.blkDl button small{display:block;font-size:12.5px;color:var(--mut,#666);line-height:1.4}.blkDl button.rm b{color:var(--tx-err,#c62828)}
.blkCh{display:flex;gap:7px;flex-wrap:wrap;margin:8px 0 12px}
.blkR{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;margin:12px 0 4px;padding:7px 12px;border-left:4px solid var(--blu);border-radius:4px 12px 12px 4px;background:var(--ice,#eef5ff)}.blkR b{font-size:14.5px;overflow-wrap:anywhere}.blkR small{font-size:12.5px;color:var(--mut,#666);margin:0}.blkR p{flex-basis:100%;margin:2px 0 0;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}
.blkR.off{padding:0;margin:12px 0 4px;height:0;border:0;border-top:1.5px dashed var(--line);background:none;border-radius:0}
.pgvCol .blkR{margin:0;border-radius:0;border-top:1px solid var(--line)}.pgvCol .blkR.off{border-top:2px dashed var(--line)}
.pgvTb .blkRow td,.ptW .blkRow td{background:var(--ice,#eef5ff);font-weight:700;text-align:left}
.blkC{margin:14px 0 18px;border:1.5px solid var(--line);border-radius:20px;background:var(--bg);box-shadow:0 2px 12px rgba(11,13,18,.06);overflow:hidden}
.blkC>button{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;padding:10px 14px;border:0;background:var(--ice,#eef5ff);color:inherit;font:inherit;text-align:left;cursor:pointer}
.blkC>button .g{flex:1;min-width:0}.blkC>button b{display:block;font-size:17px;line-height:1.25;overflow-wrap:anywhere}.blkC>button small{display:block;font-size:13px;color:var(--mut,#666);margin-top:2px}
.blkC .blkN{flex-basis:34px;width:34px;height:34px;border-radius:11px;font-size:16px}.blkC.done .blkN{background:#1d7a46;color:#fff}
.blkC .bar{display:block;height:5px;border-radius:5px;background:color-mix(in srgb,var(--blu) 16%,transparent);margin-top:7px;overflow:hidden}.blkC .bar i{display:block;height:100%;border-radius:5px;background:var(--blu)}.blkC.done .bar i{background:#1d7a46}
.blkC .ch{font-size:18px;transition:transform .18s}.blkC.op .ch{transform:rotate(180deg)}
.blkC .in{padding:2px 12px 0}.blkC .in .blkD{color:inherit;margin-top:12px}
.blkT{display:block;margin:0 0 8px;padding:8px 12px;border-left:4px solid var(--blu);border-radius:4px 12px 12px 4px;background:var(--ice,#eef5ff);font-size:14px;line-height:1.4}.blkT b{overflow-wrap:anywhere}.blkT span{display:block;white-space:pre-wrap;overflow-wrap:anywhere}
.blkQ{white-space:nowrap}
@media(max-width:600px){.tr-it2 .w:has(.blkQ){flex-wrap:wrap}.blkQ{order:9;flex:1 0 100%;justify-content:center}.blkB{padding:2px 6px 8px}.blkH{padding-left:9px}.blkH button{flex-basis:38px;width:38px}.blkC .in{padding:2px 9px 0}}
@media(prefers-reduced-motion:reduce){.blkH .ch,.blkC .ch{transition:none}}`;
  document.head.appendChild(css);

  /* ---------- editor del coach ----------
     c: { W, tv(), overlay, toast, sync, redraw, wrap(fn) = tiene aperti gli stessi esercizi, label(testo), closed (Set di id chiusi), mins(items) → 'x-y min',
          pickEx(aggiungi), exName(id), sb, me, prep(item), clean(items) } */
  function edWrap(W, html, c) { // html = righe degli esercizi, nello stesso ordine di W.items
    const S = segs(W); if (!S.some(s => s.b)) return html.join('');
    let k = 0, n = 0;
    return S.map(s => { const rows = s.L.map(() => html[k++]).join('');
      if (!s.b) return `<div class="blkLo" data-blklo><small>Fuori dai blocchi</small>${rows}</div>`;
      n++; const op = !c.closed.has(s.b.id), sets = s.L.reduce((a, i) => { const x = W.weeks > 1 && i.weeks && i.weeks[c.tv()] ? i.weeks[c.tv()] : i; return a + (+x.sets || 0); }, 0), m = s.L.length ? c.mins(s.L) : '';
      return `<section class="blkS${op ? ' op' : ''}" data-blk="${esc(s.b.id)}"><div class="blkH" data-blkt="${esc(s.b.id)}" role="button" tabindex="0" aria-expanded="${op}" title="Tocca per aprire o chiudere, tieni premuto per spostare"><span class="blkN" aria-hidden="true">${n}</span><span class="g"><b>${esc(s.b.n)}</b><small>${s.L.length ? [nEx(s.L.length), sets + ' serie', m].filter(Boolean).join(' · ') : 'Vuoto'}</small></span><button type="button" data-blkr="${esc(s.b.id)}" aria-label="Nome e nota del blocco ${esc(s.b.n)}" title="Nome e nota">✎</button><button type="button" data-blkm="${esc(s.b.id)}" aria-label="Azioni del blocco ${esc(s.b.n)}" title="Sposta, duplica, salva">⋯</button><span class="ch" aria-hidden="true">▾</span></div>${op ? `<div class="blkB">${s.b.d ? `<p class="blkD">${esc(s.b.d)}</p>` : ''}${rows || '<p class="blkV">Aggiungi il primo esercizio, oppure trascinane uno qui dentro. Finché è vuoto il cliente non lo vede.</p>'}<button type="button" class="blkAdd" data-blka="${esc(s.b.id)}">+ Esercizio in «${esc(s.b.n)}»</button></div>` : ''}</section>`; }).join('');
  }
  const shut = o => o.addEventListener('click', e => { if (e.target.closest('[data-x]')) o.remove(); });
  function menu(c, title, note, L) { // L: [chiave, icona, testo, spiegazione, classe]
    return new Promise(res => { const o = c.overlay(`<h2>${esc(title)}</h2>${note ? `<p class="note">${esc(note)}</p>` : ''}<div class="blkDl">${L.map(x => `<button type="button" data-m="${esc(x[0])}" class="${x[4] || ''}"><span aria-hidden="true">${x[1]}</span><span><b>${esc(x[2])}</b>${x[3] ? `<small>${esc(x[3])}</small>` : ''}</span></button>`).join('')}</div><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button></div>`);
      shut(o); o.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { o.remove(); res(b.dataset.m); } }); });
  }
  function ask(c, title, b, okTx) { // nome (con proposte) e nota per il cliente
    return new Promise(res => { const o = c.overlay(`<h2>${esc(title)}</h2><label>Nome del blocco</label><div class="blkCh">${NAMES.map(n => `<button type="button" class="chip" data-n="${n}">${n}</button>`).join('')}</div><input type="text" id="blkI" maxlength="80" value="${esc(b ? b.n : '')}" placeholder="es. Forza" aria-label="Nome del blocco"><label for="blkJ">Nota per il cliente <span class="note" style="font-weight:400">(facoltativa)</span></label><textarea id="blkJ" rows="2" maxlength="600" placeholder="es. 3 giri, 60 secondi di pausa a fine giro">${esc(b ? b.d : '')}</textarea><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="blkOk">${esc(okTx)}</button></div>`);
      shut(o); const i = o.querySelector('#blkI');
      const done = () => { const n = i.value.trim(); if (!n) { i.focus(); return c.toast('Dai un nome al blocco'); } const d = o.querySelector('#blkJ').value.trim(); o.remove(); res({ n, d }); };
      o.addEventListener('click', e => { const x = e.target.closest('[data-n]'); if (x) { i.value = x.dataset.n; o.querySelectorAll('[data-n]').forEach(y => y.classList.toggle('on', y === x)); } if (e.target.id === 'blkOk') done(); });
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } }); if (matchMedia('(pointer:fine)').matches) i.focus(); });
  }
  const commit = (c, S, label) => { c.label(label); c.wrap(() => put(c.W, S)); c.redraw(); };

  async function fromHere(c, k) { // «Blocco da qui»: dall'esercizio scelto fino al blocco dopo
    c.sync(); const it = c.W.items[k]; if (!it) return; const r = await ask(c, 'Blocco da qui', null, 'Crea blocco'); if (!r) return;
    const S = segs(c.W), [a, j] = at(S, it); if (a < 0) return; const s = S[a], L = s.L.splice(j); S.splice(a + 1, 0, { b: { id: uid(), ...r }, L }); if (!s.L.length) S.splice(a, 1);
    commit(c, S, 'Blocco da qui'); c.toast(`Blocco «${r.n}» con ${nEx(L.length)}`);
  }
  async function itemMenu(c, k) {
    c.sync(); const it = c.W.items[k]; if (!it) return; const S = segs(c.W), [a] = at(S, it), cur = S[a];
    const v = await menu(c, c.exName(it.ex), cur.b ? 'Adesso è in «' + cur.b.n + '»' : '', [['here', '✂️', 'Blocco da qui', 'Nuovo blocco che parte da questo esercizio e prende quelli sotto'], ...S.filter(s => s.b && s !== cur).map(s => ['>' + s.b.id, '↪️', 'Sposta in «' + s.b.n + '»', s.L.length ? 'In fondo al blocco, dopo ' + nEx(s.L.length) : 'Adesso è vuoto']), ...(cur.b ? [['off', '⤴️', 'Togli dal blocco', 'L\'esercizio resta nell\'allenamento, sotto il blocco']] : [])]);
    if (v === 'here') return fromHere(c, k);
    const T = segs(c.W), [x, j] = at(T, it); if (x < 0) return; T[x].L.splice(j, 1);
    if (v === 'off') { T.splice(x + 1, 0, { b: null, L: [it] }); return commit(c, T, 'Togli dal blocco'); }
    const t = T.find(s => s.b && s.b.id === v.slice(1)); if (!t) return; t.L.push(it); commit(c, T, 'Sposta esercizio'); c.toast('Spostato in «' + t.b.n + '»');
  }
  async function newMenu(c) { // pulsante «+ Blocco» in fondo alla scheda
    c.sync(); const loose = segs(c.W).filter(s => !s.b).flatMap(s => s.L);
    const v = await menu(c, 'Aggiungi un blocco', 'Un blocco raccoglie esercizi vicini sotto un nome, per esempio Riscaldamento, Forza, Defaticamento.', [['new', '➕', 'Blocco vuoto', 'Gli dai un nome e poi ci metti gli esercizi'], ['load', '📂', 'Carica un blocco salvato', 'Da Modelli → Allenamento → Blocchi'], ...(loose.length ? [['all', '🧩', 'Raccogli gli esercizi senza blocco', nEx(loose.length) + ' in un blocco nuovo']] : [])]);
    if (v === 'load') return load(c);
    const r = await ask(c, v === 'all' ? 'Raccogli in un blocco' : 'Nuovo blocco', null, 'Crea blocco'); if (!r) return;
    const S = segs(c.W), b = { id: uid(), ...r };
    if (v !== 'all') S.push({ b, L: [] }); else { const i = S.findIndex(s => !s.b), L = S.filter(s => !s.b).flatMap(s => s.L); S[i] = { b, L }; for (let q = S.length - 1; q > i; q--) if (!S[q].b) S.splice(q, 1); }
    commit(c, S, 'Nuovo blocco');
  }
  async function load(c) {
    const o = c.overlay('<p class="note">Carico i blocchi salvati…</p>'), bx = o.querySelector('.tr-bx'); shut(o);
    const r = await c.sb.from('workout_templates').select('id,name,folder,data').eq('pro_id', c.me.id).eq('kind', 'workout').order('name'); if (!o.isConnected) return;
    const L = (r.data || []).filter(t => t.data && t.data.block && (t.data.items || []).length), foot = '<div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Chiudi</button></div>';
    if (r.error || !L.length) { bx.innerHTML = `<h2>Blocchi salvati</h2><p class="note">${r.error ? 'Non riesco a leggerli adesso: ' + esc(r.error.message) : 'Non ne hai ancora. Per salvarne uno tocca ⋯ su un blocco e scegli «Salva come modello».'}</p>${foot}`; return; }
    bx.innerHTML = `<h2>Blocchi salvati</h2><input type="search" id="blkQ" placeholder="Cerca un blocco o un esercizio" aria-label="Cerca tra i blocchi salvati"><div class="blkDl" id="blkL"></div>${foot}`;
    const txt = t => t.data.items.map(i => c.exName(i.ex)).join(', ');
    const paint = q => { q = q.trim().toLowerCase(); bx.querySelector('#blkL').innerHTML = L.filter(t => !q || (t.name + ' ' + txt(t)).toLowerCase().includes(q)).map(t => `<button type="button" data-t="${t.id}"><span class="blkN">${t.data.items.length}</span><span><b>${esc(t.name)}</b><small>${esc(txt(t))}</small></span></button>`).join('') || '<p class="note">Nessun blocco con questa ricerca.</p>'; };
    paint(''); bx.querySelector('#blkQ').oninput = e => paint(e.target.value);
    bx.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = L.find(x => x.id === +b.dataset.t); if (!t) return; o.remove();
      const its = JSON.parse(JSON.stringify(t.data.items)).map(i => c.prep(strip(i))), S = segs(c.W); S.push({ b: { id: uid(), n: t.data.block.n || t.name, d: t.data.block.d || '' }, L: its }); commit(c, S, 'Carica blocco'); c.toast(`Blocco «${t.data.block.n || t.name}» aggiunto con ${nEx(its.length)}`); });
  }
  async function save(c, s) {
    if (!s.L.length) return c.toast('Il blocco è vuoto: aggiungi almeno un esercizio');
    const r = await new Promise(res => { const o = c.overlay(`<h2>Salva il blocco come modello</h2><p class="note">Lo ritrovi in Modelli → Allenamento → Blocchi e in «+ Blocco» di ogni scheda.</p><label for="blkI">Nome</label><input type="text" id="blkI" maxlength="200" value="${esc(s.b.n)}"><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="blkOk">Salva modello</button></div>`); shut(o); o.addEventListener('click', e => { if (e.target.id !== 'blkOk') return; const n = o.querySelector('#blkI').value.trim(); if (!n) return c.toast('Dai un nome al modello'); o.remove(); res(n); }); });
    const items = c.clean(s.L).map(i => { strip(i); i.blk = out(s.b); return i; }), x = await c.sb.from('workout_templates').insert({ pro_id: c.me.id, kind: 'workout', name: r.slice(0, 200), folder: 'Blocchi', data: { items, block: { n: s.b.n, d: s.b.d } } });
    c.toast(x.error ? 'Blocco non salvato: ' + x.error.message : `Blocco «${r}» salvato tra i modelli`);
  }
  async function blockMenu(c, id) {
    c.sync(); let S = segs(c.W), a = S.findIndex(s => s.b && s.b.id === id); if (a < 0) return; const s = S[a];
    const v = await menu(c, s.b.n, nEx(s.L.length), [...(a ? [['up', '↑', 'Sposta su', '']] : []), ...(a < S.length - 1 ? [['dn', '↓', 'Sposta giù', '']] : []), ['dup', '⧉', 'Duplica', 'Copia il blocco con tutti i valori'], ['save', '💾', 'Salva come modello', 'Per riusarlo in altri allenamenti'], ['free', '🧩', 'Sciogli il blocco', 'Gli esercizi restano, sparisce il nome'], ['del', '🗑️', s.L.length ? 'Elimina blocco ed esercizi' : 'Elimina blocco', s.L.length ? 'Toglie ' + nEx(s.L.length) + ' da questa scheda. «Annulla» li rimette' : '', 'rm']]);
    if (v === 'save') return save(c, s);
    S = segs(c.W); a = S.findIndex(x => x.b && x.b.id === id); if (a < 0) return;
    if (v === 'up' || v === 'dn') { const t = a + (v === 'up' ? -1 : 1); if (S[t]) [S[a], S[t]] = [S[t], S[a]]; return commit(c, S, 'Sposta blocco'); }
    if (v === 'dup') { const L = JSON.parse(JSON.stringify(S[a].L)).map(strip); S.splice(a + 1, 0, { b: { ...S[a].b, id: uid(), n: S[a].b.n + ' (copia)' }, L }); return commit(c, S, 'Duplica blocco'); }
    if (v === 'free') { S[a].b = null; for (let q = S.length - 1; q > 0; q--) if (!S[q].b && !S[q - 1].b) { S[q - 1].L.push(...S[q].L); S.splice(q, 1); } return commit(c, S, 'Sciogli blocco'); }
    if (v === 'del') { const n = S[a].b.n; S.splice(a, 1); commit(c, S, 'Elimina blocco'); c.toast(`Blocco «${n}» tolto: ↩ Annulla per rimetterlo`); }
  }
  // blocco sotto il dito, con un margine di 16 px perché lo spazio fra due blocchi non faccia uscire l'esercizio
  const secAt = (host, y) => { let best = null, d = 17; host.querySelectorAll('.blkS').forEach(s => { const r = s.getBoundingClientRect(), g = Math.max(r.top - y, y - r.bottom, 0); if (g < d) { d = g; best = s; } }); return best; };
  // clic dentro l'editor: true se il clic era di un blocco
  function edClick(t, c) {
    const g = (a, d) => { const b = t.closest(`[data-${a}]`); return b ? b.dataset[d || a] : null; };
    let v; if ((v = g('blkr')) != null) { c.sync(); const s = segs(c.W).find(x => x.b && x.b.id === v); if (s) ask(c, 'Nome e nota del blocco', s.b, 'Fatto').then(r => { const S = segs(c.W), x = S.find(y => y.b && y.b.id === v); if (x) { Object.assign(x.b, r); commit(c, S, 'Nome del blocco'); } }); return true; }
    if ((v = g('blkm')) != null) { blockMenu(c, v); return true; }
    if ((v = g('blka')) != null) { c.sync(); c.pickEx(L => addTo(c.W, v, L)); return true; }
    if ((v = g('blkq')) != null) { itemMenu(c, +v); return true; }
    if (t.closest('[data-blknew]')) { newMenu(c); return true; }
    if ((v = g('blkt')) != null) { c.sync(); c.closed.has(v) ? c.closed.delete(v) : c.closed.add(v); c.redraw(true); return true; }
    return false;
  }
  // blocco trascinato: from e to contano solo i blocchi con nome
  function moveBlk(W, from, to) { const S = segs(W), B = S.filter(s => s.b), x = B[from]; if (!x || !B[to]) return false; const t = B[to]; S.splice(S.indexOf(x), 1); S.splice(S.indexOf(t) + (to > from ? 1 : 0), 0, x); put(W, S); return true; }

  /* ---------- cliente: riquadri degli esercizi raccolti per blocco ---------- */
  const okey = id => 'blkO:' + id, openGet = (id, k) => { try { return (JSON.parse(localStorage.getItem(okey(id)) || '{}'))[k]; } catch (e) { return undefined; } };
  const openSet = (id, k, v) => { try { const o = JSON.parse(localStorage.getItem(okey(id)) || '{}'); o[k] = v; localStorage.setItem(okey(id), JSON.stringify(o)); } catch (e) {} };
  function cliTiles(w, tiles, st) { // tiles = html dei riquadri nell'ordine di w.items; st(k) → { n serie, d fatte, skip }
    const S = segs(w).filter(s => s.L.length); if (!S.some(s => s.b)) return `<div class="tr-tiles">${tiles.join('')}</div>`;
    let k = 0, n = 0;
    return S.map(s => { const from = k; k += s.L.length; const g = `<div class="tr-tiles">${tiles.slice(from, k).join('')}</div>`; if (!s.b) return g;
      n++; let tot = 0, dn = 0, full = 0; for (let q = from; q < k; q++) { const x = st(q); tot += x.n; dn += x.d; if (x.skip || (x.n && x.d >= x.n)) full++; }
      const done = full === s.L.length, o = openGet(w.id, s.b.id), op = o === undefined ? true : o;
      return `<section class="blkC${op ? ' op' : ''}${done ? ' done' : ''}" data-pt-keep data-blkc="${esc(s.b.id)}"><button type="button" data-blko="${esc(s.b.id)}" aria-expanded="${op}"><span class="blkN" aria-hidden="true">${done ? '✓' : n}</span><span class="g"><b>${esc(s.b.n)}</b><small>${nEx(s.L.length)} · ${dn}/${tot} serie</small><span class="bar" aria-hidden="true"><i style="width:${tot ? Math.round(dn / tot * 100) : 0}%"></i></span></span><span class="ch" aria-hidden="true">▾</span></button><div class="in"${op ? '' : ' hidden'}>${s.b.d ? `<p class="blkD">${esc(s.b.d)}</p>` : ''}${g}</div></section>`; }).join('');
  }
  function cliToggle(btn, wid) { const s = btn.closest('.blkC'), v = !s.classList.contains('op'); s.classList.toggle('op', v); s.querySelector('.in').hidden = !v; btn.setAttribute('aria-expanded', v); openSet(wid, btn.dataset.blko, v); }
  function cliTag(w, k) { let q = 0; for (const s of segs(w)) { if (k < q + s.L.length) return s.b ? `<div class="blkT" data-pt-keep><b>${esc(s.b.n)}</b> · esercizio ${k - q + 1} di ${s.L.length}${s.b.d ? `<span>${esc(s.b.d)}</span>` : ''}</div>` : ''; q += s.L.length; } return ''; }

  window.BLK = { NAMES, segs, put, has, active, step, move, moveBlk, remove, fresh, strip, add, addTo, keep, named, heads, headHtml, sums, nEx, edWrap, edClick, secAt, cliTiles, cliToggle, cliTag };
})();
