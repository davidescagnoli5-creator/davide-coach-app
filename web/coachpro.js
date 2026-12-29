/* Lato coach da professionista, seconda parte (confronto con Coach Plus).
   Barra laterale a gruppi (sottocategorie), Segnali, Agenda e prenotazioni, Esecuzioni serie per serie,
   Modelli nutrizione e raccomandazioni, Automazioni e questionari ricorrenti, schede extra del cliente
   (obiettivi, foto progressi, storico pesi, note/eventi/azioni, appuntamenti). Lato cliente: foto progressi,
   obiettivi, appuntamenti. Tabelle in supabase/coachpro.sql (step 13). Non rimuove nulla di esistente. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const DAY = 864e5;
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
  const fmtDT = d => new Date(d).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const fmtT = d => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  const ago = d => { if (!d) return 'mai'; const n = Math.floor((Date.now() - new Date(d)) / DAY); return n <= 0 ? 'oggi' : n === 1 ? 'ieri' : n + ' giorni fa'; };
  const ini = n => String(n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const withTimeout = (p, ms) => Promise.race([Promise.resolve(p), new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), ms || 10000))]);
  async function q(p) { try { const r = await withTimeout(p, 10000); return r.error ? null : r.data; } catch (e) { return null; } } // nessuna query può bloccare la schermata oltre 10 s
  async function w(p) { const r = await p; if (r.error) throw r.error; return r.data; }
  const dbMissing = '<div class="caBan"><span>Questa sezione si attiva con l\'aggiornamento del database (step 13). Appena è applicato funziona da sola.</span></div>';

  document.head.insertAdjacentHTML('beforeend', `<style>
nav.side .cpGH{all:unset;cursor:pointer;display:flex;align-items:center;justify-content:space-between;margin:12px 6px 2px;padding:4px 6px;font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:color-mix(in srgb,var(--blk) 45%,white);border-radius:8px}
nav.side .cpGH:focus-visible{outline:2px solid var(--cry)}nav.side .cpGH i{font-style:normal;transition:transform .2s}nav.side .cpGH.cpC i{transform:rotate(-90deg)}
nav.side .cpGH .n{background:var(--blu);color:var(--tx-onacc,#fff);border-radius:999px;padding:0 7px;font-size:11px;letter-spacing:0;margin-left:auto;margin-right:8px}
nav.side a.cpHide,.tabs a.cpHide{display:none!important}
.tabs a.cpTG{position:relative}.tabs a.cpTG .n{position:absolute;top:2px;right:10px;background:#e53935;color:var(--tx-onacc,#fff);border-radius:999px;font-size:10px;padding:0 5px;line-height:16px}
nav.side .cpGH.cpStatic{cursor:default}nav.side .cpMB{margin-top:14px;font-size:11px;opacity:.85}
.cpSub{position:fixed;left:0;right:0;z-index:11;display:flex;gap:4px;overflow-x:auto;background:var(--blk);padding:6px 6px;border-top:1px solid color-mix(in srgb,var(--blk) 80%,white);box-shadow:0 -6px 18px rgba(0,0,0,.25)}
.cpSub a{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px;color:var(--tx-onacc,color-mix(in srgb,var(--blk) 22%,white));text-decoration:none;padding:6px 10px;border-radius:10px;min-height:48px;min-width:74px;justify-content:center}
.cpSub a svg{width:20px;height:20px}.cpSub a.on{background:var(--blu);color:var(--tx-onacc,#fff)}
.tabs a.cpTI{background:color-mix(in srgb,var(--blk) 88%,white)}
.cpMd{display:grid;gap:8px;margin:12px 0 10px}.cpMd button{display:grid;text-align:left;gap:2px;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:10px 12px;cursor:pointer;min-height:44px}
.cpMd button span{font-weight:700}.cpMd button small{color:var(--mut);font-size:12px;font-weight:400}.cpMd button.on{border-color:var(--blu);background:var(--ice)}
.cpSh{position:fixed;inset:0;z-index:65;background:rgba(11,13,18,.45);display:flex;align-items:flex-end;justify-content:center}
.cpSh .bx{background:var(--bg);width:100%;max-width:480px;border-radius:18px 18px 0 0;padding:16px 14px calc(16px + var(--sab));display:grid;gap:6px}
.cpSh .bx b{padding:0 6px 4px}.cpSh .bx a{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;color:var(--ink);text-decoration:none;font-weight:600;min-height:44px}
.cpSh .bx a svg{width:22px;height:22px}.cpSh .bx a.on{background:var(--blu);color:var(--tx-onacc,#fff)}.cpSh .bx a:not(.on):hover{background:var(--ice)}
@media(min-width:760px){.cpSh{align-items:center}.cpSh .bx{border-radius:18px}}
.cpL{display:grid;gap:8px;margin:8px 0 16px}
.cpI{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--bg);flex-wrap:wrap}
.cpI .av{width:36px;height:36px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:700;flex:none;font-size:14px}
.cpI .g{flex:1 1 200px;min-width:0}.cpI small{display:block;color:var(--mut);font-size:13px}.cpI .ac{display:flex;gap:6px;flex-wrap:wrap}
.cpI .ac button,.cpI .ac a{font-size:13px;padding:6px 10px}
.cpSev{font-size:11px;font-weight:800;border-radius:999px;padding:2px 8px;text-transform:uppercase;letter-spacing:.04em}
.cpSev.c3{background:#fde7e7;color:var(--tx-err,#b71c1c)}.cpSev.c2{background:#fff3e0;color:var(--tx-warn,#9a5b00)}.cpSev.c1{background:var(--ice);color:var(--blu2)}
.cpF{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin:8px 0}.cpF label{font-size:13px;color:var(--mut);display:grid;gap:4px}.cpF .w{grid-column:1/-1}
.cpRow{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.cpWk{display:grid;gap:10px}.cpDay h3{font-size:15px;margin:10px 0 6px;text-transform:capitalize}
.cpPh{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:8px 0}
.cpPh figure{margin:0;border-radius:12px;overflow:hidden;background:var(--ice);position:relative}.cpPh img{width:100%;aspect-ratio:3/4;object-fit:cover;display:block;cursor:zoom-in}
.cpPh figcaption{font-size:12px;padding:4px 6px;color:var(--mut)}.cpPh .nw{position:absolute;top:6px;left:6px;background:var(--blu);color:var(--tx-onacc,#fff);font-size:11px;border-radius:999px;padding:1px 7px}
.cpCmp{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cpCmp img{width:100%;border-radius:12px;aspect-ratio:3/4;object-fit:cover}
.cpExEvo{display:flex;flex-direction:column;gap:8px}.cpExF{border:1px solid var(--line);border-radius:12px;background:var(--card,#fff);overflow:hidden}.cpExF>summary{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;list-style:none}.cpExF>summary::-webkit-details-marker{display:none}.cpExF[open]>summary{border-bottom:1px solid var(--line)}.cpExF[open] .cpExFi{filter:saturate(1.4)}.cpExFi{font-size:20px;flex:0 0 auto}.cpExFn{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}.cpExFn b{overflow-wrap:anywhere}.cpExFt{flex:0 0 auto;font-size:13px;font-weight:600;white-space:nowrap}.cpExB{padding:10px 12px;color:var(--tx,#0b1b2b)}.cpExRows{display:flex;flex-direction:column;margin-top:8px}.cpExR{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;padding:7px 0;border-top:1px solid var(--line)}.cpExR b{min-width:96px}.cpExR small{flex-basis:100%}@media(min-width:700px){.cpExR small{flex-basis:auto;margin-left:auto}}
.caFormL{display:flex;flex-direction:column;gap:6px;margin:6px 0 10px}.caFormI{display:flex;align-items:center;gap:10px;width:100%;text-align:left;font:inherit;color:inherit;background:var(--card,#fff);border:1px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}.caFormI:hover{border-color:var(--blu,#1f6fd1)}.caFormI .g{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}.caFormGo{color:var(--blu,#1f6fd1);font-weight:600;white-space:nowrap}.caFormA{color:var(--blu,#1f6fd1);text-decoration:underline;cursor:pointer}.caDevL{display:flex;flex-direction:column;gap:6px;margin:6px 0 10px}.caDevI .g{display:flex;flex-direction:column}.caDevNone{padding:12px;border:1px dashed var(--line);border-radius:12px;text-align:center;margin:6px 0 10px}
.cpT{width:100%;border-collapse:collapse;font-size:14px}.cpT th{text-align:left;color:var(--mut);font-size:12px;padding:5px 6px;border-bottom:1px solid var(--line)}.cpT td{padding:6px;border-bottom:1px solid var(--line)}
.cpI a.chip{text-decoration:none;color:inherit}
.cpPB{color:var(--tx-warn,#b8860b);font-weight:800}
.cpBox{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0;background:var(--bg)}
.cpBox h3{margin:0 0 6px;font-size:16px}
.cpChk{display:grid;gap:4px;max-height:46vh;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:8px}
.cpChk label{display:flex;gap:8px;align-items:center;font-size:14px;padding:4px}
.cpTag{display:inline-block;background:var(--ice);color:var(--blu2);border-radius:999px;font-size:12px;font-weight:700;padding:1px 8px;margin-left:6px}
.cpSlots{display:flex;gap:6px;flex-wrap:wrap}.cpSlots button{border:1.5px solid var(--line);background:var(--bg);border-radius:10px;padding:8px 10px;font-weight:700;cursor:pointer;min-height:40px}
.cpSlots button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
:is([id^="cp-"],#caCB,#cpCliP,.pshO,.caF) :is(input:not([type=checkbox]):not([type=file]):not([type=radio]):not([type=range]),select){border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;background:var(--bg);font-size:16px;min-height:44px;width:100%;box-sizing:border-box}
.cpRow :is(input,select){width:auto;flex:1 1 160px}
.sgC{display:block}.sgH{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.sgL{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);margin-top:8px;padding-top:8px}
.sgL .sgT{flex:0 0 150px;display:flex;gap:4px;align-items:center}.sgL .sgT .cpTag{margin:0}.sgL .g{flex:1 1 220px;min-width:0}@media(max-width:600px){.sgL .sgT{flex-basis:100%}}.sgL .g small{display:block;color:var(--mut);font-size:13px}.sgL .sgIt{font-size:12px!important}.sgL .ac{display:flex;gap:6px;flex-wrap:wrap}.sgL .ac button{font-size:13px;padding:6px 10px}
.progRem{display:inline-block;border-radius:999px;padding:2px 9px;font-weight:800;font-size:13px}.progRem.verde{background:#dcf5e3;color:#116b32}.progRem.giallo{background:#fff3bf;color:#7a5b00}.progRem.arancio{background:#ffe1c2;color:#8a4500}.progRem.rosso{background:#ffd9d9;color:#9b1111}
.sgKs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.sgFilters{position:sticky;top:8px;z-index:6;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:10px;margin:0 0 12px;box-shadow:0 6px 18px rgba(11,13,18,.08)}@media(max-width:900px){.sgFilters{top:66px}}.sgSearch{width:100%;min-height:42px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:inherit;padding:8px 12px;margin:0 0 8px;box-sizing:border-box}.sgKs .chip.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}.sgKs .chip b{margin-left:4px}
.sgBar .caSeg{margin:0}.sgCH{font-size:17px;margin:16px 0 4px}
.sgFs{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:8px 0}.sgFs legend{font-weight:800;padding:0 6px}
.sgK{display:grid;grid-template-columns:minmax(200px,1.4fr) minmax(150px,1fr) minmax(200px,1.2fr);gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--line)}.sgK:last-child{border-bottom:0}
.sgOn{display:flex;gap:8px;align-items:center;font-weight:600}.sgD{display:flex;gap:6px;align-items:center;font-size:13px;color:var(--mut)}.sgD input{width:76px!important;min-height:38px!important}
@media(max-width:700px){.sgK{grid-template-columns:1fr}}
.cpZoom{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.85);display:grid;place-items:center;padding:16px}.cpZoom img{max-width:100%;max-height:100%;border-radius:12px}
</style>`);

  /* ---------------- nuove sezioni e voci di menu ---------------- */
  const SVG = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const ST = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const NEW = {
    notifiche: ['Notifiche', SVG(`<path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9" ${ST}/><path d="M10.3 21a1.94 1.94 0 003.4 0" ${ST}/>`)],
    segnali: ['Segnali', SVG(`<path d="M12 3l9 16H3z" ${ST}/><path d="M12 10v4M12 17h.01" ${ST}/>`)],
    agenda: ['Agenda', SVG(`<rect x="3" y="5" width="18" height="16" rx="2" ${ST}/><path d="M3 10h18M8 3v4M16 3v4" ${ST}/>`)],
    modelli: ['Modelli', SVG(`<rect x="4" y="3" width="16" height="18" rx="2" ${ST}/><path d="M8 8h8M8 12h8M8 16h5" ${ST}/>`)],
    automazioni: ['Automazioni', SVG(`<circle cx="6" cy="6" r="2.5" ${ST}/><circle cx="18" cy="18" r="2.5" ${ST}/><path d="M8.5 6H14a4 4 0 014 4v5.5M6 8.5V14a4 4 0 004 4h5.5" ${ST}/>`)]
  };
  const KEYS = Object.keys(NEW);
  const main = document.querySelector('main') || document.querySelector('.view')?.parentNode;
  KEYS.forEach(k => {
    if (!$('v-' + k) && main) main.insertAdjacentHTML('beforeend', `<section class="view" id="v-${k}"><div id="cp-${k}"><h1>${NEW[k][0]}</h1><p class="sub">Carico…</p></div></section>`);
    else if (!$('cp-' + k)) $('v-' + k).insertAdjacentHTML('beforeend', `<div id="cp-${k}"><h1>${NEW[k][0]}</h1><p class="sub">Carico…</p></div>`); // r305: ricaricando dentro la sezione, perf.js l'ha già creata con la sola copia salvata: mancava il riquadro vero
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav || nav.querySelector(`a[data-k="${k}"]`)) return;
      const a = document.createElement('a'); a.href = '#' + k; a.dataset.k = k; a.innerHTML = NEW[k][1] + NEW[k][0]; a.hidden = true;
      const acc = nav.querySelector('.acc'); acc ? nav.insertBefore(a, acc) : nav.appendChild(a);
    });
  });
  /* r209: chi ha già una sessione e apre #notifiche (o un'altra sezione del professionista) la vede subito, non «Oggi» per un secondo */
  try { const k0 = location.hash.slice(1).split(/[?&]/)[0]; const tok = localStorage.getItem('dcSignedIn') === '1' || Object.keys(localStorage).some(x => /^sb-.*-auth-token$/.test(x));
    if (KEYS.includes(k0) && $('v-' + k0) && tok && !(window.DC && window.DC.prof && window.DC.prof.role !== 'pro')) document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + k0)); } catch (e) {}
  function route() {
    const k = location.hash.slice(1); if (!KEYS.includes(k)) return;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + k));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === k));
    draw(k);
  }
  addEventListener('hashchange', () => { route(); groupNav(); });

  /* ---------------- barra laterale a gruppi ---------------- */
  const GROUPS = [
    ['Dashboard', ['dashboard', 'notifiche', 'segnali', 'agenda', 'quasar']],
    ['Clienti', ['clienti', 'foto', 'archivio', 'messaggi', 'anamnesi', 'mappa']],
    ['Programmi', ['allenamento', 'piani', 'modelli', 'viaggi']],
    ['Comunicazione', ['community', 'bacheca', 'automazioni', 'vetrina']],
    ['Strumenti', ['coach', 'profilo', 'abbonamento', 'collaboratori', 'idee', 'owner']]
  ];
  /* Gruppi lato cliente (Davide, 2026-12-11): stesse tre modalità del professionista.
     Dashboard e Profilo restano le prime due voci in ogni modalità. */
  const GROUPS_CLI = [
    ['Il tuo percorso', ['oggi', 'profilo', 'agenda', 'mappa', 'checkin', 'progressi', 'foto']], /* 16/12: Appuntamenti mancava da ogni gruppo e spariva con il menu a gruppi o a fisarmonica */
    ['I tuoi piani', ['allenamento', 'attivita', 'nutrizione', 'integrazione', 'viaggi']],
    ['Comunità', ['notifiche', 'messaggi', 'bacheca', 'community', 'coach', 'quasar']],
    ['Altro', ['anamnesi', 'dispositivi', 'abbonamento', 'trova', 'idee']]
  ];
  /* Rete di sicurezza: una voce di barra che non è in nessun gruppo finisce nell'ultimo gruppo, così una sezione nuova
     non sparisce mai con il menu «A gruppi» o «A fisarmonica» (prima succedeva ad Appuntamenti lato cliente). */
  function withRest(G) {
    const side = $('side'); if (!side) return G; const known = new Set(G.flatMap(g => g[1]));
    const rest = [...side.querySelectorAll('a[data-k]')].map(a => a.dataset.k).filter(k => k && !known.has(k));
    return rest.length ? G.map((g, i) => i === G.length - 1 ? [g[0], [...g[1], ...rest]] : g) : G;
  }
  const groups = () => withRest(isPro() ? GROUPS : GROUPS_CLI);
  let closed = []; try { closed = JSON.parse(localStorage.getItem('cpNavC') || '[]'); } catch (e) {}
  const MODES = [['gruppi', 'A gruppi', 'Gruppi che apri e chiudi; sul telefono un tasto per gruppo apre l\'elenco.'], ['fisa', 'A fisarmonica', 'Tocchi un gruppo e le sue voci si aprono sotto; gli altri si chiudono.'], ['tutto', 'Tutto visibile', 'Tutte le voci sempre in vista, come prima.']];
  const modeKey = () => { const id = (dc().me || {}).id; return (isPro() ? 'cpNavM' : 'cpNavMcli') + (id ? ':' + id : ''); }; /* AX r43: scelta legata all'account; chi ha scelto esplicitamente la ritrova in prefs.navMode, chi non ha scelto parte da «Tutto visibile» */
  let mode = 'tutto', openG = null; // default: Tutto visibile (vista attuale) finché l'utente non sceglie
  function loadMode() { const p = (dc().prof || {}).prefs || {}; const saved = p.navMode || (() => { try { return localStorage.getItem(modeKey()); } catch (e) { return null; } })(); mode = MODES.some(x => x[0] === saved) ? saved : 'tutto'; }
  let sigCount = 0;
  const grpOf = k => groups().findIndex(g => g[1].includes(k));
  /* numero del gruppo = somma dei numeri delle sue voci (Segnali, Agenda, Messaggi, ...), così si vede da dove arrivano */
  /* Notifiche mostra il totale di tutte le sezioni: non entra nella somma del gruppo, altrimenti conterebbe due volte */
  const grpN = gi => window.NB ? groups()[gi][1].reduce((s, k) => s + (k === 'notifiche' ? 0 : NB.count(k)), 0) : 0;
  function groupCounts() {
    const put = (el, n) => { if (!el) return; let b = el.querySelector(':scope > .n'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'n'; const i = el.querySelector(':scope > i'); i ? el.insertBefore(b, i) : el.appendChild(b); } if (b.textContent !== String(n)) b.textContent = n; };
    document.querySelectorAll('nav.side .cpGH[data-g]').forEach(h => put(h, grpN(+h.dataset.g)));
    document.querySelectorAll('.tabs .cpTG[data-gi]').forEach(g => put(g, grpN(+g.dataset.gi)));
    // voci copiate nei menu aperti (fisarmonica, foglio del gruppo, riga sopra la barra)
    document.querySelectorAll('.tabs a.cpTI, .cpSub a, .cpSh .bx a').forEach(c => { const k = (c.getAttribute('href') || '').slice(1), n = window.NB ? NB.count(k) : 0; let b = c.querySelector('.ch-badge'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge'; c.appendChild(b); } if (b.textContent !== String(n)) b.textContent = n; });
  }
  addEventListener('dc-nb', groupCounts);
  /* Segnali critici e richieste in Agenda: contano solo quelli non ancora visti; spariscono quando apri la sezione */
  const monK = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const sigKey = s => `sig:${s.c.id}:${s.k}:${s.since || monK()}`;
  /* Quali segnali fanno il numero rosso: lo sceglie il coach in Notifiche > Numero rosso (di base tutti) */
  const nbPrefs = () => (((dc().prof || {}).prefs || {}).notify || {}).badge || {};
  const sigBadge = () => { const b = nbPrefs(), cats = b.sigCats || {}, kinds = b.sigKinds || {}, min = +b.sigSev || 1; return signals().filter(s => s.sev >= min && cats[s.cat] !== false && kinds[s.k] !== false); };
  const apKey = a => 'ap:' + a.id;
  const reqs = () => D ? D.appts.filter(a => a.status === 'requested' && new Date(a.starts_at) > Date.now()) : [];
  function nbCoach() {
    if (!window.NB) return; if (!isPro() || !D) { NB.set('segnali', 0); NB.set('agenda', 0); return; }
    const S3 = sigBadge();
    sigCount = S3.length;
    NB.set('segnali', S3.filter(s => !NB.seen(sigKey(s))).length);
    NB.set('agenda', reqs().filter(a => !NB.seen(apKey(a))).length);
    NB.set('allenamento', (D.logs || []).filter(l => !l.seen_at).length);
    NB.set('clienti', (D.cl || []).filter(c => c.created_at && Date.now() - new Date(c.created_at) < 30 * 864e5 && !NB.seen('cl:' + c.id)).length);
  }
  function seeHere(k) {
    if (!window.NB || !D || location.hash !== '#' + k || document.hidden) return;
    if (k === 'segnali') NB.see(signals().map(sigKey), 'segnali');
    if (k === 'agenda') NB.see(reqs().map(apKey), 'agenda');
    if (k === 'clienti') NB.see((D.cl || []).map(c => 'cl:' + c.id), 'clienti');
    nbCoach();
  }
  document.addEventListener('visibilitychange', () => { const k = location.hash.slice(1); if (k === 'segnali' || k === 'agenda' || k === 'clienti') seeHere(k); });
  addEventListener('hashchange', () => { if (location.hash === '#clienti') setTimeout(() => seeHere('clienti'), 1200); });
  addEventListener('dc-auth', () => { loadMode(); groupNav(); if (!isPro()) nbCoach(); });
  try { loadMode(); } catch (e) {}
  function setMode(m) {
    mode = m; try { localStorage.setItem(modeKey(), m); } catch (e) {}
    const d = dc(); if (d.sb && d.me && d.prof) { const prefs = Object.assign({}, d.prof.prefs || {}, { navMode: m }); d.prof.prefs = prefs; d.sb.from('profiles').update({ prefs }).eq('id', d.me.id).then(() => {}, () => {}); }
    groupNav(); toast('Menu: ' + MODES.find(x => x[0] === m)[1].toLowerCase());
  }
  const modeHtml = () => `<div class="cpMd"><b>Come vuoi il menu?</b>${MODES.map(([k, t, d]) => `<button type="button" data-md="${k}" class="${mode === k ? 'on' : ''}"><span>${t}</span><small>${d}</small></button>`).join('')}</div>`;
  function modePanel() {
    const bk = document.createElement('div'); bk.className = 'nvBk'; const d = document.createElement('div'); d.className = 'nvP'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Stile del menu');
    d.innerHTML = modeHtml() + '<button type="button" class="w" data-x>Chiudi</button>'; const close = () => { bk.remove(); d.remove(); };
    bk.onclick = close; d.querySelector('[data-x]').onclick = close; document.body.append(bk, d);
  }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('nvP') && !n.querySelector('.cpMd')) n.insertAdjacentHTML('beforeend', modeHtml()); }))).observe(document.body, { childList: true });
  /* scelte dell'utente su voci nascoste e ordine (navedit.js): w = 'side' barra laterale, 'tabs' barra in basso */
  const vis = (a, w) => !!a && !a.hidden && !(window.NAVED && NAVED.off(a.dataset.k, w));
  const srt = (ks, w) => window.NAVED ? NAVED.sort(ks, w) : ks;
  function closeSub() { document.querySelectorAll('.cpSub').forEach(x => x.remove()); }
  function groupNav() {
    const side = $('side'), tabs = $('tabs'); if (!side) return;
    side.querySelectorAll('.cpGH,.cpMB').forEach(x => x.remove()); side.querySelectorAll('a.cpHide').forEach(a => a.classList.remove('cpHide'));
    if (tabs) { tabs.querySelectorAll('.cpTG,.cpTI').forEach(x => x.remove()); tabs.querySelectorAll('a.cpHide').forEach(a => a.classList.remove('cpHide')); }
    closeSub();
    const cur = location.hash.slice(1); const cg = grpOf(cur);
    if (mode === 'fisa' && openG === null) openG = cg >= 0 ? cg : 0;
    groups().forEach(([lab, ks], gi) => {
      const items = srt(ks, 'side').map(k => side.querySelector(`a[data-k="${k}"]`)).filter(a => vis(a, 'side')); if (!items.length) return;
      const open = mode === 'tutto' ? true : mode === 'fisa' ? gi === openG : (ks.includes(cur) || !closed.includes(gi));
      const h = document.createElement(mode === 'tutto' ? 'div' : 'button'); if (mode !== 'tutto') h.type = 'button';
      h.className = 'cpGH' + (open ? '' : ' cpC') + (mode === 'tutto' ? ' cpStatic' : ''); h.dataset.g = gi;
      h.title = lab + ': ' + ks.filter(k=>k!=='notifiche'&&NB.count(k)).map(k=>k+' '+NB.count(k)).join(' · '); h.innerHTML = `<span>${lab}</span>${grpN(gi) ? `<span class="n" title="${h.title}">${grpN(gi)}</span>` : ''}${mode === 'tutto' ? '' : '<i>▾</i>'}`; if (mode !== 'tutto') h.setAttribute('aria-expanded', open);
      side.insertBefore(h, items[0]);
      let ref = h; items.forEach(a => { ref.after(a); ref = a; if (!open) a.classList.add('cpHide'); });
    });
    const last = [...side.querySelectorAll('a[data-k]')].filter(a => !a.hidden && groups().some(g => g[1].includes(a.dataset.k))).pop();
    if (last) { const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'cpGH cpMB'; mb.innerHTML = '<span>☰ Stile del menu</span>'; mb.onclick = modePanel; (last.classList.contains('cpHide') ? side.querySelectorAll('.cpGH:not(.cpMB)')[side.querySelectorAll('.cpGH:not(.cpMB)').length - 1] : last).after(mb); }
    if (!tabs || mode === 'tutto') return;
    const keepFirst = isPro() ? [] : ['oggi', 'profilo']; // cliente: Dashboard e Profilo sempre dirette e prime
    tabs.querySelectorAll('a[data-k]').forEach(a => { if (!a.hidden && !keepFirst.includes(a.dataset.k)) a.classList.add('cpHide'); });
    const acc = tabs.querySelector('.acc,.nvCfg');
    groups().forEach(([lab, ks], gi) => {
      const its = srt(ks, 'tabs').map(k => tabs.querySelector(`a[data-k="${k}"]`)).filter(a => vis(a, 'tabs')); if (!its.length) return;
      const g = document.createElement('a'); g.className = 'cpTG' + (ks.includes(cur) ? ' on' : ''); g.href = '#' + its[0].dataset.k; g.dataset.gi = gi;
      g.innerHTML = (its[0].querySelector('svg') || { outerHTML: '' }).outerHTML + lab + (grpN(gi) ? `<span class="n">${grpN(gi)}</span>` : '');
      acc ? tabs.insertBefore(g, acc) : tabs.appendChild(g);
      if (mode === 'fisa' && gi === openG && !horiz()) its.forEach(a => { const c = document.createElement('a'); c.className = 'cpTI' + (a.dataset.k === cur ? ' on' : ''); c.href = '#' + a.dataset.k; c.innerHTML = a.innerHTML; acc ? tabs.insertBefore(c, acc) : tabs.appendChild(c); });
    });
  }
  const horiz = () => { const t = $('tabs'); if (!t) return true; const r = t.getBoundingClientRect(); return r.width >= r.height; };
  function subRow(gi) {
    closeSub(); const [lab, ks] = groups()[gi]; const t = $('tabs'); const cur = location.hash.slice(1);
    const r = document.createElement('div'); r.className = 'cpSub'; r.setAttribute('role', 'menu'); r.setAttribute('aria-label', lab);
    r.style.bottom = (innerHeight - t.getBoundingClientRect().top) + 'px';
    r.innerHTML = srt(ks, 'tabs').map(k => $('side').querySelector(`a[data-k="${k}"]`)).filter(a => vis(a, 'tabs')).map(a => `<a href="#${a.dataset.k}" data-k="${a.dataset.k}" class="${a.dataset.k === cur ? 'on' : ''}">${a.innerHTML}</a>`).join(''); // r161: data-k anche nelle copie, badge doppi aggiornati
    r.onclick = e => { if (e.target.closest('a')) closeSub(); }; document.body.appendChild(r);
  }
  document.addEventListener('click', e => {
    const md = e.target.closest('[data-md]'); if (md) { setMode(md.dataset.md); document.querySelectorAll('[data-md]').forEach(b => b.classList.toggle('on', b.dataset.md === mode)); return; }
    const h = e.target.closest('nav.side .cpGH:not(.cpStatic):not(.cpMB)');
    if (h) { const gi = +h.dataset.g;
      if (mode === 'fisa') openG = openG === gi ? -1 : gi;
      else { closed = closed.includes(gi) ? closed.filter(x => x !== gi) : [...closed, gi]; try { localStorage.setItem('cpNavC', JSON.stringify(closed)); } catch (er) {} }
      return groupNav(); }
    if (!e.target.closest('.cpSub') && !e.target.closest('.tabs .cpTG')) closeSub();
    const g = e.target.closest('.tabs .cpTG');
    if (g) {
      e.preventDefault(); const gi = +g.dataset.gi;
      if (mode === 'fisa') { if (horiz()) { if (document.querySelector('.cpSub') && openG === gi) { openG = -1; return closeSub(); } openG = gi; return subRow(gi); } openG = openG === gi ? -1 : gi; return groupNav(); }
      const [lab, ks] = groups()[gi]; const cur = location.hash.slice(1);
      const o = document.createElement('div'); o.className = 'cpSh';
      o.innerHTML = `<div class="bx" role="dialog" aria-label="${lab}"><b>${lab}</b>${srt(ks, 'tabs').map(k => $('side').querySelector(`a[data-k="${k}"]`)).filter(a => vis(a, 'tabs')).map(a => `<a href="#${a.dataset.k}" data-k="${a.dataset.k}" class="${a.dataset.k === cur ? 'on' : ''}">${a.innerHTML}</a>`).join('')}</div>`; // r161
      o.onclick = ev => { if (ev.target === o || ev.target.closest('a')) o.remove(); };
      document.body.appendChild(o);
    }
  });
  addEventListener('dc-auth', () => { const p = dc().prof; const m = p && p.prefs && p.prefs.navMode; if (m && m !== mode && MODES.some(x => x[0] === m)) { mode = m; try { localStorage.setItem(modeKey(), m); } catch (e) {} groupNav(); } });

  /* ---------------- dati del coach ---------------- */
  let D = null, Dload = null, noBg = false, mustFetch = false;
  /* Disegno immediato con i dati in memoria o dell'ultima visita (IndexedDB), aggiornamento in sottofondo.
     Dopo una modifica (refresh) invece si aspettano i dati nuovi, lasciando a schermo quelli di prima. */
  async function prime(box, again, fresh = true) {
    if (noBg) return; const { me } = dc(); if (!me) return;
    if (!D && !mustFetch) { // cache subito (SWR con tetto 1,5 s, poi DCACHE): la lista precedente non aspetta la rete
      let c = null;
      if (window.SWR) { try { c = await withTimeout(window.SWR.get('cp:' + me.id), 1500); } catch (e) {} }
      if (!c && window.DCACHE) { try { c = window.DCACHE.peek('cp:' + me.id); } catch (e) {} }
      if (c && !D && dc().me && dc().me.id === me.id) { D = c; nbCoach(); groupNav(); }
    }
    if (!D) {
      if (box && !box.querySelector('h1,h2,h3,.c')) box.innerHTML = '<p class="note">Carico…</p>';
      /* AX r43: come coachapp (AT) — al primo carico post-login un secondo tentativo silenzioso con tetto più largo prima di mostrare l'errore; load() riusa la promessa in corso, una promessa già fallita viene azzerata e riprovata. */
      let loaded = false;
      for (const cap of [12000, 30000]) {
        try { await withTimeout(load(true), cap); loaded = true; break; }
        catch (e) { if (D) { loaded = true; break; } if (!e || e.message !== 'timeout') Dload = null; }
      }
      if (!loaded) { // sblocco UI: errore chiaro + riprova, mai «Carico…» infinito
        const hasContent = box && box.querySelector('h1,h2,h3,.c,.kpi,table');
        if (box && !D && !hasContent) { box.innerHTML = '<h1>Caricamento non riuscito</h1><p class="note">La rete sta impiegando troppo tempo. Controlla la connessione e riprova: i tuoi dati non sono stati toccati.</p><button type="button" class="btn" data-cp-retry="1">Riprova</button>';
          const rb = box.querySelector('[data-cp-retry]'); if (rb) rb.onclick = () => { Dload = null; prime(box, again, fresh).then(() => again && again()); }; }
        else if (box && !D) { let n = box.querySelector('.cpStale'); if (!n) { n = document.createElement('p'); n.className = 'note cpStale'; box.prepend(n); }
          n.innerHTML = 'Aggiornamento lento: stai vedendo gli ultimi dati caricati. <button type="button" class="btn ghost" data-cp-retry="1">Riprova</button>';
          const rb = n.querySelector('[data-cp-retry]'); if (rb) rb.onclick = () => { Dload = null; prime(box, again, fresh).then(() => again && again()); }; }
        return;
      }
      mustFetch = false; return;
    }
    if (!fresh) return;
    const was = D, k = location.hash;
    load(true).then(n => { if (!n || n === was || location.hash !== k || window.SWR.same(was, n) || window.SWR.busy(box)) return; noBg = true; Promise.resolve(again()).finally(() => { noBg = false; }); });
  }
  async function load(force) {
    if (D && !force) return D; if (Dload) return Dload;
    const { sb, me } = dc(); const since = iso(new Date(Date.now() - 45 * DAY));
    Dload = (async () => {
      /* r28: due ondate (AJ) + query limitate ai propri clienti (AK, niente scansioni complete) */
      const [cl, cc, groups] = await Promise.all([
        q(sb.from('profiles').select('id,name,created_at,info').eq('pro_id', me.id).order('name')),
        q(sb.from('coach_clients').select('*').eq('pro_id', me.id)),
        q(sb.from('client_groups').select('id,name,parent_id').eq('pro_id', me.id).order('name'))
      ]);
      const cids = (cl || []).map(c => c.id);
      const gids = (groups || []).map(g => g.id);
      // prima ondata: solo ciò che serve a dipingere subito liste e scheda cliente;
      // il resto (segnali: foto, log, messaggi, pesate, salute) arriva in sottofondo
      const [members, forms, wk, mp, sp] = await Promise.all([
        gids.length ? q(sb.from('group_members').select('group_id,client_id').in('group_id', gids)) : Promise.resolve([]),
        q(sb.from('forms').select('id,title,kind').eq('pro_id', me.id).order('title')),
        q(sb.from('workouts').select('id,client_id,name,archived,weeks,start_date').eq('pro_id', me.id)),
        q(sb.from('meal_plans').select('client_id,updated_at,start:summ->>start,nweeks:summ->>nweeks,weeks:summ->>weeks,summ').eq('pro_id', me.id)).then(r => r && !r.some(x => !x.summ) ? r.map(({ summ, ...x }) => x) : q(sb.from('meal_plans').select('client_id,updated_at,start:plan->>start,nweeks:plan->>nweeks,weeks:plan->>weeks').eq('pro_id', me.id))),
        q(sb.from('supp_plans').select('client_id,updated_at,start:plan->>start,nweeks:plan->>nweeks').eq('pro_id', me.id))
      ]);
      D = { ok: cc !== null, cl: cl || [], cc: cc || [], tasks: [], events: [], goals: [], photos: [], ss: [], appts: [], logs: (D && D.logs) || [], msg: (D && D.msg) || [], diary: [], wk: wk || [], csubs: [], health: [], forms: forms || [], fasg: [], groups: groups || [], members: members || [], hours: null, mp: mp || null, sp: sp || null, wi: [], fdone: [] };
      if (!cl && D) { Dload = null; return D; } // rete assente: restano i dati che ci sono
      Dload = null; nbCoach(); groupNav(); if (window.DPERF) DPERF.navData(location.hash.slice(1) || 'dashboard');
      // seconda ondata in sottofondo: completa D e aggiorna badge/segnali senza bloccare la schermata
      (async () => {
        try {
          const [tasks, events, goals, photos, ss, appts, logs, msg, diary, csubs, health, fasg, hours, wi, fdone] = await Promise.all([
            q(sb.from('client_tasks').select('*').eq('pro_id', me.id).order('created_at', { ascending: false })),
            q(sb.from('client_events').select('*').eq('pro_id', me.id).order('day', { ascending: false })),
            q(sb.from('client_goals').select('*').eq('pro_id', me.id).order('created_at', { ascending: false })),
            q(sb.from('progress_photos').select('id,client_id,pro_id,path,angle,taken_on,weight,note,seen_at').eq('pro_id', me.id).order('taken_on', { ascending: false }).limit(5000)), // tutto lo storico (394 foto da Coach Plus): con 300 alcuni clienti restavano senza foto nella scheda
            q(sb.from('signal_state').select('*').eq('pro_id', me.id)),
            q(sb.from('appointments').select('*').eq('pro_id', me.id).gte('ends_at', new Date(Date.now() - 60 * DAY).toISOString()).order('starts_at')),
            q(sb.from('workout_logs').select('id,client_id,workout_id,name,data,feeling,note,done_at,seen_at').eq('pro_id', me.id).order('done_at', { ascending: false }).limit(500)),
            q(sb.from('messages').select('id,client_id,sender,created_at,read_at').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(1000)),
            q(sb.from('food_diary').select('client_id,day').eq('pro_id', me.id).gte('day', since)),
            q(sb.from('client_subs').select('*').eq('pro_id', me.id)),
            cids.length ? q(sb.from('health_days').select('client_id,day,data').in('client_id', cids).gte('day', iso(new Date(Date.now() - 22 * DAY)))) : Promise.resolve([]),
            q(sb.from('form_assign').select('id,client_id,title,status,due_date,created_at').eq('pro_id', me.id).eq('status', 'todo')),
            q(sb.from('pro_hours').select('*').eq('pro_id', me.id).maybeSingle()),
            cids.length ? q(sb.from('weigh_ins').select('client_id,day,kg').in('client_id', cids).gte('day', iso(new Date(Date.now() - 90 * DAY))).order('day', { ascending: false }).limit(2000)) : Promise.resolve([]),
            q(sb.from('form_assign').select('id,client_id,title,kind,done_at,seen_at').eq('pro_id', me.id).eq('status', 'done').order('done_at', { ascending: false }).limit(200))
          ]);
          if (!D || !dc().me || dc().me.id !== me.id) return;
          Object.assign(D, { tasks: tasks || [], events: events || [], goals: goals || [], photos: photos || [], ss: ss || [], appts: appts || [], logs: (logs && logs.length) ? logs : (D.logs || []), msg: msg || [], diary: diary || [], csubs: csubs || [], health: health || [], fasg: fasg || [], hours, wi: wi || [], fdone: fdone || [] });
          if (window.SWR) window.SWR.set('cp:' + me.id, D);
          nbCoach(); groupNav();
          try { dispatchEvent(new CustomEvent('dc-cp-loaded')); } catch (e) {}
        } catch (e) { /* i segnali arrivano alla prossima apertura */ }
      })();
      return D;
    })();
    return Dload;
  }
  if (window.PERF) PERF.prefetch(() => { const dc = window.DC; if (dc && dc.me && dc.prof && dc.prof.role === 'pro') load(true); }); /* r199: niente prefetch senza professionista collegato (errore 'null id' da scollegato) */ // scalda la cache: il primo click è istantaneo
  /* r215: ridisegno coi dati appena arrivati SENZA un nuovo caricamento. Prima drawSegnali → prime → load → dc-cp-loaded → drawSegnali
     girava all'infinito: su PC i tasti di Segnali cambiavano di continuo e il clic cadeva su un tasto già sostituito. */
  addEventListener('dc-cp-loaded', () => { if (location.hash !== '#segnali' || noBg) return; const b = $('cp-segnali'); if (!b) return; noBg = true; Promise.resolve(drawSegnali(b)).finally(() => { noBg = false; }); });
  const nm = id => ((D && D.cl.find(c => c.id === id)) || {}).name || 'Cliente';
  const meta = id => (D && D.cc.find(x => x.client_id === id)) || { client_id: id, ctype: '', active: true, notes: '' };
  const sendMsg = async (cid, body) => { const { sb, me, prof } = dc(); return q(sb.from('messages').insert(isPro() ? { client_id: cid, pro_id: me.id, sender: me.id, body } : { client_id: me.id, pro_id: prof.pro_id, sender: me.id, body })); };

  /* ---------------- segnali ---------------- */
  const SGN = () => window.SIGNALS;
  const SIG = new Proxy({}, { get: (o, k) => ((SGN() && SGN().KINDS[k]) || {}).label || String(k) });
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  const hv = (d, keys) => { for (const k of keys) { const v = d && (d[k] ?? (d.summary && d.summary[k])); const n = num(v); if (n != null) return n; } return null; };
  /* Calcolo in web/signals.js (uguale a quello degli avvisi fuori dall'app). Le scelte del coach sono in prefs.sigCfg. */
  function signals() { return D && SGN() ? SGN().compute(D, (dc().prof || {}).prefs || {}) : []; }
  const savePrefs = async patch => {
    const d = dc(); if (!d.sb || !d.me || !d.prof) return false;
    const prefs = Object.assign({}, d.prof.prefs || {}, patch); d.prof.prefs = prefs;
    const r = await d.sb.from('profiles').update({ prefs }).eq('id', d.me.id); if (r.error) { toast('Non salvato: ' + r.error.message); return false; } return true;
  };
  let sigF = 'all', sigCat = 'all', sigKind = 'all', sigQ = '', sigView = localStorage.getItem('cpSigV') || 'cliente', sigCfgOpen = false;
  const sigFiltered = () => signals().filter(s => (sigF === 'all' || String(s.sev) === sigF) && (sigCat === 'all' || s.cat === sigCat) && (sigKind === 'all' || s.k === sigKind));
  const sigLine = (s, isNew, withName) => `<div class="sgL"><span class="sgT"><span class="cpSev c${s.sev}">${SGN().SEVL[s.sev]}</span>${isNew(s) ? '<span class="cpTag">nuovo</span>' : ''}</span>
      <div class="g">${withName ? `<b>${esc(s.c.name)}</b> · ` : ''}<b>${esc(SIG[s.k])}</b><small>${esc(s.txt)}${s.prog ? ` <span class="progRem ${s.prog.color}">${s.prog.done}/${s.prog.total} · mancano ${s.prog.remain}</span>` : ''}</small>${s.items.length ? `<small class="sgIt">${s.items.map(esc).join(' · ')}</small>` : ''}</div>
      <div class="ac">${withName ? `<button class="btn" data-a="open:${s.c.id}">Scheda</button><button class="btn ghost" data-a="chat:${s.c.id}" title="Scrivi a ${esc(s.c.name)}">Scrivi</button>` : ''}<button class="chip" data-a="sig:${s.c.id}:${s.k}:done">Risolto</button><button class="chip" data-a="sig:${s.c.id}:${s.k}:snoozed">Rimanda</button><button class="chip" data-a="sig:${s.c.id}:${s.k}:ignored" title="Questo segnale per questo cliente non compare più">Non mi interessa</button>${isNew(s) ? `<button class="nbKeep" data-keep="${esc(sigKey(s))}" data-ks="segnali" title="Il numero resta sulla voce Segnali finché non riapri la sezione">Tieni come nuovo</button>` : ''}</div></div>`;
  async function drawSegnali(box) {
    await prime(box, () => drawSegnali(box)); if (!D.ok) { box.innerHTML = '<h1>Segnali</h1>' + dbMissing; return; }
    if (!SGN()) { box.innerHTML = '<h1>Segnali</h1><p class="note">Carico…</p>'; return; }
    const pk = sessionStorage.getItem('cpSigKind'); if (pk && SGN().KINDS[pk]) { sessionStorage.removeItem('cpSigKind'); sigKind = pk; sigCat = SGN().KINDS[pk].cat; sigF = 'all'; }
    const All = signals(), V = sigFiltered(), G = SGN();
    const bset = new Set(sigBadge().map(sigKey));
    const isNew = s => window.NB && bset.has(sigKey(s)) && !NB.seen(sigKey(s));
    const cnt = f => All.filter(f).length;
    const kindsHere = G.ORDER.filter(k => sigCat === 'all' || G.KINDS[k].cat === sigCat).map(k => [k, cnt(s => s.k === k)]).filter(x => x[1]);
    let list = '';
    if (sigView === 'cliente') {
      const by = new Map(); V.forEach(s => { if (!by.has(s.c.id)) by.set(s.c.id, []); by.get(s.c.id).push(s); });
      list = [...by.values()].map(L => { const c = L[0].c; return `<div class="cpI sgC"><div class="sgH"><span class="av">${esc(ini(c.name))}</span><div class="g"><b>${esc(c.name)}</b><small>${L.length === 1 ? '1 segnale' : L.length + ' segnali'}</small></div><div class="ac"><button class="btn" data-a="open:${c.id}">Scheda</button><button class="btn ghost" data-a="chat:${c.id}" title="Scrivi a ${esc(c.name)}">Scrivi</button></div></div>${L.map(s => sigLine(s, isNew, false)).join('')}</div>`; }).join('');
    } else {
      list = G.CATS.filter(c => sigCat === 'all' || c[0] === sigCat).map(([ck, cl]) => {
        const ks = G.ORDER.filter(k => G.KINDS[k].cat === ck).map(k => [k, V.filter(s => s.k === k)]).filter(x => x[1].length); if (!ks.length) return '';
        return `<h2 class="sgCH">${esc(cl)}</h2>${ks.map(([k, L]) => `<div class="cpI sgC"><div class="sgH"><div class="g"><b>${esc(G.KINDS[k].label)}</b><small>${L.length === 1 ? '1 cliente' : L.length + ' clienti'}</small></div></div>${L.map(s => sigLine(s, isNew, true)).join('')}</div>`).join('')}`;
      }).join('');
    }
    /* r237 Davide: Scadenze solo programmi attuali (iniziati e non scaduti), uno per cliente:
       niente scaduti/passati ne' futuri non ancora partiti. */
    const nowMs = Date.now();
    const progRows = (D.cl || []).flatMap(c => { const cur = (G.progProgress ? G.progProgress(D.wk, D.logs, c.id) : [])
        .filter(g => g.end && g.start && g.start <= nowMs && g.end > nowMs)
        .sort((a, b) => b.start - a.start)[0]; return cur ? [{ c, g: cur }] : []; })
      .sort((a, b) => a.g.remain - b.g.remain || a.g.end - b.g.end || String(a.c.name).localeCompare(String(b.c.name)));
    const progHtml = progRows.length ? `<h2 class="sgCH">Scadenze programmi di allenamento</h2><p class="note" style="margin:0 0 6px">Solo i programmi attuali (iniziati e non scaduti), uno per cliente, in ordine di sedute mancanti. Colore sui mancanti: verde oltre 15, giallo 10–15, arancio 5–9, rosso sotto 5.</p><div class="cpL">${progRows.map(({ c, g }) => `<div class="cpI"><span class="av">${esc(ini(c.name))}</span><div class="g"><b>${esc(c.name)}</b><small>Scadenza ${fmtD(g.end)} · ${g.list.length} ${g.list.length === 1 ? 'scheda' : 'schede'} · ${g.weeks} settimane</small></div><span class="progRem ${g.color}" data-prog-remain="${g.remain}">${g.done}/${g.total} svolti · mancano ${g.remain}</span><div class="ac"><button class="btn" data-a="open:${c.id}">Scheda</button></div></div>`).join('')}</div>` : '';
    const sgHtml = `<h1>Segnali</h1><p class="sub">I clienti che hanno bisogno di te adesso, calcolati da allenamenti, diario, chat, programmi, piani, abbonamenti, pesate e dati dei wearable. Scegli tu quali segnali vedere, per quali clienti e con quale soglia.</p>
      <div class="sgFilters" data-pt-keep><input type="search" class="sgSearch" data-sg-search placeholder="Cerca cliente nei segnali…" aria-label="Cerca cliente nei segnali" value="${esc(sigQ)}">
      <div class="caSeg sgCats">${[['all', 'Tutti', All.length], ...G.CATS.map(c => [c[0], c[3], cnt(s => s.cat === c[0])])].map(t => `<button type="button" data-sc="${t[0]}" class="${sigCat === t[0] ? 'on' : ''}">${esc(t[1])} ${t[2]}</button>`).join('')}</div>
      ${kindsHere.length > 1 ? `<div class="sgKs">${[['all', 'Tutte le sottocategorie', kindsHere.reduce((a, x) => a + x[1], 0)], ...kindsHere.map(([k, n]) => [k, G.KINDS[k].label, n])].map(t => `<button type="button" class="chip${sigKind === t[0] ? ' on' : ''}" data-sk="${t[0]}">${esc(t[1])} <b>${t[2]}</b></button>`).join('')}</div>` : ''}
      <div class="cpRow sgBar"><div class="caSeg">${[['all', 'Ogni gravità'], ['3', 'Critici ' + cnt(s => s.sev === 3)], ['2', 'Medi ' + cnt(s => s.sev === 2)], ['1', 'Bassi ' + cnt(s => s.sev === 1)]].map(t => `<button type="button" data-sf="${t[0]}" class="${sigF === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
        <div class="caSeg">${[['cliente', 'Per cliente'], ['tipo', 'Per tipo']].map(t => `<button type="button" data-sv="${t[0]}" class="${sigView === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>
        <span style="flex:1"></span><button class="btn ghost" data-a="sig-cfg">${sigCfgOpen ? 'Chiudi personalizzazione' : 'Personalizza segnali'}</button>${V.length ? '<button class="btn ghost" data-a="sig-snoozeall">Rimanda questi di 7 giorni</button>' : ''}</div></div>
      ${sigCfgOpen ? sigCfgHtml() : ''}
      ${progHtml}<div class="cpL">${list || '<p class="note">Nessun segnale con questi filtri. Tutti i clienti sono in carreggiata.</p>'}</div>
      <p class="note">Risolto: sparisce finché non succede qualcosa di nuovo (al massimo 7 giorni). Rimanda: torna tra 7 giorni. Non mi interessa: questo tipo di segnale per questo cliente non compare più. Se un programma è diviso in più schede trovi una riga sola, con le schede elencate sotto. Il numero sulla voce Segnali conta i segnali nuovi che hai scelto in Notifiche &gt; Numero rosso e si azzera quando apri questa pagina, tranne quelli che tieni come nuovi.</p>`;
    if (box._sgHtml !== sgHtml || !box.querySelector('.sgBar')) { box.innerHTML = sgHtml; box._sgHtml = sgHtml; } // r215: stessa pagina = DOM intatto, i tasti restano cliccabili
    seeHere('segnali');
  }
  /* pannello Personalizza: sottocategorie accese, gravità, soglie, clienti tenuti d'occhio */
  function sigCfgHtml() {
    const G = SGN(), c = G.cfgOf((dc().prof || {}).prefs || {});
    const cli = D.cl.filter(x => meta(x.id).active !== false);
    const gl = D.groups || [];
    return `<div class="cpBox sgCfg" id="sgCfg"><h3>Personalizza segnali</h3><p class="note">Spegni quello che non ti serve, cambia la gravità o la soglia in giorni. Le scelte valgono su tutti i tuoi dispositivi e per gli avvisi fuori dall'app.</p>
      ${G.CATS.map(([ck, cl, cd]) => `<fieldset class="sgFs"><legend>${esc(cl)}</legend><small class="note">${esc(cd)}</small>${G.ORDER.filter(k => G.KINDS[k].cat === ck).map(k => { const K = G.KINDS[k]; return `<div class="sgK"><label class="sgOn"><input type="checkbox" data-cf="on" data-kk="${k}" ${c.off[k] ? '' : 'checked'}> ${esc(K.label)}</label>
        <select data-cf="sev" data-kk="${k}" aria-label="Gravità di ${esc(K.label)}"><option value="">Gravità automatica</option>${[3, 2, 1].map(v => `<option value="${v}" ${+c.sev[k] === v ? 'selected' : ''}>Sempre ${G.SEVL[v].toLowerCase()}</option>`).join('')}</select>
        ${K.days != null ? `<label class="sgD"><input type="number" min="0" max="120" data-cf="days" data-kk="${k}" value="${c.days[k] != null ? esc(c.days[k]) : K.days}" aria-label="Soglia in giorni"> ${esc(K.dlab)}</label>` : '<span class="note sgD">soglia automatica</span>'}</div>`; }).join('')}</fieldset>`).join('')}
      <fieldset class="sgFs"><legend>Per quali clienti</legend>
        <div class="cpRow">${[['all', 'Tutti i clienti attivi'], ['groups', 'Solo alcuni gruppi'], ['clients', 'Solo alcuni clienti']].map(([v, l]) => `<label class="chip"><input type="radio" name="sgScope" value="${v}" ${c.scope === v ? 'checked' : ''}> ${l}</label>`).join('')}</div>
        <div data-scope="groups" ${c.scope === 'groups' ? '' : 'hidden'}>${gl.length ? `<div class="cpChk">${gl.map(g => `<label><input type="checkbox" data-sg="${g.id}" ${c.groups.map(Number).includes(g.id) ? 'checked' : ''}> ${g.parent_id ? '↳ ' : ''}${esc(g.name)}</label>`).join('')}</div>` : '<p class="note">Non hai ancora gruppi di clienti.</p>'}</div>
        <div data-scope="clients" ${c.scope === 'clients' ? '' : 'hidden'}><input type="search" placeholder="Cerca cliente" data-sgq><div class="cpChk">${cli.map(x => `<label data-n="${esc(x.name.toLowerCase())}"><input type="checkbox" data-scl="${x.id}" ${c.clients.includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div></div>
        <details><summary>Escludi clienti da tutti i segnali (${c.excl.length})</summary><div class="cpChk">${cli.map(x => `<label><input type="checkbox" data-sex="${x.id}" ${c.excl.includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div></details>
      </fieldset>
      <div class="cpRow"><button class="btn" data-a="sig-cfg-save">Salva</button><button class="btn ghost" data-a="sig-cfg-reset">Torna alle scelte di base</button></div></div>`;
  }
  function readSigCfg() {
    const b = $('sgCfg'); if (!b) return null; const c = { off: {}, sev: {}, days: {}, scope: 'all', groups: [], clients: [], excl: [] }; const G = SGN();
    b.querySelectorAll('[data-cf="on"]').forEach(i => { if (!i.checked) c.off[i.dataset.kk] = true; });
    b.querySelectorAll('[data-cf="sev"]').forEach(i => { if (i.value) c.sev[i.dataset.kk] = +i.value; });
    b.querySelectorAll('[data-cf="days"]').forEach(i => { const v = parseInt(i.value, 10); if (isFinite(v) && v !== G.KINDS[i.dataset.kk].days) c.days[i.dataset.kk] = v; });
    const sc = b.querySelector('[name="sgScope"]:checked'); c.scope = sc ? sc.value : 'all';
    b.querySelectorAll('[data-sg]:checked').forEach(i => c.groups.push(+i.dataset.sg));
    b.querySelectorAll('[data-scl]:checked').forEach(i => c.clients.push(i.dataset.scl));
    b.querySelectorAll('[data-sex]:checked').forEach(i => c.excl.push(i.dataset.sex));
    return c;
  }
  document.addEventListener('change', e => { const r = e.target.closest('#sgCfg [name="sgScope"]'); if (r) $('sgCfg').querySelectorAll('[data-scope]').forEach(d => d.hidden = d.dataset.scope !== r.value); });
  document.addEventListener('input', e => { const q = e.target.closest('[data-sg-search]'); if (q) { sigQ = q.value; const v = sigQ.trim().toLowerCase();
      document.querySelectorAll('#cp-segnali .sgC,#cp-segnali .cpL .cpI').forEach(r => { r.hidden = !!v && !r.textContent.toLowerCase().includes(v); }); return; }
    const s = e.target.closest('#sgCfg [data-sgq]'); if (s) { const v = s.value.trim().toLowerCase(); s.nextElementSibling.querySelectorAll('label').forEach(l => l.hidden = v && !l.dataset.n.includes(v)); } });
  async function setSig(cid, kind, status) {
    const { sb, me } = dc(); const until = status === 'ignored' ? null : new Date(Date.now() + 7 * DAY).toISOString();
    if (D) { const row = { pro_id: me.id, client_id: cid, kind, status, until }; const o = D.ss.find(x => x.client_id === cid && x.kind === kind); o ? Object.assign(o, row) : D.ss.push(row); }
    const r = await sb.from('signal_state').upsert({ pro_id: me.id, client_id: cid, kind, status, until, updated_at: new Date().toISOString() });
    if (r.error) return toast('Non salvato: ' + r.error.message);
  }

  /* ---------------- dashboard: riquadro in più ---------------- */
  async function dash(el) {
    if (!isPro()) return; await prime(el, () => dash(el)); el = $('cpDashX'); if (!el || !D.ok) return;
    const S = signals().filter(s => s.sev >= 2).slice(0, 5);
    const now = Date.now(), end = new Date(); end.setHours(23, 59, 59);
    const A = D.appts.filter(a => a.status !== 'cancelled' && new Date(a.ends_at) > now && new Date(a.starts_at) < end);
    const R = D.appts.filter(a => a.status === 'requested' && new Date(a.starts_at) > now);
    const T = D.tasks.filter(t => !t.done_at && t.due && t.due <= iso(new Date()));
    const P = D.photos.filter(p => !p.seen_at && p.pro_id === dc().me.id);
    if (!S.length && !A.length && !R.length && !T.length && !P.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="caG" style="margin:8px 0 16px">
      ${S.length ? `<div class="c"><h3>Segnali importanti</h3>${S.map(s => `<p style="margin:4px 0"><span class="cpSev c${s.sev}">${s.sev === 3 ? '!' : '•'}</span> <b>${esc(s.c.name)}</b>: ${SIG[s.k].toLowerCase()}</p>`).join('')}<a class="btn ghost" href="#segnali">Vedi tutti</a></div>` : ''}
      ${A.length || R.length ? `<div class="c"><h3>Agenda di oggi</h3>${A.map(a => `<p style="margin:4px 0"><b>${fmtT(a.starts_at)}</b> ${esc(a.title || a.kind)} · ${esc(a.client_id ? nm(a.client_id) : '')}${a.status === 'requested' ? ' <span class="cpTag">da confermare</span>' : ''}</p>`).join('') || '<p class="note">Nessun appuntamento oggi.</p>'}${R.length ? `<p class="caW">${R.length} ${R.length === 1 ? 'richiesta' : 'richieste'} di appuntamento da confermare</p>` : ''}<a class="btn ghost" href="#agenda">Apri agenda</a></div>` : ''}
      ${T.length ? `<div class="c"><h3>Azioni scadute</h3>${T.slice(0, 5).map(t => `<p style="margin:4px 0"><b>${esc(nm(t.client_id))}</b>: ${esc(t.title)}</p>`).join('')}</div>` : ''}
      ${P.length ? `<div class="c"><h3>Foto progressi nuove</h3><p>${[...new Set(P.map(p => nm(p.client_id)))].map(esc).join(', ')}</p><button class="btn ghost" data-a="open:${P[0].client_id}:foto">Guarda</button></div>` : ''}
    </div>`;
  }

  let dashBusy = false;
  if ($('caDash')) new MutationObserver(() => { const el = $('cpDashX'); if (el && !el.childElementCount && !el.dataset.cpDone && !dashBusy && isPro()) { dashBusy = true; el.dataset.cpDone = '1'; dash().finally(() => { dashBusy = false; }); } }).observe($('caDash'), { childList: true, subtree: true });

  /* ---------------- esecuzioni e record ---------------- */
  const e1 = s => { const l = num(s.load), r = num(s.reps); return l && r ? l * (1 + r / 30) : 0; };
  function records(logs) { // per ogni log: esercizi con record personale rispetto ai log precedenti dello stesso cliente
    const best = {}, pb = {}; [...logs].sort((a, b) => new Date(a.done_at) - new Date(b.done_at)).forEach(l => {
      (l.data || []).forEach(x => { if (x.swapped) return; const k = l.client_id + '|' + x.ex; const top = Math.max(0, ...(x.sets || []).filter(s => s.done !== false).map(e1));
        if (top && best[k] && top > best[k] + .01) (pb[l.id] = pb[l.id] || []).push(x.ex); if (top) best[k] = Math.max(best[k] || 0, top); });
    }); return pb;
  }
  let exF = 'new', exC = '';
  async function drawEsecuzioni(box) {
    await prime(box, () => drawEsecuzioni(box));
    const PB = records(D.logs); const L = D.logs.filter(l => (exF === 'all' || !l.seen_at) && (!exC || l.client_id === exC)).slice(0, 40);
    const nNew = D.logs.filter(l => !l.seen_at).length;
    box.innerHTML = `<h1>Esecuzioni</h1><p class="sub">Ogni serie fatta dai clienti, con carico e ripetizioni. 🏆 indica un nuovo record personale (stima 1RM).</p>
      <div class="cpRow"><div class="caSeg" style="margin:0"><button type="button" data-ef="new" class="${exF === 'new' ? 'on' : ''}">Nuove ${nNew}</button><button type="button" data-ef="all" class="${exF === 'all' ? 'on' : ''}">Tutte</button></div>
      <select id="cpExC" aria-label="Cliente"><option value="">Tutti i clienti</option>${D.cl.map(c => `<option value="${c.id}" ${exC === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      ${nNew ? '<button class="btn ghost" data-a="ex-all">Segna tutte come lette</button>' : ''}</div>
      ${L.map(l => `<div class="cpBox"><div class="cpRow" style="margin:0 0 6px"><b style="flex:1">${esc(nm(l.client_id))} · ${esc(l.name || 'Allenamento')}</b><small class="note">${fmtDT(l.done_at)}${l.feeling ? ' · sensazione ' + l.feeling + '/5' : ''}</small>
        ${l.seen_at ? '' : `<button class="chip" data-a="ex-seen:${l.id}">Letto</button>`}<button class="chip" data-a="log:${l.client_id}:${l.id}">Apri</button></div>
        ${l.note ? `<p class="note" style="margin:0 0 6px">“${esc(l.note)}”</p>` : ''}
        <table class="cpT"><tr><th>Esercizio</th><th>Serie (kg × rip.)</th></tr>${(l.data || []).map(x => `<tr><td>${(PB[l.id] || []).includes(x.ex) ? '<span class="cpPB">🏆</span> ' : ''}${esc(x.name)}${x.note ? `<br><small class="note">${esc(x.note)}</small>` : ''}</td><td>${(x.sets || []).map(s => `${s.done === false ? '<s>' : ''}${esc(s.load ?? '–')}×${esc(s.reps ?? '–')}${s.done === false ? '</s>' : ''}`).join(' · ')}</td></tr>`).join('')}</table></div>`).join('') || '<p class="note">Nessuna esecuzione da vedere.</p>'}`;
    const s = $('cpExC'); if (s) s.onchange = () => { exC = s.value; drawEsecuzioni(box); };
  }
  /* progressi inseriti manualmente dal cliente (tabella progress_entries; senza tabella resta lo specchio health_days nel Profilo) */
  async function manualProgressHtml(cid) {
    const { sb } = dc(); if (!sb) return '';
    const r = await q(sb.from('progress_entries').select('day,metrics,note,created_at').eq('client_id', cid).order('day', { ascending: false }).limit(30));
    if (!r || !r.length) return '<div class="cpBox"><h3>Progressi inseriti dal cliente</h3><p class="note" style="margin:0">Nessuna voce manuale ancora. Il cliente li aggiunge dalla sua sezione Progressi; peso e composizione compaiono anche nel Profilo qui sopra.</p></div>';
    // tutte le metriche (anche i 18 valori del report della bilancia) con il catalogo di Progressi, se caricato
    const sum = m => { const core = window.PROGRESSI && PROGRESSI.core; if (core && core.summarize) return core.summarize(m || {}); m = m || {}; const P = [];
      if (m.weight != null) P.push('Peso ' + m.weight + ' kg'); if (m.fat != null) P.push('Massa grassa ' + m.fat + '%');
      if (m.muscle != null) P.push('Muscolo ' + m.muscle + ' kg'); if (m.water != null) P.push('Acqua ' + m.water + '%');
      if (m.visceral != null) P.push('Viscerale ' + m.visceral); if (m.bone != null) P.push('Ossa ' + m.bone + ' kg');
      const C = { waist: 'Vita', hips: 'Fianchi', abdominal: 'Addome', chest: 'Petto', arm: 'Braccio', thigh: 'Coscia', calf: 'Polpaccio', neck: 'Collo' };
      Object.keys(C).forEach(k => { if (m.circ && m.circ[k] != null) P.push(C[k] + ' ' + m.circ[k] + ' cm'); });
      (m.custom || []).forEach(c => P.push(c.n + ' ' + c.v + (c.u ? ' ' + c.u : '')));
      return P.join(' · '); };
    return `<div class="cpBox"><h3>Progressi inseriti dal cliente</h3><div class="cpL" style="margin:4px 0">${r.map(x => `<div class="cpI"><div class="g"><b>${fmtD(x.day)}</b><small>${esc(sum(x.metrics))}${x.note ? ' · ' + esc(x.note) : ''}</small></div></div>`).join('')}</div></div>`;
  }
  /* r215: storico per esercizio. Per ogni allenamento: serie migliore (1RM stimato), carico massimo, ripetizioni massime, volume. */
  function exHistory(L) { const ex = {};
    [...(L || [])].sort((a, b) => new Date(a.done_at) - new Date(b.done_at)).forEach(l => (Array.isArray(l.data) ? l.data : []).forEach(x => { if (!x || x.swapped) return;
      const done = (x.sets || []).filter(s => s && s.done !== false && (num(s.load) || num(s.reps))); if (!done.length) return;
      const key = x.ex != null ? 'e' + x.ex : 'n' + String(x.name || '').trim().toLowerCase(); if (key === 'n') return;
      const wl = done.filter(s => num(s.load)); const top = wl.length ? wl.reduce((a, s) => e1(s) > e1(a) ? s : a, wl[0]) : done.reduce((a, s) => (num(s.reps) || 0) > (num(a.reps) || 0) ? s : a, done[0]);
      const E = ex[key] = ex[key] || { name: x.name || 'Esercizio', h: [] }; E.name = x.name || E.name;
      E.h.push({ d: l.done_at, s: top, e: e1(top), kg: Math.max(0, ...wl.map(s => num(s.load))), reps: Math.max(0, ...done.map(s => num(s.reps) || 0)), vol: done.reduce((a, s) => a + (num(s.load) || 0) * (num(s.reps) || 0), 0), n: done.length, sets: done, note: String(x.note || '').trim() }); }));
    return Object.values(ex).map(r => { r.w = r.h.some(x => x.kg > 0); return r; }).sort((a, b) => b.h.length - a.h.length || new Date(b.h[b.h.length - 1].d) - new Date(a.h[a.h.length - 1].d)); }
  function exChart(h, w, cw) { // grafico SVG: carico massimo (o ripetizioni) e 1RM stimato nel tempo
    const W = Math.max(300, Math.min(900, Math.round(cw || 640))), H = W < 500 ? 200 : 230, pl = 40, pr = 12, pt = 14, pb = 30; const P = h.map(x => ({ t: new Date(x.d).getTime(), a: w ? x.kg : x.reps, b: w ? Math.round(x.e) : null }));
    const vs = P.flatMap(p => [p.a, p.b]).filter(v => v != null && isFinite(v)); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi === lo) { hi += 1; lo = Math.max(0, lo - 1); } const pad = (hi - lo) * 0.12; lo = Math.max(0, lo - pad); hi += pad;
    const t0 = P[0].t, t1 = P[P.length - 1].t, span = t1 - t0 || 1; const X = t => P.length === 1 ? (pl + W - pr) / 2 : pl + (t - t0) / span * (W - pl - pr), Y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const line = k => P.filter(p => p[k] != null).map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join(' ');
    const ticks = [0, .5, 1].map(f => lo + (hi - lo) * f); const fd = t => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: span > 300 * 864e5 ? '2-digit' : undefined });
    const xt = P.length > 1 ? [t0, t0 + span / 2, t1] : [t0];
    return `<svg class="cpExSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evoluzione nel tempo" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block">
      ${ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="currentColor" stroke-opacity=".12"/><text x="${pl - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".6">${Math.round(v)}</text>`).join('')}
      ${xt.map((t, i) => `<text x="${X(t).toFixed(1)}" y="${H - 8}" text-anchor="${xt.length === 1 ? 'middle' : i === 0 ? 'start' : i === xt.length - 1 ? 'end' : 'middle'}" font-size="11" fill="currentColor" fill-opacity=".6">${fd(t)}</text>`).join('')}
      ${w ? `<path d="${line('b')}" fill="none" stroke="#9ab8d8" stroke-width="2" stroke-dasharray="5 4"/>` : ''}
      <path d="${line('a')}" fill="none" stroke="#1f6fd1" stroke-width="2.5"/>
      ${P.map((p, i) => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.a).toFixed(1)}" r="${P.length > 60 ? 2 : 3.5}" fill="#1f6fd1"><title>${fd(p.t)}: ${w ? p.a + ' kg · 1RM ≈ ' + p.b + ' kg' : p.a + ' ripetizioni'}</title></circle>`).join('')}
    </svg><p class="note cpExLeg" style="margin:2px 0 0;font-size:12px"><span style="color:#1f6fd1">●</span> ${w ? 'carico massimo (kg)' : 'ripetizioni massime'}${w ? ' &nbsp; <span style="color:#9ab8d8">- -</span> 1RM stimato (kg)' : ''}</p>`; }
  function exEvoHtml(L) { const R = exHistory(L);
    if (!R.length) return '<p class="note">Nessun esercizio registrato. Compare quando il cliente segna pesi e ripetizioni negli allenamenti.</p>';
    return `<div class="cpExEvo">${R.map((r, ix) => { const f = r.h[0], l = r.h[r.h.length - 1], best = r.w ? r.h.reduce((a, x) => x.e > a.e ? x : a, f) : r.h.reduce((a, x) => x.reps > a.reps ? x : a, f);
      const dv = r.w ? Math.round((l.kg - f.kg) * 10) / 10 : l.reps - f.reps; const tr = r.h.length > 1 ? (dv > 0 ? `<span style="color:#1b7a3d">↗ +${dv}${r.w ? ' kg' : ' rip.'}</span>` : dv < 0 ? `<span style="color:#b3261e">↘ ${dv}${r.w ? ' kg' : ' rip.'}</span>` : '<span>→ stabile</span>') : '';
      return `<details class="cpExF" data-exi="${ix}"><summary><span class="cpExFi" aria-hidden="true">📁</span><span class="cpExFn"><b>${esc(r.name)}</b><small class="note">${r.h.length} ${r.h.length === 1 ? 'volta' : 'volte'} · ${r.w ? 'record ' + esc(best.s.load) + ' kg × ' + esc(best.s.reps) + ' (≈ ' + Math.round(best.e) + ' kg)' : 'massimo ' + best.reps + ' ripetizioni'} · ultima ${fmtD(l.d)}</small></span><span class="cpExFt">${tr}</span></summary><div class="cpExB"></div></details>`; }).join('')}</div>`; }
  function wireExEvo(box) { box.querySelectorAll('details.cpExF').forEach(dt => dt.addEventListener('toggle', () => { if (!dt.open) return; const bb = dt.querySelector('.cpExB'); if (bb.dataset.ok) return; const r = (box.__R || [])[+dt.dataset.exi]; if (!r) return; bb.dataset.ok = '1';
      bb.innerHTML = exChart(r.h, r.w, bb.clientWidth - 24) + `<div class="cpExRows">${r.h.slice().reverse().map(x => `<div class="cpExR"><b>${fmtD(x.d)}</b><span>${x.sets.map(s => `${esc(s.load ?? '–')}×${esc(s.reps ?? '–')}`).join(' · ')}</span>${r.w ? `<small class="note">1RM ≈ ${Math.round(x.e)} kg · volume ${Math.round(x.vol)} kg</small>` : ''}${x.note ? `<div class="note cpExNo" style="flex-basis:100%;white-space:pre-wrap;overflow-wrap:anywhere">📝 ${esc(x.note)}</div>` : ''}</div>`).join('')}</div>`; })); }
  function weightsHtml(cid) {
    const L = D.logs.filter(l => l.client_id === cid); const ex = {};
    [...L].reverse().forEach(l => (l.data || []).forEach(x => { if (x.swapped) return; const done = (x.sets || []).filter(s => s.done !== false && num(s.load)); if (!done.length) return;
      const top = done.reduce((a, s) => e1(s) > e1(a) ? s : a, done[0]); (ex[x.ex] = ex[x.ex] || { name: x.name, h: [] }).h.push({ d: l.done_at, s: top, e: e1(top) }); }));
    const rows = Object.values(ex).sort((a, b) => b.h.length - a.h.length);
    if (!rows.length) return '<p class="note">Nessun carico registrato. Compare quando il cliente segna pesi e ripetizioni negli allenamenti.</p>';
    return `<table class="cpT"><tr><th>Esercizio</th><th>Record (1RM stimato)</th><th>Ultime volte</th></tr>${rows.map(r => { const b = r.h.reduce((a, x) => x.e > a.e ? x : a, r.h[0]); const last = r.h.slice(-5);
      const tr = last.length > 1 ? (last[last.length - 1].e > last[0].e ? ' ↗' : last[last.length - 1].e < last[0].e ? ' ↘' : ' →') : '';
      return `<tr><td>${esc(r.name)}</td><td><span class="cpPB">${esc(b.s.load)} kg × ${esc(b.s.reps)}</span><br><small class="note">≈ ${Math.round(b.e)} kg · ${fmtD(b.d)}</small></td><td>${last.map(x => `${esc(x.s.load)}×${esc(x.s.reps)}`).join(' · ')}${tr}</td></tr>`; }).join('')}</table>`;
  }

  /* ---------------- scelta destinatari (clienti e gruppi) ---------------- */
  function pickClients(title, ok, opts = {}) {
    const sub = id => { const kids = D.groups.filter(g => g.parent_id === id).map(g => g.id); return [id, ...kids.flatMap(sub)]; };
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="${esc(title)}"><b>${esc(title)}</b>
      ${D.groups.length ? `<div class="cpRow">${D.groups.map(g => `<button type="button" class="chip" data-grp="${g.id}">${esc(g.name)}</button>`).join('')}</div>` : ''}
      <input type="text" class="cpQ" placeholder="Cerca un cliente" autocomplete="off" style="margin:6px 0">
      <div class="cpChk">${D.cl.map(c => `<label data-s="${esc(String(c.name || '').toLowerCase())}"><input type="checkbox" value="${c.id}"${(opts.sel || []).includes(c.id) ? ' checked' : ''}> ${esc(c.name)}${meta(c.id).ctype ? `<span class="cpTag">${esc(meta(c.id).ctype)}</span>` : ''}</label>`).join('') || '<p class="note">Nessun cliente.</p>'}</div>
      ${opts.chat !== false ? '<label class="note" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="cpChat" checked> Avvisa il cliente in chat</label>' : ''}
      <div class="caA"><button class="btn" data-x="ok">${esc(opts.btn || 'Assegna')}</button><button class="btn ghost" data-x="no">Annulla</button></div></div>`;
    document.body.appendChild(o);
    o.querySelector('.cpQ').placeholder = D.groups.length ? 'Cerca un cliente o un gruppo' : 'Cerca un cliente';
    o.querySelector('.cpQ').oninput = e => { const q = e.target.value.trim(), Q = q && window.SMART ? SMART.qWords(q) : null; // ricerca intelligente su clienti e gruppi
      const ok = el => !q || (Q ? SMART.score(Q, el.textContent + ' ' + (el.dataset.s || '')) > 0 : el.textContent.toLowerCase().includes(q.toLowerCase()));
      o.querySelectorAll('.cpChk label').forEach(l => { l.hidden = !ok(l); }); o.querySelectorAll('[data-grp]').forEach(b => { b.hidden = !ok(b); }); };
    o.onclick = async e => {
      const gb = e.target.closest('[data-grp]');
      if (gb) { const ids = sub(+gb.dataset.grp); const cs = D.members.filter(m => ids.includes(m.group_id)).map(m => m.client_id); o.querySelectorAll('.cpChk input').forEach(i => { if (cs.includes(i.value)) i.checked = true; }); return; }
      if (e.target === o || e.target.dataset.x === 'no') return o.remove();
      if (e.target.dataset.x !== 'ok') return;
      const ids = [...o.querySelectorAll('.cpChk input:checked')].map(i => i.value); if (!ids.length) return toast('Scegli almeno un cliente');
      e.target.disabled = true; try { await ok(ids, !!(o.querySelector('#cpChat') || {}).checked); o.remove(); } catch (er) { e.target.disabled = false; toast('Non riuscito: ' + (er.message || er)); }
    };
  }

  /* ---------------- modelli nutrizione ---------------- */
  const ADVICE = [
    ['Intolleranza al lattosio', 'Scegli latte e yogurt senza lattosio. I formaggi stagionati (Parmigiano, Grana) sono naturalmente quasi privi di lattosio. Leggi le etichette: il lattosio si nasconde in salumi, pane in cassetta e preparati.'],
    ['Celiachia', 'Solo prodotti con la spiga barrata o naturalmente senza glutine (riso, mais, patate, grano saraceno, quinoa). Attenzione alle contaminazioni: tostapane, taglieri e farine in cucina.'],
    ['Idratazione', 'Punta ad almeno 30-35 ml di acqua per kg di peso al giorno, di più nei giorni di allenamento. Un bicchiere appena sveglio e uno a ogni pasto. Urine chiare = idratazione ok.'],
    ['Pasti fuori casa', 'Al ristorante: una fonte di proteine (carne, pesce, uova, legumi), una porzione di verdure, carboidrati a scelta in base al piano. Condimenti a parte quando puoi.'],
    ['Sonno e recupero', 'Orari regolari, ultima caffeina entro le 15, schermi spenti 30 minuti prima di dormire. Il recupero conta quanto l\'allenamento.']
  ];
  let mTab = 'wk', mEdit = null, mAsgF = 'all';
  /* assegnatari dei modelli (AE): registrati in data.assigned a ogni assegnazione/invio */
  const tplAsg = t => (t.data && Array.isArray(t.data.assigned)) ? t.data.assigned : [];
  const tplAsgTxt = t => { const l = tplAsg(t); return l.length ? 'Assegnato a: ' + l.map(a => esc(nm(a.id))).join(', ') : 'Non assegnato'; };
  async function tplMarkAssigned(t, ids) { try { const { sb } = dc(); const cur = tplAsg(t); const now = new Date().toISOString(); const merged = [...cur]; ids.forEach(id => { const e = merged.find(a => a.id === id); if (e) e.at = now; else merged.push({ id, at: now }); });
    await sb.from('nutrition_templates').update({ data: Object.assign({}, t.data || {}, { assigned: merged }) }).eq('id', t.id); } catch (e) { /* traccia best-effort: l'assegnazione resta valida */ } }
  const TK = { wk: 'Allenamento', plan: 'Piani alimentari', day: 'Giornate e pasti', supp: 'Integrazione', advice: 'Raccomandazioni', map: 'Mappe strategiche' };
  async function drawModelli(box) {
    await prime(box, () => drawModelli(box), false); const { sb, me } = dc();
    if (mTab === 'wk') {
      box.innerHTML = `<h1>Modelli</h1><p class="sub">La tua libreria: crei una volta, assegni quando serve.</p>
        <div class="caSeg">${Object.entries(TK).map(([k, v]) => `<button type="button" data-mt="${k}" class="${mTab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
        <p class="note">Programmi a settimane e singoli workout. Assegna crea le schede nel profilo dei clienti scelti, da lunedì prossimo; poi le ritocchi per ciascuno.</p><div id="wtplBox"></div>`;
      if (window.WTPL) return WTPL.draw($('wtplBox'), { pickClients, sendMsg });
      return;
    }
    if (mTab === 'map') { // percorsi tipo della mappa strategica (mapnew.js): 20 di base + salvati dal coach
      box.innerHTML = `<h1>Modelli</h1><p class="sub">La tua libreria: crei una volta, assegni quando serve.</p>
        <div class="caSeg">${Object.entries(TK).map(([k, v]) => `<button type="button" data-mt="${k}" class="${mTab === k ? 'on' : ''}">${v}</button>`).join('')}</div><div id="mapTplBox"></div>`;
      if (window.MAPNEW && MAPNEW.libSection) MAPNEW.libSection($('mapTplBox')); else $('mapTplBox').innerHTML = '<p class="note">Libreria non disponibile: ricarica la pagina.</p>';
      return;
    }
    const T = await q(sb.from('nutrition_templates').select('*').eq('pro_id', me.id).order('folder').order('name'));
    if (T === null) { box.innerHTML = '<h1>Modelli</h1>' + dbMissing; return; }
    const list = T.filter(t => (mTab === 'day' ? (t.kind === 'day' || t.kind === 'meal') : t.kind === mTab) && (mAsgF === 'all' ? true : mAsgF === 'none' ? !tplAsg(t).length : tplAsg(t).some(a => a.id === mAsgF)));
    const folders = [...new Set(list.map(t => t.folder))];
    const intro = { plan: 'Salva il piano di un cliente come modello e assegnalo ad altri clienti o a un gruppo in un tocco. Poi lo ritocchi per ciascuno.', day: 'Giornate tipo (tutti i pasti di un giorno) e singoli pasti da riusare: la giornata sostituisce i pasti del piano del cliente, il pasto si aggiunge.', supp: 'Protocolli di integrazione da assegnare a più clienti.', advice: 'Indicazioni pronte (intolleranze, idratazione, pasti fuori) da mandare in chat ai clienti.' }[mTab];
    box.innerHTML = `<h1>Modelli</h1><p class="sub">La tua libreria per la nutrizione: crei una volta, assegni quando serve.</p>
      <div class="caSeg">${Object.entries(TK).map(([k, v]) => `<button type="button" data-mt="${k}" class="${mTab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <p class="note">${intro}</p>
      <div class="cpRow">${mTab === 'advice' ? '<button class="btn" data-a="m-new-advice">+ Nuova raccomandazione</button>' + (list.length ? '' : '<button class="btn ghost" data-a="m-seed">Aggiungi le 5 di base</button>') : `<button class="btn" data-a="m-from">+ Crea dal piano di un cliente</button>`}<label class="note" style="margin:0">Assegnatario <select id="cpAsgF" style="width:auto"><option value="all" ${mAsgF === 'all' ? 'selected' : ''}>Tutti</option><option value="none" ${mAsgF === 'none' ? 'selected' : ''}>Non assegnato</option>${(D ? D.cl : []).map(c => `<option value="${c.id}" ${mAsgF === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
      ${mEdit ? editTpl(mEdit === 'new' ? { kind: 'advice', name: '', folder: '', data: { text: '' } } : T.find(t => t.id === mEdit)) : ''}
      ${folders.map(f => `<h2 style="font-size:16px;margin:14px 0 6px">${f ? '📁 ' + esc(f) : 'Senza cartella'}</h2><div class="cpL">${list.filter(t => t.folder === f).map(t => `<div class="cpI"><div class="g"><b>${esc(t.name)}</b><small>${tplDesc(t)}</small><small>${tplAsgTxt(t)}</small></div><div class="ac">
        <button class="btn" data-a="m-use:${t.id}">${t.kind === 'advice' ? 'Invia' : 'Assegna'}</button><button class="chip" data-a="m-view:${t.id}">Vedi</button><button class="chip" data-a="m-edit:${t.id}">Modifica</button><button class="chip" data-a="m-del:${t.id}">Elimina</button></div></div>`).join('')}</div>`).join('') || '<p class="note">Nessun modello ancora.</p>'}`;
    box._T = T;
    const af = box.querySelector('#cpAsgF'); if (af) af.onchange = () => { mAsgF = af.value; drawModelli(box); };
    if (!box._tplOn) { box._tplOn = 1; const on = () => { if (!box.isConnected) return removeEventListener('dc-tpl', on); drawModelli(box); }; addEventListener('dc-tpl', on); } // dopo il salvataggio dall'editor la lista si aggiorna
  }
  function tplDesc(t) {
    const d = t.data || {};
    if (t.kind === 'plan') return `${d.mode === 'macros' ? 'Solo macro' : (d.meals || []).length + ' pasti'}${d.kcal ? ' · ' + esc(d.kcal) + ' kcal' : ''}${d.p ? ` · P ${esc(d.p)} C ${esc(d.c)} G ${esc(d.f)}` : ''}${d.nweeks > 1 ? ' · ' + d.nweeks + ' settimane' : ''}`;
    if (t.kind === 'day') return `Giornata · ${(d.meals || []).length} pasti: ${(d.meals || []).map(m => esc(m.name || '')).join(', ')}`;
    if (t.kind === 'meal') return `Pasto · ${esc(d.name || '')}`;
    if (t.kind === 'supp') return `${(d.items || []).length} integratori: ${(d.items || []).map(x => esc(x.name)).join(', ')}`;
    return esc(String(d.text || '').slice(0, 140));
  }
  // Modelli: "Vedi" apre il modello intero (pasti, alimenti, integrazioni, obiettivi); "Modifica" entra nell'editor vero
  const tplClone = v => JSON.parse(JSON.stringify(v || {}));
  function tplPlanOf(t) { // forma piano per vista/editor, qualunque sia il tipo di modello
    const d = tplClone(t.data);
    if (t.kind === 'day') { const ms = d.meals || []; const s = ms.reduce((a, m) => ({ p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { p: 0, c: 0, f: 0 }); return { name: t.name, meals: ms, p: Math.round(s.p), c: Math.round(s.c), f: Math.round(s.f), kcal: Math.round(s.p * 4 + s.c * 4 + s.f * 9) }; }
    if (t.kind === 'meal') { const m = d; return { name: t.name, meals: [m], p: Math.round(+m.p || 0), c: Math.round(+m.c || 0), f: Math.round(+m.f || 0), kcal: Math.round(+m.kcal || (+m.p || 0) * 4 + (+m.c || 0) * 4 + (+m.f || 0) * 9) }; }
    return Object.assign({ name: t.name }, d);
  }
  function tplEdit(t, host) { // entra nel modello e lo modifica dall'interno (stesso editor dei piani dei clienti)
    const P = window.PLANS; if (!P) return toast('Editor non disponibile');
    if (t.kind === 'advice') { mEdit = t.id; return drawModelli(host).then(() => { const f = $('cpMT'); f && f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); }
    const tpl = { id: t.id, folder: t.folder || '', kind: t.kind };
    if (t.kind === 'supp') return P.suppEditor(null, '', tplPlanOf(t), tpl);
    return P.mealEditor(null, '', tplPlanOf(t), tpl);
  }
  function tplView(t, host) { // vista intera in sola lettura, con Modifica e Assegna dall'interno
    const P = window.PLANS, d = tplClone(t.data);
    const body = t.kind === 'advice' ? `<div class="plNt" style="white-space:pre-wrap">${esc(d.text || '')}</div>`
      : t.kind === 'supp' ? (P ? P.suppHtml(Object.assign({ name: t.name }, d)) : '')
      : (P ? P.mealHtml(tplPlanOf(t)) : '');
    const o = document.createElement('div'); o.className = 'plO';
    o.innerHTML = `<div class="plB" role="dialog" aria-label="Modello ${esc(t.name)}"><div class="plHd"><h2>${esc(t.name)}</h2><button class="plX" data-x="no" aria-label="Chiudi">×</button></div>
      <p class="note" style="margin:0 0 8px">${esc(tplDesc(t))}${t.folder ? ' · 📁 ' + esc(t.folder) : ''}<br>${tplAsgTxt(t)}</p>
      <div id="cpTplV">${body || '<p class="note">Contenuto non disponibile.</p>'}</div>
      <div class="plFt"><button type="button" class="chip" data-x="no">Chiudi</button><button type="button" class="btn ghost" data-x="use">${t.kind === 'advice' ? 'Invia' : 'Assegna'}</button><button type="button" class="btn" data-x="edit">Modifica</button></div></div>`;
    document.body.appendChild(o);
    o.onclick = e => { const x = e.target.closest('[data-x]'); if (e.target === o || (x && x.dataset.x === 'no')) return o.remove(); if (!x) return;
      if (x.dataset.x === 'edit') { o.remove(); return tplEdit(t, host); }
      if (x.dataset.x === 'use') { o.remove(); return useTpl(t); } };
  }
  function editTpl(t) {
    return `<div class="cpBox" id="cpMT"><h3>${t.id ? 'Modifica modello' : 'Nuova raccomandazione'}</h3><div class="cpF"><label>Nome<input data-f="name" value="${esc(t.name)}" maxlength="120"></label><label>Cartella<input data-f="folder" value="${esc(t.folder)}" placeholder="es. Competizioni" list="cpFold"></label>
      ${t.kind === 'advice' ? `<label class="w">Testo<textarea data-f="text" rows="5">${esc((t.data || {}).text)}</textarea></label>` : ''}</div>
      <div class="caA"><button class="btn" data-a="m-save:${t.id || 'new'}">Salva</button><button class="btn ghost" data-a="m-cancel">Annulla</button></div></div>`;
  }
  function fromClient(box) {
    const { sb, me } = dc();
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Nuovo modello"><b>Nuovo modello dal piano di un cliente</b>
      <label class="note">Cliente<select data-f="c">${D.cl.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label class="note">Cosa salvo<select data-f="k">${mTab === 'supp' ? '<option value="supp">Protocollo di integrazione</option>' : '<option value="plan">Piano alimentare intero</option><option value="day">Giornata (tutti i pasti)</option><option value="meal">Un solo pasto</option>'}</select></label>
      <label class="note" data-meal hidden>Pasto<select data-f="m"></select></label>
      <label class="note">Nome del modello<input data-f="n" maxlength="120"></label><label class="note">Cartella<input data-f="fo" maxlength="60"></label>
      <p class="note" data-e></p><div class="caA"><button class="btn" data-x="ok">Salva modello</button><button class="btn ghost" data-x="no">Annulla</button></div></div>`;
    document.body.appendChild(o); const f = k => o.querySelector(`[data-f="${k}"]`);
    let src = null;
    const pull = async () => { const t = mTab === 'supp' ? 'supp_plans' : 'meal_plans'; const r = await q(sb.from(t).select('plan').eq('client_id', f('c').value).maybeSingle()); src = r && r.plan;
      const meals = (src && src.meals) || []; f('m').innerHTML = meals.map((m, i) => `<option value="${i}">${esc(m.name || 'Pasto ' + (i + 1))}</option>`).join('');
      o.querySelector('[data-e]').textContent = src ? '' : 'Questo cliente non ha ancora un ' + (mTab === 'supp' ? 'protocollo.' : 'piano.'); if (!f('n').value) f('n').value = (src && src.name) || ''; };
    f('c').onchange = pull; f('k').onchange = () => { o.querySelector('[data-meal]').hidden = f('k').value !== 'meal'; }; pull();
    o.onclick = async e => {
      if (e.target === o || e.target.dataset.x === 'no') return o.remove(); if (e.target.dataset.x !== 'ok') return;
      if (!src) return toast('Nessun piano da salvare'); const k = f('k').value; const name = f('n').value.trim(); if (!name) return toast('Dai un nome al modello');
      const data = k === 'day' ? { meals: src.meals || [] } : k === 'meal' ? (src.meals || [])[+f('m').value] || {} : JSON.parse(JSON.stringify(src));
      if (k === 'plan' || k === 'supp') { delete data.start; delete data.weekStart; }
      const r = await sb.from('nutrition_templates').insert({ pro_id: me.id, kind: k, name, folder: f('fo').value.trim(), data });
      if (r.error) return toast('Non salvato: ' + r.error.message); o.remove(); toast('Modello salvato'); drawModelli(box);
    };
  }
  async function useTpl(t) {
    const { sb, me } = dc();
    if (t.kind === 'advice') return pickClients('Invia «' + t.name + '»', async ids => { for (const id of ids) await sendMsg(id, `📌 ${t.name}\n\n${(t.data || {}).text || ''}`); await tplMarkAssigned(t, ids); toast(`Inviata a ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}`); }, { chat: false, btn: 'Invia in chat' });
    pickClients('Assegna «' + t.name + '»', async (ids, chat) => {
      const table = t.kind === 'supp' ? 'supp_plans' : 'meal_plans';
      const cur = await w(sb.from(table).select('client_id,plan').in('client_id', ids));
      for (const id of ids) {
        const old = ((cur || []).find(x => x.client_id === id) || {}).plan || {};
        let plan = JSON.parse(JSON.stringify(t.data || {}));
        if (t.kind === 'day') plan = Object.assign({}, old, { meals: plan.meals || [] });
        if (t.kind === 'meal') plan = Object.assign({}, old, { meals: [...(old.meals || []), plan] });
        if ((t.kind === 'plan' || t.kind === 'supp') && plan.nweeks > 1) plan.start = iso(new Date());
        await w(sb.from(table).upsert({ client_id: id, pro_id: me.id, plan, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }));
        if (chat) await sendMsg(id, t.kind === 'supp' ? 'Ho aggiornato il tuo protocollo di integrazione: lo trovi nella sezione Integrazione.' : 'Ho aggiornato il tuo piano alimentare: lo trovi nella sezione Nutrizione.');
      }
      await tplMarkAssigned(t, ids);
      dispatchEvent(new CustomEvent('dc-plan')); toast(`Assegnato a ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}`);
      if (ids.length === 1 && t.kind !== 'supp' && window.mealEditor) window.mealEditor(ids[0], nm(ids[0]));
    });
  }

  /* ---------------- automazioni e questionari ricorrenti ---------------- */
  const AUTO = {
    welcome: ['Messaggio iniziale AI', 'Messaggio di benvenuto del Coach AI quando un cliente si collega con il tuo link. Con «Attiva» spento nessun messaggio iniziale viene inviato.', null, 'Ciao {nome}, benvenuto! Da qui in poi mi trovi in chat per qualsiasi cosa. Come primo passo compila l\'anamnesi nella sezione Questionari.'],
    birthday: ['Compleanno del cliente', 'Il giorno del compleanno (data di nascita dal profilo del cliente).', null, 'Buon compleanno {nome}! 🎉 Goditi la giornata, domani si riparte.'],
    never_started: ['Cliente mai partito', 'Se dopo N giorni dall\'iscrizione non ha fatto nessun allenamento e nessun diario.', 3, 'Ciao {nome}, hai già visto piano e scheda? Se qualcosa non è chiaro scrivimi, partiamo insieme.'],
    inactive: ['Cliente sparito', 'Se non fa allenamenti, diario o messaggi da N giorni.', 7, 'Ciao {nome}, è qualche giorno che non ti sento. Tutto bene? Scrivimi due righe su come sta andando.'],
    program_end: ['Programma in scadenza', 'N giorni prima della fine di una scheda a settimane.', 5, 'Ciao {nome}, il tuo programma finisce tra pochi giorni. Raccontami com\'è andata, così preparo il prossimo.'],
    sub_end: ['Abbonamento in scadenza', 'N giorni prima della fine dell\'abbonamento del cliente.', 7, 'Ciao {nome}, il tuo pacchetto scade a breve. Vuoi che lo rinnoviamo?']
  };
  const FREQ = [[1, 'Ogni giorno (abitudini)'], [7, 'Ogni settimana'], [14, 'Ogni 2 settimane'], [30, 'Ogni mese']];
  async function drawAutomazioni(box) {
    await prime(box, () => drawAutomazioni(box), false); const { sb, me } = dc();
    const [A, R, F] = await Promise.all([q(sb.from('automations').select('*').eq('pro_id', me.id)), q(sb.from('automation_runs').select('*').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(15)), q(sb.from('form_recur').select('*').eq('pro_id', me.id).order('created_at'))]);
    if (A === null) { box.innerHTML = '<h1>Automazioni</h1>' + dbMissing; return; }
    const ga = k => A.find(a => a.kind === k) || { kind: k, active: false, days: AUTO[k][2] || 7, message: AUTO[k][3] };
    const dest = r => r.client_id ? nm(r.client_id) : 'gruppo ' + ((D.groups.find(g => g.id === r.group_id) || {}).name || '');
    box.innerHTML = `<h1>Automazioni</h1><div id="flBox"></div><h2 style="font-size:18px">Automazioni pronte</h2><p class="sub">Messaggi che partono da soli ogni mattina alle 7. Ogni cliente riceve lo stesso messaggio una volta sola per evento. In chat arrivano come Coach AI, con la sua immagine. Con i pulsanti sotto ogni testo inserisci nome, cognome e gli altri dati del cliente.</p>
      <div class="cpL">${Object.keys(AUTO).map(k => { const a = ga(k); return `<div class="cpBox" data-auto="${k}"><div class="cpRow" style="margin:0"><b style="flex:1">${AUTO[k][0]}</b><label class="note" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-f="active" ${a.active ? 'checked' : ''}> Attiva</label></div>
        <p class="note" style="margin:2px 0 6px">${AUTO[k][1]}</p><div class="cpF">${AUTO[k][2] ? `<label>Giorni (N)<input type="number" min="1" max="90" data-f="days" value="${a.days}"></label>` : ''}<label class="w">Messaggio<textarea rows="2" data-f="message">${esc(a.message)}</textarea></label></div>
        <button class="btn ghost" data-a="auto-save:${k}">Salva</button></div>`; }).join('')}</div>
      <h2 style="font-size:18px">Questionari ricorrenti e abitudini giornaliere</h2><p class="note">Il questionario viene assegnato da solo alla frequenza scelta, con scadenza dopo 3 giorni. Per le abitudini quotidiane crea un questionario breve (sonno, acqua, passi, umore) e scegli «Ogni giorno».</p>
      <div class="cpL">${(F || []).map(r => `<div class="cpI"><div class="g"><b>${esc((D.forms.find(f => f.id === r.form_id) || {}).title || 'Questionario')}</b><small>${esc(dest(r))} · ${(FREQ.find(x => x[0] === r.every_days) || [0, 'ogni ' + r.every_days + ' giorni'])[1].toLowerCase()} · prossimo invio ${fmtD(r.next_on)}${r.active ? '' : ' · in pausa'}</small></div><div class="ac"><button class="chip" data-a="rec-tog:${r.id}:${r.active ? 0 : 1}">${r.active ? 'Metti in pausa' : 'Riattiva'}</button><button class="chip" data-a="rec-del:${r.id}">Elimina</button></div></div>`).join('') || '<p class="note">Nessun questionario ricorrente.</p>'}</div>
      ${D.forms.length ? `<div class="cpBox" id="cpRec"><h3>Nuovo invio ricorrente</h3><div class="cpF"><label>Questionario<select data-f="form">${D.forms.map(f => `<option value="${f.id}">${esc(f.title)}</option>`).join('')}</select></label>
        <label>A chi<select data-f="to">${D.groups.map(g => `<option value="g${g.id}">Gruppo: ${esc(g.name)}</option>`).join('')}${D.cl.map(c => `<option value="c${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
        <label>Frequenza<select data-f="every">${FREQ.map(x => `<option value="${x[0]}" ${x[0] === 7 ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label><label>Primo invio<input type="date" data-f="next" value="${iso(new Date(Date.now() + DAY))}"></label></div>
        <button class="btn" data-a="rec-add">Aggiungi</button></div>` : '<p class="note">Crea prima un questionario nella sezione Questionari.</p>'}
      <h2 style="font-size:18px">Ultimi invii automatici</h2><div class="cpL">${(R || []).map(r => `<div class="cpI"><div class="g"><b>${esc(nm(r.client_id))}</b><small>${esc((AUTO[r.kind] || [r.kind])[0])} · ${fmtDT(r.created_at)}</small></div></div>`).join('') || '<p class="note">Ancora nessuno.</p>'}</div>`;
    if (window.FLOWS) window.FLOWS.draw($('flBox'));
  }

  /* ---------------- agenda e prenotazioni ---------------- */
  let agW = 0, hoursKo = false;
  const DAYS = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
  const monday = off => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + off * 7); return d; };
  const gcal = a => { // ora di Roma (non UTC): formato locale + ctz, così Google mostra l'orario giusto
    const f = d => { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(d)).forEach(x => p[x.type] = x.value); return `${p.year}${p.month}${p.day}T${p.hour}${p.minute}${p.second}`; };
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent((a.title || a.kind) + (a.client_id && isPro() ? ' · ' + nm(a.client_id) : ''))}&dates=${f(a.starts_at)}/${f(a.ends_at)}&ctz=Europe/Rome&details=${encodeURIComponent(a.note || '')}&location=${encodeURIComponent(a.place || '')}`; };
  const apItem = (a, pro) => `<div class="cpI" data-dck="ap:${a.id}"><span class="av" style="background:${a.status === 'requested' ? 'var(--warn)' : 'var(--blu)'}">${fmtT(a.starts_at)}</span><div class="g"><b>${esc(a.title || a.kind)}${pro && a.client_id ? ' · ' + esc(nm(a.client_id)) : ''}</b><small>${fmtDT(a.starts_at)}–${fmtT(a.ends_at)}${a.place ? ' · ' + esc(a.place) : ''}${a.status === 'requested' ? ' · da confermare' : ''}${a.note ? ' · ' + esc(a.note) : ''}</small></div>
    <div class="ac">${pro && a.status === 'requested' ? `<button class="btn" data-a="ap-ok:${a.id}">Conferma</button>` : ''}<a class="chip" href="${gcal(a)}" target="_blank" rel="noopener">Google Calendar</a>${pro ? `<button class="chip" data-a="ap-edit:${a.id}">Modifica</button>` : ''}<button class="chip" data-a="ap-cancel:${a.id}">${a.status === 'requested' && pro ? 'Rifiuta' : 'Annulla'}</button></div></div>`;
  async function drawAgenda(box) {
    if (!isPro()) return drawAgendaClient(box);
    await prime(box, () => drawAgenda(box)); if (!D.ok) { box.innerHTML = '<h1>Agenda</h1>' + dbMissing; return; }
    const m = monday(agW), e = new Date(m.getTime() + 7 * DAY);
    const A = D.appts.filter(a => a.status !== 'cancelled' && new Date(a.starts_at) >= m && new Date(a.starts_at) < e);
    const R = D.appts.filter(a => a.status === 'requested' && new Date(a.starts_at) > Date.now());
    // r361: gli orari arrivano in sottofondo; aprendo subito l'Agenda il modulo era vuoto e «Salva orari» cancellava quelli veri
    if (!D.hours) { const r = await dc().sb.from('pro_hours').select('*').eq('pro_id', dc().me.id).maybeSingle().then(x => x, () => ({ error: 1 })); hoursKo = !!r.error; if (r.data && !D.hours) D.hours = r.data; } else hoursKo = false;
    const H = D.hours || { booking: false, slot_min: 60, hours: {}, absences: [], kinds: 'Visita, Consulenza online, Allenamento' };
    box.innerHTML = `<h1>Agenda</h1><p class="sub">Visite, consulenze e allenamenti. Se attivi le prenotazioni online, i clienti prenotano da soli negli orari liberi e tu confermi.</p>
      <div class="cpRow"><button class="btn" data-a="ap-new">+ Nuovo appuntamento</button><button class="btn ghost" data-a="ap-ics">Scarica per Google/Apple Calendar</button></div>
      ${R.length ? `<h2 style="font-size:18px">Richieste da confermare</h2><div class="cpL">${R.map(a => apItem(a, true).replace('<div class="ac">', `<div class="ac">${window.NB && !NB.seen(apKey(a)) ? '<span class="cpTag">nuova</span>' : ''}<button class="nbKeep" data-keep="${apKey(a)}" data-ks="agenda">Tieni come nuova</button>`)).join('')}</div>` : ''}
      <div class="cpRow"><button class="chip" data-a="ap-w:-1">‹</button><b>${m.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })} – ${new Date(e - DAY).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}</b><button class="chip" data-a="ap-w:1">›</button>${agW ? '<button class="chip" data-a="ap-w:0">Oggi</button>' : ''}</div>
      <div class="cpWk">${[...Array(7)].map((_, i) => { const d = new Date(m.getTime() + i * DAY); const L = A.filter(a => iso(new Date(a.starts_at)) === iso(d));
        return `<div class="cpDay" data-day="${iso(d)}"><h3>${d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'short' })}${iso(d) === iso(new Date()) ? ' <span class="cpTag">oggi</span>' : ''}</h3>${L.length ? `<div class="cpL" style="margin:0">${L.map(a => apItem(a, true)).join('')}</div>` : '<p class="note" style="margin:0">Libero</p>'}</div>`; }).join('')}</div>
      <div class="cpBox" id="cpHours"><h3>Prenotazioni online</h3><label class="note" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-f="booking" ${H.booking ? 'checked' : ''}> I clienti possono prenotare negli orari liberi</label>
        <div class="cpF"><label>Durata appuntamento (minuti)<input type="number" min="15" max="240" step="15" data-f="slot" value="${H.slot_min}"></label><label class="w">Tipi di appuntamento (separati da virgola)<input data-f="kinds" value="${esc(H.kinds)}"></label>
        <label class="w">Link per prenotare una call con te (i clienti vedono il pulsante «Prenota una call» in Messaggi e Appuntamenti)<input type="url" inputmode="url" data-f="link" placeholder="https://…" value="${esc((H.hours || {}).link || '')}"></label>
        ${DAYS.map((d, i) => `<label>${d}<input data-f="h${i + 1}" placeholder="09:00-13:00, 15:00-19:00" value="${esc(((H.hours || {})[i + 1] || []).map(x => x.join('-')).join(', '))}"></label>`).join('')}
        <label class="w">Assenze (una per riga: dal-al, es. 2026-12-24 2026-12-27)<textarea data-f="abs" rows="2">${esc((H.absences || []).map(x => x.from + ' ' + x.to).join('\n'))}</textarea></label></div>
        <button class="btn ghost" data-a="ap-hours">Salva orari</button></div>`;
    seeHere('agenda');
  }
  const romeParts = d => { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(x => p[x.type] = x.value); return p; };
  const romeWall = d => { const p = romeParts(d); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }; };
  const romeToUtc = (date, time) => { // ora di parete Europe/Rome → istante UTC (gestisce ora legale)
    const guess = new Date(`${date}T${time}:00Z`); const p = romeParts(guess);
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    return new Date(guess.getTime() + (guess.getTime() - asUtc));
  };
  function apForm(a) {
    const kinds = ((D.hours && D.hours.kinds) || 'Visita, Consulenza online, Allenamento').split(',').map(s => s.trim()).filter(Boolean);
    const st = a ? new Date(a.starts_at) : (() => { const d = new Date(Date.now() + DAY); d.setMinutes(0, 0, 0); d.setHours(10); return d; })();
    const wall = romeWall(st);
    const dur = a ? Math.round((new Date(a.ends_at) - st) / 6e4) : ((D.hours && D.hours.slot_min) || 60);
    const o = document.createElement('div'); o.className = 'pshO';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Appuntamento"><b>${a ? 'Modifica appuntamento' : 'Nuovo appuntamento'}</b><div class="cpF">
      <label>Cliente<select data-f="c"><option value="">Nessuno (impegno personale)</option>${D.cl.map(c => `<option value="${c.id}" ${a && a.client_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Tipo<select data-f="k">${kinds.map(k => `<option ${a && a.kind === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
      <label>Giorno<input type="date" data-f="d" value="${wall.date}"></label><label>Ora (Italia)<input type="time" data-f="t" value="${wall.time}"></label>
      <label>Durata (min)<input type="number" min="5" step="5" data-f="m" value="${dur}"></label><label>Luogo o link<input data-f="p" value="${esc(a ? a.place : '')}"></label>
      <label class="w">Titolo<input data-f="ti" value="${esc(a ? a.title : '')}" placeholder="es. Visita di controllo"></label><label class="w">Note<input data-f="n" value="${esc(a ? a.note : '')}"></label></div>
      <label class="note" style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-f="chat" checked> Avvisa il cliente in chat</label>
      <div class="caA"><button class="btn" data-x="ok">Salva</button><button class="btn ghost" data-x="no">Chiudi</button></div></div>`;
    document.body.appendChild(o); const f = k => o.querySelector(`[data-f="${k}"]`);
    o.onclick = async e => {
      if (e.target === o || e.target.dataset.x === 'no') return o.remove(); if (e.target.dataset.x !== 'ok') return;
      const { sb, me } = dc(); const s = romeToUtc(f('d').value, f('t').value); if (isNaN(s)) return toast('Data o ora non valide');
      const row = { pro_id: me.id, client_id: f('c').value || null, kind: f('k').value, title: f('ti').value.trim(), place: f('p').value.trim(), note: f('n').value.trim(), starts_at: s.toISOString(), ends_at: new Date(s.getTime() + (+f('m').value || 60) * 6e4).toISOString(), status: 'confirmed' };
      const r = a ? await sb.from('appointments').update(row).eq('id', a.id) : await sb.from('appointments').insert(row);
      if (r.error) return toast('Non salvato: ' + r.error.message);
      if (row.client_id && f('chat').checked) await sendMsg(row.client_id, `📅 ${a ? 'Appuntamento aggiornato' : 'Nuovo appuntamento'}: ${row.title || row.kind}, ${fmtDT(row.starts_at)}${row.place ? ' · ' + row.place : ''}. Lo trovi in Appuntamenti.`);
      o.remove(); toast('Appuntamento salvato'); refresh();
    };
  }
  function ics(list) {
    const z = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Davide Coach//IT', ...list.flatMap(a => ['BEGIN:VEVENT', 'UID:dc-' + a.id + '@davidecoach', 'DTSTAMP:' + z(new Date()), 'DTSTART:' + z(a.starts_at), 'DTEND:' + z(a.ends_at), 'SUMMARY:' + String((a.title || a.kind) + (a.client_id ? ' · ' + nm(a.client_id) : '')).replace(/[,;]/g, ' '), 'LOCATION:' + String(a.place || '').replace(/[,;]/g, ' '), 'END:VEVENT']), 'END:VCALENDAR'];
    const u = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar' })); const x = document.createElement('a'); x.href = u; x.download = 'agenda-coach.ics'; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  function freeSlots(H, busy, days = 14) {
    const out = []; const abs = (H.absences || []); const slot = (H.slot_min || 60) * 6e4; const min = Date.now() + 2 * 3600e3;
    for (let i = 0; i < days; i++) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); const ds = iso(d); const wd = ((d.getDay() + 6) % 7) + 1;
      if (abs.some(x => ds >= x.from && ds <= (x.to || x.from))) continue;
      ((H.hours || {})[wd] || []).forEach(([a, b]) => { let s = new Date(ds + 'T' + a).getTime(); const e = new Date(ds + 'T' + b).getTime();
        for (; s + slot <= e; s += slot) if (s > min && !busy.some(x => new Date(x.starts_at) < s + slot && new Date(x.ends_at) > s)) out.push(s); });
    } return out;
  }
  let bookSel = null;
  /* «Prenota una call» (Mirko 29/12, r361): il link lo mette ogni coach in Agenda > Prenotazioni online (pro_hours.hours.link), nessuna colonna nuova.
     Il cliente lo trova nella chat col coach e in Appuntamenti; se il coach usa solo gli orari liberi dell'app, il pulsante apre Appuntamenti. */
  const bookUrl = u => { try { const x = new URL(String(u || '').trim()); return x.protocol === 'https:' && x.hostname.includes('.') ? x.href : ''; } catch (e) { return ''; } };
  const bookBtn = (H, cls) => { const u = bookUrl(((H || {}).hours || {}).link); return u ? `<a class="${cls}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center" data-bookcall href="${esc(u)}" target="_blank" rel="noopener">📅 Prenota una call</a>` : ''; };
  let bookH = null;
  async function bookSlot(el) { // chat del cliente: riga sotto il nome del coach
    const { sb, me, prof } = dc(); if (!el || !sb || !me || !prof || prof.role !== 'client' || !prof.pro_id) return;
    const paint = H => { const h = bookBtn(H, 'btn ghost') || (H && H.booking ? '<a class="btn ghost" data-bookcall href="#agenda">📅 Prenota un appuntamento</a>' : ''); el.innerHTML = h; el.hidden = !h; };
    if (bookH && bookH.pro === prof.pro_id) paint(bookH.H); if (bookH && bookH.pro === prof.pro_id && Date.now() - bookH.at < 3e5) return;
    const pro = prof.pro_id, H = await q(sb.from('pro_hours').select('*').eq('pro_id', pro).maybeSingle()); if (!H && bookH && bookH.pro === pro) return;
    bookH = { pro, H, at: Date.now() }; const n = el.isConnected ? el : $('chBook'); if (n) { el = n; paint(H); }
  }
  window.BOOKCALL = { slot: bookSlot };
  async function drawAgendaClient(box) {
    const { sb, me, prof } = dc();
    if (!me) { box.innerHTML = '<h1>Appuntamenti</h1><p class="sub">Entra con il tuo account per vedere i tuoi appuntamenti.</p>'; return; }
    const [A, H] = await Promise.all([q(sb.from('appointments').select('*').eq('client_id', me.id).order('starts_at')), prof.pro_id ? q(sb.from('pro_hours').select('*').eq('pro_id', prof.pro_id).maybeSingle()) : null]);
    if (A === null) { box.innerHTML = '<h1>Appuntamenti</h1><p class="sub">La sezione si attiva a breve.</p>'; return; }
    const up = A.filter(a => a.status !== 'cancelled' && new Date(a.ends_at) > Date.now()), past = A.filter(a => a.status !== 'cancelled' && new Date(a.ends_at) <= Date.now()).reverse().slice(0, 6);
    let slots = []; if (H && H.booking) { const busy = await q(sb.rpc('busy_slots', { p_from: new Date().toISOString(), p_to: new Date(Date.now() + 15 * DAY).toISOString() })) || []; slots = freeSlots(H, busy); }
    const byDay = slots.reduce((m, s) => ((m[iso(new Date(s))] = m[iso(new Date(s))] || []).push(s), m), {});
    const kinds = ((H && H.kinds) || 'Visita').split(',').map(s => s.trim()).filter(Boolean);
    box.innerHTML = `<h1>Appuntamenti</h1><p class="sub">Visite e consulenze con il tuo coach.</p>${bookBtn(H, 'btn') ? `<div class="cpRow">${bookBtn(H, 'btn')}<span class="note">Si apre il calendario del coach: scegli giorno e ora.</span></div>` : ''}
      <h2 style="font-size:18px">In programma</h2><div class="cpL">${up.map(a => apItem(a, false)).join('') || '<p class="note">Nessun appuntamento in programma.</p>'}</div>
      ${H && H.booking ? `<h2 style="font-size:18px">Prenota</h2>${slots.length ? `<label class="note">Tipo <select id="cpBk">${kinds.map(k => `<option>${esc(k)}</option>`).join('')}</select></label>
        ${Object.entries(byDay).map(([d, L]) => `<div class="cpDay"><h3>${new Date(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'short' })}</h3><div class="cpSlots">${L.map(s => `<button type="button" data-slot="${s}" class="${bookSel === s ? 'on' : ''}">${fmtT(s)}</button>`).join('')}</div></div>`).join('')}
        <div class="cpRow"><input id="cpBkN" placeholder="Nota per il coach (facoltativa)" style="flex:1"><button class="btn" data-a="bk-send" ${bookSel ? '' : 'disabled'}>Chiedi l'appuntamento</button></div>` : '<p class="note">Nessun orario libero nei prossimi 14 giorni. Scrivi al coach in chat.</p>'}` : ''}
      ${past.length ? `<h2 style="font-size:18px">Passati</h2><div class="cpL">${past.map(a => `<div class="cpI"><div class="g"><b>${esc(a.title || a.kind)}</b><small>${fmtDT(a.starts_at)}</small></div></div>`).join('')}</div>` : ''}`;
    box._H = H;
  }

  /* ---------------- schede extra del cliente (dentro Clienti) ---------------- */
  const PTABS = [['obj', 'Obiettivi'], ['foto', 'Foto progressi'], ['pesi', 'Storico pesi'], ['note', 'Note e azioni'], ['app', 'Appuntamenti']];
  const EVK = ['Stress', 'Infortunio', 'Malattia', 'Viaggio', 'Lavoro', 'Famiglia', 'Altro'];
  const urls = {};
  async function signUrls(paths) {
    const need = paths.filter(p => !urls[p]); if (need.length) { const r = await q(dc().sb.storage.from('files').createSignedUrls(need, 3600)); (r || []).forEach(x => { if (x.signedUrl) urls[x.path] = x.signedUrl; }); }
    return paths.map(p => urls[p] || '');
  }
  async function photosHtml(P, el) {
    if (!P.length) return '<p class="note">Nessuna foto ancora.</p>';
    const U = await signUrls(P.map(p => p.path)); const dates = [...new Set(P.map(p => p.taken_on))];
    return `${dates.length > 1 ? `<div class="cpRow"><b>Confronta</b><select data-cmp="a" aria-label="Prima">${dates.map((d, i) => `<option value="${d}" ${i === dates.length - 1 ? 'selected' : ''}>${fmtD(d)}</option>`).join('')}</select><select data-cmp="b" aria-label="Dopo">${dates.map(d => `<option value="${d}">${fmtD(d)}</option>`).join('')}</select><select data-cmp="g">${[['fronte','Fronte'],['lato_sinistro','Lato sinistro'],['lato_destro','Lato destro'],['lato','Lato (da assegnare)'],['retro','Retro'],['posa','Posa']].map(a => `<option value="${a[0]}">${a[1]}</option>`).join('')}</select></div><div class="cpCmp" data-cmpbox></div>` : ''}
      ${dates.map(d => `<h3 style="font-size:15px;margin:12px 0 4px">${fmtD(d)}${(P.find(p => p.taken_on === d && p.weight) || {}).weight ? ' · ' + P.find(p => p.taken_on === d && p.weight).weight + ' kg' : ''}</h3><div class="cpPh">${P.map((p, i) => p.taken_on !== d ? '' : `<figure>${!p.seen_at && isPro() ? '<span class="nw">nuova</span>' : ''}<img src="${esc(U[i])}" alt="Foto ${esc(p.angle)} del ${esc(d)}" loading="lazy" data-zoom><figcaption>${esc({fronte:'Fronte',lato_sinistro:'Lato sinistro',lato_destro:'Lato destro',lato:'Lato (da assegnare)',retro:'Retro',posa:'Posa'}[p.angle]||p.angle)}${p.note ? ' · ' + esc(p.note) : ''}</figcaption></figure>`).join('')}</div>`).join('')}`;
  }
  function wireCompare(box, P) {
    const s = k => box.querySelector(`[data-cmp="${k}"]`); const out = box.querySelector('[data-cmpbox]'); if (!out) return;
    const go = async () => { const pick = d => P.find(p => p.taken_on === d && p.angle === s('g').value) || P.find(p => p.taken_on === d);
      const a = pick(s('a').value), b = pick(s('b').value); const U = await signUrls([a, b].filter(Boolean).map(p => p.path));
      out.innerHTML = [a, b].map(p => p ? `<figure style="margin:0"><img src="${esc(urls[p.path] || U[0])}" alt="Foto ${esc(p.taken_on)}"><figcaption class="note">${fmtD(p.taken_on)}${p.weight ? ' · ' + p.weight + ' kg' : ''}</figcaption></figure>` : '<p class="note">Nessuna foto</p>').join(''); };
    ['a', 'b', 'g'].forEach(k => s(k).onchange = go); go();
  }
  let lastTab = null;
  async function clientTab(tab, cid, b) {
    lastTab = [tab, cid, b];
    const { sb, me } = dc(); await prime(b, () => clientTab(tab, cid, b));
    if (!D.ok) { b.innerHTML = dbMissing; return; }
    const M = meta(cid);
    if (tab === 'obj') {
      const G = D.goals.filter(g => g.client_id === cid); const info = (D.cl.find(c => c.id === cid) || {}).info || {};
      b.innerHTML = `${info.obiettivo ? `<p class="note">Dall'anamnesi: <b>${esc(info.obiettivo)}</b>${info.scadenza ? ' entro il ' + fmtD(info.scadenza) : ''}</p>` : ''}
        <div class="cpL">${G.map(g => `<div class="cpI"><span class="av" style="background:${g.done_at ? 'var(--ok)' : 'var(--blu)'}">${g.done_at ? '✓' : '◎'}</span><div class="g"><b>${esc(g.title)}</b><small>${g.target ? esc(g.target) + ' · ' : ''}${g.due ? 'entro il ' + fmtD(g.due) : 'senza scadenza'}${g.done_at ? ' · raggiunto il ' + fmtD(g.done_at) : g.due && g.due < iso(new Date()) ? ' · <span class="caW">scaduto</span>' : ''}</small></div>
          <div class="ac">${g.done_at ? '' : `<button class="chip" data-a="goal-done:${g.id}">Raggiunto</button>`}<button class="chip" data-a="goal-del:${g.id}">Elimina</button></div></div>`).join('') || '<p class="note">Nessun obiettivo. Il cliente vede gli obiettivi nella sua sezione Progressi.</p>'}</div>
        <div class="cpBox"><h3>Nuovo obiettivo</h3><div class="cpF"><label class="w">Obiettivo<input data-f="gt" placeholder="es. Perdere 5 kg, 10 trazioni, 10.000 passi al giorno"></label><label>Valore di arrivo<input data-f="gv" placeholder="es. 72 kg"></label><label>Entro il<input type="date" data-f="gd"></label></div><button class="btn" data-a="goal-add:${cid}">Aggiungi</button></div>`;
    } else if (tab === 'foto') {
      const P = D.photos.filter(p => p.client_id === cid);
      b.innerHTML = `<p class="note">Il cliente carica le foto dalla sezione Progressi (fronte, lato sinistro, lato destro, retro, posa). Le nuove compaiono anche in Dashboard. <a href="#foto" onclick="try{sessionStorage.setItem('fpC','${cid}')}catch(e){}">Apri in Foto progressi</a></p><p><a class="btn" href="#foto" onclick="try{sessionStorage.setItem('fpC','${cid}');sessionStorage.setItem('fpSel','1')}catch(e){}">Confronta foto a scelta: slider o affiancate</a></p>${await photosHtml(P)}`;
      wireCompare(b, P);
      const nw = P.filter(p => !p.seen_at).map(p => p.id); if (nw.length) { await q(sb.from('progress_photos').update({ seen_at: new Date().toISOString() }).in('id', nw)); nw.forEach(id => { const p = D.photos.find(x => x.id === id); if (p) p.seen_at = new Date().toISOString(); }); }
    } else if (tab === 'pesi') {
      b.innerHTML = '<p class="note">Carico…</p>';
      const mp = await manualProgressHtml(cid);
      b.innerHTML = mp + '<h3 style="font-size:15px;margin:14px 0 6px">Evoluzione di ogni esercizio</h3><div id="cpExEvo"><p class="note">Carico lo storico completo…</p></div><h3 style="font-size:15px;margin:14px 0 6px">Carichi in allenamento</h3>' + weightsHtml(cid);
      /* r215 (Davide 19/12): una cartella per esercizio con il grafico dell'evoluzione nel tempo, su tutto lo storico del cliente
         (D.logs ha solo gli ultimi 500 allenamenti di tutti i clienti insieme) */
      let L = await q(sb.from('workout_logs').select('id,client_id,name,data,done_at').eq('client_id', cid).order('done_at', { ascending: false }).limit(1500));
      if (!L || !L.length) L = D.logs.filter(l => l.client_id === cid);
      const ev = b.querySelector('#cpExEvo'); if (ev) { ev.__R = exHistory(L); ev.innerHTML = exEvoHtml(L); wireExEvo(ev); }
    }
    else if (tab === 'note') {
      const T = D.tasks.filter(t => t.client_id === cid), E = D.events.filter(x => x.client_id === cid && !String(x.kind || '').startsWith('clin:'));
      const types = [...new Set(D.cc.map(x => x.ctype).filter(Boolean))];
      b.innerHTML = `<div class="cpBox"><h3>Tipologia e stato</h3><div class="cpF"><label>Tipologia<input data-f="ct" value="${esc(M.ctype)}" list="cpTypes" placeholder="es. Online, In presenza, Agonista"></label><label>Stato<select data-f="ca"><option value="1" ${M.active !== false ? 'selected' : ''}>Attivo</option><option value="0" ${M.active === false ? 'selected' : ''}>Disattivato (niente segnali né automazioni)</option></select></label>
        <label class="w">Note private (le vedi solo tu)<textarea data-f="cn" rows="4">${esc(M.notes)}</textarea></label></div><datalist id="cpTypes">${types.map(t => `<option>${esc(t)}</option>`).join('')}</datalist><button class="btn ghost" data-a="meta-save:${cid}">Salva</button></div>
        <div class="cpBox"><h3>Azioni da fare</h3><div class="cpL" style="margin:4px 0">${T.map(t => `<div class="cpI"><input type="checkbox" data-task="${t.id}" ${t.done_at ? 'checked' : ''} aria-label="Fatto"><div class="g"><b style="${t.done_at ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(t.title)}</b><small>${t.due ? 'entro il ' + fmtD(t.due) : ''}${t.done_at ? ' · fatta ' + ago(t.done_at) : ''}</small></div><div class="ac"><button class="chip" data-a="task-del:${t.id}">Elimina</button></div></div>`).join('') || '<p class="note" style="margin:0">Nessuna azione.</p>'}</div>
          <div class="cpRow"><input data-f="tt" placeholder="es. Chiamarlo per il rinnovo" style="flex:1 1 200px"><input type="date" data-f="td"><button class="btn" data-a="task-add:${cid}">Aggiungi</button></div></div>
        <div class="cpBox"><h3>Eventi del cliente</h3><p class="note" style="margin:0 0 6px">Quello che succede nella sua vita e cambia il percorso: stress, infortuni, viaggi, malattie.</p><div class="cpL" style="margin:4px 0">${E.map(x => `<div class="cpI"><div class="g"><b><span class="cpTag" style="margin:0 6px 0 0">${esc(x.kind)}</span>${esc(x.title)}</b><small>${fmtD(x.day)}${x.body ? ' · ' + esc(x.body) : ''}</small></div><div class="ac"><button class="chip" data-a="ev-del:${x.id}">Elimina</button></div></div>`).join('') || '<p class="note" style="margin:0">Nessun evento.</p>'}</div>
          <div class="cpF"><label>Tipo<select data-f="ek">${EVK.map(k => `<option>${k}</option>`).join('')}</select></label><label>Giorno<input type="date" data-f="ed" value="${iso(new Date())}"></label><label class="w">Cosa è successo<input data-f="et"></label><label class="w">Dettagli<input data-f="eb"></label></div><button class="btn" data-a="ev-add:${cid}">Aggiungi evento</button></div>`;
    } else if (tab === 'app') {
      const A = D.appts.filter(a => a.client_id === cid && a.status !== 'cancelled');
      b.innerHTML = `<div class="cpRow"><button class="btn" data-a="ap-new:${cid}">+ Nuovo appuntamento</button></div><div class="cpL">${A.map(a => apItem(a, true)).join('') || '<p class="note">Nessun appuntamento.</p>'}</div>`;
    }
  }

  /* ---------------- lato cliente: foto e obiettivi in Progressi ---------------- */
  async function clientProgress() {
    const host = $('v-progressi'); const { sb, me, prof } = dc(); if (!host) return;
    let el = $('cpCliP'); if (isPro() || !me || !prof.pro_id) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'cpCliP'; host.appendChild(el); }
    const [G, P] = await Promise.all([q(sb.from('client_goals').select('*').eq('client_id', me.id).order('created_at')), q(sb.from('progress_photos').select('*').eq('client_id', me.id).order('taken_on', { ascending: false }))]);
    if (P === null) { el.innerHTML = ''; return; }
    el.innerHTML = `${(G || []).length ? `<h2 style="font-size:18px;margin-top:22px">I tuoi obiettivi</h2><div class="cpL">${G.map(g => `<div class="cpI"><span class="av" style="background:${g.done_at ? 'var(--ok)' : 'var(--blu)'}">${g.done_at ? '✓' : '◎'}</span><div class="g"><b>${esc(g.title)}</b><small>${g.target ? esc(g.target) + ' · ' : ''}${g.done_at ? 'raggiunto il ' + fmtD(g.done_at) : g.due ? 'entro il ' + fmtD(g.due) : ''}</small></div></div>`).join('')}</div>` : ''}
      <h2 style="font-size:18px;margin-top:22px">Foto progressi</h2><p class="note">Stessa luce, stessa posizione, ogni 2-4 settimane. Le vede solo il tuo coach. <a class="btn ghost" href="#foto" onclick="try{sessionStorage.setItem('fpSel','1')}catch(e){}" style="margin-left:6px">Confronta foto a scelta: slider o affiancate</a></p>
      <div class="cpF"><label>Categoria<select id="cpPA"><option value="fronte">Fronte</option><option value="lato_sinistro">Lato sinistro</option><option value="lato_destro">Lato destro</option><option value="retro">Retro</option><option value="posa">Posa</option></select></label><label>Giorno della foto<input type="date" id="cpPDay" value="${iso(new Date())}" max="${iso(new Date())}"></label><label>Peso (facoltativo)<input id="cpPW" inputmode="decimal" placeholder="kg"></label><label>Foto<input type="file" id="cpPF" accept="image/*" multiple></label></div>
      <p class="note" id="cpPS"></p><div id="cpPL">${await photosHtml(P)}</div>`;
    wireCompare(el, P);
    $('cpPF').onchange = async ev => {
      const files = [...ev.target.files]; if (!files.length) return; const st = $('cpPS'); let ok = 0;
      for (const f of files) {
        st.textContent = `Carico ${ok + 1} di ${files.length}…`;
        try { const blob = await shrink(f); const path = `${me.id}/${prof.pro_id}/progress/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
          const up = await sb.storage.from('files').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
          const w8 = parseFloat(($('cpPW').value || '').replace(',', '.'));
          const r = await sb.from('progress_photos').insert({ client_id: me.id, pro_id: prof.pro_id, path, angle: $('cpPA').value, taken_on: (($('cpPDay')||{}).value || iso(new Date())), weight: isFinite(w8) ? w8 : null }); if (r.error) throw r.error; ok++;
        } catch (er) { st.textContent = 'Non caricata: ' + (er.message || er); return; }
      }
      await sendMsg(null, `📸 Ho caricato ${ok === 1 ? 'una nuova foto' : ok + ' nuove foto'} dei progressi.`); toast('Foto caricate'); clientProgress();
    };
  }
  function shrink(file) {
    return new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1400 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : ko(new Error('immagine non leggibile')), 'image/jpeg', .85); URL.revokeObjectURL(im.src); }; im.onerror = () => ko(new Error('immagine non leggibile')); im.src = URL.createObjectURL(file); });
  }

  /* ---------------- disegno e azioni ---------------- */
  function draw(k) {
    const box = $('cp-' + k); if (!box) return;
    if (!dc().me) return;
    if (k === 'agenda') return drawAgenda(box);
    if (!isPro()) { if (k === 'notifiche') { if (window.NOTIF && NOTIF.drawClient) NOTIF.drawClient(box); else box.innerHTML = '<h1>Notifiche</h1><p class="note">Carico le tue notifiche…</p>'; return; } /* r305: se notif.js arriva dopo, l'elenco lo disegna lui */ box.innerHTML = `<h1>${NEW[k][0]}</h1><p class="sub">Questa sezione è per i professionisti.</p>`; return; }
    if (!D && !box.querySelector('h1')) box.innerHTML = '<p class="note">Carico…</p>';
    if (k === 'notifiche') { if (window.NOTIF) prime(box, () => NOTIF.draw(box)).then(() => NOTIF.draw(box)); return; }
    ({ segnali: drawSegnali, modelli: drawModelli, automazioni: drawAutomazioni })[k](box);
  }
  /* Dopo un tocco: la schermata si ridisegna subito con i dati già in memoria (con la modifica applicata),
     il salvataggio e il ricaricamento vanno in sottofondo. */
  function redraw() {
    const k = location.hash.slice(1); noBg = true;
    const y = window.scrollY || 0; // il ridisegno async non deve far perdere la posizione nella lista
    let p;
    try {
      if (KEYS.includes(k)) { const box = $('cp-' + k); if (box) p = ({ segnali: drawSegnali, modelli: drawModelli, automazioni: drawAutomazioni, agenda: drawAgenda })[k](box); }
      else if (k === 'clienti' && lastTab && document.body.contains(lastTab[2])) p = clientTab(...lastTab);
      else if (k === 'dashboard') p = dash($('cpDashX'));
    } catch (e) {}
    Promise.resolve(p).catch(() => {}).finally(() => { noBg = false; if (y && location.hash.slice(1) === k) { if (window.BACKNAV && BACKNAV.scrollRestore) BACKNAV.scrollRestore(y); else window.scrollTo(0, y); } });
  }
  function refresh() {
    const k = location.hash.slice(1);
    (Dload ? Dload.catch(() => {}).then(() => load(true)) : load(true)).then(() => { if (location.hash.slice(1) !== k) return; redraw(); if (k === 'clienti' && window.COACHAPP) (window.COACHAPP.soft || window.COACHAPP.reload)(); });
  }
  // fast(modifica locale, richiesta, messaggio): applica subito, salva in sottofondo, in caso di errore torna ai dati veri
  async function fast(mut, req, msg) {
    if (D) try { mut(D); } catch (e) {}
    if (msg) toast(msg); redraw();
    let r; try { r = await req(); } catch (e) { r = { error: e }; }
    if (r && r.error) { toast('Non salvato: ' + (r.error.message || r.error)); }
    refresh(); return !(r && r.error);
  }
  const nowIso = () => new Date().toISOString();
  const tmpId = () => -Date.now() - Math.floor(Math.random() * 1000);
  document.addEventListener('change', async e => {
    const t = e.target.closest('[data-task]'); if (!t) return;
    const { sb } = dc(); const v = t.checked ? new Date().toISOString() : null; const x = D && D.tasks.find(y => y.id === +t.dataset.task); const old = x && x.done_at; if (x) x.done_at = v;
    const r = await sb.from('client_tasks').update({ done_at: v }).eq('id', +t.dataset.task);
    if (r.error) { if (x) x.done_at = old; t.checked = !t.checked; return toast('Non salvato: ' + r.error.message); }
  });
  document.addEventListener('click', e => {
    const kb = e.target.closest('.nbKeep[data-keep][data-ks]'); if (!kb || !window.NB) return;
    if (kb.dataset.ks !== 'segnali' && kb.dataset.ks !== 'agenda') return;
    e.stopPropagation(); NB.keepNew(kb.dataset.keep, kb.dataset.ks); nbCoach(); kb.textContent = 'Resta come nuovo'; kb.disabled = true; toast('Il numero resta finché non riapri la sezione');
  }, true);
  document.addEventListener('click', async e => {
    const z = e.target.closest('img[data-zoom]'); if (z) { const o = document.createElement('div'); o.className = 'cpZoom'; o.innerHTML = `<img src="${esc(z.src)}" alt="${esc(z.alt)}">`; o.onclick = () => o.remove(); document.body.appendChild(o); return; }
    const host = e.target.closest('[id^="cp-"],#caCl,#caDash,#cpCliP') || (e.target.closest('[data-sc],[data-sk],[data-sf],[data-sv]') ? $('cp-segnali') : null); if (!host) return; /* r237: sottocategorie cliccabili anche se spostate dalla riga apice */
    const sl = e.target.closest('[data-slot]'); if (sl) { bookSel = +sl.dataset.slot; host.querySelectorAll('[data-slot]').forEach(x => x.classList.toggle('on', x === sl)); const bt = host.querySelector('[data-a="bk-send"]'); if (bt) bt.disabled = false; return; }
    const sf = e.target.closest('[data-sf]'); if (sf) { sigF = sf.dataset.sf; return drawSegnali(host); }
    const sc = e.target.closest('[data-sc]'); if (sc) { sigCat = sc.dataset.sc; sigKind = 'all'; return drawSegnali(host); }
    const sk = e.target.closest('[data-sk]'); if (sk) { sigKind = sk.dataset.sk; return drawSegnali(host); }
    const sv = e.target.closest('[data-sv]'); if (sv) { sigView = sv.dataset.sv; try { localStorage.setItem('cpSigV', sigView); } catch (er) {} return drawSegnali(host); }
    const ef = e.target.closest('[data-ef]'); if (ef) { exF = ef.dataset.ef; return drawEsecuzioni(host); }
    const mt = e.target.closest('[data-mt]'); if (mt) { mTab = mt.dataset.mt; mEdit = null; return drawModelli(host); }
    const bt = e.target.closest('[data-a]'); if (!bt) return;
    const [a, x, y, z2] = bt.dataset.a.split(':'); const { sb, me, prof } = dc();
    const val = k => { const n = (bt.closest('.cpBox,.cpTab,[id^="cp-"],#caCB') || host).querySelector(`[data-f="${k}"]`); return n ? n.value : ''; };
    const done = (r, msg) => { if (r && r.error) { toast('Non salvato: ' + r.error.message); return false; } if (msg) toast(msg); refresh(); return true; };
    try {
      if (a === 'open') { window.COACHAPP && window.COACHAPP.open ? window.COACHAPP.open(x, y) : (location.hash = '#clienti'); }
      else if (a === 'chat') window.chatOpen ? window.chatOpen(x) : (location.hash = '#messaggi');
      else if (a === 'log') window.trainOpen ? window.trainOpen(x, +y) : (location.hash = '#allenamento');
      else if (a === 'sig') { const p = setSig(x, y, z2); toast(z2 === 'done' ? 'Segnato come risolto' : z2 === 'snoozed' ? 'Rimandato di 7 giorni' : 'Non lo vedrai più'); redraw(); await p; refresh(); }
      else if (a === 'sig-cfg') { sigCfgOpen = !sigCfgOpen; drawSegnali(host); }
      else if (a === 'sig-cfg-save' || a === 'sig-cfg-reset') { const c = a === 'sig-cfg-reset' ? {} : readSigCfg(); if (!c) return; if (await savePrefs({ sigCfg: c })) { toast(a === 'sig-cfg-reset' ? 'Segnali come all\'inizio' : 'Segnali salvati'); sigCfgOpen = a !== 'sig-cfg-save'; nbCoach(); drawSegnali(host); } }
      else if (a === 'sig-snoozeall') { const S = sigFiltered(); const P = S.map(s => setSig(s.c.id, s.k, 'snoozed')); toast('Rimandati di 7 giorni'); redraw(); await Promise.all(P); refresh(); }
      else if (a === 'ex-seen') fast(D => { const l = D.logs.find(l => l.id === +x); if (l) l.seen_at = nowIso(); }, () => sb.from('workout_logs').update({ seen_at: nowIso() }).eq('id', +x));
      else if (a === 'ex-all') { const ids = D.logs.filter(l => !l.seen_at).map(l => l.id); fast(D => D.logs.forEach(l => { if (ids.includes(l.id)) l.seen_at = nowIso(); }), () => sb.from('workout_logs').update({ seen_at: nowIso() }).in('id', ids), 'Tutte segnate come lette'); }
      else if (a === 'm-from') fromClient(host);
      else if (a === 'm-new-advice') { mEdit = 'new'; drawModelli(host); }
      else if (a === 'm-seed') { for (const [n, t] of ADVICE) await sb.from('nutrition_templates').insert({ pro_id: me.id, kind: 'advice', name: n, data: { text: t } }); drawModelli(host); }
      else if (a === 'm-view') { const t = (host._T || []).find(t => t.id === +x); if (t) tplView(t, host); }
      else if (a === 'm-edit') { const t = (host._T || []).find(t => t.id === +x); if (t) tplEdit(t, host); else { mEdit = +x; drawModelli(host).then(() => { const f = $('cpMT'); f && f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); } }
      else if (a === 'm-cancel') { mEdit = null; drawModelli(host); }
      else if (a === 'm-save') { const F = $('cpMT'); const g = k => (F.querySelector(`[data-f="${k}"]`) || {}).value; const name = (g('name') || '').trim(); if (!name) return toast('Scrivi un nome');
        const row = { name, folder: (g('folder') || '').trim(), updated_at: new Date().toISOString() }; if (x === 'new') Object.assign(row, { pro_id: me.id, kind: 'advice', data: { text: g('text') || '' } }); else if (g('text') != null) row.data = { text: g('text') };
        const r = x === 'new' ? await sb.from('nutrition_templates').insert(row) : await sb.from('nutrition_templates').update(row).eq('id', +x); if (r.error) return toast('Non salvato: ' + r.error.message); mEdit = null; toast('Salvato'); drawModelli(host); }
      else if (a === 'm-del') { if (!confirm('Eliminare il modello? I piani già assegnati restano.')) return; const r = await sb.from('nutrition_templates').delete().eq('id', +x); if (r.error) return toast(r.error.message); drawModelli(host); }
      else if (a === 'm-use') { const t = (host._T || []).find(t => t.id === +x); if (t) useTpl(t); }
      else if (a === 'auto-save') { const B = bt.closest('[data-auto]'); const g = k => B.querySelector(`[data-f="${k}"]`);
        const r = await sb.from('automations').upsert({ pro_id: me.id, kind: x, active: g('active').checked, days: g('days') ? Math.max(1, Math.min(90, +g('days').value || 7)) : 7, message: g('message').value.trim(), updated_at: new Date().toISOString() }, { onConflict: 'pro_id,kind' });
        if (r.error) return toast('Non salvato: ' + r.error.message); toast(g('active').checked ? 'Automazione attiva' : 'Salvata (non attiva)'); }
      else if (a === 'rec-add') { const F = $('cpRec'); const g = k => F.querySelector(`[data-f="${k}"]`).value; const to = g('to');
        const r = await sb.from('form_recur').insert({ pro_id: me.id, form_id: +g('form'), client_id: to[0] === 'c' ? to.slice(1) : null, group_id: to[0] === 'g' ? +to.slice(1) : null, every_days: +g('every'), next_on: g('next') || iso(new Date()) });
        if (r.error) return toast('Non salvato: ' + r.error.message); toast('Invio ricorrente aggiunto'); drawAutomazioni(host); }
      else if (a === 'rec-tog') { const r = await sb.from('form_recur').update({ active: y === '1' }).eq('id', +x); if (r.error) return toast(r.error.message); drawAutomazioni(host); }
      else if (a === 'rec-del') { if (!confirm('Eliminare l\'invio ricorrente? I questionari già inviati restano.')) return; await sb.from('form_recur').delete().eq('id', +x); drawAutomazioni(host); }
      else if (a === 'ap-new') { await load(); apForm(null); if (x) setTimeout(() => { const s = document.querySelector('.pshO [data-f="c"]'); if (s) s.value = x; }, 0); }
      else if (a === 'ap-edit') apForm(D.appts.find(p => p.id === +x));
      else if (a === 'ap-w') { agW = x === '0' ? 0 : agW + +x; drawAgenda(host); }
      else if (a === 'ap-ics') ics(D.appts.filter(p => p.status !== 'cancelled' && new Date(p.ends_at) > Date.now() - 7 * DAY));
      else if (a === 'ap-ok') { const p = D.appts.find(q2 => q2.id === +x); const ok = await fast(() => { p.status = 'confirmed'; }, () => sb.from('appointments').update({ status: 'confirmed' }).eq('id', +x), 'Confermato'); if (ok && p.client_id) sendMsg(p.client_id, `📅 Confermato: ${p.title || p.kind}, ${fmtDT(p.starts_at)}. A presto!`); }
      else if (a === 'ap-cancel') { const p = isPro() ? D.appts.find(q2 => q2.id === +x) : null;
        const o = document.createElement('div'); o.className = 'pshO';
        o.innerHTML = `<div class="bx" role="dialog" aria-label="Annulla appuntamento"><b>Annullare l'appuntamento?</b><p class="note" style="margin:8px 0">${p ? esc(p.title || p.kind) + ' · ' + esc(fmtDT(p.starts_at)) : ''}</p><div class="caA"><button class="btn" data-x="ok">Sì, annulla</button><button class="btn ghost" data-x="no">No</button></div></div>`;
        document.body.appendChild(o);
        o.onclick = async e => { if (e.target === o || e.target.dataset.x === 'no') return o.remove(); if (e.target.dataset.x !== 'ok') return; o.remove();
          const r = await sb.from('appointments').update({ status: 'cancelled' }).eq('id', +x); if (r.error) return toast(r.error.message);
          if (isPro() && p && p.client_id) await sendMsg(p.client_id, `📅 ${p.status === 'requested' ? 'Non riesco a confermare' : 'Annullato'}: ${p.title || p.kind}, ${fmtDT(p.starts_at)}. Scrivimi e troviamo un altro orario.`);
          if (!isPro()) await sendMsg(null, `📅 Ho annullato l'appuntamento del ${fmtDT((await q(sb.from('appointments').select('starts_at').eq('id', +x).single()) || {}).starts_at || Date.now())}.`);
          toast('Annullato'); isPro() ? refresh() : drawAgendaClient(host); }; }
      else if (a === 'ap-hours') { if (hoursKo) return toast('Orari non caricati dal server: riapri Agenda e riprova'); const F = $('cpHours'); const g = k => F.querySelector(`[data-f="${k}"]`); const hours = {};
        for (let i = 1; i <= 7; i++) { const v = g('h' + i).value.trim(); if (!v) continue; const L = v.split(',').map(s => s.trim().split('-').map(t => t.trim())).filter(p => p.length === 2 && /^\d{1,2}:\d{2}$/.test(p[0]) && /^\d{1,2}:\d{2}$/.test(p[1])).map(p => p.map(t => t.padStart(5, '0')));
          if (!L.length) return toast(`Orari di ${DAYS[i - 1]} non validi: usa 09:00-13:00`); hours[i] = L; }
        const lk = g('link').value.trim(); if (lk) { if (!bookUrl(lk)) return toast('Link non valido: deve iniziare con https://'); hours.link = lk; }
        const absences = g('abs').value.split('\n').map(s => s.trim().split(/\s+/)).filter(p => /^\d{4}-\d{2}-\d{2}$/.test(p[0])).map(p => ({ from: p[0], to: /^\d{4}-\d{2}-\d{2}$/.test(p[1] || '') ? p[1] : p[0] }));
        done(await sb.from('pro_hours').upsert({ pro_id: me.id, booking: g('booking').checked, slot_min: Math.max(15, Math.min(240, +g('slot').value || 60)), hours, absences, kinds: g('kinds').value.trim() || 'Visita', updated_at: new Date().toISOString() }), 'Orari salvati'); }
      else if (a === 'bk-send') { if (!bookSel) return; const H = host._H; const s = new Date(bookSel);
        const r = await sb.from('appointments').insert({ pro_id: prof.pro_id, client_id: me.id, kind: ($('cpBk') || {}).value || 'Visita', title: ($('cpBk') || {}).value || 'Visita', note: ($('cpBkN') || {}).value || '', starts_at: s.toISOString(), ends_at: new Date(+s + (H.slot_min || 60) * 6e4).toISOString(), status: 'requested' });
        if (r.error) return toast('Non inviata: ' + r.error.message); await sendMsg(null, `📅 Ho chiesto un appuntamento (${($('cpBk') || {}).value || 'visita'}) per ${fmtDT(s)}.`); bookSel = null; toast('Richiesta inviata al coach'); drawAgendaClient(host); }
      else if (a === 'goal-add') { const t = val('gt').trim(); if (!t) return toast('Scrivi l\'obiettivo'); const row = { pro_id: me.id, client_id: x, title: t, target: val('gv').trim(), due: val('gd') || null }; fast(D => D.goals.unshift({ ...row, id: tmpId(), created_at: nowIso() }), () => sb.from('client_goals').insert(row), 'Obiettivo aggiunto'); }
      else if (a === 'goal-done') fast(D => { const g = D.goals.find(g => g.id === +x); if (g) g.done_at = nowIso(); }, () => sb.from('client_goals').update({ done_at: nowIso() }).eq('id', +x), 'Obiettivo raggiunto 🎉');
      else if (a === 'goal-del') { if (confirm('Eliminare l\'obiettivo?')) fast(D => { D.goals = D.goals.filter(g => g.id !== +x); }, () => sb.from('client_goals').delete().eq('id', +x)); }
      else if (a === 'meta-save') { const row = { client_id: x, pro_id: me.id, ctype: val('ct').trim(), active: val('ca') === '1', notes: val('cn'), updated_at: nowIso() }; fast(D => { const o = D.cc.find(c => c.client_id === x); o ? Object.assign(o, row) : D.cc.push(row); }, () => sb.from('coach_clients').upsert(row), 'Salvato'); }
      else if (a === 'task-add') { const t = val('tt').trim(); if (!t) return toast('Scrivi l\'azione'); const row = { pro_id: me.id, client_id: x, title: t, due: val('td') || null }; fast(D => D.tasks.unshift({ ...row, id: tmpId(), created_at: nowIso() }), () => sb.from('client_tasks').insert(row), 'Azione aggiunta'); }
      else if (a === 'task-del') fast(D => { D.tasks = D.tasks.filter(t => t.id !== +x); }, () => sb.from('client_tasks').delete().eq('id', +x));
      else if (a === 'ev-add') { const t = val('et').trim(); if (!t) return toast('Scrivi cosa è successo'); const row = { pro_id: me.id, client_id: x, kind: val('ek'), title: t, body: val('eb').trim(), day: val('ed') || iso(new Date()) }; fast(D => D.events.unshift({ ...row, id: tmpId(), created_at: nowIso() }), () => sb.from('client_events').insert(row), 'Evento aggiunto'); }
      else if (a === 'ev-del') fast(D => { D.events = D.events.filter(v => v.id !== +x); }, () => sb.from('client_events').delete().eq('id', +x));
    } catch (er) { toast('Errore: ' + (er.message || er)); }
  });

  /* ---------------- ganci per coachapp.js ---------------- */
  window.COACHPRO = {
    nav: groupNav, dash, clientTab, tabs: PTABS, load: how => how === 'cache' ? prime(null, () => {}, false).then(() => D) : load(true),
    meta: id => meta(id), data: () => D, pickClients: (t, ok, o) => pickClients(t, ok, o), sendMsg: (id, body) => sendMsg(id, body), openTasks: id => D ? D.tasks.filter(t => t.client_id === id && !t.done_at).length : 0,
    types: () => D ? [...new Set(D.cc.map(x => x.ctype).filter(Boolean))] : [], ready: () => !!(D && D.ok),
    signals: () => signals(), sigBadge: () => sigBadge(), sigKey: s => sigKey(s), groups: GROUPS, groupsNow: () => groups(), navModes: () => ({ list: MODES, cur: mode }), nbCoach: () => nbCoach(), savePrefs: p => savePrefs(p), reqs: () => reqs(), apKey: a => apKey(a), seeHere: k => seeHere(k)
  };
  let lastUid = null;
  addEventListener('dc-auth', () => { const uid = dc().me && dc().me.id; if (uid !== lastUid) { D = null; Dload = null; lastUid = uid; } groupNav(); route(); clientProgress(); if (isPro()) load(true); });
  addEventListener('hashchange', () => { if (location.hash === '#progressi') clientProgress(); });
  if (window.COACHAPP && window.COACHAPP.paint) window.COACHAPP.paint();
  if (window.DC && dc().me) { groupNav(); route(); clientProgress(); if (isPro()) { load(true); if (window.COACHAPP && /^#(dashboard|clienti)$/.test(location.hash)) window.COACHAPP.reload(); } }
})();
