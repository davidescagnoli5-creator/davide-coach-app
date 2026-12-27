/* «Segnato oggi» (Davide 24/12, consulenza con Tiziano: «inserendo alcune cose non riesce a notare se sono state segnate»).
   Per ogni cliente, tutto quello che inserisce si vede subito:
   - una conferma in alto a ogni salvataggio riuscito («✓ Segnato alle 12:32 · Acqua +250 ml · oggi 1,25 l di 2 l») con Annulla/Vedi;
   - in Oggi il riquadro «Segnato oggi»: totali della giornata ed elenco con l'orario, con Modifica e Togli, e i 13 giorni prima;
   - il riquadrino «Segnato oggi» in «La tua situazione».
   Non scrive tabelle nuove: legge quelle che ci sono. La conferma parte dall'evento 'dc-rest-written' di perf.js (scrittura accettata dal
   server), quindi vale anche per le schermate che non conoscono questo file. Una sezione nuova si aggiunge in WHAT e in SRC. */
(() => {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const back = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return ymd(d); };
  const hm = t => { const d = new Date(t); return isNaN(d) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const nf = (v, d = 0) => Number(v).toLocaleString('it-IT', { maximumFractionDigits: d });
  const litri = ml => nf(ml / 1000, 2) + ' l';
  const isCli = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role !== 'pro'); };
  const ro = () => !!(window.VIEWAS && VIEWAS.frame);
  const showK = () => { try { const P = window.NUTRI && NUTRI.plan && NUTRI.plan(); return !(P && P.show_kcal === false); } catch (e) { return true; } }; // il coach può nascondere le calorie
  const DAYS = 14;

  const st = document.createElement('style');
  st.textContent = `.sgB h2{margin:0 0 4px}.sgN{display:flex;align-items:center;gap:8px;margin:4px 0 8px}.sgN b{flex:1;text-align:center}.sgN b::first-letter{text-transform:uppercase}
.sgB button,.sgB a.sgA{border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;min-height:38px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center}
.sgB button:disabled{opacity:.35;cursor:default}.sgN button{min-width:44px;font-size:18px}
.sgT{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.sgT span{border-radius:12px;background:var(--ice,#e8f3fb);padding:6px 10px;font-size:14px}
.sgB .sgL{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;justify-items:stretch}.sgB .sgI{display:flex;width:100%;max-width:none;margin:0;box-sizing:border-box;gap:8px;justify-content:flex-start;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:12px;padding:8px 10px}
.sgI .i{font-size:20px;flex:none}.sgI .g{flex:1 1 96px;min-width:0;overflow-wrap:anywhere}.sgI .g b{display:block}.sgI .g small{color:var(--mut);display:block;font-size:13px}
.sgI time{font-weight:700;font-variant-numeric:tabular-nums;flex:none}.sgI .x{display:flex;gap:6px;flex-wrap:wrap}.sgB .sgI .x button,.sgB .sgI .x a{padding:6px 10px}.sgI.new{border-color:var(--blu);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu) 35%,transparent)}
.sgF{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#sgOk{position:fixed;left:50%;transform:translateX(-50%);z-index:95;width:min(94vw,520px);box-sizing:border-box;display:flex;gap:10px;align-items:center;background:var(--bg,#fff);color:var(--tx-body,var(--ink,#111));border:2px solid #1b8a4b;border-radius:16px;padding:10px 12px;box-shadow:0 10px 34px rgba(0,0,0,.28)}
#sgOk[hidden]{display:none}#sgOk .v{flex:none;width:30px;height:30px;border-radius:50%;background:#1b8a4b;color:#fff;display:grid;place-items:center;font-weight:800}
#sgOk .g{flex:1;min-width:0;overflow-wrap:anywhere}#sgOk b{display:block;font-size:15px}#sgOk small{display:block;font-size:13px;opacity:.8}
#sgOk button{flex:none;border:1px solid var(--line);background:transparent;color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;font-weight:700;min-height:38px;cursor:pointer}`;
  document.head.appendChild(st);

  /* ---------------- cosa legge ---------------- */
  const ANG = { fronte: 'Fronte', lato: 'Lato', lato_sinistro: 'Lato sinistro', lato_destro: 'Lato destro', retro: 'Retro', posa: 'Posa' };
  const defs = () => { try { const c = window.PROGRESSI && PROGRESSI.core; return (c && [].concat(c.BODY || [], c.LAB || [], c.ACT || [])) || []; } catch (e) { return []; } };
  function misure(m) {
    m = m || {}; const D = defs(), out = [];
    if (m.weight != null) out.push(`Peso ${nf(m.weight, 1)} kg`); if (m.fat != null) out.push(`Massa grassa ${nf(m.fat, 1)}%`);
    let n = 0; Object.keys(m).forEach(k => { if (k === 'weight' || k === 'fat') return; const v = m[k];
      if (v && typeof v === 'object') { n += Array.isArray(v) ? v.length : Object.keys(v).length; return; }
      const d = D.find(x => x[0] === k); if (d && out.length < 4) out.push(`${d[1]} ${nf(v, 1)}${d[2] ? ' ' + d[2] : ''}`); else n++; });
    if (n) out.push(out.length ? `altre ${n} misure` : `${n} ${n === 1 ? 'misura' : 'misure'}`); return out.join(' · ') || 'Misurazione';
  }
  const daySt = d => new Date(d + 'T00:00:00').toISOString();
  // k: chiave, t: tabella, q: lettura degli ultimi 14 giorni, f: riga → voce { day, at, i, t, sub, … }
  const SRC = [
    { k: 'rem', t: 'client_reminder_log', q: (sb, id, d) => sb.from('client_reminder_log').select('id,reminder_id,day,slot,status,amount_ml,at').eq('user_id', id).eq('status', 'done').gte('day', d),
      f: r => { const R = window.REMIND && REMIND.of ? REMIND.of(r.reminder_id) : null, m = /^man:(\d+)/.exec(r.slot || ''), at = m ? +m[1] : r.at;
        return r.amount_ml ? { k: 'water', at, i: '💧', t: `Acqua ${nf(r.amount_ml)} ml`, ml: +r.amount_ml, ed: 1, del: 1 } : { k: 'supp', at, i: R && R.kind === 'custom' ? '✅' : '💊', t: (R && (R.label || (R.kind === 'supp' ? 'Integratori' : 'Promemoria'))) || 'Promemoria', sub: `Segnato come fatto${m ? '' : ' · promemoria delle ' + r.slot}`, del: 1 }; } },
    { k: 'food', t: 'food_diary', q: (sb, id, d) => sb.from('food_diary').select('id,day,meal,kind,name,grams,kcal,created_at').eq('client_id', id).gte('day', d).order('created_at').limit(400),
      f: r => ({ at: r.created_at, i: '🍽️', t: r.meal || 'Pasto', meal: r.meal, kc: +r.kcal || 0, sub: [r.name, r.grams ? nf(r.grams) + ' g' : '', showK() && +r.kcal ? nf(r.kcal) + ' kcal' : ''].filter(Boolean).join(' · '), ed: 1 }) },
    { k: 'prog', t: 'progress_entries', q: (sb, id, d) => sb.from('progress_entries').select('id,day,metrics,source,updated_at').eq('client_id', id).eq('source', 'manual').gte('day', d),
      f: r => ({ at: r.updated_at, i: '⚖️', t: 'Misurazione', sub: misure(r.metrics), ed: 1 }) },
    { k: 'wk', t: 'workout_logs', q: (sb, id, d) => sb.from('workout_logs').select('id,name,done_at').eq('client_id', id).gte('done_at', daySt(d)),
      f: r => ({ day: ymd(new Date(r.done_at)), at: r.done_at, i: '🏋️', t: 'Allenamento completato', sub: r.name || '', go: 1 }) },
    { k: 'form', t: 'form_assign', q: (sb, id, d) => sb.from('form_assign').select('id,title,period_key,status,done_at').eq('client_id', id).eq('status', 'done').gte('done_at', daySt(d)),
      f: r => ({ day: ymd(new Date(r.done_at)), at: r.done_at, i: '📝', t: r.period_key ? 'Check-in inviato' : 'Questionario inviato', sub: r.title || '', per: r.period_key, go: 1 }) },
    { k: 'foto', t: 'progress_photos', q: (sb, id, d) => sb.from('progress_photos').select('id,angle,taken_on,created_at').eq('client_id', id).gte('taken_on', d),
      f: r => ({ day: r.taken_on, at: r.created_at, i: '📸', t: 'Foto progressi', sub: ANG[r.angle] || '', go: 1 }) },
    { k: 'circ', t: 'circ_entries', q: (sb, id, d) => sb.from('circ_entries').select('id,kind,day,by_pro,created_at').eq('client_id', id).eq('kind', 'quest').eq('by_pro', false).gte('day', d),
      f: r => ({ at: r.created_at, i: '🌙', t: 'Ritmo sonno-veglia', sub: 'Domande compilate', go: 1 }) }
  ];
  let D = {}, off = 0, open = false, uid = null, ask = '', askT = 0, hot = '', hotT = 0, seq = 0;
  async function load(only) {
    const { sb, me } = dc(); if (!isCli()) return;
    const id = me.id, from = back(DAYS - 1);
    await Promise.all(SRC.filter(s => !only || s.t === only).map(async s => {
      const n = s.n = ++seq; try { const r = await s.q(sb, id, from); if (r && !r.error && s.n === n && uid === id) D[s.k] = r.data || []; } catch (e) {} // errore di rete: resta l'ultimo elenco
    }));
    if (uid === id) draw();
  }
  function items(day) {
    const L = [];
    SRC.forEach(s => (D[s.k] || []).forEach(r => { try { const v = Object.assign({ day: String(r.day || '').slice(0, 10), s: s.k, k: s.k, id: r.id, row: r }, s.f(r)); if (v.day === day) L.push(v); } catch (e) {} }));
    if (window.ATTIVITA && ATTIVITA.of) ATTIVITA.of(day).forEach(a => L.push({ day, s: 'act', k: 'act', id: a.id, at: a.at, i: a.i, t: a.t, sub: a.sub, min: a.min, ed: !a.det, go: a.det, del: a.manual, tmp: /^tmp/.test(String(a.id)) }));
    return L.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
  }
  const water = L => L.reduce((s, x) => s + (x.ml || 0), 0);
  function totals(L, day) {
    const T = [], w = water(L), g = window.REMIND && REMIND.goal ? REMIND.goal() : 0, A = L.filter(x => x.k === 'act'), F = L.filter(x => x.k === 'food'), m = A.reduce((s, x) => s + (+x.min || 0), 0);
    if (w) T.push(`💧 <b>${litri(w)}</b>${g ? ' di ' + litri(g) : ''}`);
    if (A.length) T.push(`🏃 <b>${A.length}</b> attività${m ? ' · ' + dur(m) : ''}`);
    if (F.length) { const n = new Set(F.map(x => x.meal)).size, kc = F.reduce((s, x) => s + x.kc, 0); T.push(`🍽️ <b>${n}</b> ${n === 1 ? 'pasto' : 'pasti'}${showK() && kc ? ' · ' + nf(kc) + ' kcal' : ''}`); }
    return T;
  }
  const dur = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ' ' + m % 60 + ' min' : ''}` : m + ' min'; };
  const dayName = n => n === 0 ? 'oggi' : n === 1 ? 'ieri' : new Date(back(n) + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

  /* ---------------- riquadro in Oggi ---------------- */
  function html() {
    const day = back(off), L = items(day), T = totals(L, day), vis = open ? L : L.slice(0, 6);
    const row = x => { const id = x.s + ':' + x.id, late = x.at && ymd(new Date(x.at)) !== x.day;
      const b = ro() || x.tmp ? '' : [x.ed ? `<button type="button" data-sg="ed" data-id="${esc(id)}">Modifica</button>` : '', x.go ? `<button type="button" data-sg="ed" data-id="${esc(id)}">Apri</button>` : '', x.del ? `<button type="button" data-sg="del" data-id="${esc(id)}">${ask === id ? 'Tocca ancora per togliere' : 'Togli'}</button>` : ''].join('');
      return `<div class="sgI ${hot === id ? 'new' : ''}" data-row="${esc(id)}"><time>${late ? '–' : esc(hm(x.at)) || '–'}</time><span class="i" aria-hidden="true">${x.i}</span><span class="g"><b>${esc(x.t)}</b>${x.sub || late ? `<small>${esc([x.sub, late && x.k !== 'act' ? 'inserito il ' + new Date(x.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + ' alle ' + hm(x.at) : ''].filter(Boolean).join(' · '))}</small>` : ''}</span>${b ? `<span class="x">${b}</span>` : ''}</div>`; };
    return `<h2>Segnato ${off ? '' : 'oggi'}</h2><p class="note" style="margin:0">Tutto quello che inserisci, con l'orario. Lo vede anche il tuo coach.</p>
      <div class="sgN"><button type="button" data-sg="prev" aria-label="Giorno prima" ${off >= DAYS - 1 ? 'disabled' : ''}>‹</button><b>${esc(dayName(off))}</b><button type="button" data-sg="next" aria-label="Giorno dopo" ${off ? '' : 'disabled'}>›</button></div>
      ${T.length ? `<div class="sgT">${T.map(t => `<span>${t}</span>`).join('')}</div>` : ''}
      <div class="sgL">${L.length ? vis.map(row).join('') : `<p class="note" style="margin:0">${off ? 'Niente di segnato in questo giorno.' : 'Ancora niente oggi: appena segni qualcosa lo trovi qui.'}</p>`}</div>
      ${L.length > 6 ? `<div class="sgF"><button type="button" data-sg="more">${open ? 'Mostra meno' : `Mostra tutto (${L.length})`}</button></div>` : ''}
      ${off || ro() ? '' : `<div class="sgF">${window.REMIND && REMIND.drink ? '<button type="button" data-sg="water">+ Acqua</button>' : ''}${window.ATTIVITA ? '<button type="button" data-atv-new="">+ Attività</button>' : ''}<button type="button" data-sg="food">+ Pasto</button>${window.PROGRESSI ? '<button type="button" data-sg="prog">+ Peso e misure</button>' : ''}</div>`}`;
  }
  function draw() {
    const v = document.getElementById('v-oggi'); let b = document.getElementById('sgBox');
    if (!isCli() || !v) { if (b) b.hidden = true; return; }
    if (!b) { b = document.createElement('div'); b.id = 'sgBox'; b.className = 'c sgB'; b.dataset.nosearch = ''; b.dataset.ptKeep = '1'; b.dataset.sec = 'segnato'; b.dataset.secL = 'Segnato oggi'; b.style.margin = '0 0 18px'; }
    const rm = document.getElementById('rmBox'), a = rm && rm.parentNode ? rm : document.getElementById('cmpBox') || v.querySelector('.hero.hmIn') || document.getElementById('hmBox');
    if (!b.parentNode) { if (a && a.parentNode) a.after(b); else v.appendChild(b); b._a = a; }
    else if (rm && b._a !== rm && rm.parentNode === b.parentNode) { rm.after(b); b._a = rm; } // il riquadro acqua arriva dopo: una volta sola, poi vale l'ordine scelto in Personalizza
    b.hidden = false; const h = html(); if (b._h !== h) { b._h = h; b.innerHTML = h; if (window.FOLD) FOLD.scan(); } tile();
  }
  function tile() {
    const g = document.querySelector('#hmBox .hm-g'); if (!g || !isCli()) return; let t = g.querySelector('[data-sgtile]');
    if (!t) { t = document.createElement('a'); t.href = '#oggi'; t.className = 'hm-t'; t.dataset.sgtile = '1'; t.setAttribute('role', 'button'); g.insertBefore(t, g.querySelector('[data-rmtile]') ? g.querySelector('[data-rmtile]').nextSibling : g.children[2] || null); }
    const L = items(back(0)), x = L[0], h = `<span class="i">🗒️</span><b>Segnato oggi</b><small>${L.length ? `${L.length} ${L.length === 1 ? 'voce' : 'voci'} · ultima ${esc(hm(x.at))} ${esc(x.t)}` : 'Ancora niente: qui vedi quello che inserisci'}</small>`;
    if (t.innerHTML !== h) t.innerHTML = h;
  }
  function show() { // porta al riquadro, aperto anche se era stato richiuso
    const go = n => { const b = document.getElementById('sgBox'), v = document.getElementById('v-oggi');
      if (!b || !v || !v.classList.contains('on')) { if (n < 25) setTimeout(() => go(n + 1), 120); return; }
      if (b.classList.contains('folded')) { const h = b.querySelector('h2'); if (h) h.click(); }
      const r = hot && [...b.querySelectorAll('[data-row]')].find(x => x.dataset.row === hot); (r || b).scrollIntoView({ behavior: 'smooth', block: r ? 'center' : 'start' }); };
    off = 0; draw(); if (!/^#oggi/.test(location.hash)) location.hash = '#oggi'; go(0);
  }

  /* ---------------- azioni ---------------- */
  const find = id => items(back(off)).concat(items(back(0))).find(x => x.s + ':' + x.id === id);
  function edit(x) {
    if (x.k === 'water') return REMIND.edit(x.row);
    if (x.k === 'act') return ATTIVITA.open(x.id);
    if (x.k === 'food') { location.hash = '#nutrizione'; return setTimeout(() => { const b = document.querySelector('#nSeg button[data-n="dia"]'); if (b) b.click(); if (window.DIARY && DIARY.openDay) DIARY.openDay(x.day); }, 150); }
    if (x.k === 'prog') { location.hash = '#progressi'; let n = 0; const t = setInterval(() => { const b = document.querySelector(`#v-progressi [data-pged][data-pgday="${x.day}"]`); if (b) b.click(); if (b || ++n > 40) clearInterval(t); }, 150); return; }
    if (x.k === 'wk') { try { sessionStorage.setItem('trOpenLog', x.id); } catch (e) {} location.hash = '#allenamento'; return setTimeout(() => dispatchEvent(new CustomEvent('dc-trfocus')), 60); }
    location.hash = x.k === 'form' ? (x.per ? '#checkin' : '#anamnesi') : x.k === 'foto' ? '#foto' : '#progressi';
  }
  async function remove(x) {
    if (x.k === 'act') await ATTIVITA.remove(x.id); else if (x.s === 'rem') await REMIND.undo(x.row);
    draw();
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-sgtile]')) { e.preventDefault(); hot = ''; return show(); }
    const b = e.target.closest('#sgBox [data-sg]'); if (!b || b.disabled) return; const a = b.dataset.sg;
    if (a === 'prev' || a === 'next') { off = Math.max(0, Math.min(DAYS - 1, off + (a === 'prev' ? 1 : -1))); open = false; ask = ''; return draw(); }
    if (a === 'more') { open = !open; return draw(); }
    if (a === 'water') return REMIND.drink();
    if (a === 'prog') return PROGRESSI.openNew ? PROGRESSI.openNew() : void (location.hash = '#progressi');
    if (a === 'food') { location.hash = '#nutrizione'; return setTimeout(() => { const n = document.querySelector('#nSeg button[data-n="dia"]'); if (n) n.click(); }, 150); }
    const x = find(b.dataset.id); if (!x || ro()) return;
    if (a === 'ed') return edit(x);
    if (a === 'del') { if (ask !== b.dataset.id) { ask = b.dataset.id; clearTimeout(askT); askT = setTimeout(() => { ask = ''; draw(); }, 4000); return draw(); } ask = ''; clearTimeout(askT); remove(x); }
  });

  /* ---------------- conferma a ogni salvataggio ---------------- */
  let okT = 0, okId = 0;
  function ok(t, sub, o = {}) {
    let b = document.getElementById('sgOk'); if (!b) { b = document.createElement('div'); b.id = 'sgOk'; b.setAttribute('role', 'status'); b.dataset.nosearch = ''; document.body.appendChild(b); }
    const top = document.getElementById('mobTop'), r = top && top.offsetParent !== null || top && getComputedStyle(top).position === 'fixed' ? top.getBoundingClientRect() : null;
    b.style.top = (r && r.height && r.bottom > 0 ? Math.round(r.bottom) + 8 : 14) + 'px';
    b.innerHTML = `<span class="v" aria-hidden="true">✓</span><span class="g"><b>${esc(t)}</b><small></small></span>${o.undo ? '<button type="button" data-ok="undo">Annulla</button>' : ''}<button type="button" data-ok="see">Vedi</button>`;
    const id = ++okId, set = s => { if (id === okId) b.querySelector('small').textContent = `Segnato alle ${hm(Date.now())}${s ? ' · ' + s : ''}`; }; set(sub);
    b.hidden = false; clearTimeout(okT); okT = setTimeout(() => { b.hidden = true; }, 6500);
    b.onclick = e => { const x = e.target.closest('[data-ok]'); if (!x) return; b.hidden = true; if (x.dataset.ok === 'undo') o.undo(); else (o.see || show)(); };
    return set;
  }
  const oggi = k => { const L = items(back(0)); if (k === 'act') { const A = L.filter(x => x.k === 'act'), m = A.reduce((s, x) => s + (+x.min || 0), 0); return A.length ? `oggi ${A.length} attività${m ? ', ' + dur(m) : ''}` : ''; }
    if (k === 'food') { const F = L.filter(x => x.k === 'food'), kc = F.reduce((s, x) => s + x.kc, 0); return F.length ? `oggi ${F.length} ${F.length === 1 ? 'voce' : 'voci'} nel diario${showK() && kc ? ', ' + nf(kc) + ' kcal' : ''}` : ''; } return ''; };
  // tabella → { t: titolo, sub, undo }. b = riga inviata, r = riga salvata (se il server la restituisce), m = metodo
  const WHAT = {
    client_reminder_log: (b, r) => b.status !== 'done' ? null : b.amount_ml ? { t: `Acqua: ${nf(b.amount_ml)} ml`, sub: () => { if (b.day && b.slot && window.REMOCC && b.day < REMOCC.today()) return 'per ' + REMOCC.when(b.day, b.slot); const T = window.REMIND && REMIND.tot ? REMIND.tot() : null; return T ? `oggi ${litri(T.ml)} di ${litri(T.goal)}` : ''; }, undo: r && r.id ? () => REMIND.undo(r) : null }
      : { t: `${((window.REMIND && REMIND.of && REMIND.of(b.reminder_id)) || {}).label || 'Promemoria'}: fatto`, undo: r && r.id ? () => REMIND.undo(r) : null },
    activities: (b, r, m) => b.hidden ? null : { t: `${m === 'PATCH' ? 'Attività aggiornata: ' : ''}${(window.ATTIVITA && ATTIVITA.title ? ATTIVITA.title(b) : b.name) || 'Attività'}`, sub: () => b.day && b.day !== back(0) ? 'per il ' + new Date(b.day + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : oggi('act'), undo: m === 'POST' && r && r.id ? () => ATTIVITA.remove(r.id) : null, id: r && 'act:' + r.id },
    food_diary: (b, r, m) => ({ t: m === 'PATCH' ? 'Diario aggiornato' : `${b.meal || 'Pasto'}: ${b.name || 'segnato'}`.slice(0, 90), sub: () => oggi('food') }),
    progress_entries: b => ({ t: misure(b.metrics) }),
    progress_photos: b => b.path ? { t: `Foto progressi${ANG[b.angle] ? ' · ' + ANG[b.angle] : ''}` } : null,
    form_assign: b => b.status === 'done' ? { t: 'Inviato al coach' + (b.title ? ': ' + b.title : '') } : null,
    circ_entries: b => b.kind === 'quest' && !b.by_pro ? { t: 'Ritmo sonno-veglia' } : null
  };
  addEventListener('dc-rest-written', async e => {
    const d = e.detail || {}, s = SRC.find(x => x.t === d.table); if (!isCli() || ro() || !(s || d.table === 'activities')) return;
    let b = null, r = null; try { b = JSON.parse(d.body || 'null'); } catch (x) {}
    try { r = JSON.parse(await d.res.text() || 'null'); if (Array.isArray(r)) r = r[0] || null; } catch (x) {}
    const w = d.method !== 'DELETE' && b && !Array.isArray(b) && WHAT[d.table] && WHAT[d.table](b, r, d.method); // le liste sono sincronizzazioni automatiche: niente conferma
    let set = null;
    if (w) { hot = w.id || (s && r && r.id ? s.k + ':' + r.id : ''); clearTimeout(hotT); hotT = setTimeout(() => { hot = ''; draw(); }, 9000); set = ok(w.t, w.sub ? w.sub() : '', w); }
    if (s) await load(d.table); else { await new Promise(x => setTimeout(x, 60)); draw(); }
    if (set && w.sub) set(w.sub());
  });

  const onOggi = () => location.hash === '' || /^#oggi/.test(location.hash);
  addEventListener('dc-auth', () => { const { me } = dc(), id = me ? me.id : null; if (id !== uid) { D = {}; off = 0; uid = id; const k = document.getElementById('sgOk'); if (k) k.hidden = true; } draw(); if (isCli()) load(); });
  addEventListener('hashchange', () => { if (onOggi() && isCli()) { off = 0; ask = ''; draw(); load(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && onOggi() && isCli()) load(); });
  if (dc().me) { uid = dc().me.id; draw(); load(); }
  window.SEGNATO = { draw, tile, show, ok, items };
})();
