/* Menzioni con @ nei gruppi e in Community, come su WhatsApp (Davide 27/12, r349vg).
   Scrivendo @ compare l'elenco di chi fa parte di quello spazio o gruppo (rpc com_members, step 77), che si restringe mentre si scrive.
   Il messaggio salva chi è taggato in mentions [{id, n}]: il nome si evidenzia e la persona riceve la notifica «ti ha menzionato» (Edge push).
   MENTION.wire(campo, () => ({space, group})) · MENTION.take(ctx, testo) → menzioni o null · MENTION.html(html, menzioni) */
(() => {
  if (window.MENTION) return;
  const st = document.createElement('style');
  st.textContent = `.mtgL{position:fixed;z-index:2147481000;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;background:var(--card,#fff);color:var(--tx,#0b1b33);border:1px solid rgba(11,79,176,.18);border-radius:14px;box-shadow:0 12px 32px rgba(11,40,90,.24);padding:4px}
.mtgL button{display:flex;gap:10px;align-items:center;width:100%;min-height:44px;text-align:left;border:0;background:none;color:inherit;font:inherit;font-size:15px;padding:6px 10px;border-radius:10px;cursor:pointer}
.mtgL button.on,.mtgL button:hover{background:rgba(21,114,232,.13)}
.mtgL i{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font:700 12px/1 inherit;font-style:normal;background:var(--blu,#1572e8);color:#fff}
.mtgL span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mtgL small{opacity:.7;font-size:12px}
.mtgT{font-weight:700;border-radius:6px;padding:0 3px;background:color-mix(in srgb,currentColor 13%,transparent)}
.mtgT.me{background:color-mix(in srgb,currentColor 26%,transparent)}`;
  document.head.appendChild(st);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ini = n => String(n).split(/\s+/).map(x => x[0] || '').slice(0, 2).join('').toUpperCase();
  const dc = () => window.DC || {};
  const C = {}, PICK = {}; // elenco per spazio/gruppo (5 minuti); omonimi: vale la persona scelta dall'elenco
  const keyOf = c => `${(dc().me || {}).id || ''}|${c.space ?? ''}|${c.group ?? ''}`;
  function members(c) {
    const k = keyOf(c), h = C[k]; if (h && Date.now() - h.t < 3e5) return h.p;
    const p = (async () => { const r = await dc().sb.rpc('com_members', { p_space: c.space ?? null, p_group: c.group ?? null }); if (r.error) throw r.error; return (Array.isArray(r.data) ? r.data : []).filter(x => x && x.id && x.name); })().catch(() => { delete C[k]; return []; });
    C[k] = { t: Date.now(), p }; return p;
  }

  /* ---- elenco sopra il campo ---- */
  let box = null, cur = null; // cur = {el, ctx, from, list, i}
  function close() { if (box) box.remove(); box = null; cur = null; }
  // la @ deve stare a inizio testo o dopo uno spazio: le email non aprono l'elenco
  function query(el) { const p = el.selectionStart; if (p == null || p !== el.selectionEnd) return null; const m = /(?:^|[\s(«"'])@([^@\n]{0,40})$/.exec(el.value.slice(0, p)); return m && !/^\s/.test(m[1]) ? { q: m[1], from: p - m[1].length - 1 } : null; }
  function match(L, q) { const f = flat(q).trim(); if (!f) return L; const a = [], b = []; L.forEach(x => { const n = flat(x.name); if (n.startsWith(f)) a.push(x); else if (n.split(' ').some(w => w.startsWith(f))) b.push(x); }); return a.concat(b); }
  async function refresh(el, ctxOf) {
    const s = query(el); if (!s) return cur && cur.el === el ? close() : undefined;
    const ctx = ctxOf(), L = await members(ctx);
    const now = query(el); if (!now || document.activeElement !== el || !el.isConnected) return; // nel frattempo ha scritto altro
    const full = L.some(x => flat(now.q) === flat(x.name) + ' '), list = full ? [] : match(L, now.q);
    if (!list.length) return close();
    cur = { el, ctx, from: now.from, list, i: 0 }; paint();
  }
  function paint() {
    if (!box) { box = document.createElement('div'); box.className = 'mtgL'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Chi vuoi taggare'); box.dataset.noelcolor = ''; box.dataset.keepOpen = ''; box.dataset.nosearch = '';
      box.addEventListener('mousedown', e => e.preventDefault()); // la tastiera resta aperta
      box.addEventListener('click', e => { const b = e.target.closest('[data-mn]'); if (b) pick(+b.dataset.mn); });
      document.body.appendChild(box); }
    box.innerHTML = cur.list.map((x, i) => `<button type="button" role="option" tabindex="-1" data-mn="${i}" aria-selected="${i === cur.i}" class="${i === cur.i ? 'on' : ''}"><i aria-hidden="true">${esc(ini(x.name))}</i><span>${esc(x.name)}</span>${x.coach ? '<small>coach</small>' : ''}</button>`).join('');
    place(); const on = box.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function place() {
    if (!box || !cur) return; const r = cur.el.getBoundingClientRect(); if (!cur.el.isConnected || !r.width) return close();
    const vv = window.visualViewport, top = vv ? vv.offsetTop : 0, bot = top + (vv ? vv.height : innerHeight), up = r.top - top - 14, dn = bot - r.bottom - 14, over = up >= 180 || up >= dn;
    const w = Math.min(Math.max(r.width, 270), innerWidth - 16), H = Math.min(264, Math.max(96, over ? up : dn));
    Object.assign(box.style, { width: w + 'px', maxHeight: H + 'px', left: Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px' });
    box.style.top = (over ? r.top - 6 - Math.min(box.offsetHeight, H) : r.bottom + 6) + 'px';
  }
  function pick(i) {
    const { el, from, ctx, list } = cur, x = list[i]; if (!x) return; const p = el.selectionStart, a = el.value.slice(0, from) + '@' + x.name + ' ', rest = el.value.slice(p).replace(/^ /, '');
    (PICK[keyOf(ctx)] = PICK[keyOf(ctx)] || {})[flat(x.name)] = x.id; close();
    el.value = a + rest; el.focus({ preventScroll: true }); el.setSelectionRange(a.length, a.length); el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function wire(el, ctxOf) {
    if (!el || el._mn) return; el._mn = 1; const go = () => refresh(el, ctxOf);
    el.addEventListener('input', go); el.addEventListener('click', go); el.addEventListener('blur', () => setTimeout(() => { if (cur && cur.el === el && document.activeElement !== el) close(); }, 150));
    el.addEventListener('keydown', e => { if (!cur || cur.el !== el || e.isComposing) return; const n = cur.list.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') cur.i = (cur.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); return pick(cur.i); } else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return close(); } else return;
      e.preventDefault(); e.stopImmediatePropagation(); paint(); }, true);
  }
  addEventListener('scroll', e => { if (box && !box.contains(e.target)) place(); }, true); addEventListener('resize', place); if (window.visualViewport) visualViewport.addEventListener('resize', place);
  addEventListener('hashchange', close);

  /* ---- invio: chi è taggato davvero nel testo (anche scritto a mano o rimasto da una bozza) ---- */
  async function take(ctx, text) {
    let t = String(text || ''); if (!t.includes('@')) return null; const out = [], P = PICK[keyOf(ctx)] || {};
    const L = (await members(ctx)).slice().sort((a, b) => b.name.length - a.name.length || (P[flat(b.name)] === b.id) - (P[flat(a.name)] === a.id));
    for (const x of L) { const re = new RegExp('@' + reEsc(x.name) + '(?![\\p{L}\\p{N}])', 'giu'); if (re.test(t)) { out.push({ id: x.id, n: x.name }); t = t.replace(re, ' '); } }
    return out.length ? out.slice(0, 50) : null;
  }
  // salva la riga con le menzioni; se il database non ha ancora la colonna il messaggio parte lo stesso
  async function insert(sb, table, row, ctx) {
    const m = await take(ctx, row.body); if (!m) return sb.from(table).insert(row).select('*').single();
    const r = await sb.from(table).insert({ ...row, mentions: m }).select('*').single();
    return r.error && /mentions/.test(r.error.message || '') ? sb.from(table).insert(row).select('*').single() : r;
  }
  function html(h, mentions) {
    const L = (Array.isArray(mentions) ? mentions : []).filter(x => x && x.n).sort((a, b) => String(b.n).length - String(a.n).length); if (!L.length || !h) return h;
    const me = (dc().me || {}).id, by = new Map(L.map(x => [esc(x.n).toLowerCase(), x.id])), re = new RegExp('@(' + L.map(x => reEsc(esc(x.n))).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
    return String(h).split(/(<[^>]*>)/).map((s, i) => i % 2 ? s : s.replace(re, (a, n) => `<span class="mtgT${by.get(n.toLowerCase()) === me ? ' me' : ''}">${a}</span>`)).join('');
  }
  window.MENTION = { wire, take, insert, html, members, close };
})();
