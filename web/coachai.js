/* AI di coaching sui 5 universi (Fase 4): tab «AI coaching» nella scheda cliente del professionista.
   Chiama la Edge Function coach-ai. Nulla arriva al cliente senza approvazione: ogni compito crea una
   proposta che il professionista approva, applica o annulla. Unica eccezione: il messaggio del mattino
   automatico, solo se il professionista lo attiva qui per quel cliente. */
(() => {
  const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const fmtT = d => d ? new Date(d).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const usd = n => (Number(n) || 0).toLocaleString('it-IT', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });
  const TASKS = [
    ['analizza_cliente', 'Analisi dei 5 universi', 'Stato di ogni universo, quello che cede per primo, prossimi passi.', false],
    ['messaggio_mattino', 'Messaggio del mattino', 'Un messaggio breve per oggi, partendo dai dati di ieri.', false],
    ['proponi_correzione', 'Proponi una correzione', 'Trasferta, cena, stallo, sonno: scrivi cosa è successo.', true],
    ['genera_piano', 'Bozza di piano', 'Alimentare, allenamento o integrazione: scrivi cosa ti serve.', true],
    ['aggiorna_periodizzazione', 'Aggiorna la periodizzazione', 'Proposta sul ciclo in base a registri e recupero.', false]
  ];
  const ST = { proposta: 'Da approvare', approvata: 'Approvata', applicata: 'Applicata', automatica: 'Inviata in automatico', bloccata: 'Bloccata dai controlli', scartata: 'Scartata', annullata: 'Annullata' };
  const UNI = ['corporeo', 'nutrizionale', 'identitario', 'sistemico', 'ambientale'];

  const css = document.createElement('style');
  css.textContent = `#caiBox .caiTop{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:10px}
#caiBox .caiG{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
#caiBox .caiT{border:1px solid var(--line,#dde6ee);border-radius:14px;padding:12px;background:var(--card,#fff);display:flex;flex-direction:column;gap:6px}
#caiBox .caiT h4,#caiBox .caiD h4{margin:0;font-size:14px}
#caiBox .caiT p{margin:0;font-size:13px;opacity:.8}
#caiBox .caiT .btn{margin-top:auto}
#caiBox .caiT textarea{width:100%;min-height:54px;font:inherit;font-size:13px;border:1px solid var(--line,#dde6ee);border-radius:10px;padding:6px 8px;box-sizing:border-box}
#caiBox .caiD{border:1px solid var(--line,#dde6ee);border-radius:14px;padding:12px 14px;background:var(--card,#fff);margin-top:10px}
#caiBox .caiD.al{border-color:#d9534f;background:#fff5f4}
#caiBox .caiD .caiM{font-size:12px;opacity:.7;margin:2px 0 6px}
#caiBox .caiD p{margin:4px 0;font-size:14px;white-space:pre-wrap}
#caiBox .caiU{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px;margin:6px 0}
#caiBox .caiU div{background:var(--bg,#f5f9fc);border-radius:10px;padding:6px 8px;font-size:13px}
#caiBox .caiU div.first{outline:2px solid var(--accent,#1572E8)}
#caiBox .caiTag{display:inline-block;font-size:12px;padding:2px 8px;border-radius:999px;background:#E7F1FD;color:#0B0D12;margin-right:6px}
#caiBox .caiTag.bloccata,#caiBox .caiTag.scartata,#caiBox .caiTag.annullata{background:#f1f1f1}
#caiBox .caiTag.proposta{background:#fff3d6}
#caiBox .caiAct{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#caiBox ul{margin:4px 0 4px 18px;padding:0;font-size:13px}`;
  document.head.appendChild(css);

  async function token(force) {
    const D = dc(); if (!D.sb) return '';
    let s = await D.sb.auth.getSession().catch(() => null); let sess = s && s.data && s.data.session;
    const exp = sess && sess.expires_at ? sess.expires_at * 1000 : 0;
    if (force || !sess || (exp && exp - Date.now() < 60000)) { const r = await D.sb.auth.refreshSession().catch(() => null); if (r && r.data && r.data.session) sess = r.data.session; }
    return (sess && sess.access_token) || '';
  }
  async function call(body, ms = 90000) {
    const D = dc(); if (!await token()) return { error: 'Sessione scaduta: esci e rientra nell\'app.' };
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    const go = async () => fetch(SB + '/functions/v1/coach-ai', { method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', apikey: (D.sb && D.sb.supabaseKey) || '', authorization: 'Bearer ' + await token() }, body: JSON.stringify(body) });
    try {
      let r = await go(); if (r.status === 401) { await token(true); r = await go(); }
      const j = await r.json().catch(() => ({}));
      if (!r.ok && !j.error) j.error = 'Il server ha risposto con un errore (' + r.status + ').';
      if (r.status === 402) j.error = 'Crediti AI insufficienti: servono circa ' + usd(j.stima_usd) + ', ne hai ' + usd(j.saldo_usd) + '.';
      return j;
    } catch (e) { return { error: e && e.name === 'AbortError' ? 'L\'AI non ha risposto in tempo: riprova.' : 'Connessione non disponibile.' }; }
    finally { clearTimeout(t); }
  }

  const asstName = () => { const a = ((dc().me || {}).ai || {}).asst; return (a && a.nome) || 'Dave'; };

  function detailHtml(d) {
    const a = d.after_state || {}, out = [];
    if (a.testo) out.push(`<p>${esc(a.testo)}</p>`);
    if (a.universi && typeof a.universi === 'object') {
      const first = String(a.cede_per_primo || '').toLowerCase();
      out.push('<div class="caiU">' + UNI.map(u => { const x = a.universi[u] || {}; return `<div class="${u === first ? 'first' : ''}"><b>${esc(u[0].toUpperCase() + u.slice(1))}</b>${u === first ? ' · cede per primo' : ''}<br>${esc(x.stato || 'dato mancante')}${x.attenzione ? `<br><span class="note">${esc(x.attenzione)}</span>` : ''}</div>`; }).join('') + '</div>');
      if (a.perche) out.push(`<p class="note">Perché: ${esc(a.perche)}</p>`);
    }
    const passi = a.prossimi_passi || a.correzioni || a.modifiche;
    if (Array.isArray(passi) && passi.length) out.push('<h4>Proposte</h4><ul>' + passi.map(p => `<li>${esc(p.azione || p.proposta || p.cosa || JSON.stringify(p))}${p.universo ? ' <span class="note">(' + esc(p.universo) + ')</span>' : ''}${p.perche ? ' <span class="note">· ' + esc(p.perche) + '</span>' : ''}${p.effetto_sugli_altri ? ' <span class="note">· ' + esc(p.effetto_sugli_altri) + '</span>' : ''}</li>`).join('') + '</ul>');
    if (a.piano) out.push('<h4>Bozza</h4><p class="note">' + esc(JSON.stringify(a.piano, null, 1)).slice(0, 4000) + '</p>');
    if (a.messaggio_cliente) out.push(`<h4>Messaggio per il cliente</h4><p>${esc(a.messaggio_cliente)}</p>`);
    if (Array.isArray(d.missing) && d.missing.length) out.push('<h4>Dati mancanti</h4><ul>' + d.missing.map(m => `<li>${esc(m.dato)}${m.dove ? ' <span class="note">→ ' + esc(m.dove) + '</span>' : ''}</li>`).join('') + '</ul>');
    if (Array.isArray(a.problemi) && a.problemi.length) out.push(`<p class="note">Controlli: ${esc(a.problemi.join('; '))}</p>`);
    return out.join('');
  }
  function actions(d) {
    const b = (act, label, ghost) => `<button type="button" class="btn${ghost ? ' ghost' : ''}" data-cai="${act}" data-id="${esc(d.id)}">${label}</button>`;
    if (d.status === 'proposta') return b('approva', 'Approva') + b('scarta', 'Scarta', 1);
    if (d.status === 'approvata') return b('applica', d.action === 'genera_piano' || d.action === 'aggiorna_periodizzazione' ? 'Segna come applicata' : 'Applica') + b('scarta', 'Scarta', 1);
    if (d.status === 'applicata' || d.status === 'automatica') return b('annulla', 'Annulla', 1);
    return '';
  }
  function decHtml(d) {
    const t = TASKS.find(x => x[0] === d.action);
    return `<div class="caiD${d.risk === 'allarme' ? ' al' : ''}"><h4><span class="caiTag ${esc(d.status)}">${esc(ST[d.status] || d.status)}</span>${esc(t ? t[1] : d.action)}</h4>
      <div class="caiM">${fmtT(d.created_at)} · ${esc(d.model || '')}${d.risk && d.risk !== 'nessuno' ? ' · rischio: ' + esc(d.risk) : ''}${d.client_visible ? ' · visibile al cliente' : ''}</div>
      ${detailHtml(d)}<div class="caiAct">${actions(d)}</div></div>`;
  }

  async function panel(b, cid) {
    const D = dc(); b.innerHTML = '<div id="caiBox" class="c"><p class="note">Carico…</p></div>';
    const box = b.querySelector('#caiBox'); box.dataset.cid = cid;
    const [st, list, auto] = await Promise.all([
      call({ action: 'stato' }, 20000),
      D.sb.from('ai_decisions').select('id, action, level, status, risk, after_state, missing, model, client_visible, created_at').eq('client_id', cid).order('created_at', { ascending: false }).limit(20),
      D.sb.from('ai_auto_modes').select('id, enabled, paused').eq('owner_id', (D.me || {}).id).eq('client_id', cid).eq('action', 'messaggio_mattino').maybeSingle()
    ]);
    if (!box.isConnected) return;
    const w = st && st.portafoglio, free = st && st.gratuito;
    const lv = (st && st.livelli) || ['essenziale'];
    box.innerHTML = `<div class="caiTop"><div><b>${esc(asstName())}</b> · AI di coaching sui 5 universi<br><span class="note">${st && st.error ? esc(st.error) : free ? 'Uso gratuito sul tuo account' : 'Credito: ' + usd(w && w.saldo_usd)}. Ogni proposta resta qui finché non la approvi.</span></div>
      <label class="note">Livello <select data-cai-lv>${['essenziale', 'avanzato', 'massimo'].map(l => `<option value="${l}" ${lv.includes(l) ? '' : 'disabled'}>${l[0].toUpperCase() + l.slice(1)}</option>`).join('')}</select></label></div>
      <div class="caiG">${TASKS.map(t => `<div class="caiT"><h4>${t[1]}</h4><p>${t[2]}</p>${t[3] ? `<textarea data-cai-req="${t[0]}" placeholder="Scrivi la richiesta"></textarea>` : ''}<button type="button" class="btn" data-cai="run:${t[0]}">Chiedi a ${esc(asstName())}</button></div>`).join('')}</div>
      <label style="display:flex;gap:8px;align-items:center;margin:12px 0 4px;font-size:14px"><input type="checkbox" data-cai-auto ${auto.data && auto.data.enabled && !auto.data.paused ? 'checked' : ''}> Messaggio del mattino automatico per questo cliente <span class="note">(parte solo se non ci sono dolori o segnali)</span></label>
      <div data-cai-list>${(list.data || []).map(decHtml).join('') || '<p class="note">Ancora nessuna proposta per questo cliente.</p>'}</div>`;
  }

  document.addEventListener('change', async e => {
    const t = e.target.closest('[data-cai-auto]'); if (!t) return;
    const box = t.closest('#caiBox'), cid = box && box.dataset.cid, D = dc(); if (!cid || !D.sb || !D.me) return;
    const { data: ex } = await D.sb.from('ai_auto_modes').select('id').eq('owner_id', D.me.id).eq('client_id', cid).eq('action', 'messaggio_mattino').maybeSingle();
    const r = ex ? await D.sb.from('ai_auto_modes').update({ enabled: t.checked, paused: false, updated_at: new Date().toISOString() }).eq('id', ex.id)
      : await D.sb.from('ai_auto_modes').insert({ owner_id: D.me.id, client_id: cid, action: 'messaggio_mattino', enabled: t.checked });
    if (r.error) { t.checked = !t.checked; toast('Non salvato: ' + r.error.message); } else toast(t.checked ? 'Messaggio del mattino automatico attivo' : 'Messaggio del mattino automatico spento');
  });

  document.addEventListener('click', async e => {
    const bt = e.target.closest('[data-cai]'); if (!bt) return;
    const box = bt.closest('#caiBox'), cid = box && box.dataset.cid; if (!cid) return;
    const a = bt.dataset.cai, id = bt.dataset.id, lbl = bt.textContent;
    bt.disabled = true; bt.textContent = a.startsWith('run:') ? 'Ci penso…' : 'Attendi…';
    let j;
    if (a.startsWith('run:')) {
      const task = a.slice(4), req = box.querySelector(`[data-cai-req="${task}"]`), lv = box.querySelector('[data-cai-lv]');
      if (req && !req.value.trim()) { toast('Scrivi prima la richiesta.'); bt.disabled = false; bt.textContent = lbl; return; }
      j = await call({ action: 'compito', compito: task, client_id: cid, livello: lv ? lv.value : 'essenziale', richiesta: req ? req.value.trim() : '' });
      if (j.ok) toast(j.status === 'bloccata' ? 'Risposta scartata dai controlli: trovi il motivo nella proposta.' : 'Proposta pronta da rivedere.');
    } else if (a === 'approva' || a === 'scarta') j = await call({ action: 'decidi', id, verdetto: a === 'approva' ? 'approvata' : 'scartata' }, 20000);
    else if (a === 'applica') { j = await call({ action: 'applica', id }, 20000); if (j.ok && j.nota) toast(j.nota); }
    else if (a === 'annulla') j = await call({ action: 'annulla', id }, 20000);
    if (j && j.error) { toast(j.error); bt.disabled = false; bt.textContent = lbl; return; }
    panel(box.parentElement, cid);
  });

  const hook = () => {
    const CP = window.COACHPRO; if (!CP || CP._caiHook) return !!(CP && CP._caiHook);
    CP._caiHook = 1;
    if (Array.isArray(CP.tabs) && !CP.tabs.find(t => t[0] === 'ai')) { const k = CP.tabs.findIndex(t => t[0] === 'note'); CP.tabs.splice(k >= 0 ? k + 1 : CP.tabs.length, 0, ['ai', 'AI coaching']); }
    const orig = CP.clientTab; CP.clientTab = (tab, cid, b) => tab === 'ai' ? panel(b, cid) : orig(tab, cid, b); return true;
  };
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 40) clearInterval(t); }, 250); }
  window.COACHAI = { panel, call };
})();
