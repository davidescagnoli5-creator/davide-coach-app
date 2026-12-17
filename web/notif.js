/* Notifiche del coach: centro con categorie e sottocategorie, scelta di cosa fa il numero rosso,
   come (app, push, email, Telegram, WhatsApp) e quando ricevere gli avvisi.
   Preferenze in profiles.prefs.notify:
     badge: { sections: {k:false}, sigCats: {cat:false}, sigKinds: {kind:false}, sigSev: 1|2|3 }
     ch:    { cat: { push, email, tg, wa } }      cat = vedi CH
     when:  { mode: 'subito'|'riepilogo'|'entrambi', hours: ['08:00'], days: [0..6], quiet: { on, from, to } }
     email, wa (numero), tgCode (codice per collegare Telegram)
   Gli avvisi fuori dall'app li manda la Edge Function "notify" (supabase/functions/notify), ogni 10 minuti. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const CP = () => window.COACHPRO || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/notify';
  const P = () => (((dc().prof || {}).prefs || {}).notify) || {};
  const ago = d => { const m = Math.round((Date.now() - new Date(d)) / 6e4); return m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' ore fa' : Math.round(m / 1440) + ' giorni fa'; };

  // sezioni del menu che possono avere un numero, con la spiegazione di cosa contano
  const SEC = {
    segnali: ['Segnali', 'Segnali nuovi dei clienti, secondo le categorie scelte qui sotto'],
    agenda: ['Agenda', 'Richieste di appuntamento da confermare'],
    clienti: ['Clienti', 'Avvisi sulle schede dei clienti'],
    archivio: ['Archivio', 'Ex clienti con novità'],
    messaggi: ['Messaggi', 'Messaggi dei clienti non ancora letti'],
    anamnesi: ['Questionari', 'Questionari e check compilati da leggere'],
    mappa: ['Mappe clienti', 'Commenti e proposte sulle mappe'],
    allenamento: ['Allenamenti', 'Allenamenti completati e note sugli esercizi da vedere'],
    esecuzioni: ['Esecuzioni', 'Esecuzioni da vedere'],
    piani: ['Piani', 'Avvisi sui piani'],
    community: ['Community', 'Post e commenti nuovi'],
    bacheca: ['Bacheca', 'Avvisi in bacheca'],
    automazioni: ['Automazioni', 'Automazioni con avvisi'],
    coach: ['Coach AI', 'Generazioni AI completate'],
    abbonamento: ['Abbonamento', 'Pagamenti e abbonamenti'],
    idee: ['Idee e segnalazioni', 'Nuove segnalazioni e risposte']
  };
  // categorie degli avvisi fuori dall'app
  const CH = [
    ['sig_op', 'Segnali operativi', 'Programmi, piani, integrazione e abbonamenti in scadenza; clienti senza programma o piano'],
    ['sig_ad', 'Segnali di aderenza', 'Clienti spariti o mai partiti, allenamenti, diario, check e pesate'],
    ['sig_com', 'Segnali di comunicazione', 'Chat ferme e clienti che aspettano una tua risposta'],
    ['sig_sal', 'Segnali di salute e benessere', 'Dolori, fatica, sonno, passi, peso'],
    ['messaggi', 'Messaggi dei clienti', 'Ogni nuovo messaggio, vocale o allegato in chat'],
    ['idee', 'Idee e segnalazioni', 'Nuove segnalazioni e messaggi sulle segnalazioni'],
    ['clienti_nuovi', 'Nuovi clienti', 'Quando un cliente si collega al tuo codice coach'],
    ['questionari', 'Questionari e check-in compilati', 'Quando un cliente invia un questionario o un check'],
    ['allenamenti', 'Allenamenti completati', 'Quando un cliente chiude un allenamento'],
    ['risposte', 'Risposte e commenti dei clienti', 'Note sugli esercizi, commenti sulle mappe, risposte'],
    ['dolore', 'Dolore e malessere', 'Segnalazioni di dolore, fastidio o malessere dai clienti'],
    ['agenda', 'Appuntamenti', 'Richieste, conferme e modifiche degli appuntamenti'],
    ['pagamenti', 'Pagamenti e abbonamenti', 'Nuovi abbonamenti, rinnovi e pagamenti dei clienti'],
    ['wearable', 'Wearable e dati di salute', 'Nuovi dati dai dispositivi collegati dei clienti'],
    ['ai', 'Generazioni AI completate', 'Quando una generazione o automazione AI finisce'],
    ['piani', 'Piani e progressioni', 'Avvisi sui piani dei clienti'],
    ['promemoria', 'Promemoria e scadenze', 'Scadenze e promemoria programmati'],
    ['community', 'Community e bacheca', 'Post, commenti e avvisi in bacheca'],
    ['sistema', 'Aggiornamenti di sistema', 'Novità e avvisi generali dell\'app']
  ];
  const CHN = [['push', 'Push'], ['email', 'Email'], ['tg', 'Telegram'], ['wa', 'WhatsApp']];
  const DEF_CH = { push: true, email: false, tg: false, wa: false };
  const chOf = (p, c) => Object.assign({}, DEF_CH, (p.ch || {})[c] || {});
  const DAYS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Gio'], [5, 'Ven'], [6, 'Sab'], [0, 'Dom']];

  document.head.insertAdjacentHTML('beforeend', `<style>
.caSeg .ntTabN{background:#e53935;color:var(--tx-onacc,#fff);border-radius:999px;font-size:11px;font-weight:800;padding:0 6px;line-height:18px;margin-left:4px;display:inline-block}
.ntBell{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 4px}.ntBell .chip.on{border-color:var(--blu,#1a73e8);background:var(--ice);font-weight:700}
.ntTot{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin:4px 0 12px}.ntTot b{font-size:28px}
.ntG{border:1px solid var(--line);border-radius:14px;padding:4px 12px 8px;margin:10px 0;background:var(--bg)}
.ntG>h2{font-size:16px;margin:8px 0 4px;display:flex;align-items:center;gap:8px}.ntG>h2 .n{background:#e53935;color:var(--tx-onacc,#fff);border-radius:999px;font-size:12px;padding:0 8px;line-height:20px}
.ntS{border-top:1px solid var(--line)}.ntS:first-of-type{border-top:0}
.ntS>summary{display:flex;gap:10px;align-items:center;padding:10px 2px;cursor:pointer;list-style:none;min-height:44px}.ntS>summary::-webkit-details-marker{display:none}
.ntS>summary .t{flex:1;min-width:0}.ntS>summary small{display:block;color:var(--mut);font-size:12px}
.ntN{background:#e53935;color:var(--tx-onacc,#fff);border-radius:999px;font-size:12px;font-weight:800;padding:0 8px;line-height:22px;min-width:22px;text-align:center}
.ntN.z{background:var(--ice);color:var(--mut)}.ntN.x{background:var(--line);color:var(--mut);text-decoration:line-through}
.ntIt{display:flex;gap:8px;align-items:center;padding:6px 2px 6px 14px;border-left:3px solid var(--ice);margin:4px 0 4px 6px;flex-wrap:wrap}
.ntIt .g{flex:1 1 200px;min-width:0}.ntIt small{display:block;color:var(--mut);font-size:12px}.ntIt button,.ntIt a{font-size:13px;padding:5px 10px}
.ntSub{margin:4px 0 8px 6px}.ntSub h4{margin:8px 0 2px;font-size:13px;color:var(--blu2)}
.ntBx{border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:10px 0;background:var(--bg)}.ntBx h3{margin:2px 0 6px;font-size:16px}
.ntChk{display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px dashed var(--line)}.ntChk:last-child{border-bottom:0}.ntChk input{margin-top:3px}.ntChk small{display:block;color:var(--mut);font-size:12px}
.ntInd{padding-left:26px}
.ntMx{width:100%;border-collapse:collapse;font-size:14px}.ntMx th{font-size:12px;color:var(--mut);text-align:center;padding:6px 4px;border-bottom:1px solid var(--line)}.ntMx th:first-child{text-align:left}
.ntMx td{padding:7px 4px;border-bottom:1px solid var(--line);text-align:center}.ntMx td:first-child{text-align:left}.ntMx td small{display:block;color:var(--mut);font-size:12px}.ntMx input{width:20px;height:20px}
.ntCh{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}.ntCh>div{border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.ntSt{font-size:12px;font-weight:700;border-radius:999px;padding:1px 8px;display:inline-block;margin-left:6px}.ntSt.ok{background:#e6f4ea;color:#1e6b34}.ntSt.no{background:#fff3e0;color:var(--tx-warn,#9a5b00)}
.ntWhen{display:grid;gap:10px}.ntDays{display:flex;gap:6px;flex-wrap:wrap}.ntDays label{border:1.5px solid var(--line);border-radius:10px;padding:6px 10px;display:flex;gap:6px;align-items:center;cursor:pointer}
.ntHrs{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.ntHrs input{width:auto!important;min-width:110px}
@media(max-width:600px){.ntMx td small{display:none}}
</style>`);

  let tab = 'vedere', srv = null, srvT = 0;
  const D = () => (CP().data && CP().data()) || null;
  const cnt = k => window.NB ? NB.count(k, true) : 0;
  const off = k => window.NB ? NB.off(k) : false;

  async function call(body) {
    const { sb } = dc(); const { data } = await sb.auth.getSession(); const tok = data && data.session && data.session.access_token;
    return fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify(body) }).then(r => r.json()).catch(e => ({ ok: false, error: 'Il servizio degli avvisi non risponde (' + e.message + ')' }));
  }
  async function server(force) { if (!force && srv && Date.now() - srvT < 60e3) return srv; srv = await call({ action: 'status' }); srvT = Date.now(); return srv; }

  /* ---------- Da vedere ---------- */
  function sigTree() {
    const S = window.SIGNALS, L = CP().signals ? CP().signals() : [], badge = new Set((CP().sigBadge ? CP().sigBadge() : []).map(CP().sigKey));
    if (!S || !L.length) return '<p class="note ntSub">Nessun segnale aperto.</p>';
    return `<div class="ntSub">${S.CATS.map(([ck, cl]) => { const C = L.filter(s => s.cat === ck); if (!C.length) return '';
      return `<h4>${esc(cl)} · ${C.length}</h4>${S.ORDER.filter(k => S.KINDS[k].cat === ck).map(k => { const X = C.filter(s => s.k === k); if (!X.length) return ''; const nw = X.filter(s => badge.has(CP().sigKey(s)) && !NB.seen(CP().sigKey(s))).length;
        return `<div class="ntIt"><div class="g"><b>${esc(S.KINDS[k].label)}</b><small>${X.slice(0, 6).map(s => esc(s.c.name)).join(', ')}${X.length > 6 ? ` e altri ${X.length - 6}` : ''}</small></div><span class="ntN ${nw ? '' : 'z'}" title="${nw} nuovi">${X.length}</span><a class="chip" href="#segnali" data-nsk="${k}">Apri</a></div>`; }).join('')}`; }).join('')}</div>`;
  }
  function items(k) {
    const d = D(); if (!d) return '';
    const nm = id => ((d.cl || []).find(c => c.id === id) || {}).name || 'Cliente';
    if (k === 'segnali') return sigTree();
    if (k === 'agenda') { const R = CP().reqs ? CP().reqs() : []; return R.length ? R.map(a => `<div class="ntIt"><div class="g"><b>${esc(nm(a.client_id))}</b><small>chiede ${new Date(a.starts_at).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></div><a class="chip" href="#agenda">Apri</a></div>`).join('') : ''; }
    if (k === 'messaggi') {
      const U = (d.msg || []).filter(m => m.sender === m.client_id && !m.read_at); const by = {}; U.forEach(m => { (by[m.client_id] = by[m.client_id] || []).push(m); });
      return Object.entries(by).map(([id, L]) => `<div class="ntIt"><div class="g"><b>${esc(nm(id))}</b><small>${L.length === 1 ? '1 messaggio' : L.length + ' messaggi'} · ${ago(L[0].created_at)}</small></div><button class="chip" data-nchat="${id}">Apri chat</button></div>`).join('');
    }
    if (k === 'anamnesi') return (d.fdone || []).slice(0, 20).map(f => `<div class="ntIt"><div class="g"><b>${esc(nm(f.client_id))}</b><small>${esc(f.title)} · ${f.done_at ? ago(f.done_at) : ''}</small></div>${f.kind === 'profilo_alim' && window.FOODPROF ? `<button type="button" class="chip" data-fpo="${esc(f.client_id)}" onclick="FOODPROF.openCoach(this.dataset.fpo)">Apri il profilo</button>` : f.kind === 'screen_circ' && window.CIRCSCR ? `<button type="button" class="chip" data-cso="${esc(f.client_id)}" onclick="CIRCSCR.openCoach(this.dataset.cso)">Apri lo screening</button>` : '<a class="chip" href="#anamnesi">Apri</a>'}</div>`).join('');
    if (k === 'allenamento' || k === 'esecuzioni') return (d.logs || []).filter(l => !l.seen_at).slice(0, 20).map(l => `<div class="ntIt"><div class="g"><b>${esc(nm(l.client_id))}</b><small>${esc(l.name || 'Allenamento')} · ${ago(l.done_at)}</small></div><button class="chip" data-nlog="${l.client_id}:${l.id}">Apri</button></div>`).join('');
    if (k === 'idee') { const L = window.FEEDBACK && FEEDBACK.unreadList ? FEEDBACK.unreadList() : []; return L.slice(0, 20).map(x => `<div class="ntIt"><div class="g"><b>${esc(x.title || 'Segnalazione')}</b><small>${x.name ? esc(x.name) + ' · ' : ''}${ago(x.at)}${x.unread ? ` · ${x.unread} ${x.unread === 1 ? 'messaggio nuovo' : 'messaggi nuovi'}` : ''}</small></div><a class="chip" href="#idee">Apri</a></div>`).join(''); }
    if (k === 'clienti') { const L = (d.cl || []).filter(c => c.created_at && Date.now() - new Date(c.created_at) < 30 * 864e5 && !(window.NB && NB.seen('cl:' + c.id))); return L.slice(0, 20).map(c => `<div class="ntIt"><div class="g"><b>${esc(c.name || 'Nuovo cliente')}</b><small>collegato ${ago(c.created_at)}</small></div><a class="chip" href="#clienti">Apri</a></div>`).join(''); }
    return '';
  }
  function drawVedere(box) {
    const G = CP().groups || [], was = new Set([...box.querySelectorAll('details.ntS')].map(d => d.open ? d.dataset.k2 : "-" + d.dataset.k2));
    const tot = window.NB && NB.pair ? NB.pair('notifiche').big : 0; // r163: stesso numero grande del badge (solo principali, mini a parte)
    const gHtml = G.map(([lab, ks]) => {
      const rows = ks.filter(k => SEC[k]).map(k => [k, cnt(k)]).filter(([k, n]) => n || k === 'segnali' || k === 'agenda'); if (!rows.length) return '';
      const gn = rows.reduce((a, [k, n]) => a + (off(k) ? 0 : n), 0);
      return `<div class="ntG"><h2>${esc(lab)}${gn ? `<span class="n">${gn}</span>` : ''}</h2>${rows.map(([k, n]) => {
        const it = items(k), all = k === 'segnali' && CP().signals ? CP().signals().length : 0;
        const op = was.has(k) || (!was.has('-' + k) && (n > 0 || (k === 'segnali' && all > 0)));
        return `<details class="ntS" data-k2="${k}" ${op ? 'open' : ''}><summary><span class="t"><b>${esc(SEC[k][0])}</b><small>${esc(SEC[k][1])}${all ? ` · ${all} aperti, ${n} nuovi` : ''}${off(k) ? ' · escluso dal numero rosso' : ''}</small></span><span class="ntN ${off(k) ? 'x' : n ? '' : 'z'}">${n}</span></summary>${it || `<p class="note ntSub">${n ? 'Apri la sezione per vederle.' : 'Niente di nuovo.'}</p>`}<div class="cpRow ntSub"><a class="btn ghost" href="#${k}">Vai a ${esc(SEC[k][0])}</a>${(k === 'segnali' || k === 'agenda') && n ? `<button class="btn ghost" data-nsee="${k}">Segna come visti</button>` : ''}</div></details>`;
      }).join('')}</div>`;
    }).join('');
    const mn = window.MINI ? (MINI.unseen ? MINI.unseen() : MINI.count()) : 0;
    const outB = window.NB && NB.inBell ? Object.keys(SEC).filter(k => !NB.inBell(k) && cnt(k)).map(k => SEC[k][0]) : [];
    const html = head() + `<div class="ntTot"><b>${tot}</b><span>${tot === 1 ? 'notifica da vedere' : 'notifiche da vedere'} nel segnalino. Ogni gruppo mostra da quale sezione arrivano; il numero cala appena le apri.${outB.length ? ` Fuori dal segnalino (numero solo sulla loro voce): ${esc(outB.join(', '))}${window.NB && !NB.inBell('mini') ? ', mini notifiche' : ''}.` : window.NB && NB.inBell && !NB.inBell('mini') ? ' Le mini notifiche hanno il numero solo nella loro scheda.' : ''} <button type="button" class="chip" data-ntab="badge">Scegli cosa conta</button></span></div>${gHtml || '<p class="note">Niente da vedere.</p>'}<div class="ntG"><h2>Mini notifiche${mn ? `<span class="n">${mn}</span>` : ''}</h2><p class="note ntSub">Accessi e uscite dei clienti con l'orario esatto, sezioni aperte, messaggi letti, dispositivi nuovi. Non mandano notifiche.</p><div class="cpRow ntSub"><button type="button" class="btn ghost" data-ntab="mini">Apri le mini notifiche</button></div></div>`;
    if (html === box._ntHtml && box.querySelector('.ntTot')) return; // niente è cambiato: non ridisegno, la pagina resta ferma
    box._ntHtml = html; box.innerHTML = html;
  }

  /* ---------- Segnalino (campanella, voce Notifiche, icona dell'app) ----------
     prefs.notify.bell.x = { k: false }   sezioni (e 'mini') che restano fuori dal segnalino: il numero resta solo sulla loro voce
     prefs.notify.cliBell.x = { k: false } la stessa scelta per i clienti di questo coach (la legge nbadge.js lato cliente) */
  const MAIN_OFF = { segnali: false, mini: false }; // «solo le principali»: fuori i segnali automatici e le mini notifiche
  const CLI_SEC = [['oggi', 'Oggi', 'Avvisi del giorno'], ['messaggi', 'Messaggi', 'Messaggi del coach non letti'], ['allenamento', 'Allenamento', 'Nuove schede e progressioni'], ['nutrizione', 'Alimentazione', 'Nuovi piani alimentari'], ['integrazione', 'Integrazione', 'Nuovi piani di integrazione'],
    ['anamnesi', 'Questionari', 'Questionari da compilare'], ['checkin', 'Check-in', 'Check-in e promemoria'], ['mappa', 'Mappa', 'Novità sulla mappa'], ['progressi', 'Progressi', 'Dati nuovi'], ['community', 'Community', 'Post e commenti nuovi'], ['bacheca', 'Bacheca', 'Avvisi in bacheca'],
    ['coach', 'Coach AI', 'Risposte e generazioni AI'], ['dispositivi', 'Dispositivi', 'Dati dai dispositivi collegati'], ['abbonamento', 'Abbonamento', 'Pagamenti e rinnovi'], ['idee', 'Idee e segnalazioni', 'Risposte alle segnalazioni']];
  const CLI_MAIN = ['messaggi', 'allenamento', 'nutrizione', 'integrazione', 'anamnesi', 'checkin', 'abbonamento']; // principali lato cliente
  const sameX = (a, b) => { const ka = Object.keys(a || {}).filter(k => a[k] === false).sort(), kb = Object.keys(b || {}).filter(k => b[k] === false).sort(); return ka.join() === kb.join(); };
  function bellBox() {
    const x = (P().bell || {}).x || {}, G = CP().groups || [], cx = (P().cliBell || {}).x || {};
    const cliMainX = {}; CLI_SEC.forEach(([k]) => { if (!CLI_MAIN.includes(k)) cliMainX[k] = false; });
    const isMain = sameX(x, MAIN_OFF), isAll = !Object.values(x).some(v => v === false);
    const cIsAll = !Object.values(cx).some(v => v === false), cIsMain = sameX(cx, cliMainX);
    return `<div class="ntBx" id="ntBell"><h3>Segnalino</h3><p class="note" style="margin:0 0 6px">Il numero sulla campanella, sulla voce Notifiche e sull'icona dell'app. Quello che togli da qui tiene il suo numero solo dentro la sua sezione (le mini notifiche nella loro scheda).</p>
      <div class="ntBell"><button type="button" class="chip ${isMain ? 'on' : ''}" data-nact="bell-main">Solo le principali</button><button type="button" class="chip ${isAll ? 'on' : ''}" data-nact="bell-all">Tutto (come prima)</button>${!isMain && !isAll ? '<span class="chip on">Su misura</span>' : ''}</div>
      ${G.map(([lab, ks]) => ks.filter(k => SEC[k]).map(k => `<label class="ntChk"><input type="checkbox" data-bl="${k}" ${x[k] === false ? '' : 'checked'}><span><b>${esc(SEC[k][0])}</b> <small>${esc(lab)} · ${esc(SEC[k][1])}</small></span></label>`).join('')).join('')}
      <label class="ntChk"><input type="checkbox" data-bl="mini" ${x.mini === false ? '' : 'checked'}><span><b>Mini notifiche</b> <small>Contano solo i gruppi con «Numero rosso» acceso nella scheda Mini notifiche</small></span></label>
      <div class="cpRow"><button class="btn" data-nact="bell-save">Salva il segnalino</button></div>
      <h3 style="margin-top:16px">Segnalino dei tuoi clienti</h3><p class="note" style="margin:0 0 6px">Cosa conta nel numero sulla campanella e sull'icona dell'app dei tuoi clienti. Le sezioni tolte mostrano il numero solo sulla loro voce. Di base conta tutto.</p>
      <div class="ntBell"><button type="button" class="chip ${cIsMain ? 'on' : ''}" data-nact="cli-main">Solo le principali</button><button type="button" class="chip ${cIsAll ? 'on' : ''}" data-nact="cli-all">Tutto (come prima)</button>${!cIsMain && !cIsAll ? '<span class="chip on">Su misura</span>' : ''}</div>
      ${CLI_SEC.map(([k, l, d]) => `<label class="ntChk"><input type="checkbox" data-cbl="${k}" ${cx[k] === false ? '' : 'checked'}><span><b>${esc(l)}</b> <small>${esc(d)}</small></span></label>`).join('')}
      <div class="cpRow"><button class="btn" data-nact="cli-save">Salva per i clienti</button></div></div>`;
  }
  const readBell = attr => { const o = {}; document.querySelectorAll(`#ntBell [${attr}]`).forEach(i => { if (!i.checked) o[i.getAttribute(attr)] = false; }); return o; };

  /* ---------- Numero rosso ---------- */
  function drawBadge(box) {
    const b = P().badge || {}, S = window.SIGNALS, sec = b.sections || {}, sc = b.sigCats || {}, sk = b.sigKinds || {};
    const G = CP().groups || [];
    box.innerHTML = head() + bellBox() + `<p class="sub">Numero rosso sulle voci del menu. Di base conta tutto. Quello che togli qui perde il numero anche sulla sua voce: resta visibile nella sezione e in Notifiche, solo senza numero.</p>
      <div class="ntBx" id="ntBadge"><h3>Sezioni</h3>${G.map(([lab, ks]) => ks.filter(k => SEC[k]).map(k => `<label class="ntChk"><input type="checkbox" data-bs="${k}" ${sec[k] === false ? '' : 'checked'}><span><b>${esc(SEC[k][0])}</b> <small>${esc(lab)} · ${esc(SEC[k][1])}</small></span></label>`).join('')).join('')}
      <h3 style="margin-top:14px">Segnali che contano</h3>
      <label class="ntChk"><span style="flex:1"><b>Gravità minima</b><small>Contano i segnali da questa gravità in su</small></span><select data-bsev style="max-width:220px">${[[1, 'Tutti (bassi, medi, critici)'], [2, 'Medi e critici'], [3, 'Solo critici']].map(([v, l]) => `<option value="${v}" ${(+b.sigSev || 1) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${S ? S.CATS.map(([ck, cl]) => `<label class="ntChk"><input type="checkbox" data-bc="${ck}" ${sc[ck] === false ? '' : 'checked'}><span><b>${esc(cl)}</b></span></label>${S.ORDER.filter(k => S.KINDS[k].cat === ck).map(k => `<label class="ntChk ntInd"><input type="checkbox" data-bk="${k}" ${sk[k] === false ? '' : 'checked'}><span>${esc(S.KINDS[k].label)}</span></label>`).join('')}`).join('') : ''}
      <div class="cpRow"><button class="btn" data-nact="badge-save">Salva</button><button class="btn ghost" data-nact="badge-reset">Conta tutto</button></div></div>`;
  }
  function readBadge() {
    const b = $('ntBadge'); const o = { sections: {}, sigCats: {}, sigKinds: {}, sigSev: +b.querySelector('[data-bsev]').value || 1 };
    b.querySelectorAll('[data-bs]').forEach(i => { if (!i.checked) o.sections[i.dataset.bs] = false; });
    b.querySelectorAll('[data-bc]').forEach(i => { if (!i.checked) o.sigCats[i.dataset.bc] = false; });
    b.querySelectorAll('[data-bk]').forEach(i => { if (!i.checked) o.sigKinds[i.dataset.bk] = false; });
    return o;
  }

  /* ---------- Come e quando ---------- */
  async function drawCome(box) {
    const p = P(), w = Object.assign({ mode: 'subito', hours: ['08:00'], days: [1, 2, 3, 4, 5, 6, 0], quiet: { on: true, from: '22:00', to: '07:00' } }, p.when || {});
    const me = dc().me || {};
    box.innerHTML = head() + `<p class="sub">Scegli su cosa vuoi essere avvisato fuori dall'app, con quale canale e in quali orari. Dentro l'app vedi sempre tutto qui in Notifiche.</p>
      <div class="ntBx"><h3>Canali</h3><div class="ntCh" id="ntChs"><p class="note">Controllo i canali…</p></div></div>
      <div class="ntBx" id="ntMx"><h3>Cosa e dove</h3><div style="overflow-x:auto"><table class="ntMx"><thead><tr><th>Avviso</th>${CHN.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>
        ${CH.map(([c, l, d]) => { const v = chOf(p, c); return `<tr><td><b>${esc(l)}</b><small>${esc(d)}</small></td>${CHN.map(([k]) => `<td><input type="checkbox" data-mx="${c}:${k}" ${v[k] ? 'checked' : ''} aria-label="${esc(l)} su ${k}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div></div>
      <div class="ntBx ntWhen" id="ntWhen"><h3>Quando</h3>
        <label class="ntChk"><span style="flex:1"><b>Modalità</b><small>Subito: entro 10 minuti da quando succede. Riepilogo: un solo messaggio alle ore scelte con tutto quello che c'è da vedere.</small></span><select data-w="mode" style="max-width:260px">${[['subito', 'Subito'], ['riepilogo', 'Solo riepilogo'], ['entrambi', 'Subito e riepilogo']].map(([v, l]) => `<option value="${v}" ${w.mode === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div><b>Orari del riepilogo</b><div class="ntHrs" id="ntHrs">${w.hours.map(h => `<input type="time" value="${esc(h)}" data-hr>`).join('')}<button type="button" class="chip" data-nact="hr-add">+ orario</button></div></div>
        <div><b>Giorni</b><div class="ntDays">${DAYS.map(([d, l]) => `<label><input type="checkbox" data-day="${d}" ${w.days.includes(d) ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
        <label class="ntChk"><input type="checkbox" data-w="quiet" ${w.quiet && w.quiet.on ? 'checked' : ''}><span style="flex:1"><b>Non disturbare</b><small>In queste ore niente push, Telegram e WhatsApp: gli avvisi arrivano alla fine della pausa. L'email arriva comunque.</small></span>
          <input type="time" data-w="qfrom" value="${esc((w.quiet || {}).from || '22:00')}" style="max-width:130px"> <input type="time" data-w="qto" value="${esc((w.quiet || {}).to || '07:00')}" style="max-width:130px"></label>
        <label class="ntChk"><input type="checkbox" data-w="names" ${p.names ? 'checked' : ''}><span><b>Mostra i nomi dei clienti negli avvisi</b><small>Di base gli avvisi fuori dall'app dicono solo quanti e di che tipo (es. «2 segnali di salute»), così nessun dato dei clienti finisce su email, Telegram o WhatsApp. Accendilo se vuoi anche i nomi.</small></span></label>
      </div>
      <div class="cpRow"><button class="btn" data-nact="come-save">Salva</button></div>`;
    paintChannels(await server());
  }
  function paintChannels(s) {
    const box = $('ntChs'); if (!box) return; const p = P(), me = dc().me || {};
    const ok = s && s.ok; const pv = (s && s.providers) || {};
    const st = (on, txt) => `<span class="ntSt ${on ? 'ok' : 'no'}">${txt}</span>`;
    box.innerHTML = `
      <div><b>Push</b>${st(true, 'attive')}<p class="note">Sul telefono e sul computer dove le hai attivate. Le gestisci dalla campanella 🔔 del menu.</p><button class="chip" data-nact="test:push">Prova</button></div>
      <div><b>Email</b>${ok ? st(pv.email, pv.email ? 'pronta' : 'da collegare') : st(false, 'servizio non attivo')}<input type="email" data-ce="email" placeholder="Indirizzo email" value="${esc(p.email || me.email || '')}" style="margin:6px 0">${pv.email ? '<button class="chip" data-nact="test:email">Prova</button>' : '<p class="note">Serve una chiave di Resend (gratis fino a 3.000 email al mese). Quando c\'è, il riquadro diventa verde.</p>'}</div>
      <div><b>Telegram</b>${ok ? st(pv.tg && s.tg_linked, !pv.tg ? 'da collegare' : s.tg_linked ? 'collegato' : 'da collegare al tuo account') : st(false, 'servizio non attivo')}${pv.tg ? (s.tg_linked ? '<p class="note">Ricevi gli avvisi dal bot dell\'app.</p><button class="chip" data-nact="test:tg">Prova</button> <button class="chip" data-nact="tg-unlink">Scollega</button>' : `<p class="note">Apri il bot, premi Avvia e torna qui: si collega da solo entro 10 minuti.</p><button class="btn ghost" data-nact="tg-link">Collega Telegram</button>`) : '<p class="note">Gratis e istantaneo. Serve creare un bot con BotFather (2 minuti).</p>'}</div>
      <div><b>WhatsApp</b>${ok ? st(pv.wa, pv.wa ? 'pronto' : 'da collegare') : st(false, 'servizio non attivo')}<input type="tel" data-ce="wa" placeholder="Numero con prefisso, es. 393401234567" value="${esc(p.wa || '')}" style="margin:6px 0">${pv.wa ? '<button class="chip" data-nact="test:wa">Prova</button>' : '<p class="note">Richiede WhatsApp Business Platform di Meta: account aziendale verificato, un numero dedicato e un modello di messaggio approvato. Ogni avviso costa qualche centesimo.</p>'}</div>`;
  }
  function readCome() {
    const p = Object.assign({}, P()); const ch = {};
    document.querySelectorAll('#ntMx [data-mx]').forEach(i => { const [c, k] = i.dataset.mx.split(':'); (ch[c] = ch[c] || {})[k] = i.checked; });
    const W = $('ntWhen'), g = k => W.querySelector(`[data-w="${k}"]`);
    const hours = [...W.querySelectorAll('[data-hr]')].map(i => i.value).filter(Boolean);
    const days = [...W.querySelectorAll('[data-day]:checked')].map(i => +i.dataset.day);
    p.ch = ch; p.when = { mode: g('mode').value, hours: hours.length ? [...new Set(hours)].sort() : ['08:00'], days, quiet: { on: g('quiet').checked, from: g('qfrom').value || '22:00', to: g('qto').value || '07:00' } };
    const em = document.querySelector('[data-ce="email"]'), wa = document.querySelector('[data-ce="wa"]');
    if (em) p.email = em.value.trim(); if (wa) p.wa = wa.value.replace(/[^\d]/g, '');
    const nmc = document.querySelector('#ntWhen [data-w="names"]'); if (nmc) p.names = nmc.checked;
    try { p.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome'; } catch (e) { p.tz = 'Europe/Rome'; }
    return p;
  }

  const head = () => { const mu = window.MINI && MINI.unseen ? MINI.unseen() : 0; return `<h1>Notifiche</h1><div class="caSeg" role="tablist">${[['vedere', 'Da vedere'], ['mini', 'Mini notifiche'], ['badge', 'Numero rosso'], ['come', 'Come e quando']].map(([k, l]) => `<button type="button" data-ntab="${k}" class="${tab === k ? 'on' : ''}">${l}${k === 'mini' && mu ? ` <span class="n ntTabN">${mu > 99 ? '99+' : mu}</span>` : ''}</button>`).join('')}</div>`; };
  function draw(box) {
    box = box || $('cp-notifiche'); if (!box || !dc().me) return;
    if (((dc().prof || {}).role) !== 'pro') { box.innerHTML = '<h1>Notifiche</h1><p class="sub">Questa sezione è per i professionisti.</p>'; return; }
    if (tab === 'badge') return drawBadge(box);
    if (tab === 'come') return drawCome(box);
    if (tab === 'mini') return window.MINI ? MINI.draw(box, head()) : (box.innerHTML = head() + '<p class="note">Mini notifiche non disponibili.</p>');
    drawVedere(box);
    if (window.NB && CP().seeHere) { /* aprire Notifiche non azzera le sezioni: si azzerano aprendo la sezione o con Segna come visti */ }
  }
  const save = async patch => { const n = Object.assign({}, P(), patch); const ok = CP().savePrefs ? await CP().savePrefs({ notify: n }) : false; if (ok) { if (CP().nbCoach) CP().nbCoach(); if (window.NB) NB.resync(); } return ok; };

  document.addEventListener('click', async e => {
    const box = e.target.closest('#cp-notifiche'); if (!box) return;
    const t = e.target.closest('[data-ntab]'); if (t) { tab = t.dataset.ntab; return draw(box); }
    const sk = e.target.closest('[data-nsk]'); if (sk) { sessionStorage.setItem('cpSigKind', sk.dataset.nsk); return; }
    const ch = e.target.closest('[data-nchat]'); if (ch) return window.chatOpen ? window.chatOpen(ch.dataset.nchat) : (location.hash = '#messaggi');
    const lg = e.target.closest('[data-nlog]'); if (lg) { const [c, id] = lg.dataset.nlog.split(':'); return window.trainOpen ? window.trainOpen(c, +id) : (location.hash = '#allenamento'); }
    const se = e.target.closest('[data-nsee]'); if (se && window.NB) {
      const k = se.dataset.nsee; if (k === 'segnali') NB.see(CP().signals().map(CP().sigKey), 'segnali'); else NB.see(CP().reqs().map(CP().apKey), 'agenda');
      CP().nbCoach(); toast('Segnati come visti'); return setTimeout(() => draw(box), 500);
    }
    const a = e.target.closest('[data-nact]'); if (!a) return; const act = a.dataset.nact;
    if (act === 'badge-save') { if (await save({ badge: readBadge() })) { toast('Numero rosso aggiornato'); setTimeout(() => draw(box), 500); } }
    else if (act === 'bell-main' || act === 'bell-all' || act === 'bell-save') {
      const x = act === 'bell-main' ? Object.assign({}, MAIN_OFF) : act === 'bell-all' ? {} : readBell('data-bl');
      if (await save({ bell: { x } })) { toast('Segnalino aggiornato'); setTimeout(() => draw(box), 300); }
    }
    else if (act === 'cli-main' || act === 'cli-all' || act === 'cli-save') {
      const x = {}; if (act === 'cli-main') CLI_SEC.forEach(([k]) => { if (!CLI_MAIN.includes(k)) x[k] = false; }); else if (act === 'cli-save') Object.assign(x, readBell('data-cbl'));
      if (await save({ cliBell: { x } })) { toast('Segnalino dei clienti aggiornato'); setTimeout(() => draw(box), 300); }
    }
    else if (act === 'badge-reset') { if (await save({ badge: {} })) { toast('Ora conta tutto'); setTimeout(() => draw(box), 500); } }
    else if (act === 'hr-add') { const i = document.createElement('input'); i.type = 'time'; i.value = '18:00'; i.dataset.hr = 1; a.before(i); }
    else if (act === 'come-save') { if (await save(readCome())) toast('Preferenze salvate'); }
    else if (act === 'tg-link') {
      const s = await server(); if (!s || !s.providers || !s.providers.tg) return toast('Telegram non è ancora collegato al servizio');
      let code = P().tgCode; if (!code) { code = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); await save({ tgCode: code }); }
      open(`https://t.me/${s.tg_bot}?start=${code}`, '_blank'); toast('Premi Avvia nel bot: il collegamento arriva entro 10 minuti');
    }
    else if (act === 'tg-unlink') { const r = await call({ action: 'tg-unlink' }); toast(r.ok ? 'Telegram scollegato' : (r.error || 'Non riuscito')); paintChannels(await server(true)); }
    else if (act.startsWith('test:')) { await save(readCome()); a.disabled = true; const r = await call({ action: 'test', ch: act.slice(5) }); a.disabled = false; toast(r.ok ? 'Prova inviata: controlla ' + ({ push: 'le notifiche', email: 'la posta', tg: 'Telegram', wa: 'WhatsApp' })[act.slice(5)] : 'Prova non riuscita: ' + (r.error || 'errore')); }
  });
  addEventListener('dc-nb', () => { if (location.hash === '#notifiche' && tab === 'vedere') { const b = $('cp-notifiche'); if (b && !b.contains(document.activeElement)) drawVedere(b); } });

  // apre Notifiche su una scheda (es. dalla campanella: «Scegli cosa conta nel segnalino»)
  const openTab = k => { tab = k || 'vedere'; if (location.hash !== '#notifiche') location.hash = '#notifiche'; else draw(); setTimeout(() => { draw(); const b = $('ntBell'); if (b && k === 'badge') b.scrollIntoView({ block: 'start' }); }, 350); };
  window.NOTIF = { draw, server, open: openTab };
})();
