/* Categorie e ordinamento dei piani del coach (window.PCAT).
   Liste: Piani alimentari e Integrazione per cliente, Modelli alimentari/di integrazione, Allenamento → Tutti i programmi.
   Ordina per: più recenti, meno recenti, cliente (o nome) A-Z, categoria.
   Categorie: per tipo (meal, supp, wk), modificabili dal coach; salvate in profiles.prefs.pcat (nessuna tabella nuova).
   Un piano senza scelta del coach prende la categoria suggerita dal contenuto (nome del piano, settimane, integratori, note):
   la scelta a mano vince sempre, "Nessuna categoria" compresa. */
(function () {
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // ricerca intelligente (search.js): parole in qualsiasi ordine, nome o cognome, accenti, singolare/plurale, piccoli errori
  // ricerca intelligente: prima i riscontri esatti (parola intera, inizio o pezzo di parola, accenti e maiuscole ignorati, parole in qualsiasi ordine);
  // solo se non c'è niente, quelli con piccoli errori di battitura (SMART), così «carlo» non tira dentro «carb» o «carla»
  const qw = q => (window.SMART ? SMART.qWords(q) : norm(q).split(/\s+/).filter(Boolean).map(w => ({ w, s: w })));
  const strictOk = (Q, text) => { const H = window.SMART ? SMART.prep(String(text || '')) : norm(text).split(/\s+/).map(w => ({ w, s: w })); return Q.every(x => H.some(h => h.w.startsWith(x.w) || h.s === x.s || (x.w.length >= 3 && h.w.includes(x.w)))); };
  const smartOk = (q, text) => { if (!String(q || '').trim()) return true; if (window.SMART) return SMART.score(q, String(text || '')) > 0; return strictOk(qw(q), text); };
  // filtra un elenco: riscontri esatti se ce ne sono, altrimenti tolleranti
  const smartFind = (list, q, textOf) => { if (!String(q || '').trim()) return list; const Q = qw(q); if (!Q.length) return list; const T = list.map(textOf); const a = list.filter((x, i) => strictOk(Q, T[i])); return a.length || !window.SMART ? a : list.filter((x, i) => SMART.score(Q, T[i]) > 0); };
  const toast = m => (window.toast ? window.toast(m) : console.log(m));
  const COLORS = ['#1572E8', '#0E9F8E', '#D98A00', '#D64545', '#7A5AF8', '#2E9D4E', '#D6457A', '#5B6578', '#0891B2', '#E8590C'];

  // Categorie iniziali. id stabile = chiave usata dal suggerimento automatico (rinominare non la cambia).
  const DEF = {
    meal: [['reverse', 'Reverse diet'], ['dimagr', 'Dimagrimento'], ['minicut', 'Mini cut'], ['ricomp', 'Ricomposizione e mantenimento'], ['massa', 'Massa (ipercalorica)'], ['salute', 'Salute e condizioni cliniche'], ['conosc', 'Fase conoscitiva']],
    supp: [['base', 'Integrazione base'], ['ipocal', 'Fase ipocalorica'], ['ipercal', 'Fase ipercalorica e performance'], ['reverse', 'Reverse diet'], ['metab', 'Efficienza metabolica'], ['sonno', 'Sonno, stress ed energia'], ['salute', 'Supporto specifico (salute)']],
    wk: [['acc', 'Blocchi di accumulo'], ['intblk', 'Blocchi di intensificazione'], ['intgen', 'Intensificazione generalizzata'], ['real', 'Realizzazione e taper'], ['ond', 'Ondulata e PHAT'], ['prop', 'Propedeutico e fase conoscitiva'], ['esplos', 'Esplosività e prestazione'], ['salute', 'Riabilitazione e salute'], ['scarico', 'Scarico e test'], ['casa', 'Home workout e corpo libero']]
  };
  const KIND_L = { meal: 'piani alimentari', supp: 'piani di integrazione', wk: 'programmi di allenamento' };

  /* ---------------- suggerimento dal contenuto ---------------- */
  // vince la parola chiave che compare per prima nel nome: i nomi dei piani mettono l'obiettivo principale davanti
  const MEAL_KW = [['minicut', /mini[\s-]?cut/], ['dimagr', /dimagr|\bcut\b|definizione|ipocalor|taglio calorico|chetogenic/], ['ricomp', /ricomposizion|mantenimento/], ['massa', /\bmassa\b|\bbulk|ipercalor|surplus/], ['salute', /fodmap|intestinal|anoressi|bulimi|binge|celiachia|lipedema|neuroprotett|educazione alimentare|disturbo alimentare/], ['conosc', /conoscitiv|bozza|fase di partenza/]];
  const firstHit = (t, KW) => { let best = null, pos = 1e9; KW.forEach(([id, re]) => { const m = re.exec(t); if (m && m.index < pos) { pos = m.index; best = id; } }); return best; };
  // andamento delle calorie settimana per settimana (pause dalla dieta escluse): +1 sale, -1 scende, 0 piatto o misto
  function trend(wks) {
    const v = (wks || []).filter(x => x != null && +x > 0).map(Number); if (v.length < 3) return 0;
    let up = 0, dn = 0; for (let i = 1; i < v.length; i++) { if (v[i] > v[i - 1]) up++; else if (v[i] < v[i - 1]) dn++; }
    const tot = v[v.length - 1] - v[0];
    if (tot >= 100 && dn === 0 && up >= 2) return 1; if (tot <= -100 && up === 0 && dn >= 2) return -1; return 0;
  }
  function guess(kind, info) {
    info = info || {}; const n = norm(info.name), t = norm([info.name, info.text].filter(Boolean).join(' · '));
    if (kind === 'meal') {
      if (/reverse/.test(n)) return { id: 'reverse', why: 'nome del piano' };
      const tr = trend(info.wks), byName = firstHit(n, MEAL_KW);
      if (tr === 1) return { id: 'reverse', why: 'calorie in salita settimana dopo settimana', doubt: !byName ? 'il nome non dice l\'obiettivo' : byName !== 'massa' ? 'il nome dice «' + (DEF.meal.find(d => d[0] === byName) || [])[1] + '»' : '' };
      if (byName) return { id: byName, why: 'nome del piano' };
      if (tr === -1) return { id: 'dimagr', why: 'calorie in discesa settimana dopo settimana', doubt: 'piano senza nome' };
      return null;
    }
    if (kind === 'supp') {
      const items = norm((info.items || []).join(', '));
      const rules = [['reverse', /reverse/], ['ipercal', /ipercalor|performance|forza|prestanza|massa/], ['ipocal', /ipocalor|dimagr/], ['metab', /metabolic|stimolatori/], ['salute', /vascolar|gastro|intestin|digest|neurolog|cognitiv|idrosadenite|articolaz|colon|ibs|memoria|nebbia|lipedema/], ['sonno', /sonno|stress|ansia|energia|stanchezza|melatonina/], ['base', /\bbase\b|conoscitiv|ricomposizion/]];
      for (const [id, re] of rules) if (re.test(n)) return { id, why: 'nome del piano' };
      if (/berberina|cromo|ecgc|alfa lipoico|alpha-lipoico/.test(items)) return { id: 'metab', why: 'integratori (berberina, cromo, ECGC)', doubt: 'nome generico' };
      if (/whey|proteine in polvere/.test(items) && /creatina/.test(items)) return { id: 'ipercal', why: 'integratori (proteine e creatina)', doubt: 'nome generico' };
      if (/aminoacidi essenziali/.test(items)) return { id: 'ipocal', why: 'integratori (aminoacidi essenziali)', doubt: 'nome generico' };
      if (/enzimi digestivi|probiotic|kijimea|daflon|pro vena/.test(items)) return { id: 'salute', why: 'integratori di supporto specifico', doubt: 'nome generico' };
      if (/melatonina|ashwagandha|aswagandha/.test(items)) return { id: 'sonno', why: 'integratori (ashwagandha, melatonina)', doubt: 'nome generico' };
      if (items) return { id: 'base', why: 'integratori di base', doubt: 'nome generico' };
      return null;
    }
    if (kind === 'wk') {
      const rules = [['scarico', /^(settimana (di )?scarico|settimana test|test\b)/], ['real', /realizzazione|taper|picco/], ['intblk', /blocco di intensificazione|intensificazione \(blocco|^intensificazione$/], ['acc', /accumulo/], ['ond', /ondulat|\bphat\b|\bdup\b|wup/], ['intgen', /intensificazione/], ['prop', /propedeutic|conoscitiv|valutativ|approccio iniziale|fase inizia|riatletizzazione|principiante 1\b/], ['esplos', /esplosivit|reattivit|ibrido|prestazione|arrampic/], ['salute', /lipedema|ricondizionamento|cifosi|postura|alluce|epitroclea|cuffia|riabilit|cervicale|articolar|ginocch/], ['scarico', /scarico/], ['casa', /home workout|a casa|corpo libero|elastici|home gym/]];
      const look = (s, why) => { for (const [id, re] of rules) if (re.test(s)) return { id, why }; return null; };
      const ph = norm(info.phase);
      // descrizione: tolte le frasi sulla fase appena finita («Conclusa la fase di accumulo, …», «Dopo le settimane di intensificazione, …»), vince la prima parola chiave
      const desc = norm(String(info.note || '').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&')).replace(/(conclus\w*|dopo (le|la|questa|queste|il|un)|terminat\w*|finit\w*)[^.,;:!?]*/g, ' ');
      const early = () => { const id = firstHit(desc, rules.slice(1)); return id ? { id, why: 'descrizione del programma', doubt: 'nome senza tipo di blocco' } : null; };
      const bySess = () => { const g = look(norm(info.text), 'nomi delle schede'); if (g) g.doubt = 'nome senza tipo di blocco'; return g; };
      return (ph && look(ph, 'fase del mesociclo')) || look(n, 'nome del programma') || bySess() || early();
    }
    return null;
  }

  /* ---------------- dati salvati (profiles.prefs.pcat) ---------------- */
  function store() {
    const d = dc(), p = (d.prof && d.prof.prefs) || {}; let s = p.pcat;
    if (!s || typeof s !== 'object') { try { s = JSON.parse(localStorage.getItem('pcat:' + ((d.me && d.me.id) || '')) || 'null'); } catch (e) { s = null; } }
    s = s && typeof s === 'object' ? s : {}; s.cats = s.cats || {}; s.of = s.of || {}; s.sort = s.sort || {};
    ['meal', 'supp', 'wk'].forEach(k => { if (!Array.isArray(s.cats[k])) s.cats[k] = DEF[k].map(([id, name], i) => ({ id, name, color: COLORS[i % COLORS.length] })); s.of[k] = s.of[k] || {}; });
    return s;
  }
  let S = null, saveT = null;
  const uid = () => ((dc().me || {}).id || '');
  const st = () => { if (!S || S._u !== uid()) { S = store(); Object.defineProperty(S, '_u', { value: uid(), enumerable: false, configurable: true }); } return S; };
  function save() {
    const d = dc(); try { localStorage.setItem('pcat:' + ((d.me && d.me.id) || ''), JSON.stringify(st())); } catch (e) {}
    clearTimeout(saveT); saveT = setTimeout(async () => {
      if (!d.sb || !d.me || !d.prof) return; const prefs = Object.assign({}, d.prof.prefs || {}, { pcat: st() }); d.prof.prefs = prefs;
      try { const r = await d.sb.from('profiles').update({ prefs }).eq('id', d.me.id); if (r && r.error) toast('Categorie non salvate: ' + r.error.message); } catch (e) { toast('Categorie non salvate: rete assente'); }
    }, 400);
  }
  const cats = kind => st().cats[kind] || [];
  const catById = (kind, id) => cats(kind).find(c => c.id === id) || null;
  // sottocategorie: c.p = id della categoria madre; il nome mostrato è il percorso «Madre › Figlia»
  const cpath = (kind, c, d) => { if (!c) return ''; const p = c.p && (d || 0) < 6 ? catById(kind, c.p) : null; return p && p !== c ? cpath(kind, p, (d || 0) + 1) + ' › ' + c.name : c.name; };
  const depth = (kind, c) => { let n = 0; for (let x = c; x && x.p && n < 6; x = catById(kind, x.p)) n++; return n; };
  // il suggerimento automatico usa id fissi (reverse, acc…): vale anche per le categorie del coach che dichiarano def = quegli id (separati da virgola)
  const catFor = (kind, id) => id ? (catById(kind, id) || cats(kind).find(c => c.def && String(c.def).split(',').includes(id)) || null) : null;
  // parole chiave del coach (c.kw, separate da virgola): vince quella che compare per prima nel nome, a parità la più lunga
  function kwGuess(kind, info) {
    const n = norm((info || {}).name); if (!n) return null; let best = null, pos = 1e9, len = 0, word = '';
    cats(kind).forEach(c => { if (!c.kw) return; String(c.kw).split(',').map(w => norm(w).trim()).filter(w => w.length > 1).forEach(w => { const i = n.indexOf(w); if (i >= 0 && (i < pos || (i === pos && w.length > len))) { pos = i; len = w.length; best = c; word = w; } }); });
    return best ? { cat: best, why: 'parola chiave «' + word + '» nel nome' } : null;
  }
  function auto(kind, info) {
    const k = kwGuess(kind, info); if (k) return { cat: k.cat, why: k.why };
    const g = guess(kind, info); return { cat: g ? catFor(kind, g.id) : null, why: g && g.why, doubt: g && g.doubt };
  }
  function of(kind, ref, info) {
    const o = st().of[kind] || {};
    if (ref in o) return { cat: o[ref] ? catById(kind, o[ref]) : null, auto: false };
    const a = auto(kind, info); return { cat: a.cat, auto: true, why: a.why, doubt: a.cat ? a.doubt : '' };
  }
  function set(kind, ref, id) { const o = st().of[kind]; if (id === undefined) delete o[ref]; else o[ref] = id || ''; save(); }
  /* filtro per gruppo (= categoria, sottogruppi inclusi): '' = tutti, '__none' = senza gruppo */
  const catTxtOf = (kind, ref, info) => { const c = of(kind, ref, info).cat; return c ? cpath(kind, c) : ''; };
  function inGroup(kind, ref, info, val) {
    if (!val) return true;
    const c = of(kind, ref, info).cat;
    if (val === '__none') return !c;
    for (let x = c, n = 0; x && n < 6; x = x.p ? catById(kind, x.p) : null, n++) if (x.id === val) return true;
    return false;
  }
  const groupSel = (kind, val) => `<label>Gruppo <select data-pcgrp aria-label="Filtra per gruppo"><option value="">Tutti i gruppi</option>${cats(kind).map(c => `<option value="${esc(c.id)}" ${val === c.id ? 'selected' : ''}>${esc(cpath(kind, c))}</option>`).join('')}<option value="__none" ${val === '__none' ? 'selected' : ''}>Senza gruppo</option></select></label>`;

  /* ---------------- ordinamento e raggruppamento ---------------- */
  const MODES = { new: 'Più recenti', old: 'Meno recenti', who: 'Cliente (A-Z)', cat: 'Categoria' };
  const sortOf = (key, def) => st().sort[key] || def || 'new';
  const setSort = (key, m) => { st().sort[key] = m; save(); };
  const MONTH = d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }); };
  function bar(key, opts) {
    opts = opts || {}; const m = sortOf(key, opts.def), modes = opts.modes || ['new', 'old', 'who', 'cat'], L = Object.assign({}, MODES, opts.labels || {});
    return `<div class="pcBar"><label>Raggruppa per <select data-pcsort="${esc(key)}">${modes.map(k => `<option value="${k}" ${k === m ? 'selected' : ''}>${esc(L[k])}</option>`).join('')}</select></label>${opts.kind ? `<button type="button" class="chip" data-pcman="${opts.kind}">🏷️ Gestisci categorie</button>` : ''}${opts.extra || ''}</div>`;
  }
  function chip(kind, ref, info, inl) {
    const r = of(kind, ref, info), c = r.cat;
    const tip = c ? (r.auto ? 'Categoria suggerita dal contenuto (' + (r.why || '') + (r.doubt ? '; da verificare: ' + r.doubt : '') + '). Tocca per cambiarla' : 'Categoria scelta da te. Tocca per cambiarla') : 'Tocca per scegliere una categoria';
    return `<button type="button" class="pcChip${inl ? ' inl' : ''}${c ? '' : ' none'}${r.auto && c ? ' auto' : ''}${r.doubt ? ' dub' : ''}" data-pcset="${kind}|${esc(ref)}" title="${esc(tip)}" style="--pc:${c ? c.color : '#8a93a3'}"><i></i>${c ? esc(cpath(kind, c)) : 'Categoria'}${r.doubt ? ' ?' : ''}</button>`;
  }
  /* rows: [{ ref, info, date, who, html }]; mode da bar(). Restituisce l'HTML con le intestazioni dei gruppi.
     opts.whoHead: intestazione per cliente in modalità who (liste con più piani per cliente). */
  function group(kind, rows, mode, opts) {
    opts = opts || {}; const coll = new Intl.Collator('it', { sensitivity: 'base' });
    const byDate = (a, b) => (b.date ? +new Date(b.date) : -Infinity) - (a.date ? +new Date(a.date) : -Infinity);
    const R = rows.slice(); let groups = [];
    const wrap = r => `<div class="pcR">${r.html}${r.info === null ? '' : chip(kind, r.ref, r.info)}</div>`;
    if (mode === 'cat') {
      const C = cats(kind), map = new Map(C.map(c => [c.id, []])), none = [], nop = [];
      R.forEach(r => { if (r.info === null) return nop.push(r); const c = of(kind, r.ref, r.info).cat; (c && map.has(c.id) ? map.get(c.id) : none).push(r); });
      groups = C.map(c => ({ h: cpath(kind, c), color: c.color, rows: map.get(c.id).sort(byDate) })).filter(g => g.rows.length);
      if (none.length) groups.push({ h: 'Senza categoria', color: '#8a93a3', rows: none.sort(byDate) });
      if (nop.length) groups.push({ h: opts.noneLabel || 'Senza piano', rows: nop.sort((a, b) => coll.compare(a.who || '', b.who || '')) });
    } else if (mode === 'who') {
      R.sort((a, b) => coll.compare(a.who || '', b.who || '') || byDate(a, b));
      if (opts.whoHead) { const m = new Map(); R.forEach(r => { const k = r.who || 'Senza nome'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); groups = [...m].map(([h, rows]) => ({ h, rows })); }
      else groups = [{ h: '', rows: R }];
    } else {
      const has = R.filter(r => r.date), no = R.filter(r => !r.date);
      has.sort(byDate); if (mode === 'old') has.reverse();
      const m = new Map(); has.forEach(r => { const k = MONTH(r.date); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
      groups = [...m].map(([h, rows]) => ({ h: h.charAt(0).toUpperCase() + h.slice(1), rows }));
      if (no.length) groups.push({ h: opts.noneLabel || 'Senza piano', rows: no.sort((a, b) => coll.compare(a.who || '', b.who || '')) });
    }
    const lim = opts.limit || 0; let shown = 0, cut = false;
    const html = groups.map(g => { if (lim && shown >= lim) { cut = true; return ''; } const rs = lim ? g.rows.slice(0, Math.max(0, lim - shown)) : g.rows; shown += rs.length; if (rs.length < g.rows.length) cut = true;
      return `${g.h ? `<h3 class="pcH" data-noic>${g.color ? `<i style="background:${g.color}"></i>` : ''}${esc(g.h)} <small>${g.rows.length}</small></h3>` : ''}<div class="caL pcL">${rs.map(wrap).join('')}</div>`; }).join('');
    return html + (cut ? `<button type="button" class="btn ghost pcMore" data-pcmore="1">Mostra altri</button>` : '');
  }

  /* ---------------- finestre: scelta categoria, gestione ---------------- */
  function pop(html) {
    const o = document.createElement('div'); o.className = 'pcO'; o.innerHTML = `<div class="pcB" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(o); o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-pcx]')) o.remove(); });
    const k = e => { if (e.key === 'Escape') { o.remove(); removeEventListener('keydown', k); } }; addEventListener('keydown', k); return o;
  }
  function pick(kind, ref, info, done) {
    const r = of(kind, ref, info), g = auto(kind, info), gc = g.cat, cur = r.auto ? '__auto' : (r.cat ? r.cat.id : '');
    const o = pop(`<h2>Categoria</h2>${info && info.name ? `<p class="note" style="margin-top:0">${esc(info.name)}</p>` : ''}<div class="pcList">
      <button type="button" data-pcv="__auto" class="${cur === '__auto' ? 'on' : ''}"><i style="background:${gc ? gc.color : '#8a93a3'}"></i><span>Automatica: <b>${gc ? esc(cpath(kind, gc)) : 'nessuna'}</b><small>${gc ? 'dal ' + esc(g.why) + (g.doubt ? ' · da verificare: ' + esc(g.doubt) : '') : 'il contenuto non basta per sceglierla'}</small></span></button>
      ${cats(kind).map(c => `<button type="button" data-pcv="${esc(c.id)}" class="${cur === c.id ? 'on' : ''}" style="margin-left:${depth(kind, c) * 18}px"><i style="background:${c.color}"></i><span>${esc(c.name)}${c.p ? `<small>${esc(cpath(kind, catById(kind, c.p)))}</small>` : ''}</span></button>`).join('')}
      <button type="button" data-pcv="" class="${cur === '' ? 'on' : ''}"><i style="background:#c5ccd6"></i><span>Nessuna categoria</span></button></div>
      <div class="pcNew"><input id="pcNN" placeholder="Nuova categoria, es. Ciclizzazione dei carboidrati" maxlength="60"><button type="button" class="btn" id="pcNA">Aggiungi e scegli</button></div>
      <div class="pcFt"><button type="button" class="chip" data-pcman="${kind}">🏷️ Gestisci categorie</button><span style="flex:1"></span><button type="button" class="chip" data-pcx>Chiudi</button></div>`);
    o.querySelector('.pcList').onclick = e => { const b = e.target.closest('[data-pcv]'); if (!b) return; const v = b.dataset.pcv; set(kind, ref, v === '__auto' ? undefined : v); o.remove(); toast(v === '__auto' ? 'Categoria automatica' : v ? 'Categoria: ' + cpath(kind, catById(kind, v)) : 'Senza categoria'); done && done(); };
    const add = () => { const nm = o.querySelector('#pcNN').value.trim(); if (!nm) return o.querySelector('#pcNN').focus(); const c = addCat(kind, nm); set(kind, ref, c.id); o.remove(); toast('Categoria creata: ' + nm); done && done(); };
    o.querySelector('#pcNA').onclick = add; o.querySelector('#pcNN').onkeydown = e => { if (e.key === 'Enter') add(); };
    o.querySelector('[data-pcman]').onclick = () => { o.remove(); manage(kind, done); };
  }
  function addCat(kind, name, p) { const C = cats(kind), c = { id: 'c' + Date.now().toString(36), name, color: COLORS[C.length % COLORS.length] }; if (p) { c.p = p; const par = catById(kind, p); if (par) c.color = par.color; let i = C.indexOf(par); while (i + 1 < C.length && depth(kind, C[i + 1]) > depth(kind, par)) i++; C.splice(i + 1, 0, c); } else C.push(c); save(); return c; }
  function manage(kind, done) {
    let tab = kind;
    const o = pop('');
    const draw = () => {
      const C = cats(tab);
      o.querySelector('.pcB').innerHTML = `<h2>Categorie dei piani</h2><div class="caSeg pcSeg">${['meal', 'supp', 'wk'].map(k => `<button type="button" data-pck="${k}" class="${tab === k ? 'on' : ''}">${{ meal: 'Alimentazione', supp: 'Integrazione', wk: 'Allenamento' }[k]}</button>`).join('')}</div>
        <p class="note">Rinomina, cambia colore, riordina o elimina. Le parole chiave (separate da virgola) assegnano da sole la categoria ai ${KIND_L[tab]} che le hanno nel nome. Eliminando una categoria i ${KIND_L[tab]} che la usavano tornano alla categoria automatica.</p>
        <div class="pcMan">${C.map((c, i) => `<div class="pcMw" style="margin-left:${depth(tab, c) * 18}px"><div class="pcMr" data-i="${i}"><button type="button" class="pcSw" data-pccol="${i}" style="background:${c.color}" title="Cambia colore" aria-label="Cambia colore"></button><input value="${esc(c.name)}" data-pcnm="${i}" maxlength="80" aria-label="Nome categoria"><button type="button" class="chip" data-pcup="${i}" ${i ? '' : 'disabled'} aria-label="Su">↑</button><button type="button" class="chip" data-pcdn="${i}" ${i < C.length - 1 ? '' : 'disabled'} aria-label="Giù">↓</button><button type="button" class="chip pcDel" data-pcdel="${i}" aria-label="Elimina">×</button></div><input class="pcKw" value="${esc(c.kw || '')}" data-pckw="${i}" placeholder="Parole chiave, es. accumulo, volume" aria-label="Parole chiave di ${esc(c.name)}"></div>`).join('') || '<p class="note">Nessuna categoria.</p>'}</div>
        <div class="pcNew"><input id="pcMN" placeholder="Nuova categoria" maxlength="80"><select id="pcMP" aria-label="Dentro a"><option value="">Principale</option>${C.map(c => `<option value="${esc(c.id)}">Dentro a: ${esc(cpath(tab, c))}</option>`).join('')}</select><button type="button" class="btn" id="pcMA">Aggiungi</button></div>
        <div class="pcFt"><button type="button" class="chip" id="pcRs" title="Rimette le categorie iniziali di questo tipo">Ripristina iniziali</button><span style="flex:1"></span><button type="button" class="btn" data-pcx>Fatto</button></div>`;
    };
    draw();
    o.addEventListener('change', e => { const k = e.target.closest('[data-pckw]'); if (k) { const c = cats(tab)[+k.dataset.pckw], v = k.value.trim(); if (v) c.kw = v; else delete c.kw; return save(); } const x = e.target.closest('[data-pcnm]'); if (!x) return; const v = x.value.trim(); if (!v) return draw(); cats(tab)[+x.dataset.pcnm].name = v; save(); });
    o.addEventListener('click', async e => {
      const t = e.target.closest('[data-pck],[data-pccol],[data-pcup],[data-pcdn],[data-pcdel],#pcMA,#pcRs'); if (!t) return; const C = cats(tab);
      if (t.dataset.pck) { tab = t.dataset.pck; return draw(); }
      if (t.dataset.pccol) { const c = C[+t.dataset.pccol]; c.color = COLORS[(COLORS.indexOf(c.color) + 1) % COLORS.length]; save(); return draw(); }
      if (t.dataset.pcup) { const i = +t.dataset.pcup; [C[i - 1], C[i]] = [C[i], C[i - 1]]; save(); return draw(); }
      if (t.dataset.pcdn) { const i = +t.dataset.pcdn; [C[i + 1], C[i]] = [C[i], C[i + 1]]; save(); return draw(); }
      if (t.dataset.pcdel) { const i = +t.dataset.pcdel, c = C[i]; const ok = window.chConfirm ? await window.chConfirm(`Eliminare la categoria «${c.name}»?`) : confirm(`Eliminare la categoria «${c.name}»?`); if (!ok) return; C.splice(i, 1); C.forEach(x => { if (x.p === c.id) { if (c.p) x.p = c.p; else delete x.p; } }); const of = st().of[tab]; Object.keys(of).forEach(r => { if (of[r] === c.id) delete of[r]; }); save(); return draw(); }
      if (t.id === 'pcMA') { const v = o.querySelector('#pcMN').value.trim(); if (!v) return o.querySelector('#pcMN').focus(); addCat(tab, v, o.querySelector('#pcMP').value); return draw(); }
      if (t.id === 'pcRs') { const ids = new Set(C.map(c => c.id)); DEF[tab].forEach(([id, name], i) => { if (!ids.has(id)) C.push({ id, name, color: COLORS[i % COLORS.length] }); }); save(); return draw(); }
    });
    const mo = new MutationObserver(() => { if (!o.isConnected) { mo.disconnect(); done && done(); } }); mo.observe(document.body, { childList: true });
  }

  /* collega una lista: select «Raggruppa per», chip di categoria, «Gestisci categorie», «Mostra altri».
     infoOf(kind, ref) → info del piano (per la finestra di scelta). */
  function bind(el, redraw, infoOf) {
    if (el._pcB) { el._pcB.redraw = redraw; el._pcB.infoOf = infoOf; return; }
    el._pcB = { redraw, infoOf };
    const own = n => { for (let x = n; x; x = x.parentElement) if (x._pcB) return x; return null; }; // liste annidate (Modelli dentro Piani): risponde solo la più vicina
    el.addEventListener('change', e => { if (own(e.target) !== el) return; const s = e.target.closest('[data-pcsort]'); if (!s) return; setSort(s.dataset.pcsort, s.value); el._pcB.redraw(); });
    el.addEventListener('click', e => {
      if (own(e.target) !== el) return;
      const c = e.target.closest('[data-pcset]'); if (c) { e.preventDefault(); e.stopPropagation(); const [kind, ref] = [c.dataset.pcset.slice(0, c.dataset.pcset.indexOf('|')), c.dataset.pcset.slice(c.dataset.pcset.indexOf('|') + 1)]; return pick(kind, ref, el._pcB.infoOf ? el._pcB.infoOf(kind, ref) : {}, () => el._pcB.redraw()); }
      const m = e.target.closest('[data-pcman]'); if (m && !m.closest('.pcO')) { e.preventDefault(); return manage(m.dataset.pcman, () => el._pcB.redraw()); }
      const mo = e.target.closest('[data-pcmore]'); if (mo) { el._pcLim = (el._pcLim || 80) + 150; return el._pcB.redraw(); }
    }, true);
  }

  /* ---------------- Allenamento → Tutti i programmi ---------------- */
  // programma = schede dello stesso cliente con stessa data di inizio e stesse settimane (come l'albero dei mesocicli)
  async function loadWk() {
    const { sb, me } = dc(); const out = []; const SEL = 'id,client_id,name,note,weeks,start_date,archived,updated_at,created_at,meso:cycle->meso,prog:cycle->prog,st:cycle->>st,by:cycle->>by';
    for (let from = 0; from < 20000; from += 1000) {
      let r = await sb.from('workouts').select(SEL).eq('pro_id', me.id).order('id').range(from, from + 999);
      if (r.error && /cycle|meso/i.test(r.error.message || '')) r = await sb.from('workouts').select(SEL.replace(',meso:cycle->meso,prog:cycle->prog,st:cycle->>st,by:cycle->>by', '')).eq('pro_id', me.id).order('id').range(from, from + 999);
      if (r.error) throw r.error; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) break;
    }
    return out;
  }
  function programs(W, CL) {
    const nm = id => ((CL || []).find(c => c.id === id) || {}).name || 'Cliente';
    const m = new Map();
    W.forEach(w => { const k = w.client_id + '|' + (w.start_date || '') + '|' + (w.weeks == null ? '' : w.weeks); if (!m.has(k)) m.set(k, []); m.get(k).push(w); });
    return [...m].map(([key, ws]) => {
      const pre = {}; ws.forEach(w => { const s = String(w.name || ''); const i = s.indexOf(' · '); const p = i > 0 ? s.slice(0, i).trim() : ''; if (p) pre[p] = (pre[p] || 0) + 1; });
      const top = Object.keys(pre).sort((a, b) => pre[b] - pre[a])[0];
      const meso = (ws.find(w => w.meso && w.meso.name) || {}).meso;
      const set = ws.map(w => String(w.prog || (w.cycle && w.cycle.prog) || '').trim()).find(Boolean); // nome generale scritto dal coach (pname.js)
      const name = set || top || (meso && meso.name) || [...new Set(ws.map(w => w.name).filter(Boolean))].slice(0, 3).join(' · ') || 'Programma senza nome';
      const w0 = ws[0], start = w0.start_date, weeks = +w0.weeks || 1;
      const end = start ? new Date(new Date(start + 'T12:00').getTime() + (weeks * 7 - 1) * 864e5) : null;
      const active = ws.some(w => !w.archived) && (!end || end >= new Date(Date.now() - 864e5));
      const sess = ws.map(w => { const s = String(w.name || ''); const i = s.indexOf(' · '); return i > 0 ? s.slice(i + 3) : s; });
      const note = (ws.find(w => w.note) || {}).note || '';
      const ps = window.PSTATE ? PSTATE.wkState(ws) : ''; // draft | ok (approvato, da inviare) | sent | ''
      return { key, client_id: w0.client_id, who: nm(w0.client_id), name, start, end, weeks, n: ws.length, active, archived: ws.every(w => w.archived), sess, ps, by: window.PSTATE ? PSTATE.wkBy(ws) : '', ids: ws.map(w => w.id),
        date: ws.reduce((m, w) => (w.created_at && (!m || w.created_at < m) ? w.created_at : m), null) || start, info: { name, note, text: sess.join(' · '), phase: meso && (meso.phase || meso.name) } };
    });
  }
  // Mostra: Tutti, In corso, Conclusi, Bozze (da rivedere), Approvati (rivisti dal coach, inviati o da inviare). Bozze e approvati da inviare non sono «Conclusi».
  const ST = [['all', 'Tutti'], ['on', 'In corso'], ['off', 'Conclusi'], ['draft', 'Bozze'], ['ok', 'Approvati']];
  const stOk = (p, k) => k === 'all' ? true : k === 'on' ? p.active : k === 'off' ? !p.active && p.ps !== 'draft' && p.ps !== 'ok' : k === 'draft' ? p.ps === 'draft' : k === 'ok' ? p.ps === 'ok' || p.ps === 'sent' : true;
  const fmtD = d => d ? new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  async function wkList(el, ctx) {
    ctx = ctx || {}; el.innerHTML = '<p class="note">Carico i programmi…</p>';
    let W; try { W = await loadWk(); } catch (e) { el.innerHTML = `<p class="note">Programmi non caricati: ${esc(e.message || e)}. <button type="button" class="chip" data-pcre="1">Riprova</button></p>`; el.querySelector('[data-pcre]').onclick = () => wkList(el, ctx); return; }
    const P = programs(W, ctx.CL); const saved = (() => { try { return JSON.parse(sessionStorage.getItem('pcWkState') || '{}'); } catch (e) { return {}; } })(); let qy = ctx.q || saved.q || '', stF = saved.st || 'all', cF = ctx.client || saved.c || '', gF = saved.g || ''; el._pcLim = 80; const keep = () => { try { sessionStorage.setItem('pcWkState', JSON.stringify({ q: qy, st: stF, c: cF, g: gF })); sessionStorage.setItem('trQKeep', qy); } catch (e) {} }; keep();
    const CLs = (ctx.CL || []).filter(c => P.some(p => p.client_id === c.id)).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'it'));
    const catTxt = p => { const c = of('wk', p.key, p.info).cat; return c ? cpath('wk', c) : ''; };
    const byKey = new Map(P.map(p => [p.key, p]));
    const draw = () => {
      const mode = sortOf('wk', 'new'), qn = norm(qy);
      const F = smartFind(P.filter(p => stOk(p, stF) && (!cF || p.client_id === cF) && inGroup('wk', p.key, p.info, gF)), qn ? qy : '', p => [p.name, p.who, p.sess.join(' '), catTxt(p), p.info.note ? String(p.info.note).replace(/<[^>]+>/g, ' ').slice(0, 400) : ''].join(' '));
      const rows = F.map(p => ({ ref: p.key, info: p.info, date: p.date, who: p.who,
        html: `<button type="button" class="caI" data-pcopen="${esc(p.client_id)}" data-pcids="${esc(p.ids.join(','))}"><span class="g"><b title="${esc(p.name)}">${window.PNAME && PNAME.short ? (PNAME.num(p.name) ? `<i class="pcF">F${PNAME.num(p.name)}</i> ` : '') + esc(PNAME.short(p.name, p.who)) : esc(p.name)}</b><small>${esc(p.who)} · ${p.start ? fmtD(p.start) + (p.end ? ' → ' + fmtD(p.end) : '') : 'senza data'}</small></span><span class="pcSt ${p.active ? 'on' : ''}">${p.ps === 'draft' || p.ps === 'ok' ? PSTATE.tag(p.ps, p.by) + (window.PLANSCHED ? ' ' + PLANSCHED.tag(PLANSCHED.forWorkouts(p.ids)) : '') : (p.active ? 'In corso' : 'Concluso') + (p.ps === 'sent' ? ' ' + PSTATE.tag('sent') : '')}</span></button>` }));
      const counts = {}; ST.forEach(([k]) => { counts[k] = P.filter(p => stOk(p, k)).length; });
      el.innerHTML = `${bar('wk', { kind: 'wk', extra: `${ctx.noClient ? '' : `<label>Cliente <select data-pccl><option value="">Tutti i clienti</option>${CLs.map(c => `<option value="${esc(c.id)}" ${cF === c.id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label>`}<label>Mostra <select data-pcst>${ST.map(([k, l]) => `<option value="${k}" ${stF === k ? 'selected' : ''}>${l} (${counts[k]})</option>`).join('')}</select></label>${groupSel('wk', gF)} <input data-pcq type="search" class="pcQ" placeholder="Cerca programma, cliente o gruppo" value="${esc(qy)}" autocomplete="off" aria-label="Cerca un programma">` })}
        <p class="note" style="margin:4px 0 8px">${F.length} ${F.length === 1 ? 'programma' : 'programmi'} di ${new Set(F.map(p => p.client_id)).size} clienti. Tocca un programma per aprire le schede del cliente.</p>
        ${F.length ? group('wk', rows, mode, { whoHead: true, limit: el._pcLim, noneLabel: 'Senza data' }) : '<p class="note">Nessun programma corrisponde.</p>'}`;
      const qi = el.querySelector('[data-pcq]'); if (qi && el._pcFocus) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
    };
    bind(el, draw, (kind, ref) => (byKey.get(ref) || {}).info || {});
    { // un solo gruppo di ascoltatori per contenitore, legato all'ultima chiamata (stato di ricerca e filtri di questa lista)
      if (el._pcAC) el._pcAC.abort(); const ac = el._pcAC = new AbortController(), sig = { signal: ac.signal };
      el.addEventListener('input', e => { const x = e.target.closest('[data-pcq]'); if (!x) return; qy = x.value; keep(); el._pcLim = 80; el._pcFocus = 1; clearTimeout(el._pcT); el._pcT = setTimeout(() => { el._pcB.redraw(); }, 200); }, sig);
      el.addEventListener('change', e => { const c = e.target.closest('[data-pccl]'); if (c) { cF = c.value; keep(); el._pcLim = 80; el._pcFocus = 0; if (ctx.onClient) ctx.onClient(cF); return el._pcB.redraw(); } const g = e.target.closest('[data-pcgrp]'); if (g) { gF = g.value; keep(); el._pcLim = 80; el._pcFocus = 0; return el._pcB.redraw(); } const x = e.target.closest('[data-pcst]'); if (!x) return; stF = x.value; keep(); el._pcLim = 80; el._pcFocus = 0; el._pcB.redraw(); }, sig);
      el.addEventListener('click', e => { const b = e.target.closest('[data-pcopen]'); if (b && ctx.open) ctx.open(b.dataset.pcopen, String(b.dataset.pcids || '').split(',').filter(Boolean).map(Number)); }, sig);
    }
    draw();
  }

  const css = document.createElement('style');
  css.textContent = `.pcBar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.pcBar label{display:flex;gap:6px;align-items:center;font-size:13px;color:var(--mut);margin:0}.pcBar select{width:auto;min-height:36px;padding:4px 8px}.pcBar input{flex:1 1 200px;min-height:36px}
.pcR>.caI[data-pcopen]{padding-top:8px}.pcR>.caI[data-pcopen] .g{min-width:0}.pcR>.caI[data-pcopen] b,.pcR>.caI[data-pcopen] small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}.pcF{font-style:normal;font-weight:900;color:var(--blu2,#1c5fd6)}.pcH{font-size:15px;margin:14px 0 4px;display:flex;align-items:center;gap:8px}.pcH small{color:var(--mut);font-weight:600}.pcH i{width:10px;height:10px;border-radius:50%;display:inline-block}
.pcL{margin-top:4px}.pcR{position:relative}.pcR>.caI,.pcR>.plC{padding-bottom:30px}
.pcChip{position:absolute;right:10px;bottom:6px;display:inline-flex;align-items:center;gap:5px;max-width:calc(100% - 20px);border:1px solid color-mix(in srgb,var(--pc) 45%,transparent);background:color-mix(in srgb,var(--pc) 12%,var(--bg,#fff));color:var(--ink,inherit);border-radius:999px;padding:2px 10px;font:600 12px/1.6 inherit;font-size:12px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcChip i{width:8px;height:8px;border-radius:50%;background:var(--pc);flex:none}.pcChip.auto{border-style:dashed}.pcChip.none{color:var(--mut);background:transparent}.pcChip.dub{border-color:#D98A00}
.pcBar input.pcQ{flex:1 1 100%;order:-1;min-height:44px;font-size:16px}.pcChip.inl{position:static;margin:4px 0 0;max-width:100%;width:max-content}.pcMw{display:grid;gap:4px;padding:6px 0;border-bottom:1px solid var(--line)}.pcKw{font-size:13px;min-height:32px}.pcNew select{width:auto;max-width:40%}.pcList small{display:block}
.pcSt{font-size:12px;font-weight:700;color:var(--mut);white-space:nowrap}.pcSt.on{color:var(--ok,#2E9D4E)}.pcMore{margin:6px 0 16px}
.pcO{position:fixed;inset:0;background:rgba(11,13,18,.45);z-index:3000;display:flex;align-items:center;justify-content:center;padding:16px}.pcB{background:var(--bg,#fff);color:var(--ink,inherit);border-radius:16px;padding:18px;width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.25)}.pcB h2{margin:0 0 8px;font-size:18px}
.pcList{display:grid;gap:6px}.pcList button{display:flex;gap:10px;align-items:center;text-align:left;border:1px solid var(--line);border-radius:10px;padding:9px 12px;background:transparent;color:inherit;font:inherit;cursor:pointer}.pcList button.on{border-color:var(--blu,#1572E8);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu,#1572E8) 25%,transparent)}.pcList i{width:12px;height:12px;border-radius:50%;flex:none}.pcList span{display:grid}.pcList small{color:var(--mut);font-size:12px}
.pcNew{display:flex;gap:8px;margin:12px 0}.pcNew input{flex:1;min-width:0}.pcFt{display:flex;gap:8px;align-items:center;margin-top:8px}
.pcMan{display:grid;gap:6px}.pcMr{display:flex;gap:6px;align-items:center}.pcMr input{flex:1;min-width:0}.pcSw{width:26px;height:26px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px var(--line);flex:none;cursor:pointer}.pcDel{color:#c62828}.pcSeg{margin-bottom:6px}`;
  document.head.appendChild(css);

  window.PCAT = { smartOk, smartFind, catTxtOf, inGroup, groupSel, DEF, guess, trend, cats, of, set, bar, chip, group, bind, pick, manage, sortOf, setSort, wkList, programs, cpath, auto, norm, ST, stOk, _reset: () => { S = null; } };
})();
