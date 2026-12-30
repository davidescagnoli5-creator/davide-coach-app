/* Cerca sezione: casella sempre visibile in cima alla barra (computer) o pulsante con la lente in alto a destra, accanto all'account (telefono, APK,
   barra in basso o nascosta). Trova sezioni e sottosezioni per nome e per sinonimi e ci porta con un tocco, anche se la voce
   è chiusa in un gruppo del menu o nascosta dalla barra personalizzata (navedit.js).
   Le sezioni vengono dalla barra stessa (#side a[data-k] non hidden), quindi ognuno vede solo le sue (coach, cliente, collaboratore).
   Usa SMART (search.js) per parole in qualsiasi ordine, accenti, singolare/plurale e piccoli errori.
   Scorciatoie: Ctrl/Cmd+K oppure "/" fuori dai campi. window.NAVSEARCH = { open, close, find, go, entries } */
(function () {
  if (window.NAVSEARCH) return;
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const isPro = () => { const p = dc().prof; return !!(p && p.role === 'pro'); };
  const norm = s => window.SMART ? SMART.norm(s) : String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // sinonimi delle sezioni (chiave = data-k della barra)
  const SYN = {
    oggi: 'home inizio riepilogo panoramica oggi giornata dashboard',
    dashboard: 'home inizio riepilogo panoramica oggi da fare contatori',
    notifiche: 'avvisi campanella notifica numero rosso badge email telegram whatsapp',
    segnali: 'alert allarmi criticita aderenza clienti a rischio',
    agenda: 'calendario appuntamenti prenotazioni visite impegni google calendar ical consulenze',
    quasar: 'voce vocale parla dal vivo live assistente vocale chiamata',
    clienti: 'atleti utenti persone iscritti scheda cliente task invita cliente gruppi',
    viaggi: 'viaggio viaggi vacanza trasferta partenza valigia bagaglio volo aereo hotel jet lag fuso orario dogana checklist scorte integratori da portare cibo da viaggio',
    attivita: 'attivita sport corsa camminata bici nuoto salto della corda cardio passi km distanza escursione padel tennis calcio yoga allenamento aggiuntivo extra wearable',
    foto: 'foto progressi fotografie immagini prima dopo confronto fronte lato retro storico coach plus check fisico',
    archivio: 'ex clienti vecchi clienti archiviati disattivati',
    messaggi: 'chat whatsapp scrivi conversazioni vocali direct dm',
    anamnesi: 'questionari questionario moduli form check sondaggio domande anamnesi',
    mappa: 'mappa strategica percorso obiettivi fasi roadmap mappe',
    allenamento: 'schede workout esercizi progressioni periodizzazione palestra training allenamenti mesocicli',
    piani: 'piano alimentare dieta nutrizione alimenti ricette integrazione integratori macro pasti',
    modelli: 'template modelli schede piani pronti',
    community: 'gruppo gruppi forum spazi post social spazi riservati',
    bacheca: 'news aggiornamenti annunci novita post',
    automazioni: 'flussi regole automatico automatici invii ricorrenti workflow',
    vetrina: 'profilo pubblico sito pagina pubblica recensioni risultati landing servizi prezzi contatti richieste google',
    coach: 'ai intelligenza artificiale genera piani coach ai chatbot assistente',
    profilo: 'dati personali account il mio profilo ritmo circadiano cronotipo anagrafica',
    abbonamento: 'pagamenti pagamento piano prezzi fatture moduli pacchetti codice coach listino abbonamenti clienti trova il tuo coach',
    collaboratori: 'team staff organigramma assistenti dipendenti',
    idee: 'segnalazioni bug proposte suggerimenti feedback problemi',
    owner: 'area owner proprietario admin utenti fatturazione incassi professionisti attivazioni listino',
    dispositivi: 'wearable oura whoop garmin apple watch bilancia withings polar fitbit smartwatch anello collega starfit startfit runstar fitdays fit days',
    checkin: 'check in controllo settimanale foto progressi resoconto',
    progressi: 'statistiche grafici peso misure andamento risultati composizione corporea',
    nutrizione: 'dieta pasti alimentazione diario alimentare ricette spesa lista della spesa cibo',
    integrazione: 'integratori supplementi vitamine',
    shop: 'negozio acquisti prodotti'
  };
  // sottosezioni: [chiave, etichetta, sinonimi, testo da cercare nella pagina, ruolo 'p' coach / 'c' cliente / '' tutti]
  const SUB = [
    ['dispositivi', 'Bilancia FitDays', 'fitdays fit days bilancia impedenziometrica pesata peso collega health connect apple salute', '', '', '#dev-fitdays'],
    ['dispositivi', 'Bilancia Starfit', 'starfit startfit star fit runstar bilancia impedenziometrica pesata peso collega health connect apple salute', '', '', '#dev-starfit'],
    ['vetrina', 'Recensioni', 'recensioni google stelle opinioni valutazioni', 'Recensioni', 'p'],
    ['vetrina', 'Risultati dei clienti', 'prima dopo trasformazioni testimonianze', 'Risultati dei clienti', 'p'],
    ['vetrina', 'Servizi e prezzi', 'listino tariffe costi', 'Servizi e prezzi', 'p'],
    ['vetrina', 'Contatti', 'telefono email whatsapp instagram social', 'Contatti', 'p'],
    ['vetrina', 'Richieste ricevute', 'contatti lead richieste informazioni', 'Richieste ricevute', 'p'],
    ['vetrina', 'Statistiche vetrina', 'visite visualizzazioni', 'Statistiche vetrina', 'p'],
    ['vetrina', 'Anteprima', 'pagina pubblica come la vedono', 'Anteprima', 'p'],
    ['vetrina', 'Indirizzo e intestazione', 'link url slug indirizzo web', 'Indirizzo e intestazione', 'p'],
    ['abbonamento', 'Il tuo piano', 'piano abbonamento prova gratuita pagamento', 'Il tuo piano', 'p'],
    ['abbonamento', 'Moduli', 'funzioni aggiuntive listino', 'Moduli', 'p'],
    ['abbonamento', 'Pacchetti per i tuoi clienti', 'pacchetti offerte prezzi clienti pagamenti stripe paypal', 'Pacchetti per i tuoi clienti', 'p'],
    ['abbonamento', 'Abbonamenti dei clienti', 'pagamenti clienti scadenze rinnovi incassi', 'Abbonamenti dei clienti', 'p'],
    ['abbonamento', 'Il tuo codice coach', 'codice invito iscrizione', 'Il tuo codice coach', 'p'],
    ['abbonamento', 'Trova il tuo coach', 'elenco pubblico directory in evidenza', 'Trova il tuo coach', 'p'],
    ['abbonamento', 'App con il tuo logo', 'logo brand marchio white label', 'App con il tuo logo', 'p'],
    ['abbonamento', 'Tipo di account', 'azienda studio enterprise singolo', 'Tipo di account', 'p'],
    ['abbonamento', 'Servizi extra', 'extra aggiuntivi', 'Servizi extra', 'p'],
    ['abbonamento', 'Il tuo abbonamento', 'pagamenti pagamento rinnovo scadenza', 'Il tuo abbonamento', 'c'],
    ['abbonamento', 'Pacchetti del tuo coach', 'pacchetti offerte prezzi acquista', 'Pacchetti del tuo coach', 'c'],
    ['abbonamento', 'Cambia coach', 'nuovo coach codice', 'Cambia coach', 'c'],
    ['community', 'Metodi di pagamento', 'pagamenti bonifico paypal stripe satispay spazi riservati', 'Pagamenti', 'p'],
    ['allenamento', 'Allenamenti completati', 'completati fatti eseguiti', 'Completati', 'p'],
    ['allenamento', 'Schede', 'schede programmi workout', 'Schede', 'p'],
    ['allenamento', 'Libreria esercizi', 'esercizi video libreria', 'Esercizi', 'p'],
    ['allenamento', 'Progressioni', 'progressione carichi', 'Progressioni', 'p'],
    ['allenamento', 'Periodizzazione', 'mesocicli microcicli macrocicli cicli', 'Periodizzazione', 'p'],
    ['allenamento', 'Gruppi di allenamento', 'gruppi', 'Gruppi', 'p'],
    ['piani', 'Piani alimentari', 'dieta piano alimentare', 'Piani alimentari', 'p'],
    ['piani', 'Integrazione', 'integratori supplementi', 'Integrazione', 'p'],
    ['piani', 'Alimenti e ricette', 'ricettario cibi alimenti ricette', 'Alimenti e ricette', 'p'],
    ['piani', 'Modelli alimentari', 'template dieta', 'Modelli alimentari', 'p'],
    ['modelli', 'Giornate e pasti', 'giornata tipo pasti', 'Giornate e pasti', 'p'],
    ['modelli', 'Raccomandazioni', 'consigli indicazioni', 'Raccomandazioni', 'p'],
    ['clienti', 'Task dei collaboratori', 'task compiti cose da fare', 'Task', 'p'],
    ['clienti', 'Nuovo cliente', 'aggiungi invita cliente codice', 'Nuovo cliente', 'p'],
    ['notifiche', 'Come e quando avvisarti', 'impostazioni avvisi email telegram whatsapp orari', 'Come e quando', 'p'],
    ['notifiche', 'Numero rosso sull\'icona', 'badge numero icona', 'Numero rosso', 'p'],
    ['agenda', 'Prenota una call', 'prenotare chiamata videochiamata consulenza appuntamento coach', 'Prenota una call', 'c'],
    ['agenda', 'Link per prenotare una call', 'calendario calendly prenotazione chiamata clienti', 'Prenotazioni online', 'p'],
    ['agenda', 'Prenotazioni online', 'booking prenota appuntamento', 'Prenotazioni online', 'p'],
    ['agenda', 'Collega il tuo calendario', 'google calendar ical sincronizza calendario', 'Il tuo calendario', ''],
    ['collaboratori', 'Organigramma', 'team struttura ruoli', 'Organigramma', 'p'],
    ['collaboratori', 'Invita un collaboratore', 'aggiungi collaboratore staff', 'Invita un collaboratore', 'p'],
    ['automazioni', 'Questionari ricorrenti', 'abitudini invii ricorrenti automatici', 'Questionari ricorrenti', 'p'],
    ['automazioni', 'Automazioni pronte', 'modelli flussi pronti', 'Automazioni pronte', 'p'],
    ['profilo', 'Ritmo circadiano', 'cronotipo sonno veglia orari', 'Ritmo circadiano', ''],
    ['profilo', 'Dati personali', 'anagrafica altezza peso eta', 'dati personali', ''],
    ['progressi', 'Foto progressi', 'foto prima dopo', 'Foto progressi', 'c'],
    ['progressi', 'Composizione corporea', 'massa grassa massa magra bilancia', 'Composizione corporea', 'c'],
    ['progressi', 'Nuova misurazione', 'misure peso circonferenze', 'Nuova misurazione', 'c'],
    ['integrazione', 'Aderenza integrazione', 'aderenza 30 giorni', 'Aderenza', 'c']
  ];

  /* ---------- indice ---------- */
  const labOf = a => { const c = a.cloneNode(true); c.querySelectorAll('svg,.n,.ch-badge,.nbB,.badge,sup').forEach(x => x.remove()); return (c.textContent || '').replace(/\s+/g, ' ').trim(); };
  const groupOf = k => { const C = window.COACHPRO; const G = (C && (C.groupsNow ? C.groupsNow() : C.groups)) || []; const g = G.find(x => x[1].includes(k)); return g ? g[0] : ''; };
  // sottosezioni viste davvero nelle pagine (schede e blocchi con nome), ricordate per utente
  const DKEY = () => 'dcNS:' + ((dc().me || {}).id || 'x');
  let DYN = null;
  const dyn = () => { if (!DYN) { try { DYN = JSON.parse(localStorage.getItem(DKEY()) || '{}'); } catch (e) { DYN = {}; } } return DYN; };
  function learn(k) {
    const v = $('v-' + k) || document.querySelector('.view.on'); if (!v) return;
    const out = new Set();
    v.querySelectorAll('[role=tab],[data-sec-l]').forEach(el => {
      if (el.closest('[data-nosearch],.accS,[role=dialog]')) return;
      const t = (el.getAttribute('data-sec-l') || el.textContent || '').replace(/\d+/g, '').replace(/[·•|]/g, ' ').replace(/\s+/g, ' ').trim();
      if (t.length >= 3 && t.length <= 40 && /[a-zà-ù]/i.test(t)) out.add(t);
    });
    const D = dyn(); const L = [...out].slice(0, 30); if (L.length) { D[k] = L; try { localStorage.setItem(DKEY(), JSON.stringify(D)); } catch (e) {} }
  }
  function entries() {
    const side = $('side'); if (!side) return [];
    const pro = isPro(), seen = new Set(), out = [];
    [...side.querySelectorAll('a[data-k]')].filter(a => !a.hidden).forEach(a => {
      const k = a.dataset.k; if (seen.has(k)) return; seen.add(k);
      const label = labOf(a) || k, grp = groupOf(k);
      const hidden = !!(window.NAVED && NAVED.off && (() => { try { return NAVED.off(k, 'side'); } catch (e) { return false; } })());
      out.push({ k, label, sec: label, grp, hidden, find: '', hay: label + ' ' + k + ' ' + (SYN[k] || '') + ' ' + grp, top: 1 });
    });
    const has = k => seen.has(k), secLab = k => (out.find(e => e.k === k) || {}).label || k;
    const subSeen = new Set();
    SUB.forEach(([k, label, syn, find, r, sel]) => {
      if (!has(k) || (r === 'p' && !pro) || (r === 'c' && pro)) return;
      subSeen.add(k + '|' + norm(find || label)); if (sel === '#dev-starfit') subSeen.add(k + '|starfit');
      out.push({ sel, k, label, sec: secLab(k), grp: groupOf(k), find, hay: label + ' ' + syn + ' ' + secLab(k), top: 0 });
    });
    const D = dyn();
    Object.keys(D).forEach(k => { if (!has(k)) return; (D[k] || []).forEach(t => {
      const id = k + '|' + norm(t); if (subSeen.has(id) || norm(t) === norm(secLab(k))) return; subSeen.add(id);
      out.push({ k, label: t, sec: secLab(k), grp: groupOf(k), find: t, hay: t + ' ' + secLab(k), top: 0 });
    }); });
    return out;
  }
  let entCache = null, entAt = 0; // r305cs: indice sezioni in cache breve, niente clone barra a ogni lettera
  const entriesCached = () => { const now = Date.now(); if (!entCache || now - entAt > 5000) { entCache = entries(); entAt = now; } return entCache; };
  function find(q) {
    const E = entriesCached(); q = (q || '').trim();
    if (!q) return E.filter(e => e.top);
    if (!window.SMART) { const n = norm(q); return E.filter(e => norm(e.hay).includes(n)); }
    const Q = SMART.qWords(q), R = [];
    E.forEach((e, i) => { let s = SMART.score(Q, e.hay, e.label); if (!s) return; s += e.top ? 3 : 0; if (SMART.score(Q, e.label)) s += 4; R.push([s, i, e]); });
    R.sort((a, b) => b[0] - a[0] || a[1] - b[1]); const top = R.length ? R[0][0] : 0;
    return R.filter(r => r[0] >= top * 0.5).map(r => r[2]).slice(0, 14); // via i riscontri deboli (es. «mappa» ≈ «app»)
  }

  /* ---------- arrivo sulla sezione ---------- */
  function target(k, txt) {
    const v = $('v-' + k) || document.querySelector('.view.on') || document; const n = norm(txt); let best = null, bs = 0;
    v.querySelectorAll('[role=tab],button,summary,h1,h2,h3,h4,legend,[data-sec-l],.hd b,label.tab').forEach(el => {
      if (!(el.offsetWidth || el.offsetHeight) || el.closest('[data-nosearch]')) return;
      const t = norm((el.getAttribute('data-sec-l') || el.textContent || '').replace(/\d+/g, ' '));
      let s = t === n ? 3 : t.startsWith(n) ? 2 : (n.length > 4 && t.includes(n) && t.length < n.length + 30) ? 1 : 0;
      if (s && /^(H[1-4]|SUMMARY)$/.test(el.tagName)) s += 0.5;
      if (s > bs) { bs = s; best = el; }
    });
    return best;
  }
  function flash(el) { el.classList.add('nsFl'); setTimeout(() => el.classList.remove('nsFl'), 2200); }
  function land(e) {
    if (e.sel) { // scheda precisa: ci arrivo e ci resto anche se la pagina si ridisegna mentre carica
      let n = 0, touched = 0, last = null; const stop = () => { touched = 1; }; ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(x => addEventListener(x, stop, { once: true, passive: true }));
      const t = setInterval(() => { const el = document.querySelector(e.sel); n++; if (touched || n > 24) return clearInterval(t); if (!el || !el.offsetHeight) return;
        const y = el.getBoundingClientRect().top; if (el !== last || y < 0 || y > innerHeight * 0.45) { el.scrollIntoView({ block: 'start' }); if (y < 90) scrollBy(0, -80); flash(el); last = el; } }, 150);
      return;
    }
    if (!e.find) return;
    let n = 0; const t0 = setInterval(() => {
      const el = target(e.k, e.find); n++;
      if (!el && n < 30) return; clearInterval(t0); if (!el) return;
      const det = el.closest('details'); if (el.tagName === 'SUMMARY') { const d = el.parentElement; if (d && !d.open) d.open = true; } else if (det && !det.open) det.open = true;
      if (el.matches('[role=tab],button') && !/^(H[1-4])$/.test(el.tagName)) { try { el.click(); } catch (x) {} }
      setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(el); }, 60);
    }, 150);
  }
  function go(e) {
    close(); if (e.open) { try { const r = e.open(); if (r && r.catch) r.catch(() => {}); } catch (x) {} return; } if(e.href){location.hash=e.href;return;}
    const want = '#' + e.k;
    if ((location.hash.split('&')[0] || '#') !== want) location.hash = e.k; else { try { window.route && route(); } catch (x) {} window.scrollTo(0, 0); }
    land(e);
  }

  /* ---------- interfaccia ---------- */
  const css = document.createElement('style');
  css.textContent = `
.nsSide{padding:2px 4px 10px;position:sticky;top:0;z-index:4;background:var(--blk,#0b0d12)} /* r236: barra ricerca fissa e stabile nella laterale */
.nsSide input{width:100%;min-height:40px;border-radius:12px;border:1.5px solid color-mix(in srgb,var(--blk,#0b0d12) 70%,white);background:color-mix(in srgb,var(--blk,#0b0d12) 85%,white) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23aab3c4' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='7' cy='7' r='5.5'/%3E%3Cpath d='m11 11 3.5 3.5'/%3E%3C/svg%3E") no-repeat 12px center;color:#fff;font:inherit;font-size:14px;padding:8px 64px 8px 36px}
.nsSide input::placeholder{color:#aab3c4}.nsSide input:focus{outline:none;border-color:var(--blu)}
.nsSide input::-webkit-search-cancel-button{display:none}
.nsSide kbd{position:absolute;right:12px;white-space:nowrap;top:calc(50% - 5px);transform:translateY(-50%);font:600 10px/1 inherit;color:#aab3c4;border:1px solid #4a5263;border-radius:5px;padding:3px 5px;pointer-events:none}
.nsSide.on kbd{display:none}
.nsBtn{position:fixed;top:calc(10px + env(safe-area-inset-top));right:62px;z-index:20;width:42px;height:42px;border-radius:50%;border:2px solid #fff;background:var(--bg,#fff);color:var(--blu);display:none;place-items:center;box-shadow:0 4px 14px rgba(11,13,18,.22);cursor:pointer;padding:0}
.nsBtn svg{width:20px;height:20px}
@media(max-width:900px){.nsBtn{display:grid}.nsSide{display:none}.layBtn{margin-right:104px!important}}
body.nv-b .nsBtn,body.nv-h .nsBtn{display:grid}body.nv-b .layBtn,body.nv-h .layBtn{margin-right:104px!important}
.nsDD{position:fixed;z-index:90;background:var(--bg,#fff);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 50px rgba(11,13,18,.28);width:min(380px,calc(100vw - 24px));max-height:min(70vh,560px);overflow-y:auto;overscroll-behavior:contain;padding:6px}
.nsO{position:fixed;inset:0;z-index:90;background:rgba(11,13,18,.45);display:flex;flex-direction:column;align-items:center;padding:calc(12px + env(safe-area-inset-top)) 12px 12px}
.nsO .bx{background:var(--bg,#fff);color:var(--ink);width:min(560px,100%);border-radius:18px;box-shadow:0 18px 50px rgba(11,13,18,.3);display:flex;flex-direction:column;max-height:100%;overflow:hidden}
.nsO .hd{display:flex;gap:8px;align-items:center;padding:10px;border-bottom:1px solid var(--line)}
.nsO .hd input{flex:1;min-width:0;min-height:46px;border-radius:14px;border:1.5px solid var(--line);background:var(--bg) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='18' fill='none' stroke='%238a94a6' stroke-width='2.2' stroke-linecap='round'%3E%3Ccircle cx='8' cy='8' r='6'/%3E%3Cpath d='m12.5 12.5 4 4'/%3E%3C/svg%3E") no-repeat 13px center;color:var(--ink);font:inherit;font-size:16px;padding:10px 12px 10px 40px}
.nsO .hd input:focus{outline:none;border-color:var(--blu)}.nsO .hd input::-webkit-search-cancel-button{display:none}
.nsO .hd button{border:0;background:var(--ice);color:var(--ink);min-width:44px;height:44px;border-radius:12px;font:inherit;font-weight:700;cursor:pointer;padding:0 12px}
.nsO .ls{overflow-y:auto;overscroll-behavior:contain;padding:6px}
.nsI{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;padding:9px 10px;border-radius:12px;cursor:pointer;min-height:48px}
.nsI .ic{width:30px;height:30px;flex:none;border-radius:9px;background:var(--ice);color:var(--blu);display:grid;place-items:center}.nsI .ic svg{width:17px;height:17px}
.nsI .tx{flex:1;min-width:0;display:grid;gap:1px}.nsI .tx b{font-size:14.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nsI .tx small{font-size:12px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nsI.sel,.nsI:hover{background:var(--ice)}.nsI.sel .ic{background:var(--blu);color:#fff}
.nsH{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);padding:8px 10px 4px;font-weight:700}
.nsE{padding:14px 10px;color:var(--mut);font-size:14px}.nsE.nsBusy{font-size:12.5px;padding:10px}
.nsI .tx small.u{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.3}
.nsFl{animation:nsFl 2.2s ease}
@keyframes nsFl{0%,60%{box-shadow:0 0 0 4px color-mix(in srgb,var(--blu) 45%,transparent);border-radius:10px}100%{box-shadow:0 0 0 0 transparent}}`;
  document.head.appendChild(css);

  const LENS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
  const SUBI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 4v9a3 3 0 0 0 3 3h11M15 12l4 4-4 4"/></svg>';
  const iconCache = new Map(); // r305cs: icone in cache, niente query DOM per riga a ogni lettera
  const iconOf = k => { if (!iconCache.has(k)) { const a = document.querySelector(`#side a[data-k="${k}"] svg`); iconCache.set(k, a ? a.outerHTML : LENS); } return iconCache.get(k); };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');

  let cur = [], sel = 0, list = null, inp = null, dd = null, ov = null, sideBox = null;
  /* ---------- ricerca universale (r215, Davide 19/12): persone e parole dentro schede, piani, integrazioni, questionari,
     messaggi, mappe, modelli, esercizi, alimenti, appuntamenti, gruppi. Funzione universal_search nel database (step 67):
     vede solo ciò che le regole di accesso già mostrano a chi cerca. Ogni risultato apre l'elemento, non solo la sezione. ---------- */
  let uniSeq = 0, uniT = null, uniCache = new Map();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hasSec = k => !!document.querySelector(`#side a[data-k="${k}"]`);
  const firstSec = (...ks) => ks.find(hasSec) || ks[0];
  const goSec = (k, find) => go({ k, find: find || '' });
  const CLI = (id, tab) => { if (window.COACHAPP && COACHAPP.open && id) COACHAPP.open(id, tab); else goSec('clienti'); };
  const UG = { client: 'Persone', note: 'Persone', workout: 'Schede di allenamento', log: 'Allenamenti completati', meal: 'Piani alimentari', supp: 'Integrazione',
    draft: 'Bozze', wtpl: 'Modelli', ntpl: 'Modelli', exercise: 'Esercizi', food: 'Alimenti e ricette', form: 'Questionari', formtpl: 'Questionari',
    map: 'Mappe', msg: 'Messaggi', space: 'Gruppi e Community', group: 'Gruppi e Community', post: 'Gruppi e Community', appt: 'Agenda' };
  const UK = { client: 'clienti', note: 'clienti', workout: 'allenamento', log: 'allenamento', meal: 'piani', supp: 'piani', draft: 'piani', wtpl: 'modelli', ntpl: 'modelli',
    exercise: 'allenamento', food: 'piani', form: 'anamnesi', formtpl: 'anamnesi', map: 'mappa', msg: 'messaggi', space: 'community', group: 'community', post: 'community', appt: 'agenda' };
  const UORD = ['client', 'note', 'workout', 'meal', 'supp', 'draft', 'log', 'form', 'map', 'msg', 'space', 'group', 'post', 'appt', 'wtpl', 'ntpl', 'formtpl', 'exercise', 'food'];
  function opener(r) {
    const pro = isPro(), cid = r.client_id, id = r.id;
    switch (r.kind) {
      case 'client': return () => pro ? CLI(id, 'sum') : goSec('messaggi');
      case 'note': return () => CLI(cid, 'sum');
      case 'workout': return async () => { if (!pro) { if (window.trainOpenClient) return trainOpenClient(+id); return goSec('allenamento', r.title); }
        if (cid && window.trainOpen) { await trainOpen(cid); land({ k: 'allenamento', find: r.title }); } else goSec('allenamento', r.title); };
      case 'log': return () => pro && window.trainOpen ? trainOpen(cid, +id) : goSec('allenamento');
      case 'meal': return () => pro ? CLI(cid, 'meal') : goSec(firstSec('nutrizione', 'piani'));
      case 'supp': return () => pro ? CLI(cid, 'supp') : goSec(firstSec('integrazione', 'nutrizione', 'piani'));
      case 'draft': return () => CLI(cid, /meal|alim/i.test(r.snip || '') ? 'meal' : /supp|integr/i.test(r.snip || '') ? 'supp' : 'wk');
      case 'wtpl': case 'ntpl': return () => goSec(firstSec('modelli', 'allenamento', 'piani'), r.title);
      case 'exercise': return () => goSec('allenamento', r.title);
      case 'food': return () => goSec(firstSec('piani', 'nutrizione'), 'Alimenti e ricette');
      case 'form': return () => window.NLINK ? NLINK.run({ n: (pro ? 'formdone-' : 'form-') + id }) : goSec('anamnesi');
      case 'formtpl': return () => goSec('anamnesi', r.title);
      case 'map': return () => window.mapOpen && cid ? mapOpen(cid) : goSec('mappa');
      case 'msg': return () => pro && cid && window.chatOpen ? chatOpen(cid) : goSec('messaggi');
      case 'space': return () => window.chatOpenGroup ? chatOpenGroup('s:' + id).then(ok => { if (!ok) goSec('community', r.title); }) : goSec('community', r.title);
      case 'group': return () => window.chatOpenGroup ? chatOpenGroup('g:' + id).then(ok => { if (!ok) goSec('clienti', r.title); }) : goSec('clienti');
      case 'post': { const k = /^g/.test(r.snip || '') ? 'g:' + String(r.snip).slice(1) : r.snip ? 's:' + r.snip : '';
        return () => k && window.chatOpenGroup ? chatOpenGroup(k).then(ok => { if (!ok) goSec('community'); }) : goSec('community'); }
      case 'appt': return () => goSec(firstSec('agenda', 'calendario'), r.title);
    }
    return () => goSec(UK[r.kind] || 'dashboard');
  }
  const when = t => { if (!t) return ''; const d = new Date(t); if (isNaN(d)) return ''; return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' }); };
  function toEntry(r) {
    const who = r.kind === 'client' ? (r.snip === 'pro' ? 'Professionista' : 'Scheda cliente') : r.kind === 'post' ? (r.client_name ? 'Scritto da ' + r.client_name : 'Post nel gruppo') : r.client_name || '';
    const snip = r.kind === 'client' || r.kind === 'post' ? '' : String(r.snip || '').replace(/\s+/g, ' ').trim();
    const sec = [who, snip && snip.length > 2 ? '«' + snip.slice(0, 110) + '»' : '', when(r.ts)].filter(Boolean).join(' · ');
    return { grp: UG[r.kind] || 'Altro', label: r.title || UG[r.kind] || 'Elemento', sec, k: UK[r.kind] || 'dashboard', uk: r.kind, open: opener(r), top: 1 };
  }
  async function universal(q) {
    const sb = dc().sb; q = q.trim(); if (!sb || q.length < 2) return [];
    if (uniCache.has(q)) return uniCache.get(q);
    let rows = null;
    try { const r = await sb.rpc('universal_search', { q, lim: 6 }); if (!r.error && Array.isArray(r.data)) rows = r.data; } catch (e) {}
    if (!rows) rows = await fallback(sb, q); // prima che la funzione sia nel database: solo i nomi
    rows.sort((a, b) => UORD.indexOf(a.kind) - UORD.indexOf(b.kind));
    const out = rows.map(toEntry); uniCache.set(q, out); if (uniCache.size > 40) uniCache.delete(uniCache.keys().next().value);
    return out;
  }
  async function fallback(sb, q) {
    const like = '%' + q.replace(/[%_,()]/g, '') + '%';
    const ask = async (t, cols, col, kind, map) => { try { const r = await sb.from(t).select(cols).ilike(col, like).limit(5); return (r.data || []).map(x => ({ kind, ...map(x) })); } catch (e) { return []; } };
    const L = await Promise.all([
      ask('profiles', 'id,name,role', 'name', 'client', x => ({ id: x.id, client_id: x.id, title: x.name, snip: x.role })),
      ask('workouts', 'id,name,client_id', 'name', 'workout', x => ({ id: String(x.id), client_id: x.client_id, title: x.name })),
      ask('exercises', 'id,name', 'name', 'exercise', x => ({ id: String(x.id), title: x.name })),
      ask('form_assign', 'id,title,client_id', 'title', 'form', x => ({ id: String(x.id), client_id: x.client_id, title: x.title })),
      ask('com_spaces', 'id,name', 'name', 'space', x => ({ id: String(x.id), title: x.name })),
      ask('messages', 'id,body,client_id', 'body', 'msg', x => ({ id: String(x.id), client_id: x.client_id, title: String(x.body || '').slice(0, 90) }))]);
    return [].concat(...L);
  }
  const rowHtml = (e, i) => {
    const where = e.uk ? e.sec || 'Apri' : e.top ? [e.grp && e.grp !== e.label ? 'Menu › ' + e.grp : '', e.hidden ? 'nascosta nella tua barra' : ''].filter(Boolean).join(' · ') || 'Sezione'
      : (e.grp && e.grp !== e.sec ? e.grp + ' › ' : '') + e.sec;
    return `<button type="button" class="nsI${i === sel ? ' sel' : ''}" role="option" data-i="${i}"><span class="ic">${e.top ? iconOf(e.k) : SUBI}</span><span class="tx"><b>${esc(e.label)}</b><small${e.uk ? ' class="u"' : ''}>${esc(where)}</small></span></button>`;
  };
  function paint(q, U, busy) {
    if (!list) return;
    const secs = cur.filter(e => !e.uk);
    if (U) cur = U.concat(secs.map(e => ({ ...e, _sec: 1 })));
    if (!cur.length) { list.innerHTML = busy ? '<div class="nsE">Cerco dentro schede, piani, messaggi…</div>' : `<div class="nsE">Nessun risultato per «${esc(q)}». Prova con un'altra parola, un nome o una parte di nome.</div>`; return; }
    let last = '', html = q.trim() ? '' : '<div class="nsH">Tutte le tue sezioni</div>';
    cur.forEach((e, i) => { const g = e.uk ? e.grp : (q.trim() ? 'Sezioni' : ''); if (g && g !== last) { html += `<div class="nsH">${esc(g)}</div>`; last = g; } html += rowHtml(e, i); });
    if (busy) html += '<div class="nsE nsBusy">Cerco anche dentro schede, piani, questionari e messaggi…</div>';
    list.innerHTML = html;
  }
  let renT = 0, renR = 0;
  function renderNow(q) {
    cur = find(q); sel = 0; if (!list) return;
    const seq = ++uniSeq; clearTimeout(uniT);
    const long = q.trim().length >= 2 && !!dc().sb;
    paint(q, null, long);
    if (!long) return;
    const hit = uniCache.get(q.trim());
    if (hit) { paint(q, hit, false); return; }
    uniT = setTimeout(() => universal(q).then(U => { if (seq !== uniSeq || !list) return; sel = 0; paint(q, U, false); }).catch(() => { if (seq === uniSeq) paint(q, [], false); }), 350);
  }
  // r305cs: digitazione mai bloccata — risultati in debounce+frame, la casella non viene mai ridisegnata
  function render(q) { clearTimeout(renT); cancelAnimationFrame(renR); uniSeq++; clearTimeout(uniT); renT = setTimeout(() => { renR = requestAnimationFrame(() => renderNow(q)); }, 90); }
  function mark() { if (!list) return; list.querySelectorAll('.nsI').forEach((b, i) => b.classList.toggle('sel', i === sel)); const b = list.querySelector('.nsI.sel'); b && b.scrollIntoView({ block: 'nearest' }); }
  function keys(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (cur.length) { sel = (sel + 1) % cur.length; mark(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (cur.length) { sel = (sel - 1 + cur.length) % cur.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); render(); if (cur[sel]) go(cur[sel]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  }
  function bindList(l) {
    l.addEventListener('mousedown', e => e.preventDefault()); // la casella resta attiva finché il clic non arriva
    l.addEventListener('click', e => { const b = e.target.closest('.nsI'); if (b && cur[+b.dataset.i]) go(cur[+b.dataset.i]); });
  }
  // computer: tendina sotto la casella della barra
  function openDD() {
    if (!dd) { dd = document.createElement('div'); dd.className = 'nsDD'; dd.setAttribute('data-nosearch', ''); dd.setAttribute('role', 'listbox'); bindList(dd); document.body.appendChild(dd); }
    const r = sideBox.querySelector('input').getBoundingClientRect();
    const left = Math.max(12, Math.min(r.left, innerWidth - Math.min(380, innerWidth - 24) - 12));
    dd.style.left = left + 'px'; dd.style.top = (r.bottom + 6) + 'px'; dd.style.maxHeight = Math.max(200, innerHeight - r.bottom - 20) + 'px';
    list = dd; inp = sideBox.querySelector('input'); render(inp.value);
  }
  // telefono / barra in basso: finestra con la casella in alto
  function openSheet(q) {
    close();
    ov = document.createElement('div'); ov.className = 'nsO'; ov.setAttribute('data-nosearch', '');
    ov.innerHTML = `<div class="bx" role="dialog" aria-label="Cerca sezione"><div class="hd"><input type="search" placeholder="Cerca tutto: persona, esercizio, alimento, parola…" autocomplete="off" enterkeyhint="go" aria-label="Cerca in tutta l'app"><button type="button" data-x aria-label="Chiudi">Chiudi</button></div><div class="ls" role="listbox"></div></div>`;
    document.body.appendChild(ov);
    inp = ov.querySelector('input'); list = ov.querySelector('.ls'); bindList(list);
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) close(); });
    inp.addEventListener('input', () => render(inp.value)); inp.addEventListener('keydown', keys);
    if (q) inp.value = q; render(inp.value); setTimeout(() => inp.focus(), 30);
  }
  function close() {
    if (ov) { ov.remove(); ov = null; }
    if (dd) { dd.remove(); dd = null; }
    if (sideBox) { const i = sideBox.querySelector('input'); if (i) { i.value = ''; sideBox.classList.remove('on'); if (document.activeElement === i) i.blur(); } }
    list = null; inp = null; cur = [];
  }
  const sideShown = () => sideBox && sideBox.isConnected && sideBox.offsetWidth > 0;
  function open(q) { if (sideShown()) { const i = sideBox.querySelector('input'); i.focus(); if (q) { i.value = q; i.dispatchEvent(new Event('input')); } else openDD(); } else openSheet(q); }

  function mountSide() {
    const side = $('side'); if (!side) return;
    if (sideBox && sideBox.isConnected) return;
    sideBox = document.createElement('div'); sideBox.className = 'nsSide'; sideBox.setAttribute('data-nosearch', '');
    sideBox.innerHTML = `<input type="search" placeholder="Cerca tutto…" autocomplete="off" enterkeyhint="go" aria-label="Cerca tutto nell'app"><kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>`;
    const i = sideBox.querySelector('input');
    i.addEventListener('focus', openDD);
    i.addEventListener('input', () => { sideBox.classList.toggle('on', !!i.value); if (!dd) openDD(); else render(i.value); });
    i.addEventListener('keydown', keys);
    i.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== i && dd) { dd.remove(); dd = null; list = null; } }, 120));
    const brand = side.querySelector(':scope > .brand');
    brand && brand.nextSibling ? side.insertBefore(sideBox, brand.nextSibling) : side.prepend(sideBox);
  }
  function mountBtn() {
    if (document.querySelector('.nsBtn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'nsBtn'; b.setAttribute('aria-label', 'Cerca in tutta l\'app'); b.title = 'Cerca tutto: persone, schede, piani, messaggi, sezioni'; b.setAttribute('data-nosearch', '');
    b.innerHTML = LENS; b.onclick = () => openSheet(); document.body.appendChild(b);
  }
  function mount() { mountSide(); mountBtn(); }

  addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase();
    const inField = e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable=""],[contenteditable=true]');
    if ((k === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey) || (k === '/' && !inField && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); open(); }
  });
  document.addEventListener('pointerdown',e=>{if((dd||ov)&&!e.target.closest('.nsDD,.nsO,.nsSide,.nsBtn')){const v=inp?inp.value:'';close();if(sideBox&&v)sideBox.querySelector('input').value=v}},true);
  addEventListener('resize', () => { if (dd && sideShown()) openDD(); else if (dd) close(); });
  addEventListener('dc-route', e => { const k = e.detail || (location.hash.slice(1).split('&')[0]); setTimeout(() => learn(k), 1500); });
  addEventListener('dc-auth', () => { DYN = null; entCache = null; iconCache.clear(); uniCache.clear(); });
  // la barra viene riscritta da più script (coachapp, coachpro, account): rimonto la casella se sparisce
  function watch() {
    const side = $('side'); if (!side) return setTimeout(watch, 300);
    mount(); new MutationObserver(() => { if (!sideBox || !sideBox.isConnected) mountSide(); }).observe(side, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();

  window.NAVSEARCH = { open, close, find, go, entries, learn };
})();
