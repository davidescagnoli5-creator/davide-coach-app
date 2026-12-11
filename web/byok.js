// "Collega la tua AI" (BYOK): sezione impostazioni per professionisti e clienti.
// La chiave API va solo al server (RPC ai_save_connection -> Supabase Vault): qui non resta mai,
// non finisce in localStorage e dopo il salvataggio si vedono solo le ultime 4 cifre.
(function () {
  const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
  const PROV = {
    anthropic: { name: 'Anthropic Claude', models: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-opus-4-5'], keyUrl: 'https://console.anthropic.com/settings/keys', keyName: 'Console Anthropic' },
    openai: { name: 'OpenAI ChatGPT', models: ['gpt-5-mini', 'gpt-5', 'gpt-4.1', 'gpt-4o', 'gpt-4o-mini'], keyUrl: 'https://platform.openai.com/api-keys', keyName: 'Platform OpenAI' },
    gemini: { name: 'Google Gemini', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-flash-latest'], keyUrl: 'https://aistudio.google.com/apikey', keyName: 'Google AI Studio' },
    xai: { name: 'Grok (xAI)', models: ['grok-4.3', 'grok-4.7', 'grok-4.20-0309-non-reasoning', 'grok-4.20-0309-reasoning'], keyUrl: 'https://console.x.ai', keyName: 'Console xAI' },
    custom: { name: 'Altro (compatibile OpenAI)', models: [], keyUrl: '', keyName: '' }
  };
  const eur = n => (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 4200); };
  const cleanErr = e => {
    const m = String((e && e.message) || e || '');
    if (m.includes('BYOK_NON_INCLUSO')) return 'Collega la tua AI non è incluso nel tuo piano: attivalo qui sotto o passa a un piano superiore.';
    return m.replace(/^.*?:\s*/, '').slice(0, 220) || 'Qualcosa non ha funzionato, riprova.';
  };
  function ask(title, body, yes) { // conferma interna (mai confirm() del browser)
    return new Promise(ok => {
      const o = document.createElement('div'); o.className = 'ovl';
      o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p>${esc(body)}</p><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn ghost" data-a="no">Annulla</button><button class="btn" data-a="si">${esc(yes)}</button></div></div>`;
      document.body.appendChild(o);
      o.onclick = e => { const b = e.target.closest('[data-a]'); if (!b && e.target !== o) return; o.remove(); ok(!!b && b.dataset.a === 'si'); };
    });
  }
  async function token() { const D = window.DC || {}; const s = D.sb ? await D.sb.auth.getSession() : null; return (s && s.data && s.data.session && s.data.session.access_token) || ''; }

  async function mount(el) {
    if (!el) return;
    const D = window.DC || {}; if (!D.sb || !D.me) { el.innerHTML = ''; return; }
    el.innerHTML = '<p class="note">Carico…</p>';
    const r = await D.sb.rpc('ai_my_connection');
    if (r.error || !r.data) { el.innerHTML = '<p class="note">La sezione si attiva tra poco.</p>'; return; }
    const st = r.data, ad = st.addon || {};
    const incl = st.free ? 'Per il tuo account è gratuita.' : st.byok_ok ? 'Inclusa nel tuo piano.' : '';
    if (!st.byok_ok) {
      el.innerHTML = `<p class="note">Collega la tua intelligenza artificiale (Claude, ChatGPT, Gemini, Grok o un altro servizio compatibile) e fai lavorare l'app con la tua chiave: assistente del coach, Coach AI in chat, automazioni e generazioni useranno la tua AI.</p>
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
    const cur = st.connected ? st.provider : 'anthropic';
    el.innerHTML = `
      <p class="note">Collega la tua intelligenza artificiale: quando "Usa la mia AI" è attivo, assistente del coach, Coach AI in chat, automazioni e generazioni usano la tua chiave e il tuo modello. ${esc(incl)}</p>
      <label>Provider<select data-bk="prov">${Object.entries(PROV).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
      <div data-bk="basewrap" ${cur === 'custom' ? '' : 'hidden'}><label>URL base (https)<input data-bk="base" type="url" placeholder="https://api.esempio.com/v1" value="${esc(st.base_url || '')}"></label></div>
      <label>Modello<select data-bk="modelsel"></select></label>
      <label>oppure scrivi il modello<input data-bk="model" type="text" maxlength="120" value="${esc(st.model || '')}" placeholder="nome esatto del modello"></label>
      <label>Chiave API<input data-bk="key" type="password" autocomplete="off" placeholder="${st.connected ? '••••' + esc(st.key_last4 || '') + ' (lascia vuoto per tenere quella attuale)' : 'incolla la tua chiave API'}"></label>
      <p class="note" data-bk="keylink"></p>
      <p class="note">Puoi premere "Prova connessione" prima di salvare: la chiave viene provata dal server senza essere salvata.</p>
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-bk="enabled" ${st.enabled ? 'checked' : ''} ${st.connected ? '' : 'disabled'}> Usa la mia AI</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        <button class="btn" data-bk="save">Salva connessione</button>
        <button class="btn ghost" data-bk="test">Prova connessione</button>
        ${st.connected ? '<button class="btn ghost" data-bk="remove">Rimuovi connessione</button>' : ''}
        ${ad.active && !st.free ? '<button class="btn ghost" data-bk="addon-off">Disattiva add-on</button>' : ''}
      </div>
      <div class="ch-err" data-bk="err" role="alert"></div>
      <p class="note" style="margin-top:8px">La chiave è custodita cifrata lato server e non torna mai in questa pagina: qui vedi solo le ultime 4 cifre. Con la tua AI, i dati delle richieste vanno al provider che scegli, secondo i suoi termini; in chat le etichette Coach AI restano. Se la chiave non funziona o finisce la quota, l'app te lo segnala e usa la sua AI solo se il tuo piano la include.</p>`;
    const $ = s => el.querySelector(`[data-bk="${s}"]`);
    const err = m => { $('err').textContent = m || ''; };
    const fillModels = () => {
      const p = $('prov').value, ms = PROV[p].models;
      $('basewrap').hidden = p !== 'custom';
      $('modelsel').innerHTML = ms.map(m => `<option value="${m}">${m}</option>`).join('') + '<option value="">Altro (scrivi sotto)</option>';
      $('modelsel').value = ms.includes($('model').value) ? $('model').value : (ms[0] || '');
      if (ms.length && !$('model').value) $('model').value = ms[0];
      $('keylink').innerHTML = PROV[p].keyUrl ? `Non hai ancora una chiave? Creala su <a href="${PROV[p].keyUrl}" target="_blank" rel="noopener">${PROV[p].keyName}</a> e incollala qui.` : 'Usa un endpoint compatibile con l\'API OpenAI (chat completions).';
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
    if (testBtn) testBtn.onclick = async () => {
      err(''); testBtn.disabled = true; testBtn.textContent = 'Provo…';
      try {
        const prov = $('prov').value, model = $('model').value.trim() || $('modelsel').value, key = $('key').value.trim();
        const savedSame = st.connected && prov === st.provider && model === (st.model || '') && !key;
        const payload = savedSame ? { action: 'test' } : { action: 'test_candidate', provider: prov, model, base_url: $('base') ? $('base').value.trim() : '', key };
        const r2 = await fetch(SB + '/functions/v1/ai', { method: 'POST', headers: { 'content-type': 'application/json', apikey: window.SUPABASE_ANON || '', authorization: 'Bearer ' + await token() }, body: JSON.stringify(payload) });
        const j = await r2.json().catch(() => ({}));
        if (j.ok) toast(`Connessione riuscita: ${PROV[j.provider] ? PROV[j.provider].name : j.provider} · ${j.model} (${j.ms} ms)${j.candidate ? ' — ora premi Salva connessione' : ''}`);
        else err(j.error || 'Prova non riuscita: riprova tra poco.');
      } catch (e) { err('Prova non riuscita: connessione non disponibile, riprova tra poco.'); }
      testBtn.disabled = false; testBtn.textContent = 'Prova connessione';
    };
    const rm = $('remove');
    if (rm) rm.onclick = async () => {
      if (!await ask('Rimuovere la connessione?', 'La chiave API verrà cancellata dal server e l\'app tornerà a usare la sua AI (se il piano la include).', 'Rimuovi')) return;
      const q = await D.sb.rpc('ai_delete_connection');
      if (q.error) return err(cleanErr(q.error));
      toast('Connessione rimossa'); mount(el);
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
})();
