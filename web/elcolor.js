/* Colore per singolo elemento, stile Canva: tasto destro (desktop) o pressione lunga (touch) su una casella o un testo
   apre il menu colore (testo + sfondo, palette + selettore libero, ripristina predefinito).
   Le scelte vivono nel tema personale (profiles.prefs.theme.el, via TH.setEl): restano al reload e sugli altri dispositivi.
   Il click normale non cambia: il menu si apre solo con tasto destro o pressione lunga.
   In blocco (16/12): "Applica a" sceglie Solo questo / Questo gruppo / Tutta la sezione / Tutta l'app. Le regole di gruppo
   stanno nello stesso T.el con chiave 'grp:<livello>|<selettore CSS>' (livello a=app, s=sezione, g=gruppo): valgono anche
   per gli elementi che compaiono dopo. Precedenza: app < sezione < gruppo < singolo elemento (le scelte singole restano).
   "Rendi leggibile" mette sfondo bianco e, se serve, testo scuro su tutto l'ambito scelto. */
(function () {
  const PAL = ['#0b0d12', '#5b6472', '#ffffff', '#1572e8', '#0f9d6e', '#7b4dff', '#e8553f', '#c28a12', '#c62828', '#1b7f3a', '#e7f1fd', '#fff3cd', '#fdece8', '#e3f6ee', '#efe9ff', '#eceff3'];
  const SKIP = 'input,textarea,select,[contenteditable="true"],.ecM,.thO,.cvOv,.gcOv,.cvPop,.voiceOv';
  const CAND = 'h1,h2,h3,h4,p,span,b,strong,small,button,a,li,td,th,label,.cpI,.gcB,.cvE,.cvChip,.card,.chip,.btn,div';
  let menu = null, target = null, suppressClick = false;

  function colorable(el) {
    if (!el || el === document.body || el === document.documentElement) return null;
    let n = el.nodeType === 1 ? el : el.parentElement;
    if (!n || n.closest(SKIP)) return null;
    n = n.closest(CAND);
    if (!n || n === document.body) return null;
    // per i div generici richiedi testo diretto o ruolo da casella, così il tasto destro resta libero sui contenitori
    if (n.tagName === 'DIV') {
      const own = [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      const box = /(^|\s)(cpI|gcB|cvE|cvChip|card|chip|btn|box|tile|row|item)(\s|$)/.test(n.className || '');
      if (!own && !box) { const up = n.parentElement && n.parentElement.closest('button,a,li,.cpI,.gcB,.card'); return up || null; }
    }
    return n;
  }
  // voci delle barre (laterale e in basso): la posizione tra i fratelli cambia a ogni apertura (moduli che
  // aggiungono voci, Altro, Avvisi, ordine scelto in "Modifica la barra") e il testo contiene il numero degli
  // avvisi: la chiave usa l'identità della voce (data-k o la sua classe), così il colore resta dopo la riapertura
  const NAVID = { side: 1, tabs: 1 };
  function navAnchor(el) {
    const nav = el.closest && el.closest('nav#tabs,nav#side'); if (!nav) return null;
    let a = el; while (a && a.parentElement !== nav) a = a.parentElement;
    if (!a || a === nav) return null;
    const id = a.dataset && a.dataset.k ? 'k:' + a.dataset.k : ['nvCfg', 'nvMore', 'nvBell', 'brand', 'cpMB', 'acc'].find(c => a.classList.contains(c));
    return id && NAVID[nav.id] ? { nav, a, id } : null;
  }
  function navKey(el) {
    const n = navAnchor(el); if (!n) return '';
    if (el === n.a) return 'nav:' + n.nav.id + ':' + n.id;
    const cls = (el.className && typeof el.className === 'string') ? el.className.trim().split(/\s+/).filter(c => c && !/^on$|^sel$|^n$|^ch-badge$/.test(c)).slice(0, 2).join('.') : '';
    return 'nav:' + n.nav.id + ':' + n.id + '>' + el.tagName.toLowerCase() + (cls ? '.' + cls : '');
  }
  // chiavi salvate prima di r143 (con :nth-of-type e testo): si usano solo se riconducibili a una sola voce
  const strip = k => k.replace(/:nth-of-type\(\d+\)/g, '').replace(/\|\|(.*?)\d*$/, '||$1');
  function legacy(els) {
    const cnt = {}, val = {};
    Object.keys(els).forEach(k => { if (!/^nav#(tabs|side)>/.test(k)) return; const s = strip(k); cnt[s] = (cnt[s] || 0) + 1; val[s] = els[k]; });
    const out = {}; Object.keys(cnt).forEach(s => { if (cnt[s] === 1) out[s] = val[s]; });
    return out;
  }
  function keyOf(el) {
    const nk = navKey(el); if (nk) return nk;
    // chiave stabile per le card rigenerate a ogni render (Agenda, schede, libreria): data-dck è l'identità
    // dell'elemento (id appuntamento/evento/esercizio), non cambia con ordine, filtri o ricaricamenti
    if (el.dataset && el.dataset.dck) return 'dck:' + el.dataset.dck;
    const anc = el.closest && el.closest('[data-dck]');
    if (anc && anc !== el) {
      const cls = (el.className && typeof el.className === 'string') ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.') : '';
      const own = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      return 'dck:' + anc.dataset.dck + '>' + el.tagName.toLowerCase() + (cls ? '.' + cls : '') + '|' + own;
    }
    const seg = [];
    let n = el;
    while (n && n !== document.body && seg.length < 8) {
      let s = n.tagName.toLowerCase();
      if (n.id) { seg.unshift(s + '#' + n.id); break; }
      const cls = (n.className && typeof n.className === 'string') ? n.className.trim().split(/\s+/).filter(c => c && !/^on$|^sel$/.test(c)).slice(0, 2) : [];
      if (cls.length) s += '.' + cls.join('.');
      const sib = n.parentElement ? [...n.parentElement.children].filter(c => c.tagName === n.tagName) : [];
      if (sib.length > 1) s += ':nth-of-type(' + (sib.indexOf(n) + 1) + ')';
      seg.unshift(s);
      n = n.parentElement;
    }
    const disc = (el.dataset && (el.dataset.a || el.dataset.gc)) || '';
    const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return seg.join('>') + '|' + disc + '|' + txt;
  }
  function oldKey(el) {
    const seg = []; let n = el;
    while (n && n !== document.body && seg.length < 8) {
      let s = n.tagName.toLowerCase();
      if (n.id) { seg.unshift(s + '#' + n.id); break; }
      const cls = (n.className && typeof n.className === 'string') ? n.className.trim().split(/\s+/).filter(c => c && !/^on$|^sel$/.test(c)).slice(0, 2) : [];
      if (cls.length) s += '.' + cls.join('.');
      seg.unshift(s); n = n.parentElement;
    }
    const disc = (el.dataset && (el.dataset.a || el.dataset.gc)) || '';
    return seg.join('>') + '|' + disc + '|' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  }
  // i colori scritti direttamente nell'elemento dal suo modulo (es. il rosso di "Elimina utente") vengono ricordati
  // la prima volta e rimessi quando la scelta si toglie o non tocca quella proprietà
  function applyOne(el, v) {
    if (v && el.dataset.dcO === undefined) el.dataset.dcO = JSON.stringify(['color', 'background', 'font-weight'].map(p => [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]));
    const o = el.dataset.dcO ? JSON.parse(el.dataset.dcO) : null;
    const put = (i, prop, val) => { if (val) el.style.setProperty(prop, val, 'important'); else if (o && o[i][0]) el.style.setProperty(prop, o[i][0], o[i][1]); else el.style.removeProperty(prop); };
    put(0, 'color', v && v.fg);
    put(1, 'background', v && v.bg);
    put(2, 'font-weight', v && [400, 500, 600, 700, 800].includes(+v.w) ? String(+v.w) : '');
    if (v) el.dataset.dcEl = '1'; else { delete el.dataset.dcEl; delete el.dataset.dcO; }
  }
  const STATE = /^(on|sel|active|open|cur|show|hidden|dis|is-|has-|ecHi|hmB|clxP)/;
  const sigOf = n => { const cls = (n.className && typeof n.className === 'string') ? n.className.trim().split(/\s+/).filter(c => c && !STATE.test(c)).slice(0, 3) : []; return { tag: n.tagName.toLowerCase(), cls, s: n.tagName.toLowerCase() + cls.map(c => '.' + CSS.escape(c)).join('') }; };
  function scopesOf(el) {
    const me = sigOf(el), out = [{ lv: 'o', label: 'Solo questo' }];
    const qa = sel => { try { return document.querySelectorAll(sel).length; } catch (e) { return 0; } };
    // gruppo: i fratelli simili nello stesso contenitore (es. la riga di pulsanti della scheda cliente)
    let p = el.parentElement, depth = 0, psel = '';
    while (p && p !== document.body && depth < 4) {
      if (p.id) { psel = '#' + CSS.escape(p.id); break; }
      const ps = sigOf(p); if (ps.cls.length) { psel = ps.s; break; }
      p = p.parentElement; depth++;
    }
    if (psel) { const sel = psel + (depth === 0 ? ' > ' : ' ') + me.s; const n = qa(sel); if (n > 1) out.push({ lv: 'g', sel, n, label: 'Questo gruppo' }); }
    const sec = el.closest('section.view[id]');
    if (sec) { const sel = '#' + CSS.escape(sec.id) + ' ' + me.s; const n = qa(sel); if (n > 1 && !out.some(o => o.n === n)) out.push({ lv: 's', sel, n, label: 'Tutta la sezione' }); }
    if (me.cls.length) { const n = qa(me.s); if (n > 1) out.push({ lv: 'a', sel: me.s, n, label: "Tutta l'app" }); }
    return out;
  }
  const ORD = { a: 0, s: 1, g: 2 };
  /* r225 (Davide 19/12): un colore del testo scelto per "Tutta l'app" o "Tutta la sezione" (es. bianco sulle note) finiva anche
     sulle finestrelle chiare, dove spariva (titoli dei grafici del sonno). Lì dove il testo non si leggerebbe, quell'elemento tiene
     il colore normale; la scelta resta salvata e vale dove lo sfondo la rende leggibile. Le scelte su un singolo elemento non cambiano. */
  const rgbHex = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); if (p.length > 3 && p[3] < .85) return null; return '#' + p.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join(''); };
  function bgBehind(el) { for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.backgroundImage && cs.backgroundImage !== 'none') return null; const h = rgbHex(cs.backgroundColor); if (h) return h; } return rgbHex(getComputedStyle(document.body).backgroundColor) || null; }
  function unreadable(el, fg) { const f = /^#[0-9a-f]{6}$/i.test(fg) ? fg : null, b = bgBehind(el); if (!f || !b) return false; const L = h => { const v = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; const x = L(f), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) < 2.2; }
  function applyAll() {
    const els = (window.TH && TH.els()) || {};
    const want = new Map();
    const grp = Object.keys(els).filter(k => k.startsWith('grp:')).sort((x, y) => ORD[x[4]] - ORD[y[4]]);
    const wide = new Set(); // r225: elementi colorati solo da una regola "Tutta l'app" o "Tutta la sezione"
    grp.forEach(k => { const sel = k.slice(k.indexOf('|') + 1); let list = []; try { list = document.querySelectorAll(sel); } catch (e) {}
      list.forEach(el => { if (el.closest('.ecM')) return; want.set(el, Object.assign(want.get(el) || {}, els[k])); if (k[4] === 'a' || k[4] === 's') wide.add(el); else wide.delete(el); }); });
    let lg = null;
    if (Object.keys(els).some(k => !k.startsWith('grp:'))) document.querySelectorAll(CAND).forEach(el => {
      let v = els[keyOf(el)];
      if (!v && navAnchor(el)) { lg = lg || legacy(els); v = lg[strip(oldKey(el))]; }
      if (v) want.set(el, Object.assign(want.get(el) || {}, v)); });
    document.querySelectorAll('[data-dc-el]').forEach(el => { if (!want.has(el)) applyOne(el, null); });
    want.forEach((v, el) => { if (v.fg && !v.bg && wide.has(el) && !els[keyOf(el)] && unreadable(el, v.fg)) { v = Object.assign({}, v); delete v.fg; el.dataset.dcLow = '1'; } else delete el.dataset.dcLow; applyOne(el, v); });
  }
  let moT = null;
  const mo = new MutationObserver(() => { clearTimeout(moT); moT = setTimeout(applyAll, 250); });
  function watch() { mo.observe(document.body, { childList: true, subtree: true }); applyAll(); }
  if (document.body) watch(); else addEventListener('DOMContentLoaded', watch);
  addEventListener('dc-theme', () => setTimeout(applyAll, 60));

  const hiOff = () => document.querySelectorAll('.ecHi').forEach(x => x.classList.remove('ecHi'));
  function closeMenu() { if (menu) { menu.remove(); menu = null; } hiOff(); target = null; document.documentElement.classList.remove('ecOpen'); }
  const lum = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return 1; const v = [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16) / 255).map(c => c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function openMenu(el, x, y) {
    closeMenu(); target = el;
    const els0 = TH.els() || {}, scopes = scopesOf(el);
    // parte dall'ambito più stretto che ha già una regola su questo elemento
    let sc = els0[keyOf(el)] ? scopes[0] : ([...scopes].reverse().find(o => o.sel && els0['grp:' + o.lv + '|' + o.sel]) || scopes[0]);
    const keyFor = o => o.lv === 'o' ? keyOf(el) : 'grp:' + o.lv + '|' + o.sel;
    let k = keyFor(sc), cur = Object.assign({}, els0[k] || {});
    const cs = getComputedStyle(el);
    const toHex = c => { if (/rgba\([^)]*,\s*0\)|transparent/.test(c || '')) return '#ffffff'; const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c || ''); return m ? '#' + m.slice(1, 4).map(v => (+v).toString(16).padStart(2, '0')).join('') : '#1572e8'; };
    const fgNow = () => cur.fg || toHex(getComputedStyle(el).color), bgNow = () => cur.bg || toHex(getComputedStyle(el).backgroundColor);
    menu = document.createElement('div'); menu.className = 'ecM';
    menu.innerHTML = `<style>.ecM{position:fixed;z-index:100000;background:var(--bg);color:var(--ink);border:1.5px solid var(--line);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.28);padding:14px;width:280px;max-height:calc(100vh - 16px);overflow:auto;font:inherit}
.ecM h4{margin:0 0 2px;font-size:14px}.ecM p{margin:0 0 10px;font-size:12px;color:var(--mut)}
.ecM .ecS{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.ecM .ecS button{width:26px;height:26px;border-radius:50%;border:1.5px solid rgba(0,0,0,.18);cursor:pointer;padding:0}
.ecM .ecR{display:flex;gap:8px;align-items:center;margin:4px 0 2px}.ecM .ecR b{font-size:13px;flex:1}
.ecM input[type=color]{width:40px;height:32px;border:0;padding:0;background:none;cursor:pointer}
.ecM .ecW,.ecM .ecA{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px}.ecM .ecW button,.ecM .ecA button{border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:6px 10px;font:inherit;font-size:13px;cursor:pointer;min-height:34px}.ecM .ecW button.on,.ecM .ecA button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.ecM .ecA button i{font-style:normal;opacity:.75;margin-left:4px}
.ecM .ecL{width:100%;margin:4px 0 10px;border:1.5px solid var(--blu);background:#fff;color:#0b0d12;border-radius:12px;padding:9px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:38px}
.ecM .ecWarn{font-size:12px;color:#b45309;margin:-4px 0 6px}
.ecM .ecF{display:flex;gap:8px;margin-top:12px}.ecM .ecF button{flex:1;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:8px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:38px}
.ecM .ecF button.ecOk{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
html.ecOpen #asFab,html.ecOpen #fcBtn{visibility:hidden!important}
.ecHi{outline:2px dashed var(--blu,#1572e8)!important;outline-offset:2px!important}</style>
<h4>Colore e spessore elemento</h4><p>${(el.textContent || '').trim().slice(0, 46).replace(/</g, '&lt;') || 'Casella selezionata'}</p>
${scopes.length > 1 ? `<div class="ecR"><b>Applica a</b></div><div class="ecA" id="ecA">${scopes.map((o, i) => `<button type="button" data-i="${i}" class="${o === sc ? 'on' : ''}">${o.label}${o.n ? `<i>(${o.n})</i>` : ''}</button>`).join('')}</div>` : ''}
<div class="ecWarn" id="ecWarn" hidden>Testo poco leggibile su questo sfondo</div>
<button type="button" class="ecL" id="ecLeg">Rendi leggibile (sfondo bianco)</button>
<div class="ecR"><b>Colore testo</b><input type="color" id="ecFg" value="${fgNow()}"></div><div class="ecS" data-t="fg">${PAL.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
<div class="ecR"><b>Colore sfondo</b><input type="color" id="ecBg" value="${bgNow()}"></div><div class="ecS" data-t="bg">${PAL.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>
<div class="ecR"><b>Spessore testo</b></div><div class="ecW" id="ecW">${[['', 'Predefinito'], [400, '400'], [500, '500'], [600, '600'], [700, '700'], [800, '800']].map(([v, l]) => `<button type="button" data-w="${v}" style="font-weight:${v || 400}">${l}</button>`).join('')}</div><div class="ecF"><button type="button" id="ecReset">Ripristina predefinito</button><button type="button" class="ecOk" id="ecDone">Fatto</button></div>`;
    document.body.appendChild(menu); document.documentElement.classList.add('ecOpen'); // i pulsanti flottanti (Dave, chat) non coprono «Fatto»
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    const $m = s => menu.querySelector(s);
    const paint = () => {
      $m('#ecFg').value = fgNow(); $m('#ecBg').value = bgNow();
      menu.querySelectorAll('#ecW button').forEach(b => b.classList.toggle('on', String(cur.w || '') === String(b.dataset.w)));
      // avviso contrasto solo quando lo sfondo dell'elemento è pieno (con sfondo trasparente sopra un'immagine non si può misurare)
      const bgc = getComputedStyle(el).backgroundColor, solid = /rgb\(/.test(bgc) || /rgba\([^)]*,\s*1\)/.test(bgc);
      $m('#ecWarn').hidden = !(solid && ratio(toHex(getComputedStyle(el).color), toHex(bgc)) < 3);
      hiOff(); if (sc.sel) { try { document.querySelectorAll(sc.sel).forEach(n => n.classList.add('ecHi')); } catch (e) {} }
    };
    const save = () => { const has = cur.fg || cur.bg || cur.w; TH.setEl(k, has ? cur : null); applyAll(); paint(); };
    const ea = $m('#ecA'); if (ea) ea.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; sc = scopes[+b.dataset.i]; k = keyFor(sc); cur = Object.assign({}, (TH.els() || {})[k] || {}); ea.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); paint(); });
    $m('#ecLeg').addEventListener('click', () => { cur.bg = '#ffffff'; const f = cur.fg || toHex(getComputedStyle(el).color); if (ratio(f, '#ffffff') < 4.5) cur.fg = '#0b0d12'; save(); /* il testo resta il suo (anche il rosso di Elimina) se su bianco si legge */ });
    menu.querySelectorAll('.ecS').forEach(s => s.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cur[s.dataset.t] = b.dataset.c; save(); }));
    $m('#ecFg').addEventListener('input', e => { cur.fg = e.target.value; save(); });
    $m('#ecBg').addEventListener('input', e => { cur.bg = e.target.value; save(); });
    $m('#ecW').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; if (b.dataset.w) cur.w = +b.dataset.w; else delete cur.w; save(); });
    $m('#ecReset').addEventListener('click', () => { delete cur.fg; delete cur.bg; delete cur.w; save(); closeMenu(); });
    $m('#ecDone').addEventListener('click', closeMenu);
    menu.addEventListener('pointerdown', e => e.stopPropagation());
    paint();
  }
  /* Modalità "Personalizza colori" (Davide 16/12, dopo il feedback di Tiziano): la pressione lunga non apre più i colori
     per sbaglio. Il menu si apre:
     - in modalità Personalizza colori (accesa da Aspetto): ogni tocco su un elemento apre il pannello, niente altro si attiva;
       barra in alto «Stai personalizzando i colori · Fine»;
     - con pressione lunga / tasto destro solo per chi l'ha scelto in Aspetto (profiles.prefs.lpColor === true, predefinito spento).
     I colori già salvati restano sempre applicati. */
  const lpOn = () => { const p = window.DC && DC.prof && DC.prof.prefs; if (p && typeof p.lpColor === 'boolean') return p.lpColor; try { return localStorage.getItem('ecLp') === '1'; } catch (e) { return false; } };
  let modeOn = false, bar = null;
  function mode(on) {
    on = !!on; if (on === modeOn) return; modeOn = on; closeMenu();
    document.documentElement.classList.toggle('ecMode', on);
    if (on) {
      bar = document.createElement('div'); bar.className = 'ecBar'; bar.setAttribute('data-keep-open', ''); bar.setAttribute('role', 'status');
      bar.innerHTML = `<style>.ecBar{position:fixed;z-index:100001;left:8px;right:8px;margin:0 auto;width:fit-content;top:calc(env(safe-area-inset-top,0px) + 8px);display:flex;align-items:center;gap:10px;background:#0b0d12;color:#fff;border-radius:99px;padding:8px 8px 8px 16px;box-shadow:0 10px 30px rgba(0,0,0,.3);font:600 14px/1.25 system-ui,-apple-system,sans-serif;max-width:calc(100vw - 16px)}
.ecBar span{min-width:0}.ecBar small{display:block;font-weight:500;opacity:.8;font-size:12px}.ecBar button{border:0;background:#fff;color:#0b0d12;border-radius:99px;padding:8px 16px;font:inherit;font-weight:800;cursor:pointer;min-height:38px;flex:none}
html.ecMode body *:not(.ecBar):not(.ecBar *):not(.ecM):not(.ecM *){cursor:crosshair}</style><span>🎨 Stai personalizzando i colori<small>Tocca un elemento per cambiarne colore e spessore</small></span><button type="button" id="ecEnd">Fine</button>`;
      document.body.appendChild(bar);
      bar.querySelector('#ecEnd').addEventListener('click', e => { e.stopPropagation(); mode(false); });
    } else if (bar) { bar.remove(); bar = null; }
    try { dispatchEvent(new CustomEvent('dc-ecmode', { detail: on })); } catch (e) {}
  }
  // in modalità: il tocco va al pannello colori e non attiva pulsanti, link o gesti dell'app (registrato prima di tutti, sulla window)
  const inUi = t => !!(t && t.closest && t.closest('.ecBar,.ecM'));
  ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'dblclick', 'contextmenu'].forEach(type => window.addEventListener(type, e => {
    if (!modeOn || inUi(e.target)) return;
    e.stopImmediatePropagation(); if (type !== 'touchstart' && type !== 'pointerdown' && e.cancelable) e.preventDefault();
  }, { capture: true, passive: false }));
  window.addEventListener('click', e => {
    if (!modeOn || inUi(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const el = colorable(e.target); if (el) openMenu(el, e.clientX, e.clientY); else closeMenu();
  }, true);
  window.addEventListener('keydown', e => { if (modeOn && e.key === 'Escape') { e.stopImmediatePropagation(); if (menu) closeMenu(); else mode(false); } }, true);
  window.ELCOLOR = { scopesOf, applyAll, open: openMenu, mode, active: () => modeOn, lpOn }; // usato dai test e da Aspetto
  /* Valutazione generale: il menu colore si apre solo se la pressione lunga (o il tasto destro) non ha già un significato.
     Niente menu quando l'elemento:
     - dichiara un suo gesto: [data-lp] (es. anteprima della chat), [draggable=true], [data-noelcolor];
     - fa parte di un elenco che si riordina trascinando (reorder.js) o un trascinamento è già partito;
     - è un messaggio di una chat (lì tenere premuto serve a selezionare e copiare il testo);
     - c'era già del testo evidenziato prima della pressione;
     - un altro modulo risponde all'evento 'dc-longpress' con preventDefault() (modo per i moduli futuri di prenotare il gesto).
     Il tasto destro rispetta anche chi l'ha già gestito prima (preventDefault di un altro menu, es. nomi clienti). */
  const GESTURE = '.ch-in,.ch-hold,[data-lp],[draggable="true"],[data-noelcolor],.ch-m,.fcB,.asMs,#msgs .m,.ch-pvO,.fcW .fcH,.fcBub';
  function ownGesture(t, touch) {
    if (!t || !t.closest) return true;
    if (t.closest(GESTURE)) return true;
    if (document.documentElement.classList.contains('roOn')) return true;
    if (touch && window.REORDER && window.REORDER.blockAt) { try { if (window.REORDER.blockAt(t)) return true; } catch (e) {} }
    const ev = new CustomEvent('dc-longpress', { bubbles: true, cancelable: true, detail: { touch } });
    t.dispatchEvent(ev); return ev.defaultPrevented;
  }
  window.ELCOLOR_SKIP = ownGesture; // usato dai test
  // in ascolto sulla window (ultima a ricevere l'evento): se un altro gestore del tasto destro l'ha già usato, non apro
  window.addEventListener('contextmenu', e => {
    if (e.defaultPrevented || !lpOn()) return;
    if (lpOpened && Date.now() - lpAt < 1500) { lpOpened = false; e.preventDefault(); return; } // menu già aperto dalla pressione lunga
    const el = colorable(e.target); if (!el) return;
    const touch = e.pointerType === 'touch' || !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) || Date.now() - lpDown < 1500;
    if (ownGesture(e.target, touch)) return;
    if (touch && hadSel) return;
    e.preventDefault(); openMenu(el, e.clientX, e.clientY);
  });
  // pressione lunga su touch: 550 ms senza muoversi; il tap normale e lo scroll restano intatti
  let lpT = null, lpX = 0, lpY = 0, lpEl = null, lpTgt = null, lpOpened = false, lpAt = 0, lpDown = 0, hadSel = false;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    lpDown = Date.now(); clearTimeout(lpT);
    if (!lpOn() || modeOn) return;
    const sel = window.getSelection && getSelection(); hadSel = !!(sel && !sel.isCollapsed && String(sel).trim());
    lpEl = colorable(e.target); if (!lpEl) return;
    lpTgt = e.target; lpX = e.clientX; lpY = e.clientY;
    lpT = setTimeout(() => {
      if (hadSel || ownGesture(lpTgt, true)) return;
      suppressClick = true; lpOpened = true; lpAt = Date.now(); openMenu(lpEl, lpX, lpY); if (navigator.vibrate) navigator.vibrate(12);
    }, 550);
  }, { passive: true });
  const lpCancel = e => { if (e && (Math.abs(e.clientX - lpX) > 10 || Math.abs(e.clientY - lpY) > 10)) clearTimeout(lpT); };
  document.addEventListener('pointermove', lpCancel, { passive: true });
  document.addEventListener('pointerup', () => clearTimeout(lpT), { passive: true });
  document.addEventListener('pointercancel', () => clearTimeout(lpT), { passive: true });
  document.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
    if (menu && !menu.contains(e.target)) closeMenu();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
})();
