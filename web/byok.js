// "Collega la tua AI" (BYOK): sezione impostazioni per professionisti e clienti.
// Percorso principale: "Collega con un click" (OpenRouter, OAuth PKCE lato server):
// l'utente autorizza sul sito OpenRouter e torna in app collegato, senza maneggiare chiavi.
// Percorso secondario: chiave manuale guidata per i provider diretti.
// La chiave API va solo al server (Vault): qui non resta mai, non finisce in localStorage
// e dopo il salvataggio si vedono solo le ultime 4 cifre.
(function () {
  const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
  const COND = 'Questo provider non consente il collegamento con un click: richiede un piano API a pagamento del provider, separato dall\'abbonamento chat. È una condizione del provider, non un limite di questa app.';
  const PROV = {
    openrouter: {
      name: 'OpenRouter', oneClick: true,
      families: [
        ['Claude (Anthropic)', ['anthropic/claude-sonnet-4.6', 'anthropic/claude-opus-4.7', 'anthropic/claude-sonnet-4.5']],
        ['GPT (OpenAI)', ['openai/gpt-5.2', 'openai/gpt-5.5', 'openai/gpt-5.4']],
        ['Gemini (Google)', ['google/gemini-3.5-flash', 'google/gemini-3.1-pro-preview', 'google/gemini-2.5-flash']],
        ['Grok (xAI)', ['x-ai/grok-4.7', 'x-ai/grok-4.3']]
      ],
      models: ['anthropic/claude-sonnet-4.6', 'anthropic/claude-opus-4.7', 'anthropic/claude-sonnet-4.5', 'openai/gpt-5.2', 'openai/gpt-5.5', 'openai/gpt-5.4', 'google/gemini-3.5-flash', 'google/gemini-3.1-pro-preview', 'google/gemini-2.5-flash', 'x-ai/grok-4.7', 'x-ai/grok-4.3'],
      keyUrl: 'https://openrouter.ai/settings/keys', keyName: 'OpenRouter · Chiavi API'
    },
    anthropic: {
      name: 'Anthropic Claude', models: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-5'],
      keyUrl: 'https://platform.claude.com/settings/keys', keyName: 'Claude Console · API keys', consoleName: 'Apri Claude Console',
      cond: COND + ' L\'abbonamento Claude (Pro/Max) da solo non abilita l\'API per app terze: serve un account Claude Console con crediti API e una chiave.',
      steps: ['Apri Claude Console e vai in API keys.', 'Crea una chiave (aggiungi crediti API se la Console li richiede: sono separati dall\'abbonamento chat).', 'Incolla la chiave qui sotto e premi "Prova connessione".'],
      altFamily: 'Claude (Anthropic)', altModel: 'anthropic/claude-sonnet-4.6'
    },
    openai: {
      name: 'OpenAI ChatGPT', models: ['gpt-5-mini', 'gpt-5', 'gpt-4.1', 'gpt-4o', 'gpt-4o-mini'],
      keyUrl: 'https://platform.openai.com/api-keys', keyName: 'Platform OpenAI · API keys', consoleName: 'Apri Platform OpenAI',
      cond: COND + ' ChatGPT Plus/Pro da solo non abilita l\'API per questa app: l\'API OpenAI ha fatturazione separata. Il collegamento con il piano ChatGPT ("Sign in with ChatGPT") è riservato ad app partner approvate da OpenAI; questa app non è tra i partner approvati.',
      steps: ['Apri Platform OpenAI e vai in API keys.', 'Crea una chiave segreta (aggiungi crediti API se richiesti: sono separati dall\'abbonamento ChatGPT).', 'Incolla la chiave qui sotto e premi "Prova connessione".'],
      altFamily: 'GPT (OpenAI)', altModel: 'openai/gpt-5.2'
    },
    gemini: {
      name: 'Google Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-flash-latest'],
      keyUrl: 'https://aistudio.google.com/apikey', keyName: 'Google AI Studio · API keys', consoleName: 'Apri Google AI Studio',
      cond: COND + ' L\'abbonamento Google AI/Gemini chat da solo non abilita l\'API per app terze: Google richiede un progetto con accesso API Gemini (chiave AI Studio o fatturazione API).',
      steps: ['Apri Google AI Studio e vai in API keys.', 'Crea una chiave API per il tuo progetto.', 'Incolla la chiave qui sotto e premi "Prova connessione".'],
      altFamily: 'Gemini (Google)', altModel: 'google/gemini-3.5-flash'
    },
    xai: {
      name: 'Grok (xAI)', models: ['grok-4.3', 'grok-4.7', 'grok-4.20-0309-non-reasoning', 'grok-4.20-0309-reasoning'],
      keyUrl: 'https://console.x.ai', keyName: 'Console xAI', consoleName: 'Apri Console xAI',
      cond: COND + ' L\'abbonamento Grok/X da solo non include crediti API: servono crediti API nella console xAI.',
      steps: ['Apri la Console xAI e vai in API Keys.', 'Crea una chiave (aggiungi crediti API se richiesti).', 'Incolla la chiave qui sotto e premi "Prova connessione".'],
      altFamily: 'Grok (xAI)', altModel: 'x-ai/grok-4.7'
    },
    custom: {
      name: 'Altro (compatibile OpenAI)', models: [], keyUrl: '', keyName: '', consoleName: '',
      cond: 'Per un endpoint personalizzato il collegamento è con chiave: è l\'endpoint stesso a richiederla, secondo le sue condizioni.',
      steps: ['Indica URL base https e modello del tuo endpoint.', 'Incolla la chiave dell\'endpoint qui sotto.', 'Premi "Prova connessione".'],
      altFamily: '', altModel: ''
    }
  };
  const DIRECT = ['anthropic', 'openai', 'gemini', 'xai', 'custom'];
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
  async function token() { const D = window.DC || {}; const s = D.sb ? await D.sb.auth.getSession() : null; return (s && s.data && s.data.session && s.data.session.access_token) || ''; }
  async function callAi(payload) {
    const r = await fetch(SB + '/functions/v1/ai', { method: 'POST', headers: { 'content-type': 'application/json', apikey: window.SUPABASE_ANON || '', authorization: 'Bearer ' + await token() }, body: JSON.stringify(payload) });
    return r.json().catch(() => ({}));
  }
  const orOptions = sel => PROV.openrouter.families.map(([fam, ms]) => `<optgroup label="${esc(fam)}">${ms.map(m => `<option value="${m}" ${m === sel ? 'selected' : ''}>${m}</option>`).join('')}</optgroup>`).join('');
  const testText = st => {
    if (!st.last_test_at) return '';
    const when = new Date(st.last_test_at).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return st.last_test_ok ? `Ultima prova: riuscita (${when}).` : `Ultima prova: non riuscita (${when}) — premi "Prova connessione".`;
  };

  let lastEl = null, returnDone = false;
  async function handleReturn() {
    if (returnDone) return;
    let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    if (q.get('ai_connect') !== 'openrouter' || !q.get('code')) return;
    returnDone = true;
    const code = q.get('code'), state = q.get('state') || '';
    try { history.replaceState({}, '', location.pathname + location.hash); } catch (e) { /* noop */ }
    for (let i = 0; i < 20; i++) { const D = window.DC || {}; if (D.sb && D.me) break; await new Promise(r => setTimeout(r, 500)); }
    const j = await callAi({ action: 'oauth_callback', code, state }).catch(() => ({}));
    if (j && j.ok) toast(`OpenRouter collegato con un click · ${j.model} — lo trovi in Aspetto → La tua AI.`);
    else toast((j && j.error) || 'Collegamento OpenRouter non completato: riprova da Aspetto → La tua AI.');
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
      el.innerHTML = `<p class="note">Collega la tua intelligenza artificiale e fai lavorare l'app con la tua AI: assistente del coach, Coach AI in chat, automazioni e generazioni useranno la tua AI. Con OpenRouter il collegamento è con un click, senza chiavi da cercare.</p>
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
    const curDirect = DIRECT.includes(st.provider) ? st.provider : 'anthropic';
    el.innerHTML = `
      <p class="note">Collega la tua intelligenza artificiale: quando "Usa la mia AI" è attivo, assistente del coach, Coach AI in chat, automazioni e generazioni usano la tua AI e il tuo modello. ${esc(incl)}</p>
      <div style="border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:10px 0">
        <h4 style="margin:0 0 6px">Collega con un click — OpenRouter</h4>
        ${orConnected ? `
        <p class="note"><b>Collegato${orOauth ? ' con un click' : ''}</b> · OpenRouter · ${esc(st.model || '')} · chiave ••••${esc(st.key_last4 || '')}. ${esc(testText(st))}</p>
        <label>Modello<select data-bk="ormodel">${orOptions(st.model || '')}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <button class="btn ghost" data-bk="or-save-model">Cambia modello</button>
          <button class="btn ghost" data-bk="or-test">Prova connessione</button>
          <button class="btn ghost" data-bk="or-reconnect">Ricollega con un click</button>
        </div>` : `
        <p class="note">Claude, GPT, Gemini e Grok con un solo account OpenRouter: premi il pulsante, autorizza sul sito OpenRouter e torni qui già collegato. Non devi cercare né incollare chiavi: la chiave viene creata e custodita lato server in automatico.</p>
        <label>Modello<select data-bk="ormodel">${orOptions('anthropic/claude-sonnet-4.6')}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <button class="btn" data-bk="or-connect">Collega con un click</button>
        </div>
        <p class="note">Serve un account OpenRouter con crediti per i modelli a pagamento: l'autorizzazione avviene sul loro sito, secondo i loro termini.</p>`}
      </div>
      <div style="border:1px solid var(--line,#ddd);border-radius:12px;padding:12px;margin:10px 0">
        <h4 style="margin:0 0 6px">Collega con chiave — provider diretti</h4>
        <label>Provider<select data-bk="prov">${DIRECT.map(k => `<option value="${k}" ${k === curDirect ? 'selected' : ''}>${PROV[k].name}</option>`).join('')}</select></label>
        <div data-bk="cond"></div>
        <div data-bk="basewrap" ${curDirect === 'custom' ? '' : 'hidden'}><label>URL base (https)<input data-bk="base" type="url" placeholder="https://api.esempio.com/v1" value="${esc(st.base_url || '')}"></label></div>
        <label>Modello<select data-bk="modelsel"></select></label>
        <label>oppure scrivi il modello<input data-bk="model" type="text" maxlength="120" value="${esc(DIRECT.includes(st.provider) ? (st.model || '') : '')}" placeholder="nome esatto del modello"></label>
        <label>Chiave API<input data-bk="key" type="password" autocomplete="off" placeholder="${st.connected && DIRECT.includes(st.provider) ? '••••' + esc(st.key_last4 || '') + ' (lascia vuoto per tenere quella attuale)' : 'incolla la tua chiave API'}"></label>
        <p class="note">Puoi premere "Prova connessione" prima di salvare: la chiave viene provata dal server senza essere salvata.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <button class="btn" data-bk="save">Salva connessione</button>
          <button class="btn ghost" data-bk="test">Prova connessione</button>
        </div>
      </div>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-bk="enabled" ${st.enabled ? 'checked' : ''} ${st.connected ? '' : 'disabled'}> Usa la mia AI</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        ${st.connected ? '<button class="btn ghost" data-bk="remove">Scollega</button>' : ''}
        ${ad.active && !st.free ? '<button class="btn ghost" data-bk="addon-off">Disattiva add-on</button>' : ''}
      </div>
      <div class="ch-err" data-bk="err" role="alert"></div>
      <p class="note" style="margin-top:8px">La chiave è custodita cifrata lato server e non torna mai in questa pagina: qui vedi solo le ultime 4 cifre. Con la tua AI, i dati delle richieste vanno al provider che scegli, secondo i suoi termini; in chat le etichette Coach AI restano. Se la chiave non funziona o finisce la quota, l'app te lo segnala e usa la sua AI solo se il tuo piano la include.</p>`;
    const $ = s => el.querySelector(`[data-bk="${s}"]`);
    const err = m => { $('err').textContent = m || ''; };
    const startOauth = async (model, btn) => {
      err(''); if (btn) { btn.disabled = true; btn.textContent = 'Apro OpenRouter…'; }
      const j = await callAi({ action: 'oauth_start', provider: 'openrouter', model, return_url: location.origin + location.pathname }).catch(() => ({}));
      if (j && j.ok && j.url) { location.href = j.url; return; }
      err((j && j.error) || 'Collegamento non avviato: riprova tra poco.');
      if (btn) { btn.disabled = false; btn.textContent = 'Collega con un click'; }
    };
    const orBtn = $('or-connect') || $('or-reconnect');
    if (orBtn) orBtn.onclick = () => startOauth($('ormodel').value, orBtn);
    const orSave = $('or-save-model');
    if (orSave) orSave.onclick = async () => {
      const q = await D.sb.rpc('ai_save_connection', { p_provider: 'openrouter', p_model: $('ormodel').value, p_base_url: '', p_key: '' });
      if (q.error) return err(cleanErr(q.error));
      toast('Modello aggiornato'); mount(el);
    };
    const runTest = async (btn, payload) => {
      err(''); btn.disabled = true; const old = btn.textContent; btn.textContent = 'Provo…';
      try {
        const j = await callAi(payload);
        if (j.ok) toast(`Connessione riuscita: ${PROV[j.provider] ? PROV[j.provider].name : j.provider} · ${j.model} (${j.ms} ms)${j.candidate ? ' — ora premi Salva connessione' : ''}`);
        else err(j.error || 'Prova non riuscita: riprova tra poco.');
      } catch (e) { err('Prova non riuscita: connessione non disponibile, riprova tra poco.'); }
      btn.disabled = false; btn.textContent = old;
    };
    const orTest = $('or-test');
    if (orTest) orTest.onclick = () => runTest(orTest, { action: 'test' });
    const fillCond = () => {
      const p = $('prov').value, P = PROV[p];
      $('cond').innerHTML = `<p class="note">${esc(P.cond)}</p>
        <ol class="note" style="margin:4px 0 4px 18px;padding:0">${P.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0">
          ${P.keyUrl ? `<a class="btn ghost" href="${P.keyUrl}" target="_blank" rel="noopener">${esc(P.consoleName)}</a>` : ''}
          ${P.altModel ? `<button class="btn ghost" data-bk="alt-oneclick">Usa ${esc(P.altFamily)} con un click (OpenRouter)</button>` : ''}
        </div>`;
      const alt = $('cond').querySelector('[data-bk="alt-oneclick"]');
      if (alt) alt.onclick = () => startOauth(P.altModel, alt);
    };
    const fillModels = () => {
      const p = $('prov').value, ms = PROV[p].models;
      $('basewrap').hidden = p !== 'custom';
      $('modelsel').innerHTML = ms.map(m => `<option value="${m}">${m}</option>`).join('') + '<option value="">Altro (scrivi sotto)</option>';
      $('modelsel').value = ms.includes($('model').value) ? $('model').value : (ms[0] || '');
      if (ms.length && !$('model').value) $('model').value = ms[0];
      fillCond();
    };
    $('prov').onchange = () => { $('model').value = ''; fillModels(); };
    $('modelsel').onchange = () => { if ($('modelsel').value) $('model').value = $('modelsel').value; };
    fillModels();
    $('save').onclick = async () => {
      err('');
      const q = await D.sb.rpc('ai_save_connection', { p_provider: $('prov').value, p_model: $('model').value.trim() || $('modelsel').value, p_base_url: $('base') ? $('base').value.trim() : '', p_key: $('key').value.trim() });
      $('key').value = '';
      if (q.error) return err(cleanErr(q.error));
      toast('Connessione salvata'); mount(el);
    };
    $('enabled').onchange = async () => {
      const q = await D.sb.rpc('ai_set_enabled', { p_enabled: $('enabled').checked });
      if (q.error) { $('enabled').checked = !$('enabled').checked; return err(cleanErr(q.error)); }
      toast($('enabled').checked ? 'Ora l\'app usa la tua AI' : 'Torno all\'AI dell\'app');
    };
    const testBtn = $('test');
    if (testBtn) testBtn.onclick = () => {
      const prov = $('prov').value, model = $('model').value.trim() || $('modelsel').value, key = $('key').value.trim();
      const savedSame = st.connected && prov === st.provider && model === (st.model || '') && !key;
      runTest(testBtn, savedSame ? { action: 'test' } : { action: 'test_candidate', provider: prov, model, base_url: $('base') ? $('base').value.trim() : '', key });
    };
    const rm = $('remove');
    if (rm) rm.onclick = async () => {
      const extra = orOauth ? ' La chiave creata con un click resta nel tuo account OpenRouter finché non la elimini da OpenRouter → Impostazioni → Chiavi API.' : '';
      if (!await ask('Scollegare la tua AI?', 'La chiave verrà cancellata dal server di questa app e l\'app tornerà a usare la sua AI (se il piano la include).' + extra, 'Scollega')) return;
      const q = await D.sb.rpc('ai_delete_connection');
      if (q.error) return err(cleanErr(q.error));
      toast('AI scollegata'); mount(el);
    };
    const off = $('addon-off');
    if (off) off.onclick = async () => {
      if (!await ask('Disattivare l\'add-on?', 'Collega la tua AI smetterà di funzionare finché non lo riattivi o passi a un piano che lo include. La connessione salvata resta.', 'Disattiva')) return;
      const q = await D.sb.rpc('byok_addon_set', { p_active: false, p_period: 'month' });
      if (q.error) return err(cleanErr(q.error));
      toast('Add-on disattivato'); mount(el);
    };
  }
  window.BYOK = { mount };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', handleReturn); else handleReturn();
})();
