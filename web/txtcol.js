/* Colori delle scritte (finestra Aspetto).
   - Generali: T.txt = { ink, mut, head, onbg }: testo, testo secondario, titoli; onbg = scritte appoggiate sullo sfondo
     ('auto' = contrasto automatico sopra l'immagine, 'off', oppure un colore).
   - Singole scritte: T.ov = [{ s, c }]: selettore CSS stabile (per sezione #v-... o per tutte .view) e colore.
   Le scritte "sullo sfondo" sono quelle senza nessun riquadro pieno dietro: le segna scan() con data-onbg. */
(function () {
  const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : null;
  const lum = h => { const n = parseInt(h.slice(1), 16), f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
  const DK = { ink: '#eef3fa', mut: '#9aa7ba' };
  let T = { txt: {}, ov: [] };
  const tag = document.createElement('style'); tag.id = 'dcTxt'; document.head.appendChild(tag);
  const base = document.createElement('style');
  base.textContent = `[data-onbg=l]{color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.55),0 0 14px rgba(0,0,0,.35)}
[data-onbg=l]:is(.note,.sub,small,span.note){color:rgba(255,255,255,.9)!important}
[data-onbg=d]{color:#0b0d12!important;text-shadow:0 1px 2px rgba(255,255,255,.6),0 0 14px rgba(255,255,255,.45)}
[data-onbg=d]:is(.note,.sub,small,span.note){color:#2b3445!important}
html.dcBgOn [data-onbgb]{background:var(--bg)!important;box-shadow:0 2px 8px rgba(0,0,0,.18)}
.dcPkBar{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147483000;background:var(--blk);color:#fff;border-radius:14px;padding:8px 8px 8px 14px;display:flex;gap:10px;align-items:center;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:calc(100vw - 20px)}
.dcPkBar button{border:0;border-radius:10px;padding:8px 14px;background:var(--blu);color:#fff;font-weight:700;min-height:38px}
.dcPkBox{position:fixed;z-index:2147482999;pointer-events:none;border:2px solid var(--blu);border-radius:8px;box-shadow:0 0 0 4px color-mix(in srgb,var(--blu) 25%,transparent);transition:all .08s}
.dcPkPop{position:fixed;z-index:2147483001;background:var(--bg);color:var(--ink);border-radius:16px;padding:14px;width:min(320px,calc(100vw - 20px));box-shadow:0 18px 50px rgba(0,0,0,.35);font-size:14px}
.dcPkPop b{display:block;margin-bottom:8px}.dcPkPop .sw{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.dcPkPop .sw button{width:36px;height:36px;border-radius:50%;border:2px solid var(--line);padding:0;cursor:pointer}.dcPkPop .sw button[aria-pressed=true]{outline:3px solid var(--blu);outline-offset:2px}
.dcPkPop .sw label{width:36px;height:36px;border-radius:50%;overflow:hidden;border:2px dashed var(--line);display:grid;place-items:center;cursor:pointer;font-size:18px}.dcPkPop .sw input{opacity:0;position:absolute;width:1px;height:1px}
.dcPkPop .ft{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap}.dcPkPop .ft button{border-radius:10px;padding:8px 12px;min-height:38px;font-weight:700;border:1.5px solid var(--line);background:var(--bg);color:var(--ink)}
.dcPkPop .ft button.ok{background:var(--blu);border-color:var(--blu);color:#fff}.dcPkPop label.chk2{display:flex;gap:8px;align-items:center;font-size:13px}
.thTx{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}.thTx label{display:flex;flex-direction:column;align-items:flex-start;gap:4px;border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;font-weight:600;position:relative}
.thTx input[type=color]{width:100%;height:30px;border:0;padding:0;background:none;cursor:pointer}.thTx small{font-weight:400;color:var(--mut);font-size:11.5px}
.thTx .rs{position:absolute;top:4px;right:6px;border:0;background:none;color:var(--mut);font-size:15px;padding:2px;cursor:pointer;min-height:0}
@media(max-width:520px){.thTx{grid-template-columns:1fr 1fr}}`;
  document.head.appendChild(base);

  function css(t) {
    const x = t.txt || {}, out = [];
    const I = hex(x.ink), M = hex(x.mut), H = hex(x.head);
    const two = (v, d) => `light-dark(${v},${lum(v) > 0.4 ? v : d})`;
    const root = [];
    if (I) root.push(`--ink:${two(I, DK.ink)}`);
    if (M) root.push(`--mut:${two(M, DK.mut)}`);
    if (root.length) out.push(`:root{${root.join(';')}}`);
    if (H) out.push(`:is(h1,h2,h3,h4){color:${two(H, 'var(--ink)')}}`);
    const O = hex(x.onbg);
    if (O) out.push(`[data-onbg]{color:${O}!important;text-shadow:0 1px 2px ${lum(O) > 0.4 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.6)'},0 0 14px ${lum(O) > 0.4 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.45)'}}`);
    (t.ov || []).forEach(o => { const c = hex(o.c); if (c && o.s && valid(o.s)) out.push(`:is(${o.s}),:is(${o.s}) :not(svg,svg *){color:${c}!important}`); });
    return out.join('\n');
  }
  const valid = s => { try { document.querySelector(s); return true; } catch (e) { return false; } };

  // --- scritte appoggiate sullo sfondo ---
  const clear = c => !c || c === 'transparent' || /rgba?\([^)]*,\s*0\)$/.test(c);
  let marked = new Set();
  const mode = () => { const o = (T.txt || {}).onbg; return hex(o) ? 'color' : o === 'off' ? 'off' : 'auto'; };
  const active = () => mode() === 'color' || (mode() === 'auto' && document.documentElement.classList.contains('dcBgOn'));
  function scan() {
    const now = new Set();
    if (active()) {
      const root = document.querySelector('.view.on') || document.querySelector('main'); const memo = new Map();
      const onBg = el => { const path = []; let a = el, r = true;
        while (a && a !== document.body && a !== document.documentElement) { if (memo.has(a)) { r = memo.get(a); break; } path.push(a); const s = getComputedStyle(a); if (!clear(s.backgroundColor) || s.backgroundImage !== 'none') { r = false; break; } a = a.parentElement; }
        path.forEach(p => memo.set(p, r)); return r; };
      if (root) root.querySelectorAll('h1,h2,h3,h4,p,span,b,strong,small,label,em,li,div,a,button').forEach(e => {
        if (!e.offsetParent) return;
        if (e.matches('button,a.btn,.btn')) { if (e.parentElement && onBg(e.parentElement) && clear(getComputedStyle(e).backgroundColor)) { e.setAttribute('data-onbgb', ''); now.add(e); } return; }
        if (e.closest('button,.btn,svg')) return;
        let own = false; for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) { own = true; break; }
        if (!own || !onBg(e)) return; now.add(e); if (!e.hasAttribute('data-onbg')) e.setAttribute('data-onbg', '');
      });
    }
    marked.forEach(e => { if (!now.has(e)) { e.removeAttribute('data-onbg'); e.removeAttribute('data-onbgb'); } });
    marked = now; tone();
  }
  // contrasto automatico: luminosità dell'immagine (con la sua trasparenza, sopra il colore) proprio dietro a ogni scritta
  let map = null, mapW = 0, mapH = 0;
  const K = 12;
  function buildMap() {
    map = null; const L = document.getElementById('dcBgL'), im = L && !L.hidden && L.querySelector('img');
    if (!im || !im.complete || !im.naturalWidth) return;
    mapW = Math.ceil(innerWidth / K); mapH = Math.ceil(innerHeight / K);
    const cv = document.createElement('canvas'); cv.width = mapW; cv.height = mapH; const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = getComputedStyle(document.body).backgroundColor || '#fff'; g.fillRect(0, 0, mapW, mapH);
    const r = im.getBoundingClientRect(); g.globalAlpha = +getComputedStyle(im).opacity || 1;
    try { g.drawImage(im, r.left / K, r.top / K, r.width / K, r.height / K); map = g.getImageData(0, 0, mapW, mapH).data; } catch (e) { map = null; }
  }
  function lumAt(r) {
    if (!map) return null;
    const x0 = Math.max(0, Math.floor(r.left / K)), x1 = Math.min(mapW - 1, Math.ceil(r.right / K)), y0 = Math.max(0, Math.floor(r.top / K)), y1 = Math.min(mapH - 1, Math.ceil(r.bottom / K));
    if (x1 < x0 || y1 < y0) return null; let s = 0, n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * mapW + x) * 4; s += lum('#' + ((1 << 24) | (map[i] << 16) | (map[i + 1] << 8) | map[i + 2]).toString(16).slice(1)); n++; }
    return n ? s / n : null;
  }
  function tone() {
    const auto = mode() === 'auto';
    marked.forEach(e => { if (!e.hasAttribute('data-onbg')) return; if (!auto) { e.setAttribute('data-onbg', 'c'); return; }
      const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const L = lumAt(r); e.setAttribute('data-onbg', L == null ? '' : L < 0.38 ? 'l' : 'd'); });
  }
  let st = 0; const later = (ms = 180) => { clearTimeout(st); st = setTimeout(() => { buildMap(); scan(); }, ms); };
  let rq = 0; addEventListener('scroll', () => { if (!marked.size || mode() !== 'auto') return; cancelAnimationFrame(rq); rq = requestAnimationFrame(tone); }, { passive: true, capture: true });
  addEventListener('resize', () => later(250)); addEventListener('hashchange', () => later(120)); addEventListener('dc-theme', () => later(60)); addEventListener('dc-bg', () => later(30));
  const boot = () => { new MutationObserver(ms => { for (const m of ms) if (!(m.target.closest && m.target.closest('.dcPkPop,.dcPkBar,.thO'))) return later(); }).observe(document.body, { childList: true, subtree: true }); later(400); };
  if (document.body) boot(); else addEventListener('DOMContentLoaded', boot);

  function apply(t) { T = t || T; tag.textContent = css(T); later(40); }

  // --- selettore stabile di una scritta ---
  const SKIP = /^(on|active|open|sel|hover|drag|show|focus|err|ok|lk.*|dcPk.*)$/;
  function selOf(el, onlySec) {
    const parts = []; let x = el;
    while (x && x.nodeType === 1 && x !== document.body) {
      if (x.classList.contains('view') && x.id) { parts.unshift(onlySec ? '#' + CSS.escape(x.id) : '.view'); break; }
      if (onlySec && x.id && !/\d{3,}/.test(x.id)) { parts.unshift('#' + CSS.escape(x.id)); break; } // per tutte le sezioni niente id: vale la stessa posizione in ogni pagina
      let s = x.tagName.toLowerCase(); const cl = [...x.classList].filter(c => !SKIP.test(c) && !/\d{4,}/.test(c)).slice(0, 3);
      s += cl.map(c => '.' + CSS.escape(c)).join('');
      const p = x.parentElement;
      if (p && [...p.children].filter(c => c.matches(s)).length > 1) s += `:nth-of-type(${[...p.children].filter(c => c.tagName === x.tagName).indexOf(x) + 1})`;
      parts.unshift(s); x = p;
    }
    if (x === document.body) parts.unshift('body');
    return parts.join(' > ');
  }

  // --- scelta di una singola scritta ---
  let picking = false;
  function pick() {
    if (picking) return; picking = true;
    const bar = document.createElement('div'); bar.className = 'dcPkBar'; bar.innerHTML = '<span>Tocca la scritta da colorare</span><button type="button">Fine</button>';
    const box = document.createElement('div'); box.className = 'dcPkBox'; box.hidden = true;
    document.body.append(box, bar);
    let pop = null, cur = null;
    const mine = e => e.closest && e.closest('.dcPkBar,.dcPkPop');
    const target = e => { let t = e.target; if (!t || t.nodeType !== 1 || mine(t) || t === document.body || t === document.documentElement) return null; if (t.closest('svg')) t = t.closest('svg').parentElement; return t; };
    const frame = t => { const r = t.getBoundingClientRect(); Object.assign(box.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' }); box.hidden = false; };
    const over = e => { if (pop) return; const t = target(e); if (t) frame(t); else box.hidden = true; };
    const stop = e => { if (mine(e.target)) return; if (!/^(pointer|mouse|touch)/.test(e.type)) e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); }; // sul tocco niente preventDefault, altrimenti il telefono non genera il click
    const click = e => { if (mine(e.target)) return; stop(e); const t = target(e); if (!t) return; if (pop) closePop(); frame(t); openPop(t); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); pop ? closePop(true) : end(); } };
    const opts = { capture: true };
    ['pointerdown', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'submit', 'dblclick', 'contextmenu'].forEach(k => addEventListener(k, stop, opts));
    addEventListener('click', click, opts); addEventListener('mouseover', over, opts); addEventListener('keydown', key, opts);
    function end() {
      if (pop) closePop(true);
      ['pointerdown', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'submit', 'dblclick', 'contextmenu'].forEach(k => removeEventListener(k, stop, opts));
      removeEventListener('click', click, opts); removeEventListener('mouseover', over, opts); removeEventListener('keydown', key, opts);
      bar.remove(); box.remove(); picking = false;
    }
    bar.querySelector('button').onclick = end;
    function openPop(el) {
      const inSec = !!el.closest('.view[id]');
      const blu = getComputedStyle(document.documentElement).getPropertyValue('--blu').trim();
      const now = hex(cssColorToHex(getComputedStyle(el).color)) || '#000000';
      cur = { el, sec: inSec, start: JSON.stringify(T.ov || []) };
      const found = () => (T.ov || []).find(o => o.s === selOf(el, true) || o.s === selOf(el, false));
      const f = found(); if (f && /^\.view|^body/.test(f.s)) cur.sec = false;
      const SW = [['#ffffff', 'Bianco'], ['#0b0d12', 'Nero'], [hex(cssColorToHex(blu)) || '#1572e8', 'Colore principale'], ['#566173', 'Grigio'], ['#f5b04a', 'Oro'], ['#e8553f', 'Corallo']];
      pop = document.createElement('div'); pop.className = 'dcPkPop';
      pop.innerHTML = `<b>Colore di questa scritta</b><div class="sw">${SW.map(([c, n]) => `<button type="button" data-c="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join('')}<label title="Altro colore">🎨<input type="color" value="${f ? f.c : now}"></label></div>
        ${inSec ? `<label class="chk2"><input type="checkbox" id="dcPkS" ${cur.sec ? 'checked' : ''}> Solo in questa sezione</label>` : ''}
        <div class="ft"><button type="button" data-a="rm">Colore normale</button><button type="button" data-a="x">Annulla</button><button type="button" class="ok" data-a="ok">Fatto</button></div>`;
      document.body.appendChild(pop);
      const r = el.getBoundingClientRect(), pr = pop.getBoundingClientRect();
      let top = r.bottom + 10; if (top + pr.height > innerHeight - 8) top = Math.max(8, r.top - pr.height - 10);
      pop.style.top = top + 'px'; pop.style.left = Math.max(10, Math.min(innerWidth - pr.width - 10, r.left)) + 'px';
      let chosen = f ? f.c : null;
      const set = c => { chosen = c; const sec = pop.querySelector('#dcPkS'); cur.sec = sec ? sec.checked : false;
        const sA = selOf(el, true), sB = selOf(el, false); const ov = (JSON.parse(cur.start)).filter(o => o.s !== sA && o.s !== sB);
        if (c) ov.push({ s: cur.sec ? sA : sB, c }); T = Object.assign({}, T, { ov }); tag.textContent = css(T);
        pop.querySelectorAll('.sw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c)); };
      if (chosen) pop.querySelectorAll('.sw button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === chosen));
      pop.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.c) set(b.dataset.c);
        if (b.dataset.a === 'rm') { set(null); }
        if (b.dataset.a === 'x') closePop(true);
        if (b.dataset.a === 'ok') { if (window.TH && TH.set) TH.set({ ov: T.ov }); closePop(false); } });
      pop.addEventListener('input', e => { if (e.target.type === 'color') set(e.target.value); });
      pop.addEventListener('change', e => { if (e.target.id === 'dcPkS') set(chosen); });
    }
    function closePop(undo) { if (undo && cur) { T = Object.assign({}, T, { ov: JSON.parse(cur.start) }); tag.textContent = css(T); } if (pop) pop.remove(); pop = null; cur = null; box.hidden = true; }
  }
  function cssColorToHex(c) { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return m ? '#' + [m[1], m[2], m[3]].map(v => (+v).toString(16).padStart(2, '0')).join('') : c; }

  // --- sezione "Scritte" nella finestra Aspetto (cur.txt e cur.ov modificati sul posto) ---
  function editor(host, cur, live, onPick) {
    const draw = () => {
      const x = cur.txt = cur.txt || {}; const rs = getComputedStyle(document.documentElement);
      const val = (k, v) => hex(x[k]) || hex(cssColorToHex(v)) || '#000000';
      const F = [['ink', 'Testo', 'scritte normali', val('ink', rs.getPropertyValue('--ink'))], ['mut', 'Secondario', 'note, date, dettagli', val('mut', rs.getPropertyValue('--mut'))], ['head', 'Titoli', 'intestazioni', val('head', rs.getPropertyValue('--ink'))]];
      const o = x.onbg, n = (cur.ov || []).length;
      host.innerHTML = `<h3>Scritte</h3><div class="thTx">${F.map(([k, l, d, v]) => `<label>${l}<small>${d}</small><input type="color" data-tx="${k}" value="${v}">${x[k] ? `<button type="button" class="rs" data-txr="${k}" title="Torna al colore del tema">↺</button>` : ''}</label>`).join('')}</div>
        <p class="note" style="margin:10px 0 6px">Scritte appoggiate sullo sfondo (titoli e frasi fuori dalle finestrelle)</p>
        <div class="thS"><button type="button" data-ob="auto" class="${!o || o === 'auto' ? 'on' : ''}">Automatico</button><button type="button" data-ob="#ffffff" class="${o === '#ffffff' ? 'on' : ''}">Chiare</button><button type="button" data-ob="#0b0d12" class="${o === '#0b0d12' ? 'on' : ''}">Scure</button><label class="${hex(o) && o !== '#ffffff' && o !== '#0b0d12' ? 'on' : ''}" style="display:inline-flex;gap:6px;align-items:center;border:1.5px solid var(--line);border-radius:99px;padding:4px 10px;font-size:14px">Colore <input type="color" data-ob2 value="${hex(o) || '#ffffff'}" style="width:28px;height:24px;border:0;padding:0;background:none"></label><button type="button" data-ob="off" class="${o === 'off' ? 'on' : ''}">Come il testo</button></div>
        <p class="note" style="margin:6px 0 0;font-size:12.5px">Automatico: sopra l'immagine diventano chiare o scure in base a cosa c'è dietro, con un'ombra leggera.</p>
        <div class="thS" style="margin-top:10px"><button type="button" id="thPk">🖌️ Cambia il colore di una singola scritta</button>${n ? `<button type="button" id="thOvR">Togli i ${n === 1 ? 'colori a 1 scritta' : 'colori alle ' + n + ' scritte'}</button>` : ''}</div>`;
    };
    host.addEventListener('input', e => { const k = e.target.dataset.tx; if (k) { cur.txt[k] = e.target.value; live(); }
      if (e.target.hasAttribute('data-ob2')) { cur.txt.onbg = e.target.value; live(); host.querySelectorAll('[data-ob]').forEach(b => b.classList.remove('on')); } });
    host.addEventListener('change', e => { if (e.target.dataset.tx || e.target.hasAttribute('data-ob2')) draw(); });
    host.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.txr) { delete cur.txt[b.dataset.txr]; live(); draw(); }
      if (b.dataset.ob) { cur.txt.onbg = b.dataset.ob; live(); draw(); }
      if (b.id === 'thOvR') { cur.ov = []; live(); draw(); }
      if (b.id === 'thPk') onPick(); });
    draw();
    return draw;
  }

  window.TXT = { apply, editor, pick, selOf, scan: () => { buildMap(); scan(); } };
  if (window.TH && TH.get) apply(TH.get());
})();
