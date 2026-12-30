/* Clienti: creazione e link di accesso (professionista).
   AC: crea il cliente (nome/email) -> link personale di primo accesso.
   AM: link personale anche per i clienti gia creati (imposta/rigenera password),
       link generico unico per i clienti gia creati, creazione con solo nome e
       cognome (email facoltativa). RPC: pro_create_client, pro_client_invites,
       pro_invite_regen (AC) + pro_client_links, pro_client_personal_link,
       pro_create_client_name, pro_placeholder_regen, pro_generic_link (AM,
       supabase/link-clienti-esistenti.sql). Si monta in #caCl. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const AC = () => window.ACCORE || {};
  let nevIds = new Set();
  let rows = null, tokens = {}, busy = false, failed = false, msg = '', amOff = false;
  const st = document.createElement('style');
  st.textContent = `#ciBox{border:1.5px solid var(--blu,#1a73e8);border-radius:14px;padding:14px;margin:8px 0 14px;background:var(--bg,#fff)}
#ciBox h2{margin:0 0 4px;font-size:17px}#ciBox .ciF{display:grid;gap:8px;margin-top:10px}
#ciBox .ciF label{font-size:13px;font-weight:700;display:block}#ciBox .ciF input{width:100%;margin-top:3px;padding:9px;border:1.5px solid var(--line,#ddd);border-radius:10px;font:inherit}
#ciBox .ciL{display:grid;gap:6px;margin-top:12px;max-height:460px;overflow:auto}
#ciBox .ciR{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border:1px solid var(--line,#eee);border-radius:10px;padding:8px 10px}
#ciBox .ciR span{flex:1;min-width:170px}#ciBox .ciR small{display:block;color:var(--mu,#667)}
#ciBox .ciTag{font-size:12px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--ice,#E7F1FD)}
#ciBox .ciB{display:flex;gap:6px;flex-wrap:wrap}#ciBox .ciMsg{font-size:13.5px;margin-top:8px}
#ciBox .ciGen{border:1.5px dashed var(--blu,#1a73e8);border-radius:12px;padding:10px 12px;margin-top:12px}
#ciBox .ciGen code{font-weight:700;word-break:break-all}`;
  document.head.appendChild(st);
  /* Entra con un tocco (Davide 30/12): link monouso, 7 giorni, senza password. Resta solo in memoria: chiusa l'app se ne crea un altro */
  let taps = {};
  const tapLink = t => location.origin + '/?entra=' + encodeURIComponent(t);
  const waTap = (n, t) => `Ciao ${n ? n.split(' ')[0] : ''}, con questo link entri in Meridian con un tocco, senza password. È solo tuo, vale 7 giorni e una volta sola: ${tapLink(t)}`;
  const link = t => (AC().inviteLink ? AC().inviteLink(location.origin, t) : location.origin + '/?primo=' + t);
  const code = () => { const p = dc().prof || {}; return p.code || ''; };
  const genLink = () => (AC().genericLink ? AC().genericLink(location.origin, code()) : location.origin + '/?coach=' + encodeURIComponent(code()) + '&accesso=1');
  const waMsg = (n, t) => `Ciao ${n ? n.split(' ')[0] : ''}, ti ho iscritto alla mia app per seguire il percorso. Apri questo link personale e scegli la password per entrare (non condividerlo): ${link(t)}`;
  // auguri del giorno (Davide 26/12): Natale, Santo Stefano, Capodanno, altrimenti «buone feste» fino all'Epifania; negli altri giorni niente
  const wish = (d = new Date()) => { const k = (d.getMonth() + 1) * 100 + d.getDate(); return k === 1225 ? ', buon Natale' : k === 1226 ? ', buon Santo Stefano' : k === 101 ? ', buon anno' : k >= 1220 || k <= 106 ? ', buone feste' : ''; };
  const waPersonal = (n, t) => { const w = wish(); return `Ciao ${n ? n.split(' ')[0] : ''}${w ? w + '!' : ','} ${w ? 'Ti' : 'ti'} scrivo per Meridian, la mia app per seguire il tuo percorso: qui sotto c'è il tuo link personale. Aprilo, scegli una password ed entri direttamente nel tuo profilo, con i tuoi piani. È solo tuo, non condividerlo: ${link(t)}`; };
  const genMsg = () => `Ciao, ecco il link della mia app: aprilo e scrivi nome e cognome, email e una password. Il profilo si crea da solo e la password che scrivi diventa la tua. Se ti ho già iscritto io, usa invece il link personale che ti mando. Dal telefono puoi poi aggiungerla alla schermata Home. ${genLink()}`;

  /* Link preparati: restano su questo dispositivo (localStorage) perché passando a WhatsApp e tornando l'app può ricaricarsi.
     Si buttano da soli se il link è stato usato, rigenerato altrove o è scaduto, e all'uscita dal profilo. */
  const LSK = 'ciLinks'; let sent = {};
  const myId = () => (dc().me || {}).id || (dc().prof || {}).id || '';
  function keep() { const o = {}; (rows || []).forEach(r => { if (r.client_id && tokens[r.client_id] && r.expires_at) o[r.client_id] = { t: tokens[r.client_id], x: Date.parse(r.expires_at), s: sent[r.client_id] || 0 }; });
    try { localStorage.setItem(LSK, JSON.stringify({ u: myId(), o })); } catch (e) {} }
  function restore() { let v = null; try { v = JSON.parse(localStorage.getItem(LSK) || 'null'); } catch (e) {}
    if (!v || v.u !== myId()) return;
    (rows || []).forEach(r => { const k = (v.o || {})[r.client_id]; if (k && !tokens[r.client_id] && !r.used_at && Date.parse(r.expires_at) === k.x && k.x > Date.now()) { tokens[r.client_id] = k.t; sent[r.client_id] = k.s; } }); }
  const tel = p => { const d = String(p || '').replace(/^00/, '+'); return /^\s*\+/.test(d) ? d.replace(/\D/g, '') : ''; }; // solo numeri col prefisso
  // da far entrare: clienti attivi mai entrati o fermi da più di 7 giorni; chi ha l'abbonamento terminato no (Davide 26/12)
  const STALE = 7 * 864e5;
  const never = () => (rows || []).filter(r => r.client_id && !r.ended && (r.signed_in === false || (r.last_seen && Date.now() - Date.parse(r.last_seen) > STALE)));
  const live = r => r.link_at && !r.used_at && Date.parse(r.expires_at) > Date.now();
  // prepara il link a chi non è mai entrato; chi ne ha già uno valido non si tocca, altrimenti quello mandato smetterebbe di funzionare
  async function prepAll() {
    const L = never().filter(r => !tokens[r.client_id] && !live(r)); if (!L.length || busy) return;
    busy = true; let n = 0, bad = [];
    for (const r of L) { msg = `Preparo i link: ${n + 1} di ${L.length}…`; draw();
      const x = await dc().sb.rpc('pro_client_personal_link', { p_client: r.client_id });
      if (x.error || !(x.data || {}).token) bad.push(r.name || r.email); else tokens[r.client_id] = x.data.token;
      n++; }
    busy = false; await load(); keep();
    msg = `${L.length - bad.length} link pronti: tocca WhatsApp accanto a ogni nome.` + (bad.length ? ' Non riusciti: ' + bad.join(', ') + '.' : ''); draw();
  }

  async function load() {
    const r = await dc().sb.rpc('pro_client_links');
    if (!r.error) { rows = r.data || []; amOff = false; restore(); return; }
    if (AC().isMissingFn && AC().isMissingFn(r.error.message)) amOff = true;
    const r2 = await dc().sb.rpc('pro_client_invites');
    if (r2.error) { failed = true; rows = []; return; }
    rows = (r2.data || []).map(x => ({ ...x, kind: 'nuovo', placeholder_id: null }));
  }
  async function create() {
    const nEl = document.getElementById('ciName'), eEl = document.getElementById('ciEmail');
    const name = (nEl.value || '').trim(), email = (eEl.value || '').trim().toLowerCase();
    if (!name) { msg = 'Scrivi nome e cognome del cliente.'; return draw(); }
    if (email && AC().validEmail && !AC().validEmail(email)) { msg = 'L\'email non sembra valida: correggila oppure lasciala vuota.'; return draw(); }
    busy = true; msg = 'Creo il cliente…'; draw();
    if (!email) {
      const r = await dc().sb.rpc('pro_create_client_name', { p_name: name });
      busy = false;
      if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
      const d = r.data || {};
      if (d.placeholder_id && d.token) tokens['ph:' + d.placeholder_id] = d.token;
      msg = 'Cliente creato con solo nome e cognome: mandagli il suo link personale qui sotto oppure il link generico. Si attiverà scrivendo email e password.';
      nEl.value = ''; eEl.value = '';
      await load(); draw();
      return;
    }
    // AW: email di un utente in archivio (eliminato da meno di 30 giorni): niente doppioni, proponi il ripristino
    try { const ar = await dc().sb.rpc('pro_archived_users'); const hit = !ar.error && (ar.data || []).find(u => String(u.email || '').toLowerCase() === email);
      if (hit) { busy = false; msg = `Questa email appartiene a «${hit.name || name}», eliminato e conservato in archivio (restano ${hit.days_left != null ? hit.days_left : 30} giorni). Non creo un doppione: ripristinalo da Clienti → «Archivio utenti eliminati» → Ripristina, così ritrova tutti i suoi dati.`; return draw(); } } catch (e) {}
    const r = await dc().sb.rpc('pro_create_client', { p_name: name, p_email: email });
    busy = false;
    if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
    const d = r.data || {};
    if (d.client_id && d.token) tokens[d.client_id] = d.token;
    msg = d.existing ? 'Questo cliente era già presente: gli ho preparato un nuovo link personale.' : 'Cliente creato: mandagli il link personale qui sotto. Sceglierà la password ed entrerà già collegato a te.';
    nEl.value = ''; eEl.value = '';
    await load(); draw();
    if (window.COACHAPP) window.COACHAPP.soft();
  }
  async function personal(id) {
    busy = true; draw();
    const r = await dc().sb.rpc('pro_client_personal_link', { p_client: id });
    busy = false;
    if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
    const d = r.data || {};
    if (d.token) { tokens[id] = d.token; delete sent[id]; }
    msg = 'Link personale pronto: il cliente lo apre, imposta la sua password ed entra subito nel suo profilo.';
    await load(); keep(); draw();
  }
  async function tap(id) {
    busy = true; draw();
    const r = await dc().sb.rpc('pro_client_tap_link', { p_client: id });
    busy = false;
    if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
    taps[id] = (r.data || {}).token;
    msg = `Link «Entra con un tocco» pronto per ${(r.data || {}).name || 'il cliente'}: mandalo solo a lui, chi lo apre entra nel suo profilo. Vale 7 giorni e una volta sola.`; draw();
  }
  async function regenPh(id) {
    busy = true; draw();
    const r = await dc().sb.rpc('pro_placeholder_regen', { p_placeholder: id });
    busy = false;
    if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
    const d = r.data || {};
    if (d.token) tokens['ph:' + id] = d.token;
    msg = 'Nuovo link creato: quello precedente non funziona più.';
    await load(); draw();
  }
  async function regen(id) {
    busy = true; draw();
    const r = await dc().sb.rpc('pro_invite_regen', { p_client: id });
    busy = false;
    if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
    if (r.data) tokens[id] = r.data;
    msg = 'Nuovo link creato: quello precedente non funziona più.';
    await load(); draw();
  }
  function rowHtml(r) {
    const isPh = !!r.placeholder_id;
    const key = isPh ? 'ph:' + r.placeholder_id : r.client_id;
    const t = tokens[key];
    const state = AC().personalState ? AC().personalState(r) : (r.used_at ? 'Usato' : 'invitato');
    const msgFn = r.kind === 'esistente' ? waPersonal : waMsg;
    let btns = '';
    if (t) {
      btns = `<button type="button" class="chip" data-ci="copy:${key}">Copia link</button><a class="chip" data-cisent="${key}" target="_blank" rel="noopener" href="https://wa.me/${tel(r.phone)}?text=${encodeURIComponent(msgFn(r.name, t))}">WhatsApp</a>${r.email ? `<a class="chip" data-cisent="${key}" href="mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Il tuo accesso alla app del percorso')}&body=${encodeURIComponent(msgFn(r.name, t))}">Email</a>` : ''}`;
      btns += isPh ? `<button type="button" class="chip" data-ci="regenph:${r.placeholder_id}">Rigenera link</button>`
        : amOff ? `<button type="button" class="chip" data-ci="regen:${r.client_id}">Rigenera link</button>`
        : `<button type="button" class="chip" data-ci="personal:${r.client_id}">Rigenera link</button>`;
    } else if (isPh) {
      btns = r.activated ? '' : `<button type="button" class="chip" data-ci="regenph:${r.placeholder_id}">Link personale</button>`;
    } else if (amOff) {
      btns = r.used_at ? '' : `<button type="button" class="chip" data-ci="regen:${r.client_id}">${r.link_at ? 'Nuovo link' : 'Crea link'}</button>`;
    } else {
      btns = `<button type="button" class="chip" data-ci="personal:${r.client_id}">Link personale</button>`;
    }
    if (!isPh && !amOff && r.client_id && r.email) btns += taps[r.client_id]
      ? `<button type="button" class="chip" data-ci="copytap:${r.client_id}">Copia link con un tocco</button><a class="chip" target="_blank" rel="noopener" href="https://wa.me/${tel(r.phone)}?text=${encodeURIComponent(waTap(r.name, taps[r.client_id]))}">WhatsApp, entra con un tocco</a>`
      : `<button type="button" class="chip" data-ci="tap:${r.client_id}">Entra con un tocco</button>`;
    return `<div class="ciR"><span>${esc(r.name || r.email)}<small>${esc(r.email || 'email da inserire dal cliente')}${r.signed_in && r.last_seen && nevIds.has(r.client_id) ? ' · ultimo accesso il ' + new Date(r.last_seen).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : ''}${r.ended ? ' · abbonamento terminato' : ''}${sent[key] ? ' · mandato il ' + new Date(sent[key]).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) : ''}</small></span><span class="ciTag">${esc(state)}</span><span class="ciB">${btns}</span></div>`;
  }
  function draw() {
    const box = document.getElementById('ciBox'); if (!box || rows === null) return;
    const nev = never(); nevIds = new Set(nev.map(r => r.client_id)); const todo = nev.filter(r => !tokens[r.client_id] && !live(r)), others = rows.filter(r => !nev.includes(r));
    const pend = rows.filter(r => !r.used_at && !r.activated);
    const html = `<h2>Nuovo cliente / Invita cliente</h2>
      <p class="note" style="margin:0">Tre modi, tutti senza passaggi manuali dopo: <b>1)</b> crea il cliente qui sotto (l'email è facoltativa) e mandagli il <b>link personale</b>: imposta la password ed entra collegato a te; <b>2)</b> per i clienti già creati usa il loro <b>Link personale</b> nell'elenco (la prima volta si entra solo da lì), mentre il <b>link universale</b> serve ai clienti nuovi; <b>3)</b> mandagli il link con codice per registrarsi da soli.</p>
      <div class="ciF"><label>Nome e cognome<input id="ciName" autocomplete="off" placeholder="es. Mario Rossi"></label>
      <label>Email del cliente (facoltativa)<input id="ciEmail" type="email" autocomplete="off" placeholder="es. mario@email.it — puoi lasciarla vuota"></label>
      <span class="ciB"><button type="button" class="btn" data-ci="create" ${busy ? 'disabled' : ''}>${busy ? 'Creo…' : 'Crea cliente e link personale'}</button></span></div>
      ${msg ? `<p class="ciMsg">${esc(msg)}</p>` : ''}
      ${nev.length && !amOff ? `<div class="ciGen" id="ciNever"><b>${nev.length === 1 ? 'Un cliente attivo da far entrare' : nev.length + ' clienti attivi da far entrare'}</b><p class="note" style="margin:4px 0">Non sono mai entrati o mancano da più di 7 giorni. Ognuno entra dal suo link personale, che vale 60 giorni e una volta sola. Chi lo inoltra cede l'accesso finché non lo usa. ${todo.length ? 'Preparare i link non manda nulla: li mandi tu, uno per uno.' : ''}</p>${todo.length ? `<span class="ciB"><button type="button" class="btn" data-ci="prepall" ${busy ? 'disabled' : ''}>${todo.length === 1 ? 'Prepara il link' : 'Prepara i ' + todo.length + ' link'}</button></span>` : ''}<div class="ciL">${nev.map(rowHtml).join('')}</div></div>` : ''}
      ${amOff ? '<p class="ciMsg">Link per clienti già creati e link generico: funzione in attivazione.</p>' : (code() ? `<div class="ciGen"><b>Link universale per tutti i clienti</b><p class="note" style="margin:4px 0">Un unico link: il cliente scrive nome e cognome, email e password. Chi è nuovo viene creato e collegato a te, chi è già entrato una volta ritrova il suo profilo. Chi hai iscritto tu e non è mai entrato ha bisogno del suo link personale: se prova da qui ti arriva un avviso.</p><code>${esc(genLink())}</code><span class="ciB" style="margin-top:8px"><button type="button" class="chip" data-ci="copygen">Copia link universale</button><a class="chip" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(genMsg())}">WhatsApp</a><a class="chip" href="mailto:?subject=${encodeURIComponent('Il tuo accesso alla app del percorso')}&body=${encodeURIComponent(genMsg())}">Email</a></span></div>` : '')}
      ${rows.length ? `<div class="ciL">${(amOff ? rows : others).map(rowHtml).join('')}</div>
      <p class="note" style="margin:8px 0 0">${pend.length ? pend.length + ' in attesa di primo accesso. ' : ''}I link personali valgono 60 giorni e una sola volta: rigenerandone uno, il precedente smette di funzionare. Con il link personale il cliente imposta o rigenera la password senza dover ricordare la vecchia. «Entra con un tocco» non chiede nessuna password: il cliente apre il link, tocca Entra ed è nel suo profilo.</p>` : ''}`;
    if (box.innerHTML !== html) {
      const keepN = (document.getElementById('ciName') || {}).value || '', keepE = (document.getElementById('ciEmail') || {}).value || '';
      box.innerHTML = html;
      if (keepN) document.getElementById('ciName').value = keepN;
      if (keepE) document.getElementById('ciEmail').value = keepE;
    }
  }
  async function mount() {
    const host = document.getElementById('caCl'); if (!host) return;
    const h = host.querySelector('h1'); if (!h || h.textContent.trim() !== 'Clienti' || document.getElementById('ciBox') || failed) return;
    const D = dc(); if (!D.sb || !D.prof || D.prof.role !== 'pro') return;
    const box = document.createElement('div'); box.id = 'ciBox';
    box.classList.add('ptHide'); host.appendChild(box);
    hookOut();
    if (rows === null) await load();
    if (failed) { box.remove(); return; }
    draw();
  }
  const mark = k => { sent[k] = Date.now(); keep(); };
  document.addEventListener('click', e => { const s = e.target.closest('#ciBox [data-cisent]'); if (s) { mark(s.dataset.cisent); setTimeout(draw, 600); } });
  let outHook = null;
  const hookOut = () => { const sb = dc().sb; if (!sb || outHook === sb || !sb.auth || !sb.auth.onAuthStateChange) return; outHook = sb; sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { tokens = {}; taps = {}; sent = {}; rows = null; try { localStorage.removeItem(LSK); } catch (e) {} } }); };
  document.addEventListener('click', async e => {
    const b = e.target.closest('#ciBox [data-ci]'); if (!b) return;
    const raw = b.dataset.ci; const i = raw.indexOf(':');
    const a = i < 0 ? raw : raw.slice(0, i), id = i < 0 ? '' : raw.slice(i + 1);
    if (a === 'create') create();
    else if (a === 'prepall') prepAll();
    else if (a === 'personal') personal(id);
    else if (a === 'tap') tap(id);
    else if (a === 'regenph') regenPh(id);
    else if (a === 'regen') regen(id);
    else if (a === 'copy' || a === 'copygen' || a === 'copytap') {
      const txt = a === 'copygen' ? genLink() : a === 'copytap' ? tapLink(taps[id]) : link(tokens[id]);
      try { await navigator.clipboard.writeText(txt); if (a === 'copy') mark(id); b.textContent = 'Copiato'; setTimeout(draw, 1500); } catch (er) { prompt('Copia il link:', txt); }
    }
  });
  new MutationObserver(() => { if (!document.getElementById('ciBox')) mount(); }).observe(document.body, { childList: true, subtree: true });
  window.CLIENTINVITE = { reload: async () => { rows = null; failed = false; const b = document.getElementById('ciBox'); if (b) b.remove(); mount(); } };
})();
