/* Visite e call AI (solo professionista): Drive (stato reale), caricamento/registrazione con consenso bloccante,
   trascrizione a blocchi, estrazione con evidenze, conferma campo per campo, 3 bozze invisibili via COACHGEN. */
(function () {
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LABEL = { obiettivi:'Obiettivi', anamnesi_dichiarata:'Anamnesi dichiarata', sintomi:'Sintomi', farmaci_dichiarati:'Farmaci dichiarati', integratori_dichiarati:'Integratori dichiarati', allergie_intolleranze:'Allergie/intolleranze', abitudini:'Abitudini', lavoro_orari:'Lavoro/orari', sonno_stress:'Sonno/stress', allenamento_attuale:'Allenamento attuale', attrezzatura:'Attrezzatura', dolori_limitazioni:'Dolori/limitazioni', preferenze_avversioni:'Preferenze/avversioni', antropometria:'Antropometria', decisioni:'Decisioni', prossimi_passi:'Prossimi passi' };
  let CL = [], cur = '', visitId = null, extraction = null, rec = null, chunks = [], recTimer = null;

  const st = document.createElement('style');
  st.textContent = `.va-ov{position:fixed;inset:0;z-index:1200;background:var(--bg,#fff);overflow:auto;padding:16px}.va-box{max-width:920px;margin:auto}.va-card{border:1px solid var(--line,#ddd);border-radius:14px;padding:14px;margin:12px 0}.va-card textarea{width:100%;min-height:150px}.va-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.va-ev{color:var(--mut,#667);font-size:13px}.va-warn{background:#fff4e5;border:1px solid #f5d29a;border-radius:10px;padding:10px;margin:8px 0}.va-red{background:#fdecec;border:1px solid #f3b3b3;border-radius:10px;padding:10px;margin:8px 0}button:disabled{opacity:.45}`;
  document.head.appendChild(st);

  function ensureBtn() {
    const view = document.getElementById('v-coach'); if (!view) return;
    const { prof } = dc(); const old = document.getElementById('vaBtn');
    if (!prof || prof.role !== 'pro') { if (old) old.remove(); return; }
    if (old && view.contains(old)) return; if (old) old.remove();
    const b = document.createElement('button'); b.type = 'button'; b.id = 'vaBtn'; b.className = 'btn ghost';
    b.textContent = '🎙️ Visite e call AI'; b.style.cssText = 'min-height:44px;margin:0 0 10px';
    b.onclick = open; const chat = view.querySelector('.chat'); if (chat) chat.before(b); else view.appendChild(b);
  }
  addEventListener('dc-auth', ensureBtn); addEventListener('hashchange', ensureBtn); setTimeout(ensureBtn, 800);

  async function token() { const { sb } = dc(); const { data } = await sb.auth.getSession(); return data.session && data.session.access_token; }
  async function audit(action, detail) { try { const { sb, me } = dc(); await sb.from('client_visit_audit').insert({ visit_id: visitId, coach_id: me.id, action, detail }); } catch (e) {} }

  async function open() {
    const { sb, me } = dc(); if (!sb || !me) return;
    const c = await sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name');
    CL = c.data || []; if (!CL.find(x => x.id === cur)) cur = CL[0] ? CL[0].id : '';
    let drive = 'Drive non collegato: serve la configurazione OAuth Google del coach (progetto Google Cloud + secret in Vercel). Intanto carica audio o trascrizione, o registra la visita.';
    try { const d = await sb.from('coach_drive_links').select('folder_name,connected_at,revoked_at').eq('coach_id', me.id).is('revoked_at', null).limit(1);
      if (d.data && d.data[0]) drive = 'Drive collegato' + (d.data[0].folder_name ? ': ' + d.data[0].folder_name : '') + '. Scegli le call dalla cartella collegata.';
      else if (d.error) drive += ' (stato collegamento non leggibile: policy DB da applicare)';
    } catch (e) {}
    const ov = document.createElement('div'); ov.className = 'va-ov'; ov.id = 'vaOv';
    ov.innerHTML = `<div class="va-box"><div class="va-row" style="justify-content:space-between"><h1>Visite e call AI</h1><button type="button" class="btn ghost" id="vaClose">Chiudi</button></div>
    <p class="va-ev">Da call o visita in presenza a dati confermati e bozze invisibili: alimentazione, allenamento, integrazione. Niente arriva al cliente senza la tua revisione e firma.</p>
    <div class="va-card"><h2>Cliente e fonte</h2><div class="va-row"><select id="vaC" aria-label="Cliente">${CL.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.name || 'Senza nome')}</option>`).join('') || '<option value="">Nessun cliente</option>'}</select></div>
    <p id="vaDrive">${esc(drive)}</p>
    <label><input type="checkbox" id="vaCons"> Cliente informato e consenziente a registrazione e trascrizione AI</label>
    <div class="va-row" style="margin-top:10px"><button type="button" class="btn" id="vaUp" disabled>Carica audio/trascrizione</button><input type="file" id="vaFile" hidden accept="audio/*,.txt,.md,.vtt,.srt">
    <button type="button" class="btn ghost" id="vaRec" disabled>● Registra visita</button><span id="vaRecSt" class="va-ev"></span></div></div>
    <div class="va-card"><h2>Trascrizione</h2><textarea id="vaTr" placeholder="[00:42] Cliente: …  (incolla, carica o registra; timestamp e speaker restano come evidenza)"></textarea>
    <div class="va-row"><button type="button" class="btn" id="vaGo" disabled>Estrai dati strutturati</button><span id="vaSt" class="va-ev"></span></div></div>
    <div class="va-card" id="vaWhere"><h2>Dove eravamo rimasti</h2><p class="va-ev">Carico ultima visita…</p></div>
    <div class="va-card" id="vaOut" hidden></div></div>`;
    document.body.appendChild(ov);
    const $ = id => ov.querySelector('#' + id);
    $('vaClose').onclick = () => { stopRec(); ov.remove(); };
    $('vaC').onchange = e => { cur = e.target.value; where(); };
    $('vaCons').onchange = gate;
    function gate() { const on = $('vaCons').checked && !!cur; $('vaUp').disabled = !on; $('vaRec').disabled = !on; $('vaGo').disabled = !on; }
    gate(); where();
    $('vaUp').onclick = () => $('vaFile').click();
    $('vaFile').onchange = async e => { const f = e.target.files[0]; if (!f) return;
      if (/text|vtt|srt|md/.test(f.type + f.name)) { $('vaTr').value = await f.text(); $('vaSt').textContent = 'Trascrizione caricata: controllala, poi estrai.'; }
      else { $('vaSt').textContent = 'Trascrivo audio a blocchi…'; try { $('vaTr').value += (await transcribeBlob(f)) + '\n'; $('vaSt').textContent = 'Audio trascritto: controlla speaker/timestamp.'; } catch (x) { $('vaSt').textContent = x.message; } } };
    $('vaRec').onclick = () => rec ? stopRec() : startRec();
    $('vaGo').onclick = extract;

    async function where() {
      const box = $('vaWhere'); if (!cur) { box.innerHTML = '<h2>Dove eravamo rimasti</h2><p class="va-ev">Nessun cliente.</p>'; return; }
      try { const { sb } = dc(); const r = await sb.from('client_visits').select('title,visited_at,extraction,decisions,next_steps,created_at').eq('client_id', cur).is('deleted_at', null).order('created_at', { ascending: false }).limit(1);
        if (r.error) throw r.error; const v = r.data && r.data[0];
        if (!v) { box.innerHTML = '<h2>Dove eravamo rimasti</h2><p class="va-ev">Nessuna visita registrata per questo cliente.</p>'; return; }
        const f = (v.extraction && v.extraction.fields) || {};
        box.innerHTML = `<h2>Dove eravamo rimasti</h2><p>${esc(v.title || 'Ultima visita')} · ${esc((v.visited_at || v.created_at || '').slice(0, 10))}</p>` +
          ['obiettivi','decisioni','prossimi_passi'].filter(k => f[k]).map(k => `<p><b>${LABEL[k]}:</b> ${esc(f[k].value)} <span class="va-ev">${esc(f[k].timestamp || '')}</span></p>`).join('');
      } catch (e) { box.innerHTML = '<h2>Dove eravamo rimasti</h2><p class="va-ev">Storico non leggibile finché la policy DB visite non è applicata.</p>'; }
    }

    async function transcribeBlob(blob) {
      if (blob.size > 3200000) throw new Error('Audio lungo: registralo in app (trascrizione a blocchi) o carica la trascrizione della call.');
      const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
      const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await token() }, body: JSON.stringify({ audio: b64, mime: blob.type || 'audio/webm' }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'trascrizione non riuscita'); return j.text || '';
    }
    async function startRec() {
      try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        rec = new MediaRecorder(stream); chunks = [];
        rec.ondataavailable = async e => { if (!e.data.size) return; chunks.push(e.data);
          try { const t = await transcribeBlob(e.data); if (t) { $('vaTr').value += t + '\n'; } } catch (x) { $('vaRecSt').textContent = x.message; } };
        rec.onstop = () => stream.getTracks().forEach(t => t.stop());
        rec.start(); $('vaRec').textContent = '■ Ferma registrazione'; $('vaRecSt').textContent = 'Registrazione in corso, trascrivo a blocchi di circa 2 minuti…';
        recTimer = setInterval(() => { if (rec && rec.state === 'recording') { rec.requestData(); } }, 120000);
      } catch (e) { $('vaRecSt').textContent = 'Microfono non disponibile: ' + e.message; }
    }
    function stopRec() { if (recTimer) clearInterval(recTimer); if (rec && rec.state !== 'inactive') rec.stop(); rec = null;
      const b = document.getElementById('vaRec'); if (b) b.textContent = '● Registra visita';
      const s = document.getElementById('vaRecSt'); if (s) s.textContent = 'Registrazione fermata. Audio non conservato: resta la trascrizione da confermare.'; }

    async function extract() {
      $('vaSt').textContent = 'Estraggo dati con evidenze…'; $('vaGo').disabled = true;
      try { const r = await fetch('/api/visite', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await token() },
          body: JSON.stringify({ client_id: cur, transcript: $('vaTr').value, consent: $('vaCons').checked }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'estrazione non riuscita');
        extraction = j; visitId = null;
        let saved = '';
        try { const { sb, me } = dc(); const ins = await sb.from('client_visits').insert({ coach_id: me.id, client_id: cur, source: 'transcript', title: 'Visita/call ' + new Date().toISOString().slice(0, 10),
            consent_coach: true, consent_client_ai: true, consent_at: new Date().toISOString(), transcript: [{ speaker: 'misto', text: $('vaTr').value.slice(0, 120000) }],
            extraction: j, missing: j.missing, contradictions: j.contradictions, red_flags: j.red_flags }).select('id').single();
          if (ins.error) throw ins.error; visitId = ins.data.id; saved = 'Visita salvata.'; await audit('extract', { fields: Object.keys(j.fields) });
        } catch (e) { saved = 'Estrazione pronta, salvataggio DB in attesa della policy visite (vedi SQL).'; }
        $('vaSt').textContent = saved; drawOut();
      } catch (e) { $('vaSt').textContent = e.message; } finally { gate(); }
    }

    function drawOut() {
      const out = $('vaOut'); out.hidden = false; const j = extraction;
      out.innerHTML = `<h2>Dati estratti — conferma campo per campo</h2>` +
        Object.keys(j.fields).map(k => { const f = j.fields[k]; return `<p><label><input type="checkbox" data-f="${k}" checked> <b>${LABEL[k] || k}:</b> ${esc(f.value)}</label><br><span class="va-ev">evidenza ${esc(f.timestamp || '')} «${esc(f.evidence)}» · confidenza ${Math.round((f.confidence || 0) * 100)}%</span></p>`; }).join('') +
        (j.red_flags.length ? `<div class="va-red"><b>Red flag da valutare tu:</b><br>${j.red_flags.map(esc).join('<br>')}<br>Nessuna diagnosi, nessuna indicazione di carico finché non valuti.</div>` : '') +
        (j.contradictions.length ? `<div class="va-warn"><b>Contraddizioni:</b><br>${j.contradictions.map(esc).join('<br>')}</div>` : '') +
        `<div class="va-warn"><b>Mancanti:</b> ${j.missing.map(k => LABEL[k] || k).join(', ') || 'nessuno'}<br><b>Fonti:</b> ${j.sources.length ? j.sources.map(esc).join(' · ') : esc(j.sources_note)}</div>
        <div class="va-row"><button type="button" class="btn" id="vaConfirm">Conferma campi selezionati</button>
        <button type="button" class="btn ghost" id="vaDrafts" disabled>Genera 3 bozze invisibili</button>
        <button type="button" class="btn ghost" id="vaDel">Cancella visita</button><span id="vaOutSt" class="va-ev"></span></div>
        <p class="va-ev">Privacy: audio non conservato, trascrizione/estrazione solo coach, cancellazione visita con audit. Retention: finché rapporto attivo, poi cancella da qui.</p>`;
      out.querySelector('#vaConfirm').onclick = async () => {
        out.querySelectorAll('[data-f]').forEach(cb => { extraction.fields[cb.dataset.f].status = cb.checked ? 'confermato' : 'scartato'; });
        let msg = 'Campi confermati in questa sessione.';
        if (visitId) { try { const { sb } = dc(); const r = await sb.from('client_visits').update({ extraction, updated_at: new Date().toISOString() }).eq('id', visitId); if (r.error) throw r.error;
          msg = 'Scheda visita aggiornata e versionata (audit).'; await audit('confirm_fields', { confirmed: Object.keys(extraction.fields).filter(k => extraction.fields[k].status === 'confermato') }); } catch (e) {} }
        out.querySelector('#vaOutSt').textContent = msg; out.querySelector('#vaDrafts').disabled = false; where();
      };
      out.querySelector('#vaDrafts').onclick = async () => {
        const conf = Object.keys(extraction.fields).filter(k => extraction.fields[k].status === 'confermato')
          .map(k => `${LABEL[k] || k}: ${extraction.fields[k].value}`).join('\n');
        if (!conf) { out.querySelector('#vaOutSt').textContent = 'Conferma almeno un campo.'; return; }
        if (!window.COACHGEN) { out.querySelector('#vaOutSt').textContent = 'Generatore piani non disponibile in questa vista.'; return; }
        const base = `Dati confermati da visita/call (dato cliente prevale sulla regola generale; nessuna diagnosi/promessa; dolore/limitazioni da rispettare, RIR prudente se dolore):\n${conf}\nPrepara SOLO una bozza da revisionare, invisibile al cliente finché non firmo.`;
        const jobs = [['meal', 'alimentazione'], ['workout', 'allenamento: corpo intero almeno 2 volte/settimana nelle sedute base, solo esercizi con video libreria'], ['supp', 'integrazione: dose, momento e motivo per ogni voce']];
        for (const [kind, extra] of jobs) { out.querySelector('#vaOutSt').textContent = 'Genero bozza ' + kind + '…';
          try { const r = await COACHGEN.make(kind, cur, base + '\nTipo: ' + extra, { send: false }); out.querySelector('#vaOutSt').textContent = r; await audit('draft_' + kind, {}); }
          catch (e) { out.querySelector('#vaOutSt').textContent = 'Bozza ' + kind + ' non creata: ' + e.message; break; } }
      };
      out.querySelector('#vaDel').onclick = async () => {
        if (!visitId) { out.hidden = true; extraction = null; return; }
        try { const { sb } = dc(); await sb.from('client_visits').update({ deleted_at: new Date().toISOString(), transcript: null, extraction: null }).eq('id', visitId); await audit('delete', {}); } catch (e) {}
        out.hidden = true; extraction = null; visitId = null; where();
      };
    }
  }
  window.VISITEAI = { open, ensureBtn };
})();
