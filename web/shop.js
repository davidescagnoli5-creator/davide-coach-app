/* Lista della spesa del cliente (Nutrizione → Spesa). Tabella shop_lists (step 21).
   Collegata al piano: la lista si costruisce da sola dagli alimenti del piano (meals[].foods o righe "80 g riso" nella nota),
   moltiplicati per i giorni che coprono fino alla spesa successiva. Le voci aggiunte a mano restano.
   Programmazione: giorni e ora della spesa; il feed del calendario (calsync.js) la porta nel calendario personale. */
(() => {
  const seg = document.getElementById('nSeg'); if (!seg) return;
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3000); } };
  const DOW = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
  const DOWL = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const CATS = [
    ['frutta', 'Frutta e verdura', /mel[ae]|banan|aranc|kiwi|frag|mirtill|frutti di bosco|pera|pere\b|uva|ananas|limon|pompelm|albicocc|pesc[ah]e?\b|prugn|cilieg|anguria|melone|mandarin|insalat|lattug|rucol|spinac|zucchin|melanzan|peperon|pomodor|carot|cetriol|broccol|cavol|finocch|sedano|cipoll|aglio|patat|zucca|funghi|asparag|fagiolin|bietol|verdur|frutta|avocado|carciof|radicchio|porr|basilico|prezzemolo/i],
    ['carne', 'Carne e pesce', /pollo|tacchino|manzo|vitello|maiale|lonza|bresaola|prosciutto|salmone|tonno|merluzzo|orata|branzino|spigola|gamber|pesce|carne|hamburger|macinat|sgombro|alici|acciugh|polpo|calamar|seppi|cozze|vongole|speck|fesa|coniglio|agnello|filetto|sogliola|platessa|halibut/i],
    ['latte', 'Latte, uova e formaggi', /latte|yogurt|skyr|kefir|uov[ao]|albume|formagg|parmigian|grana|mozzarell|ricotta|fiocchi di latte|feta|burro|panna|stracchino|scamorza|emmental|pecorino|quark/i],
    ['pane', 'Pane e cereali', /pane|pasta|riso|farro|orzo|avena|fiocchi d'avena|quinoa|cous|bulgur|grano saraceno|gallett|cracker|fett[ae] biscottat|cereali|muesli|granola|piadina|tortill|wasa|patate dolci|mais|polenta|gnocchi|crusca|farina/i],
    ['disp', 'Dispensa', /olio|aceto|sale|pepe|spezie|miele|marmellat|cacao|cioccolat|frutta secca|mandorl|noci|nocciol|anacard|pistacch|arachid|burro di|semi|legumi|ceci|lenticch|fagiol|piselli|edamame|soia|tofu|tempeh|passata|pelati|sugo|zucchero|eritritolo|stevia|caff[eè]|t[eè]\b|tisana|dado|brodo|lievito|whey|proteine in polvere|barrett/i],
    ['altro', 'Altro', /./]
  ];
  const catOf = n => (CATS.find(c => c[2].test(n)) || CATS[CATS.length - 1])[0];
  const norm = n => String(n || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const UNITS = { g: 'g', gr: 'g', grammi: 'g', kg: 'kg', ml: 'ml', l: 'l', lt: 'l', litri: 'l', pz: 'pz', pezzi: 'pz', pezzo: 'pz', fetta: 'fette', fette: 'fette', cucchiaio: 'cucchiai', cucchiai: 'cucchiai', cucchiaino: 'cucchiaini', cucchiaini: 'cucchiaini', vasetto: 'vasetti', vasetti: 'vasetti', scatoletta: 'scatolette', scatolette: 'scatolette', uova: 'pz', uovo: 'pz', misurino: 'misurini', misurini: 'misurini' };

  /* ---------- lettura degli alimenti dal piano ---------- */
  function parseNote(t) { // "80 g riso basmati, 150 g pollo + 1 cucchiaio olio" (le alternative dopo "oppure" non contano)
    const out = []; const main = String(t || '').split(/\boppure\b|in alternativa|alternativ[ae]\s*:/i)[0];
    main.split(/[\n,;+•·]|\be\s+(?=\d)/).forEach(part => {
      const s = part.trim(); if (!s) return;
      let m = s.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grammi|ml|l|lt|litri|pz|pezzi|pezzo|fett[ae]|cucchia(?:io|i|ino|ini)|vasett[oi]|scatolett[ae]|uov[ao]|misurin[oi])?\.?\s+(?:di\s+|d')?(.{2,60})$/i);
      if (m) { const u = UNITS[(m[2] || 'pz').toLowerCase()] || 'pz'; const name = /^uov/i.test(m[2] || '') ? 'uova' : m[3]; return out.push(fix({ n: name, q: +m[1].replace(',', '.'), u })); }
      m = s.match(/^(.{2,60}?)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grammi|ml|l|pz|pezzi|fett[ae]|cucchia(?:io|i|ino|ini))\.?$/i);
      if (m) out.push(fix({ n: m[1], q: +m[2].replace(',', '.'), u: UNITS[m[3].toLowerCase()] || 'pz' }));
    });
    return out;
  }
  function fix(f) { if (f.u === 'kg') { f.q *= 1000; f.u = 'g'; } if (f.u === 'l') { f.q *= 1000; f.u = 'ml'; } return f; }
  function planFoods(P) {
    const L = [];
    ((P && P.meals) || []).forEach(m => {
      if (Array.isArray(m.foods) && m.foods.length) m.foods.forEach(f => { const n = f.n || f.name; if (!n) return; L.push(f.g != null ? { n, q: +f.g || 0, u: 'g' } : fix({ n, q: +f.q || 1, u: UNITS[String(f.u || 'pz').toLowerCase()] || f.u || 'pz' })); });
      else L.push(...parseNote(m.note));
    });
    return L;
  }
  const fmtQ = (q, u) => { if (!q) return ''; if (u === 'g' && q >= 1000) return (Math.round(q / 100) / 10).toString().replace('.', ',') + ' kg'; if (u === 'ml' && q >= 1000) return (Math.round(q / 100) / 10).toString().replace('.', ',') + ' l';
    const r = u === 'g' || u === 'ml' ? Math.ceil(q / 10) * 10 : Math.ceil(q * 2) / 2; return String(r).replace('.', ',') + ' ' + u; };

  /* ---------- date della spesa ---------- */
  function nextTrips(trip, n) { // prossime n date (Date) della spesa dalle impostazioni
    const dow = (trip && trip.dow && trip.dow.length) ? trip.dow : null; if (!dow) return [];
    const [h, mi] = String(trip.time || '10:00').split(':').map(Number); const out = []; const d = new Date(); d.setSeconds(0, 0);
    for (let k = 0; k < 21 && out.length < n; k++) { const x = new Date(d); x.setDate(d.getDate() + k); x.setHours(h || 0, mi || 0, 0, 0); if (dow.includes(x.getDay()) && x > Date.now() - 2 * 3600e3) out.push(x); }
    return out;
  }
  function coverDays(D) { const t = nextTrips(D.trip, 2); if (t.length === 2) return Math.max(1, Math.round((new Date(t[1]).setHours(0, 0, 0, 0) - new Date(t[0]).setHours(0, 0, 0, 0)) / 864e5)); return Math.max(1, Math.min(31, +D.days || 7)); }

  /* ---------- stato ---------- */
  let D = null, PLAN = null, PLAN_AT = '', saving = null, mounted = false;
  const key = () => 'shopL:' + ((dc().me || {}).id || 'demo');
  const blank = () => ({ link: false, days: 7, items: [], trip: { dow: [], time: '10:00', dur: 60 } });
  async function load() {
    const { sb, me } = dc(); D = null;
    try { D = JSON.parse(localStorage.getItem(key()) || 'null'); } catch (e) {}
    if (sb && me) {
      const [r, p] = await Promise.all([sb.from('shop_lists').select('data').eq('user_id', me.id).maybeSingle(), sb.from('meal_plans').select('plan,updated_at').eq('client_id', me.id).maybeSingle()]);
      if (!r.error && r.data) D = r.data.data; PLAN = p.data ? p.data.plan : null; PLAN_AT = p.data ? p.data.updated_at : '';
    }
    D = Object.assign(blank(), D || {}); D.trip = Object.assign(blank().trip, D.trip || {}); D.items = D.items || [];
    if (D.link && PLAN && (D.plan_at !== PLAN_AT || D.cov !== coverDays(D))) regen(false);
  }
  function save() {
    try { localStorage.setItem(key(), JSON.stringify(D)); } catch (e) {}
    const { sb, me } = dc(); if (!sb || !me) return; clearTimeout(saving);
    saving = setTimeout(() => sb.from('shop_lists').upsert({ user_id: me.id, data: D, updated_at: new Date().toISOString() }).then(r => { if (r.error) toast('Lista non salvata: ' + r.error.message); else { clearTimeout(save._c); save._c = setTimeout(() => dispatchEvent(new Event('dc-shop')), 20000); } }), 500);
    window.dispatchEvent(new Event('dc-shop'));
  }
  function regen(say) {
    const days = coverDays(D), foods = planFoods(PLAN), agg = {};
    foods.forEach(f => { const k = norm(f.n) + '|' + f.u; (agg[k] = agg[k] || { n: cap(norm(f.n)), q: 0, u: f.u }).q += f.q * days; });
    const doneOld = {}; D.items.filter(i => i.src === 'plan').forEach(i => { doneOld[norm(i.n)] = i.done; });
    D.items = D.items.filter(i => i.src !== 'plan').concat(Object.values(agg).map((x, j) => ({ id: 'p' + Date.now().toString(36) + j, n: x.n, q: x.q, u: x.u, cat: catOf(x.n), done: !!doneOld[norm(x.n)], src: 'plan' })));
    D.plan_at = PLAN_AT; D.cov = days; D.gen_at = new Date().toISOString(); save();
    if (say) toast(foods.length ? `Lista rifatta dal piano per ${days} ${days === 1 ? 'giorno' : 'giorni'}` : 'Nel piano non ci sono alimenti con le grammature');
    return foods.length;
  }

  /* ---------- interfaccia ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
#nShop{display:grid;gap:14px}#nShop h2{font-size:18px;margin:0}
.shTop{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
.shC{border:1px solid var(--line);border-radius:16px;padding:14px;background:var(--bg);display:grid;gap:10px;align-content:start}
.shSw{display:flex;gap:6px;flex-wrap:wrap}.shSw button{border:1.5px solid var(--line);background:var(--bg);border-radius:12px;padding:10px 12px;font-weight:700;cursor:pointer;flex:1 1 140px;text-align:left;min-height:44px;color:inherit}
.shSw button small{display:block;font-weight:500;color:var(--mut);font-size:12.5px}.shSw button.on{border-color:var(--blu);background:var(--ice)}
.shD{display:flex;gap:4px;flex-wrap:wrap}.shD button{border:1.5px solid var(--line);background:var(--bg);border-radius:10px;min-width:44px;height:40px;font-weight:700;cursor:pointer;color:inherit}.shD button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.shRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.shRow input{flex:1 1 160px;border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px;min-height:44px;background:var(--bg);color:inherit;box-sizing:border-box}
.shRow input[type=time],.shRow input[type=number]{flex:0 0 auto;width:auto}
.shG{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--bg)}.shG h3{margin:0;padding:10px 14px;font-size:14px;background:var(--ice);display:flex;justify-content:space-between}
.shI{display:flex;align-items:center;gap:12px;padding:10px 14px;border-top:1px solid var(--line)}.shI:first-of-type{border-top:0}.shI .n{flex:1;min-width:0}.shI .n b{font-weight:600}.shI .n small{color:var(--mut);margin-left:6px}
.shI.done .n{text-decoration:line-through;opacity:.55}.shI .x{border:0;background:none;color:var(--mut);font-size:20px;cursor:pointer;padding:4px 8px}
.shI .tg{font-size:11px;background:var(--ice);color:var(--blu2);border-radius:99px;padding:1px 7px;margin-left:6px;font-weight:700}
.shBusy{font-size:13px;color:var(--mut);display:grid;gap:3px}.shBusy span{display:block}.shBusy .free{color:var(--ok,#22a06b);font-weight:700}
.shLists{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;align-items:start}
@media print{body *{visibility:hidden}#nShop,#nShop *{visibility:visible}#nShop{position:absolute;inset:0}.shTop,.shNoP{display:none!important}}
</style>`);
  seg.insertAdjacentHTML('beforeend', '<button type="button" data-n="spesa">Spesa</button>');
  const host = document.createElement('div'); host.id = 'nShop'; host.hidden = true; ($('nDia') || $('nRic')).after(host);
  seg.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; const on = b.dataset.n === 'spesa'; host.hidden = !on;
    const dm = $('nDemo'); if (dm) { if (on) { dm.dataset.shp = dm.hidden ? '1' : ''; dm.hidden = true; } else if (dm.dataset.shp !== undefined) { dm.hidden = dm.dataset.shp === '1'; delete dm.dataset.shp; } }
    if (on) { ['nPiano', 'nRic', 'nDia'].forEach(id => { if ($(id)) $(id).hidden = true; }); seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); open(); } });
  async function open() { if (mounted) draw(); else host.innerHTML = '<p class="note">Carico la lista…</p>'; await load(); mounted = true; if (!(window.SWR && window.SWR.busy(host))) draw(); }

  function tripLine() {
    const t = nextTrips(D.trip, 1)[0]; if (!t) return 'Nessun giorno scelto: la lista copre ' + coverDays(D) + ' giorni.';
    const days = coverDays(D), end = new Date(t); end.setDate(end.getDate() + days - 1);
    return `Prossima spesa ${DOWL[t.getDay()]} ${t.getDate()}/${t.getMonth() + 1} alle ${D.trip.time}. La lista copre ${days} ${days === 1 ? 'giorno' : 'giorni'}, fino a ${DOWL[end.getDay()]}.`;
  }
  async function busyHtml() { // impegni del calendario personale nel giorno della prossima spesa
    const t = nextTrips(D.trip, 1)[0]; if (!t || !window.CALSYNC) return '';
    let ev = []; try { await window.CALSYNC.feedRow(); ev = await window.CALSYNC.dayEvents(t); } catch (e) {}
    if (!window.CALSYNC.linked()) return `<div class="shBusy"><span>Collega il tuo calendario in <a href="#agenda">Appuntamenti</a>: qui vedrai gli impegni di quel giorno e un orario libero per la spesa.</span></div>`;
    const dur = +D.trip.dur || 60, free = window.CALSYNC.freeSlot(t, ev, dur);
    return `<div class="shBusy"><b>${cap(DOWL[t.getDay()])}: nel tuo calendario</b>${ev.length ? ev.map(e => `<span>${e.allDay ? 'tutto il giorno' : e.s.toTimeString().slice(0, 5) + '-' + e.e.toTimeString().slice(0, 5)} · ${esc(e.t)}</span>`).join('') : '<span>Nessun impegno.</span>'}
      ${free ? `<span class="free">Libero per ${dur} min alle ${free}${free !== D.trip.time ? ` <button type="button" class="chip" data-sh="usefree" data-v="${free}">Usa questo orario</button>` : ' (l\'orario scelto è libero)'}</span>` : '<span>Nessuna finestra libera tra le 8 e le 21.</span>'}</div>`;
  }
  async function draw() {
    if (!mounted || host.hidden) return;
    const { me } = dc(); const hasFoods = planFoods(PLAN).length > 0;
    const groups = CATS.map(c => [c, D.items.filter(i => (i.cat || catOf(i.n)) === c[0])]).filter(g => g[1].length);
    const left = D.items.filter(i => !i.done).length;
    host.innerHTML = `<div><h1 style="margin-bottom:4px">Lista della spesa</h1><p class="sub" style="margin:0">${D.items.length ? `${left} da prendere su ${D.items.length}.` : 'La lista è vuota.'} ${esc(tripLine())}</p></div>
    <div class="shTop">
      <div class="shC"><h2>Come la costruisci</h2>
        <div class="shSw"><button type="button" data-sh="link" class="${D.link ? 'on' : ''}">Collegata al piano<small>Si costruisce da sola con gli alimenti del piano alimentare.</small></button><button type="button" data-sh="man" class="${D.link ? '' : 'on'}">A mano<small>La scrivi tu, voce per voce.</small></button></div>
        ${D.link ? (!me ? '<p class="note" style="margin:0">Entra con il tuo account cliente per collegare il piano del coach.</p>' : !PLAN ? '<p class="note" style="margin:0">Il coach non ha ancora caricato il piano alimentare.</p>' : !hasFoods ? '<p class="note" style="margin:0">Il tuo piano ha i pasti con i macro ma senza alimenti e grammature, quindi non c\'è nulla da mettere in lista. Chiedi al coach di aggiungerli, intanto scrivi le voci a mano qui sotto.</p>' : `<p class="note" style="margin:0">Quantità del piano × ${coverDays(D)} giorni. Si aggiorna quando il coach cambia il piano o quando cambi i giorni della spesa.</p><div class="shRow"><button type="button" class="chip" data-sh="regen">Rifai dal piano</button></div>`) : ''}
        ${!D.trip.dow.length ? `<div class="shRow"><label class="note" style="margin:0">Giorni coperti <input type="number" min="1" max="31" data-sh-f="days" value="${D.days}" style="width:80px"></label></div>` : ''}
      </div>
      <div class="shC"><h2>Quando fai la spesa</h2>
        <div class="shD">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-sh="dow" data-v="${d}" class="${D.trip.dow.includes(d) ? 'on' : ''}" aria-pressed="${D.trip.dow.includes(d)}">${DOW[d]}</button>`).join('')}</div>
        <div class="shRow"><label class="note" style="margin:0">Ora <input type="time" data-sh-f="time" value="${esc(D.trip.time)}"></label><label class="note" style="margin:0">Durata (min) <input type="number" min="15" max="240" step="15" data-sh-f="dur" value="${D.trip.dur}" style="width:90px"></label></div>
        <div id="shBusy"></div>
        <p class="note" style="margin:0">La spesa compare nel calendario del telefono con un promemoria 30 minuti prima, se hai collegato il calendario in <a href="#agenda">Appuntamenti</a>.</p>
      </div>
    </div>
    <div class="shC shNoP"><div class="shRow"><input id="shAdd" placeholder="Aggiungi: es. 2 kg mele, 1 l latte, carta forno" enterkeyhint="done"><button type="button" class="btn" data-sh="add">Aggiungi</button></div>
      <div class="shRow"><button type="button" class="chip" data-sh="share">Condividi la lista</button><button type="button" class="chip" data-sh="print">Stampa</button>${D.items.some(i => i.done) ? '<button type="button" class="chip" data-sh="clear">Togli le voci spuntate</button>' : ''}${D.items.length ? '<button type="button" class="chip" data-sh="reset">Ricomincia</button>' : ''}</div></div>
    <div class="shLists">${groups.map(([c, L]) => `<div class="shG"><h3><span>${c[1]}</span><span>${L.filter(i => !i.done).length}/${L.length}</span></h3>${L.sort((a, b) => a.done - b.done || a.n.localeCompare(b.n)).map(i => `<div class="shI ${i.done ? 'done' : ''}"><button type="button" class="chk ${i.done ? 'on' : ''}" data-sh="tog" data-v="${esc(i.id)}" aria-label="Preso"></button><div class="n"><b>${esc(i.n)}</b><small>${esc(fmtQ(i.q, i.u))}</small>${i.src === 'plan' ? '<span class="tg">piano</span>' : ''}</div><button type="button" class="x" data-sh="del" data-v="${esc(i.id)}" aria-label="Togli">×</button></div>`).join('')}</div>`).join('')}</div>`;
    const b = $('shBusy'); if (b) b.innerHTML = await busyHtml();
  }
  function addFromText(t) {
    const s = t.trim(); if (!s) return;
    s.split(/[,;\n]/).map(x => x.trim()).filter(Boolean).forEach(x => {
      const p = parseNote(x)[0] || { n: x, q: 0, u: '' };
      const ex = D.items.find(i => norm(i.n) === norm(p.n) && i.u === p.u && i.src === 'man' && !i.done);
      if (ex) ex.q += p.q; else D.items.push({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n: cap(p.n.trim()), q: p.q, u: p.u, cat: catOf(p.n), done: false, src: 'man' });
    });
    save(); draw();
  }
  const asText = () => CATS.map(c => [c, D.items.filter(i => !i.done && (i.cat || catOf(i.n)) === c[0])]).filter(g => g[1].length).map(([c, L]) => c[1].toUpperCase() + '\n' + L.map(i => `- ${i.n}${i.q ? ' ' + fmtQ(i.q, i.u) : ''}`).join('\n')).join('\n\n');
  host.addEventListener('click', async e => {
    const b = e.target.closest('[data-sh]'); if (!b) return; const a = b.dataset.sh, v = b.dataset.v;
    if (a === 'link') { D.link = true; if (PLAN) regen(true); else save(); return draw(); }
    if (a === 'man') { D.link = false; save(); return draw(); }
    if (a === 'regen') { regen(true); return draw(); }
    if (a === 'dow') { const d = +v; D.trip.dow = D.trip.dow.includes(d) ? D.trip.dow.filter(x => x !== d) : [...D.trip.dow, d].sort(); if (D.link && PLAN) regen(false); else save(); return draw(); }
    if (a === 'usefree') { D.trip.time = v; save(); return draw(); }
    if (a === 'add') { const i = $('shAdd'); addFromText(i.value); i.value = ''; setTimeout(() => $('shAdd') && $('shAdd').focus(), 0); return; }
    if (a === 'tog') { const i = D.items.find(x => x.id === v); if (i) i.done = !i.done; save(); return draw(); }
    if (a === 'del') { D.items = D.items.filter(x => x.id !== v); save(); return draw(); }
    if (a === 'clear') { D.items = D.items.filter(x => !x.done); save(); return draw(); }
    if (a === 'reset') { if (!confirm('Svuotare la lista?')) return; D.items = []; save(); if (D.link && PLAN) regen(true); return draw(); }
    if (a === 'print') return print();
    if (a === 'share') { const text = 'Lista della spesa\n\n' + asText(); if (!asText()) return toast('Non c\'è niente da prendere');
      try { if (window.NATIVE) await NATIVE.shareText({ title: 'Lista della spesa', text }); else if (navigator.share) await navigator.share({ title: 'Lista della spesa', text }); else { await navigator.clipboard.writeText(text); toast('Lista copiata: incollala dove vuoi'); } } catch (er) { toast('Non condiviso: ' + (er.message || er)); } }
  });
  host.addEventListener('keydown', e => { if (e.target.id === 'shAdd' && e.key === 'Enter') { e.preventDefault(); addFromText(e.target.value); e.target.value = ''; setTimeout(() => $('shAdd') && $('shAdd').focus(), 0); } });
  host.addEventListener('change', e => { const f = e.target.dataset.shF; if (!f) return; const val = e.target.value;
    if (f === 'days') D.days = Math.max(1, Math.min(31, +val || 7)); else if (f === 'time') D.trip.time = val || '10:00'; else if (f === 'dur') D.trip.dur = Math.max(15, Math.min(240, +val || 60));
    if (D.link && PLAN && f !== 'time' && f !== 'dur') regen(false); else save(); draw(); });
  addEventListener('dc-auth', () => { if (!host.hidden) open(); });
  addEventListener('dc-cal', () => { if (!host.hidden) draw(); });
  window.SHOP = { parseNote, planFoods, nextTrips, coverDays, catOf, fmtQ };
})();
