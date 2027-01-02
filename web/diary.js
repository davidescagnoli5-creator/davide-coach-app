/* Diario alimentare (Nutrizione → Diario): pasto come da piano, in parte, oppure alimenti diversi.
   Ricerca per nome (elenco base + Open Food Facts via /api/food), scanner barcode (BarcodeDetector o zxing.js), inserimento manuale.
   Salva in food_diary (Supabase) per il cliente; senza account resta nel telefono. Il coach vede il diario dei suoi clienti. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 3500); } };
  const R = n => Math.round(+n || 0), R1 = n => Math.round((+n || 0) * 10) / 10;
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const host = $('nDia'); if (!host) return;

  // valori medi indicativi per 100 g (crudo dove non indicato)
  const BASE = [['Petto di pollo', 110, 23, 0, 1.5], ['Tacchino, fesa', 107, 24, 0, 1.2], ['Manzo magro', 130, 21, 0, 5], ['Bresaola', 150, 32, 0, 2.6], ['Prosciutto crudo', 270, 26, 0, 18.5], ['Prosciutto cotto', 215, 20, 1, 14],
    ['Salmone', 185, 20, 0, 12], ['Merluzzo', 80, 17, 0, 0.7], ['Tonno al naturale (sgocciolato)', 110, 25, 0, 1], ['Uova intere', 140, 12.5, 0.5, 10], ['Albume', 50, 11, 0.7, 0.2], ['Tofu', 120, 13, 1, 7],
    ['Yogurt greco 0%', 57, 10, 4, 0], ['Latte parz. scremato', 46, 3.3, 5, 1.6], ['Fiocchi di latte', 100, 12, 3.5, 4.5], ['Ricotta', 146, 9, 3.5, 11], ['Mozzarella', 250, 18, 1, 19.5], ['Parmigiano', 390, 33, 0, 28],
    ['Riso basmati (crudo)', 350, 8, 78, 1], ['Pasta di semola (cruda)', 355, 12.5, 72, 1.5], ['Pasta integrale (cruda)', 340, 13, 66, 2.5], ['Pane integrale', 245, 9, 45, 3], ['Fiocchi d\'avena', 370, 13, 60, 7], ['Gallette di riso', 380, 8, 82, 3],
    ['Couscous (crudo)', 360, 12.5, 72, 1], ['Quinoa (cruda)', 370, 14, 64, 6], ['Patate', 80, 2, 17, 0.1], ['Patate dolci', 86, 1.6, 20, 0.1], ['Corn flakes', 375, 7, 84, 1], ['Biscotti secchi', 420, 7, 75, 10], ['Cracker integrali', 420, 11, 66, 12],
    ['Ceci lessati', 120, 7, 17, 2.5], ['Fagioli lessati', 105, 7, 16, 0.5], ['Lenticchie secche', 325, 23, 51, 1], ['Hummus', 240, 7, 14, 17],
    ['Banana', 90, 1.1, 20, 0.3], ['Mela', 52, 0.3, 12, 0.2], ['Arancia', 45, 0.9, 9, 0.2], ['Kiwi', 61, 1.1, 12, 0.5], ['Fragole', 32, 0.7, 6, 0.3], ['Mirtilli', 57, 0.7, 12, 0.3], ['Avocado', 160, 2, 2, 15],
    ['Zucchine', 17, 1.2, 2, 0.3], ['Broccoli', 34, 2.8, 4, 0.4], ['Spinaci', 23, 2.9, 1.1, 0.4], ['Pomodori', 18, 0.9, 3.5, 0.2], ['Insalata', 15, 1.4, 2, 0.2],
    ['Olio extravergine d\'oliva', 899, 0, 0, 99.9], ['Burro di arachidi', 590, 25, 15, 50], ['Mandorle', 600, 21, 6, 54], ['Noci', 680, 15, 7, 65], ['Cioccolato fondente 85%', 600, 10, 20, 46], ['Miele', 304, 0.3, 82, 0],
    ['Proteine whey', 380, 78, 6, 6], ['Pizza margherita', 270, 11, 33, 10]].map(x => ({ name: x[0], kcal: x[1], p: x[2], c: x[3], f: x[4], base: 1 }));
  const MICRO = [['fiber', 'Fibre', 'g'], ['sugar', 'Zuccheri', 'g'], ['satfat', 'Grassi saturi', 'g'], ['salt', 'Sale', 'g'], ['sodium', 'Sodio', 'mg'], ['chol', 'Colesterolo', 'mg'], ['ca', 'Calcio', 'mg'], ['fe', 'Ferro', 'mg'], ['k', 'Potassio', 'mg'], ['mg', 'Magnesio', 'mg'], ['zn', 'Zinco', 'mg'], ['vitc', 'Vitamina C', 'mg'], ['vitd', 'Vitamina D', 'µg'], ['b12', 'Vitamina B12', 'µg'], ['vita', 'Vitamina A', 'µg'], ['omega3', 'Omega 3', 'g']];
  window.MICRO = MICRO;
  const scaleM = (m, k) => { const o = {}; Object.keys(m || {}).forEach(x => { if (m[x] != null && isFinite(m[x])) o[x] = Math.round(m[x] * k * 1000) / 1000; }); return o; };
  // alimenti e ricette creati da zero (custom_foods: i miei + quelli del mio coach + quelli dei miei clienti se sono il coach); senza account restano sul telefono
  let CF = null, cfErr = '', cfMediaOk = true;
  const cfLocal = () => { try { return JSON.parse(localStorage.getItem('myFoods') || '[]'); } catch (e) { return []; } };
  // se il database non ha ancora le colonne foto/video (recipes-media.sql non eseguito), i media restano su questo dispositivo
  const cfMediaLocal = () => { try { return JSON.parse(localStorage.getItem('cfMedia') || '{}'); } catch (e) { return {}; } };
  const cfMediaSave = (id, x) => { const m = cfMediaLocal(); m[id] = { img: x.img || '', video: x.video || '', src_url: x.src_url || '' }; localStorage.setItem('cfMedia', JSON.stringify(m)); };
  async function loadCF(force) {
    if (CF && !force) return CF; const d = dc(); cfErr = '';
    if (d.me && d.sb) { const r = await d.sb.from('custom_foods').select('*').order('name').limit(2000); if (!r.error) { const loc = cfMediaLocal(); CF = (r.data || []).map(x => { const m = loc[x.id] || {}; if (!x.img && m.img) x.img = m.img; if (!x.video && m.video) x.video = m.video; if (!x.src_url && m.src_url) x.src_url = m.src_url; return Object.assign(x, { mine: x.owner === d.me.id, coach: !isPro() && x.owner !== d.me.id, clientOwned: isPro() && x.owner !== d.me.id }); }); return CF; } cfErr = r.error.message; }
    CF = cfLocal().map(x => Object.assign(x, { mine: true, local: true })); return CF;
  }
  async function saveCF(x) {
    const d = dc(), base = { kind: x.kind, name: String(x.name || '').trim().slice(0, 120), brand: x.brand || '', kcal: R1(x.kcal), p: R1(x.p), c: R1(x.c), f: R1(x.f), micro: x.micro || {}, serving: x.serving || null, ingredients: x.ingredients ?? [], note: x.note || '' };
    const media = { img: x.img || null, video: x.video || null, src_url: x.src_url || null, src: x.src || null };
    if (d.me && d.sb && !cfErr) {
      const run = row => x.id && !x.local ? d.sb.from('custom_foods').update(row).eq('id', x.id).select('*').single() : d.sb.from('custom_foods').insert(Object.assign({ owner: d.me.id }, row)).select('*').single();
      let r = await run(Object.assign({}, base, media));
      if (r.error && /column|schema cache|PGRST204/i.test(r.error.message || '')) { // colonne media non ancora create: salva senza, media sul dispositivo
        cfMediaOk = false; r = await run(base);
        if (!r.error) { cfMediaSave(r.data.id, x); toast('Salvato. Foto e video restano su questo dispositivo finché non esegui recipes-media.sql.'); }
      }
      if (r.error) { toast('Non salvato: ' + r.error.message); return null; } await loadCF(true); return r.data;
    }
    const L = cfLocal(); const row = Object.assign({}, base, media); row.id = x.id || 'l' + Date.now(); const i = L.findIndex(y => y.id === row.id); if (i >= 0) L[i] = row; else L.push(row); localStorage.setItem('myFoods', JSON.stringify(L)); await loadCF(true); return row;
  }
    function dyConfirm(msg) { // conferma in-app: il confirm() nativo in alcune sessioni viene annullato in automatico
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'plO'; o.innerHTML = `<div class="plB"><h2>Confermi?</h2><p>${esc(msg)}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" data-c="no">Annulla</button><button type="button" class="btn" data-c="ok" style="background:#c62828;border-color:#c62828">Elimina</button></div></div>`; document.body.appendChild(o);
      o.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (e.target === o) { o.remove(); return res(false); } if (!b) return; o.remove(); res(b.dataset.c === 'ok'); });
    });
  }
  async function delCF(x) {
    const d = dc(); if (!x.local && d.sb) { const r = await d.sb.from('custom_foods').delete().eq('id', x.id); if (r.error) return toast(r.error.message); }
    else localStorage.setItem('myFoods', JSON.stringify(cfLocal().filter(y => y.id !== x.id)));
    await loadCF(true);
  }
  const ingL = x => Array.isArray(x.ingredients) ? x.ingredients : (x.ingredients && x.ingredients.items) || [];
  const cfTag = x => x.kind === 'recipe' ? (x.mine ? 'Mia ricetta' : x.clientOwned ? 'Ricetta del cliente' : 'Ricetta del coach') : (x.mine ? 'Mio alimento' : x.clientOwned ? 'Alimento del cliente' : 'Alimento del coach');
  // alimenti classici dalle tabelle CREA (tabella food_ref): macro e micronutrienti per 100 g di parte edibile
  const refCache = {};
  async function refSearch(q) {
    const d = dc(); if (!d.sb) return null; const W = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 1).slice(0, 4).map(w => w.length > 4 ? w.slice(0, -1) : w); if (!W.length) return [];
    const key = W.join(' '); if (refCache[key]) return refCache[key];
    let qq = d.sb.from('food_ref').select('code,name,cat,kcal,p,c,f,micro,por'); W.forEach(w => { qq = qq.ilike('name', '%' + w + '%'); });
    const r = await qq.limit(60); if (r.error) return null;
    let L = (r.data || []).map(x => ({ name: x.name, kcal: +x.kcal || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0, micro: x.micro || {}, src: 'crea', code: 'crea:' + x.code, tag: 'CREA' + (x.cat ? ' · ' + x.cat : '') }));
    const w0 = W[0]; L.sort((a, b) => (b.name.toLowerCase().startsWith(w0) - a.name.toLowerCase().startsWith(w0)) || (/crud/i.test(b.name) - /crud/i.test(a.name)) || a.name.length - b.name.length);
    return (refCache[key] = L.slice(0, 25));
  }
  async function searchAll(s, withOff) {
    const q = s.trim(), cf = (q ? SMART.filter(await loadCF(), q, x => x.name + ' ' + (x.brand || ''), x => x.name) : await loadCF()).slice(0, q ? 20 : 40).map(x => Object.assign({}, x, { tag: cfTag(x) }));
    let ref = q.length >= 2 ? await refSearch(q).catch(() => null) : []; // senza database (offline) restano i valori medi di BASE
    const loc = ref === null || (!q) ? (q ? SMART.filter(BASE, q, x => x.name, x => x.name) : BASE).slice(0, q ? 12 : 20) : [];
    return cf.concat(ref || [], loc);
  }
  // icona per gli alimenti senza foto (valori medi, creati a mano)
  const ICO = [[/pollo|tacchino|manzo|bresaola|prosciutto|carne|hamburger/, '🍗'], [/salmone|merluzzo|tonno|pesce|gamber/, '🐟'], [/uov|albume/, '🥚'], [/yogurt|latte|ricotta|mozzarella|parmigiano|formagg|fiocchi di latte/, '🧀'],
    [/riso|pasta|couscous|quinoa/, '🍚'], [/pane|cracker|gallette|biscott|corn ?flakes|avena|cereal/, '🍞'], [/patat/, '🥔'], [/ceci|fagioli|lenticchie|hummus|tofu|soia/, '🫘'], [/banana|mela|arancia|kiwi|fragole|mirtilli|frutta/, '🍎'],
    [/avocado|zucchine|broccoli|spinaci|pomodor|insalata|verdur/, '🥦'], [/olio|burro/, '🫒'], [/mandorle|noci|arachidi/, '🥜'], [/cioccolato|miele/, '🍫'], [/whey|proteine/, '🥤'], [/pizza/, '🍕']];
  const ico = x => { const n = String(x.name || '').toLowerCase(); const h = ICO.find(i => i[0].test(n)); return h ? h[1] : x.kind === 'recipe' ? '🍲' : '🍽️'; };
  /* foto e video reali per alimenti e ricette: img/video possono essere URL esterni o percorsi nel bucket media */
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m && m[1]; };
  const ttId = u => { const m = String(u || '').match(/tiktok\.com\/(?:@[^/]+\/video\/|player\/v1\/|embed\/v2\/)(\d+)/); return m && m[1]; };
  const isPath = u => u && !/^https?:\/\//i.test(u) && !/^data:/i.test(u);
  const hasMedia = x => !!(x && (x.img || x.video));
  const SIG = {};
  async function signPath(p) { const d = dc(); if (!d.sb || !p) return ''; if (SIG[p]) return SIG[p]; try { const { data } = await d.sb.storage.from('media').createSignedUrl(p, 21600); return (SIG[p] = (data && data.signedUrl) || ''); } catch (e) { return ''; } }
  // miniatura: video in movimento se c'è un video (muto, in loop, solo quando visibile), altrimenti foto reale, altrimenti icona
  function pic(x, cls) {
    const c = cls || '';
    if (x.video) {
      if (isPath(x.video)) return `<span class="dyTh ${c}" data-rv="${esc(x.id || '')}" role="button" aria-label="Guarda il video di ${esc(x.name)}"><video class="rvV" muted loop playsinline preload="none" data-rvid="${esc(x.video)}"${x.img && !isPath(x.img) ? ` poster="${esc(x.img)}"` : ''} aria-hidden="true"></video><i>▶</i></span>`;
      const y = ytId(x.video); if (y) return `<span class="dyTh ${c}" data-rv="${esc(x.id || '')}" role="button" aria-label="Guarda il video di ${esc(x.name)}"><span class="rvY" data-yt="${y}" aria-hidden="true"><img src="https://i.ytimg.com/vi/${y}/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span><i>▶</i></span>`;
      const t = ttId(x.video); if (t) return `<span class="dyTh ${c}" data-rv="${esc(x.id || '')}" role="button" aria-label="Guarda il video di ${esc(x.name)}">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="dyIc">${ico(x)}</span>`}<i>▶</i></span>`;
      return `<span class="dyTh ${c}" data-rv="${esc(x.id || '')}" role="button" aria-label="Guarda il video di ${esc(x.name)}">${x.img && !isPath(x.img) ? `<img src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : x.img ? `<img data-rimg="${esc(x.img)}" alt="" loading="lazy">` : `<span class="dyIc">${ico(x)}</span>`}<i>▶</i></span>`;
    }
    if (x.img) return isPath(x.img) ? `<span class="dyTh ${c}"><img data-rimg="${esc(x.img)}" alt="" loading="lazy"></span>` : `<img src="${esc(x.img)}" alt="" loading="lazy" class="${c}" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=dyIc>${ico(x)}</span>'">`;
    return `<span class="dyIc ${c}">${ico(x)}</span>`;
  }
  let rvIO = null, rvYt = 0;
  function rLive(root) {
    const scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('img[data-rimg]').forEach(async im => { const u = await signPath(im.dataset.rimg); if (u) im.src = u; else im.remove(); });
    const signV = async v => { if (v.src) return; const u = await signPath(v.dataset.rvid); if (u) v.src = u + '#t=0.5'; };
    if (!('IntersectionObserver' in window)) { scope.querySelectorAll('.rvV').forEach(v => { signV(v); v.play && v.play().catch(() => {}); }); return; }
    if (!rvIO) rvIO = new IntersectionObserver(es => es.forEach(en => {
      const el = en.target;
      if (el.classList.contains('rvV')) { if (en.isIntersecting) { signV(el); const go = () => el.play().catch(() => {}); if (el.src) go(); else { const t = setInterval(() => { if (el.src) { clearInterval(t); go(); } }, 300); setTimeout(() => clearInterval(t), 6000); } } else el.pause(); return; }
      if (el.classList.contains('rvY')) {
        if (en.isIntersecting && !el.querySelector('iframe') && rvYt < 4) { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${el.dataset.yt}?autoplay=1&mute=1&loop=1&playlist=${el.dataset.yt}&controls=0&playsinline=1&rel=0`; f.allow = 'autoplay; encrypted-media'; f.title = 'Anteprima video'; f.setAttribute('aria-hidden', 'true'); el.appendChild(f); rvYt++; }
        else if (!en.isIntersecting && el.querySelector('iframe')) { el.querySelector('iframe').remove(); rvYt = Math.max(0, rvYt - 1); }
      }
    }), { rootMargin: '120px', threshold: 0.15 });
    scope.querySelectorAll('.rvV,.rvY').forEach(el => rvIO.observe(el));
  }
  // player grande al tocco sulla miniatura
  async function rPlayer(x) {
    if (!x) return;
    const o = document.createElement('div'); o.className = 'dyO'; document.body.appendChild(o);
    let media = '';
    if (x.video && isPath(x.video)) media = `<video controls playsinline autoplay style="width:100%;max-height:60vh;border-radius:14px;background:#000" data-rvid="${esc(x.video)}"></video>`;
    else if (x.video && ytId(x.video)) media = `<div style="position:relative;aspect-ratio:16/9"><iframe src="https://www.youtube-nocookie.com/embed/${ytId(x.video)}?autoplay=1&playsinline=1" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:14px" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Video ricetta"></iframe></div>`;
    else if (x.video && ttId(x.video)) media = `<div style="position:relative;aspect-ratio:9/16;max-height:65vh;margin:auto"><iframe src="https://www.tiktok.com/player/v1/${ttId(x.video)}?autoplay=1" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:14px" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="Video ricetta"></iframe></div>`;
    else if (x.video) media = `${x.img && !isPath(x.img) ? `<img src="${esc(x.img)}" alt="" style="width:100%;border-radius:14px" referrerpolicy="no-referrer">` : ''}<p><a href="${esc(x.video)}" target="_blank" rel="noopener">▶ Guarda il video di preparazione</a></p>`;
    else if (x.img && !isPath(x.img)) media = `<img src="${esc(x.img)}" alt="" style="width:100%;border-radius:14px" referrerpolicy="no-referrer">`;
    else if (x.img) media = `<img data-rimg="${esc(x.img)}" alt="" style="width:100%;border-radius:14px">`;
    o.innerHTML = `<div class="bx"><div class="hd"><h2>${esc(x.name)}</h2><button class="x" data-x aria-label="Chiudi">×</button></div>${media}
      <p class="note">${R(x.kcal)} kcal · ${R1(x.p)} P · ${R1(x.c)} C · ${R1(x.f)} F per 100 g${x.serving ? ' · porzione ' + R(x.serving) + ' g' : ''}</p>
      ${ingL(x).length ? `<p class="note">Ingredienti: ${ingL(x).map(i => esc(i.name) + ' ' + R(i.g) + ' g').join(', ')}</p>` : ''}
      ${x.note ? `<p class="note" style="white-space:pre-line">${esc(x.note)}</p>` : ''}
      ${x.src_url ? `<p class="note">Fonte: <a href="${esc(x.src_url)}" target="_blank" rel="noopener">${esc(x.src_url)}</a></p>` : ''}</div>`;
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) o.remove(); });
    rLive(o);
    const v = o.querySelector('video[data-rvid]'); if (v) { const u = await signPath(v.dataset.rvid); if (u) { v.src = u; v.play().catch(() => {}); } }
  }
  const safeName = n => String(n || 'file').normalize('NFD').replace(/[^\w.\-]+/g, '_').slice(-80);
  async function uploadMedia(file, isVideo) {
    const d = dc(); if (!d.me || !d.sb) throw new Error('Entra con il tuo account per caricare foto e video.');
    if (file.size > 50 * 1024 * 1024 && !(window.VIDSHRINK && VIDSHRINK.isVideo(file))) throw new Error('File oltre 50 MB: riducilo e riprova.');
    const p = `${d.me.id}/recipes/${Date.now()}-${safeName(file.name)}`;
    const up = await d.sb.storage.from('media').upload(p, file, { contentType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg') });
    if (up.error) throw up.error;
    return p;
  }
  window.FOODICO = ico;
  const DEFM = ['Colazione', 'Spuntino', 'Pranzo', 'Merenda', 'Cena'].map(n => ({ n }));

  const st = document.createElement('style');
  st.textContent = `#nDia .dyH{display:flex;align-items:center;gap:8px;margin:4px 0 12px;flex-wrap:wrap}#nDia .dyH b{font-size:18px;min-width:170px;text-align:center}
#nDia .dyH button,#nDia .dyA button,.dyO .seg button,.dyO .pc button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:7px 12px;font-weight:700;cursor:pointer;min-height:38px}
#nDia .dyPick{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--mut)}#nDia .dyPick input{min-height:38px;border:1.5px solid var(--line);border-radius:99px;padding:5px 10px;background:var(--bg);color:inherit;font:inherit}
#nDia .dyA button.ok{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
#nDia .dyT{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}#nDia .dyT small{color:var(--mut);font-size:12px}#nDia .dyT b{font-size:18px}
#nDia .dyT .bar{height:8px;border-radius:99px;background:var(--ice);overflow:hidden;margin-top:5px}#nDia .dyT .bar i{display:block;height:100%;background:var(--blu)}#nDia .dyT .bar i.ov{background:#e53935}
#nDia .dyM{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-top:10px;background:var(--bg)}
#nDia .dyM h3{margin:0;font-size:16px;display:flex;justify-content:space-between;gap:8px}#nDia .dyM h3 span{color:var(--mut);font-weight:600;font-size:13px}
#nDia .dyP{color:var(--mut);font-size:13px;margin:4px 0 8px}#nDia .dyA{display:flex;gap:6px;flex-wrap:wrap}#nDia .dyPair{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:6px}#nDia .dyPair button{width:100%;min-height:44px}
#nDia .dyE{display:flex;gap:8px;align-items:center;border-top:1px solid var(--line);padding:7px 0;font-size:14px}#nDia .dyE .g{flex:1;min-width:0}#nDia .dyE small{color:var(--mut);display:block;font-size:13px}
#nDia .dyEp{align-items:flex-start}#nDia .dyEp>.g>small{font-size:13px}#nDia .dyDf{margin:6px 0 2px;padding:0;list-style:none}#nDia .dyDf li{padding:4px 0;font-size:13.5px;line-height:1.4}#nDia .dyDf li small{display:block}#nDia .dyDf .no{color:var(--tx-err,#c62828);font-weight:700}#nDia .dyNt{margin:6px 0 0;font-size:13.5px;line-height:1.45;overflow-wrap:anywhere}
#nDia .dyGg{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px}#nDia .dyGg button{min-height:40px;border:1.5px solid var(--line);border-radius:99px;background:var(--bg);color:inherit;font:inherit;font-size:13px;font-weight:700;padding:6px 14px;cursor:pointer}#nDia .dyGg button.on{border-color:var(--blu);color:var(--blu)}
#nDia .dyM{scroll-margin-top:calc(84px + env(safe-area-inset-top,0px))}#nDia .dyM.dyHot{outline:3px solid var(--blu);outline-offset:3px}
#nDia .dyE button{border:0;background:none;color:var(--mut);cursor:pointer;font-size:18px}
#nDia .dyX{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px}#nDia .dyX input{flex:1;min-width:160px}
.dyO{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:75;display:flex;align-items:flex-end;justify-content:center}
.dyO .bx{background:var(--bg);color:var(--ink);border-radius:20px 20px 0 0;width:100%;max-width:640px;max-height:92vh;overflow:auto;padding:16px 16px 24px}
@media(min-width:700px){.dyO{align-items:center}.dyO .bx{border-radius:20px}}
.dyO .hd{display:flex;justify-content:space-between;align-items:center;gap:8px}.dyO h2{margin:0;font-size:19px}.dyO .x{border:0;background:var(--ice);border-radius:99px;width:36px;height:36px;font-size:18px;cursor:pointer;color:inherit}
.dyO .seg{display:flex;gap:6px;margin:10px 0}.dyO .seg button.on,.dyO .pc button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.dyO input{width:100%;box-sizing:border-box}.dyO .it{display:flex;gap:12px;align-items:center;width:100%;text-align:left;border:1px solid var(--line);background:var(--bg);color:inherit;border-radius:12px;padding:12px;margin-top:8px;cursor:pointer;line-height:1.45}.dyO .it b{font-size:16px;line-height:1.35}.dyO .it small{display:block;margin-top:3px;font-size:13.5px;line-height:1.45;color:var(--mut)}.dyPh{display:flex;gap:12px;align-items:center;line-height:1.5}.dyPh small{display:block;margin-top:4px;font-size:14px;line-height:1.55}.dyGr,.gr{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}.dyGr>div,.gr>div{border:1px solid var(--line);border-radius:12px;padding:10px;text-align:center}.dyGr small,.gr small{display:block;color:var(--mut);font-size:12px}.dyGr b,.gr b{font-size:18px}.dySearchBot{position:sticky;bottom:0;background:var(--bg);padding:10px 0 2px}.dySearchSide{float:left;width:54px;margin-right:10px}.dySearchSide input{writing-mode:vertical-rl;height:220px}.dyPrefB{margin-left:auto}
.dyO .it img{width:40px;height:40px;object-fit:cover;border-radius:8px;flex:none}.dyIc{width:40px;height:40px;border-radius:8px;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--ice);font-size:22px}
.dyO .dyPh{display:flex;gap:12px;align-items:center;margin:8px 0}.dyO .dyPh img,.dyO .dyPh .dyIc{width:84px;height:84px;border-radius:12px;object-fit:contain;background:#fff;border:1px solid var(--line);font-size:42px}.dyO .dyPh small{color:var(--mut)}.dyO .it small{display:block;color:var(--mut)}
.dyO video{width:100%;max-height:52vh;border-radius:14px;background:#000;object-fit:cover}.dyO .vw{position:relative}.dyO .vw i{position:absolute;left:12%;right:12%;top:45%;height:2px;background:#e53935;box-shadow:0 0 8px #e53935}
.dyO .gr{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:8px}.dyO .gr div{background:var(--ice);border-radius:12px;padding:8px;text-align:center}.dyO .gr small{display:block;color:var(--mut);font-size:11px}
.dyO label{display:block;font-size:13px;font-weight:700;margin:10px 0 4px}.dyO .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.dyTh{width:40px;height:40px;border-radius:8px;flex:none;position:relative;overflow:hidden;display:inline-block;background:var(--ice)}
.dyTh img,.dyTh video{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.dyTh i{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:20px;height:20px;border-radius:50%;background:rgba(11,13,18,.62);color:#fff;font-style:normal;font-size:10px;display:grid;place-items:center;pointer-events:none}
.dyTh .rvY,.dyTh .rvY img,.dyTh .rvY iframe{width:100%;height:100%;object-fit:cover;display:block;border:0;pointer-events:none}.dyTh .rvY{position:relative}.dyTh .rvY iframe{position:absolute;inset:0}
.dyO .dyPh .dyTh{width:84px;height:84px;border-radius:12px}.dyO .dyPh .dyTh i{width:30px;height:30px;font-size:14px}
.dyO .dyMed{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;margin-top:6px}
.dyO .dyMed .pv{width:96px;height:96px;border-radius:12px;overflow:hidden;background:var(--ice);flex:none;position:relative}
.dyO .dyMed .pv img,.dyO .dyMed .pv video{width:100%;height:100%;object-fit:cover;display:block}
.dyO .dyMed .pv .dyIc{width:100%;height:100%;font-size:40px}
.dyO .dyPend{border:1px dashed var(--line);border-radius:12px;padding:8px 10px;margin-top:6px}
.dyO .dyPend small{color:var(--mut);display:block}
.dyO .dyErr{color:var(--tx-err,#c62828);font-weight:700}
.dyO .dyNeedPhoto{display:inline-block;background:#fff3e0;color:#8d5a00;border:1px solid #f0c36d;border-radius:99px;padding:2px 8px;font-size:11px;font-weight:700;margin-top:2px}
.dyPrev{position:relative;border-radius:14px;overflow:hidden;background:#0b0d12;aspect-ratio:16/9;max-height:240px;margin:4px 0 8px;display:grid;place-items:center}
.dyPrev img,.dyPrev video{width:100%;height:100%;object-fit:cover;display:block}
.dyPrev.none{background:var(--card,#f4f6f9);color:var(--mut);border:1.5px dashed var(--line);aspect-ratio:auto;padding:22px}
.dyPrevP{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:34px;text-shadow:0 2px 10px rgba(0,0,0,.5)}
.dyPrevT{position:absolute;left:10px;bottom:8px;background:rgba(11,13,18,.65);color:#fff;font-size:12px;padding:2px 8px;border-radius:99px}
.dyPrevI{font-size:40px}
.dyMedBtns{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 8px}
.dyMedLink{display:flex;gap:6px;margin:2px 0 6px}.dyMedLink input{flex:1;min-width:0}
.dyMan{border:1.5px solid var(--line);border-radius:14px;padding:10px;margin:8px 0;background:var(--card,#f8fafc)}
.dyE.pend{border-style:dashed}
.dyO .btn.dyLab{display:block;width:100%;margin:10px 0 6px;min-height:46px}.dyO .dyLb{border:1.5px solid var(--blu);border-radius:14px;padding:12px;margin:10px 0}.dyO .dyLb .btn{width:100%;min-height:48px}.dyO .dyLb .note{margin:8px 0 0}`;
  document.head.appendChild(st);

  let dirty = true, hot = null, proDi = null, day = iso(new Date()), rows = [], useDb = false, err = '', who = null, clients = [], proPlan = null, me = null;
  const lsKey = d => 'diary:' + d;
  /* r354: il professionista legge il piano intero; con più giornate vale quella segnata dal cliente quel giorno, poi quella col nome del giorno, poi la prima */
  const DOW = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'];
  function proView() {
    const P = proPlan; if (!P) return P; const D = Array.isArray(P.days) && P.days.length > 1 ? P.days : null; let j = null;
    if (D) { const x = rows.find(r => r.data && r.data.src === 'pv' && D[r.data.di || 0]), w = DOW[new Date(day + 'T12:00').getDay()]; j = x ? x.data.di || 0 : D.findIndex(d => String((d && d.n) || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(w)); if (j < 0) j = 0; if (proDi != null && D[proDi]) j = proDi; }
    const Q = window.PLANS && PLANS.dayAt && Array.isArray(P.meals || D) ? PLANS.dayAt(P, j) : P; return window.NUTRI ? window.NUTRI.eff(Q) : Q;
  }
  const plan = () => isPro() ? proView() : (window.NUTRI && (window.NUTRI.planToday ? window.NUTRI.planToday() : window.NUTRI.plan()));
  const customMeals = () => { try { return JSON.parse(localStorage.getItem('diaryMeals:' + day) || '[]'); } catch (e) { return []; } };
  const mealsOf = P => { const base = (!P || P.mode === 'macros' || !Array.isArray(P.meals) || !P.meals.length) ? DEFM : (window.NUTRI ? window.NUTRI.fill(P) : P.meals);
    const extra = customMeals().filter(m => m && m.n && !base.some(b => b.n === m.n));
    const fromRows = [...new Set(rows.map(r => r.meal).filter(n => n && !base.some(b => b.n === n) && !extra.some(b => b.n === n)))].map(n => ({ n, custom: 1 }));
    return base.concat(extra, fromRows); };
  const showK = P => isPro() || !P || P.show_kcal !== false, showM = P => isPro() || !P || P.show_macros !== false;

  async function load() {
    const d = dc(); me = d.me; err = '';
    const uid = isPro() ? who : (me && d.prof && d.prof.role === 'client' ? me.id : null);
    useDb = !!(uid && d.sb);
    if (!useDb) { try { rows = JSON.parse(localStorage.getItem(lsKey(day)) || '[]'); } catch (e) { rows = []; } return; }
    const r = await d.sb.from('food_diary').select('*').eq('client_id', uid).eq('day', day).order('created_at');
    if (r.error) { err = r.error.message; useDb = isPro() ? true : false; rows = isPro() ? [] : JSON.parse(localStorage.getItem(lsKey(day)) || '[]'); return; }
    rows = r.data || [];
    // righe salvate solo sul telefono (fallback quando l'inserimento nel database è fallito): restano visibili
    try { const loc = JSON.parse(localStorage.getItem(lsKey(day)) || '[]').filter(x => /^l/.test(String(x.id)) && mineLoc(x) && !rows.some(y => y.data && x.data && y.data.rcId && y.data.rcId === x.data.rcId && (y.meal || '') === (x.meal || ''))); if (loc.length) rows = rows.concat(loc).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || ''))); } catch (e) {}
    syncLocal();
  }
  async function add(e) {
    if (window.VIEWAS && VIEWAS.frame) { toast('Vista sola lettura: il salvataggio è bloccato.'); return false; }
    if ((e.kind === 'plan' || e.kind === 'partial') && rows.some(r => (r.meal || '') === (e.meal || '') && (r.kind === 'plan' || r.kind === 'partial'))) { toast('Pasto già segnato nel diario: non lo conto due volte.'); draw(); return false; }
    const row = Object.assign({ day, kind: 'food', grams: null, kcal: 0, p: 0, c: 0, f: 0, note: '', data: {} }, e);
    ['kcal', 'p', 'c', 'f'].forEach(k => row[k] = R1(row[k]));
    if (!row.meal) { toast('Scegli prima il pasto'); return false; }
    const d = dc(), D0 = row.day; row.name = String(row.name || '').slice(0, 300);
    const localSave = r => { const L = lsRead(D0).filter(x => String(x.id) !== String(r.id)); L.push(r); lsWrite(D0, L); };
    // r331 (Mirko 25/12, tomino e hummus): si decide dall'account, non da useDb, che dopo la riapertura dell'app resta falso
    // finché il Diario non viene letto: dal Piano la riga finiva solo nel telefono e l'app diceva «Aggiunto».
    if (cliDb()) {
      row.client_id = d.me.id; row.pro_id = (d.prof && d.prof.pro_id) || null;
      // riga locale subito (id l…, _pending), insert atteso: se fallisce resta visibile «da inviare» e syncLocal la ritenta
      const tmp = { ...row, id: 'l' + Date.now() + Math.random(), created_at: new Date().toISOString(), _pending: 1 };
      busy.add(tmp.id); if (day === D0) rows.push(tmp); localSave(tmp); dirty = true; draw();
      let r; try { r = await d.sb.from('food_diary').insert(row).select('*').single(); } catch (x) { r = { error: x }; }
      if (!r.error) { const i = rows.findIndex(x => x.id === tmp.id); if (i >= 0) rows[i] = r.data; lsDrop(D0, tmp.id); }
      busy.delete(tmp.id);
      if (r.error) toast('«' + (row.name || 'Alimento') + '» è in ' + row.meal + ', ma non è ancora arrivato al coach: lo invio appena torna la connessione.');
      dispatchEvent(new Event('dc-diary')); draw(); return r.error ? 'local' : true;
    }
    row.id = 'l' + Date.now() + Math.random(); row.created_at = new Date().toISOString(); rows.push(row); localSave(row);
    if (window.DCPOINTS && useDb) window.DCPOINTS.award('diary', day, 10); dirty = true;
    draw(); return true;
  }
  /* scritture dal Piano (mealtrack.js, addmeal.js): la riga è nel telefono prima di partire; se la rete manca resta «da inviare» e parte da sola */
  async function put(row) {
    if (!cliDb()) return { error: { message: 'accesso non riuscito' } };
    const tmp = { ...row, id: 'l' + Date.now() + Math.random(), created_at: new Date().toISOString(), _pending: 1 }, L = lsRead(row.day); L.push(tmp); busy.add(tmp.id); lsWrite(row.day, L);
    let r; try { r = await dc().sb.from('food_diary').insert(row).select('id,day,meal,kind,name,note,data,created_at,grams,kcal,p,c,f').single(); } catch (x) { r = { error: x }; }
    busy.delete(tmp.id); if (!r.error) { lsDrop(row.day, tmp.id); return { data: r.data }; }
    if (r.error.code && !/^(PGRST30|5)/.test(r.error.code)) { lsDrop(row.day, tmp.id); return r; } // rifiutata dal server: ritentare non serve, lo dice il Piano
    return { data: tmp, local: 1 };
  }
  /* ---------- righe rimaste nel telefono (id l…): si vedono nel Piano e partono da sole, di qualunque giorno ---------- */
  const busy = new Set(); let syncing = null;
  const cliDb = () => { const d = dc(); return !!(d.sb && d.me && d.prof && d.prof.role === 'client' && !(window.VIEWAS && VIEWAS.frame)); };
  const lsRead = d => { try { const L = JSON.parse(localStorage.getItem(lsKey(d)) || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } };
  const lsWrite = (d, L) => { try { localStorage.setItem(lsKey(d), JSON.stringify(L)); } catch (e) {} };
  const lsDrop = (d, id) => lsWrite(d, lsRead(d).filter(x => String(x.id) !== String(id)));
  // le righe vecchie non hanno il proprietario: mai su un telefono usato anche dal coach (dyWho), mai se più vecchie dell'account
  const mineLoc = x => { const d = dc(), c = (d.prof || {}).created_at; if (!d.me) return true; if (x.client_id) return x.client_id === d.me.id;
    return !localStorage.getItem('dyWho') && !(c && x.created_at && new Date(x.created_at) < new Date(c)); };
  function localRows() {
    if (!cliDb()) return []; const out = [];
    for (let i = 0; i < localStorage.length; i++) { const m = /^diary:(\d{4}-\d{2}-\d{2})$/.exec(localStorage.key(i) || ''); if (m) lsRead(m[1]).forEach(x => { if (x && /^l/.test(String(x.id)) && x.meal && ['plan', 'partial', 'food'].includes(x.kind || 'food') && mineLoc(x)) out.push(Object.assign({}, x, { day: m[1] })); }); }
    return out;
  }
  function syncLocal() { if (!syncing) syncing = syncRun().catch(() => {}).then(() => { syncing = null; }); return syncing; }
  async function syncRun() {
    const d = dc(), L = localRows().filter(x => !busy.has(x.id)); if (!L.length) return;
    const ms = x => new Date(x.created_at || 0).getTime(), same = (a, b) => (a.meal || '') === (b.meal || '') && (a.name || '') === (b.name || ''), isPl = x => x.kind === 'plan' || x.kind === 'partial';
    let sent = 0; const rec = [];
    for (const D of [...new Set(L.map(x => x.day))]) {
      const q = await d.sb.from('food_diary').select('id,day,meal,kind,name,grams,data,created_at').eq('client_id', d.me.id).eq('day', D); if (q.error) return; const have = q.data || [];
      const T = L.filter(x => x.day === D).sort((a, b) => ms(a) - ms(b));
      for (const x of T) {
        if (dc().me !== d.me && (dc().me || {}).id !== d.me.id) return;
        // già nel database? _pending: stessa riga arrivata ma risposta persa. Riga vecchia (invisibile a chi l'ha scritta): riscritta dopo, a mano o qui
        const dup = have.some(y => x.data && x.data.rcId ? y.data && y.data.rcId === x.data.rcId && (y.meal || '') === x.meal : isPl(x) ? isPl(y) && (y.meal || '') === x.meal
          : same(x, y) && (x._pending ? Math.abs(ms(y) - ms(x)) < 6e4 && +(y.grams || 0) === +(x.grams || 0) : ms(y) >= ms(x) - 6e4))
          || (!x._pending && T.some(y => y !== x && !y._pending && same(x, y) && ms(y) > ms(x)));
        if (dup) { try { const K = JSON.parse(localStorage.getItem('diary:doppi') || '[]'); K.push(x); localStorage.setItem('diary:doppi', JSON.stringify(K.slice(-200))); } catch (e) {} lsDrop(D, x.id); sent++; continue; }
        const row = { client_id: d.me.id, pro_id: d.prof.pro_id || null, day: D, meal: x.meal, kind: x.kind || 'food', name: String(x.name || '').slice(0, 300), grams: x.grams ?? null, kcal: x.kcal || 0, p: x.p || 0, c: x.c || 0, f: x.f || 0, barcode: x.barcode || null, note: x.note || '', data: Object.assign({}, x.data || {}, x._pending ? {} : { rec: 1 }) };
        if (x.created_at) row.created_at = x.created_at;
        if (!lsRead(D).some(y => y.id === x.id)) continue; // tolta nel frattempo
        const r = await d.sb.from('food_diary').insert(row).select('*').single(); if (r.error) continue;
        have.push(r.data); lsDrop(D, x.id); sent++; if (!x._pending) rec.push(row.name);
      }
    }
    if (sent) dispatchEvent(new Event('dc-diary'));
    if (rec.length) setTimeout(() => toast((rec.length === 1 ? 'Recuperato' : 'Recuperati') + ' dal telefono: ' + rec.slice(0, 3).join(', ') + (rec.length > 3 ? ' e altri ' + (rec.length - 3) : '') + '. Ora li vede anche il coach.'), 1200);
  }
  addEventListener('online', () => syncLocal());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncLocal(); });
  async function del(id) {
    const before = rows; dirty = true; rows = rows.filter(x => String(x.id) !== String(id)); if (!useDb) localStorage.setItem(lsKey(day), JSON.stringify(rows)); draw();
    if (/^l/.test(String(id))) { try { localStorage.setItem(lsKey(day), JSON.stringify(JSON.parse(localStorage.getItem(lsKey(day)) || '[]').filter(x => String(x.id) !== String(id)))); } catch (e) {} }
    else if (useDb && !/^tmp/.test(String(id))) { const r = await dc().sb.from('food_diary').delete().eq('id', id); if (r.error) { rows = before; draw(); return toast('Non eliminato: ' + r.error.message); } if (window.MEALAI) MEALAI.drop(before.find(x => String(x.id) === String(id))); }
  }

  // r193 (Mirko): cambia i grammi di un alimento già nel diario; kcal/macro e totale pasto si aggiornano subito
  function askGrams(r) { // finestra dell'app al posto del prompt del browser, con le calorie che cambiano mentre si scrive
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'dyO dyGq'; o.innerHTML = `<div class="bx" role="dialog" aria-modal="true" aria-label="Cambia i grammi"><div class="hd"><h2>${esc(r.name || 'Alimento')}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div><label>Quanti grammi hai mangiato?</label><input type="number" inputmode="decimal" min="0" max="5000" value="${R(r.grams)}" aria-label="Grammi"><p class="note" data-k></p><button type="button" class="btn" data-ok style="width:100%">Salva</button></div>`;
      const i = o.querySelector('input'), k = o.querySelector('[data-k]'), paint = () => { k.textContent = showK(plan()) ? R((+r.kcal || 0) * (parseFloat(i.value) || 0) / +r.grams) + ' kcal' : ''; }; let done = false; const end = v => { if (done) return; done = true; o.remove(); res(v); };
      i.oninput = paint; paint(); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); end(i.value); } };
      o.addEventListener('click', e => { if (e.target.closest('[data-ok]')) end(i.value); else if (e.target.closest('[data-x]') || (e.target === o && !window.OUTCLOSE)) end(null); });
      document.body.appendChild(o); new MutationObserver((m, ob) => { if (!o.isConnected) { ob.disconnect(); end(null); } }).observe(document.body, { childList: true }); setTimeout(() => { i.focus(); i.select(); }, 30);
    });
  }
  async function editGrams(id, row) { // row: riga aperta dal Piano, quando il Diario non è ancora stato letto
    const r = rows.find(x => String(x.id) === String(id)) || row; if (!r || !(+r.grams > 0)) return;
    const raw = await askGrams(r); if (raw == null) return; const rd = r.day || day;
    const n = Math.round(parseFloat(String(raw).replace(',', '.')));
    if (!isFinite(n) || n < 0 || n > 5000) return toast('Grammi non validi');
    const per = r.data && r.data.per100, k = n / 100, sc = n / (+r.grams);
    const up = per ? { grams: n, kcal: R1(per.kcal * k), p: R1(per.p * k), c: R1(per.c * k), f: R1(per.f * k) }
      : { grams: n, kcal: R1((+r.kcal || 0) * sc), p: R1((+r.p || 0) * sc), c: R1((+r.c || 0) * sc), f: R1((+r.f || 0) * sc) };
    if (r.data && r.data.micro && sc) up.data = Object.assign({}, r.data, { micro: scaleM(r.data.micro, sc) });
    const before = { ...r }; Object.assign(r, up); dirty = true; draw();
    const mealTot = (rows.includes(r) ? rows : [r]).filter(x => (x.meal || '') === (r.meal || '')).reduce((a, x) => a + (+x.kcal || 0), 0);
    toast(`${r.name || 'Alimento'}: ${n} g · ${R(r.kcal)} kcal${rows.includes(r) ? ` · pasto ${R(mealTot)} kcal` : ''}`);
    if (/^l/.test(String(id)) || (!useDb && !cliDb())) {
      try { const L = JSON.parse(localStorage.getItem(lsKey(rd)) || '[]'); const x = L.find(y => String(y.id) === String(id));
        if (x) { Object.assign(x, up); localStorage.setItem(lsKey(rd), JSON.stringify(L)); } } catch (e) {}
      dispatchEvent(new Event('dc-diary')); return;
    }
    const q = await dc().sb.from('food_diary').update(up).eq('id', id);
    if (q.error) { Object.assign(r, before); draw(); return toast('Non salvato: ' + q.error.message); }
    dispatchEvent(new Event('dc-diary'));
  }

  /* ---------- ricette dal ricettario: il piano settimanale scrive nel diario ---------- */
  // Il ricettario (iframe in Nutrizione) invia 'rc-diary-add' quando il cliente fa
  // "Aggiungi al piano settimanale": la ricetta viene scritta in food_diary nel
  // giorno scelto della settimana corrente, con dosi e valori, e il diario si apre
  // su quel giorno. Prima l'aggiunta restava nel localStorage del ricettario, che
  // il diario non legge: per questo non compariva.
  const RC_SLOTS = { colazione: 'Colazione', pranzo: 'Pranzo', spuntino: 'Spuntino', cena: 'Cena' };
  const RC_DAYS = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
  function rcDateFor(dayIdx, base) {
    const t = base ? new Date(base + 'T12:00') : new Date(); t.setHours(12, 0, 0, 0);
    const mon = new Date(t.getTime() - ((t.getDay() + 6) % 7) * 864e5);
    return iso(mon.getTime() + (+dayIdx || 0) * 864e5);
  }
  function rcMealFor(slot) {
    const re = { colazione: /colazion/i, pranzo: /pranzo/i, spuntino: /spuntino|merenda/i, cena: /cena/i }[slot];
    const hit = re && mealsOf(plan()).find(m => re.test(m.n || ''));
    return hit ? hit.n : (RC_SLOTS[slot] || 'Pranzo');
  }
  const rcUid = () => { const d = dc(); return d.me && d.prof && d.prof.role === 'client' ? d.me.id : null; };
  async function rcRowsOn(dateISO) {
    const d = dc(), uid = rcUid();
    if (uid && d.sb) { const r = await d.sb.from('food_diary').select('*').eq('client_id', uid).eq('day', dateISO).order('created_at'); if (!r.error) return { db: true, rows: r.data || [] }; }
    try { return { db: false, rows: JSON.parse(localStorage.getItem(lsKey(dateISO)) || '[]') }; } catch (e) { return { db: false, rows: [] }; }
  }
  async function rcDeleteWhere(dateISO, pred) {
    const cur = await rcRowsOn(dateISO), hit = cur.rows.filter(pred); if (!hit.length) return;
    if (cur.db) { for (const x of hit) await dc().sb.from('food_diary').delete().eq('id', x.id); }
    try { localStorage.setItem(lsKey(dateISO), JSON.stringify(JSON.parse(localStorage.getItem(lsKey(dateISO)) || '[]').filter(x => !pred(x)))); } catch (e) {}
    if (dateISO === day) rows = rows.filter(x => !pred(x));
  }
  async function rcWrite(dateISO, m) {
    const d = dc(), meal = rcMealFor(m.slot);
    const entry = { day: dateISO, meal, kind: 'food', name: String(m.title || 'Ricetta').slice(0, 200), grams: m.grams || null,
      kcal: R1(m.kcal), p: R1(m.p), c: R1(m.c), f: R1(m.f), note: 'Dal ricettario',
      data: { rcId: m.rcId, rcPlan: 1, slot: m.slot, ingredients: Array.isArray(m.ingredients) ? m.ingredients.slice(0, 40) : [] } };
    await rcDeleteWhere(dateISO, x => x.data && x.data.rcId === m.rcId && (x.meal || '') === meal); // ri-aggiungere sostituisce, non duplica
    const uid = rcUid();
    if (uid && d.sb) {
      const r = await d.sb.from('food_diary').insert(Object.assign({ client_id: uid, pro_id: d.prof.pro_id || null }, entry)).select('*').single();
      if (!r.error) return { ok: true };
      // inserimento fallito: resta sul telefono (load() unisce le righe locali), così compare comunque
      try { const L = JSON.parse(localStorage.getItem(lsKey(dateISO)) || '[]'); L.push(Object.assign({ id: 'l' + Date.now() + Math.random(), created_at: new Date().toISOString() }, entry)); localStorage.setItem(lsKey(dateISO), JSON.stringify(L)); } catch (e) {}
      return { ok: true, local: true, err: r.error.message };
    }
    try { const L = JSON.parse(localStorage.getItem(lsKey(dateISO)) || '[]'); L.push(Object.assign({ id: 'l' + Date.now() + Math.random(), created_at: new Date().toISOString() }, entry)); localStorage.setItem(lsKey(dateISO), JSON.stringify(L)); } catch (e) { return { ok: false }; }
    return { ok: true, local: true };
  }
  async function rcShow(dateISO) {
    day = dateISO; dirty = true;
    if (window.NUTRI && window.NUTRI.show) window.NUTRI.show('dia'); // dispaccia dc-diary → refresh
    await refresh();
  }
  async function rcAdd(m) {
    if (isPro() || !m || !m.title) return;
    const dateISO = rcDateFor(m.dayIdx), r = await rcWrite(dateISO, m);
    if (!r.ok) return toast('Ricetta non salvata nel diario: riprova');
    await rcShow(dateISO);
    toast(`«${m.title}» è nel diario di ${RC_DAYS[+m.dayIdx] || 'oggi'}${r.local && rcUid() ? ' (salvata sul telefono)' : ''}`);
  }
  async function rcPlan(m) {
    if (isPro() || !m || !Array.isArray(m.items) || !m.items.length) return;
    let n = 0; for (const it of m.items) { const r = await rcWrite(rcDateFor(it.dayIdx), it); if (r.ok) n++; }
    await rcShow(iso(new Date()));
    toast(n ? `Menu della settimana nel diario: ${n} ricette` : 'Menu non salvato nel diario: riprova');
  }
  async function rcRemove(m) {
    if (isPro() || !m) return;
    const dateISO = rcDateFor(m.dayIdx);
    await rcDeleteWhere(dateISO, x => x.data && x.data.rcPlan && x.data.slot === m.slot);
    if (dateISO === day) await refresh();
  }
  async function rcClear() {
    if (isPro()) return;
    for (let i = 0; i < 7; i++) await rcDeleteWhere(rcDateFor(i), x => x.data && x.data.rcPlan);
    await refresh();
  }
  function rcPrint(html) { // stampa richiesta dal ricettario quando la finestra nuova è bloccata
    let w = null; try { w = window.open('', '_blank'); } catch (e) {}
    if (w && w.document) { w.document.open(); w.document.write(html); w.document.close(); return; }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    const fw = f.contentWindow; fw.document.open(); fw.document.write(html); fw.document.close();
    setTimeout(() => f.remove(), 60000);
  }
  addEventListener('message', e => {
    if (e.origin !== location.origin) return;
    const m = e.data; if (!m || typeof m !== 'object') return;
    if (m.t === 'rc-diary-add') rcAdd(m);
    else if (m.t === 'rc-diary-plan') rcPlan(m);
    else if (m.t === 'rc-diary-remove') rcRemove(m);
    else if (m.t === 'rc-diary-plan-clear') rcClear();
    else if (m.t === 'rc-print' && typeof m.html === 'string') rcPrint(m.html);
  });

  const M0 = () => mealsOf(plan()), longN = m => !!(m.note && m.note.length > 90 && (m.foods || []).length && window.MEALTRACK && MEALTRACK.noteWin); // testo lungo chiuso, come nel Piano
  function draw() {
    const P = plan(), M = mealsOf(P), ro = isPro();
    const tot = rows.reduce((a, r) => { a.kcal += +r.kcal; a.p += +r.p; a.c += +r.c; a.f += +r.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
    const T = P ? { kcal: P.kcal, p: P.p, c: P.c, f: P.f } : null;
    const cell = (l, k, u) => { const v = R(tot[k]), t = T && +T[k]; const pc = t ? Math.min(100, v / t * 100) : 0;
      return `<div><small>${l}</small><br><b>${v}${u}</b>${t ? ` <small>/ ${R(t)}${u}</small><div class="bar"><i class="${v > t * 1.05 ? 'ov' : ''}" style="width:${pc}%"></i></div>` : ''}</div>`; };
    const cells = [showK(P) ? cell('Kcal', 'kcal', '') : '', ...(showM(P) ? [cell('Proteine', 'p', ' g'), cell('Carboidrati', 'c', ' g'), cell('Grassi', 'f', ' g')] : [])].filter(Boolean);
    const dl = new Date(day + 'T12:00'), today = iso(new Date());
    const lab = day === today ? 'Oggi' : day === iso(Date.now() - 864e5) ? 'Ieri' : dl.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    // piano non ancora iniziato (o concluso) rispetto al giorno mostrato: target e pasti sono un'anteprima, non il piano di quel giorno
    const pStart = P && P.start, pN = Math.max(1, (P && P.nweeks) || 1);
    const pFut = !!(P && pStart && day < pStart), pDone = !!(P && pStart && day >= iso(new Date(pStart + 'T12:00').getTime() + pN * 7 * 864e5));
    const pBan = pFut ? `<p class="note">📅 Piano programmato: inizia il ${new Date(pStart + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}. I target e i pasti qui sotto sono l'anteprima della settimana 1, non il piano di ${day === today ? 'oggi' : 'questo giorno'}: segna pure cosa mangi, il piano parte alla sua data.</p>`
      : pDone ? `<p class="note">Questo piano si è concluso il ${new Date(new Date(pStart + 'T12:00').getTime() + pN * 7 * 864e5 - 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}: i target mostrati sono quelli dell'ultima settimana.</p>` : '';
    const mealRows = n => rows.filter(r => (r.meal || '') === n);
    const extra = rows.filter(r => !M.some(m => m.n === r.meal));
    // r354, vista del professionista: cosa è cambiato rispetto al piano, una riga per alimento (prima era una frase unica nella nota)
    const diff = r => { const F = r.data && r.data.src === 'pv' && Array.isArray(r.data.foods) ? r.data.foods : null; if (!F) return null; const C = F.filter(f => f && (f.of || f.eaten || f.skip));
      return C.length ? `<ul class="dyDf">${C.map(f => `<li><b>${esc(f.name)}</b> ${f.skip ? '<span class="no">non mangiato</span>' : f.eaten ? `<span>${esc(f.eaten)}</span> <small>nel piano ${esc(f.qty)}</small>` : `<span>${esc(f.qty)}</span>`}${f.of ? `<small>al posto di ${esc(f.of)}</small>` : ''}</li>`).join('')}</ul>${C.length < F.length ? '<small>Il resto come da piano</small>' : ''}` : '<small>Tutto come previsto, nessun cambio</small>'; };
    const autoNote = t => /^(Varianti: |Quantità diverse: |Come da piano$)/.test(t || '');
    const entryPro = r => { const D = r.data || {}, df = diff(r), ai = window.MEALAI && MEALAI.report ? MEALAI.report(r) : '', nt = r.note && !(df && autoNote(r.note)) ? r.note : '';
      return `<div class="dyE dyEp" data-dyr="${esc(r.id)}"><div class="g"><b>${esc(r.name || (r.kind === 'plan' ? 'Come da piano' : 'Alimento'))}</b>${r.grams ? ` · ${R(r.grams)} g` : ''}<small>${r.kind === 'plan' ? 'Come da piano' : r.kind === 'partial' ? 'In parte' : D.rcId ? 'Ricetta' : (D.media || []).length || D.ai ? 'Foto o vocale' : 'Alimento'} · ${R(r.kcal)} kcal · ${R(r.p)} P · ${R(r.c)} C · ${R(r.f)} G${r.created_at ? ' · segnato alle ' + new Date(r.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : ''}</small>${df || ''}${nt ? `<p class="dyNt">${esc(nt)}</p>` : ''}${!(D.ai && D.ai.items) && D.ingredients && D.ingredients.length ? `<ul class="dyDf">${D.ingredients.map(i => `<li><b>${esc(i.name)}</b> <span>${R(i.g)} g</span></li>`).join('')}</ul>` : ''}${ai}</div></div>`; };
    const entry = ro ? entryPro : r => `<div class="dyE"><div class="g"><b>${esc(r.name || (r.kind === 'plan' ? 'Come da piano' : 'Alimento'))}</b>${r.grams ? ` · ${R(r.grams)} g` : ''}<small>${r.kind === 'plan' ? 'Come da piano' : r.kind === 'partial' ? 'In parte' : (r.data && r.data.rcId ? 'Ricetta' : 'Alimento')}${showK(P) ? ' · ' + R(r.kcal) + ' kcal' : ''}${showM(P) ? ` · ${R(r.p)} P · ${R(r.c)} C · ${R(r.f)} F` : ''}${r.note ? ' · ' + esc(r.note) : ''}${r._pending ? ' · da inviare' : ''}</small>${r.data && r.data.ingredients && r.data.ingredients.length ? `<small>Ingredienti: ${r.data.ingredients.slice(0, 12).map(i => esc(i.name) + ' ' + R(i.g) + ' g').join(', ')}${r.data.ingredients.length > 12 ? '…' : ''}</small>` : ''}${window.MEALAI ? MEALAI.media(r) : ''}</div>${ro ? '' : `${window.MEALAI && r.data && (r.data.ai || (r.data.media || []).length) && !/^(l|tmp)/.test(String(r.id)) ? `<button type="button" data-pfed="${r.id}" aria-label="Rivedi foto, vocale e stima" title="Rivedi foto, vocale e stima">✎</button>` : ''}${r.kind === 'food' && +r.grams > 0 ? `<button type="button" data-grams="${r.id}" aria-label="Cambia grammi" title="Cambia grammi">✎</button>` : ''}<button type="button" data-del="${r.id}" aria-label="Elimina">×</button>`}</div>`;
    host.innerHTML = `${ro ? `<div class="dyH"><select id="dyWho" style="width:auto;min-width:220px"><option value="">Scegli un cliente</option>${clients.map(c => `<option value="${c.id}" ${c.id === who ? 'selected' : ''}>Diario di ${esc(c.name || 'cliente')}</option>`).join('')}</select></div>` : ''}
      <div class="dyH"><button type="button" data-dd="-1" aria-label="Giorno prima">‹</button><b>${esc(lab)}</b><button type="button" data-dd="1" aria-label="Giorno dopo" ${day >= iso(Date.now() + 7 * 864e5) ? 'disabled' : ''}>›</button>${day !== today ? '<button type="button" data-dd="0">Oggi</button>' : ''}<label class="dyPick">Scegli giorno<input type="date" data-dypick="1" value="${day}" max="${iso(Date.now() + 7 * 864e5)}" aria-label="Scegli il giorno da modificare"></label><button type="button" data-fm="1" style="margin-left:auto">Alimenti e ricette</button></div>${day < today && !ro ? '<p class="note">Stai modificando un giorno precedente: puoi segnare, aggiungere, cambiare ed eliminare i pasti di questo giorno.</p>' : ''}
      ${err && !ro ? '<p class="note">Il diario si salva per ora solo su questo telefono: manca l\'aggiornamento del database (supabase-step9.sql).</p>' : ''}
      ${err && ro ? `<p class="note" style="color:var(--tx-err,#c62828)">Diario non ancora attivo: manca l'aggiornamento del database (supabase-step9.sql).</p>` : ''}
      ${!useDb && !ro ? '<p class="note">Senza account il diario resta su questo telefono. Entra da Messaggi per condividerlo con il coach.</p>' : ''}
      ${ro && !who ? '<p class="sub">Scegli un cliente per vedere cosa ha mangiato.</p>' : `
      ${pBan}
      ${P && (P._wk != null || P._day != null) ? `<p class="note" style="margin:0 0 6px">Target del piano${P._wk != null ? ': settimana ' + (P._wk + 1) + ' di ' + pN : ''}${P._day != null && P.days && P.days[P._day] ? ' · giornata ' + esc(P.days[P._day].n || P._day + 1) : ''}</p>` : ''}
      ${ro && P && P._day != null && P.mode !== 'macros' && (P.days || []).length > 1 ? `<div class="dyGg" role="group" aria-label="Giornata del piano da confrontare">${P.days.map((d, j) => `<button type="button" data-dyg="${j}" class="${j === P._day ? 'on' : ''}" aria-pressed="${j === P._day}">${esc(d.n || 'Giornata ' + (j + 1))}</button>`).join('')}</div>` : ''}
      <div class="c ice">${cells.length ? `<div class="dyT" style="grid-template-columns:repeat(${cells.length},1fr)">${cells.join('')}</div>` : `<b>${rows.length} ${rows.length === 1 ? 'voce registrata' : 'voci registrate'}</b>`}
        ${P && P.mode === 'macros' && !ro ? '<p class="note" style="margin:8px 0 0">Il coach ti ha dato i macro del giorno: componi i pasti come preferisci.</p>' : ''}
        ${T && T.kcal ? (() => { const d = (l,k,u) => { const v = R(tot[k]) - R(T[k]); return `${l} ${v > 0 ? '+' : ''}${v}${u}`; };
          return `<p class="note" style="margin:8px 0 0"><b>Previsto dal piano</b> ${R(T.kcal)} kcal · <b>Mangiato</b> ${R(tot.kcal)} kcal · <b>Scostamento:</b> ${d('kcal','kcal','')}${showM(P) ? ' · ' + d('P','p',' g') + ' · ' + d('C','c',' g') + ' · ' + d(ro ? 'G' : 'F','f',' g') : ''}</p>`; })() : ''}</div>
      ${M.map((m, i) => { const L = mealRows(m.n), hasPlan = P && P.mode !== 'macros' && m.kcal, pv = ro && L.find(r => r.data && r.data.src === 'pv');
        return `<div class="dyM${hot && hot.meal === m.n && hot.cid === who && hot.day === day ? ' dyHot' : ''}" data-dymi="${i}" data-dyn="${esc(m.n)}"><h3>${esc(m.n)}<span>${m.t ? esc(m.t) : ''}</span></h3>
          ${ro && window.PLANS && PLANS.mealBrief ? (P && P.mode !== 'macros' && !m.custom && (m.kcal || (m.foods || []).length || m.note) ? PLANS.mealBrief(m, { kcal: 1, macro: 1, opt: pv ? pv.data.opt || 0 : 0, chosen: !!pv, tag: pFut ? 'anteprima settimana 1' : '' }) : '') : hasPlan ? `<div class="dyP"><b>Previsto:</b> ${m.note && !longN(m) ? esc(m.note) : 'Pasto del piano'}${pFut ? ' (anteprima settimana 1)' : ''}${showK(P) ? ` · ${R(m.kcal)} kcal` : ''}${showM(P) ? ` · ${R(m.p)} P · ${R(m.c)} C · ${R(m.f)} F` : ''}${longN(m) ? `<br><button type="button" class="mtkN" data-dyn2="${esc(m.n)}">Il coach consiglia</button>` : ''}</div>` : ''}
          ${L.length ? `<div class="dyP" style="margin-bottom:0"><b>Mangiato:</b>${showK(P) || showM(P) ? (() => { const t = L.reduce((a, r) => { a.kcal += +r.kcal || 0; a.p += +r.p || 0; a.c += +r.c || 0; a.f += +r.f || 0; return a; }, { kcal: 0, p: 0, c: 0, f: 0 }); return ` <b>${showK(P) ? R(t.kcal) + ' kcal' : ''}${showM(P) ? ` · ${R(t.p)} P · ${R(t.c)} C · ${R(t.f)} ${ro ? 'G' : 'F'}` : ''}</b> in questo pasto`; })() : ''}</div>` : ''}${L.map(entry).join('')}
          ${ro ? (L.length ? '' : '<div class="dyP">Niente registrato</div>') : `<div class="dyA">${hasPlan ? (L.some(r => r.kind === 'plan' || r.kind === 'partial') ? '<button type="button" class="ok" disabled>✓ Già segnato</button>' : `<button type="button" class="ok" data-pl="${i}">✓ Come da piano</button><button type="button" data-pa="${i}">½ In parte</button>`) : ''}<div class="dyPair"><button type="button" data-fo="${i}">Cerca alimento</button><button type="button" data-sc="${i}">Scansiona</button></div>${window.MEALAI ? MEALAI.btns('data-pf') : ''}</div><div class="dyX" data-x="${i}" hidden></div>`}</div>`; }).join('')}
      ${extra.length ? `<div class="dyM"><h3>Altro</h3>${extra.map(entry).join('')}</div>` : ''}
      ${ro ? '' : `<div class="dyA" style="margin-top:12px"><button type="button" data-addmeal="1">+ Aggiungi pasto</button><span class="note">Pasto o spuntino imprevisto, o spezza un pasto in due</span></div>`}
      <div class="dyM" data-st="1"><h3>Andamento: kcal, macro e micronutrienti</h3><div id="dyStats"></div></div>`}`;
    showHot();
    const sx = host.querySelector('#dyStats'); if (sx && window.STATS) { window.STATS.mini(sx, dirty); dirty = false; }
  }

  /* r354: dalla notifica si arriva al pasto, non in cima al diario. Resta segnato 6 secondi; se il diario si ridisegna nel frattempo si ritrova lì. */
  function showHot() {
    if (!hot || hot.cid !== who || hot.day !== day) return; const el = [...host.querySelectorAll('[data-dyn]')].find(x => x.dataset.dyn === hot.meal); if (!el || !el.offsetWidth) return;
    const h0 = hot; if (!hot.t) hot.t = setTimeout(() => { if (hot !== h0) return; hot = null; host.querySelectorAll('.dyHot').forEach(x => x.classList.remove('dyHot')); }, 6000);
    el.classList.add('dyHot'); if (hot.moved) return; const go = () => { const x = [...host.querySelectorAll('[data-dyn]')].find(z => hot && z.dataset.dyn === hot.meal); if (x) x.scrollIntoView({ block: 'start' }); };
    addEventListener('wheel', () => { if (hot) hot.moved = 1; }, { once: true, passive: true }); addEventListener('touchstart', () => { if (hot) hot.moved = 1; }, { once: true, passive: true });
    requestAnimationFrame(go); [250, 900].forEach(ms => setTimeout(() => { if (hot && !hot.moved) go(); }, ms));
  }
  // oggi il Diario segna il pasto con le scelte fatte nel Piano (opzione, varianti, grammi): una riga sola, uguale dai due lati
  const samePlan = (m, part, note) => day === iso(new Date()) && !m.custom && window.MEALTRACK && MEALTRACK.planRow ? MEALTRACK.planRow(m.n, part, note) : null;
  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.dyn2) { const m = M0().find(x => x.n === b.dataset.dyn2); return m && MEALTRACK.noteWin(m.n, m.note); } if (b.dataset.dyg != null) { proDi = +b.dataset.dyg; return draw(); } const P = plan(), M = mealsOf(P);
    if (b.dataset.dd != null) { const n = +b.dataset.dd; day = n === 0 ? iso(new Date()) : iso(new Date(day + 'T12:00').getTime() + n * 864e5); proDi = null; refresh(); return; }
    if (b.dataset.pfed) { const r = rows.find(x => String(x.id) === b.dataset.pfed); return r && MEALAI.open({ row: r }); }
    if (b.dataset.pf) { const i = +b.closest('[data-dymi]').dataset.dymi, m = M[i]; // foto o vocale del pasto (mealai.js)
      const cur = day === iso(new Date()), c = cur && !m.custom && window.PLANS && PLANS.cliChoice ? PLANS.cliChoice(m, i) : { foods: (m.foods || []).map(f => ({ name: f.name || f.n, qty: f.g ? f.g + ' g' : '' })) };
      return MEALAI.open({ meal: m.n, day, start: b.dataset.pf, plan: c.foods.map(f => ({ name: f.name, qty: f.eaten || f.qty })) }); }
    if (b.dataset.grams) return editGrams(b.dataset.grams);
    if (b.dataset.del) return del(b.dataset.del);
    if (b.dataset.fm) return picker(null, 'my');
    if (b.dataset.pl != null) { const m = M[+b.dataset.pl], pr = samePlan(m); if (pr) return add(pr); add({ meal: m.n, kind: 'plan', name: 'Come da piano', kcal: m.kcal, p: m.p, c: m.c, f: m.f, note: '', data: { src: 'pv', mi: +b.dataset.pl } }); return; }
    if (b.dataset.pa != null) { const i = +b.dataset.pa, x = host.querySelector(`[data-x="${i}"]`); x.hidden = !x.hidden;
      x.innerHTML = `<span class="note">Quanto ne hai mangiato?</span>${[25, 50, 75].map(v => `<button type="button" data-pp="${v}" data-pi="${i}">${v}%</button>`).join('')}<input placeholder="Cosa hai cambiato (facoltativo)" data-pn="${i}">`; return; }
    if (b.dataset.pp) { const i = +b.dataset.pi, m = M[i], k = +b.dataset.pp / 100, note = (host.querySelector(`[data-pn="${i}"]`) || {}).value || '', pr = samePlan(m, +b.dataset.pp, note); if (pr) return add(pr);
      add({ meal: m.n, kind: 'partial', name: `In parte (${b.dataset.pp}%)`, kcal: m.kcal * k, p: m.p * k, c: m.c * k, f: m.f * k, note, data: { src: 'pv', mi: i } }); return; }
    if (b.dataset.addmeal) {
      if (document.getElementById('dyAddMealOv')) return;
      const o = document.createElement('div'); o.id = 'dyAddMealOv'; o.className = 'dyO';
      o.innerHTML = `<div class="bx" role="dialog" aria-label="Aggiungi pasto" style="max-width:420px"><div class="hd"><h2>Aggiungi pasto</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div>
        <form id="dyAddMealF" style="display:grid;gap:10px">
          <label style="display:grid;gap:4px;font-weight:700;font-size:14px">Nome del pasto<input id="dyAmN" type="text" maxlength="60" placeholder="es. Spuntino extra, Pre-workout, Pasto libero" required></label>
          <label style="display:grid;gap:4px;font-weight:700;font-size:14px">Orario (facoltativo)<input id="dyAmT" type="time" placeholder="es. 16:30"></label>
          <div id="dyAmErr" class="note" style="color:var(--tx-err,#c62828);min-height:1em" role="alert"></div>
          <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button type="button" class="chip" data-x>Annulla</button><button type="submit" class="btn" id="dyAmGo">Aggiungi pasto</button></div>
        </form></div>`;
      document.body.appendChild(o);
      const inp = o.querySelector('#dyAmN'); if (inp) setTimeout(() => inp.focus(), 40);
      o.addEventListener('click', ev => { if (ev.target === o || ev.target.closest('[data-x]')) o.remove(); });
      let saving = false;
      o.querySelector('#dyAddMealF').onsubmit = ev => {
        ev.preventDefault(); if (saving) return;
        const n = (o.querySelector('#dyAmN').value || '').trim().slice(0, 60);
        const errEl = o.querySelector('#dyAmErr');
        if (!n) { if (errEl) errEl.textContent = 'Inserisci il nome del pasto.'; return; }
        if (M.some(m => m.n.toLowerCase() === n.toLowerCase())) { if (errEl) errEl.textContent = 'Questo pasto c\'è già oggi.'; return; }
        saving = true;
        const t = (o.querySelector('#dyAmT').value || '').trim().slice(0, 10);
        const L = customMeals(); L.push({ n, t, custom: 1 });
        localStorage.setItem('diaryMeals:' + day, JSON.stringify(L));
        o.remove(); draw(); return picker(n, 'cerca');
      };
      return;
    }
    if (b.dataset.fo != null) return picker(M[+b.dataset.fo].n, 'cerca');
    if (b.dataset.sc != null) return picker(M[+b.dataset.sc].n, 'scan');
  });
  host.addEventListener('change', e => { if (e.target.id === 'dyWho') { proDi = null; who = e.target.value || null; localStorage.setItem('dyWho', who || ''); loadProPlan().then(refresh); }
    if (e.target.dataset && e.target.dataset.dypick && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { day = e.target.value; proDi = null; refresh(); } });

  /* ---------- scelta alimento ---------- */
  let stopScan = null, PICK = null, PICKMETA = null;
  const sbPref=()=>{const p=(dc().prof||{}).prefs||{};return ['top','bottom','side','both'].includes(p.foodSearchPos)?p.foodSearchPos:(localStorage.getItem('foodSearchPos')||'top')};
  async function sbSave(v){localStorage.setItem('foodSearchPos',v);const d=dc();if(d.sb&&d.me&&d.prof){const prefs=Object.assign({},d.prof.prefs||{},{foodSearchPos:v,foodSearchPosChosen:1});d.prof.prefs=prefs;await d.sb.from('profiles').update({prefs}).eq('id',d.me.id)}}
  function sbPopup(force){const d=dc();if(!force){try{if(localStorage.getItem('dc-no-popups'))return}catch(e){}}if(!d.prof||d.prof.role==='pro'&&!force)return;if(!force&&((d.prof.prefs||{}).foodSearchPosChosen||localStorage.getItem('foodSearchPosChosen')))return;if(document.getElementById('dyPref'))return;const o=document.createElement('div');o.id='dyPref';o.className='dyO';o.style.zIndex=90;o.innerHTML=`<div class="bx" role="dialog" aria-label="Posizione barra di ricerca alimenti"><div class="hd"><h2>Dove vuoi la barra di ricerca?</h2><button class="x" data-x aria-label="Chiudi">×</button></div><p class="note">In Nutrizione puoi cercare gli alimenti con la barra in alto (consigliata), in basso vicino al pollice, laterale sul fianco, oppure entrambe in alto e in basso. Puoi cambiarla quando vuoi dal pulsante «Posizione barra» nella ricerca alimenti.</p><div style="display:grid;gap:8px">${[['top','In alto'],['bottom','In basso'],['side','Laterale'],['both','Entrambe (alto e basso)']].map(x=>`<button type="button" class="btn ${sbPref()===x[0]?'':'ghost'}" data-pos="${x[0]}">${x[1]}</button>`).join('')}</div></div>`;document.body.appendChild(o);o.addEventListener('click',async e=>{if(e.target===o||e.target.closest('[data-x]')){o.remove();return}const b=e.target.closest('[data-pos]');if(b){await sbSave(b.dataset.pos);localStorage.setItem('foodSearchPosChosen','1');o.remove();toast('Barra di ricerca: '+b.textContent)}})}
  addEventListener('dc-auth',()=>setTimeout(()=>sbPopup(false),800)); // PICK: scelta per il piano del coach (callback) invece del diario
  function picker(meal, tab, cb, meta) {
    const already = document.querySelector('.dyO[data-food-picker="1"]');
    if (already) { const q = already.querySelector('#dyQ,#dyQb,#dyQ2'); if (q) q.focus(); return; } // doppio tocco: una sola ricerca, mai due finestre sovrapposte
    if (window.NAVSEARCH && NAVSEARCH.close) NAVSEARCH.close();
    PICK = cb || null; PICKMETA = meta || null;
    const o = document.createElement('div'); o.className = 'dyO'; o.dataset.foodPicker = '1'; document.body.appendChild(o);
    const close = () => { if (stopScan) stopScan(); o.remove(); };
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) close(); });
    const TABS = meal ? [['cerca', 'Cerca'], ['scan', 'Scansiona'], ['my', 'I miei'], ['man', 'A mano']] : [];
    const frame = (inner) => { o.innerHTML = `<div class="bx"><div class="hd"><h2>${esc(meal || 'Alimenti e ricette')}</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
      ${TABS.length ? `<div class="seg" style="flex-wrap:wrap">${TABS.map(t => `<button type="button" data-t="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>` : ''}<div id="dyIn">${inner}</div></div>`;
      o.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { if (stopScan) stopScan(); tab = b.dataset.t; show(); }); };
    // foto della tabella nutrizionale: crea l'alimento e, se si sta componendo un pasto, passa subito ai grammi
    const labBtn = '<button type="button" class="btn ghost dyLab" id="dyLab">📷 Fotografa la tabella nutrizionale</button>';
    const wireLab = () => { const b = o.querySelector('#dyLab'); if (b) b.onclick = () => { if (stopScan) stopScan(); const code = b.dataset.code || ''; foodForm(o, { kind: 'food', lab: 1, ...(code ? { src: 'ean:' + code } : {}) }, r => r && meal ? grams(meal, Object.assign({}, r, code ? { barcode: code } : {}), o, show) : show()); }; };
    const show = () => {
      if (tab === 'cerca') {
        frame(`${sbPref()==='side'?'<div class="dySearchSide"><input id="dyQ" placeholder="Cerca alimento" aria-label="Cerca alimento" autocomplete="off"></div>':sbPref()!=='bottom'?'<input id="dyQ" placeholder="Cerca alimento: es. yogurt greco, riso, Barilla…" aria-label="Cerca alimento in alto" autocomplete="off">':''}<div id="dyR"></div><p class="note" id="dyRn"></p>${sbPref()==='bottom'||sbPref()==='both'?'<div class="dySearchBot"><input id="dyQb" placeholder="Cerca alimento: es. yogurt greco, riso, Barilla…" aria-label="Cerca alimento in basso" autocomplete="off"></div>':''}${labBtn}<button type="button" class="btn ghost dyPrefB" id="dyPrefB">Posizione barra</button>`); wireLab(); o.querySelector('#dyPrefB').onclick=()=>sbPopup(true);
        const q = o.querySelector('#dyQ')||o.querySelector('#dyQb'); const q2=o.querySelector('#dyQb'); if(q2&&q!==q2){q2.oninput=()=>{if(q.value!==q2.value){q.value=q2.value;q.dispatchEvent(new Event('input'))}};q.addEventListener('input',()=>{if(q2.value!==q.value)q2.value=q.value})} q.focus(); let t = null, seq = 0;
        const list = (L, more) => { const rb = o.querySelector('#dyR'); if (!rb) return; rb.innerHTML = L.map((x, i) => `<button type="button" class="it" data-k="${i}">${pic(x)}<span><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${x.tag ? esc(x.tag) + ' · ' : ''}${R(x.kcal)} kcal · ${R1(x.p)} P · ${R1(x.c)} C · ${R1(x.f)} F per 100 g${x.base ? ' · valori medi' : ''}</small></span></button>`).join(''); const rn = o.querySelector('#dyRn'); if (rn) rn.textContent = more || '';
          rLive(rb);
          rb.querySelectorAll('[data-rv]').forEach(t => t.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); const row = t.closest('[data-k]'); const x = row && L[+row.dataset.k]; if (x) rPlayer(x); }));
          rb.querySelectorAll('[data-k]').forEach(b => b.onclick = () => grams(meal, L[+b.dataset.k], o, show)); };
        const run = async () => { const s = q.value.trim().toLowerCase(), my = ++seq;
          const loc = await searchAll(s); if (my !== seq) return;
          list(loc, s.length >= 3 ? 'Cerco anche tra i prodotti confezionati…' : 'Scrivi almeno 3 lettere per cercare anche i prodotti confezionati.');
          if (s.length < 3) return;
          try { const r = await fetch('/api/food?q=' + encodeURIComponent(s)).then(r => r.json()); if (my !== seq) return;
            list(loc.concat(r.items || []), r.ok ? ((r.items || []).length ? 'Prodotti da Open Food Facts.' : 'Nessun prodotto confezionato trovato.') : 'Ricerca prodotti non disponibile ora.'); }
          catch (e) { if (my === seq) o.querySelector('#dyRn').textContent = 'Ricerca prodotti non disponibile: controlla la connessione.'; } };
        q.oninput = () => { clearTimeout(t); t = setTimeout(run, 350); }; run();
      } else if (tab === 'my') {
        frame(`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px"><button type="button" class="btn" data-new="food">+ Crea alimento</button><button type="button" class="btn ghost" data-new="recipe">+ Crea ricetta</button><button type="button" class="btn ghost" data-imp="1">⤵ Importa da link</button></div>${labBtn}
          <input id="dyQ2" placeholder="Cerca tra alimenti e ricette creati" autocomplete="off"><div id="dyR2"><p class="note">Carico…</p></div>`);
        wireLab(); const q = o.querySelector('#dyQ2');
        const list = async () => { const L = (await searchAll(q.value)).filter(x => !x.base), hint = isPro() ? 'I tuoi clienti vedono e possono usare tutto quello che crei qui. Qui compaiono anche le ricette create dai tuoi clienti.' : 'Gli alimenti e le ricette del tuo coach compaiono qui da soli. Puoi creare anche le tue ricette.';
          const box = o.querySelector('#dyR2'); if (!box) return;
          box.innerHTML = (L.length ? L.map((x, i) => { const editable = x.mine || (isPro() && x.clientOwned); return `<div style="display:flex;gap:6px;align-items:center"><button type="button" class="it" data-k="${i}">${pic(x)}<span><b>${esc(x.name)}</b>${x.brand ? ' · ' + esc(x.brand) : ''}<small>${esc(x.tag)} · ${R(x.kcal)} kcal · ${R1(x.p)} P · ${R1(x.c)} C · ${R1(x.f)} F per 100 g${x.serving ? ' · porzione ' + R(x.serving) + ' g' : ''}</small>${x.kind === 'recipe' && !hasMedia(x) ? '<span class="dyNeedPhoto">Aggiungi foto</span>' : ''}</span></button>${editable ? `<button type="button" class="x" data-ed="${i}" aria-label="Modifica" style="margin-top:6px">✎</button>` : ''}</div>`; }).join('') : '<p class="note">Ancora niente. Crea un alimento con i valori dell\'etichetta oppure una ricetta dai suoi ingredienti.</p>')
            + `<p class="note">${hint}${cfErr ? ' Per ora restano solo su questo telefono (manca supabase-step12.sql).' : ''}</p>`;
          rLive(box);
          box.querySelectorAll('[data-rv]').forEach(t => t.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); const row = t.closest('[data-k]'); const x = row && L[+row.dataset.k]; if (x) rPlayer(x); }));
          box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const x = L[+b.dataset.k]; if (meal) grams(meal, x, o, show); else if (x.mine || (isPro() && x.clientOwned)) foodForm(o, x, show); else grams(null, x, o, show); });
          box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => foodForm(o, L[+b.dataset.ed], show)); };
        q.oninput = list; list();
        o.querySelectorAll('[data-new]').forEach(b => b.onclick = () => foodForm(o, { kind: b.dataset.new }, show));
        const ib = o.querySelector('[data-imp]'); if (ib) ib.onclick = () => importForm(o, show);
      } else if (tab === 'scan') {
        frame(`<div class="vw"><video id="dyV" playsinline muted></video><i></i></div><p class="note" id="dyS">Inquadra il codice a barre della confezione.</p>
          <label>Oppure scrivi il codice</label><div style="display:flex;gap:6px"><input id="dyC" inputmode="numeric" placeholder="8001234567890"><button type="button" class="btn" id="dyCg">Cerca</button></div>${labBtn}`);
        wireLab();
        const byCode = async code => { o.querySelector('#dyS').textContent = 'Cerco ' + code + '…';
          const mine = (await loadCF().catch(() => []) || []).find(x => x.src === 'ean:' + code); if (!o.querySelector('#dyS')) return; if (mine) return grams(meal, Object.assign({}, mine, { barcode: code }), o, show); // già creato dalla foto dell'etichetta
          try { const r = await fetch('/api/food?code=' + code).then(r => r.json());
            if (!r.ok || !r.item || r.item.kcal == null) { o.querySelector('#dyS').textContent = `Prodotto ${code} non trovato o senza valori nutrizionali. Fotografa la tabella sulla confezione, cercalo per nome o inseriscilo a mano.`; const lb = o.querySelector('#dyLab'); if (lb) { lb.dataset.code = code; lb.classList.remove('ghost'); } return; }
            grams(meal, Object.assign(r.item, { barcode: code }), o, show); } catch (e) { o.querySelector('#dyS').textContent = 'Connessione assente: riprova.'; } };
        o.querySelector('#dyCg').onclick = () => { const c = o.querySelector('#dyC').value.replace(/\D/g, ''); if (c.length >= 8) { if (stopScan) stopScan(); byCode(c); } };
        scan(o.querySelector('#dyV'), code => { if (stopScan) stopScan(); if (navigator.vibrate) navigator.vibrate(60); byCode(code); }, m => { const s = o.querySelector('#dyS'); if (s) s.textContent = m; });
      } else {
        frame(`<label>Nome</label><input id="dyMn" placeholder="Es. piadina del bar"><div class="row2"><div><label>Grammi (facoltativo)</label><input id="dyMg" type="number" inputmode="decimal"></div><div><label>Kcal</label><input id="dyMk" type="number" inputmode="decimal"></div></div>
          <div class="row2"><div><label>Proteine g</label><input id="dyMp" type="number" inputmode="decimal"></div><div><label>Carboidrati g</label><input id="dyMc" type="number" inputmode="decimal"></div></div><label>Grassi g</label><input id="dyMf" type="number" inputmode="decimal">
          <p class="note">Valori del totale mangiato. Se non li sai, basta il nome: il coach vede comunque cosa hai mangiato.</p><button type="button" class="btn" id="dyMs" style="margin-top:6px">Aggiungi</button>`);
        o.querySelector('#dyMs').onclick = async () => { const v = id => +(o.querySelector(id).value || 0), n = o.querySelector('#dyMn').value.trim(); if (!n) return o.querySelector('#dyMn').focus(); const b0 = o.querySelector('#dyMs'); if (b0.disabled) return;
          if (PICK) { const g = v('#dyMg') || 100, k = 100 / g; PICK({ name: n, g, kcal: v('#dyMk') * k, p: v('#dyMp') * k, c: v('#dyMc') * k, f: v('#dyMf') * k, manual: 1 }); close(); return; }
          b0.disabled = true; if (await add({ meal, kind: 'food', name: n, grams: v('#dyMg') || null, kcal: v('#dyMk'), p: v('#dyMp'), c: v('#dyMc'), f: v('#dyMf') }).then(r => { if (r === true) toast('Aggiunto'); return r; })) close(); else b0.disabled = false; };
      }
    };
    show();
  }
  function grams(meal, x, o, back) {
    if (stopScan) stopScan();
    const g0 = x.serving && x.serving > 0 ? x.serving : 100;
    o.querySelector('.bx').innerHTML = `<div class="hd"><h2>${esc(x.name)}</h2><button class="x" data-x aria-label="Chiudi">×</button></div><div class="dyPh">${pic(x)}<span>${x.brand ? esc(x.brand) + '<br>' : ''}<small>${R(x.kcal)} kcal · ${R1(x.p)} P · ${R1(x.c)} C · ${R1(x.f)} F per 100 g${x.base ? ' · valori medi' : ''}</small></span></div>
      <label>Quanti grammi?</label><input id="dyG" type="number" inputmode="decimal" value="${R(g0)}"><div class="seg pc">${[50, 100, 150, 200].map(v => `<button type="button" data-g="${v}">${v} g</button>`).join('')}${x.serving ? `<button type="button" data-g="${x.serving}">1 porzione</button>` : ''}</div>
      <div class="gr" id="dyGr"></div>${ingL(x).length ? `<p class="note">Ingredienti: ${ingL(x).map(i => esc(i.name) + ' ' + R(i.g) + ' g').join(', ')}</p>` : ''}${x.note ? `<p class="note" style="white-space:pre-line">${esc(x.note)}</p>` : ''}${x.src_url ? `<p class="note">Fonte: <a href="${esc(x.src_url)}" target="_blank" rel="noopener">${esc(x.src_url)}</a></p>` : ''}
      <div style="display:flex;gap:8px;margin-top:14px"><button type="button" class="btn ghost" id="dyB">Indietro</button>${meal ? `<button type="button" class="btn" id="dyOk" style="flex:1">Aggiungi a ${esc(meal)}</button>` : `<select id="dyMeal" style="flex:1">${mealsOf(plan()).map(m => `<option>${esc(m.n)}</option>`).join('')}</select><button type="button" class="btn" id="dyOk">Aggiungi</button>`}</div>`;
    const gi = o.querySelector('#dyG'), calc = () => { const k = (+gi.value || 0) / 100; return { kcal: x.kcal * k, p: (x.p || 0) * k, c: (x.c || 0) * k, f: (x.f || 0) * k }; };
    const paint = () => { const v = calc(); o.querySelector('#dyGr').innerHTML = [['Kcal', R(v.kcal)], ['Prot.', R1(v.p)], ['Carb.', R1(v.c)], ['Grassi', R1(v.f)]].map(a => `<div><small>${a[0]}</small><b>${a[1]}</b></div>`).join(''); };
    gi.oninput = paint; paint();
    o.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { gi.value = R(b.dataset.g); paint(); });
    rLive(o); const th = o.querySelector('.dyPh .rvV,.dyPh .rvY'); if (th) th.onclick = () => rPlayer(x);
    o.querySelector('#dyB').onclick = back;
    o.querySelector('#dyOk').onclick = async () => { const g = +gi.value; if (!(g > 0)) return gi.focus(); const mealSel = meal || (o.querySelector('#dyMeal') || {}).value; if (!mealSel) return toast('Scegli il pasto');
      if (PICK) { PICK(Object.assign({}, x, { g, code: x.barcode || x.code || null })); o.remove(); return; }
      const data = Object.assign({}, PICKMETA || {}, { per100: { kcal: x.kcal, p: x.p, c: x.c, f: x.f } }); if (x.micro && Object.keys(x.micro).length) data.micro = scaleM(x.micro, g / 100); if (x.id && x.kind) data.cf = x.id;
      const b0 = o.querySelector('#dyOk'); if (b0.disabled) return; b0.disabled = true; // doppio tocco: una riga sola
      const res = await add(Object.assign({ meal: mealSel, kind: 'food', name: x.name + (x.brand ? ' · ' + x.brand : ''), grams: g, barcode: x.barcode || x.code || null, data }, calc())); b0.disabled = false; if (res) { o.remove(); if (res === true) toast('Aggiunto a ' + mealSel + ' · ' + R(calc().kcal) + ' kcal'); } };
  }

  /* ---------- crea alimento o ricetta ---------- */
  function mediaPrev(x) {
    const yt = ytId(x.video), tt = ttId(x.video);
    if (x.video && isPath(x.video)) return `<div class="dyPrev"><video data-rvid="${esc(x.video)}" muted loop playsinline autoplay preload="metadata"></video><span class="dyPrevT">Video di preparazione</span></div>`;
    if (yt) return `<div class="dyPrev"><img src="https://i.ytimg.com/vi/${yt}/hqdefault.jpg" alt=""><span class="dyPrevP">▶</span><span class="dyPrevT">Video YouTube</span></div>`;
    if (tt || (x.video && /^https?:/i.test(x.video))) return `<div class="dyPrev">${x.img ? `<img src="${esc(x.img)}" alt="">` : '<span class="dyPrevI">🎬</span>'}<span class="dyPrevP">▶</span><span class="dyPrevT">Video collegato</span></div>`;
    if (x.img) return `<div class="dyPrev"><img ${isPath(x.img) ? `data-rimg="${esc(x.img)}"` : `src="${esc(x.img)}" referrerpolicy="no-referrer"`} alt=""><span class="dyPrevT">Foto</span></div>`;
    return '<div class="dyPrev none"><span>Nessuna foto</span></div>';
  }
  function foodForm(o, x0, back) {
    const x = JSON.parse(JSON.stringify(x0)); x.micro = x.micro || {}; const I = x.ingredients || {}; x.ingredients = ingL(x); if (I.cooked) x.cooked = I.cooked; if (I.portions) x.portions = I.portions;
    x.pending = Array.isArray(x.pending) ? x.pending : [];
    const rec = x.kind === 'recipe', bx = o.querySelector('.bx');
    const num = (id, l, v, ph) => `<div><label>${l}</label><input id="${id}" type="number" inputmode="decimal" step="any" value="${v ?? ''}" placeholder="${ph || ''}"></div>`;
    const tot = () => { const g = x.ingredients.reduce((a, i) => a + (+i.g || 0), 0), s = { kcal: 0, p: 0, c: 0, f: 0 }, m = {};
      x.ingredients.forEach(i => { const k = (+i.g || 0) / 100; ['kcal', 'p', 'c', 'f'].forEach(q => s[q] += (+i[q] || 0) * k); Object.keys(i.micro || {}).forEach(q => m[q] = (m[q] || 0) + i.micro[q] * k); }); return { g, s, m }; };
    const g = id => bx.querySelector(id);
    const keep = () => { const n = g('#ffN'); if (n) x.name = n.value; const no = g('#ffNo'); if (no) x.note = no.value; const su = g('#ffSrc'); if (su) x.src_url = su.value.trim(); if (!rec && g('#ffK')) { const nv = id => { const e = g(id); return e && e.value !== '' ? +e.value : null; }; x.brand = g('#ffB').value; [['kcal', '#ffK'], ['p', '#ffP'], ['c', '#ffC'], ['f', '#ffF'], ['serving', '#ffV']].forEach(q => x[q[0]] = nv(q[1])); MICRO.forEach(m => { const n = nv('#ffm_' + m[0]); if (n != null) x.micro[m[0]] = n; else delete x.micro[m[0]]; }); } if (rec) { const w = g('#ffW'), s = g('#ffS'); if (w) x.cooked = +w.value || null; if (s) x.portions = +s.value || 1; } };
    const ingLine = i => `${R(i.kcal * i.g / 100)} kcal · ${R1(i.p * i.g / 100)} P · ${R1(i.c * i.g / 100)} C · ${R1(i.f * i.g / 100)} F`;
    const showT = () => { if (!rec) return; keep(); const T = tot(), W = x.cooked || T.g, k = W ? 100 / W : 0, el = g('#ffT'); if (!el) return;
      el.innerHTML = W ? [['Kcal/100 g', R(T.s.kcal * k)], ['Prot.', R1(T.s.p * k)], ['Carb.', R1(T.s.c * k)], ['Grassi', R1(T.s.f * k)]].map(a => `<div><small>${a[0]}</small><b>${a[1]}</b></div>`).join('') + `<div style="grid-column:1/-1"><small>Totale ingredienti ${R(T.g)} g · una porzione: ${R(W / (x.portions || 1))} g · ${R(T.s.kcal / (x.portions || 1))} kcal</small></div>` : '<div style="grid-column:1/-1"><small>Aggiungi gli ingredienti per vedere kcal e macro.</small></div>'; };
    const paintIng = () => { const box = g('#ffI'); if (!box) return;
      box.innerHTML = x.ingredients.map((i, k) => `<div class="dyE"><div class="g"><b>${esc(i.name)}</b><small data-il="${k}">${ingLine(i)}</small></div><input type="number" inputmode="decimal" data-ig="${k}" value="${R(i.g)}" style="width:80px" aria-label="Grammi a crudo"> g<button type="button" data-ix="${k}" aria-label="Togli ingrediente">×</button></div>`).join('') || '<p class="note">Nessun ingrediente: cercane uno qui sotto, è obbligatorio per salvare.</p>';
      box.querySelectorAll('[data-ig]').forEach(inp => inp.oninput = () => { const k = +inp.dataset.ig; x.ingredients[k].g = +inp.value || 0; const l = box.querySelector(`[data-il="${k}"]`); if (l) l.textContent = ingLine(x.ingredients[k]); showT(); });
      box.querySelectorAll('[data-ix]').forEach(b => b.onclick = () => { keep(); x.ingredients.splice(+b.dataset.ix, 1); paintIng(); showT(); }); };
    const paintPend = () => { const box = g('#ffPend'); if (!box) return;
      box.innerHTML = x.pending.length ? `<p class="note" style="margin:8px 0 4px"><b>Ingredienti dal link, da completare:</b> collegali a un alimento con la ricerca qui sotto, inserisci i valori a mano, oppure toglili. Finché restano da completare la ricetta non si salva.</p>` + x.pending.map((p, k) => `<div class="dyE pend"><div class="g"><b>${esc(p.text)}</b><small>da completare</small></div><button type="button" class="chip" data-pq="${k}">Cerca</button><button type="button" class="chip" data-pm="${k}">Valori a mano</button><button type="button" data-px="${k}" aria-label="Togli">×</button></div><div data-pf="${k}"></div>`).join('') : '';
      box.querySelectorAll('[data-pq]').forEach(b => b.onclick = () => { const p = x.pending[+b.dataset.pq], q = g('#ffQ'); if (q) { q.value = p.text.replace(/^[\d.,\s]+(g|gr|kg|ml|l|cucchiai?|cucchiaini?|tazze?|pz|pezzi?)?\b/i, '').trim() || p.text; q.focus(); q.dispatchEvent(new Event('input')); q.scrollIntoView({ block: 'center' }); } });
      box.querySelectorAll('[data-px]').forEach(b => b.onclick = () => { x.pending.splice(+b.dataset.px, 1); paintPend(); });
      box.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => { const k = +b.dataset.pm, f = box.querySelector(`[data-pf="${k}"]`);
        f.innerHTML = `<div class="dyMan"><label>Nome alimento<input data-mn value="${esc(x.pending[k].text)}"></label><div class="row2"><div><label>Grammi a crudo<input data-mg type="number" inputmode="decimal" value="100"></label></div><div><label>Kcal per 100 g<input data-mk type="number" inputmode="decimal"></label></div></div><div class="row2"><div><label>Proteine g/100 g<input data-mp type="number" inputmode="decimal"></label></div><div><label>Carboidrati g/100 g<input data-mc type="number" inputmode="decimal"></label></div></div><div class="row2"><div><label>Grassi g/100 g<input data-mf type="number" inputmode="decimal"></label></div><div><label>&nbsp;<button type="button" class="btn" data-mok style="width:100%">Aggiungi ingrediente</button></label></div></div></div>`;
        f.querySelector('[data-mok]').onclick = () => { const v = s => +f.querySelector(s).value || 0, nm = f.querySelector('[data-mn]').value.trim(); if (!nm) return f.querySelector('[data-mn]').focus();
          keep(); x.ingredients.push({ name: nm, g: v('[data-mg]') || 100, kcal: v('[data-mk]'), p: v('[data-mp]'), c: v('[data-mc]'), f: v('[data-mf]'), micro: {} }); x.pending.splice(k, 1); paintPend(); paintIng(); showT(); toast('Ingrediente aggiunto'); }; }); };
    const paintMedia = () => { const m = g('#ffMed'); if (!m) return; m.innerHTML = mediaPrev(x); rLive(m);
      const pv = m.querySelector('.dyPrev'); if (pv && (x.video || x.img)) { pv.style.cursor = 'pointer'; pv.onclick = () => rPlayer(Object.assign({}, x, { ingredients: x.ingredients })); } };
    /* foto della tabella nutrizionale (Mirko 28/12): l'AI trascrive, la persona controlla e salva */
    let lab = null, labBusy = false;
    const labH = () => `<div class="dyLb"><button type="button" class="btn${x.lab || !x.id ? '' : ' ghost'}" id="ffLab"${labBusy ? ' disabled' : ''}>📷 ${lab && lab.table ? 'Rifai la foto della tabella' : 'Fotografa la tabella nutrizionale'}</button><input type="file" id="ffFL" accept="image/*" hidden>
      <p class="note" id="ffLabM" role="status">${labBusy ? 'Leggo la tabella…' : lab ? (lab.err ? `<span class="dyErr">${esc(lab.err)}</span>` : `<b>Valori letti: controllali con la confezione prima di salvare.</b>${lab.unit === 'ml' ? ' Sono per 100 ml.' : ''}${lab.warnings.length ? ' ' + esc(lab.warnings.join(' ')) : ''}`) : 'Inquadra solo la tabella, dritta e a fuoco: i valori si compilano da soli.'}</p></div>`;
    const labWire = () => { g('#ffLab').onclick = () => g('#ffFL').click(); g('#ffFL').onchange = e => { const f = e.target.files[0]; if (f) readLab(f); }; };
    const readLab = async f => {
      const d = dc(); keep(); if (!d.me || !d.sb || !window.MEALAI) { lab = { err: 'Entra con il tuo account per leggere l\'etichetta.' }; return paint(); }
      labBusy = true; lab = null; paint(); let j = null;
      try { const img = await MEALAI.b64(await MEALAI.shrink(f, 1600)), s = await d.sb.auth.getSession(), tok = (s.data.session && s.data.session.access_token) || '';
        const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ mode: 'label', images: [img] }) }); j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Lettura non riuscita'); }
      catch (e) { j = { err: (navigator.onLine === false ? 'Connessione assente' : e.message || 'Lettura non riuscita') + '. Riprova, oppure scrivi i valori a mano.' }; }
      labBusy = false; if (!bx.isConnected || !g('#ffLab')) return; keep(); // quello scritto durante l'attesa resta
      if (j.err) lab = j; else if (!j.table || !j.per100) lab = { err: j.unread || 'In questa foto non leggo la tabella. Riprova più da vicino e con più luce, oppure scrivi i valori a mano.' };
      else { lab = { table: 1, unit: j.unit, warnings: j.warnings || [] }; ['kcal', 'p', 'c', 'f'].forEach(k => { if (j.per100[k] != null) x[k] = j.per100[k]; }); if (j.serving) x.serving = j.serving; Object.assign(x.micro, j.micro || {}); if (!String(x.name || '').trim() && j.name) x.name = j.name; if (!String(x.brand || '').trim() && j.brand) x.brand = j.brand; }
      paint(); const m = g('#ffLabM'); if (m) m.scrollIntoView({ block: 'nearest' }); };
    const paint = () => {
      bx.innerHTML = `<div class="hd"><h2>${x.id ? 'Modifica' : 'Nuovo'} ${rec ? 'ricetta' : 'alimento'}</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
        ${rec ? '' : labH()}<label>${rec ? '' : 'Confezione: '}${rec ? 'Foto e video' : 'foto e video'}${rec && !x.id ? ' (obbligatori per le nuove ricette)' : ''}</label><div id="ffMed"></div>
        <div class="dyMedBtns"><button type="button" class="chip" id="ffUpI">${rec ? '📷 Carica foto' : '📷 Foto della confezione'}</button><button type="button" class="chip" id="ffUpV">🎥 Carica video</button>${x.img ? '<button type="button" class="chip" id="ffRmI">Togli foto</button>' : ''}${x.video ? '<button type="button" class="chip" id="ffRmV">Togli video</button>' : ''}</div>
        <input type="file" id="ffFI" accept="image/*" hidden><input type="file" id="ffFV" accept="video/*" hidden>
        <div class="dyMedLink"><input id="ffVL" placeholder="Oppure incolla il link del video (YouTube, TikTok, reel…)" value="${x.video && !isPath(x.video) ? esc(x.video) : ''}" autocomplete="off"><button type="button" class="chip" id="ffVLOk">Usa link</button></div>
        ${rec && !x.id && !x.img && !x.video ? '<p class="note">Serve almeno una foto reale o un video di preparazione: niente icone generiche.</p>' : ''}
        <label>Nome</label><input id="ffN" value="${esc(x.name || '')}" placeholder="${rec ? 'Es. Pancake proteici' : 'Es. Pane del forno sotto casa'}">
        ${rec ? `<label>Ingredienti (obbligatori)</label><div id="ffPend"></div><div id="ffI"></div>
          <input id="ffQ" placeholder="+ Aggiungi ingrediente: cerca per nome" autocomplete="off" enterkeyhint="search"><div id="ffR"></div>
          <div class="row2">${num('ffW', 'Peso finale cotto (g)', x.cooked || '', 'Somma ingredienti se vuoto')}${num('ffS', 'Porzioni', x.portions || 1)}</div>
          <div class="gr" id="ffT"></div>`
        : `<label>Marca o negozio (facoltativo)</label><input id="ffB" value="${esc(x.brand || '')}">
          <p class="note" style="margin:10px 0 0">Valori per 100 g, come sull'etichetta.</p>
          <div class="row2">${num('ffK', 'Kcal', x.kcal)}${num('ffP', 'Proteine g', x.p)}</div><div class="row2">${num('ffC', 'Carboidrati g', x.c)}${num('ffF', 'Grassi g', x.f)}</div>
          ${num('ffV', 'Porzione tipica in g (facoltativo)', x.serving)}
          <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Micronutrienti per 100 g (facoltativi)</summary><div class="row2">${MICRO.map(m => num('ffm_' + m[0], m[1] + ' ' + m[2], x.micro[m[0]])).join('')}</div></details>`}
        <label>${rec ? 'Preparazione e note' : 'Note (facoltative)'}</label><textarea id="ffNo" rows="4" placeholder="${rec ? 'Passaggi della preparazione' : ''}">${esc(x.note || '')}</textarea>
        <label>Link sorgente (facoltativo)</label><input id="ffSrc" value="${esc(x.src_url || '')}" placeholder="Link del reel o della pagina da cui viene la ricetta" autocomplete="off">
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button type="button" class="btn ghost" id="ffBk">Indietro</button>${x.id ? '<button type="button" class="btn ghost" id="ffDel">Elimina</button>' : ''}<button type="button" class="btn" id="ffOk" style="flex:1">Salva</button></div>`;
      paintMedia(); if (!rec) labWire();
      g('#ffUpI').onclick = () => g('#ffFI').click(); g('#ffUpV').onclick = () => g('#ffFV').click();
      g('#ffFI').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const small = !rec && window.MEALAI ? new File([await MEALAI.shrink(f)], 'confezione.jpg', { type: 'image/jpeg' }) : f, p = await uploadMedia(small, false); keep(); x.img = p; paint(); toast('Foto caricata'); } catch (err) { toast('Foto non caricata: ' + (err.message || err)); } };
      g('#ffFV').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const p = await uploadMedia(f, true); keep(); x.video = p; paint(); toast('Video caricato'); } catch (err) { toast('Video non caricato: ' + (err.message || err)); } };
      if (g('#ffRmI')) g('#ffRmI').onclick = () => { keep(); x.img = ''; paint(); };
      if (g('#ffRmV')) g('#ffRmV').onclick = () => { keep(); x.video = ''; paint(); };
      g('#ffVLOk').onclick = () => { const v = g('#ffVL').value.trim(); if (!/^https?:\/\//i.test(v)) return toast('Incolla un link video valido (https://…)'); keep(); x.video = v; paint(); };
      if (rec) {
        paintPend(); paintIng(); showT();
        g('#ffW').oninput = showT; g('#ffS').oninput = showT;
        let t = null, seq = 0, curL = []; const q = g('#ffQ'), R2 = () => g('#ffR');
        const addIng = i => { keep(); x.ingredients.push({ name: i.name + (i.brand ? ' · ' + i.brand : ''), g: i.serving || 100, kcal: +i.kcal || 0, p: +i.p || 0, c: +i.c || 0, f: +i.f || 0, micro: i.micro || {} });
          // se l'ingrediente aggiunto corrisponde a uno importato da completare, lo chiude
          const pi = x.pending.findIndex(p => { const a = SMART ? SMART.prep(p.text) : null, b2 = SMART ? SMART.prep(i.name) : null; return a && b2 && SMART.score(SMART.qWords(i.name), a) > 0; });
          if (pi >= 0) x.pending.splice(pi, 1);
          paintPend(); paintIng(); showT(); toast('Aggiunto: ' + i.name); q.focus(); };
        const renderRes = (L, more) => { const el = R2(); if (!el) return; curL = L;
          el.innerHTML = (L.map((i, k) => `<button type="button" class="it" data-ia="${k}"><span><b>${esc(i.name)}</b>${i.brand ? ' · ' + esc(i.brand) : ''}<small>${R(i.kcal)} kcal per 100 g${i.base ? ' · valori medi' : ''}</small></span></button>`).join('')
            || (more ? '' : `<p class="note">Niente trovato per «${esc(q.value.trim())}».</p>`))
            + (more ? '<p class="note">Cerco anche tra i prodotti confezionati…</p>' : '')
            + `<button type="button" class="it" data-new="1"><span><b>＋ Crea «${esc(q.value.trim())}»</b><small>Nuovo alimento con i valori per 100 g, senza perdere la ricetta</small></span></button><div data-newf></div>`;
          el.querySelectorAll('[data-ia]').forEach(b => b.onclick = () => addIng(L[+b.dataset.ia]));
          const nb = el.querySelector('[data-new]'); if (nb) nb.onclick = () => { const f = el.querySelector('[data-newf]');
            f.innerHTML = `<div class="dyMan"><label>Nome<input data-nn value="${esc(q.value.trim())}"></label><div class="row2"><div><label>Kcal per 100 g<input data-nk type="number" inputmode="decimal"></label></div><div><label>Grammi nella ricetta<input data-ng type="number" inputmode="decimal" value="100"></label></div></div><div class="row2"><div><label>Proteine g/100 g<input data-np type="number" inputmode="decimal"></label></div><div><label>Carboidrati g/100 g<input data-nc type="number" inputmode="decimal"></label></div></div><div class="row2"><div><label>Grassi g/100 g<input data-nf type="number" inputmode="decimal"></label></div><div><label>&nbsp;<button type="button" class="btn" data-nok style="width:100%">Crea e aggiungi</button></label></div></div></div>`;
            f.querySelector('[data-nok]').onclick = async () => { const v = s => +f.querySelector(s).value || 0, nm = f.querySelector('[data-nn]').value.trim(); if (!nm) return f.querySelector('[data-nn]').focus();
              const food = { kind: 'food', name: nm, kcal: v('[data-nk]'), p: v('[data-np]'), c: v('[data-nc]'), f: v('[data-nf]'), serving: v('[data-ng]') || 100, micro: {}, ingredients: null };
              await saveCF(Object.assign({}, food)); addIng(Object.assign({}, food, { serving: v('[data-ng]') || 100 })); }; }; };
        q.oninput = () => { clearTimeout(t); const s0 = q.value.trim(); if (!s0) { seq++; const el = R2(); if (el) el.innerHTML = ''; return; }
          t = setTimeout(async () => { const my = ++seq, s = q.value.trim(); if (!s) return;
            let L = (await searchAll(s)).filter(i => i.kcal != null && !(x.id && i.id === x.id));
            if (my !== seq || !R2()) return; renderRes(L.slice(0, 15), s.length >= 3);
            if (s.length >= 3) { try { const r = await fetch('/api/food?q=' + encodeURIComponent(s)).then(r => r.json());
              if (my !== seq || !R2()) return; const seen = new Set(L.map(i => (i.name + '|' + (i.brand || '')).toLowerCase()));
              L = L.concat((r.items || []).filter(i => i.kcal != null && !seen.has((i.name + '|' + (i.brand || '')).toLowerCase())));
              renderRes(L.slice(0, 15), false); } catch (e) { if (my === seq) renderRes(L.slice(0, 15), false); } } }, 250); };
        q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (curL.length) addIng(curL[0]); } };
      }
      g('#ffBk').onclick = () => back();
      if (g('#ffDel')) g('#ffDel').onclick = async () => { if (!await dyConfirm('Eliminare "' + x.name + '"? Non si può annullare.')) return; await delCF(x); toast('Eliminato'); back(); };
      g('#ffOk').onclick = async () => { keep(); if (!x.name.trim()) { toast('Dai un nome alla ' + (rec ? 'ricetta' : 'voce')); return g('#ffN').focus(); } if (x.name.trim().length > 120) { toast('Nome troppo lungo: massimo 120 caratteri'); return g('#ffN').focus(); } const v = id => { const e = g(id); return e && e.value !== '' ? +e.value : null; };
        if (rec) { if (x.pending.length) { toast('Completa gli ingredienti importati (collegali a un alimento o toglili) prima di salvare'); const p = g('#ffPend'); if (p) p.scrollIntoView({ block: 'center' }); return; }
          const T = tot(), W = x.cooked || T.g;
          if (!x.ingredients.some(i => +i.g > 0) || !W) { toast('Aggiungi almeno un ingrediente con i grammi: senza ingredienti la ricetta non si salva'); const q2 = g('#ffQ'); if (q2) { q2.focus(); q2.scrollIntoView({ block: 'center' }); } return; }
          if (!x.id && !x.img && !x.video) { toast('Aggiungi una foto o un video di preparazione: le nuove ricette devono mostrare una foto reale'); const m = g('#ffMed'); if (m) m.scrollIntoView({ block: 'center' }); return; }
          const k = 100 / W; Object.assign(x, { kcal: T.s.kcal * k, p: T.s.p * k, c: T.s.c * k, f: T.s.f * k, micro: scaleM(T.m, k), serving: Math.round(W / (x.portions || 1)) });
        }
        else { if (v('#ffK') == null) return g('#ffK').focus(); Object.assign(x, { brand: g('#ffB').value.trim(), kcal: v('#ffK'), p: v('#ffP') || 0, c: v('#ffC') || 0, f: v('#ffF') || 0, serving: v('#ffV') });
          x.micro = {}; MICRO.forEach(m => { const n = v('#ffm_' + m[0]); if (n != null) x.micro[m[0]] = n; }); }
        const saved = await saveCF(Object.assign({}, x, { ingredients: rec ? { items: x.ingredients, cooked: x.cooked || null, portions: x.portions || 1 } : null }));
        if (saved) { toast(rec && x.id && !x.img && !x.video ? 'Salvato. Quando puoi aggiungi una foto: la ricetta resta segnalata in lista.' : 'Salvato'); back(rec ? null : saved); } };
    };
    paint();
  }

  /* ---------- importa ricetta da link social ---------- */
  function importForm(o, back) {
    const bx = o.querySelector('.bx');
    bx.innerHTML = `<div class="hd"><h2>Importa ricetta da link</h2><button class="x" data-x aria-label="Chiudi">×</button></div>
      <p class="note" style="margin-top:0">Incolla il link di un reel o di un video ricetta (Instagram, TikTok, YouTube). Recupero titolo, copertina e, quando la descrizione li contiene, ingredienti e preparazione. Controlli tutto tu prima di salvare: gli ingredienti restano obbligatori.</p>
      <label>Link del reel o del video</label><input id="imU" placeholder="https://…" autocomplete="off" inputmode="url">
      <label>Descrizione del reel (facoltativa)</label><textarea id="imC" rows="4" placeholder="Se la piattaforma blocca la lettura, incolla qui la descrizione: ne estraggo ingredienti e preparazione"></textarea>
      <div id="imM"></div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button type="button" class="btn ghost" id="imBk">Indietro</button><button type="button" class="btn ghost" id="imMan">Compila a mano</button><button type="button" class="btn" id="imGo" style="flex:1">Recupera dal link</button></div>`;
    const g = id => bx.querySelector(id);
    g('#imBk').onclick = back;
    g('#imMan').onclick = () => foodForm(o, { kind: 'recipe', name: '', ingredients: [], pending: [], micro: {}, src_url: g('#imU').value.trim(), src: 'manuale' }, back);
    g('#imGo').onclick = async () => { const url = g('#imU').value.trim(), cap = g('#imC').value.trim(), M = g('#imM');
      if (!/^https?:\/\//i.test(url)) { M.innerHTML = '<p class="note" style="color:var(--tx-err,#c62828)">Incolla un link valido (https://…).</p>'; return g('#imU').focus(); }
      M.innerHTML = '<p class="note">Recupero dal link…</p>'; g('#imGo').disabled = true;
      let r = null; try { const { sb } = dc(); const s = await sb.auth.getSession(); const tok = s.data.session && s.data.session.access_token;
        r = await fetch('/api/recipe-import', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ url, caption: cap || undefined }) }).then(x => x.json()); } catch (e) { r = null; }
      g('#imGo').disabled = false;
      if (!r || !r.ok) { M.innerHTML = `<p class="note" style="color:var(--tx-err,#c62828)">${esc((r && r.error) || 'Non riesco a leggere questo link.')}</p><p class="note">Puoi incollare la descrizione del reel nel campo sopra e riprovare, oppure compilare a mano: il link sorgente resta salvato e la copertina la carichi tu.</p>`; return; }
      const x0 = { kind: 'recipe', name: r.title || '', img: r.cover || '', video: r.video || url, src_url: url, src: r.platform || 'link', note: r.prep || '', ingredients: [], pending: (r.ingredients || []).map(i => ({ text: i.text })), micro: {} };
      if (r.blocked) { M.innerHTML = `<p class="note" style="color:var(--tx-err,#c62828)">${esc(r.error || 'La piattaforma blocca la lettura automatica.')}</p><p class="note">Apro la scheda con il link sorgente salvato: carica tu la copertina e inserisci gli ingredienti${cap ? '' : ', oppure incolla la descrizione qui sopra e riprova'}.</p><button type="button" class="btn" id="imOpen" style="width:100%">Apri la scheda da completare</button>`;
        g('#imOpen').onclick = () => foodForm(o, x0, back); return; }
      toast(x0.pending.length ? 'Scheda precompilata: completa gli ingredienti importati' : (cap || r.caption) ? 'Titolo e copertina presi, ma nella descrizione non ho riconosciuto ingredienti: aggiungili a mano (servono per salvare)' : 'Presi titolo e copertina: aggiungi tu gli ingredienti');
      foodForm(o, x0, back); };
  }

  // scanner: BarcodeDetector (Android/Chrome) o zxing (iPhone e altri)
  async function scan(video, onCode, say) {
    let stream = null, raf = 0, alive = true, zx = null;
    stopScan = () => { alive = false; cancelAnimationFrame(raf); try { zx && zx.stop(); } catch (e) {} if (stream) stream.getTracks().forEach(t => t.stop()); stopScan = null; };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('La fotocamera non è disponibile qui: scrivi il codice sotto.'); return; }
    try {
      if ('BarcodeDetector' in window) {
        const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); if (!alive) return stopScan && stopScan();
        video.srcObject = stream; await video.play();
        const tick = async () => { if (!alive) return; try { const c = await det.detect(video); if (c[0] && c[0].rawValue) return onCode(c[0].rawValue.replace(/\D/g, '')); } catch (e) {} raf = requestAnimationFrame(tick); };
        tick(); return;
      }
      if (!window.ZXB) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = '/zxing.js'; s.onerror = ko; s.onload = () => { const t = setInterval(() => { if (window.ZXB) { clearInterval(t); ok(); } }, 50); setTimeout(() => { clearInterval(t); window.ZXB ? ok() : ko(new Error('zxing non caricato')); }, 15000); }; document.head.appendChild(s); });
      const r = new window.ZXB.BrowserMultiFormatReader();
      zx = await r.decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (res) => { if (res && alive) onCode(String(res.getText()).replace(/\D/g, '')); });
    } catch (e) { say(/Permission|NotAllowed/i.test(String(e && (e.name || e.message))) ? 'Serve il permesso della fotocamera: attivalo nelle impostazioni dell\'app, oppure scrivi il codice sotto.' : 'Fotocamera non disponibile: scrivi il codice sotto.'); }
  }

  /* ---------- coach ---------- */
  async function loadProPlan() {
    proPlan = null; if (!isPro() || !who) return;
    const r = await dc().sb.from('meal_plans').select('plan').eq('client_id', who).maybeSingle();
    proPlan = (r.data && r.data.plan) || null;
  }
  async function refresh() { await load(); draw(); }
  let cur = null;
  const onAuth = async () => {
    const d = dc(); if (!d.me) { cur = null; return; } if (cur === d.me.id) return; cur = d.me.id;
    if (isPro()) { const c = await d.sb.from('profiles').select('id,name').eq('pro_id', d.me.id).order('name'); clients = c.data || []; const w = localStorage.getItem('dyWho'); who = clients.some(c => c.id === w) ? w : null; await loadProPlan(); }
    if (!host.hidden) refresh(); else syncLocal();
  };
  addEventListener('dc-auth', onAuth); if (window.DC) onAuth();
  addEventListener('dc-diary', refresh);
  addEventListener('dc-diawho', e => { proDi = null; who = e.detail || null; localStorage.setItem('dyWho', who || ''); loadProPlan().then(refresh); }); // scheda cliente del coach
  // dal piano (mealtrack.js): "Ho mangiato altro" apre la ricerca alimenti sul pasto di oggi; refresh dopo una registrazione fatta dal piano
  const pickToday = async (meal, tab, meta) => { const t = iso(new Date()); if (day !== t) { day = t; await load(); } picker(meal, tab || 'cerca', null, meta); };
  // r253 (Mirko 21/12): dal Piano si apre il Diario sul giorno precedente da modificare
  const openDay = async dateISO => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateISO || ''))) return; day = dateISO; if (window.NUTRI && window.NUTRI.show) window.NUTRI.show('dia'); await refresh(); };
  window.DIARY = { focusMeal: (cid, d, meal) => { hot = meal ? { cid, day: d, meal } : null; showHot(); }, put, pendingPv: () => localRows().filter(x => (x.kind || 'food') === 'plan' && x.data && x.data.src === 'pv'), pending: () => localRows().filter(x => (x.kind || 'food') === 'food'), delLocal: (d, id) => { lsDrop(d, id); rows = rows.filter(x => String(x.id) !== String(id)); }, day: () => day, rows: () => rows, who: () => who, rcDateFor, rcMealFor, pick: pickToday, grams: r => editGrams(r.id, r), openDay, setDay: d => { if (/^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))) { day = d; dirty = true; } }, refresh: () => { dirty = true; return refresh(); } };
  window.FOODS = { open: () => picker(null, 'my'), list: f => loadCF(f), MICRO, BASE, search: q => searchAll(q), pic, player: x => rPlayer(x), live: s => rLive(s), hasMedia,
    pick: (title, cb, tab) => picker(title || 'Alimento', tab || 'cerca', cb) }; // il coach sceglie un alimento per il piano: cb({ name, brand, img, g, kcal, p, c, f per 100 g })
  addEventListener('dc-auth', () => { CF = null; });
})();
