/* Nomi dei clienti cliccabili ovunque (lato professionista).
   Dove compare il nome e cognome di un tuo cliente (chat, dashboard, notifiche, piani, questionari, testi dei messaggi…)
   il nome diventa un collegamento alla sua scheda cliente. Tasto destro / pressione prolungata: piccolo menu
   con Scheda cliente, Chat in finestra (fchat.js) e Chat in Messaggi.
   Regole: si toccano solo nodi di testo, mai #side (regola anti-loop), campi di input, editor, link e pulsanti
   (dove il clic ha già un'altra funzione); lavoro idempotente (un nome già avvolto non si riavvolge). */
(() => {
  if (window.CNLINK) return;
  const css = `.cnL{cursor:pointer;text-decoration:underline dotted;text-decoration-color:color-mix(in srgb,currentColor 45%,transparent);text-underline-offset:3px;border-radius:4px}
.cnL:hover{text-decoration:underline;text-decoration-color:currentColor;color:var(--blu,#1572e8)}
.cnL:focus-visible{outline:2px solid var(--blu,#1572e8);outline-offset:1px}
.cnMn{position:fixed;z-index:2147482000;background:var(--card,#fff);color:var(--tx,#0b1b33);border:1px solid rgba(11,79,176,.15);border-radius:12px;box-shadow:0 12px 32px rgba(11,40,90,.22);padding:6px;min-width:210px;font:500 14px/1.3 inherit}
.cnMn b{display:block;padding:6px 10px 4px;font-size:12px;opacity:.65;font-weight:600}
.cnMn button{display:flex;gap:8px;align-items:center;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;padding:9px 10px;border-radius:8px;cursor:pointer}
.cnMn button:hover{background:rgba(21,114,232,.09)}
@media print{.cnL{text-decoration:none}.cnMn{display:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const SKIP_SEL = '#side,script,style,noscript,textarea,input,select,option,svg,canvas,code,pre,a,button,label,summary,[contenteditable],[contenteditable="true"],[role=button],[role=tab],[role=option],[role=menuitem],[data-p],[onclick],.cnL,.cnMn,[data-nocn],.fcBub,#ciBox,#faBox';
  let clients = []; // {id, name}
  let re = null, byName = new Map(), on = false, timer = 0;
  const queue = new Set();
  const norm = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const isPro = () => !!(window.DC && DC.prof && DC.prof.role === 'pro' && DC.me);

  function setClients(list) {
    const seen = new Map();
    (list || []).forEach(c => { const n = String(c && c.name || '').replace(/\s+/g, ' ').trim(); if (!c || !c.id || n.length < 5 || !/\s/.test(n)) return; const k = norm(n); if (seen.has(k) && seen.get(k).id !== c.id) seen.set(k, null); else if (!seen.has(k)) seen.set(k, { id: c.id, name: n }); });
    byName = new Map([...seen].filter(([, v]) => v)); // omonimi: nessun collegamento (non si sa a chi portare)
    clients = [...byName.values()];
    const L = clients.map(c => c.name).sort((a, b) => b.length - a.length).map(n => escRe(n).replace(/ /g, '\\s+'));
    re = L.length ? new RegExp('(^|[^\\p{L}\\p{N}])(' + L.join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null;
    scanAll();
  }

  function skipEl(el) { return !el || !!el.closest(SKIP_SEL); }
  function wrapText(node) {
    if (!re || !node.parentNode) return;
    const t = node.nodeValue; if (!t || t.length < 5) return;
    re.lastIndex = 0; if (!re.test(t)) return;
    if (skipEl(node.parentElement)) return;
    re.lastIndex = 0;
    const frag = document.createDocumentFragment(); let last = 0, m, hit = false;
    while ((m = re.exec(t))) {
      const start = m.index + m[1].length, name = m[2], c = byName.get(norm(name)); if (!c) continue;
      if (start > last) frag.appendChild(document.createTextNode(t.slice(last, start)));
      const s = document.createElement('span'); s.className = 'cnL'; s.dataset.cnid = c.id; s.tabIndex = 0; s.setAttribute('role', 'link'); s.title = 'Apri la scheda di ' + c.name; s.textContent = name;
      frag.appendChild(s); last = start + name.length; hit = true;
    }
    if (!hit) return;
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
  function scan(root) {
    if (!re || !root) return;
    if (root.nodeType === 3) return wrapText(root);
    if (root.nodeType !== 1 || skipEl(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue && n.nodeValue.length >= 5 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const L = []; let n; while ((n = w.nextNode())) L.push(n);
    L.forEach(wrapText);
  }
  function scanAll() { if (on && re) scan(document.body); }
  function flush() { timer = 0; const L = [...queue]; queue.clear(); L.forEach(n => { if (n.isConnected) scan(n); }); }
  const mo = new MutationObserver(recs => {
    if (!on || !re) return;
    for (const r of recs) {
      if (r.type === 'characterData') { queue.add(r.target); continue; }
      r.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList && n.classList.contains('cnL')) return; queue.add(n); });
    }
    if (queue.size && !timer) timer = setTimeout(flush, 120);
  });

  async function load() {
    if (!isPro()) { on = false; mo.disconnect(); return; }
    const { sb, me } = DC;
    let L = [];
    try { const r = await sb.from('profiles').select('id,name,deleted_at').eq('pro_id', me.id); L = (r.data || []).filter(x => !x.deleted_at); if (r.error) { const r2 = await sb.from('profiles').select('id,name').eq('pro_id', me.id); L = r2.data || []; } } catch (e) {}
    try { const k = await sb.from('coach_clients').select('client_id,name').eq('pro_id', me.id); (k.data || []).forEach(x => { if (x.client_id && x.name && !L.find(y => y.id === x.client_id)) L.push({ id: x.client_id, name: x.name }); }); } catch (e) {}
    L = L.filter(x => x.id !== me.id); // mai il professionista stesso
    if (!on) { on = true; mo.observe(document.body, { childList: true, subtree: true, characterData: true }); }
    setClients(L);
  }
  addEventListener('dc-auth', () => setTimeout(load, 300));
  if (window.DC && DC.me) setTimeout(load, 300);
  setInterval(() => { if (isPro() && document.visibilityState === 'visible') load(); }, 10 * 60 * 1000); // nuovi clienti

  const nameOf = id => (clients.find(c => c.id === id) || {}).name || '';
  function openCard(id) {
    if (window.COACHAPP && COACHAPP.open) { COACHAPP.open(id, 'sum'); return; }
    location.hash = '#clienti';
  }
  let menu = null;
  const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
  function showMenu(id, x, y) {
    closeMenu();
    menu = document.createElement('div'); menu.className = 'cnMn'; menu.dataset.keepOpen = ''; menu.setAttribute('role', 'menu');
    menu.innerHTML = `<b></b><button type="button" data-m="card">👤 Apri scheda cliente</button><button type="button" data-m="float">💬 Chat in finestra (resta aperta)</button><button type="button" data-m="chat">↗ Chat in Messaggi</button>${window.VIEWAS_OPEN ? '<button type="button" data-m="viewas">👁 Entra nell\'app come lui/lei</button>' : ''}`;
    menu.querySelector('b').textContent = nameOf(id);
    document.body.appendChild(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    menu.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; closeMenu();
      if (m === 'viewas') { window.VIEWAS_OPEN(id, nameOf(id)); return; }
      if (m === 'card') openCard(id); else if (m === 'float') window.FCHAT ? FCHAT.open(id, nameOf(id)) : window.chatOpen && chatOpen(id); else if (window.chatOpen) chatOpen(id); else location.hash = '#messaggi'; };
  }
  document.addEventListener('click', e => {
    if (menu && !e.target.closest('.cnMn')) closeMenu();
    const s = e.target.closest && e.target.closest('.cnL'); if (!s) return;
    e.preventDefault(); e.stopPropagation();
    const id = s.dataset.cnid;
    // dalla chat in Messaggi il nome porta alla scheda e la chat resta aperta in una finestra flottante (fchat.js)
    if (s.closest('.ch-hd') && window.FCHAT && location.hash === '#messaggi') FCHAT.open(id, nameOf(id));
    openCard(id);
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); const s = e.target.closest && e.target.closest('.cnL'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); s.click(); } });
  document.addEventListener('contextmenu', e => { const s = e.target.closest && e.target.closest('.cnL'); if (!s) return; e.preventDefault(); showMenu(s.dataset.cnid, e.clientX, e.clientY); });
  addEventListener('hashchange', closeMenu);

  window.CNLINK = { reload: load, clients: () => clients.slice(), nameOf, open: openCard, scan: scanAll, set: setClients };
})();
