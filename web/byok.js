// "Collega la tua AI" (BYOK): sezione impostazioni per professionisti e clienti.
// UI per famiglie (Davide, 2026-12-11): Claude, GPT, Gemini, Grok, Altre AI.
// Scelta Davide 2026-12-12 sera: niente chiave obbligatoria. Il pulsante principale di ogni
// famiglia è l'accesso con account (OpenRouter, OAuth PKCE): Anthropic, OpenAI, Google e xAI
// non offrono un login con account aperto a qualsiasi app. La chiave del provider ufficiale
// resta come opzione secondaria («Ho una chiave del provider»).
// La chiave va solo al server (Vault): qui non resta mai, si vedono solo le ultime 4 cifre.
// Stati ed errori stanno DENTRO la card cliccata: mai un pulsante morto o un errore fuori vista.
(function () {
  const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
  const COND = 'Questo provider non consente il collegamento con un click: richiede un piano API a pagamento del provider, separato dall\'abbonamento chat. È una condizione del provider, non un limite di questa app.';
  const FAM = [
    { id: 'claude', name: 'Claude', desc: 'L\'AI di Anthropic: ragionamento e scrittura di alto livello.', direct: 'anthropic',
      def: 'anthropic/claude-sonnet-4.6',
      models: [['anthropic/claude-sonnet-4.6', 'Claude Sonnet — consigliato'], ['anthropic/claude-opus-4.7', 'Claude Opus — il più potente'], ['anthropic/claude-sonnet-4.5', 'Claude Sonnet 4.5']] },
    { id: 'gpt', name: 'GPT', desc: 'I modelli ChatGPT di OpenAI, rapidi e versatili.', direct: 'openai',
      def: 'openai/gpt-5.2',
      models: [['openai/gpt-5.2', 'GPT-5.2 — consigliato'], ['openai/gpt-5.5', 'GPT-5.5 — il più potente'], ['openai/gpt-5.4', 'GPT-5.4']] },
    { id: 'gemini', name: 'Gemini', desc: 'L\'AI di Google: veloce, con contesto molto ampio.', direct: 'gemini',
      def: 'google/gemini-3.5-flash',
      models: [['google/gemini-3.5-flash', 'Gemini Flash — consigliato'], ['google/gemini-3.1-pro-preview', 'Gemini Pro — il più potente'], ['google/gemini-2.5-flash', 'Gemini 2.5 Flash']] },
    { id: 'grok', name: 'Grok', desc: 'L\'AI di xAI: diretta e aggiornata in tempo reale.', direct: 'xai',
      def: 'x-ai/grok-4.7',
      models: [['x-ai/grok-4.7', 'Grok 4.7 — consigliato'], ['x-ai/grok-4.3', 'Grok 4.3']] },
    { id: 'altre', name: 'Altre AI', desc: 'Llama, Mistral, DeepSeek, Qwen e altre, oppure un endpoint tuo.', direct: 'custom',
      def: 'meta-llama/llama-3.3-70b-instruct',
      models: [['meta-llama/llama-3.3-70b-instruct', 'Llama 3.3 — consigliato'], ['mistralai/mistral-medium-3', 'Mistral Medium'], ['deepseek/deepseek-r1', 'DeepSeek R1'], ['qwen/qwen3-32b', 'Qwen3 32B'], ['openrouter/free', 'Gratis — modello gratuito scelto da OpenRouter']] }
  ];
  const PROV = {
    anthropic: { name: 'Claude (Anthropic)', models: [['claude-sonnet-4-5', 'Claude Sonnet 4.5'], ['claude-haiku-4-5', 'Claude Haiku 4.5 — veloce'], ['claude-opus-4-5', 'Claude Opus 4.5 — il più potente']],
      keyUrl: 'https://platform.claude.com/settings/keys', consoleName: 'Apri Claude Console',
      cond: COND + ' L\'abbonamento Claude (Pro/Max) da solo non abilita l\'API per app terze: serve un account Claude Console con crediti API e una chiave.',
      steps: ['Apri Claude Console e vai in API keys.', 'Crea una chiave (aggiungi crediti API se la Console li richiede: sono separati dall\'abbonamento chat).', 'Incolla la chiave qui sotto e premi "Prova connessione".'] },
    openai: { name: 'GPT (OpenAI)', models: [['gpt-5-mini', 'GPT-5 mini — veloce'], ['gpt-5', 'GPT-5'], ['gpt-4.1', 'GPT-4.1'], ['gpt-4o', 'GPT-4o'], ['gpt-4o-mini', 'GPT-4o mini']],
      keyUrl: 'https://platform.openai.com/api-keys', consoleName: 'Apri Platform OpenAI',
      cond: COND + ' ChatGPT Plus/Pro da solo non abilita l\'API per questa app: l\'API OpenAI ha fatturazione separata. Il collegamento con il piano ChatGPT ("Sign in with ChatGPT") per le app online è in prova solo per partner approvati da OpenAI, su richiesta: se OpenAI approva Meridian, il collegamento arriverà anche qui.',
      steps: ['Apri Platform OpenAI e vai in API keys.', 'Crea una chiave segreta (aggiungi crediti API se richiesti: sono separati dall\'abbonamento ChatGPT).', 'Incolla la chiave qui sotto e premi "Prova connessione".'] },
    gemini: { name: 'Gemini (Google)', models: [['gemini-2.5-flash', 'Gemini 2.5 Flash'], ['gemini-2.5-pro', 'Gemini 2.5 Pro'], ['gemini-flash-latest', 'Gemini Flash (ultimo)']],
      keyUrl: 'https://aistudio.google.com/apikey', consoleName: 'Apri Google AI Studio',
      cond: COND + ' L\'abbonamento Google AI/Gemini chat da solo non abilita l\'API per app terze: Google richiede un progetto con accesso API Gemini (chiave AI Studio o fatturazione API).',
      steps: ['Apri Google AI Studio e vai in API keys.', 'Crea una chiave API per il tuo progetto.', 'Incolla la chiave qui sotto e premi "Prova connessione".'] },
    xai: { name: 'Grok (xAI)', models: [['grok-4.3', 'Grok 4.3'], ['grok-4.7', 'Grok 4.7'], ['grok-4.20-0309-non-reasoning', 'Grok 4.20'], ['grok-4.20-0309-reasoning', 'Grok 4.20 (ragionamento)']],
      keyUrl: 'https://console.x.ai', consoleName: 'Apri Console xAI',
      cond: COND + ' L\'abbonamento Grok/X da solo non include crediti API: servono crediti API nella console xAI.',
      steps: ['Apri la Console xAI e vai in API Keys.', 'Crea una chiave (aggiungi crediti API se richiesti).', 'Incolla la chiave qui sotto e premi "Prova connessione".'] },
    custom: { name: 'Endpoint compatibile OpenAI', models: [], keyUrl: '', consoleName: '',
      cond: 'Per un endpoint personalizzato il collegamento è con chiave: è l\'endpoint stesso a richiederla, secondo le sue condizioni.',
      steps: ['Indica URL base https e modello del tuo endpoint.', 'Incolla la chiave dell\'endpoint qui sotto.', 'Premi "Prova connessione".'] }
  };
  const famOfModel = m => FAM.find(f => f.models.some(([id]) => id === m)) || null;
  const modelLabel = m => { for (const f of FAM) { const hit = f.models.find(([id]) => id === m); if (hit) return hit[1]; } return m || ''; };
  const eur = n => (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 5200); };
  const cleanErr = e => {
    const m = String((e && e.message) || e || '');
    if (m.includes('BYOK_NON_INCLUSO')) return 'Collega la tua AI non è incluso nel tuo piano: attivalo qui sotto o passa a un piano superiore.';
    return m.replace(/^.*?:\s*/, '').slice(0, 220) || 'Qualcosa non ha funzionato, riprova.';
  };
  function ask(title, body, yes) {
    return new Promise(ok => {
      const o = document.createElement('div'); o.className = 'ovl';
      o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p>${esc(body)}</p><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-a="no">Annulla</button><button class="btn" data-a="si">${esc(yes)}</button></div></div>`;
      document.body.appendChild(o);
      o.onclick = e => { const b = e.target.closest('[data-a]'); if (!b && e.target !== o) return; o.remove(); ok(!!b && b.dataset.a === 'si'); };
    });
  }
  const SESSION_MSG = 'Sessione scaduta: esci e rientra nell\'app, poi riprova il collegamento.';
  async function token(force) { const D = window.DC || {}; if (!D.sb) return '';
    let s = await D.sb.auth.getSession().catch(() => null);
    let sess = s && s.data && s.data.session;
    // AS: con i refresh token che falliscono (refresh_token_not_found) il JWT scaduto veniva
    // rifiutato dal gateway Edge («unauthorized») prima ancora che la funzione rispondesse.
    // Se la sessione scade entro 60 s (o force), rinfrescala prima di chiamare.
    const expMs = sess && sess.expires_at ? sess.expires_at * 1000 : 0;
    if (force || !sess || (expMs && expMs - Date.now() < 60000)) {
      const r = await D.sb.auth.refreshSession().catch(() => null);
      if (r && r.data && r.data.session) sess = r.data.session;
    }
    return (sess && sess.access_token) || ''; }
  // AT: vero solo se il server Auth conferma un utente per il token corrente.
  // Distingue «sessione davvero assente» da un 401 del gateway/funzione con sessione valida:
  // prima ogni 401 diventava «Sessione scaduta», anche subito dopo un login fresco.
  async function sessionValid() { const D = window.DC || {}; if (!D.sb) return false;
    try { const t = await token(); if (!t) return false;
      const u = await D.sb.auth.getUser(t).catch(() => null);
      return !!(u && u.data && u.data.user && u.data.user.id); } catch (e) { return false; } }
  async function callAi(payload) {
    // AT: senza token non si chiama il server: è l'unico caso in cui «Sessione scaduta» è certo.
    const t0 = await token();
    if (!t0) return { ok: false, error: SESSION_MSG };
    const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 20000) : null;
    // AT: apikey dal client Supabase (come devices.js per wearables). window.SUPABASE_ANON
    // non è definita da nessuna parte: l'header partiva vuoto e il gateway rifiutava la chiamata.
    const doFetch = async () => { const D = window.DC || {};
      return fetch(SB + '/functions/v1/ai', { method: 'POST', headers: { 'content-type': 'application/json', apikey: (D.sb && D.sb.supabaseKey) || window.SUPABASE_ANON || '', authorization: 'Bearer ' + await token() }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined }); };
    try {
      let r = await doFetch();
      if (r.status === 401) { await token(true); r = await doFetch(); } // AS: un solo rinfresco + riprova
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) {
        // AT: «Sessione scaduta» solo se la sessione risulta davvero non valida lato Auth;
        // con sessione valida è un rifiuto del server: messaggio distinto, niente logout inutile.
        if (!await sessionValid()) return { ok: false, error: SESSION_MSG };
        return { ok: false, error: 'Il server ha rifiutato la richiesta (401) pur con la sessione attiva: riprova tra poco; se resta, segnalalo a Davide.' };
      }
      if (!r.ok && !(j && j.error)) return { ok: false, error: 'Il server ha risposto con un errore (' + r.status + '): riprova tra poco.' };
      if (j && typeof j.error === 'string' && /unauthorized/i.test(j.error) && !await sessionValid()) j.error = SESSION_MSG;
      return j;
    } catch (e) {
      return { ok: false, error: (e && e.name === 'AbortError') ? 'Il server non risponde: controlla la connessione e riprova.' : 'Connessione non disponibile: riprova tra poco.' };
    } finally { if (timer) clearTimeout(timer); }
  }
  const testText = st => {
    if (!st.last_test_at) return '';
    const when = new Date(st.last_test_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return st.last_test_ok ? `Ultima prova: riuscita (${when}).` : `Ultima prova: non riuscita (${when}) — premi "Prova connessione".`;
  };

  let lastEl = null, returnDone = false;
  function readReturn() {
    // Il codice lo salva lo script in testa a index.html (prima di Supabase e del router); ripiego sull'URL.
    try { const r = JSON.parse(sessionStorage.getItem('ai_or_ret') || 'null'); if (r && r.code && Date.now() - (r.t || 0) < 1800000) return r; } catch (e) { /* noop */ }
    try {
      const h = location.href, c = h.match(/[?&]code=([^&#?]+)/);
      if (c && /[?&]ai_connect=openrouter/.test(h)) { const s = h.match(/[?&]state=([^&#?]+)/); return { code: decodeURIComponent(c[1]), state: s ? decodeURIComponent(s[1]) : '' }; }
    } catch (e) { /* noop */ }
    return null;
  }
  async function handleReturn() {
    if (returnDone) return;
    const r = readReturn(); if (!r) return;
    returnDone = true;
    try { sessionStorage.removeItem('ai_or_ret'); sessionStorage.removeItem('ai_or_pend'); } catch (e) { /* noop */ }
    try { if (/[?&]code=/.test(location.search)) history.replaceState({}, '', location.pathname + location.hash); } catch (e) { /* noop */ }
    toast('Completo il collegamento della tua AI…');
    for (let i = 0; i < 60; i++) { const D = window.DC || {}; if (D.sb && D.me) break; await new Promise(res => setTimeout(res, 500)); }
    let j = await callAi({ action: 'oauth_callback', code: r.code, state: r.state || '' });
    if (j && !j.ok && /server non risponde|Connessione non disponibile/.test(j.error || '')) j = await callAi({ action: 'oauth_callback', code: r.code, state: r.state || '' });
    if (j && j.ok) {
      toast(`AI collegata · ${modelLabel(j.model)}. Ora le funzioni AI usano il tuo account.`);
      try { window.dispatchEvent(new CustomEvent('ai-connected', { detail: { provider: j.provider, model: j.model } })); } catch (e) { /* noop */ }
    } else toast((j && j.error) || 'Collegamento non completato: riprova da Aspetto → La tua AI.');
    if (lastEl) mount(lastEl);
  }

  async function mount(el) {
    if (!el) return;
    lastEl = el;
    const D = window.DC || {}; if (!D.sb || !D.me) { el.innerHTML = ''; return; }
    handleReturn();
    el.innerHTML = '<p class="note">Carico…</p>';
    const r = await D.sb.rpc('ai_my_connection');
    if (r.error || !r.data) { el.innerHTML = '<p class="note">La sezione si attiva tra poco.</p>'; return; }
    const st = r.data, ad = st.addon || {};
    const incl = st.free ? 'Per il tuo account è gratuita.' : st.byok_ok ? 'Inclusa nel tuo piano.' : '';
    if (!st.byok_ok) {
      el.innerHTML = `<p class="note">Collega la tua intelligenza artificiale e fai lavorare l'app con la tua AI: assistente del coach, Coach AI in chat, automazioni e generazioni useranno la tua AI. Il pulsante di ogni AI ti porta dentro l'account ufficiale di quel provider.</p>
        <p class="note">Nel tuo piano non è ancora inclusa. Add-on: <b>${eur(ad.price_month)}/mese</b> (${eur(ad.price_year)}/anno)${st.role === 'pro' ? ', oppure inclusa da Pro in su' : ', oppure inclusa nel piano Plus'}.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-bk="addon-on">Attiva l'add-on</button>${st.role === 'pro' ? '<a class="btn ghost" href="#abbonamento">Vedi i piani</a>' : ''}</div>
        <p class="note" style="margin-top:8px">I pagamenti online non sono ancora attivi: l'attivazione a pagamento te la conferma Davide. Con la tua AI, i dati delle richieste vanno al provider che scegli, secondo i suoi termini; in chat le etichette Coach AI restano.</p>`;
      el.querySelector('[data-bk="addon-on"]').onclick = async () => {
        const q = await D.sb.rpc('byok_addon_set', { p_active: true, p_period: 'month' });
        if (q.error) return toast(cleanErr(q.error));
        toast('Add-on attivo: ora collega la tua AI'); mount(el);
      };
      return;
    }
    const orConnected = st.connected && st.provider === 'openrouter';
    const orOauth = orConnected && st.auth_method === 'oauth';
    const curFam = orConnected ? famOfModel(st.model) : null;
    const keyPanel = f => {
      const P = PROV[f.direct], isCur = st.connected && st.provider === f.direct;
      return `<div data-keypanel="${f.id}" hidden style="border-top:1px solid var(--line,#ddd);margin-top:10px;padding-top:10px">
        <p class="note">${esc(P.cond)}</p>
        <ol class="note" style="margin:4px 0 4px 18px;padding:0">${P.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${P.keyUrl ? `<a class="btn ghost" href="${P.keyUrl}" target="_blank" rel="noopener">${esc(P.consoleName)}</a>` : ''}
        ${f.direct === 'custom' ? `<label>URL base (https)<input data-k="base" type="url" placeholder="https://api.esempio.com/v1" value="${esc(isCur ? (st.base_url || '') : '')}"></label>` : ''}
        ${P.models.length ? `<label>Modello<select data-k="modelsel">${P.models.map(([id, lb]) => `<option value="${id}" ${isCur && st.model === id ? 'selected' : ''}>${esc(lb)}</option>`).join('')}<option value="">Altro (scrivi sotto)</option></select></label>` : ''}
        <label>${P.models.length ? 'oppure scrivi il modello' : 'Modello'}<input data-k="model" type="text" maxlength="120" value="${esc(isCur ? (st.model || '') : '')}" placeholder="nome esatto del modello"></label>
        <label>Chiave API<input data-k="key" type="password" autocomplete="off" placeholder="${isCur ? '••••' + esc(st.key_last4 || '') + ' (lascia vuoto per tenere quella attuale)' : 'incolla la tua chiave API'}"></label>
        <p class="note">Puoi premere "Prova connessione" prima di salvare: la chiave viene provata dal server senza essere salvata.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <button class="btn" data-bk="key-save" data-fam="${f.id}">Salva connessione</button>
          <button class="btn ghost" data-bk="key-test" data-fam="${f.id}">Prova connessione</button>
        </div>
      </div>`;
    };
    const famCard = f => {
      const isCur = orConnected && curFam && curFam.id === f.id;
      const directCur = st.connected && st.provider === f.direct;
      const P = PROV[f.direct];
      const altre = f.id === 'altre';
      return `<div data-famcard="${f.id}" style="border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:10px 0">
        <h4 style="margin:0 0 4px">${esc(f.name)}${isCur || directCur ? ' · <span style="color:var(--ok,#2a7)">Collegata</span>' : ''}</h4>
        <p class="note" style="margin:0 0 8px">${esc(f.desc)}</p>
        ${directCur ? `<p class="note">Collegata con il tuo account ${esc(f.name)} · ${esc(modelLabel(st.model) || st.model || '')} · chiave ••••${esc(st.key_last4 || '')}. ${esc(testText(st))}</p>` : isCur ? `<p class="note">Collegata tramite OpenRouter · ${esc(modelLabel(st.model))} · chiave ••••${esc(st.key_last4 || '')}. ${esc(testText(st))}</p>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${altre ? `<button class="btn" data-bk="connect" data-fam="${f.id}">Collega con OpenRouter (un click)</button>
          <button type="button" class="btn ghost" data-bk="key-toggle" data-fam="${f.id}">Endpoint tuo con chiave</button>`
          : `<button class="btn" data-bk="connect" data-fam="${f.id}">${isCur ? 'Ricollega il tuo account' : 'Accedi con il tuo account'}</button>
          <button type="button" class="btn ghost" data-bk="key-toggle" data-fam="${f.id}">${directCur ? 'Gestisci connessione' : 'Ho una chiave del provider'}</button>`}
          ${isCur || directCur ? `<button class="btn ghost" data-bk="${isCur ? 'or-test' : 'key-test'}" data-fam="${f.id}">Prova connessione</button>` : ''}
        </div>
        <div data-status="${f.id}" role="alert" style="margin-top:6px"></div>
        ${keyPanel(f)}
      </div>`;
    };
    el.innerHTML = `
      <p class="note">Scegli la tua AI e tocca «Accedi con il tuo account»: entri (o ti registri) con Google, GitHub o email sul tuo account OpenRouter, autorizzi Meridian e torni qui già collegato. Nessuna chiave da copiare. Con lo stesso account usi Claude, GPT, Gemini e Grok,; i consumi si pagano con i crediti del tuo account. Se il conto OpenRouter è a zero l'app passa da sola a un modello gratuito (50 richieste al giorno), quindi puoi iniziare senza spendere nulla. ${esc(incl)}</p>
      <div style="border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:10px 0"><h4 style="margin:0 0 6px">Letteratura scientifica collegata</h4><p class="note">Ogni risposta sostanziale su nutrizione, allenamento, clinica e performance recupera al momento della richiesta articoli pertinenti da <b>PubMed</b> ed <b>Europe PMC</b>, privilegiando linee guida, revisioni sistematiche, meta-analisi e RCT recenti. L'AI triangola fonti con citazioni [S#], journal, data, PMID/DOI, dati del cliente e il tuo metodo/stile impostato in La mia AI. Alle banche dati vanno solo concetti generici: mai nomi, trascrizioni o dati clinici del cliente.</p></div>
      ${FAM.map(famCard).join('')}
      ${orConnected ? `<div style="border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:10px 0">
        <h4 style="margin:0 0 6px">Modello</h4>
        <p class="note">Il modello si cambia qui, senza ricollegare l'account.</p>
        <label>Modello<select data-bk="ormodel">${FAM.map(f => `<optgroup label="${esc(f.name)}">${f.models.map(([id, lb]) => `<option value="${id}" ${id === st.model ? 'selected' : ''}>${esc(lb)}</option>`).join('')}</optgroup>`).join('')}${curFam ? '' : `<option value="${esc(st.model || '')}" selected>${esc(st.model || '')}</option>`}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn ghost" data-bk="or-save-model">Cambia modello</button></div>
        <div data-status="model" role="alert" style="margin-top:6px"></div>
      </div>` : ''}
      <div style="border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:10px 0">
        <h4 style="margin:0 0 6px">Paga solo il tuo account OpenAI, Anthropic o Google</h4>
        <p class="note">Se hai già un account API con OpenAI, Anthropic o Google, aprilo nelle integrazioni di OpenRouter e collegalo lì una volta sola. Da quel momento le richieste di Meridian le paga direttamente il tuo provider, e OpenRouter non aggiunge costi fino a 25.000 $ di consumo al mese. L'abbonamento chat (ChatGPT Plus, Claude Pro, Google AI) non vale qui: lo decidono i provider.</p>
        <a class="btn ghost" href="https://openrouter.ai/settings/integrations" target="_blank" rel="noopener">Apri le integrazioni OpenRouter</a>
      </div>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-bk="enabled" ${st.enabled ? 'checked' : ''} ${st.connected ? '' : 'disabled'}> Usa la mia AI</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        ${st.connected ? '<button class="btn ghost" data-bk="remove">Scollega</button>' : ''}
        ${ad.active && !st.free ? '<button class="btn ghost" data-bk="addon-off">Disattiva add-on</button>' : ''}
      </div>
      <div class="ch-err" data-bk="err" role="alert"></div>
      <p class="note" style="margin-top:8px">Perché OpenRouter: oggi Anthropic, OpenAI, Google e xAI non permettono a un'app qualsiasi di collegarsi con il tuo account o con l'abbonamento chat (Claude Pro/Max, ChatGPT Plus/Pro, Google AI, Grok/X); OpenRouter sì, e porta i loro modelli ufficiali. Se preferisci, puoi ancora usare una chiave del provider con «Ho una chiave del provider». Con la tua AI, i dati delle richieste vanno al provider che scegli, secondo i suoi termini; in chat le etichette Coach AI restano. Se la chiave non funziona o finisce la quota, l'app te lo segnala e usa la sua AI solo se il tuo piano la include.</p>`;
    const $ = s => el.querySelector(`[data-bk="${s}"]`);
    const err = m => { $('err').textContent = m || ''; };
    const setStatus = (famId, html) => {
      const box = el.querySelector(`[data-status="${famId}"]`); if (!box) return;
      box.innerHTML = html || '';
      if (html) { try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* noop */ } }
    };
    const statusErr = (famId, msg) => setStatus(famId, `<p class="note" style="color:var(--bad,#c0392b)">${esc(msg)} <button type="button" class="btn ghost" data-bk="connect" data-fam="${famId}">Riprova</button></p>`);
    let connecting = false;
    const startOauth = async (famId, btn) => {
      if (connecting) return;
      const f = FAM.find(x => x.id === famId); if (!f) return;
      connecting = true;
      el.querySelectorAll('[data-bk="connect"]').forEach(b => { b.disabled = true; });
      if (btn) btn.textContent = 'Apro la pagina di autorizzazione…';
      setStatus(famId, '<p class="note">Apro la pagina di autorizzazione: un attimo…</p>');
      try { sessionStorage.setItem('ai_or_pend', String(Date.now())); } catch (e) { /* noop */ }
      const j = await callAi({ action: 'oauth_start', provider: 'openrouter', model: f.def, return_url: location.origin + location.pathname });
      if (j && j.ok && j.url) {
        setStatus(famId, '<p class="note">Ti porto alla pagina di autorizzazione…</p>');
        location.assign(j.url);
        return;
      }
      connecting = false;
      el.querySelectorAll('[data-bk="connect"]').forEach(b => { b.disabled = false; if (b === btn) b.textContent = 'Accedi con il tuo account'; });
      statusErr(famId, (j && j.error) || 'Collegamento non avviato: riprova tra poco.');
    };
    const runTest = async (famId, btn, payload) => {
      btn.disabled = true; const old = btn.textContent; btn.textContent = 'Provo…';
      setStatus(famId, '<p class="note">Provo la connessione…</p>');
      const j = await callAi(payload);
      if (j.ok) { setStatus(famId, `<p class="note">Connessione riuscita · ${esc(modelLabel(j.model) || j.model || '')} (${j.ms} ms)${j.candidate ? ' — ora premi Salva connessione' : ''}</p>`); }
      else statusErr(famId, j.error || 'Prova non riuscita: riprova tra poco.');
      btn.disabled = false; btn.textContent = old;
    };
    const keyVals = famId => {
      const panel = el.querySelector(`[data-keypanel="${famId}"]`);
      const g = k => panel ? panel.querySelector(`[data-k="${k}"]`) : null;
      const sel = g('modelsel'), mod = g('model');
      return { panel, model: ((mod && mod.value.trim()) || (sel && sel.value) || ''), key: g('key') ? g('key').value.trim() : '', base: g('base') ? g('base').value.trim() : '', keyEl: g('key') };
    };
    // Delegazione: gli handler sopravvivono a ogni ridisegno interno della sezione.
    el.onclick = async e => {
      const b = e.target.closest('[data-bk]'); if (!b || b.disabled) return;
      const act = b.dataset.bk, famId = b.dataset.fam || '';
      if (act === 'connect') return startOauth(famId, b);
      if (act === 'provider-open') {
        const panel = el.querySelector(`[data-keypanel="${famId}"]`);
        if (panel) panel.hidden = false;
        setStatus(famId, '<p class="note">Ti ho aperto la console ufficiale del provider in una nuova scheda: accedi con il tuo account, crea la chiave seguendo i passi qui sotto e incollala qui.</p>');
        return;
      }
      if (act === 'key-toggle') {
        const panel = el.querySelector(`[data-keypanel="${famId}"]`);
        if (panel) { panel.hidden = !panel.hidden; if (!panel.hidden) { try { panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (x) { /* noop */ } } }
        return;
      }
      if (act === 'key-save') {
        const f = FAM.find(x => x.id === famId); const v = keyVals(famId);
        const q = await D.sb.rpc('ai_save_connection', { p_provider: f.direct, p_model: v.model, p_base_url: v.base, p_key: v.key });
        if (v.keyEl) v.keyEl.value = '';
        if (q.error) return statusErr(famId, cleanErr(q.error));
        toast('Connessione salvata'); mount(el); return;
      }
      if (act === 'key-test') {
        const f = FAM.find(x => x.id === famId); const v = keyVals(famId);
        const savedSame = st.connected && f.direct === st.provider && v.model === (st.model || '') && !v.key;
        return runTest(famId, b, savedSame ? { action: 'test' } : { action: 'test_candidate', provider: f.direct, model: v.model, base_url: v.base, key: v.key });
      }
      if (act === 'or-test') return runTest(curFam ? curFam.id : 'claude', b, { action: 'test' });
      if (act === 'or-save-model') {
        const q = await D.sb.rpc('ai_save_connection', { p_provider: 'openrouter', p_model: $('ormodel').value, p_base_url: '', p_key: '' });
        if (q.error) return setStatus('model', `<p class="note" style="color:var(--bad,#c0392b)">${esc(cleanErr(q.error))}</p>`);
        toast('Modello aggiornato'); mount(el); return;
      }
      if (act === 'remove') {
        const extra = orOauth ? ' La chiave creata con un click resta nel tuo account OpenRouter finché non la elimini da OpenRouter → Impostazioni → Chiavi API.' : '';
        if (!await ask('Scollegare la tua AI?', 'La chiave verrà cancellata dal server di questa app e l\'app tornerà a usare la sua AI (se il piano la include).' + extra, 'Scollega')) return;
        const q = await D.sb.rpc('ai_delete_connection');
        if (q.error) return err(cleanErr(q.error));
        toast('AI scollegata'); mount(el); return;
      }
      if (act === 'addon-off') {
        if (!await ask('Disattivare l\'add-on?', 'Collega la tua AI smetterà di funzionare finché non lo riattivi o passi a un piano che lo include. La connessione salvata resta.', 'Disattiva')) return;
        const q = await D.sb.rpc('byok_addon_set', { p_active: false, p_period: 'month' });
        if (q.error) return err(cleanErr(q.error));
        toast('Add-on disattivato'); mount(el); return;
      }
    };
    el.onchange = async e => {
      const t = e.target;
      if (t.matches('[data-k="modelsel"]')) {
        const panel = t.closest('[data-keypanel]'); const mod = panel && panel.querySelector('[data-k="model"]');
        if (mod && t.value) mod.value = t.value;
        return;
      }
      if (t.matches('[data-bk="enabled"]')) {
        const q = await D.sb.rpc('ai_set_enabled', { p_enabled: t.checked });
        if (q.error) { t.checked = !t.checked; return err(cleanErr(q.error)); }
        toast(t.checked ? 'Ora l\'app usa la tua AI' : 'Torno all\'AI dell\'app');
      }
    };
  }
  window.BYOK = { mount };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', handleReturn); else handleReturn();
  window.addEventListener('dc-auth', () => { returnDone = returnDone && !readReturn(); handleReturn(); });
})();
