/* Inizio e fine di un'attività dal telefono (Tiziano Belli, Davide 28/12: «quando vado in palestra o in bici schiaccio inizio e fine, come in Coach Plus»).
   Un tocco su camminata, palestra, bici… fa partire il cronometro; «Termina» salva durata e orari in activities, dove li vede il coach.
   Il cronometro è una data, non un conteggio: continua ad app chiusa. Sta in SAVE (savelive.js: telefono + tabella client_live), quindi
   si ritrova dopo una chiusura e su un altro dispositivo. Chiavi: act:run = in corso, act:end:<inizio> = finita ma non ancora sul server.
   Un'attività ha ext_id 'run:<inizio>': rimandata due volte (rete lenta, due dispositivi) resta una sola.
   Se la stessa attività arriva anche da Garmin o altro, activity.js ne mostra una (clean). L'allenamento della scheda ha già
   Inizia e Termina in train.js: da qui ci si arriva, non se ne crea una copia. */
(() => {
  const A = window.ATTIVITA; if (!A) return;
  const $ = id => document.getElementById(id), T = A.catalog;
  const dc = () => window.DC || {}, cli = () => { const d = dc(); return !!(d.me && d.prof && d.prof.role === 'client'); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
  const RUN = 'act:run', END = 'act:end:', LONG = 5 * 3600; // oltre 5 ore è quasi sempre un «Termina» dimenticato
  const run = () => cli() && window.SAVE ? SAVE.get(RUN) : null;
  const ended = () => cli() && window.SAVE ? SAVE.find(END) : [];
  const secs = v => Math.max(0, (v.base || 0) + (v.on ? (Date.now() - v.on) / 1000 : 0));
  const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`; };
  const at = ms => { const d = new Date(ms), h = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); return ymd(d) === ymd(new Date()) ? 'alle ' + h : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) + ' alle ' + h; };
  const tOf = v => T[v.type] || T.altro, lab = t => t.k === 'forza' ? 'Palestra / pesi' : t.n, nm = v => v.type === 'altro' ? v.name || T.altro.n : lab(tOf(v)); // Tiziano la cerca come «palestra»

  /* ---------- comandi ---------- */
  function start(type, name) {
    if (!dc().me) { location.hash = '#messaggi'; return; }
    if (window.VIEWAS && VIEWAS.frame) return toast('Vista in sola lettura: può avviarla solo il cliente');
    if (!cli() || !window.SAVE) return;
    if (run()) { toast('Hai già un\'attività in corso: terminala prima'); return draw(); }
    const n = Date.now(); last = null;
    SAVE.put(RUN, { t0: n, on: n, base: 0, type: T[type] ? type : 'altro', name: name || '', at: n });
    if (!run()) return toast('Non partita: riprova'); // memoria del telefono non scrivibile
    draw(); toast(`${nm(run())}: partita ${at(n)}`);
  }
  function pause() {
    const v = run(); if (!v) return; const n = Date.now();
    if (v.on) { v.base = secs(v); v.on = null; v.p = n; } else { v.on = n; v.p = null; }
    v.at = n; SAVE.put(RUN, v); draw();
  }
  const rowOf = (v, end) => { const min = Math.max(1, Math.round(secs(v) / 60)), t = tOf(v);
    return { client_id: dc().me.id, day: ymd(new Date(v.t0)), start_at: new Date(v.t0).toISOString(), type: v.type, name: v.type === 'altro' ? v.name || t.n : t.n, min, source: 'manual', ext_id: 'run:' + v.t0,
      extra: { run: { end: new Date(end).toISOString(), pause: Math.max(0, Math.round((end - v.t0) / 1000 - secs(v))) }, kcalEst: A.kcalEst({ type: v.type, min }) } }; };
  function stop() {
    const v = run(); if (!v) return;
    if (secs(v) > LONG) { toast('Scrivi quanto è durata davvero'); return A.form({ type: v.type, name: v.name || '', start_at: new Date(v.t0).toISOString(), day: ymd(new Date(v.t0)), min: null, _run: v.t0 }); }
    if (secs(v) < 60 && !confirm('È partita da meno di un minuto. La salvo lo stesso?')) return;
    const row = rowOf(v, v.on ? Date.now() : v.p || Date.now());
    SAVE.put(END + v.t0, { row, at: Date.now() }); SAVE.drop(RUN); // prima la copia finita, poi via il cronometro: in mezzo non si perde nulla
    draw(); send();
  }
  function drop() { const v = run(); if (v && confirm(`Scartare ${nm(v)}? I ${clock(secs(v))} registrati non verranno salvati.`)) { SAVE.drop(RUN); draw(); } }

  /* ---------- invio: resta in coda finché il server non conferma ---------- */
  let sending = null, err = '', last = null;
  const send = () => sending || (sending = send1().catch(e => { err = (e && e.message) || 'rete'; }).then(() => { sending = null; draw(); }));
  async function send1() {
    const { sb, me } = dc(); if (!sb || !cli() || (window.VIEWAS && VIEWAS.frame)) return;
    for (const { n, v } of ended()) {
      const row = v.row; if (!row || row.client_id !== me.id) continue;
      const r = await sb.from('activities').upsert(row, { onConflict: 'client_id,source,ext_id', ignoreDuplicates: true }).select();
      if (r.error) { err = r.error.message || 'rete'; return; }
      let d = Array.isArray(r.data) ? r.data[0] : r.data;
      if (!d) { const q = await sb.from('activities').select('*').eq('client_id', me.id).eq('source', 'manual').eq('ext_id', row.ext_id); if (q.error) { err = q.error.message; return; } d = (q.data || [])[0]; } // c'era già: la risposta di prima si era persa
      if ((dc().me || {}).id !== me.id) return;
      err = ''; SAVE.drop(n); if (d) { last = d; A.put(d); if (!window.SEGNATO) toast('Attività salvata'); try { dispatchEvent(new CustomEvent('dc-activity', { detail: d })); } catch (e) {} }
    }
  }

  /* ---------- schermo ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
.atR{border:1.5px solid var(--line);border-radius:16px;padding:12px 14px;margin:0 0 14px;background:var(--bg);box-sizing:border-box;width:100%}
.atH{display:block;margin:0 0 10px;font-size:17px}.atR p{margin:10px 0 0;font-size:14px;color:var(--mut)}
.atG{display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:8px}
.atG button{display:flex;gap:8px;align-items:center;min-height:52px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:inherit;font:inherit;font-weight:700;padding:8px 12px;cursor:pointer;text-align:left}.atG button:hover{border-color:var(--blu)}.atG button span{font-size:22px;flex:none}
.atR.on{border-color:var(--blu)}.atN{display:flex;gap:10px;align-items:center}.atN>span{font-size:26px;flex:none}.atN div{flex:1;min-width:0}.atN b{display:block;overflow-wrap:anywhere}.atN small{display:block;color:var(--mut);font-size:13px}
.atC{font-size:30px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.1;flex:none}
.atB{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.atB button{flex:1 1 76px;min-height:48px;padding-left:8px;padding-right:8px}.atB .go{flex:1.4 1 104px}.atB .btn{justify-content:center;text-align:center}
</style>`);
  const FAV = ['camminata', 'forza', 'bici', 'corsa', 'cyclette'];
  function favs() { const c = {}; (A.list() || []).forEach(a => { if (T[a.type] && a.type !== 'altro' && a.type !== 'respirazione') c[a.type] = (c[a.type] || 0) + 1; });
    return [...new Set(['camminata', 'forza'].concat(Object.keys(c).sort((a, b) => c[b] - c[a]), FAV))].slice(0, 5); }
  // allenamento della scheda aperto adesso: il suo cronometro sta in train.js
  function session() { try { const pre = 'trDraft:' + dc().me.id + ':'; for (const k of Object.keys(localStorage)) { if (!k.startsWith(pre)) continue; const S = JSON.parse(localStorage.getItem(k) || 'null'); if (S && S.startedAt && !(window.trDraftStale && trDraftStale(S))) return { id: +k.slice(pre.length).split(':')[0], t: S.firstStartedAt || S.startedAt }; } } catch (e) {} return null; }
  function html(full) {
    const v = run(), E = ended(); let h = '';
    if (v) { const s = secs(v);
      h += `<section class="atR on" aria-label="Attività in corso"><div class="atN"><span aria-hidden="true">${tOf(v).e}</span><div><b>${esc(nm(v))} ${v.on ? 'in corso' : 'in pausa'}</b><small>Iniziata ${esc(at(v.t0))}</small></div><span class="atC" data-at-ck>${clock(s)}</span></div>
        ${s > LONG ? '<p>È aperta da molte ore. Se hai finito prima, tocca Termina e scrivi quanto è durata.</p>' : ''}
        <div class="atB"><button type="button" class="btn go" data-at="stop">■ Termina</button><button type="button" class="btn ghost" data-at="pause">${v.on ? 'Pausa' : '▶ Riprendi'}</button><button type="button" class="btn ghost" data-at="drop">Scarta</button></div></section>`; }
    if (E.length) h += `<section class="atR" role="status"><div class="atN"><div>${E.map(x => `<b>${esc(A.title(x.v.row))}</b>`).join('')}<small>${sending ? 'La salvo…' : navigator.onLine === false || /fetch|network|rete|load failed/i.test(err) ? 'Conservata nel telefono: si salva da sola appena torna la rete.' : 'Non ancora salvata' + (err ? ': ' + esc(err) : '') + '. Resta qui finché non parte.'}</small></div>${sending ? '' : '<button type="button" class="btn ghost" data-at="send">Riprova</button>'}</div></section>`;
    else if (last && !v) h += `<section class="atR" role="status"><div class="atN"><span aria-hidden="true">✓</span><div><b>${esc(A.title(last))} salvata</b><small>${esc(A.when(last))}. Il coach la vede.</small></div></div><div class="atB"><button type="button" class="btn ghost" data-at="more">Aggiungi dettagli</button><button type="button" class="btn ghost" data-at="ok">Va bene così</button></div></section>`;
    if (full && !v) { const S = session();
      h += `<section class="atR" aria-label="Inizia un'attività"><b class="atH" role="heading" aria-level="2">Inizia adesso</b><div class="atG">${favs().map(k => `<button type="button" data-at-go="${k}"><span aria-hidden="true">${T[k].e}</span>${esc(lab(T[k]))}</button>`).join('')}<button type="button" data-at="pick"><span aria-hidden="true">▶</span>Altra attività</button></div>
        <p>${S ? `Hai un allenamento della scheda in corso, iniziato ${esc(at(S.t))}. <button type="button" class="btn ghost" data-at-ses="${S.id}">Torna alla scheda</button>` : 'Tocca quando parti, poi Termina quando hai finito. Per la scheda del coach usa <a href="#allenamento">Inizia allenamento</a>.'}</p></section>`; }
    return h;
  }
  const HOST = [['atGoA', () => document.querySelector('#atvBox .atvTop'), 'beforebegin', true], ['atGoT', () => $('atvTrIn'), 'afterend', false], ['atGoO', () => document.querySelector('#v-oggi p.sub'), 'afterend', false]];
  function draw() {
    HOST.forEach(([id, near, pos, full]) => { let b = $(id); const p = near(), h = p && cli() ? html(full) : '';
      if (!h) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('div'); b.id = id; b.dataset.ptKeep = ''; p.insertAdjacentElement(pos, b); }
      if (b._h !== h.replace(/data-at-ck>[^<]*/, '')) { b.innerHTML = h; b._h = h.replace(/data-at-ck>[^<]*/, ''); } });
    const v = run(); clearInterval(draw.t); if (v && v.on) draw.t = setInterval(tick, 1000);
  }
  function tick() { if (document.hidden) return; const v = run(); if (!v) { clearInterval(draw.t); return draw(); } const s = clock(secs(v)); document.querySelectorAll('[data-at-ck]').forEach(e => { e.textContent = s; }); }

  function pick() {
    const o = document.createElement('div'); o.className = 'atvO'; o.dataset.keepOpen = '1'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Che attività inizi?');
    const list = q => { q = q.toLowerCase().trim(); const L = Object.values(T).filter(t => t.k !== 'altro' && (!q || (lab(t) + ' ' + t.k + ' ' + t.cat).toLowerCase().includes(q)));
      return L.map(t => `<button type="button" data-at-go="${t.k}"><span aria-hidden="true">${t.e}</span>${esc(lab(t))}</button>`).join('') + (q ? `<button type="button" data-at-go="altro" data-nm="${esc(q[0].toUpperCase() + q.slice(1))}"><span aria-hidden="true">✨</span>Inizia «${esc(q)}»</button>` : ''); };
    o.innerHTML = `<div class="atvF" data-nolive><h2>Che attività inizi?</h2><label>Cerca o scrivi il nome<input data-at-q placeholder="es. palestra, padel, spesa a piedi" autocomplete="off" maxlength="80"></label><div class="atvTl" style="max-height:52dvh">${list('')}</div><div class="ac"><button type="button" class="btn ghost" data-at-x>Annulla</button></div></div>`;
    const close = () => { o.remove(); removeEventListener('keydown', k); }, k = e => { if (e.key === 'Escape') close(); }; addEventListener('keydown', k);
    o.addEventListener('input', e => { if (e.target.matches('[data-at-q]')) o.querySelector('.atvTl').innerHTML = list(e.target.value); });
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-at-x],[data-at-go]')) close(); }); // il tocco su un'attività arriva anche al gestore qui sotto, che la avvia
    document.body.appendChild(o);
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-at-go]'); if (g) return start(g.dataset.atGo, g.dataset.nm);
    const s = e.target.closest('[data-at-ses]'); if (s) return window.trainOpenClient ? trainOpenClient(+s.dataset.atSes) : (location.hash = '#allenamento');
    const b = e.target.closest('[data-at]'); if (!b) return; const k = b.dataset.at;
    if (k === 'stop') stop(); else if (k === 'pause') pause(); else if (k === 'drop') drop(); else if (k === 'pick') run() ? toast('Hai già un\'attività in corso: terminala prima') : pick();
    else if (k === 'send') { send(); draw(); } else if (k === 'ok') { last = null; draw(); } else if (k === 'more') { const a = last; last = null; draw(); A.open(a.id); }
  });
  addEventListener('dc-live', e => { if (e.detail.keys.some(k => /^live:[^:]*:act:(run|end)/.test(k))) { draw(); if (ended().length) send(); } });
  const wake = () => { draw(); if (ended().length) send(); };
  addEventListener('online', wake); addEventListener('hashchange', () => setTimeout(draw, 0)); addEventListener('dc-auth', () => { last = null; err = ''; setTimeout(wake, 0); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  // «Annulla» o Elimina sull'attività appena salvata: la riga di conferma non deve restare
  addEventListener('dc-atv', () => { if (last && !(A.list() || []).some(a => a.id === last.id)) last = null; draw(); });
  window.ACTTIMER = { draw, start, stop, running: run, closeForm: () => { if (window.SAVE) SAVE.drop(RUN); draw(); } };
  wake();
})();
