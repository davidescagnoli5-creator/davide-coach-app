/* Segnaposto nei messaggi ai clienti: {nome}, {cognome}, {nome_completo}, {eta}, {peso}, {altezza}, {scadenza},
   {coach}, {coach_nome}, {oggi}, {giorno}. Sotto ogni editor di messaggi compare una riga di chip: un clic inserisce
   il segnaposto dove c'è il cursore. La sostituzione avviene all'invio: qui per la chat del coach (fill/fillFor),
   nella Edge Function flows per le automazioni e nel database (trigger msg_vars su messages) per tutto il resto.
   Si aggancia da solo ai campi in SEL e a quelli con data-mvars. window.MVARS: VARS, fill, fillFor, ctxFor, attach. */
(() => {
  if (window.MVARS) return;
  const VARS = [
    ['nome', 'Nome', 'Mario'], ['cognome', 'Cognome', 'Rossi'], ['nome_completo', 'Nome completo', 'Mario Rossi'],
    ['eta', 'Età', '34'], ['peso', 'Peso', '78 kg'], ['altezza', 'Altezza', '180 cm'], ['scadenza', 'Scadenza abbonamento', '31 gennaio'],
    ['coach', 'Nome del coach', 'il tuo coach'], ['coach_nome', 'Nome di battesimo del coach', ''], ['oggi', 'Data di oggi', ''], ['giorno', 'Giorno della settimana', '']
  ];
  const ALIAS = { 'età': 'eta', nomecompleto: 'nome_completo', 'nome completo': 'nome_completo', nome_e_cognome: 'nome_completo', cliente: 'nome_completo', coachnome: 'coach_nome', data: 'oggi', scadenza_abbonamento: 'scadenza' };
  const keyOf = k => { const s = String(k || '').trim().toLowerCase().replace(/\s+/g, '_'); return ALIAS[s] || ALIAS[s.replace(/_/g, ' ')] || s; };
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const romeParts = d => { const s = new Date(d).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' }); const [y, m, g] = s.split('-').map(Number); return { y, m, g }; };
  const fmtDay = iso => { if (!iso) return ''; const [y, m, g] = String(iso).slice(0, 10).split('-').map(Number); if (!y || !m || !g) return ''; const now = romeParts(Date.now()); return `${g} ${MESI[m - 1]}${y !== now.y ? ' ' + y : ''}`; };
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : null; };
  const firstLast = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return { first: p[0] || '', last: p.slice(1).join(' ') }; };

  /* c = { name, info, sub_end } cliente; coach = { name } */
  function values(c, coach) {
    c = c || {}; coach = coach || {}; const info = c.info || {}; const fl = firstLast(c.name), cf = firstLast(coach.name);
    const eta = num(info.cp_eta != null ? info.cp_eta : info.eta), peso = num(info.cp_peso != null ? info.cp_peso : info.peso), alt = num(info.cp_altezza != null ? info.cp_altezza : info.altezza);
    const now = romeParts(Date.now()), wd = new Date(Date.UTC(now.y, now.m - 1, now.g)).getUTCDay();
    return {
      nome: fl.first, cognome: fl.last, nome_completo: String(c.name || '').trim(),
      eta: eta ? String(Math.round(eta)) : '', peso: peso ? (Math.round(peso * 10) / 10).toString().replace('.', ',') + ' kg' : '', altezza: alt ? Math.round(alt) + ' cm' : '',
      scadenza: fmtDay(c.sub_end), coach: String(coach.name || '').trim() || 'il tuo coach', coach_nome: cf.first || 'il tuo coach',
      oggi: `${now.g} ${MESI[now.m - 1]}`, giorno: GIORNI[wd]
    };
  }
  const RX = /\{\s*([A-Za-zÀ-ÿ_ ]{2,30}?)\s*\}/g;
  function fill(text, c, coach) {
    const s = String(text == null ? '' : text); if (s.indexOf('{') < 0) return s;
    const v = values(c, coach);
    return s.replace(RX, (m, k) => { const kk = keyOf(k); return Object.prototype.hasOwnProperty.call(v, kk) ? v[kk] : m; })
      .replace(/[ \t]+([,.!?;:])/g, '$1').replace(/[ \t]{2,}/g, ' ');
  }
  const has = text => { RX.lastIndex = 0; const s = String(text || ''); let m; while ((m = RX.exec(s))) if (VARS.some(x => x[0] === keyOf(m[1]))) return true; return false; };

  const cache = new Map();
  async function ctxFor(cid) {
    const D = window.DC || {}; if (!D.sb || !cid) return { c: {}, coach: D.prof || {} };
    const hit = cache.get(cid); if (hit && Date.now() - hit.t < 60000) return hit.v;
    let c = {}, coach = (D.prof && D.prof.role === 'pro') ? D.prof : {};
    try { const { data } = await D.sb.from('profiles').select('id,name,info,pro_id').eq('id', cid).maybeSingle(); if (data) c = data; } catch (e) {}
    try { const { data } = await D.sb.from('client_subs').select('end_date').eq('client_id', cid).eq('status', 'active').order('end_date', { ascending: false }).limit(1); if (data && data[0]) c = Object.assign({}, c, { sub_end: data[0].end_date }); } catch (e) {}
    if (!coach.name && c.pro_id) { try { const { data } = await D.sb.from('profiles').select('name').eq('id', c.pro_id).maybeSingle(); if (data) coach = data; } catch (e) {} }
    const v = { c, coach }; cache.set(cid, { t: Date.now(), v }); return v;
  }
  async function fillFor(text, cid) { if (!has(text)) return String(text == null ? '' : text); const { c, coach } = await ctxFor(cid); return fill(text, c, coach); }

  /* ---------- interfaccia: chip sotto il campo ---------- */
  const st = document.createElement('style');
  st.textContent = `.mvBar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0 2px;font-size:12px}
.mvBar>span{color:var(--mut,#5b6675);font-weight:600;margin-right:2px}
.mvBar button,.mvP button{border:1px solid color-mix(in srgb,var(--blu,#1572E8) 35%,var(--line,#cfd8e3));background:color-mix(in srgb,var(--blu,#1572E8) 7%,var(--bg,#fff));color:var(--ink,#0b0d12);border-radius:99px;padding:4px 10px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;min-height:28px;line-height:1.2}
.mvBar button:hover,.mvP button:hover{background:color-mix(in srgb,var(--blu,#1572E8) 16%,var(--bg,#fff))}
.mvT{flex:0 0 auto;align-self:flex-end;width:38px;height:38px;border-radius:50%;border:1.5px solid var(--line,#cfd8e3);background:var(--bg,#fff);color:var(--blu,#1572E8);font:700 13px/1 ui-monospace,monospace;cursor:pointer;padding:0}
.mvP{position:fixed;z-index:90;background:var(--bg,#fff);color:var(--ink,#0b0d12);border:1px solid var(--line,#cfd8e3);border-radius:14px;box-shadow:0 12px 36px rgba(0,0,0,.2);padding:10px;display:flex;flex-wrap:wrap;gap:6px;max-width:min(360px,92vw)}
.mvP>b{flex:1 1 100%;font-size:13px;margin-bottom:2px}`;
  document.head.appendChild(st);

  function insert(el, key) {
    const tok = '{' + key + '}'; const v = el.value || '';
    const a = el.selectionStart != null && document.activeElement === el ? el.selectionStart : (el._mvPos != null ? el._mvPos : v.length);
    const b = el.selectionEnd != null && document.activeElement === el ? el.selectionEnd : a;
    const pre = v.slice(0, a), post = v.slice(b);
    const sp1 = pre && !/[\s(«"']$/.test(pre) ? ' ' : '', sp2 = post && !/^[\s,.!?;:)»"']/.test(post) ? ' ' : '';
    el.value = pre + sp1 + tok + sp2 + post; const pos = (pre + sp1 + tok).length;
    el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} el._mvPos = pos;
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const chips = () => VARS.map(([k, l]) => `<button type="button" data-mv="${k}" title="Inserisce {${k}}">${l}</button>`).join('');
  const remember = el => { const f = () => { if (el.selectionStart != null) el._mvPos = el.selectionStart; }; el.addEventListener('keyup', f); el.addEventListener('click', f); el.addEventListener('blur', f); };

  function attach(el, opt) {
    if (!el || el.dataset.mvOn) return; el.dataset.mvOn = '1'; remember(el); opt = opt || {};
    if (opt.compact || el.id === 'chT') {
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mvT'; btn.textContent = '{ }'; btn.title = 'Inserisci nome, cognome e altri dati del cliente'; btn.setAttribute('aria-label', btn.title);
      btn.dataset.mvBtn = '1';
      btn.addEventListener('mousedown', e => e.preventDefault());
      btn.onclick = () => {
        document.querySelectorAll('.mvP').forEach(x => x.remove());
        const p = document.createElement('div'); p.className = 'mvP'; p.innerHTML = `<b>Inserisci nel messaggio</b>${chips()}`; document.body.appendChild(p);
        const r = btn.getBoundingClientRect(), pr = p.getBoundingClientRect();
        p.style.left = Math.max(8, Math.min(innerWidth - pr.width - 8, r.left)) + 'px'; p.style.top = Math.max(8, r.top - pr.height - 8) + 'px';
        p.addEventListener('mousedown', e => e.preventDefault());
        p.onclick = e => { const b = e.target.closest('[data-mv]'); if (!b) return; insert(el, b.dataset.mv); p.remove(); };
        setTimeout(() => { const off = e => { if (!p.contains(e.target) && e.target !== btn) { p.remove(); document.removeEventListener('pointerdown', off, true); } }; document.addEventListener('pointerdown', off, true); }, 0);
      };
      el.parentNode.insertBefore(btn, el);
      return;
    }
    const bar = document.createElement('div'); bar.className = 'mvBar'; bar.dataset.mvBar = '1';
    bar.innerHTML = `<span>Inserisci:</span>${chips()}`;
    bar.addEventListener('mousedown', e => e.preventDefault());
    bar.onclick = e => { const b = e.target.closest('[data-mv]'); if (!b) return; e.preventDefault(); e.stopPropagation(); insert(el, b.dataset.mv); };
    const anchor = el.closest('.dcW') || el; anchor.insertAdjacentElement('afterend', bar);
  }

  const isPro = () => { const D = window.DC || {}; return !!(D.prof && D.prof.role === 'pro'); };
  // editor di messaggi verso i clienti: chat del coach, benvenuto, automazioni pronte, flussi, bacheca, raccomandazioni
  const SEL = '[data-mvars],#chT,#thWelcome,textarea[data-f="message"],textarea[data-nf="text"],textarea[data-nf="fallback"],textarea[data-nf="prompt"],#bB';
  let q = 0;
  function scan() { q = 0; if (!isPro()) return; document.querySelectorAll(SEL).forEach(el => { if (el.dataset.mvOn) { if (el.id === 'chT' && !(el.previousElementSibling && el.previousElementSibling.dataset.mvBtn)) { delete el.dataset.mvOn; } else return; } if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') attach(el); }); }
  const mo = new MutationObserver(() => { if (!q) q = requestAnimationFrame(scan); });
  const go = () => { mo.observe(document.body, { childList: true, subtree: true }); scan(); };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);

  window.MVARS = { VARS, fill, fillFor, ctxFor, attach, has, values, SEL };
})();
