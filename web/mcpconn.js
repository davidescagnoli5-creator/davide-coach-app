// "Meridian in Claude": collega Meridian come connettore personalizzato in Claude (o in altri client MCP).
// Sezione in Aspetto (theme.js): indirizzo del connettore, collegamenti attivi con Revoca, chiavi personali.
// Approvazione OAuth: Claude apre /?mcp_auth=<richiesta>; qui il professionista loggato autorizza o annulla.
// Server: Edge Function Supabase "mcp" dietro /mcp (rewrite Vercel). Dati: tabelle mcp_* e RPC mcp_* (step 47).
// Prima versione: solo proprietario (mcp_allowed); poi chi ha il piano con AI (push_cfg mcp_open = 1).
(function () {
  const URL_MCP = location.origin.replace(/^http:\/\/localhost(:\d+)?$/, 'https://app-salute-davide.vercel.app') + '/mcp';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dt = s => { try { return new Date(s).toLocaleString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return s; } };
  const css = `.mcpB{border:1px solid var(--line);border-radius:14px;padding:14px;background:var(--bg);margin:8px 0}
.mcpB p{margin:6px 0;font-size:14px;line-height:1.45}.mcpU{display:flex;gap:6px;align-items:center;margin:8px 0}
.mcpU code{flex:1;min-width:0;overflow:auto;white-space:nowrap;background:var(--ice,#E7F1FD);border-radius:10px;padding:9px 10px;font-size:13px}
.mcpL{list-style:none;padding:0;margin:8px 0}.mcpL li{display:flex;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:8px 0;font-size:13px}
.mcpL li b{font-size:14px}.mcpS{font-size:12px;opacity:.75}.mcpM{font-size:13px;margin-top:6px}.mcpM.err{color:var(--tx-err,#c62828)}
.mcpK{background:#0B0D12;color:#fff;border-radius:10px;padding:10px;font:13px ui-monospace,monospace;word-break:break-all;margin:6px 0}
.mcpSteps{margin:6px 0 6px 18px;padding:0;font-size:14px;line-height:1.5}
.mcpO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px}
.mcpD{background:var(--bg,#fff);color:var(--ink,#0B0D12);border-radius:18px;max-width:440px;width:100%;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.mcpD h3{margin:0 0 8px;color:var(--blu,#1572E8)}.mcpD p{font-size:14px;line-height:1.5;margin:8px 0}.mcpD .row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}`;
  const addCss = () => { if (!document.getElementById('mcpCss')) { const s = document.createElement('style'); s.id = 'mcpCss'; s.textContent = css; document.head.appendChild(s); } };
  const dc = () => window.DC || {};
  const api = { ok: null };

  async function allowed() {
    const { sb, me } = dc(); if (!sb || !me) return false;
    const r = await sb.rpc('mcp_allowed'); api.ok = !r.error && r.data === true; return api.ok;
  }
  const copy = async (t, btn) => { try { await navigator.clipboard.writeText(t); if (btn) { const o = btn.textContent; btn.textContent = 'Copiato'; setTimeout(() => btn.textContent = o, 1500); } } catch (e) { prompt('Copia:', t); } };

  async function mount(host) {
    addCss();
    if (!(await allowed())) { host.innerHTML = ''; return; }
    const { sb } = dc();
    const draw = async (note, keyShown) => {
      const r = await sb.from('mcp_conns').select('id,kind,label,client_name,prefix,created_at,last_used_at,revoked_at').is('revoked_at', null).order('created_at', { ascending: false });
      const rows = r.data || [];
      const oauth = rows.filter(x => x.kind === 'oauth'), keys = rows.filter(x => x.kind === 'key');
      const li = x => `<li><span><b>${esc(x.kind === 'oauth' ? (x.client_name || 'Claude') : x.label)}</b>${x.kind === 'key' ? ' <span class="mcpS">' + esc(x.prefix) + '…</span>' : ''}<br><span class="mcpS">Creato ${esc(dt(x.created_at))}${x.last_used_at ? ' · ultimo uso ' + esc(dt(x.last_used_at)) : ' · mai usato'}</span></span><button type="button" class="chip" data-mcprev="${x.id}">Revoca</button></li>`;
      host.innerHTML = `<h3 id="thSecMcp">🔌 Meridian in Claude</h3>
<div class="mcpB"><p>Collega Meridian a Claude come connettore: Claude vede clienti, piani, allenamenti, mappe, check-in e messaggi, e può modificarli per te. Ti chiede sempre l'ok prima di scrivere a un cliente o eliminare qualcosa.</p>
<div class="mcpU"><code>${esc(URL_MCP)}</code><button type="button" class="btn" data-mcpcopy="${esc(URL_MCP)}">Copia</button></div>
<ol class="mcpSteps"><li>Apri Claude (claude.ai o l'app desktop) → <b>Impostazioni → Connettori</b>.</li><li>Premi <b>Aggiungi connettore personalizzato</b>, nome «Meridian», incolla l'indirizzo qui sopra e premi Aggiungi.</li><li>Premi <b>Connetti</b>: si apre Meridian e premi <b>Autorizza</b>.</li><li>In una chat attiva Meridian dal pulsante strumenti (＋ / icona connettori).</li></ol>
${oauth.length ? '<p><b>Collegamenti attivi</b></p><ul class="mcpL">' + oauth.map(li).join('') + '</ul>' : '<p class="mcpS">Nessun collegamento attivo.</p>'}</div>
<div class="mcpB"><p><b>Chiave personale</b> <span class="mcpS">per Claude Code, Cursor, altri programmi, o se il pulsante Connetti non parte</span></p>
${keyShown ? `<p>Copiala adesso: non la vedrai più.</p><div class="mcpK">${esc(keyShown)}</div><div class="mcpU"><button type="button" class="btn" data-mcpcopy="${esc(keyShown)}">Copia chiave</button><button type="button" class="chip" data-mcpcopy="${esc(URL_MCP + '/k/' + keyShown)}">Copia indirizzo con chiave</button></div><p class="mcpS">Indirizzo con chiave: incollalo in Claude come connettore senza bisogno di autorizzare. Chi lo possiede entra nei tuoi dati: non condividerlo. Per altri programmi usa l'intestazione Authorization: Bearer seguita dalla chiave.</p>` : ''}
<div class="mcpU"><button type="button" class="btn ghost" id="mcpNew">Crea chiave</button></div>
${keys.length ? '<ul class="mcpL">' + keys.map(li).join('') + '</ul>' : ''}<div class="mcpM${note && note.err ? ' err' : ''}" id="mcpMsg">${esc(note ? note.t : '')}</div></div>`;
    };
    host.onclick = async e => {
      const c = e.target.closest('[data-mcpcopy]'); if (c) return copy(c.dataset.mcpcopy, c);
      const rv = e.target.closest('[data-mcprev]');
      if (rv) { if (!confirm('Revocare questo accesso? Il programma collegato non potrà più leggere né modificare i tuoi dati.')) return; const r = await sb.rpc('mcp_revoke', { p_id: rv.dataset.mcprev }); return draw(r.error ? { t: 'Revoca non riuscita: ' + r.error.message, err: 1 } : { t: 'Accesso revocato.' }); }
      if (e.target.id === 'mcpNew') {
        const label = prompt('Nome della chiave (es. Claude Code sul portatile):', 'Chiave personale'); if (label === null) return;
        const r = await sb.rpc('mcp_key_create', { p_label: label });
        if (r.error) return draw({ t: /TOO_MANY/.test(r.error.message) ? 'Hai già 20 chiavi attive: revocane qualcuna.' : 'Chiave non creata: ' + r.error.message, err: 1 });
        return draw(null, r.data && r.data.key);
      }
    };
    await draw();
  }

  // ---------- approvazione OAuth (arrivo da Claude) ----------
  let handling = false;
  async function handleAuth() {
    let id = new URLSearchParams(location.search).get('mcp_auth');
    if (!id) { try { const s = JSON.parse(sessionStorage.getItem('mcpAuth') || 'null'); if (s && Date.now() - s.t < 15 * 6e4) id = s.id; } catch (e) {} }
    if (!id || handling) return;
    const { sb, me } = dc(); if (!sb || !me) return; // dopo il login dc-auth richiama
    handling = true; addCss();
    const clean = () => { try { sessionStorage.removeItem('mcpAuth'); } catch (e) {} const u = new URL(location.href); u.searchParams.delete('mcp_auth'); history.replaceState(null, '', u.pathname + u.search + u.hash); };
    const o = document.createElement('div'); o.className = 'mcpO'; const d = document.createElement('div'); d.className = 'mcpD'; o.appendChild(d); document.body.appendChild(o);
    const info = await sb.rpc('mcp_oauth_info', { p_req: id });
    const I = info.data;
    if (info.error || !I) { d.innerHTML = `<h3>Collegamento non valido</h3><p>${esc(info.error ? info.error.message : 'Richiesta non trovata.')} Torna in Claude e premi di nuovo Connetti.</p><div class="row"><button class="btn" id="mcpX">Chiudi</button></div>`; d.querySelector('#mcpX').onclick = () => { o.remove(); clean(); }; return; }
    if (!I.allowed) { d.innerHTML = `<h3>Non ancora disponibile</h3><p>Il collegamento di Meridian con Claude non è ancora attivo per il tuo account.</p><div class="row"><button class="btn" id="mcpX">Chiudi</button></div>`; d.querySelector('#mcpX').onclick = () => { o.remove(); clean(); }; return; }
    if (I.expired) { d.innerHTML = `<h3>Richiesta scaduta</h3><p>Torna in Claude e premi di nuovo Connetti.</p><div class="row"><button class="btn" id="mcpX">Chiudi</button></div>`; d.querySelector('#mcpX').onclick = () => { o.remove(); clean(); }; return; }
    let host = ''; try { host = new URL(I.redirect_uri).host; } catch (e) {}
    const who = (dc().prof && dc().prof.name) || me.email || '';
    d.innerHTML = `<h3>Collegare ${esc(I.client_name)} a Meridian?</h3>
<p><b>${esc(I.client_name)}</b> potrà vedere i tuoi clienti, piani, allenamenti, mappe, check-in e messaggi, e modificarli per conto di <b>${esc(who)}</b>.</p>
<p class="mcpS">Ritorno a: ${esc(host)}. Puoi revocare l'accesso quando vuoi da Aspetto → Meridian in Claude.</p>
<div class="mcpM err" id="mcpE"></div><div class="row"><button class="chip" id="mcpNo">Annulla</button><button class="btn" id="mcpYes">Autorizza</button></div>`;
    d.querySelector('#mcpNo').onclick = () => { try { const u = new URL(I.redirect_uri); u.searchParams.set('error', 'access_denied'); try { sessionStorage.removeItem('mcpAuth'); } catch (x) {} location.href = u.toString(); } catch (e) { o.remove(); clean(); } };
    d.querySelector('#mcpYes').onclick = async ev => {
      ev.target.disabled = true; ev.target.textContent = 'Collego…';
      const r = await sb.rpc('mcp_oauth_approve', { p_req: id });
      if (r.error || !r.data) { ev.target.disabled = false; ev.target.textContent = 'Autorizza'; d.querySelector('#mcpE').textContent = 'Non riuscito: ' + (r.error ? r.error.message : 'nessuna risposta'); return; }
      const u = new URL(r.data.redirect_uri); u.searchParams.set('code', r.data.code); if (r.data.state) u.searchParams.set('state', r.data.state);
      d.innerHTML = '<h3>Collegato</h3><p>Torno a Claude…</p>'; try { sessionStorage.removeItem('mcpAuth'); } catch (e) {} location.href = u.toString();
    };
  }

  // il login (anche con Google) può perdere ?mcp_auth: lo ricordo per 15 minuti in questa scheda
  try { const q = new URLSearchParams(location.search).get('mcp_auth'); if (q) sessionStorage.setItem('mcpAuth', JSON.stringify({ id: q, t: Date.now() })); } catch (e) {}
  api.mount = mount; api.allowed = allowed; api.handleAuth = handleAuth;
  window.MCPCONN = api;
  addEventListener('dc-auth', () => { handleAuth(); allowed().catch(() => {}); });
  if (window.DC && window.DC.me) { handleAuth(); allowed().catch(() => {}); }
})();
