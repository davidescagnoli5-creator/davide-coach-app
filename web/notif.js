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
    ['allenamenti', 'Allenamenti completati', 'Quando un cliente chiude un allenamento o fa un\'attività, segnata a mano o arrivata da Garmin, telefono e altri dispositivi'],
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
.ntFlt{display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap}.ntFlt select{width:auto;min-width:180px}
.ntList{border:1px solid var(--line);border-radius:14px;background:var(--bg);overflow:hidden;margin:8px 0}
.ntRow{display:flex;gap:12px;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--line);padding:14px;cursor:pointer;color:inherit;font:inherit;align-items:flex-start}
.ntRow:last-child{border-bottom:0}.ntRow:active{background:var(--ice)}.ntRow.rd{opacity:.72}.ntDot{flex:none;width:11px;height:11px;border-radius:50%;background:#e53935;margin-top:6px;box-shadow:0 0 0 2px #fff}.ntRow.rd .ntDot{background:transparent;box-shadow:none}.ntN{flex:none;background:#e53935;color:#fff;font-size:11px;font-weight:800;line-height:18px;min-width:18px;padding:0 5px;border-radius:99px;text-align:center;margin-top:4px}
.ntAv{flex:none;width:44px;height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;background:#00897b;font-size:15px}
.ntType{display:inline-block;border-radius:999px;padding:2px 9px;background:var(--ice);color:var(--blu2);font-weight:800;font-size:13px}.ntProg{display:inline-block;border-radius:999px;padding:2px 9px;font-weight:800;font-size:13px;margin-left:6px}.ntProg.verde{background:#dcf5e3;color:#116b32}.ntProg.giallo{background:#fff3bf;color:#7a5b00}.ntProg.arancio{background:#ffe1c2;color:#8a4500}.ntProg.rosso{background:#ffd9d9;color:#9b1111}
.ntRow .g{flex:1;min-width:0}.ntRow b{display:block;font-size:15px}.ntRow .tx{display:block;margin:2px 0;line-height:1.4}
.ntRow small{display:block;color:var(--mut);font-size:12px}.ntFrom{font-weight:700}
@media(max-width:600px){.ntMx td small{display:none}.ntRow{padding:12px}.ntRow.ntCl{flex-wrap:wrap}.ntRow.ntCl>[data-cli-notif]{flex:1 0 100%!important}.ntRow.ntCl>[data-cli-unread],.ntRow.ntCl>[data-cli-read-one]{margin-left:auto}} /* r367 (Mirko 30/12): «Non letta»/«Già letta» sotto, il testo prende tutta la riga */
.ntRow.ntCl .chip{white-space:nowrap}
.ntRow.ntCl .ntCat{display:inline-flex;align-items:center;min-height:24px!important;height:auto;padding:2px 9px;margin:0 0 4px 0;font-size:12px;line-height:1.25;position:static;vertical-align:top}
.ntRow.ntCl [data-cli-notif] b{margin-top:2px;line-height:1.3}
.ntReadSeg{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 2px}.ntReadSeg button{flex:1 1 100px;min-height:44px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:inherit;font:inherit;font-weight:700;cursor:pointer;padding:8px 10px}.ntReadSeg button.on{border-color:var(--blu,#1a73e8);background:var(--ice);color:var(--blu2)}.ntReadSeg button:focus-visible{outline:3px solid var(--blu,#1a73e8);outline-offset:2px}.ntReadSeg .n{font-variant-numeric:tabular-nums;opacity:.85}.ntRow.ntCl b,.ntRow.ntCl span{overflow-wrap:break-word}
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
    if (k === 'anamnesi') return (d.fdone || []).slice(0, 20).map(f => `<div class="ntIt"><div class="g"><b>${esc(nm(f.client_id))}</b><small>${esc(f.title)} · ${f.done_at ? ago(f.done_at) : ''}</small></div>${f.kind === 'profilo_alim' && window.FOODPROF ? `<button type="button" class="chip" data-fpo="${esc(f.client_id)}" onclick="FOODPROF.openCoach(this.dataset.fpo)">Apri il profilo</button>` : f.kind === 'screen_circ' && window.CIRCSCR ? `<button type="button" class="chip" data-cso="${esc(f.client_id)}" onclick="CIRCSCR.openCoach(this.dataset.cso)">Apri lo screening</button>` : `<a class="chip" href="#anamnesi" onclick="try{sessionStorage.setItem('xfOpen','${f.id}')}catch(e){}if(location.hash==='#anamnesi'&&window.XFORMS){event.preventDefault();sessionStorage.removeItem('xfOpen');XFORMS.open(${f.id})}">Apri</a>`}</div>`).join('');
    if (k === 'allenamento' || k === 'esecuzioni') return (d.logs || []).filter(l => !l.seen_at).slice(0, 20).map(l => `<div class="ntIt"><div class="g"><b>${esc(nm(l.client_id))}</b><small>${esc(l.name || 'Allenamento')} · ${ago(l.done_at)}</small></div><button class="chip" data-nlog="${l.client_id}:${l.id}">Apri</button></div>`).join('');
    if (k === 'idee') { const L = window.FEEDBACK && FEEDBACK.unreadList ? FEEDBACK.unreadList() : []; return L.slice(0, 20).map(x => `<div class="ntIt"><div class="g"><b>${esc(x.title || 'Segnalazione')}</b><small>${x.name ? esc(x.name) + ' · ' : ''}${ago(x.at)}${x.unread ? ` · ${x.unread} ${x.unread === 1 ? 'messaggio nuovo' : 'messaggi nuovi'}` : ''}</small></div><a class="chip" href="#idee">Apri</a></div>`).join(''); }
    if (k === 'clienti') { const L = (d.cl || []).filter(c => c.created_at && Date.now() - new Date(c.created_at) < 30 * 864e5 && !(window.NB && NB.seen('cl:' + c.id))); return L.slice(0, 20).map(c => `<div class="ntIt"><div class="g"><b>${esc(c.name || 'Nuovo cliente')}</b><small>collegato ${ago(c.created_at)}</small></div><a class="chip" href="#clienti">Apri</a></div>`).join(''); }
    return '';
  }
  let ntFilter = 'all';
  let ntRead = 'all', cliRead = 'all'; // r369 (Diego 30/12): divisione lette / non lette, coach e cliente
  const fmtDT = d => d ? new Date(d).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const shortWk = n => { let t = String(n || 'Allenamento').split(' | ')[0].trim(); const parts = t.split(/\s+·\s+/); if (parts.length > 1) t = parts[parts.length - 1].trim(); return t.length > 52 ? t.slice(0, 51) + '…' : t; };
  // nome del tipo, per l'etichetta e il filtro
  const NT = { diary: 'Pasto nel diario', progress: 'Peso e misure', photos: 'Foto progressi', com_post: 'Community', com_comment: 'Community', com_mention: 'Menzione', space_request: 'Community', gami: 'Community', board: 'Bacheca', feedback: 'Idea e segnalazione', feedback_msg: 'Risposta a una segnalazione',
    payment: 'Abbonamento', wearable: 'Dispositivi', ai_done: 'Automazione', map_note: 'Nota sulla mappa', exercise_note: 'Video e note esercizi', plan_schedule_reminder: 'Invio programmato', plan_schedule_sent: 'Invio programmato', day_report: 'Report del giorno', appt_request: 'Richiesta appuntamento',
    new_client: 'Nuovo cliente', link_request: 'Richiesta di accesso', workout_done: 'Allenamento completato', pain_signal: 'Segnalazione di disagio', form_done: 'Questionario completato', form_new: 'Questionario', test: 'Prova' };
  function entries() {
    const d = D() || {}, out = [];
    const nm = id => ((d.cl || []).find(c => c.id === id) || {}).name || 'Cliente';
    const inB = k => !window.NB || !NB.inBell || NB.inBell(k);
    if (inB('messaggi')) {
      const by = {}; (d.msg || []).filter(m => m.sender === m.client_id).forEach(m => { (by[m.client_id] = by[m.client_id] || []).push(m); });
      Object.entries(by).slice(0, 40).forEach(([id, L]) => { const un = L.filter(m => !m.read_at).length; out.push({ k: 'messaggi', id: 'msg:' + id, unread: un > 0, n: un, type: 'Messaggio', name: nm(id), at: L[0].created_at, text: un ? `${nm(id)} · ${un === 1 ? '1 nuovo messaggio' : un + ' nuovi messaggi'}` : `${nm(id)} · ultimo messaggio letto`, from: 'Messaggi · chat con ' + nm(id), act: 'chat:' + id }); });
    }
    if (inB('allenamento') || inB('esecuzioni')) (d.logs || []).slice(0, 60).forEach(l => {
      const notes = (l.data || []).filter(x => x && x.note);
      const PG = window.SIGNALS && SIGNALS.progProgress ? SIGNALS.progProgress(d.wk, d.logs, l.client_id, new Date(l.done_at)) : [];
      const prog = PG.find(g => g.list.some(w => w.id === l.workout_id)) || null;
      out.push({ k: 'allenamento', id: 'log:' + l.id, unread: !l.seen_at, type: notes.length ? 'Nota esercizio' : 'Allenamento completato', name: nm(l.client_id), at: l.done_at, prog,
        text: notes.length ? `${nm(l.client_id)} · 1 nota su ${notes[0].name || 'un esercizio'}: ${notes[0].note}${notes.length > 1 ? ` (+${notes.length - 1} altre note)` : ''}` : `${nm(l.client_id)} · 1 allenamento completato: ${shortWk(l.name)}${prog ? ` · ${prog.done}/${prog.total}` : ''}${l.note ? ': ' + String(l.note).slice(0, 80) : ''}`,
        from: 'Allenamento completato · ' + nm(l.client_id), act: 'log:' + l.client_id + ':' + l.id });
    });
    if (inB('anamnesi')) (d.fdone || []).slice(0, 40).forEach(f => out.push({ k: 'anamnesi', id: 'fd:' + f.id, unread: !f.seen_at, fid: f.id, type: 'Questionario completato', name: nm(f.client_id), at: f.done_at, text: `${nm(f.client_id)} · 1 questionario compilato: ${f.title || 'questionario'}`, from: 'Questionari · ' + nm(f.client_id), act: 'hash:anamnesi' }));
    if (inB('agenda')) (CP().reqs ? CP().reqs() : []).slice(0, 40).forEach(a => out.push({ k: 'agenda', id: 'ag:' + a.id, unread: !(window.NB && NB.seen(CP().apKey(a))), type: 'Richiesta appuntamento', name: nm(a.client_id), at: a.created_at || a.starts_at, text: `${nm(a.client_id)} · 1 richiesta di appuntamento ${new Date(a.starts_at).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`, from: 'Agenda · ' + nm(a.client_id), act: 'agenda:' + a.id, seeKey: CP().apKey(a), seeScope: 'agenda' }));
    if (inB('idee') && window.FEEDBACK && (FEEDBACK.listAll || FEEDBACK.unreadList)) (FEEDBACK.listAll ? FEEDBACK.listAll() : FEEDBACK.unreadList()).forEach(x => out.push({ k: 'idee', id: 'fb:' + x.id, unread: x.attn !== undefined ? !!x.attn : true, n: x.unread || 0, type: 'Idea e segnalazione', name: x.name || 'Segnalazione', at: x.at, text: `${x.name || 'Utente'} · 1 segnalazione: ${x.title || 'Segnalazione'}${x.unread ? ` · ${x.unread} ${x.unread === 1 ? 'messaggio nuovo' : 'messaggi nuovi'}` : ''}`, from: 'Idee e segnalazioni' + (x.name ? ' · ' + x.name : ''), act: 'hash:idee', fbid: x.id, seeKey: 'fbnew:' + x.id, seeScope: 'idee' }));
    if (inB('clienti')) (d.cl || []).filter(c => c.created_at && Date.now() - new Date(c.created_at) < 30 * 864e5).forEach(c => out.push({ k: 'clienti', id: 'cl:' + c.id, unread: !(window.NB && NB.seen('cl:' + c.id)), type: 'Nuovo cliente', name: c.name || 'Nuovo cliente', at: c.created_at, text: `${c.name || 'Un nuovo cliente'} · 1 nuovo cliente collegato`, from: 'Clienti · scheda di ' + (c.name || 'nuovo cliente'), act: 'clienti:' + c.id, seeKey: 'cl:' + c.id, seeScope: 'clienti' }));
    if (inB('segnali') && CP().sigBadge && window.SIGNALS) CP().sigBadge().slice(0, 40).forEach(sg => out.push({ k: 'segnali', id: 'sg:' + CP().sigKey(sg), unread: !(window.NB && NB.seen(CP().sigKey(sg))), type: 'Segnale', name: sg.c.name, at: sg.since || null, text: `${sg.c.name} · 1 segnale: ${(SIGNALS.KINDS[sg.k] || {}).label || sg.k}`, from: 'Segnali · ' + sg.c.name, act: 'segnali:' + sg.k, seeKey: CP().sigKey(sg), seeScope: 'segnali' }));
    // attività dei clienti, a mano o dai dispositivi (stesse righe delle push)
    if (window.NB) (NB.acts || []).forEach(n => { const t = String(n.title || ''), sp = t.includes(' · ') ? ' · ' : ': '; /* le prime erano «nome: attività» */ const [w, ...rest] = t.split(sp); const what = rest.join(sp).replace(/^1 attività: /, '') || 'attività';
      out.push({ k: 'attivita', id: 'act:' + n.id, unread: !n.read_at, type: 'Attività', name: w || 'Cliente', at: n.created_at, text: `${w} · ${what}${n.body ? ' · ' + n.body : ''}`, from: 'Attività · ' + w, act: 'act:' + String(n.ref).split(':')[1], nid: n.id }); });
    // video, foto e note che i clienti lasciano su un esercizio: una voce per cliente, esercizio e giorno
    if (window.NB) { const by = {}; (NB.exNotes || []).forEach(n => { const k = n.client_id + '|' + n.exercise_id + '|' + new Date(n.created_at).toDateString(); (by[k] = by[k] || []).push(n); });
      Object.values(by).forEach(L => { const c = f => L.filter(f).length, v = c(n => /^video/.test(n.file_type || '')), f = c(n => /^image/.test(n.file_type || '')), a = c(n => /^audio/.test(n.file_type || '')), t = L.find(n => String(n.body || '').trim());
        const what = [v && v + ' video', f && f + ' foto', a && (a === 1 ? '1 vocale' : a + ' vocali')].filter(Boolean).join(', ') || (L.length === 1 ? '1 nota' : L.length + ' note');
        out.push({ k: 'esercizi', id: 'en:' + L[0].id, unread: L.some(n => !n.read_at), type: 'Video e note esercizi', name: nm(L[0].client_id), at: L[0].created_at, text: `${nm(L[0].client_id)} · ${what} su un esercizio${t ? ': ' + String(t.body).slice(0, 160) : ''}`, from: 'Allenamenti · ' + nm(L[0].client_id), act: 'en:' + L[0].id }); }); }
    /* r329: ogni push ha la sua riga. Tutto quello che è nel centro notifiche e non ha già una voce qui sopra (pasti, misure, foto,
       community, risposte alle segnalazioni, invii programmati, report…). Compare sempre: il segnalino decide solo cosa contare. */
    const has = {}; out.forEach(e => { has[e.id] = e; });
    if (window.NB && NB.centerGroups) NB.centerGroups().forEach(({ n, ids, times, unread }) => {
      const [, p, id] = /^([a-z-]+):([^:]+)/.exec(n.ref || '') || [];
      if (p === 'act' || (p === 'en' && (NB.exNotes || []).some(x => String(x.id) === id))) return;
      const twin = has[({ wl: 'log:', formdone: 'fd:', ap: 'ag:', nc: 'cl:', fb: 'fb:' })[p] + id];
      if (twin) { if (n.type === 'pain_signal') { twin.type = NT.pain_signal; } return; }
      const t = String(n.title || 'Notifica'), who = t.includes(' · ') ? t.split(' · ')[0] : t, ty = NT[n.type] || 'Avviso';
      out.push({ k: 'centro', id: 'nt:' + n.id, unread, type: ty, name: who, at: n.created_at, text: `${t}${n.body ? ' · ' + (n.body.length > 260 ? n.body.slice(0, 259) + '…' : n.body) : ''}${times > 1 ? ` · aggiornato ${times} volte` : ''}`, from: ty + (who !== t ? ' · ' + who : ''), act: 'nt:' + n.id, nids: ids, nurl: n.url, nref: n.ref });
    });
    // sezioni che contano nel segnalino ma senza voci singole disponibili: una riga con derivazione sezione
    Object.keys(SEC).forEach(k => {
      if (!inB(k) || out.some(e => e.k === k) || ['messaggi','allenamento','esecuzioni','anamnesi','agenda','idee','clienti','segnali'].includes(k)) return;
      const n = cnt(k); if (n) out.push({ k, id: 'sec:' + k, unread: true, n, type: SEC[k][0], name: SEC[k][0], at: null, text: `${n} ${n === 1 ? 'novità' : 'novità'} in ${SEC[k][0]}: ${SEC[k][1]}`, from: SEC[k][0], act: 'hash:' + k });
    });
    // P0.D / P1.F: deduplica per id/evento e ordina per data
    const seenIds = new Set();
    return out.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)).filter(e => {
      const k = e.id || (e.k + '|' + e.name + '|' + e.text);
      if (seenIds.has(k)) return false;
      seenIds.add(k); return true;
    }).slice(0, 250);
  }
  function drawVedere(box) {
    const tot = window.NB && NB.pair ? NB.pair('notifiche').big : 0; // grande badge = principali da vedere
    const mn = window.MINI ? (MINI.unseen ? MINI.unseen() : MINI.count()) : 0;
    const L = entries();
    const types = [...new Set(L.map(e => e.type))];
    if (ntFilter !== 'all' && !types.includes(ntFilter)) ntFilter = 'all';
    const base = L.filter(e => ntFilter === 'all' || e.type === ntFilter);
    const nUnread = base.filter(e => e.unread).length, nRead = base.length - nUnread;
    const rows = base.filter(e => ntRead === 'all' || (ntRead === 'unread') === !!e.unread);
    const seg = `<div class="ntReadSeg" role="group" aria-label="Dividi le notifiche tra lette e non lette">${[['all','Tutte',base.length],['unread','Non lette',nUnread],['read','Lette',nRead]].map(([k,l,n]) => `<button type="button" data-nread="${k}" class="${ntRead === k ? 'on' : ''}" aria-pressed="${ntRead === k}">${l} <span class="n">(${n})</span></button>`).join('')}</div>`;
    const snap = window.NB && NB.bellSnap ? NB.bellSnap() : { snap: 0, restored: false };
    const canRestore = snap.snap > 0 && !snap.restored;
    const unreadBtn = `<div class="ntUnread" style="margin:0 0 10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="chip" data-nread-all="1" ${nUnread ? '' : 'disabled aria-disabled="true"'} title="${nUnread ? 'Segna come già lette tutte le notifiche non lette in questa vista' : 'Nessuna notifica non letta'}">Segna come già lette (${nUnread})</button><button type="button" class="chip" data-nunread="1" ${canRestore ? '' : 'disabled aria-disabled="true"'} title="${canRestore ? 'Rimette il numero di prima in blocco' : (snap.restored ? 'Già segnate come non lette' : 'Nessuna notifica da rimettere come non letta')}">Segna come non lette (${snap.restored ? tot : (snap.snap || 0)})</button>${canRestore ? '' : ` <small>${snap.restored ? 'Già segnate come non lette: le nuove si sommano.' : 'Nessuna notifica da rimettere: aprendo Notifiche il numero si azzera e qui resta lo snapshot.'}</small>`}</div>`;
    const html = head() + unreadBtn + `<p class="sub" style="margin:4px 0 0"><b>${tot}</b> ${tot === 1 ? 'notifica principale' : 'notifiche principali'} da vedere · <b>${mn > 99 ? '99+' : mn}</b> mini di oggi (le mini si azzerano aprendo la loro scheda). Aprendo questa sezione il numero si azzera. Tocca una notifica per andare alla sua origine: la voce resta qui, sparisce solo il suo segnalino rosso.</p>
      <div class="ntFlt" data-pt-keep><label><b>Filtro</b> <select data-nfilter aria-label="Filtro notifiche"><option value="all">Tutte le principali</option>${types.map(t => `<option value="${esc(t)}" ${ntFilter === t ? 'selected' : ''}>${esc(t)} (${L.filter(e => e.type === t).length})</option>`).join('')}</select></label>
      <button type="button" class="chip" data-ntab="badge">Numero rosso · scegli cosa conta</button><button type="button" class="chip" data-ntab="come">Come e quando</button></div>${seg}
      ${rows.length ? `<div class="ntList">${rows.map((e, i) => `<button type="button" class="ntRow${e.unread ? '' : ' rd'}" data-nopen="${i}" aria-label="${esc(e.type)}${e.unread ? ', da vedere' : ', vista'}"><span class="ntDot" aria-hidden="true"></span><span class="ntAv">${esc(initials(e.name))}</span><span class="g"><span class="ntType">${esc(e.type)}</span>${e.prog ? `<span class="ntProg ${e.prog.color}">${e.prog.done}/${e.prog.total} · mancano ${e.prog.remain}</span>` : ''}${e.unread ? '' : ' <small style="display:inline">Vista</small>'}<span class="tx">${esc(e.text)}</span><small>${e.at ? esc(fmtDT(e.at)) + ' · ' : ''}<span class="ntFrom">Da: ${esc(e.from)}</span></small></span>${e.unread && e.n > 1 ? `<span class="ntN">${e.n > 99 ? '99+' : e.n}</span>` : ''}</button>`).join('')}</div>` : `<p class="note">${ntRead === 'unread' ? 'Nessuna notifica non letta: sei in pari.' : ntRead === 'read' ? 'Nessuna notifica letta in questo filtro.' : 'Nessuna notifica principale.'}</p>`}`;
    box._ntRows = rows;
    if (html === box._ntHtml && box.querySelector('.ntList,.note')) return;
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
      <label class="ntChk"><input type="checkbox" data-bl="attivita" ${x.attivita === false ? '' : 'checked'}><span><b>Attività dei clienti</b> <small>Corsa, bici, nuoto e altre attività, segnate a mano o arrivate da Garmin, telefono e altri dispositivi</small></span></label>
      <label class="ntChk"><input type="checkbox" data-bl="diario" ${x.diario === false ? '' : 'checked'}><span><b>Pasti, misure e foto dei clienti</b> <small>Diario alimentare, peso e misure, foto dei progressi. In elenco compaiono sempre, qui scegli se contano nel numero</small></span></label>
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

  const head = () => { const mu = window.MINI && MINI.unseen ? MINI.unseen() : 0; const big = window.NB && NB.pair ? NB.pair('notifiche').big : 0; return `<h1>Notifiche</h1><div class="caSeg" role="tablist">${[['vedere', 'Da fare', big], ['mini', 'Attività', mu], ['badge', 'Numero rosso', 0], ['come', 'Come e quando', 0]].map(([k, l, n]) => `<button type="button" data-ntab="${k}" class="${tab === k ? 'on' : ''}">${l}${n ? ` <span class="n ntTabN">${n > 99 ? '99+' : n}</span>` : ''}</button>`).join('')}</div>`; };
  function draw(box) {
    box = box || $('cp-notifiche'); if (!box || !dc().me) return;
    if (((dc().prof || {}).role) !== 'pro') return drawClient(box);
    if (tab === 'badge') return drawBadge(box);
    if (tab === 'come') return drawCome(box);
    if (tab === 'mini') return window.MINI ? MINI.draw(box, head()) : (box.innerHTML = head() + '<p class="note">Mini notifiche non disponibili.</p>');
    drawVedere(box);
    if (window.NB && CP().seeHere) { /* aprire Notifiche non azzera le sezioni: si azzerano aprendo la sezione o con Segna come visti */ }
  }

  /* r213 Notifiche cliente: solo righe indirizzate a lui, tipo evidente, clic apre origine e segna letta */
  async function drawClient(box) {
    box = box || $('cp-notifiche'); const { sb, me } = dc(); if (!box || !me) return;
    if (!box.querySelector('.ntList .ntRow')) box.innerHTML = '<h1>Notifiche</h1><p class="note">Carico le tue notifiche…</p>'; // con l'elenco già a schermo si aggiorna senza lampeggiare
    const RO = window.REMOCC; let q = sb.from('notifications').select('*').eq('user_id', me.id); if (RO) q = q.or('ref.is.null,ref.not.like."rem:*"'); // i promemoria hanno le loro sezioni datate (remocc.js) e non riempiono più i 100 avvisi
    const { data, error } = await q.order('created_at', { ascending: false }).limit(100);
    if (location.hash !== '#notifiche') return;
    if (error) { box.innerHTML = '<h1>Notifiche</h1><p class="note">Non riesco a caricarle ora. Riprova tra poco.</p>'; return; }
    const rows = (data || []).filter(n => !(RO && RO.parse(n.ref)));
    let coachName = ''; const prof0 = dc().prof || {};
    if (prof0.pro_id) { const cp = await sb.from('profiles').select('name').eq('id', prof0.pro_id).maybeSingle(); coachName = (cp.data && cp.data.name) || ''; }
    const titledCli = n => { const t = String(n.title || 'Notifica'); if (t.includes(' · ')) return t;
      const selfTypes = ['reminder','gami','wearable','test']; const who = selfTypes.includes(n.type) ? (prof0.name || 'Tu') : (coachName || prof0.name || 'Il coach');
      return who + ' · ' + t.charAt(0).toLowerCase() + t.slice(1); };
    const LAB = { messaggi:'Messaggio', community:'Community', nutrizione:'Piano alimentare', piani:'Piano', allenamento:'Allenamento', anamnesi:'Questionario', agenda:'Appuntamento', mappa:'Mappa', integrazione:'Integrazione', progressi:'Progressi', checkin:'Check-in', idee:'Idee e segnalazioni', oggi:'Dashboard' };
    const sec = n => String(n.url || '').split('#')[1] || n.category || '';
    const paint = () => {
    const old = box.querySelector('[data-remocc]'), unread = rows.filter(n => !n.read_at).length;
    const by = {}; rows.filter(n=>!n.read_at).forEach(n=>{const k=LAB[sec(n)]||'Altro';by[k]=(by[k]||0)+1;});
    const readRows = rows.filter(n => n.read_at);
    const cliRows = rows.filter(n => cliRead === 'all' || (cliRead === 'unread') === !n.read_at);
    const cliSeg = `<div class="ntReadSeg" role="group" aria-label="Dividi le notifiche tra lette e non lette">${[['all','Tutte',rows.length],['unread','Non lette',unread],['read','Lette',readRows.length]].map(([k,l,n]) => `<button type="button" data-cli-read="${k}" class="${cliRead === k ? 'on' : ''}" aria-pressed="${cliRead === k}">${l} <span class="n">(${n})</span></button>`).join('')}</div>`;
    box.innerHTML = `<h1>Notifiche</h1><div class="note" style="margin:4px 0 10px">${unread ? unread + ' da vedere per te' : 'Nessun altro avviso da vedere'}${Object.keys(by).length ? ' · ' + Object.entries(by).map(([k,n])=>k+' '+n).join(' · ') : ''}</div>
      <div class="roHere"></div>${RO && rows.length ? '<h2 style="font-size:17px;margin:6px 0">Altre notifiche</h2>' : ''}
      ${(unread || readRows.length) ? `<div class="ntUnread" style="margin:0 0 10px;display:flex;gap:8px;flex-wrap:wrap">${unread ? `<button type="button" class="chip" data-cli-read-all="1">Segna come già lette (${unread})</button>` : ''}${readRows.length ? `<button type="button" class="chip" data-cli-unread-all="1">Segna come non lette (${readRows.length})</button>` : ''}</div>` : ''}${cliSeg}
      <div class="ntList">${cliRows.map(n=>`<div class="ntRow ntCl${n.read_at?' rd':''}" style="display:flex;gap:10px;width:100%;text-align:left;align-items:flex-start">
        <button type="button" data-cli-notif="${n.id}" style="display:flex;gap:10px;flex:1;min-width:0;text-align:left;align-items:flex-start;background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:0">
        <span aria-hidden="true">${n.read_at?'○':'🔴'}</span><span style="flex:1;min-width:0"><span class="chip ntCat">${esc(LAB[sec(n)]||'Notifica')}</span> <b>${esc(titledCli(n))}</b>${n.body?`<span style="display:block">${esc(n.body)}</span>`:''}<small>${esc(RO ? RO.stamp(n.created_at) : new Date(n.created_at).toLocaleString('it-IT'))}${n.read_at?' · Vista':' · Da vedere'}</small></span><span aria-hidden="true">›</span></button>
        ${n.read_at ? `<button type="button" class="chip" data-cli-unread="${n.id}" title="Segna questa notifica come non letta" style="flex:none">Non letta</button>` : `<button type="button" class="chip" data-cli-read-one="${n.id}" title="Segna questa notifica come già letta" style="flex:none">Già letta</button>`}</div>`).join('') || `<p class="note">${cliRead === 'unread' ? 'Nessuna notifica non letta: sei in pari.' : cliRead === 'read' ? 'Nessuna notifica letta.' : 'Nessuna notifica per te.'}</p>`}</div>`;
    const here = box.querySelector('.roHere'); if (RO) { if (old && old.dataset.remocc === me.id) { here.replaceWith(old); RO.refresh(); } else RO.mount(here, me.id, true); }
    const markUnread = async ids => {
      if (!ids.length) return false;
      const r = await sb.from('notifications').update({ read_at: null }).eq('user_id', me.id).in('id', ids).select('id');
      if (r && r.error) { toast('Non riesco a segnarle come non lette: ' + (r.error.message || r.error)); return false; }
      const done = new Set(((r && r.data) || []).map(x => x.id));
      if (!done.size) { toast('Non riesco a segnarle come non lette: nessuna riga aggiornata.'); return false; }
      rows.forEach(n => { if (done.has(n.id)) n.read_at = null; });
      if (window.NB) { if (NB.clientUnread) NB.clientUnread(rows.filter(n => !n.read_at).length + (RO ? RO.count((RO.of && RO.of(me.id)) || []).todo : 0)); NB.notifySync(); NB.resync(); }
      toast(ids.length === 1 ? 'Segnata come non letta' : 'Segnate come non lette');
      paint(); return true;
    };
    const markRead = async ids => {
      if (!ids.length) return false;
      const at = new Date().toISOString();
      const r = await sb.from('notifications').update({ read_at: at }).eq('user_id', me.id).in('id', ids).select('id');
      if (r && r.error) { toast('Non riesco a segnarle come già lette: ' + (r.error.message || r.error)); return false; }
      const done = new Set(((r && r.data) || []).map(x => x.id));
      if (!done.size) { toast('Non riesco a segnarle come già lette: nessuna riga aggiornata.'); return false; }
      rows.forEach(n => { if (done.has(n.id)) n.read_at = at; });
      if (window.NB) { NB.clientNotif = rows.filter(n => !n.read_at).length + (RO ? RO.count((RO.of && RO.of(me.id)) || []).todo : 0); NB.notifySync(); NB.resync(); }
      toast(ids.length === 1 ? 'Segnata come già letta' : 'Segnate come già lette');
      paint(); return true;
    };
    box.querySelectorAll('[data-cli-unread]').forEach(b=>b.onclick=async e=>{ e.preventDefault(); e.stopPropagation(); b.disabled = true; await markUnread([+b.dataset.cliUnread]); });
    box.querySelectorAll('[data-cli-read-one]').forEach(b=>b.onclick=async e=>{ e.preventDefault(); e.stopPropagation(); b.disabled = true; await markRead([+b.dataset.cliReadOne]); });
    const allB = box.querySelector('[data-cli-unread-all]'); if (allB) allB.onclick = async () => { allB.disabled = true; await markUnread(readRows.map(n => n.id)); };
    const allR = box.querySelector('[data-cli-read-all]'); if (allR) allR.onclick = async () => { allR.disabled = true; await markRead(rows.filter(n => !n.read_at).map(n => n.id)); };
    box.querySelectorAll('[data-cli-read]').forEach(b=>b.onclick=()=>{ cliRead = b.dataset.cliRead; paint(); });
    box.querySelectorAll('[data-cli-notif]').forEach(b=>b.onclick=async()=>{ const n=rows.find(x=>x.id===+b.dataset.cliNotif); if(!n)return;
      if(!n.read_at&&window.NB&&await NB.markRead([n.id])){ n.read_at=new Date().toISOString(); NB.clientNotif=Math.max(0,(NB.clientNotif||1)-1); NB.resync(); }
      const h=String(n.url||'').split('#')[1]; location.hash='#'+(h||'oggi'); });
    };
    paint();
  }
  const save = async patch => { const n = Object.assign({}, P(), patch); const ok = CP().savePrefs ? await CP().savePrefs({ notify: n }) : false; if (ok) { if (CP().nbCoach) CP().nbCoach(); if (window.NB) NB.resync(); } return ok; };

  document.addEventListener('change', e => {
    const f = e.target.closest && e.target.closest('[data-nfilter]'); if (!f) return;
    const box = f.closest('#cp-notifiche') || $('cp-notifiche'); ntFilter = f.value; if (box) { box._ntHtml = ''; drawVedere(box); }
  });
  document.addEventListener('click', async e => {
    const box = e.target.closest('#cp-notifiche'); if (!box) return;
    const t = e.target.closest('[data-ntab]'); if (t) { tab = t.dataset.ntab; box._ntHtml = ''; return draw(box); }
    if (e.target.closest('[data-nunread]')) { if (window.NB && NB.restoreNotifiche()) toast('Segnate come non lette'); box._ntHtml = ''; return draw(box); }
    const ra = e.target.closest('[data-nread-all]');
    if (ra && !ra.disabled) {
      ra.disabled = true;
      const list = (box._ntRows || []).filter(x => x.unread);
      const sb0 = dc().sb, d0 = D() || {}, now = new Date().toISOString();
      const ntIds = [], logIds = [], formIds = [], msgIds = [], enIds = [], byScope = {};
      list.forEach(e2 => {
        if (e2.seeKey && e2.seeScope) (byScope[e2.seeScope] = byScope[e2.seeScope] || []).push(e2.seeKey);
        if (e2.k === 'idee' && e2.fbid && window.FEEDBACK && FEEDBACK.markSeen) FEEDBACK.markSeen(e2.fbid);
        if (e2.k === 'centro' && Array.isArray(e2.nids)) ntIds.push(...e2.nids);
        if (e2.k === 'attivita' && e2.nid) ntIds.push(e2.nid);
        if (e2.k === 'allenamento' && e2.act && e2.act.startsWith('log:')) {
          const lid = +e2.act.split(':')[2], l = (d0.logs || []).find(x => x.id === lid);
          if (l && !l.seen_at) { l.seen_at = now; logIds.push(l.id); }
        }
        if (e2.k === 'anamnesi' && e2.fid) {
          const f = (d0.fdone || []).find(x => x.id === e2.fid);
          if (f && !f.seen_at) { f.seen_at = now; formIds.push(f.id); }
        }
        if (e2.k === 'messaggi' && e2.act && e2.act.startsWith('chat:')) {
          const cid = e2.act.slice(5);
          (d0.msg || []).forEach(m => { if (m.client_id === cid && m.sender === m.client_id && !m.read_at) { m.read_at = now; msgIds.push(m.id); } });
        }
        if (e2.k === 'esercizi' && window.NB && Array.isArray(NB.exNotes)) {
          NB.exNotes.forEach(n => { if (!n.read_at) { n.read_at = now; enIds.push(n.id); } });
        }
      });
      if (window.NB) {
        Object.entries(byScope).forEach(([sc, ks]) => NB.see(ks, sc));
        if (ntIds.length) await NB.markRead([...new Set(ntIds)]);
      }
      if (sb0) {
        const jobs = [];
        if (logIds.length) jobs.push(sb0.from('workout_logs').update({ seen_at: now }).in('id', [...new Set(logIds)]));
        if (formIds.length) jobs.push(sb0.from('form_assign').update({ seen_at: now }).in('id', [...new Set(formIds)]));
        if (msgIds.length) jobs.push(sb0.from('messages').update({ read_at: now }).in('id', [...new Set(msgIds)]));
        if (enIds.length) jobs.push(sb0.from('exercise_notes').update({ read_at: now }).in('id', [...new Set(enIds)]));
        if (jobs.length) await Promise.allSettled(jobs);
      }
      if (CP().nbCoach) CP().nbCoach();
      if (window.NB) NB.resync();
      toast('Segnate come già lette');
      box._ntHtml = ''; return draw(box);
    }
    const rd = e.target.closest('[data-nread]'); if (rd) { ntRead = rd.dataset.nread; box._ntHtml = ''; return drawVedere(box); }
    const op = e.target.closest('[data-nopen]');
    if (op) {
      const e2 = (box._ntRows || [])[+op.dataset.nopen]; if (!e2) return;
      e2.unread = false; e2.n = 0; op.classList.add('rd'); const nn = op.querySelector('.ntN'); if (nn) nn.remove();
      if (e2.seeKey && window.NB) NB.see([e2.seeKey], e2.seeScope);
      if (e2.k === 'idee' && e2.fbid && window.FEEDBACK && FEEDBACK.markSeen) FEEDBACK.markSeen(e2.fbid);
      if (e2.k === 'anamnesi' && e2.fid) { const d0 = D(); const f0 = d0 && (d0.fdone || []).find(x => x.id === e2.fid); if (f0 && !f0.seen_at) { f0.seen_at = new Date().toISOString(); const sb0 = dc().sb; if (sb0) sb0.from('form_assign').update({ seen_at: f0.seen_at }).eq('id', f0.id).then(() => {}, () => {}); } }
      if (e2.k === 'anamnesi' && e2.fid) { try { sessionStorage.setItem('xfOpen', String(e2.fid)); } catch (err) {} if (CP().nbCoach) CP().nbCoach(); if (window.NB) NB.resync(); if (location.hash === '#anamnesi' && window.XFORMS && XFORMS.open) { try { sessionStorage.removeItem('xfOpen'); } catch (err) {} return XFORMS.open(e2.fid); } return location.hash = '#anamnesi'; } // r209: apre il questionario di quella persona
      const [kind, a1, a2] = e2.act.split(':');
      if (kind === 'nt') { if (window.NB) NB.markRead(e2.nids); return window.NLINK ? NLINK.open(e2.nurl, e2.nref) : (location.hash = String(e2.nurl || '').split('#')[1] || 'notifiche'); }
      if (kind === 'en') return window.NLINK ? NLINK.run({ n: 'en-' + a1 }) : (location.hash = '#allenamento');
      if (kind === 'act') { if (window.NB) NB.markRead([e2.nid]); return window.NLINK ? NLINK.run({ n: 'act-' + a1 }) : (location.hash = '#clienti'); }
      if (kind === 'log') {
        const d = D(); const l = d && (d.logs || []).find(x => x.id === +a2);
        if (l && !l.seen_at) { l.seen_at = new Date().toISOString(); const sb = dc().sb; if (sb) sb.from('workout_logs').update({ seen_at: l.seen_at }).eq('id', l.id).then(() => {}, () => {}); }
        if (CP().nbCoach) CP().nbCoach(); if (window.NB) NB.resync();
        return window.trainOpen ? window.trainOpen(a1, +a2) : (location.hash = '#allenamento');
      }
      if (CP().nbCoach) CP().nbCoach(); if (window.NB) NB.resync();
      if (kind === 'chat') return window.chatOpen ? window.chatOpen(a1) : (location.hash = '#messaggi');
      if (kind === 'segnali') { try { sessionStorage.setItem('cpSigKind', a1); } catch (err) {} return location.hash = '#segnali'; }
      if (kind === 'agenda') return location.hash = '#agenda';
      if (kind === 'clienti') return location.hash = '#clienti';
      if(e2.k==='idee'&&e2.fbid){try{sessionStorage.setItem('fbFocus',e2.fbid);}catch(err){} if(window.FEEDBACK&&FEEDBACK.focus)return FEEDBACK.focus(e2.fbid);}
      return location.hash = '#' + (a1 || e2.k);
    }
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
  // la cache mostra subito l'ultimo elenco salvato: quando arriva quello fresco il cliente lo vede, senza riaprire la sezione
  addEventListener('dc-rest-revalidated', e => { const d = e.detail || {}; if (d.table === 'notifications' && /[?&]limit=100(&|$)/.test(d.url || '') && ((dc().prof || {}).role) === 'client' && location.hash === '#notifiche') { const b = $('cp-notifiche'); if (b && !b.contains(document.activeElement)) drawClient(b); } });
  addEventListener('dc-nb', () => { if (((dc().prof || {}).role) !== 'client' && location.hash === '#notifiche' && tab === 'vedere') { const b = $('cp-notifiche'); if (b && !b.contains(document.activeElement)) drawVedere(b); } });
  addEventListener('dc-cp-loaded', () => { if (((dc().prof || {}).role) !== 'client' && location.hash === '#notifiche' && tab === 'vedere') { const b = $('cp-notifiche'); if (b && !b.contains(document.activeElement)) drawVedere(b); } });
  addEventListener('dc-nb-open', () => { if (location.hash === '#notifiche') { const b = $('cp-notifiche'); if (b) { b._ntHtml = ''; draw(b); } } });

  // apre Notifiche su una scheda (es. dalla campanella: «Scegli cosa conta nel segnalino»)
  const openTab = k => { tab = k || 'vedere'; if (location.hash !== '#notifiche') location.hash = '#notifiche'; else draw(); setTimeout(() => { draw(); const b = $('ntBell'); if (b && k === 'badge') b.scrollIntoView({ block: 'start' }); }, 350); };
  window.NOTIF = { draw, drawClient, server, open: openTab };
  // r305: app riaperta o ricaricata dentro Notifiche con la sessione già pronta prima di questo file: il cliente leggeva «Questa sezione è per i professionisti»
  if (location.hash === '#notifiche' && dc().me && (dc().prof || {}).role === 'client') drawClient();
})();
