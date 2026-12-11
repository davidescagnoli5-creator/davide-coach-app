/* Nuovo cliente / Invita cliente (professionista): crea l'utente, link personale di primo
   accesso, rigenerazione e stati. RPC: pro_create_client, pro_client_invites,
   pro_invite_regen (supabase/registrazione-cliente-fix.sql). Si monta in #caCl. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const AC = () => window.ACCORE || {};
  let rows = null, tokens = {}, busy = false, failed = false, msg = '';
  const st = document.createElement('style');
  st.textContent = `#ciBox{border:1.5px solid var(--blu,#1a73e8);border-radius:14px;padding:14px;margin:8px 0 14px;background:var(--bg,#fff)}
#ciBox h2{margin:0 0 4px;font-size:17px}#ciBox .ciF{display:grid;gap:8px;margin-top:10px}
#ciBox .ciF label{font-size:13px;font-weight:700;display:block}#ciBox .ciF input{width:100%;margin-top:3px;padding:9px;border:1.5px solid var(--line,#ddd);border-radius:10px;font:inherit}
#ciBox .ciL{display:grid;gap:6px;margin-top:12px;max-height:420px;overflow:auto}
#ciBox .ciR{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border:1px solid var(--line,#eee);border-radius:10px;padding:8px 10px}
#ciBox .ciR span{flex:1;min-width:170px}#ciBox .ciR small{display:block;color:var(--mu,#667)}
#ciBox .ciTag{font-size:12px;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--ice,#E7F1FD)}
#ciBox .ciB{display:flex;gap:6px;flex-wrap:wrap}#ciBox .ciMsg{font-size:13.5px;margin-top:8px}`;
  document.head.appendChild(st);
  const link = t => (AC().inviteLink ? AC().inviteLink(location.origin, t) : location.origin + '/?primo=' + t);
  const waMsg = (n, t) => `Ciao ${n ? n.split(' ')[0] : ''}, ti ho iscritto alla mia app per seguire il percorso. Apri questo link personale e scegli la password per entrare (non condividerlo): ${link(t)}`;

  async function load() {
    const r = await dc().sb.rpc('pro_client_invites');
    if (r.error) { failed = true; rows = []; return; }
    rows = r.data || [];
  }
  async function create() {
    const nEl = document.getElementById('ciName'), eEl = document.getElementById('ciEmail');
    const name = (nEl.value || '').trim(), email = (eEl.value || '').trim().toLowerCase();
    if (!name) { msg = 'Scrivi nome e cognome del cliente.'; return draw(); }
    if (AC().validEmail && !AC().validEmail(email)) { msg = 'Scrivi un\'email valida del cliente.'; return draw(); }
    busy = true; msg = 'Creo il cliente…'; draw();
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
  async function regen(id) {
    busy = true; draw();
    const r = await dc().sb.rpc('pro_invite_regen', { p_client: id });
    busy = false;
    if (r.error) { msg = AC().errIt ? AC().errIt(r.error.message) : r.error.message; return draw(); }
    if (r.data) tokens[id] = r.data;
    msg = 'Nuovo link creato: quello precedente non funziona più.';
    await load(); draw();
  }
  function draw() {
    const box = document.getElementById('ciBox'); if (!box || rows === null) return;
    const pend = rows.filter(r => !r.used_at);
    const html = `<h2>Nuovo cliente / Invita cliente</h2>
      <p class="note" style="margin:0">Due modi, entrambi senza passaggi manuali dopo: <b>1)</b> crea tu il cliente qui sotto e mandagli il link personale (sceglie la password ed entra collegato a te); <b>2)</b> mandagli il tuo link con codice: si registra da solo come cliente e risulta collegato.</p>
      <div class="ciF"><label>Nome e cognome<input id="ciName" autocomplete="off" placeholder="es. Mario Rossi"></label>
      <label>Email del cliente<input id="ciEmail" type="email" autocomplete="off" placeholder="es. mario@email.it"></label>
      <span class="ciB"><button type="button" class="btn" data-ci="create" ${busy ? 'disabled' : ''}>${busy ? 'Creo…' : 'Crea cliente e link personale'}</button></span></div>
      ${msg ? `<p class="ciMsg">${esc(msg)}</p>` : ''}
      ${rows.length ? `<div class="ciL">${rows.map(r => { const t = tokens[r.client_id]; const stTxt = AC().inviteState ? AC().inviteState(r) : (r.used_at ? 'primo accesso completato' : 'invitato'); return `<div class="ciR"><span>${esc(r.name || r.email)}<small>${esc(r.email)}</small></span><span class="ciTag">${esc(stTxt)}</span><span class="ciB">${r.used_at ? '' : t ? `<button type="button" class="chip" data-ci="copy:${r.client_id}">Copia link</button><a class="chip" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(waMsg(r.name, t))}">WhatsApp</a><a class="chip" href="mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Il tuo accesso alla app del percorso')}&body=${encodeURIComponent(waMsg(r.name, t))}">Email</a><button type="button" class="chip" data-ci="regen:${r.client_id}">Rigenera link</button>` : `<button type="button" class="chip" data-ci="regen:${r.client_id}">${r.link_at ? 'Nuovo link' : 'Crea link'}</button>`}</span></div>`; }).join('')}</div>
      <p class="note" style="margin:8px 0 0">${pend.length ? pend.length + ' in attesa di primo accesso. ' : ''}I link valgono 60 giorni e una sola volta: rigenerandone uno, il precedente smette di funzionare.</p>` : ''}`;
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
    const sub = host.querySelector('p.sub'); (sub || h).insertAdjacentElement('afterend', box);
    if (rows === null) await load();
    if (failed) { box.remove(); return; }
    draw();
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('#ciBox [data-ci]'); if (!b) return;
    const [a, id] = b.dataset.ci.split(':');
    if (a === 'create') create();
    else if (a === 'regen') regen(id);
    else if (a === 'copy') {
      try { await navigator.clipboard.writeText(link(tokens[id])); b.textContent = 'Copiato'; setTimeout(draw, 1500); } catch (er) { prompt('Copia il link personale:', link(tokens[id])); }
    }
  });
  new MutationObserver(() => { if (!document.getElementById('ciBox')) mount(); }).observe(document.body, { childList: true, subtree: true });
  window.CLIENTINVITE = { reload: async () => { rows = null; failed = false; const b = document.getElementById('ciBox'); if (b) b.remove(); mount(); } };
})();
