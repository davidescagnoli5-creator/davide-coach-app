/* Inviti primo accesso (coach): link personale per i clienti importati che non hanno ancora scelto la password.
   Usa le rpc first_access_pending / first_access_links (supabase-step17e). Si aggancia alla lista in #caCl. */
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  let rows = null, links = {}, open = false, busy = false, failed = false;
  const st = document.createElement('style');
  st.textContent = `#faBox{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:8px 0 14px;background:var(--ice,#E7F1FD)}
#faBox .faH{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}#faBox b{font-size:15px}
#faBox .faL{display:grid;gap:6px;margin-top:10px;max-height:420px;overflow:auto}#faBox .faR{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--bg,#fff);border-radius:10px;padding:8px 10px}
#faBox .faR span{flex:1;min-width:160px}#faBox .faR small{display:block;color:var(--mu,#667)}#faBox .faB{display:flex;gap:6px;flex-wrap:wrap}`;
  document.head.appendChild(st);
  const url = t => location.origin + '/?primo=' + t;
  const msg = (n, t) => `Ciao ${n ? n.split(' ')[0] : ''}, da oggi seguiamo il percorso nella mia nuova app. Trovi già piano, schede e storico. Apri questo link personale e scegli la password (non condividerlo): ${url(t)}`;

  async function loadRows() {
    const r = await dc().sb.rpc('first_access_pending');
    if (r.error) { failed = true; rows = []; return; }
    rows = r.data || [];
  }
  async function make(ids) {
    busy = true; draw();
    const r = await dc().sb.rpc('first_access_links', { p_clients: ids || null });
    busy = false;
    if (r.error) { alert('Non riesco a creare i link: ' + r.error.message); return draw(); }
    (r.data || []).forEach(x => { links[x.client_id] = x.token; });
    await loadRows(); open = true; draw();
  }
  function draw() {
    const box = document.getElementById('faBox'); if (!box || !rows) return;
    if (!rows.length) { failed = true; box.remove(); return; }
    const n = rows.length, ready = rows.filter(r => links[r.client_id]).length;
    const html = `<div class="faH"><span><b>Primo accesso: ${n} ${n === 1 ? 'cliente deve' : 'clienti devono'} ancora entrare</b><br><small class="note">Ognuno riceve un link personale: lo apre, sceglie la password ed entra. Senza link nessuno può attivare l'account al posto suo.</small></span>
      <span class="faB">${ready < n ? `<button type="button" class="btn" data-fa="all" ${busy ? 'disabled' : ''}>${busy ? 'Preparo…' : ready ? 'Crea i link mancanti' : 'Crea i link'}</button>` : ''}${ready ? `<button type="button" class="btn ghost" data-fa="copyall">Copia tutti</button>` : ''}<button type="button" class="btn ghost" data-fa="tog">${open ? 'Nascondi' : 'Mostra elenco'}</button></span></div>
      ${open ? `<div class="faL">${rows.map(r => { const t = links[r.client_id]; return `<div class="faR"><span>${esc(r.name || r.email)}<small>${esc(r.email)}${!t && r.link_at ? ' · link già creato, per vederlo creane uno nuovo' : ''}</small></span><span class="faB">${t ? `<button type="button" class="chip" data-fa="copy:${r.client_id}">Copia link</button><a class="chip" href="mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('La tua nuova app del percorso')}&body=${encodeURIComponent(msg(r.name, t))}">Email</a><a class="chip" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg(r.name, t))}">WhatsApp</a>` : `<button type="button" class="chip" data-fa="one:${r.client_id}">${r.link_at ? 'Nuovo link' : 'Crea link'}</button>`}</span></div>`; }).join('')}</div>
      <p class="note" style="margin:8px 0 0">I link valgono 60 giorni e una sola volta. Se ne crei uno nuovo, quello vecchio smette di funzionare. Dopo che il cliente ha scelto la password sparisce da qui.</p>` : ''}`;
    if (box.innerHTML !== html) box.innerHTML = html;
  }
  async function mount() {
    const host = document.getElementById('caCl'); if (!host) return;
    const h = host.querySelector('h1'); if (!h || h.textContent.trim() !== 'Clienti' || document.getElementById('faBox') || failed) return;
    const D = dc(); if (!D.sb || !D.prof || D.prof.role !== 'pro') return;
    if (rows && !rows.length) return;
    const box = document.createElement('div'); box.id = 'faBox';
    const sub = host.querySelector('p.sub'); (sub || h).insertAdjacentElement('afterend', box);
    if (!rows) await loadRows();
    if (!rows.length) { failed = true; box.remove(); return; } // senza clienti in attesa non rimonta più: prima entrava in un ciclo infinito e la pagina del coach si bloccava
    draw();
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('#faBox [data-fa]'); if (!b) return;
    const [a, id] = b.dataset.fa.split(':');
    if (a === 'tog') { open = !open; draw(); }
    else if (a === 'all') make(rows.filter(r => !links[r.client_id]).map(r => r.client_id));
    else if (a === 'one') make([id]);
    else if (a === 'copy' || a === 'copyall') {
      const txt = a === 'copy' ? url(links[id]) : rows.filter(r => links[r.client_id]).map(r => `${r.name || ''}\t${r.email}\t${url(links[r.client_id])}`).join('\n');
      try { await navigator.clipboard.writeText(txt); b.textContent = 'Copiato'; setTimeout(() => draw(), 1500); } catch (er) { prompt('Copia il link:', txt); }
    }
  });
  new MutationObserver(() => { if (!document.getElementById('faBox')) mount(); }).observe(document.body, { childList: true, subtree: true });
  window.FIRSTACCESS = { reload: async () => { rows = null; failed = false; const b = document.getElementById('faBox'); if (b) b.remove(); mount(); } };
})();
