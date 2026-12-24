/* msginfo.js (Davide 24/12): «Info messaggio» nei gruppi, come WhatsApp. Usato da Messaggi (chat.js, chat di gruppo) e Community (community.js).
   Cliente: segna consegnato quando la sua app carica i messaggi, letto quando il messaggio è stato davvero sullo schermo per mezzo secondo abbondante.
   Professionista: sotto ogni suo messaggio «Letto da 12 di 33»; al tocco, chi l'ha letto, a chi è arrivato e a chi no, con data e ora.
   Database: supabase/step73-letture-gruppi.sql (com_mark, com_msg_counts, com_msg_info). Se manca, l'etichetta non compare e il resto funziona. */
(function () {
  if (window.MSGINFO) return;
  const SINCE = '2026-12-24T12:30:00Z'; // prima di questa data le letture non venivano registrate
  const DWELL = 700, EVERY = 20000;
  const dc = () => window.DC || {};
  const isPro = () => (dc().prof || {}).role === 'pro';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ini = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const when = d => { const t = new Date(d), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((day(n) - day(t)) / 864e5);
    return (k <= 0 ? 'oggi' : k === 1 ? 'ieri' : t.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' })) + ' ' + t.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); };
  const tick = k => window.CHTICK ? window.CHTICK({ id: 1, read_at: k === 'r' ? SINCE : null, delivered_at: k === 's' ? null : SINCE }, true).replace(/ title="[^"]*"/, '') : '';

  const st = document.createElement('style');
  st.textContent = `.miB{border:0;background:none;color:inherit;font:inherit;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:6px 8px;margin:0 2px 0 0;min-height:32px;border-radius:9px;text-decoration:underline;text-underline-offset:3px;text-decoration-color:color-mix(in srgb,currentColor 45%,transparent)}
.miB:hover,.miB:focus-visible{background:color-mix(in srgb,currentColor 14%,transparent)}
.miB .ch-tk{margin:0;flex:none}.miB[hidden]{display:none}
.miRow{display:flex;justify-content:flex-end}#cmBox .miRow{justify-content:flex-start;color:var(--mut);margin-top:6px}
.miO{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:2147471000;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top,0px) + 14px) 14px calc(var(--sab,0px) + 14px)}
.miD{background:var(--card,var(--bg,#fff));color:var(--ink,#111);border-radius:18px;max-width:460px;width:100%;max-height:100%;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);overflow:hidden}
.miH{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;flex:none}.miH h2{margin:0;font-size:18px;flex:1}
.miH button{border:0;background:var(--ice,#eef4ff);color:inherit;border-radius:50%;width:40px;height:40px;font-size:20px;cursor:pointer;flex:none}
.miC{overflow:auto;padding:0 16px 16px;-webkit-overflow-scrolling:touch}
.miM{background:var(--blu);color:var(--tx-onacc,#fff);border-radius:14px 14px 4px 14px;padding:9px 12px;font-size:14.5px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;max-height:112px;overflow:auto}
.miM small{display:block;text-align:right;font-size:11.5px;opacity:.8;margin-top:3px}
.miS{margin:16px 0 4px;font-size:14px;font-weight:700;display:flex;align-items:center;gap:7px}.miS .ch-tk{margin:0;flex:none}.miS i{font-style:normal;margin-left:auto;font-weight:700;color:var(--mut)}
.miR{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}
.miR .av{width:36px;height:36px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex:none;background-size:cover;background-position:center;overflow:hidden}
.miR .n{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}.miR .t{font-size:13px;color:var(--mut);text-align:right;flex:none;line-height:1.35}.miR .t b{color:var(--ink,#111);font-weight:700}
@media(max-width:700px){.miC{padding-bottom:96px}} /* i tasti flottanti in basso a destra non coprono l'ultima riga */
.miN{font-size:13px;color:var(--mut);margin:10px 0 0;line-height:1.4}`;
  document.head.appendChild(st);

  /* ---- cliente: consegnato e letto ---- */
  const done = { d: new Set(), r: new Set() }; let owner = null, off = false;
  function fresh() { const id = (dc().me || {}).id || null; if (id !== owner) { owner = id; done.d.clear(); done.r.clear(); CNT = {}; } return id; }
  async function mark(ids, read) {
    if (!fresh() || isPro() || off) return;
    const S = read ? done.r : done.d, L = [...new Set(ids.map(Number))].filter(x => x && !S.has(x) && !done.r.has(x)); if (!L.length) return;
    L.forEach(x => S.add(x));
    for (let i = 0; i < L.length; i += 400) { const part = L.slice(i, i + 400);
      let e; try { const r = await dc().sb.rpc('com_mark', { p_ids: part, p_read: !!read }); e = r && r.error; } catch (x) { e = x; }
      if (e) { if (/com_mark|function/i.test(e.message || '')) { off = true; return; } part.forEach(x => S.delete(x)); if (read) { part.forEach(x => late.add(x)); clearTimeout(lateT); lateT = setTimeout(flush, 15000); } } }
  }
  let lateT = 0; const late = new Set(); // letture non partite (rete assente): ritento
  function flush() { if (!late.size) return; const L = [...late]; late.clear(); mark(L, true); }
  addEventListener('online', flush);

  const T = new WeakMap(), W = new WeakMap(); // elemento → timer, elemento → id
  const seen = e => e.isIntersecting && (e.intersectionRatio >= .5 || e.intersectionRect.height >= 110);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(L => L.forEach(e => {
    const el = e.target; clearTimeout(T.get(el)); if (!seen(e)) return T.delete(el);
    T.set(el, setTimeout(() => { if (!el.isConnected) return; if (document.hidden) { io.unobserve(el); hid.add(el); return; } io.unobserve(el); mark([W.get(el)], true); }, DWELL));
  }), { threshold: [0, .1, .25, .5, .75, 1] }) : null;
  const hid = new Set(); // sullo schermo ma con l'app in sottofondo: si riparte quando torna davanti
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; hid.forEach(el => { if (el.isConnected) io.observe(el); }); hid.clear(); });
  // items: [[elemento, messaggio]]
  function watch(items) { if (!io || !fresh() || isPro() || off) return; items.forEach(([el, m]) => { if (!el || !m || m.author === owner || done.r.has(+m.id)) return; W.set(el, +m.id); io.observe(el); }); }
  const delivered = posts => { if (fresh() && !isPro()) mark((posts || []).filter(m => m.author !== owner).map(m => m.id), false); };

  /* ---- professionista: etichetta e finestra ---- */
  let CNT = {}, asked = 0, cntOff = false;
  const label = id => { const c = CNT[id]; if (!c) return ''; const k = c.total && c.seen >= c.total ? 'r' : c.total && c.delivered >= c.total ? 'd' : 's';
    return `${tick(k)}<span>${c.total ? `Letto da ${c.seen} di ${c.total}` : 'Info messaggio'}</span>`; };
  // pulsante da mettere nel messaggio: solo sui messaggi scritti dal professionista
  const btn = m => { fresh(); return isPro() && m.author === owner && !cntOff ? `<div class="miRow" data-nocopy><button type="button" class="miB" data-mi="${m.id}" title="Chi l'ha letto e quando" ${CNT[m.id] ? '' : 'hidden'}>${label(m.id)}</button></div>` : ''; };
  function paint() {
    const ms = document.getElementById('gMs'), end = ms && ms.scrollHeight - ms.scrollTop - ms.clientHeight < 60; // in fondo alla chat si resta in fondo
    document.querySelectorAll('.miB[data-mi]').forEach(b => { const h = label(b.dataset.mi); if (h) { if (b.innerHTML !== h) b.innerHTML = h; b.hidden = false; } });
    if (end) ms.scrollTop = 1e9;
  }
  async function counts(force) {
    if (!fresh() || !isPro() || cntOff) return; const L = [...new Set([...document.querySelectorAll('.miB[data-mi]')].map(b => +b.dataset.mi))].slice(0, 400); if (!L.length) return;
    if (!force && Date.now() - asked < 4000 && L.every(x => CNT[x])) return; asked = Date.now();
    let r; try { r = await dc().sb.rpc('com_msg_counts', { p_ids: L }); } catch (e) { return; }
    if (r.error) { if (/com_msg_counts|function/i.test(r.error.message || '')) cntOff = true; return; }
    (Array.isArray(r.data) ? r.data : []).forEach(x => { CNT[x.post_id] = x; }); paint();
  }
  setInterval(() => { if (!document.hidden && document.querySelector('.miB[data-mi]') && [...document.querySelectorAll('.miB[data-mi]')].some(b => b.isConnected && b.offsetParent)) counts(true); }, EVERY);

  const row = (p, t) => `<div class="miR"><span class="av" data-cid="${esc(p.user_id)}">${esc(ini(p.name))}</span><span class="n">${esc(p.name || 'Senza nome')}</span><span class="t">${t}</span></div>`;
  const sec = (k, title, L, f, note) => L.length ? `<div class="miS" data-ms="${k}">${k === 'x' ? '' : tick(k)}<span>${title}</span><i>${L.length}</i></div>${note ? `<p class="miN" style="margin:0 0 6px">${note}</p>` : ''}${L.map(p => row(p, f(p))).join('')}` : '';
  function body(m, R) {
    const read = R.filter(p => p.read_at), del = R.filter(p => !p.read_at && p.delivered_at), no = R.filter(p => !p.delivered_at && p.on_), out = R.filter(p => !p.delivered_at && !p.on_);
    return (read.length ? '' : '<p class="miN">Ancora nessuno l\'ha letto.</p>')
      + sec('r', 'Letto da', read, p => `<b>${when(p.read_at)}</b><br>arrivato ${when(p.delivered_at)}`)
      + sec('d', 'Arrivato, non ancora letto', del, p => `arrivato<br><b>${when(p.delivered_at)}</b>`)
      + sec('s', 'Non ancora arrivato', no, () => '', 'La loro app non l\'ha ancora scaricato: succede quando la riaprono.')
      + sec('x', 'Fuori dalla Community', out, () => '', 'Sono nel gruppo ma non partecipano alla Community, quindi non vedono il messaggio.')
      + (R.length ? '' : '<p class="miN">In questo gruppo non c\'è ancora nessun cliente.</p>')
      + (m.created_at < SINCE ? '<p class="miN">Messaggio inviato prima che le letture venissero registrate: chi l\'aveva già letto compare qui quando riapre il gruppo, con l\'ora della riapertura.</p>' : '');
  }
  async function open(m) {
    document.querySelectorAll('.miO').forEach(x => x.remove());
    const media = m.media_type || (m.media && m.media[0] && m.media[0].type) || '', ic = /^audio/.test(media) ? '🎤 Vocale' : /^video/.test(media) ? '🎬 Video' : media ? '📷 Foto' : '';
    const o = document.createElement('div'); o.className = 'miO'; o.setAttribute('data-nochat', '');
    o.innerHTML = `<div class="miD" role="dialog" aria-modal="true" aria-label="Info messaggio"><div class="miH"><h2>Info messaggio</h2><button type="button" data-x aria-label="Chiudi">×</button></div><div class="miC"><div class="miM">${esc([ic, m.body].filter(Boolean).join('\n'))}<small>inviato ${when(m.created_at)}</small></div><div data-mil><p class="miN">Carico…</p></div></div></div>`;
    document.body.appendChild(o);
    let iv = 0; const close = () => { clearInterval(iv); removeEventListener('keydown', key); o.remove(); }, key = e => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) close(); });
    let last = '';
    const load = async () => { if (!o.isConnected) return clearInterval(iv); if (document.hidden) return;
      let r; try { r = await dc().sb.rpc('com_msg_info', { p_id: +m.id }); } catch (e) { r = { error: e }; }
      const box = o.querySelector('[data-mil]');
      if (r.error) { if (!last) box.innerHTML = '<p class="miN">Non riesco a leggere le conferme adesso. Riprovo tra poco.</p>'; return; }
      const h = body(m, Array.isArray(r.data) ? r.data : []); if (h !== last) { last = h; box.innerHTML = h; } };
    await load(); iv = setInterval(load, 10000); counts(true);
  }
  // find(id) → messaggio; un solo ascolto per contenitore
  function wire(box, find) { if (!box || box._mi) return; box._mi = 1; box.addEventListener('click', e => { const b = e.target.closest('.miB[data-mi]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const m = find(+b.dataset.mi); if (m) open(m); }); }

  window.MSGINFO = { delivered, watch, btn, counts, open, wire };
})();
