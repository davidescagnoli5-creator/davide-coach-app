/* r223 — Tasto «Apri» dentro i messaggi che annunciano qualcosa (Davide 19/12).
   Quando il coach (o un invio automatico) scrive al cliente «ti ho preparato il piano alimentare», «il tuo profilo circadiano
   è pronto nel tuo Profilo», «ti ho inviato il questionario…», sotto il testo della bolla compare un tasto che apre proprio
   quella cosa, senza cercarla nel menu. Il testo del messaggio non cambia: il tasto si ricava
     1) da file_type 'plan/<tipi>' (messaggio unico all'invio dei piani, planmsg.js) e dal suo file_name (ids del programma);
     2) dalle frasi fisse dei messaggi automatici dell'app (anche quelli già inviati: nessuna modifica al database).
   Cliente: apre la sezione e l'elemento (programma appena inviato, questionario, riquadro del profilo).
   Coach: lo stesso tasto apre la scheda di quel cliente sulla tab giusta (o lo screening con l'esito).
   window.MSGLINK: of(m) → [{k, v, l}], html(m), go(k, v, m). Usato da chat.js (Messaggi) e fchat.js (chat in finestra). */
(function () {
  if (typeof window === 'undefined' || window.MSGLINK) return;
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const go = h => { if (location.hash !== '#' + h) location.hash = '#' + h; };

  // etichette: cliente / coach (sul coach si apre la scheda del cliente)
  const T = {
    wk: ['🏋️', 'Apri l\'allenamento', 'Allenamento del cliente'],
    meal: ['🍽️', 'Apri il piano alimentare', 'Piano alimentare del cliente'],
    supp: ['💊', 'Apri l\'integrazione', 'Integrazione del cliente'],
    form: ['📝', 'Apri il questionario', 'Apri il questionario'],
    fcirc: ['🌙', 'Compila lo screening', 'Apri lo screening circadiano'],
    ffood: ['🥗', 'Compila lo screening', 'Apri lo screening alimentare'],
    circ: ['🌙', 'Apri il profilo circadiano', 'Apri l\'esito circadiano'],
    food: ['🥗', 'Apri il profilo alimentare', 'Apri l\'esito alimentare'],
    rcirc: ['🌙', 'Apri le domande', 'Ritmo circadiano del cliente'],
    atp: ['🚴', 'Apri il programma di attività', 'Attività guidate del cliente'],
    trip: ['🧳', 'Apri il viaggio', 'Viaggi del cliente'],
    dev: ['⌚', 'Apri Dispositivi', 'Dispositivi del cliente'],
    profilo: ['👤', 'Apri il Profilo', 'Riepilogo del cliente'],
    agenda: ['📅', 'Apri Appuntamenti', 'Apri Appuntamenti'],
    community: ['👥', 'Apri la community', 'Apri la community']
  };

  /* ---------- da messaggio a destinazioni ---------- */
  const namesOf = m => { try { const o = JSON.parse(m && m.file_name || 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  function of(m) {
    if (!m || m.pending || m.kind === 'audio' || m.kind === 'file') return [];
    if (m.pro_id && m.sender && m.sender !== m.pro_id) return []; // solo i messaggi del coach (o dell'AI del coach) al cliente
    const out = [], add = (k, v) => { if (!out.some(x => x.k === k) && out.length < 3) out.push({ k, v: v == null ? '' : String(v) }); };
    if (/^re\//.test(String(m.file_type || ''))) return []; // risposta a un'attività: ha già la sua citazione (quote)
    const pm = /^plan\/(.*)$/.exec(String(m.file_type || ''));
    if (pm) { const NM = namesOf(m); ['wk', 'meal', 'supp', 'atp'].filter(k => pm[1].split(',').includes(k)).forEach(k => add(k, NM[k] ? '«' + NM[k] + '»' : '')); return out; }
    const b = String(m.body || '').replace(/\*\*/g, ''); if (!b) return out;
    // esiti degli screening, nel Profilo del cliente
    if (/(ritmo sonno-veglia|ritmo circadiano)[^]*nel tuo Profilo/i.test(b) && /(pronto|aggiornato)/i.test(b)) add('circ');
    if (/profilo alimentare[^]*(nel tuo Profilo|è pronto)/i.test(b) && /(pronto|aggiornato|analizzato)/i.test(b) && !/screening del profilo alimentare/i.test(b)) add('food');
    // screening e questionari da compilare
    if (/screening circadiano[^]*Anamnesi e questionari/i.test(b)) add('fcirc');
    if (/screening del profilo alimentare[^]*Anamnesi e questionari/i.test(b)) add('ffood');
    let q = /Ti ho inviato «([^»]{1,200})»\.?\s*Lo trovi nella sezione Questionari/i.exec(b); if (q) add('form', q[1]);
    if (/Progressi\s*(→|->|›|>)\s*Ritmo circadiano/i.test(b)) add('rcirc');
    // piani
    if (/(trovi|trovarl[aoie]) in Allenamento|Lo trovi in Allenamento/i.test(b)) { q = /scheda «([^»]{1,200})»|programma «([^»]{1,200})»/i.exec(b); add('wk', q ? '«' + (q[1] || q[2]) + '»' : ''); }
    if (/trovi in Nutrizione/i.test(b)) add('meal');
    if (/trovi nella sezione Integrazione/i.test(b)) add('supp');
    if (/viaggio «[^»]{1,200}»[^]*nella sezione Viaggi/i.test(b)) add('trip');
    // altro: community, dispositivi e profilo (benvenuto), appuntamenti e calendario
    if (/Ti ho dato l'accesso a «[^»]*» nella community/i.test(b)) add('community');
    if (/(Apri|Vai in|nella) (la )?sezione "?Dispositivi"?/i.test(b)) add('dev');
    if (/Poi apri la sezione "?Profilo"?/i.test(b)) add('profilo');
    if (/Vai in Appuntamenti|nella sezione Appuntamenti/i.test(b)) add('agenda');
    return out;
  }
  function label(x) { const t = T[x.k]; if (!t) return ''; const pro = isPro();
    if (!pro && x.v && (x.k === 'wk' || x.k === 'meal' || x.k === 'supp' || x.k === 'atp')) return t[0] + ' Apri ' + x.v;
    return t[0] + ' ' + (pro ? t[2] : t[1]); }
  function html(m) {
    const L = of(m); if (!L.length) return '';
    return `<div class="mlkW" data-nocopy>${L.map(x => `<button type="button" class="mlkB" data-mlk="${esc(x.k)}" data-mlv="${esc(x.v)}" data-mlm="${esc(m.id)}" data-mlc="${esc(m.client_id || '')}" data-mlt="${esc(m.created_at || '')}" data-nolp data-noelcolor>${esc(label(x))}</button>`).join('')}</div>`;
  }

  /* risposta data dalla notifica di un'attività (step 75): file_type 're/<ref>', file_name = a cosa si riferisce. Sopra al testo
     si legge l'allenamento, il pasto o l'uscita; toccandola si apre proprio quella (notiflink.js), dal coach e dal cliente */
  function quote(m) {
    const r = /^re\/([a-z]+-.+)$/.exec(String(m && m.file_type || '')); if (!r || !m.file_name) return '';
    return `<button type="button" class="mlkQ" data-mlq="${esc(r[1])}" data-nocopy data-nolp data-noelcolor>${esc(m.file_name)}</button>`;
  }

  /* ---------- apertura ---------- */
  async function fnReady(f, ms = 8000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = f(); if (v) return v; } catch (e) {} await sleep(150); } return null; }
  // questionario assegnato: quello col titolo/tipo del messaggio, inviato prima del messaggio
  async function findAsg(cid, by, at) {
    const { sb } = dc(); if (!sb || !cid) return null;
    try { let q = sb.from('form_assign').select('id,created_at').eq('client_id', cid);
      q = by.title ? q.eq('title', by.title) : q.eq('kind', by.kind);
      if (at) { const t = new Date(new Date(at).getTime() + 5 * 60000).toISOString(); q = q.lte('created_at', t); }
      const r = await q.order('created_at', { ascending: false }).limit(1); return ((r && r.data) || [])[0] || null; } catch (e) { return null; }
  }
  async function openForm(cid, by, at) {
    const a = await findAsg(cid, by, at);
    if (a && window.XFORMS && XFORMS.open) { try { if (await XFORMS.open(a.id)) return; } catch (e) {} }
    if (a) try { sessionStorage.setItem('xfOpen', String(a.id)); } catch (e) {}
    go('anamnesi');
  }
  async function toBox(id) { go('profilo'); const el = await fnReady(() => { const e = document.getElementById(id); return e && !e.hidden && e.offsetHeight ? e : null; }, 10000);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.add('mlkHi'); setTimeout(() => el.classList.remove('mlkHi'), 2200); return true; } return false; }
  async function clientName(cid) { try { const r = await dc().sb.from('profiles').select('name').eq('id', cid).maybeSingle(); return (r && r.data && r.data.name) || ''; } catch (e) { return ''; } }
  async function go2(k, v, o) {
    o = o || {}; const pro = isPro(), cid = o.cid || (pro ? '' : (dc().me || {}).id);
    dispatchEvent(new CustomEvent('dc-msglink', { detail: { k, v, cid } }));
    if (pro) {
      if (!cid) return;
      if (k === 'circ' && window.CIRCSCR && CIRCSCR.openCoach) return CIRCSCR.openCoach(cid, await clientName(cid));
      if (k === 'food' && window.FOODPROF && FOODPROF.openCoach) return FOODPROF.openCoach(cid, await clientName(cid));
      if (k === 'fcirc' && window.CIRCSCR && CIRCSCR.openCoach) return CIRCSCR.openCoach(cid, await clientName(cid));
      if (k === 'ffood' && window.FOODPROF && FOODPROF.openCoach) return FOODPROF.openCoach(cid, await clientName(cid));
      if (k === 'form') return openForm(cid, { title: v }, o.at);
      if (k === 'agenda' || k === 'community') return go(k);
      const tab = { wk: 'wk', meal: 'meal', supp: 'supp', rcirc: 'prog', trip: 'viaggi', atp: 'guidate', dev: 'dev', profilo: 'sum' }[k] || 'sum';
      if (window.COACHAPP && COACHAPP.open) return COACHAPP.open(cid, tab);
      return go('clienti');
    }
    if (k === 'wk') {
      let ids = null; if (o.mid) { try { const r = await dc().sb.from('messages').select('file_name').eq('id', o.mid).maybeSingle(); const N = namesOf(r && r.data); if (Array.isArray(N.ids)) ids = N.ids; } catch (e) {} }
      if (ids) try { sessionStorage.setItem('trFocusWk', JSON.stringify(ids)); } catch (e) {}
      if (location.hash === '#allenamento') { dispatchEvent(new CustomEvent('dc-trfocus')); return; } return go('allenamento');
    }
    if (k === 'meal') return go('nutrizione');
    if (k === 'supp') return go('integrazione');
    if (k === 'form') return openForm(cid, { title: v }, o.at);
    if (k === 'fcirc') return openForm(cid, { kind: 'screen_circ' }, o.at);
    if (k === 'ffood') return openForm(cid, { kind: 'profilo_alim' }, o.at);
    if (k === 'circ') return toBox('pfCircScrBox');
    if (k === 'food') return toBox('pfFoodBox');
    if (k === 'rcirc') return go('progressi');
    if (k === 'atp') { let id = ''; if (o.mid) try { const r = await dc().sb.from('messages').select('file_name').eq('id', o.mid).maybeSingle(); id = namesOf(r && r.data).atpId || ''; } catch (e) {} return window.GUIDATE ? GUIDATE.go(id) : go('guidate'); }
    if (k === 'trip') return window.VIAGGI ? VIAGGI.open() : go('viaggi');
    if (k === 'dev') return go('dispositivi');
    if (k === 'profilo') return go('profilo');
    if (k === 'agenda') return go('agenda');
    if (k === 'community') return go('community');
  }

  const css = `.mlkW{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px;white-space:normal}
.mlkB{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:7px 13px;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--blu,#1e6fd9) 55%,transparent);background:var(--card,#fff);color:var(--blu,#1e6fd9);font:inherit;font-size:14px;font-weight:700;line-height:1.2;cursor:pointer;text-align:left;-webkit-tap-highlight-color:transparent;max-width:100%}
.mlkB:hover,.mlkB:focus-visible{background:color-mix(in srgb,var(--blu,#1e6fd9) 10%,var(--card,#fff))}
.mlkB:active{transform:scale(.98)}
.mlkQ{display:block;width:100%;box-sizing:border-box;min-height:36px;text-align:left;border:0;border-left:4px solid var(--blu,#1e6fd9);border-radius:8px;background:color-mix(in srgb,var(--blu,#1e6fd9) 12%,var(--card,#fff));color:var(--ink,#0b0d12);font:inherit;font-size:13.5px;font-weight:600;line-height:1.3;padding:7px 10px;margin:0 0 6px;cursor:pointer;white-space:normal;overflow-wrap:anywhere}
.ch-m.out .mlkQ,.fcB.out .mlkQ{background:rgba(255,255,255,.9);color:#0b0d12;border-left-color:#0b0d12}
.ch-m.out .mlkB,.fcB.out .mlkB{background:#fff;color:var(--blu,#1e6fd9);border-color:rgba(255,255,255,.9)}
.mlkHi{outline:3px solid var(--blu,#1e6fd9);outline-offset:3px;border-radius:14px;transition:outline-color .6s}`;
  function addCss() { if (document.getElementById('mlkCss')) return; const s = document.createElement('style'); s.id = 'mlkCss'; s.textContent = css; (document.head || document.documentElement).appendChild(s); }
  addCss();
  // un solo ascoltatore per tutte le chat (Messaggi, anteprima, chat in finestra): fase di cattura, prima dei gestori delle bolle
  document.addEventListener('click', e => {
    const qt = e.target && e.target.closest && e.target.closest('.mlkQ');
    if (qt) { e.preventDefault(); e.stopPropagation(); if (window.NLINK) NLINK.run({ n: qt.dataset.mlq }).catch(er => console.warn('[msglink]', er)); return; }
    const b = e.target && e.target.closest && e.target.closest('.mlkB'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const d = b.dataset; Promise.resolve(go2(d.mlk, d.mlv, { cid: d.mlc, mid: d.mlm, at: d.mlt })).catch(er => console.warn('[msglink]', er));
  }, true);
  window.MSGLINK = { of, html, quote, go: go2, label };
})();
