/* Barra laterale (computer) e barra in basso (telefono) su misura di ogni utente, coach e cliente.
   Una piccola icona attaccata in cima alla barra apre "Modifica la barra" da qualsiasi sezione:
   voci e gruppi da mostrare o nascondere (le nascoste restano in "Altro"), ordine su/giù, blocchi
   (logo, account, campanella degli avvisi, "Barra", "Stile del menu") più in alto o più in basso.
   Non sposta nodi: usa la proprietà CSS order, così i moduli che ridisegnano la barra (coachpro, account,
   push, nbadge, ...) continuano a funzionare. Scelte per account in profiles.prefs.navEdit (+ copia locale).
   window.NAVED = { off(k, w), sort(keys, w), open(), apply(), get(), reset() } */
(function () {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const isPro = () => { const p = dc().prof; return !!(p && p.role === 'pro'); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); } };
  const SV = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const IC = {
    edit: SV('<path d="M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3"/>'),
    bell: SV('<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'),
    more: SV('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    up: SV('<path d="m18 15-6-6-6 6"/>'), dn: SV('<path d="m6 9 6 6 6-6"/>'),
    eye: SV('<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: SV('<path d="M10.73 5.08a10.74 10.74 0 0 1 11.2 6.57 1 1 0 0 1 0 .7 10.8 10.8 0 0 1-1.44 2.49"/><path d="M14.08 14.16a3 3 0 0 1-4.24-4.24"/><path d="M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14"/><path d="m2 2 20 20"/>'),
    x: SV('<path d="M18 6 6 18M6 6l12 12"/>')
  };

  /* ---------- scelte salvate ---------- */
  // E = { side: {order:[id], vis:{id:bool}, items:[k]}, tabs: null (= come la laterale) | {...} }
  const blank = () => ({ order: [], vis: {}, items: [] });
  let E = { side: blank(), tabs: null };
  const lsKey = () => 'dcNavE:' + ((dc().me && dc().me.id) || 'anon');
  const norm = x => { const o = Object.assign(blank(), x || {}); if (!Array.isArray(o.order)) o.order = []; if (!Array.isArray(o.items)) o.items = []; if (!o.vis || typeof o.vis !== 'object') o.vis = {}; return o; };
  function load() {
    const p = dc().prof, r = p && p.prefs && p.prefs.navEdit;
    let loc = null; try { loc = JSON.parse(localStorage.getItem(lsKey()) || 'null'); } catch (e) {}
    // r143: vince la scelta più recente (at) tra account e copia del dispositivo; senza data, come prima l'account
    let v = r; if (!v || (loc && (+loc.at || 0) > (+r.at || 0))) v = loc || r;
    E = { side: norm(v && v.side), tabs: v && v.tabs ? norm(v.tabs) : null };
  }
  let svT = 0;
  function save() {
    const v = { side: E.side, tabs: E.tabs, at: Date.now() };
    try { localStorage.setItem(lsKey(), JSON.stringify(v)); } catch (e) {}
    clearTimeout(svT);
    svT = setTimeout(() => {
      const d = dc(); if (!(d.sb && d.me && d.prof)) return;
      d.prof.prefs = Object.assign({}, d.prof.prefs || {}, { navEdit: v });
      const put = window.PREFS_PUT ? window.PREFS_PUT('navEdit', v) : d.sb.from('profiles').update({ prefs: d.prof.prefs }).eq('id', d.me.id);
      put.then(r => { if (r && r.error) toast('Barra non salvata sull\'account: ' + (r.error.message || r.error)); }, () => {});
    }, 500);
  }
  const C = w => (w === 'tabs' && E.tabs) ? E.tabs : E.side;

  /* ---------- modello: righe della barra ---------- */
  const BLOCKS = {
    brand: ['Logo e nome', 'side', true],
    nvCfg: ['Pulsante "Barra" (posizione)', 'both', true],
    bell: ['Campanella degli avvisi', 'both', true],
    cpMB: ['Pulsante "Stile del menu"', 'side', true],
    more: ['Altro (le voci nascoste)', 'both', false],
    acc: ['Account: nome, tema, privacy, Esci', 'side', false]
  };
  const DEF_VIS = { bell: false };
  const groups = () => (window.COACHPRO && COACHPRO.groups) || [];
  const navMode = () => (window.COACHPRO && COACHPRO.navModes) ? COACHPRO.navModes().cur : 'tutto'; /* AX r43: default Tutto visibile anche prima che COACHPRO sia pronto */
  const grouped = w => isPro() && groups().length && (w === 'side' || navMode() !== 'tutto');
  const roleKeys = () => { const s = $('side'); return s ? [...s.querySelectorAll('a[data-k]')].filter(a => !a.hidden).map(a => a.dataset.k) : []; };
  const gOf = k => groups().find(g => g[1].includes(k));
  const hasBell = () => !!document.querySelector('.acc [data-push],.accS [data-push]') || !!window.PUSH;
  // righe predefinite, nell'ordine di sempre
  function defRows(w) {
    const keys = roleKeys(), menu = [];
    if (grouped(w)) {
      groups().forEach(([lab, ks]) => { if (ks.some(k => keys.includes(k))) menu.push('g:' + lab); });
      keys.filter(k => !gOf(k)).forEach(k => menu.push('k:' + k));
    } else keys.forEach(k => menu.push('k:' + k));
    if (w === 'side') return ['brand', 'nvCfg', 'bell', ...menu, ...(isPro() ? ['cpMB'] : []), 'more', 'acc'];
    if (cliSimpleDef(w)) { const sk = simpleKeys().map(k => 'k:' + k).filter(id => menu.includes(id)); return [...sk, 'more', ...menu.filter(id => !sk.includes(id)), 'bell', 'nvCfg']; }
    return [...menu, 'more', 'bell', 'nvCfg'];
  }
  // ordine finale: quello scelto, con le righe nuove al loro posto di sempre
  function rows(w) {
    const def = defRows(w), saved = C(w).order.filter(id => def.includes(id)), out = saved.slice();
    def.forEach((id, i) => { if (out.includes(id)) return; let j = -1; for (let p = i - 1; p >= 0; p--) { j = out.indexOf(def[p]); if (j >= 0) break; } out.splice(j + 1, 0, id); });
    return out;
  }
  function itemsOf(w, lab) {
    const g = groups().find(x => x[0] === lab); if (!g) return [];
    const keys = roleKeys(), ks = g[1].filter(k => keys.includes(k)), pref = C(w).items;
    return ks.slice().sort((a, b) => { const ia = pref.indexOf(a), ib = pref.indexOf(b); if (ia < 0 && ib < 0) return ks.indexOf(a) - ks.indexOf(b); if (ia < 0) return 1; if (ib < 0) return -1; return ia - ib; });
  }
  /* r237 (segnalazione Federica «Menu in basso inutilizzabile»): cliente senza personalizzazione
     della barra in basso = barra semplice di default (4 voci + Altro), mai ~22 voci compresse.
     Chi ha gia' personalizzato (E.tabs) resta com'era; le altre sezioni vivono in "Altro". */
  const cliSimpleDef = w => w === 'tabs' && !isPro() && !E.tabs;
  const visId = (w, id) => { const v = C(w).vis[id]; if (v !== undefined) return !!v;
    if (cliSimpleDef(w)) { if (id.startsWith('k:')) return simpleKeys().includes(id.slice(2)); if (id === 'more') return true; if (id === 'nvCfg' || id === 'bell') return false; }
    return DEF_VIS[id] !== false; };
  // voce nascosta in questa barra (sé stessa o il suo gruppo)
  function off(k, w = 'side') { if (!visId(w, 'k:' + k)) return true; const g = gOf(k); return !!(g && grouped(w) && !visId(w, 'g:' + g[0])); }
  function sort(keys, w = 'side') { const g = gOf(keys[0]); return g ? itemsOf(w, g[0]).concat(keys.filter(k => !itemsOf(w, g[0]).includes(k))).filter(k => keys.includes(k)) : keys; }
  const hiddenKeys = w => roleKeys().filter(k => off(k, w));

  /* ---------- applicazione alla barra ---------- */
  const st = document.createElement('style');
  st.textContent = `
nav.side .nvOff,.tabs .nvOff{display:none!important}
nav.side .nvMore,nav.side .nvBell{cursor:pointer}
.tabs .nvMore,.tabs .nvBell{flex:1 0 64px}
.nvMore .ch-badge,.nvMore .n{margin-left:auto}
.tabs .nvMore .n{position:absolute;margin:0}
body.nvBellUp .acc [data-push]{display:none}
nav.side.nvAccTop .acc{position:static;margin:0 0 6px;padding-bottom:12px;border-top:0;border-bottom:1px solid color-mix(in srgb,var(--blk) 80%,white)}
.nvEdB{position:fixed;z-index:13;width:30px;height:30px;border-radius:50%;border:2px solid var(--bg);background:var(--blu);color:#fff;display:none;place-items:center;padding:0;cursor:pointer;box-shadow:0 3px 12px rgba(11,13,18,.3)}
.nvEdB svg{width:16px;height:16px}.nvEdB.on{display:grid}.nvEdB:hover{filter:brightness(1.1)}
.nvE{position:fixed;inset:0;z-index:80;background:rgba(11,13,18,.4);display:flex;justify-content:flex-end;align-items:stretch}
.nvE .bx{background:var(--bg);color:var(--ink);width:min(420px,100%);height:100%;overflow:hidden;padding:18px 16px 16px;box-shadow:-10px 0 40px rgba(0,0,0,.25);display:flex;flex-direction:column;gap:10px}
.nvE .sc{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:flex;flex-direction:column;gap:12px;margin:0 -4px;padding:0 4px 4px}
html:has(.nvE),html:has(.nvMs){overflow:hidden}html:has(.nvE) body,html:has(.nvMs) body{overflow:hidden;overscroll-behavior:none}
.nvE,.nvMs{overscroll-behavior:contain;touch-action:pan-y}
@media(max-width:900px){.nvE{align-items:flex-end}.nvE .bx{height:auto;max-height:88%;max-height:88dvh;width:100%;border-radius:18px 18px 0 0;padding-bottom:calc(20px + var(--sab,0px))}}
.nvE h3{margin:0;font-size:18px;display:flex;align-items:center;gap:8px}.nvE h3 span{flex:1}
.nvE .nvX{border:0;background:var(--ice);color:var(--ink);width:40px;height:40px;border-radius:50%;display:grid;place-items:center;cursor:pointer}.nvE .nvX svg{width:18px;height:18px}
.nvE p.nt{margin:0;color:var(--mut);font-size:13px;line-height:1.4}
.nvE .nvSg{display:flex;gap:6px;flex-wrap:wrap}
.nvE .nvSg button{flex:1 1 0;min-height:42px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:12px;padding:8px 6px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}
.nvE .nvSg button.on{border-color:var(--blu);background:var(--ice);color:var(--blu2,var(--blu))}
.nvE h4{margin:6px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut)}
.nvE label.ck{display:flex;gap:10px;align-items:center;font-size:14px;cursor:pointer}.nvE label.ck input{width:20px;height:20px}
.nvL{display:flex;flex-direction:column;gap:6px}
.nvR{display:flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:12px;padding:6px 6px 6px 10px;background:var(--bg);min-height:48px}
.nvR.off{opacity:.55}.nvR.off .l b{text-decoration:line-through}
.nvR .ic{width:22px;height:22px;flex:none;display:grid;place-items:center;color:var(--mut)}.nvR .ic svg{width:18px;height:18px}
.nvR .l{flex:1;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nvR .l b{font-weight:600;display:block;overflow:hidden;text-overflow:ellipsis}.nvR .l small{display:block;font-weight:500;color:var(--mut);font-size:12px;white-space:normal}
.nvR button{border:1px solid var(--line);background:var(--bg);color:var(--ink);width:38px;height:38px;border-radius:10px;display:grid;place-items:center;cursor:pointer;padding:0;flex:none}
.nvR button svg{width:18px;height:18px}.nvR button:disabled{opacity:.3;cursor:default}
.nvR button.ey.on{color:var(--blu)}
.nvR.grp{background:var(--ice)}
.nvSub{margin:0 0 4px 18px;display:flex;flex-direction:column;gap:6px;border-left:2px solid var(--line);padding-left:8px}
.nvE .ft{display:flex;gap:8px;flex:none;padding-top:4px}
.nvE .ft button{flex:1;min-height:46px;border-radius:12px;font:inherit;font-weight:700;cursor:pointer;border:1.5px solid var(--line);background:var(--bg);color:var(--ink)}
.nvE .ft button.ok{background:var(--blu);border-color:var(--blu);color:#fff}
.nvMs{position:fixed;inset:0;z-index:60;background:rgba(11,13,18,.35);display:flex;align-items:flex-end;justify-content:center}
.nvMs .bx{background:var(--bg);color:var(--ink);width:100%;max-width:460px;border-radius:18px 18px 0 0;padding:16px 16px calc(18px + var(--sab,0px));display:flex;flex-direction:column;gap:6px;max-height:80%;max-height:80dvh;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
@media(min-width:901px){.nvMs{align-items:center}.nvMs .bx{border-radius:18px}}
html.sab .nvE .bx,html.sab .nvMs .bx{padding-bottom:16px}
.nvMs .bx>b{font-size:16px;margin-bottom:4px}
.nvMs a{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;text-decoration:none;color:var(--ink);font-weight:600;min-height:46px;border:1px solid var(--line)}
.nvMs a svg{width:20px;height:20px;flex:none}.nvMs a.on{background:var(--ice);border-color:var(--blu)}
.nvMs a .ch-badge,.nvMs a .n{margin-left:auto}
.nvMs .ed{justify-content:center;color:var(--blu);border-style:dashed}`;
  document.head.appendChild(st);

  function rowOf(el, w) {
    const c = el.classList;
    if (c.contains('brand')) return 'brand';
    if (c.contains('nvCfg')) return 'nvCfg';
    if (c.contains('cpMB')) return 'cpMB';
    if (c.contains('acc')) return 'acc';
    if (c.contains('nvBell')) return 'bell';
    if (c.contains('nvMore')) return 'more';
    if (c.contains('cpGH') && el.dataset.g != null) { const g = groups()[+el.dataset.g]; return g ? 'g:' + g[0] : null; }
    if (c.contains('cpTG') && el.dataset.gi != null) { const g = groups()[+el.dataset.gi]; return g ? 'g:' + g[0] : null; }
    const k = el.dataset.k || (c.contains('cpTI') ? (el.getAttribute('href') || '').slice(1) : '');
    if (k) { const g = gOf(k); return g && grouped(w) ? 'g:' + g[0] : 'k:' + k; }
    return null;
  }
  const setOrd = (el, n) => { if (el.style.order !== String(n)) el.style.order = n; };
  const tog = (el, c, on) => { if (el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); };
  function extras(nav, w) {
    // campanella degli avvisi come voce della barra (apre lo stesso pannello della campanella dell'account)
    let b = nav.querySelector(':scope > .nvBell');
    if (!b) { b = document.createElement('a'); b.href = '#'; b.className = 'nvBell'; b.setAttribute('role', 'button'); b.title = 'Avvisi sul dispositivo'; b.innerHTML = IC.bell + 'Avvisi'; b.onclick = e => { e.preventDefault(); const p = document.querySelector('.acc [data-push]'); if (p) p.click(); else toast('Avvisi non disponibili qui'); }; nav.appendChild(b); }
    tog(b, 'nvOff', !visId(w, 'bell') || !hasBell());
    // "Altro": le voci nascoste restano raggiungibili
    const hk = hiddenKeys(w);
    let m = nav.querySelector(':scope > .nvMore');
    if (!m) { m = document.createElement('a'); m.href = '#'; m.className = 'nvMore'; m.setAttribute('role', 'button'); m.innerHTML = IC.more + '<span class="lb">Altro</span>'; m.onclick = e => { e.preventDefault(); moreSheet(w); }; nav.appendChild(m); }
    tog(m, 'nvOff', !hk.length);
    const cur = location.hash.slice(1); tog(m, 'on', hk.includes(cur));
    const n = window.NB ? hk.reduce((s, k) => s + (k === 'notifiche' ? 0 : NB.count(k)), 0) : 0;
    let bd = m.querySelector('.n'); if (!n) { bd && bd.remove(); } else { if (!bd) { bd = document.createElement('span'); bd.className = 'n ch-badge'; m.appendChild(bd); } if (bd.textContent !== String(n)) bd.textContent = n; }
  }
  function applyNav(nav, w) {
    if (!nav) return;
    extras(nav, w);
    const R = rows(w), pos = {}; R.forEach((id, i) => pos[id] = (i + 1) * 100);
    const iord = {}; R.filter(id => id.startsWith('g:')).forEach(id => itemsOf(w, id.slice(2)).forEach((k, i) => iord[k] = i + 1));
    let last = 0;
    [...nav.children].forEach(el => {
      const id = rowOf(el, w);
      if (id && pos[id] != null) {
        let o = pos[id];
        const k = el.dataset.k || (el.classList.contains('cpTI') ? (el.getAttribute('href') || '').slice(1) : '');
        if (k && id.startsWith('g:')) o += iord[k] || 50;
        setOrd(el, o); last = o;
        if (!el.classList.contains('nvMore') && !el.classList.contains('nvBell')) {
          let hide = false;
          if (k) hide = off(k, w) && !el.hidden; else if (BLOCKS[id] ? BLOCKS[id][2] : true) hide = !visId(w, id);
          tog(el, 'nvOff', hide);
        }
      } else { setOrd(el, last + 1); tog(el, 'nvOff', false); }
    });
    if (w === 'side') {
      const iAcc = R.indexOf('acc'), menuIdx = R.map((id, i) => (id.startsWith('g:') || id.startsWith('k:')) ? i : -1).filter(i => i >= 0);
      const top = menuIdx.length && iAcc < menuIdx[0];
      tog(nav, 'nvAccTop', top);
      const acc = nav.querySelector(':scope > .acc'); if (acc) acc.style.marginTop = iAcc > Math.max(...menuIdx, -1) ? '' : '0';
      tog(document.body, 'nvBellUp', visId('side', 'bell') && hasBell());
    }
  }
  let busy = false, raf = 0;
  function apply() {
    if (busy) return; busy = true;
    try { applyNav($('side'), 'side'); applyNav($('tabs'), 'tabs'); place(); } finally { busy = false; }
  }
  const later = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; apply(); }); };
  function relayout() { if (window.COACHPRO && COACHPRO.nav) COACHPRO.nav(); apply(); }

  /* ---------- icona in cima alla barra ---------- */
  let btn = null;
  const wide = () => matchMedia('(min-width:901px)').matches;
  function place() {
    if (!btn) return;
    const b = document.body, hid = b.classList.contains('nv-h'), side = $('side'), tabs = $('tabs');
    const useSide = wide() && !b.classList.contains('nv-b');
    const nav = useSide ? side : tabs; const r = nav && nav.getBoundingClientRect();
    const show = !!(r && r.width && r.height) && !hid && !document.querySelector('.nvE');
    tog(btn, 'on', show); if (!show) return;
    const R = 15; let x, y;
    if (r.width >= r.height) { x = r.left + 4; y = r.top - 8; } // barra orizzontale: sul bordo, a sinistra (r100: sporge 8 px invece di 15, copre meno la pagina)
    else if (b.classList.contains('nv-r')) { x = r.left - R; y = r.top + 12; } // a destra: sul bordo sinistro, in cima
    else { x = r.right - R; y = r.top + 12; } // a sinistra: sul bordo destro, in cima
    if (b.classList.contains('mobCli') && r.height > r.width) { x = r.left + r.width / 2 - R; y = r.bottom - 46; } // r285: telefono del cliente, barra di lato: in fondo alla barra, non sopra la pagina
    const L = Math.round(x) + 'px', T = Math.round(y) + 'px'; if (btn.style.left !== L) btn.style.left = L; if (btn.style.top !== T) btn.style.top = T;
  }

  /* ---------- "Altro" ---------- */
  function moreSheet(w) {
    document.querySelectorAll('.nvMs').forEach(x => x.remove());
    const cur = location.hash.slice(1), side = $('side');
    const o = document.createElement('div'); o.className = 'nvMs';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Altro"><b>Altro</b>${hiddenKeys(w).map(k => side.querySelector(`a[data-k="${k}"]`)).filter(Boolean).map(a => `<a href="#${a.dataset.k}" data-k="${a.dataset.k}" class="${a.dataset.k === cur ? 'on' : ''}">${a.innerHTML}</a>`).join('')}<a href="#" class="ed" data-ed>${IC.edit} Modifica la barra</a></div>`;
    o.onclick = e => { if (e.target.closest('[data-ed]')) { e.preventDefault(); o.remove(); return open(); } if (e.target === o || e.target.closest('a')) o.remove(); };
    document.body.appendChild(o);
  }

  /* ---------- editor ---------- */
  let ew = 'side';
  const labOf = k => { const a = $('side') && $('side').querySelector(`a[data-k="${k}"]`); if (!a) return k; return (a.dataset.lab || [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')).trim() || k; };
  const icOf = k => { const a = $('side') && $('side').querySelector(`a[data-k="${k}"] svg`); return a ? a.outerHTML : ''; };
  const BLK_IC = { brand: SV('<rect x="4" y="4" width="16" height="16" rx="4"/>'), nvCfg: SV('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/>'), bell: IC.bell, cpMB: SV('<path d="M4 6h16M4 12h16M4 18h16"/>'), more: IC.more, acc: SV('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>') };
  const BLK_NOTE = { bell: 'Accesa: sta qui e non più nel riquadro dell\'account', more: 'Compare solo se nascondi qualcosa', acc: 'In fondo di solito; puoi portarlo in cima' };
  /* barra semplice (segnalazione #14): poche voci fisse in basso, le altre in "Altro"; solo la barra del telefono, si torna indietro con Ripristina */
  function simpleKeys() {
    const keys = roleKeys(), want = isPro() ? ['clienti', 'messaggi', 'piani', 'agenda', 'dashboard'] : ['oggi', 'allenamento', 'nutrizione', 'messaggi'];
    return want.filter(k => keys.includes(k)).slice(0, 4);
  }
  function simplify() {
    const sk = simpleKeys(); if (!sk.length) return; const c = own('tabs');
    roleKeys().forEach(k => { c.vis['k:' + k] = sk.includes(k); });
    groups().forEach(([lab]) => { c.vis['g:' + lab] = false; });
    c.vis.more = true; c.vis.nvCfg = false; c.vis.bell = false; // la posizione della barra resta nel pulsante ✎ e in "Altro" > Modifica la barra
    const R = rows('tabs'), first = [...sk.map(k => 'k:' + k).filter(id => R.includes(id)), 'more'];
    c.order = [...first, ...R.filter(id => !first.includes(id))];
  }
  function rowHtml(w, id, i, n, sub) {
    let ic = '', lab = '', note = '', canHide = true;
    if (id.startsWith('k:')) { const k = id.slice(2); ic = icOf(k); lab = esc(labOf(k)); }
    else if (id.startsWith('g:')) { lab = esc(id.slice(2)); const g = groups().find(x => x[0] === id.slice(2)); ic = g ? icOf(itemsOf(w, g[0])[0]) : ''; note = 'Gruppo'; }
    else { const b = BLOCKS[id]; lab = esc(b[0]); ic = BLK_IC[id] || ''; canHide = b[2]; note = BLK_NOTE[id] || ''; if (id === 'bell' && !hasBell()) note = 'Non disponibile su questo account'; }
    const on = visId(w, id);
    return `<div class="nvR${on ? '' : ' off'}${id.startsWith('g:') ? ' grp' : ''}" data-id="${esc(id)}"${sub ? ` data-sub="${esc(sub)}"` : ''}>
      <span class="ic">${ic}</span><span class="l"><b>${lab}</b>${note ? `<small>${esc(note)}</small>` : ''}</span>
      <button type="button" data-mv="-1" aria-label="Sposta su" title="Sposta su" ${i === 0 ? 'disabled' : ''}>${IC.up}</button>
      <button type="button" data-mv="1" aria-label="Sposta giù" title="Sposta giù" ${i === n - 1 ? 'disabled' : ''}>${IC.dn}</button>
      ${canHide ? `<button type="button" class="ey${on ? ' on' : ''}" data-ey aria-pressed="${on}" aria-label="${on ? 'Nascondi' : 'Mostra'}" title="${on ? 'Nascondi' : 'Mostra'}">${on ? IC.eye : IC.eyeOff}</button>` : '<span style="width:38px"></span>'}</div>`;
  }
  function body() {
    const w = ew, R = rows(w), P = window.NAVPOS ? NAVPOS.get() : { pos: 'l', hid: false };
    const modes = window.COACHPRO && COACHPRO.navModes ? COACHPRO.navModes() : null;
    let h = `<h3><span>Modifica la barra</span><button type="button" class="nvX" data-x aria-label="Chiudi">${IC.x}</button></h3>
      <div class="sc"><p class="nt">Vale per il tuo account, su tutti i dispositivi. Le voci nascoste restano in "Altro".</p>
      <div class="nvSg" role="tablist">${[['side', 'Barra laterale (computer)'], ['tabs', 'Barra in basso (telefono)']].map(([k, t]) => `<button type="button" data-w="${k}" class="${k === w ? 'on' : ''}" role="tab" aria-selected="${k === w}">${t}</button>`).join('')}</div>`;
    if (w === 'tabs') h += `<label class="ck"><input type="checkbox" data-same ${E.tabs ? '' : 'checked'}> Uguale alla barra laterale</label>`;
    h += `<h4>Posizione</h4><div class="nvSg">${[['l', 'Sinistra'], ['b', 'In basso'], ['r', 'Destra']].map(([k, t]) => `<button type="button" data-pos="${k}" class="${P.pos === k && !P.hid ? 'on' : ''}">${t}</button>`).join('')}<button type="button" data-pos="h" class="${P.hid ? 'on' : ''}">Nascosta</button></div>`;
    if (modes) h += `<h4>Stile del menu</h4><div class="nvSg">${modes.list.map(([k, t]) => `<button type="button" data-md="${k}" class="${modes.cur === k ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>`;
    if (w === 'tabs') { const sk = simpleKeys(); if (sk.length) h += `<h4>Barra semplice</h4><p class="nt">Tieni in basso solo ${esc(sk.map(labOf).join(', '))}; tutte le altre sezioni restano in "Altro".</p><div class="nvSg"><button type="button" data-simple>Usa la barra semplice</button></div>`; }
    h += `<h4>Voci e blocchi</h4><p class="nt">Frecce per spostare più in alto o più in basso, occhio per mostrare o nascondere.</p><div class="nvL">`;
    R.forEach((id, i) => {
      if (!BLOCKS[id] || BLOCKS[id][1] === 'both' || BLOCKS[id][1] === w) {
        h += rowHtml(w, id, i, R.length);
        if (id.startsWith('g:')) { const ks = itemsOf(w, id.slice(2)); h += `<div class="nvSub">${ks.map((k, j) => rowHtml(w, 'k:' + k, j, ks.length, id)).join('')}</div>`; }
      }
    });
    h += `</div></div><div class="ft"><button type="button" data-rs>Ripristina com'era</button><button type="button" class="ok" data-x>Fatto</button></div>`;
    return h;
  }
  function draw() { const o = document.querySelector('.nvE .bx'); if (!o) return; const sc = o.querySelector('.sc'), y = sc ? sc.scrollTop : 0; o.innerHTML = body(); const s2 = o.querySelector('.sc'); if (s2) s2.scrollTop = y; }
  function own(w) { if (w === 'tabs' && !E.tabs) { const def = cliSimpleDef(w); E.tabs = JSON.parse(JSON.stringify(E.side));
      if (def) { const sk = simpleKeys(); roleKeys().forEach(k => { E.tabs.vis['k:' + k] = sk.includes(k); }); E.tabs.vis.more = true; E.tabs.vis.nvCfg = false; E.tabs.vis.bell = false;
        const R = rows('tabs'); E.tabs.order = R; } } return C(w); }
  function move(w, id, d, sub) {
    const c = own(w);
    if (sub) { const lab = sub.slice(2), ks = itemsOf(w, lab), k = id.slice(2), i = ks.indexOf(k), j = i + d; if (j < 0 || j >= ks.length) return; ks.splice(i, 1); ks.splice(j, 0, k);
      const rest = c.items.filter(x => !ks.includes(x)); c.items = [...rest, ...ks]; }
    else { const R = rows(w), i = R.indexOf(id); let j = i + d;
      // salta i blocchi che in questa barra non si vedono
      while (j >= 0 && j < R.length && BLOCKS[R[j]] && BLOCKS[R[j]][1] !== 'both' && BLOCKS[R[j]][1] !== w) j += d;
      if (j < 0 || j >= R.length) return; R.splice(i, 1); R.splice(j, 0, id); c.order = R; }
  }
  function open(w) {
    document.querySelectorAll('.nvE,.nvMs').forEach(x => x.remove());
    ew = w || (wide() && !document.body.classList.contains('nv-b') ? 'side' : 'tabs');
    const o = document.createElement('div'); o.className = 'nvE'; o.dataset.noic = ''; o.dataset.nosearch = '';
    o.innerHTML = `<div class="bx" role="dialog" aria-label="Modifica la barra">${body()}</div>`;
    const close = () => { o.remove(); place(); };
    o.addEventListener('click', e => {
      if (e.target === o || e.target.closest('[data-x]')) return close();
      const t = e.target.closest('button,input'); if (!t) return;
      if (t.dataset.w) { ew = t.dataset.w; return draw(); }
      if (t.matches('[data-same]')) { E.tabs = t.checked ? null : JSON.parse(JSON.stringify(E.side)); save(); relayout(); return draw(); }
      if (t.dataset.pos) { if (!window.NAVPOS) return; if (t.dataset.pos === 'h') NAVPOS.hide(); else NAVPOS.set(t.dataset.pos); setTimeout(() => { apply(); draw(); }, 30); return; }
      if (t.dataset.md) { setTimeout(() => { relayout(); draw(); }, 30); return; } // lo gestisce coachpro.js
      if (t.matches('[data-simple]')) { simplify(); save(); relayout(); draw(); return toast('Barra semplice attiva: le altre sezioni sono in "Altro". "Ripristina com\'era" la riporta come prima'); }
      if (t.matches('[data-rs]')) { E = { side: blank(), tabs: null }; save(); if (window.NAVPOS) NAVPOS.set(null); relayout(); draw(); return toast('Barra ripristinata'); }
      const r = t.closest('.nvR'); if (!r) return; const id = r.dataset.id, sub = r.dataset.sub;
      if (t.dataset.mv) { move(ew, id, +t.dataset.mv, sub); save(); relayout(); draw(); const nb = document.querySelector(`.nvE .nvR[data-id="${CSS.escape(id)}"] [data-mv="${t.dataset.mv}"]`); if (nb && !nb.disabled) nb.focus(); return; }
      if (t.matches('[data-ey]')) { const c = own(ew); c.vis[id] = !visId(ew, id); if (c.vis[id] === (DEF_VIS[id] !== false)) delete c.vis[id]; save(); relayout(); draw(); }
    });
    o.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    document.body.appendChild(o); place();
    const f = o.querySelector('[data-x]'); if (f) f.focus();
  }

  /* ---------- avvio ---------- */
  function init() {
    load();
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'nvEdB'; btn.dataset.noic = '';
    btn.setAttribute('aria-label', 'Modifica la barra'); btn.title = 'Modifica la barra: voci, ordine, blocchi';
    btn.innerHTML = IC.edit; btn.onclick = () => open(); document.body.appendChild(btn);
    const mo = new MutationObserver(() => { if (!busy) later(); });
    ['side', 'tabs'].forEach(id => { const n = $(id); if (n) mo.observe(n, { childList: true }); });
    new MutationObserver(() => later()).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', later); addEventListener('hashchange', later); addEventListener('dc-nb', later);
    addEventListener('dc-auth', () => { load(); relayout(); });
    addEventListener('dc-prof', () => { load(); relayout(); }); // r143: arriva il profilo aggiornato dal server
    apply(); setTimeout(apply, 400);
  }
  window.NAVED = { off, sort, open, apply, get: () => JSON.parse(JSON.stringify(E)), reset: () => { E = { side: blank(), tabs: null }; save(); relayout(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
