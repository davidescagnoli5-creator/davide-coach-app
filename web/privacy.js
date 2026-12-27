/* Privacy e GDPR lato app.
   1) Al primo accesso (e a ogni nuova versione dell'informativa) chiede i consensi e li registra in "consents":
      cliente: informativa + maggiore età + dati sulla salute (obbligatori), AI (facoltativo);
      professionista: informativa + maggiore età + accordo art. 28 sui dati dei clienti.
   2) Pannello "Privacy e dati" (dal menu account): consensi revocabili, scarica i miei dati, cancella i dati
      di questo dispositivo, elimina l'account.
   3) window.PRIVACY: aiOk() per le funzioni AI lato cliente, ensure(kind) per chiedere un consenso al volo
      (es. foto dell'avatar al servizio esterno), clearLocal() all'uscita. */
(function () {
  const VERSION = '2026-12-v1';
  const FN = 'https://cprxonxsgbtfdvszyais.supabase.co/functions/v1/account';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._x); t._x = setTimeout(() => t.hidden = true, 3500); } else alert(m); };
  const st = document.createElement('style');
  st.textContent = `.pvO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:60;display:flex;align-items:center;justify-content:center;padding:12px}
.pvB{background:var(--bg);color:var(--ink);width:100%;max-width:560px;max-height:calc(100dvh - 24px);overflow:auto;border-radius:18px;padding:22px;display:grid;gap:12px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.pvB h2{margin:0;font-size:20px}.pvB p{margin:0;font-size:14px;color:var(--mut)}.pvB a{color:var(--blu)}
.pvB .pvI{background:var(--ice2);border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:13.5px;line-height:1.5;color:var(--ink)}
.pvB .pvI ul{margin:6px 0 0;padding-left:18px}.pvB .pvI li{margin:2px 0}
.pvB label.pvC{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.45;cursor:pointer}
.pvB label.pvC input{width:20px;height:20px;min-width:20px;margin-top:1px;accent-color:var(--blu)}
.pvB label.pvC small{display:block;color:var(--mut);font-size:12.5px}
.pvB .pvR{display:flex;gap:8px;flex-wrap:wrap}.pvB .pvR .btn{flex:1}
.pvB .ghost{background:var(--ice);color:var(--ink)}.pvB .danger{background:var(--bg);color:var(--tx-err,#c62828);border:1.5px solid #f2c4c4}
.pvB .req{color:var(--tx-err,#c62828);font-weight:700}.pvB hr{border:0;border-top:1px solid var(--line);margin:4px 0}
.pvB .pvS{display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:14px}.pvB .pvS small{color:var(--mut)}`;
  document.head.appendChild(st);

  let STATE = null;   // ultimo stato consensi {kind:{granted,version,at}}; null = non letto o SQL mancante
  let MISSING = false; // true se lo step SQL dei consensi non è ancora applicato
  let gateOpen = false;
  const isPro = () => (dc().prof || {}).role === 'pro';
  const has = k => !!(STATE && STATE[k] && STATE[k].granted);
  // conferme in-app: niente confirm()/prompt()/alert() nativi (in alcune sessioni browser vengono annullati in automatico)
  function pvConfirm(title, body, okLabel, danger) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'pvO';
      o.innerHTML = `<div class="pvB" role="alertdialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p>${esc(body)}</p>
        <div class="pvR"><button type="button" class="btn ghost" data-a="no">Annulla</button><button type="button" class="btn ${danger ? 'danger' : ''}" data-a="ok">${esc(okLabel || 'Conferma')}</button></div></div>`;
      document.body.appendChild(o); o.querySelector('[data-a="ok"]').focus();
      o.onclick = e => { const a = e.target.closest('[data-a]'); if (e.target === o) { o.remove(); return res(false); } if (!a) return; o.remove(); res(a.dataset.a === 'ok'); };
      o.onkeydown = e => { if (e.key === 'Escape') { o.remove(); res(false); } };
    });
  }
  function pvType(title, body, word, okLabel) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'pvO';
      o.innerHTML = `<div class="pvB" role="alertdialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p>${esc(body)}</p>
        <label class="pvC" style="flex-direction:column;align-items:stretch;gap:6px">Scrivi ${esc(word)} per confermare<input type="text" data-w autocomplete="off" style="min-height:44px;border:1.5px solid var(--line);border-radius:10px;padding:8px 11px;font-size:16px;background:var(--bg);color:inherit"></label>
        <div class="pvR"><button type="button" class="btn ghost" data-a="no">Annulla</button><button type="button" class="btn danger" data-a="ok" disabled>${esc(okLabel)}</button></div></div>`;
      document.body.appendChild(o);
      const inp = o.querySelector('[data-w]'), ok = o.querySelector('[data-a="ok"]'); inp.focus();
      inp.oninput = () => { ok.disabled = inp.value.trim().toUpperCase() !== word; };
      o.onclick = e => { const a = e.target.closest('[data-a]'); if (e.target === o) { o.remove(); return res(false); } if (!a || a.disabled) return; o.remove(); res(a.dataset.a === 'ok'); };
      o.onkeydown = e => { if (e.key === 'Escape') { o.remove(); res(false); } if (e.key === 'Enter' && !ok.disabled) { o.remove(); res(true); } };
    });
  }

  async function load() {
    const { sb, me } = dc(); if (!sb || !me) { STATE = null; return null; }
    const r = await sb.rpc('consent_state');
    if (r.error) { MISSING = /consent_state|PGRST202|does not exist|schema cache/i.test(r.error.message || r.error.code || ''); STATE = null; return null; }
    MISSING = false; STATE = r.data || {}; return STATE;
  }
  async function record(list, source = 'app') {
    const { sb, me } = dc(); if (!sb || !me) throw new Error('accesso richiesto');
    const ua = navigator.userAgent.slice(0, 200);
    const rows = list.map(([kind, granted]) => ({ user_id: me.id, kind, granted: !!granted, version: VERSION, source, ua }));
    const r = await sb.from('consents').insert(rows);
    if (r.error) throw new Error(r.error.message);
    await load();
  }
  const needed = () => isPro() ? ['privacy', 'age18', 'dpa'] : ['privacy', 'age18', 'health'];
  const missing = () => STATE && (needed().some(k => !has(k)) || (STATE.privacy && STATE.privacy.version !== VERSION));

  async function coachName() {
    const { sb, prof } = dc(); if (!prof || !prof.pro_id) return '';
    try { const r = await sb.from('profiles').select('name').eq('id', prof.pro_id).maybeSingle(); return (r.data && r.data.name) || ''; } catch (e) { return ''; }
  }

  // ---------- consensi al primo accesso ----------
  async function gate() {
    const { me, prof } = dc(); if (gateOpen || !me || !prof) return;
    gateOpen = true; // subito: dc-auth può arrivare due volte di fila
    await load(); if (!STATE || !missing() || document.querySelector('.pvO[aria-label="Privacy e consensi"]')) { gateOpen = false; return; }
    const pro = isPro(); const coach = pro ? '' : await coachName();
    const o = document.createElement('div'); o.className = 'pvO'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Privacy e consensi');
    const upd = STATE.privacy && STATE.privacy.version !== VERSION;
    o.innerHTML = `<div class="pvB">
      <h2>${upd ? 'Informativa privacy aggiornata' : 'Prima di iniziare: i tuoi dati'}</h2>
      ${pro ? `<div class="pvI">Come professionista usi l'app per seguire i tuoi clienti. Per i dati dei tuoi clienti <b>sei tu il titolare del trattamento</b>; la piattaforma li tratta per conto tuo come <b>responsabile</b> (art. 28 GDPR), alle condizioni dell'<a href="/privacy.html#accordo" target="_blank" rel="noopener">accordo sul trattamento dei dati</a>.
        <ul><li>Database in Unione Europea (Francoforte). Nessuna pubblicità, nessuna profilazione, nessuna vendita di dati.</li>
        <li>Le funzioni AI usano i dati di un cliente solo se lui ha dato il consenso: l'app lo controlla per te.</li>
        <li>Devi dare ai clienti l'informativa (l'app la mostra al loro primo accesso) e rispondere alle loro richieste di accesso o cancellazione.</li></ul></div>`
      : `<div class="pvI">${coach ? `<b>${esc(coach)}</b> è il titolare dei tuoi dati` : 'Il tuo coach è il titolare dei tuoi dati'}: li usa per seguirti nel percorso. L'app li conserva per suo conto.
        <ul><li>Cosa: peso, misure, foto dei progressi, sonno e dati dei dispositivi che colleghi, alimentazione, allenamenti, questionari, messaggi e vocali.</li>
        <li>Dove: database in Unione Europea (Francoforte). Nessuna pubblicità, nessuna profilazione, nessuna vendita di dati.</li>
        <li>Chi li vede: tu e il tuo coach. Nessun altro cliente.</li>
        <li>Puoi scaricarli o cancellare l'account quando vuoi da Account → Privacy e dati.</li></ul></div>`}
      <label class="pvC"><input type="checkbox" data-k="privacy"><span>Ho letto l'<a href="/privacy" target="_blank" rel="noopener">informativa privacy</a> e i <a href="/terms" target="_blank" rel="noopener">termini di servizio</a> <span class="req">*</span></span></label>
      <label class="pvC"><input type="checkbox" data-k="age18"><span>Ho almeno 18 anni <span class="req">*</span></span></label>
      ${pro ? `<label class="pvC"><input type="checkbox" data-k="dpa"><span>Accetto l'<a href="/privacy.html#accordo" target="_blank" rel="noopener">accordo sul trattamento dei dati dei miei clienti</a> (art. 28 GDPR) <span class="req">*</span></span></label>`
      : `<label class="pvC"><input type="checkbox" data-k="health"><span>Acconsento al trattamento dei miei <b>dati relativi alla salute</b> per il percorso di coaching <span class="req">*</span><small>Art. 9 GDPR. Senza questo consenso il coach non può seguirti nell'app. Puoi revocarlo in ogni momento.</small></span></label>
      <label class="pvC"><input type="checkbox" data-k="ai"><span>Acconsento all'uso dell'<b>intelligenza artificiale</b> sui miei dati (facoltativo)<small>Serve per il messaggio del mattino, il Coach AI, la trascrizione dei vocali e le bozze che il coach rivede prima di mandartele. I dati vanno senza il tuo nome a Cloudflare Workers AI (o, come riserva, a Gemini tramite Vercel), fornitori che non li usano per addestrare i modelli. Senza questo consenso l'app funziona lo stesso, senza le funzioni AI.</small></span></label>`}
      <p><span class="req">*</span> obbligatori per usare l'app.</p>
      <div class="pvR"><button type="button" class="btn" data-a="ok" disabled>Accetto e continuo</button></div>
      <div class="pvR"><button type="button" class="btn ghost" data-a="no">Non accetto</button></div>
      <p data-msg></p></div>`;
    document.body.appendChild(o);
    const req = needed();
    const chk = () => { o.querySelector('[data-a="ok"]').disabled = !req.every(k => o.querySelector(`[data-k="${k}"]`).checked); };
    o.querySelectorAll('input[data-k]').forEach(i => i.onchange = chk);
    o.onclick = async e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'ok') {
        a.disabled = true; a.textContent = 'Salvo…';
        const list = [...o.querySelectorAll('input[data-k]')].map(i => [i.dataset.k, i.checked]);
        try { await record(list, upd ? 'aggiornamento' : 'primo_accesso'); o.remove(); gateOpen = false; dispatchEvent(new Event('dc-privacy')); toast('Preferenze privacy salvate'); }
        catch (x) { a.disabled = false; a.textContent = 'Accetto e continuo'; o.querySelector('[data-msg]').textContent = 'Non salvato: ' + (x.message || x); }
      }
      if (a.dataset.a === 'no') {
        o.querySelector('[data-msg]').innerHTML = `Senza i consensi obbligatori non puoi usare l'app ${pro ? 'come professionista' : 'con il tuo coach'}. Puoi uscire, oppure eliminare subito l'account e tutti i dati.
          <span class="pvR" style="margin-top:10px"><button type="button" class="btn ghost" data-a="out">Esci</button><button type="button" class="btn danger" data-a="del">Elimina l'account</button></span>`;
      }
      if (a.dataset.a === 'out') { await signOut(); }
      if (a.dataset.a === 'del') { await deleteAccount(); }
    };
  }

  // AI solo nei piani a pagamento (rpc ai_plan_ok): admin e suoi clienti, pro con abbonamento attivo e AI nel piano, loro clienti
  let PLAN_OK = null;
  const NO_PLAN = 'L\'assistente AI è incluso nei piani a pagamento: per i professionisti Pro, Studio, Team o modulo AI su Start; per i clienti autonomi nel piano Plus (prova gratuita 14 giorni).';
  async function planOk() {
    if (PLAN_OK !== null) return PLAN_OK;
    const { sb, me } = dc(); if (!sb || !me) return false;
    const r = await sb.rpc('ai_plan_ok');
    PLAN_OK = r.error ? /ai_plan_ok|PGRST202|does not exist|schema cache/i.test(r.error.message || r.error.code || '') : r.data === true;
    return PLAN_OK;
  }
  addEventListener('dc-auth', () => { PLAN_OK = null; });

  // ---------- funzioni usate dal resto dell'app ----------
  // AI per il cliente collegato: serve il consenso (il professionista e la vista dimostrativa non ne hanno bisogno)
  async function aiOk() {
    if (!(await planOk())) return false;
    const { me, prof } = dc(); if (!me || !prof || prof.role === 'pro') return true;
    if (!STATE) await load();
    if (MISSING) return true; // SQL non ancora applicato: comportamento di prima
    return has('ai') && has('health');
  }
  // chiede un consenso specifico al volo (es. 'avatar'); true se c'è o se l'utente lo dà ora
  async function ensure(kind) {
    const { me } = dc(); if (!me) return true;
    if (!STATE) await load(); if (MISSING) return true;
    if (has(kind)) return true;
    if (kind === 'ai' && !(await planOk())) { toast(NO_PLAN); return false; }
    const T = {
      avatar: 'Per creare l\'avatar 3D la tua foto viene inviata a un servizio esterno gratuito (Hugging Face, Stati Uniti), che la elabora e restituisce il modello. Il servizio non è nostro e non possiamo garantire come conserva le immagini. Se preferisci, usa una foto in abbigliamento sportivo senza il viso, oppure carica un file .glb fatto da te. Vuoi procedere?',
      ai: 'Questa funzione usa l\'intelligenza artificiale (Cloudflare Workers AI, senza addestramento) sui tuoi dati, senza il tuo nome. Vuoi attivare il consenso all\'uso dell\'AI?'
    };
    if (!await pvConfirm('Consenso richiesto', T[kind] || 'Serve il tuo consenso per continuare. Procedo?', 'Acconsento')) return false;
    try { await record([[kind, true]], 'richiesta_funzione'); return true; } catch (e) { toast('Consenso non salvato: ' + (e.message || e)); return false; }
  }
  // dati sanitari lasciati nel browser (wearable, diario offline, bozze): via all'uscita e alla cancellazione
  const LOCAL = /^(appsalute|diary:|myFoods|myPlan|trDraft:|trOld:|shop|coachCode|glbPath|avNorm:|mapOwn|dyWho|hdSent|live:|liveT:|waterQ:|vg:)/;
  // keep = bozze che il server non ha ancora (uscita senza rete): restano legate a quell'account e partono al prossimo accesso. Alla cancellazione dell'account va via tutto
  async function clearLocal(keep) {
    keep = Array.isArray(keep) ? keep : [];
    // le pagine tengono copie in memoria e le risalvano: da qui al ricaricamento quelle chiavi non si riscrivono
    try { if (!Storage.prototype.__pvSet) { const set = Storage.prototype.setItem; Storage.prototype.__pvSet = set; Storage.prototype.setItem = function (k, v) { if (window.__pvWipe && this === window.localStorage && LOCAL.test(k)) return; return set.call(this, k, v); }; } window.__pvWipe = true; } catch (e) {}
    try { Object.keys(localStorage).forEach(k => { if (LOCAL.test(k) && !keep.includes(k)) localStorage.removeItem(k); }); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    try { if (indexedDB.databases) { (await indexedDB.databases()).forEach(d => { if (d.name && /^(appsalute|avatar|glb)/i.test(d.name)) indexedDB.deleteDatabase(d.name); }); } else indexedDB.deleteDatabase('appsalute'); } catch (e) {}
  }
  async function signOut() {
    let keep = []; try { if (window.SAVE) { await SAVE.flush(); keep = Object.keys(localStorage).filter(k => SAVE.unsynced(k)); } } catch (e) {}
    try { await dc().sb.auth.signOut(); } catch (e) {}
    await clearLocal(keep); location.hash = '#messaggi'; location.reload();
  }

  // ---------- scarica i miei dati ----------
  async function exportData(btn) {
    const { sb } = dc(); if (btn) { btn.disabled = true; btn.textContent = 'Preparo il file…'; }
    try {
      const r = await sb.rpc('my_export'); if (r.error) throw new Error(r.error.message);
      const blob = new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `miei-dati-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      toast('File scaricato');
    } catch (x) { toast('Export non riuscito: ' + (x.message || x)); }
    if (btn) { btn.disabled = false; btn.textContent = 'Scarica i miei dati'; }
  }

  // ---------- elimina l'account ----------
  async function deleteAccount() {
    const pro = isPro();
    if (!await pvType('Eliminare l\'account?', `Vengono cancellati l'account e TUTTI i dati (${pro ? 'profilo, libreria, modelli' : 'misure, foto, diario, allenamenti, messaggi, vocali'}). Non si può annullare.`, 'ELIMINA', 'Elimina account')) return false;
    const { sb } = dc(); const { data } = await sb.auth.getSession();
    try {
      const r = await fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ action: 'delete', confirm: 'ELIMINA' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'errore ' + r.status);
      await clearLocal(); try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
      await pvConfirm('Account eliminato', 'Tutti i tuoi dati sono stati cancellati.', 'Chiudi');
      location.hash = ''; location.reload(); return true;
    } catch (x) { await pvConfirm('Eliminazione non riuscita', String(x.message || x), 'Chiudi'); return false; }
  }

  // ---------- pannello Privacy e dati ----------
  async function openPanel() {
    document.querySelectorAll('.accS').forEach(x => x.remove());
    const { me } = dc(); if (!me) return toast('Accedi per gestire i tuoi dati');
    await load();
    const pro = isPro();
    const row = (k, t, d) => `<div class="pvS"><span>${t}<br><small>${d}</small></span><input type="checkbox" data-t="${k}" ${has(k) ? 'checked' : ''} ${MISSING ? 'disabled' : ''} style="width:22px;height:22px;min-width:22px;flex:none;accent-color:var(--blu)"></div>`;
    const when = k => STATE && STATE[k] ? new Date(STATE[k].at).toLocaleDateString('it-IT') : '';
    const o = document.createElement('div'); o.className = 'pvO';
    o.innerHTML = `<div class="pvB" role="dialog" aria-label="Privacy e dati">
      <h2>Privacy e dati</h2>
      <p>${MISSING ? 'Il registro dei consensi sarà attivo dopo l\'aggiornamento del database.' : `Informativa accettata il ${esc(when('privacy') || '—')} (versione ${esc(STATE && STATE.privacy ? STATE.privacy.version : '—')}). <a href="/privacy" target="_blank" rel="noopener">Leggi l'informativa</a> · <a href="/terms" target="_blank" rel="noopener">Termini di servizio</a>`}</p>
      ${pro ? `<p>Le funzioni AI (bozze, generatore, trascrizioni) sui dati di un cliente partono solo se quel cliente ha dato il consenso all'AI. Il tuo accordo sul trattamento dei dati è registrato il ${esc(when('dpa') || '—')}.</p>`
        : row('health', 'Dati relativi alla salute', 'Obbligatorio per essere seguito dal coach nell\'app. Se lo revochi non potrai più usare l\'app finché non lo ridai.')
          + row('ai', 'Intelligenza artificiale sui miei dati', 'Messaggio del mattino, Coach AI, trascrizione vocali, bozze del coach. Cloudflare Workers AI, senza il tuo nome, niente addestramento.')
          + row('avatar', 'Foto per l\'avatar 3D a servizio esterno', 'Hugging Face (Stati Uniti). Solo quando generi l\'avatar dalla foto.')}
      <hr>
      <div class="pvR"><button type="button" class="btn" data-a="exp">Scarica i miei dati</button></div>
      <p>File JSON con tutto quello che l'app conserva su di te (art. 15 e 20 GDPR).</p>
      <div class="pvR"><button type="button" class="btn ghost" data-a="loc">Cancella i dati salvati su questo dispositivo</button></div>
      <div class="pvR"><button type="button" class="btn danger" data-a="del">Elimina il mio account</button></div>
      <p>${pro ? 'Se hai clienti collegati, prima trasferiscili o scarica i loro dati: l\'app te lo ricorda.' : 'Cancella subito account, misure, foto, diario, allenamenti, messaggi e vocali. Il coach non vedrà più nulla.'}</p>
      <div class="pvR"><button type="button" class="btn ghost" data-a="x">Chiudi</button></div></div>`;
    document.body.appendChild(o);
    o.onclick = async e => {
      if (e.target === o) return o.remove();
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'x') o.remove();
      if (a.dataset.a === 'exp') exportData(a);
      if (a.dataset.a === 'loc') { if (await pvConfirm('Cancella i dati su questo dispositivo', 'Vengono cancellati i dati salvati in questo browser (dati dei dispositivi, bozze, diario non sincronizzato). Quelli nel tuo account restano. L\'app si ricarica.', 'Cancella', true)) { a.disabled = true; await clearLocal(); location.reload(); } }
      if (a.dataset.a === 'del') deleteAccount();
    };
    o.querySelectorAll('[data-t]').forEach(i => i.onchange = async () => {
      const k = i.dataset.t, v = i.checked;
      if (!v && k === 'health' && !await pvConfirm('Revocare il consenso?', 'Senza questo consenso il coach non può più seguirti nell\'app e l\'app ti chiederà di nuovo il consenso al prossimo accesso. I dati già presenti restano finché non elimini l\'account.', 'Revoca', true)) { i.checked = true; return; }
      try { await record([[k, v]], 'pannello'); toast(v ? 'Consenso dato' : 'Consenso revocato'); if (!v && k === 'health') { o.remove(); gate(); } }
      catch (x) { i.checked = !v; toast('Non salvato: ' + (x.message || x)); }
    });
  }

  // voce "Privacy e dati" nel menu account (telefono) e nella barra laterale (desktop)
  function addBtns() {
    const { me } = dc(); if (!me) return;
    document.querySelectorAll('.accS .bx').forEach(bx => { if (bx.querySelector('[data-pv]')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.pv = 1; b.textContent = 'Privacy e dati'; b.onclick = openPanel; const out = bx.querySelector('[data-a="out"]'); out ? out.before(b) : bx.appendChild(b); });
    document.querySelectorAll('.acc').forEach(a => { if (a.querySelector('[data-pv]')) return; const b = document.createElement('button'); b.type = 'button'; b.dataset.pv = 1; b.title = 'Privacy e dati'; b.setAttribute('aria-label', 'Privacy e dati'); b.textContent = '🔒'; b.onclick = openPanel; a.insertBefore(b, a.querySelector('button,a.lk')); });
  }
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.classList.contains('accS') || n.classList.contains('acc'))))) addBtns(); })
    .observe(document.body, { childList: true, subtree: true });
  addEventListener('dc-auth', () => { STATE = null; const { me } = dc(); if (me) { addBtns(); gate(); } });
  if (/[#&]privacy\b/.test(location.hash)) addEventListener('dc-auth', () => setTimeout(openPanel, 300), { once: true });
  window.PRIVACY = { VERSION, aiOk, planOk, NO_PLAN, ensure, clearLocal, open: openPanel, exportData, deleteAccount, state: () => STATE, load };
})();
