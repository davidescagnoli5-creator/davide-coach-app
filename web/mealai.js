/* Foto e vocale nei pasti (Davide 24/12): nel pasto del Piano, nel Diario e nei pasti extra il cliente fotografa quello che mangia,
   lo racconta a voce, o tutte e due le cose. L'AI (POST /api/coach mode 'meal') riconosce alimenti e grammi e calcola calorie e macro.
   - La stima non si salva da sola: il cliente la vede, corregge grammi e alimenti, poi salva. Senza AI o senza consenso foto e vocale si salvano lo stesso.
   - Una riga food_diary kind 'food': kcal/p/c/f, data.ingredients (alimento e grammi), data.ai (stima e vocale trascritto), data.media [{k:'img'|'aud', p:percorso}].
   - File nel bucket privato 'media', cartella {id cliente}/diary/: li leggono solo il cliente e il suo coach. Nessuna tabella nuova.
   window.MEALAI = { btns(attr), open({meal, day, meta, plan, start, row}), media(row), report(row), live(root), drop(row) } */
(() => {
  if (window.MEALAI) return;
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(t._d); t._d = setTimeout(() => t.hidden = true, 4500); } };
  const R = n => Math.round(+n || 0), R1 = n => Math.round((+n || 0) * 10) / 10, it1 = n => String(R1(n)).replace('.', ',');
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const MAXF = 6, MAXV = 5, MAXS = 120; // foto e vocali per pasto, secondi per vocale
  const showK = () => ((window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}).show_kcal !== false, showM = () => ((window.NUTRI && NUTRI.plan && NUTRI.plan()) || {}).show_macros !== false;

  const st = document.createElement('style');
  st.textContent = `.pfvP{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin-top:6px}
.pfvP button,#nDia .dyA .pfvP button,.mtk .pfvP button,.amF .pfvP button{width:100%;min-height:44px;font:inherit;font-weight:700;font-size:14px;border:1.5px solid var(--blu);background:var(--bg);color:var(--blu);border-radius:99px;padding:7px 10px;cursor:pointer}
.pfvO .bx{padding-bottom:calc(20px + var(--sab,0px))}.pfvO h3{font-size:15px;margin:14px 0 6px}.pfvO .note{margin:6px 0}
.pfvM{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.pfvM button{min-height:48px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:inherit;font:inherit;font-size:13.5px;font-weight:700;padding:4px 6px;cursor:pointer}
.pfvF{display:flex;gap:8px;flex-wrap:wrap}.pfvF .ph{position:relative;width:84px;height:84px;border-radius:14px;overflow:hidden;background:var(--ice)}.pfvF .ph img{width:100%;height:100%;object-fit:cover;display:block}
.pfvF .ph button{position:absolute;top:4px;right:4px;width:30px;height:30px;border:0;border-radius:99px;background:rgba(11,13,18,.75);color:#fff;font-size:16px;line-height:1;cursor:pointer}
.pfvR{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.pfvR button{min-height:48px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:inherit;font:inherit;font-weight:700;cursor:pointer}
.pfvV{width:100%;min-height:56px;border:1.5px solid var(--blu);border-radius:16px;background:var(--bg);color:var(--blu);font:inherit;font-weight:700;cursor:pointer}.pfvV.more{min-height:46px;margin-top:8px;border-radius:99px}.pfvA+.pfvA,.note+.pfvA{margin-top:8px}.pfvV.rec{background:#c62828;border-color:#c62828;color:#fff}
.pfvA{display:flex;gap:8px;align-items:center}.pfvL{display:flex;align-items:center;gap:8px;flex:1;min-width:0;box-sizing:border-box;border:1px solid var(--line);border-radius:99px;background:var(--ice);padding:3px 8px 3px 4px}.pfvL audio{display:none}.pfvL button{flex:none;border:0;cursor:pointer;font:inherit;font-weight:800}.pfvL button.pfvG,#nDia .pfvL button.pfvG{width:40px;height:40px;border-radius:50%;background:var(--blu);color:#fff;display:grid;place-items:center;padding:0}.pfvL .pfvG svg{width:18px;height:18px;fill:currentColor}.pfvL button.pfvJ,#nDia .pfvL button.pfvJ{min-width:44px;min-height:40px;border-radius:99px;background:none;color:inherit;font-size:12px;padding:0 4px}.pfvO .pfvL input,.pfvL input[type=range]{flex:1;min-width:50px;width:auto;height:32px;min-height:0;margin:0;padding:0;border:0;background:none;accent-color:var(--blu)}.pfvL .pfvN{flex:none;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}.pfvO .pfvX{border:1px solid var(--line);background:var(--bg);color:#c0392b;border-radius:99px;min-width:40px;min-height:40px;font:inherit;font-weight:700;cursor:pointer}
.pfvO textarea{width:100%;box-sizing:border-box;min-height:56px}
.pfvT{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-top:10px;background:var(--ice)}.pfvT .k{font-size:26px;font-weight:800;line-height:1.1}.pfvT .m{display:flex;gap:14px;flex-wrap:wrap;margin-top:6px;font-size:14px}.pfvT small{color:var(--mut)}
.pfvI{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;border-top:1px solid var(--line);padding:9px 0}.pfvD{border-top:1px solid var(--line);padding:11px 0 3px}.pfvD b{display:block;font-size:15px}.pfvD small{color:var(--mut)}.pfvI.in{margin-left:10px;padding-left:10px;border-top:0;border-left:3px solid var(--blu);padding-top:6px;padding-bottom:6px}.pfvI .n{border:0;background:none;color:inherit;font:inherit;text-align:left;padding:0;cursor:pointer;min-width:0;overflow-wrap:anywhere}.pfvI .n b{display:block}.pfvI small{color:var(--mut)}
.pfvI label{display:flex;align-items:center;gap:4px;margin:0;font-size:14px}.pfvO .pfvI input{width:72px;min-height:42px;text-align:right;margin:0;padding:6px 8px}
.pfvQ{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-top:10px;font-size:14px}.pfvC{display:grid;gap:8px;margin-top:8px}.pfvC label{display:flex;gap:10px;align-items:center;margin:0;min-height:40px;cursor:pointer}.pfvO .pfvC input{width:20px;height:20px;min-height:0;margin:0;flex:none}
.pfvE{color:var(--tx-err,#c62828);font-weight:700}.pfvB{display:grid;gap:8px;margin-top:14px}.pfvB .btn{width:100%;min-height:50px;margin:0}
.pfvS{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center}.pfvS button.im{width:58px;height:58px;padding:0;border:0;border-radius:12px;overflow:hidden;background:var(--ice);cursor:zoom-in}.pfvS button.im img{width:100%;height:100%;object-fit:cover;display:block}.pfvS audio{height:40px;max-width:260px;flex:1 1 190px;min-width:0}.pfvS .pfvL{flex:1 1 240px}.pfvS q{display:block;width:100%;font-size:12.5px;color:var(--mut);quotes:none}
.pfvK{margin-top:8px;max-width:760px}.pfvK .pfvS{margin:0 0 8px}.pfvK .pfvS button.im{width:88px;height:88px}.pfvK q{display:block;width:100%;quotes:none;font-size:13.5px;line-height:1.45;color:inherit;overflow-wrap:anywhere}.pfvK small{color:var(--mut);display:block}.pfvK .s{margin:0 0 8px}.pfvK p{margin:8px 0 0;font-size:13.5px;line-height:1.45}
.pfvK .v{border:1px solid var(--line);border-radius:14px;padding:10px 12px}.pfvK .h,.pfvK .d,.pfvK .t{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between}.pfvK .c{font-size:12px;font-weight:700;border-radius:99px;padding:3px 10px;background:var(--ice)}.pfvK .c.bassa{background:#fff3e0;color:#8d5a00}
.pfvK .d{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);font-size:14px}.pfvK .d span{color:var(--mut);font-size:13px}.pfvK .i{display:grid;grid-template-columns:minmax(0,1fr) 56px 70px;gap:8px;padding:6px 0;font-size:14px;border-top:1px solid var(--line)}.pfvK .i.in{border-top:0;padding:4px 0 4px 10px}.pfvK .i .n{overflow-wrap:anywhere}.pfvK .i .q{text-align:right;white-space:nowrap}.pfvK .t{justify-content:flex-start;border-top:1px solid var(--line);margin-top:4px;padding-top:8px;font-size:14px}
.pfvZ{position:fixed;inset:0;z-index:95;background:rgba(5,8,14,.92);display:flex;align-items:center;justify-content:center;padding:10px}.pfvZ img{max-width:100%;max-height:100%;object-fit:contain}.pfvZ button{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:12px;width:44px;height:44px;border:0;border-radius:99px;background:#fff;color:#0b1b2b;font-size:20px;cursor:pointer}
.pfvW{display:flex;align-items:center;gap:10px;margin-top:12px;font-weight:700}.pfvW i{width:22px;height:22px;border-radius:99px;border:3px solid var(--line);border-top-color:var(--blu);animation:pfvSp 1s linear infinite}@keyframes pfvSp{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.pfvW i{animation-duration:3s}}`;
  document.head.appendChild(st);

  const btns = attr => `<div class="pfvP"><button type="button" ${attr}="foto">📷 Foto</button><button type="button" ${attr}="voce">🎤 Vocale</button></div>`;

  /* ---------- file ---------- */
  async function shrink(file, max = 1280) { // JPEG al massimo 1280 px: bastano per la stima, e ridisegnando la foto spariscono i dati di posizione
    let src, w, h, u = '';
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; }
    catch (e) { u = URL.createObjectURL(file); const im = new Image(); im.src = u; try { await im.decode(); } catch (x) { URL.revokeObjectURL(u); throw new Error('Questa foto non si apre: prova con JPG o PNG'); } src = im; w = im.naturalWidth; h = im.naturalHeight; }
    const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); if (u) URL.revokeObjectURL(u);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); if (!b) throw new Error('Foto non leggibile'); return b;
  }
  const b64 = blob => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
  const SIG = {};
  async function sign(p) { if (SIG[p] && SIG[p].t > Date.now()) return SIG[p].u; try { const { data } = await dc().sb.storage.from('media').createSignedUrl(p, 21600); if (data && data.signedUrl) { SIG[p] = { u: data.signedUrl, t: Date.now() + 18e6 }; return data.signedUrl; } } catch (e) {} return ''; }

  /* ---------- foto e vocale di una riga già salvata (Diario del cliente, Diario visto dal coach, Piano) ---------- */
  const okP = p => /^[0-9a-f-]{36}\/diary\/[\w.-]+$/i.test(String(p || ''));
  /* lettore del vocale: durata sempre visibile e barra proporzionale. I vocali registrati da Chrome non scrivono la durata nel file
     (il lettore del browser mostra 0:00 e la barra ferma): si usa quella misurata mentre si registra, poi quella vera letta dal file. */
  const IPL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>', IPA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z"/></svg>';
  const player = (attr, d) => `<span class="pfvL" data-dur="${+d || 0}"><button type="button" class="pfvG" aria-label="Ascolta il vocale">${IPL}</button><input type="range" min="0" max="1000" value="0" step="1" aria-label="Posizione nel vocale"><span class="pfvN">0:00 / ${mmss(+d || 0)}</span><button type="button" class="pfvJ" aria-label="Velocità del vocale">1x</button><audio ${attr}></audio></span>`;
  function wire(w) {
    if (w._w) return; w._w = 1; const a = w.querySelector('audio'), b = w.querySelector('.pfvG'), r = w.querySelector('input'), t = w.querySelector('.pfvN'); let drag = false, fx = null, fixing = false;
    const real = () => isFinite(a.duration) && a.duration > 0, dur = () => real() ? a.duration : Math.max(+w.dataset.dur || 0, fixing ? 0 : a.currentTime || 0);
    const paint = at => { const D = dur(), p = Math.min(at != null ? at : fixing ? 0 : a.currentTime || 0, D); if (!drag) r.value = D ? Math.round(p / D * 1000) : 0; const s = `${mmss(p)} / ${mmss(Math.round(D))}`; if (t.textContent !== s) t.textContent = s; r.setAttribute('aria-valuetext', s); };
    const ev = (n, ms, ok) => new Promise(res => { const f = () => { if (!ok || ok()) { a.removeEventListener(n, f); clearTimeout(z); res(); } }, z = setTimeout(() => { a.removeEventListener(n, f); res(); }, ms); a.addEventListener(n, f); });
    // salto oltre la fine: il browser legge tutto il file e scopre quanto dura
    const fix = () => fx || (fx = (async () => { if (a.readyState < 1) { const m = ev('loadedmetadata', 8000); if (a.preload === 'none') { a.preload = 'metadata'; a.load(); } await m; } if (a.readyState < 1) { fx = null; return; } if (real()) return; fixing = true; const d = ev('durationchange', 4000, real); try { a.currentTime = 1e7; } catch (e) {} await d; const s = ev('seeked', 1500); a.currentTime = 0; await s; fixing = false; paint(); })());
    w._fix = fix; const loop = () => { if (!w.isConnected) return a.pause(); paint(); if (!a.paused) requestAnimationFrame(loop); };
    a.addEventListener('play', () => { b.innerHTML = IPA; b.setAttribute('aria-label', 'Metti in pausa il vocale'); loop(); });
    a.addEventListener('pause', () => { b.innerHTML = IPL; b.setAttribute('aria-label', 'Ascolta il vocale'); if (!a.ended) paint(); });
    a.addEventListener('ended', () => { a.currentTime = 0; paint(0); });
    b.onclick = async e => { e.preventDefault(); e.stopPropagation(); if (!a.paused) return a.pause(); if (!a.src) return toast('Il vocale si sta caricando, riprova tra un momento'); document.querySelectorAll('.pfvL audio').forEach(x => { if (x !== a) x.pause(); }); await fix(); a.play().catch(() => toast(a.error ? 'Questo vocale non si apre su questo dispositivo' : 'Tocca ancora per ascoltare')); };
    r.oninput = () => { drag = true; paint(r.value / 1000 * dur()); };
    r.onchange = async () => { const k = r.value / 1000; await fix(); drag = false; try { a.currentTime = k * dur(); } catch (e) {} paint(k * dur()); };
    w.querySelector('.pfvJ').onclick = e => { e.preventDefault(); e.stopPropagation(); a.playbackRate = a.playbackRate === 1 ? 1.5 : a.playbackRate === 1.5 ? 2 : 1; a.defaultPlaybackRate = a.playbackRate; e.currentTarget.textContent = String(a.playbackRate).replace('.', ',') + 'x'; };
    if (a.src && a.preload === 'metadata') fix(); else if (!(+w.dataset.dur) && a.src) fix();
  }

  // parole del vocale capite male e corrette dall'AI con la foto e il resto della frase: si vedono sempre, così il cliente può smentirle
  const CONF = { alta: 'Stima affidabile', media: 'Stima discreta', bassa: 'Stima approssimativa' };
  const fixT = (L, own) => { const X = (Array.isArray(L) ? L : []).filter(x => x && x.da && x.a).slice(0, 6); if (!X.length) return ''; const t = X.map(x => `«${esc(String(x.da).slice(0, 60))}» come <b>${esc(String(x.a).slice(0, 60))}</b>`).join(', '); return own ? `<p class="note" data-fix>Ho inteso ${t}. Se non è così scrivilo qui sotto e tocca «Ricalcola».</p>` : `<br>Inteso ${t}`; };
  function media(r) {
    const d = (r && r.data) || {}, M = (Array.isArray(d.media) ? d.media : []).filter(x => x && okP(x.p)); const said = d.ai && d.ai.heard;
    if (!M.length && !said) return '';
    return `<div class="pfvS">${M.filter(x => x.k === 'img').map(x => `<button type="button" class="im" data-pfz="${esc(x.p)}" aria-label="Apri la foto del pasto"><img data-pfi="${esc(x.p)}"${srcOf(x.p)} alt="Foto del pasto"></button>`).join('')}${M.filter(x => x.k === 'aud').map(x => player(`preload="none" data-pfu="${esc(x.p)}"${srcOf(x.p)}`, x.d)).join('')}${said ? `<q>🎤 «${esc(String(said).slice(0, 400))}»${fixT(d.ai.fix)}</q>` : ''}</div>`;
  }
  /* r354 (Davide 28/12): nel diario visto dal professionista c'è tutto quello da cui è nata la stima e tutto quello che l'AI ha valutato,
     già aperto: foto, vocali con la loro trascrizione, nota del cliente, alimenti con grammi e calorie, affidabilità, dubbi, correzioni. */
  function report(r) {
    const d = (r && r.data) || {}, a = d.ai || {}, M = (Array.isArray(d.media) ? d.media : []).filter(x => x && okP(x.p)), I = Array.isArray(a.items) ? a.items : [], RP = Array.isArray(d.repl) ? d.repl : [];
    if (!M.length && !a.heard && !a.note && !I.length && !RP.length) return '';
    const im = M.filter(x => x.k === 'img'), au = M.filter(x => x.k === 'aud'), V = Array.isArray(a.voices) && a.voices.length === au.length && au.length > 1 ? a.voices : null, say = t => t ? `<q>«${esc(String(t).slice(0, 1500))}»</q>` : '';
    const kc = x => (+((x.per100 || {}).kcal) || 0) * (+x.g || 0) / 100, tens = n => Math.round(n / 10) * 10, now = +r.kcal || I.reduce((t, x) => t + kc(x), 0), k = +a.kcal0 > 0 ? now / a.kcal0 : 1, dish = x => String(x.dish || '');
    const src = x => x.src === 'me' ? 'scelto dal cliente' : x.src === 'crea' ? 'valori CREA' : 'valori stimati dall\'AI', fx = fixT(a.fix).replace('<br>', '');
    return `<div class="pfvK" data-pfk>
      ${im.length ? `<div class="pfvS">${im.map(x => `<button type="button" class="im" data-pfz="${esc(x.p)}" aria-label="Apri la foto del pasto"><img data-pfi="${esc(x.p)}"${srcOf(x.p)} alt="Foto del pasto"></button>`).join('')}</div>` : ''}
      ${au.map((x, i) => `<div class="pfvS">${player(`preload="none" data-pfu="${esc(x.p)}"${srcOf(x.p)}`, x.d)}${V ? say(V[i]) : ''}</div>`).join('')}
      ${!V && a.heard ? `<div class="s"><small>${au.length > 1 ? 'Trascrizione dei vocali' : 'Trascrizione del vocale'}</small>${say(a.heard)}</div>` : ''}${fx ? `<p class="note">${fx}</p>` : ''}
      ${a.note ? `<div class="s"><small>Scritto dal cliente</small>${say(a.note)}</div>` : ''}
      ${I.length ? `<div class="v"><div class="h"><b>Valutazione dell'AI</b><span class="c ${esc(a.conf || '')}">${CONF[a.conf] || 'Stima'}</span></div>
        ${I.map((x, i) => `${dish(x) && (!i || dish(I[i - 1]) !== dish(x)) ? `<div class="d"><b>${esc(x.dish)}</b><span>${R(I.filter(y => dish(y) === dish(x)).reduce((t, y) => t + kc(y), 0))} kcal</span></div>` : ''}<div class="i${dish(x) ? ' in' : ''}"><span class="n">${esc(x.name)}<small>${[x.st === 'crudo' ? 'a crudo' : x.st === 'cotto' ? 'cotto' : '', src(x)].filter(Boolean).join(' · ')}</small></span><span class="q">${R(x.g)} g</span><span class="q">${R(kc(x))} kcal</span></div>`).join('')}
        <div class="t"><b>Totale ${R(now)} kcal</b><span>P ${R(r.p)} g</span><span>C ${R(r.c)} g</span><span>G ${R(r.f)} g</span></div>
        ${a.min && a.max ? `<p>Realisticamente tra ${tens(a.min * k)} e ${tens(a.max * k)} kcal.</p>` : ''}
        ${a.doubts ? `<p><b>Dubbi dell'AI</b><br>${esc(a.doubts)}</p>` : ''}
        ${a.edited ? `<p><b>Corretto dal cliente prima di salvare</b>${+a.kcal0 > 0 && Math.abs(a.kcal0 - now) >= 1 ? `<br>L'AI aveva stimato ${R(a.kcal0)} kcal, salvate ${R(now)}.` : ''}</p>` : ''}</div>`
        : M.length ? '<p class="note">Salvato senza stima: l\'AI non ha valutato questo pasto, le calorie sono a zero.</p>' : ''}
      ${RP.length ? `<p class="note">Ha sostituito quello già segnato: ${RP.map(x => `${esc(x.name || 'Come da piano')} (${R(x.kcal)} kcal)`).join(', ')}.</p>` : ''}</div>`;
  }
  function live(root) {
    (root || document).querySelectorAll('img[data-pfi]:not([src])').forEach(async i => { if (i._ma) return; i._ma = 1; const u = await sign(i.dataset.pfi); if (u) i.src = u; else i.closest('button').remove(); });
    (root || document).querySelectorAll('audio[data-pfu]:not([src])').forEach(async a => { if (a._ma) return; a._ma = 1; const u = await sign(a.dataset.pfu); const w = a.closest('.pfvL'); if (!u) return (w || a).remove(); a.src = u; if (w && w._fix && !(+w.dataset.dur)) w._fix(); }); // vocali salvati prima: la durata si legge dal file
    (root || document).querySelectorAll('.pfvL').forEach(wire);
  }
  // Piano e Diario ridisegnano spesso le righe: i file si firmano appena compaiono
  let lq = 0; new MutationObserver(() => { cancelAnimationFrame(lq); lq = requestAnimationFrame(() => live()); }).observe(document.body, { childList: true, subtree: true });
  const srcOf = p => SIG[p] && SIG[p].t > Date.now() ? ` src="${esc(SIG[p].u)}"` : '';
  document.addEventListener('click', async e => {
    const z = e.target.closest('[data-pfz]'); if (!z) return; e.preventDefault(); e.stopPropagation(); const u = await sign(z.dataset.pfz); if (!u) return toast('Foto non disponibile: controlla la connessione');
    const o = document.createElement('div'); o.className = 'pfvZ'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Foto del pasto'); o.innerHTML = '<img alt="Foto del pasto"><button type="button" data-x aria-label="Chiudi">×</button>'; o.querySelector('img').src = u; o.onclick = () => o.remove(); document.body.appendChild(o);
  });
  // pasto eliminato dal cliente: via anche i suoi file, non restano foto orfane
  async function drop(r) { const d = dc(), P = (((r || {}).data || {}).media || []).map(x => x.p).filter(p => okP(p) && d.me && p.startsWith(d.me.id + '/')); if (P.length && d.sb) try { await d.sb.storage.from('media').remove(P); } catch (e) {} }

  /* ---------- microfono ---------- */
  const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  function natMic() { // app Android: il permesso del microfono lo chiede il telefono, come nei vocali della chat
    const NA = window.__NATIVE_APP || {}; if (!window.ReactNativeWebView || !NA.stt) return Promise.resolve(false);
    return new Promise(res => { const prev = window.__nativeStt; let done = false; const post = m => { try { window.ReactNativeWebView.postMessage(JSON.stringify(m)); } catch (e) {} };
      const fin = ok => { if (done) return; done = true; window.__nativeStt = prev; post({ t: 'stt-abort' }); setTimeout(() => res(ok), 600); };
      window.__nativeStt = m => { m = m || {}; fin(m.ev !== 'error' || !/not-allowed|negato/i.test(String(m.error || '') + ' ' + String(m.message || ''))); };
      post({ t: 'stt-start', lang: 'it-IT' }); setTimeout(() => fin(false), 20000); });
  }

  /* ---------- finestra ---------- */
  function open(opt) {
    const d = dc(); opt = opt || {};
    if (window.VIEWAS && VIEWAS.frame) return toast('Vista sola lettura: qui vedi come il cliente, il salvataggio è bloccato. Il cliente lo registra dalla sua app.');
    if (!d.sb || !d.me) return toast('Entra con il tuo account per aggiungere foto e vocali ai pasti.');
    if (!d.prof || d.prof.role !== 'client') return toast('Vista sola lettura: il cliente lo registra dalla sua app.');
    if (document.querySelector('.pfvO')) return;
    const row = opt.row || null, day = (row && row.day) || opt.day || iso(new Date()), meal = String((row && row.meal) || opt.meal || 'Pasto').slice(0, 200);
    const a0 = (row && row.data && row.data.ai) || null;
    const S = { ph: [], aus: [], note: String(opt.note || (a0 && a0.note) || '').slice(0, 600), est: a0 && a0.items ? { ...a0, items: a0.items.map(x => ({ ...x, per100: { ...x.per100 } })) } : null, busy: false, err: '', repl: null, plan: [], old: ((row && row.data && row.data.media) || []).filter(x => okP(x.p)), gone: [] };
    if (S.est) S.est.food = true;
    S.old.forEach(x => { if (x.k === 'img') S.ph.push({ p: x.p }); else if (x.k === 'aud') S.aus.push({ p: x.p, dur: x.d || 0, h: '' }); });
    // testo di ogni vocale già salvato (con uno solo basta la trascrizione intera)
    if (a0) { const V = Array.isArray(a0.voices) ? a0.voices : []; S.aus.forEach((x, i) => x.h = String(V.length === S.aus.length ? V[i] || '' : S.aus.length === 1 ? a0.heard || '' : '')); }
    const heard = () => S.aus.map(x => x.h).filter(Boolean).join(' '), VO = () => S.aus.length ? '🎤 Aggiungi un altro vocale' : '🎤 Tocca e racconta cosa hai mangiato';
    let rec = null, dead = false; const urls = [];
    const o = document.createElement('div'); o.className = 'dyO pfvO'; o.innerHTML = `<div class="bx" role="dialog" aria-modal="true" aria-label="Foto e vocale: ${esc(meal)}"><div class="hd"><h2>${esc(meal)}</h2><button type="button" class="x" data-x aria-label="Chiudi">×</button></div><input type="file" accept="image/*" capture="environment" data-cam hidden><input type="file" accept="image/*" multiple data-gal hidden><div data-in></div></div>`;
    document.body.appendChild(o); const q = s => o.querySelector(s), inn = q('[data-in]');
    const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
    const close = () => { if (dead) return; dead = true; stop(false); urls.forEach(u => URL.revokeObjectURL(u)); o.remove(); };
    // chiusura dallo sfondo o dal tasto indietro (outclose.js toglie la finestra): il microfono si spegne sempre
    new MutationObserver((m, ob) => { if (!o.isConnected) { ob.disconnect(); close(); } }).observe(document.body, { childList: true });

    // pasto del piano già segnato quel giorno: si chiede se quello delle foto lo sostituisce, così le calorie non si contano due volte
    if (!row) d.sb.from('food_diary').select('id,name,note,kind,kcal,p,c,f,data').eq('client_id', d.me.id).eq('day', day).eq('meal', meal).in('kind', ['plan', 'partial']).then(r => { S.plan = (r.data || []).filter(x => x.kind === 'plan' || x.kind === 'partial'); if (S.plan.length && !dead) draw(); }, () => {});

    /* registrazione: tocco = inizia, ritocco = ferma; oppure tieni premuto */
    async function start() {
      if (rec || S.busy) return; if (S.aus.length >= MAXV) return toast(`Al massimo ${MAXV} vocali per pasto`); if (!canRec()) { S.err = 'Microfono non disponibile qui: aggiorna il browser, oppure scrivi due parole nel campo sotto.'; return draw(); }
      const r = rec = { t0: 0, chunks: [] }; let stream = null, er = null; const gum = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      try { stream = await gum(); } catch (e) { er = e; if (await natMic()) try { stream = await gum(); } catch (x) {} }
      if (!stream) { if (rec === r) rec = null; if (dead) return; S.err = er && er.name === 'NotFoundError' ? 'Nessun microfono trovato su questo dispositivo.' : 'Serve il permesso del microfono: consentilo nelle impostazioni del telefono o del browser, poi riprova.'; return draw(); }
      if (rec !== r) return stream.getTracks().forEach(t => t.stop()); // lasciato prima che il microfono partisse
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
      try { r.mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined); } catch (e) { stream.getTracks().forEach(t => t.stop()); rec = null; S.err = 'Registrazione non supportata su questo dispositivo.'; return draw(); }
      r.stream = stream; r.t0 = Date.now(); S.err = ''; r.mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); }; r.mr.onstop = () => done(r); r.mr.start(250);
      r.timer = setInterval(() => { const s = (Date.now() - r.t0) / 1000; vui(s); if (s >= MAXS) stop(true); }, 250); vui(0);
    }
    function vui(s) { const b = q('[data-vo]'); if (b) { b.classList.toggle('rec', s != null); b.textContent = s != null ? `■ Ferma · ${mmss(s)}` : VO(); } }
    let ended = null; // fine registrazione: il file arriva un attimo dopo lo stop
    const halt = async () => { if (rec) { const p = new Promise(r => { ended = r; setTimeout(r, 3000); }); stop(true); await p; ended = null; } };
    function stop(keep) { const r = rec; if (!r) return; rec = null; clearInterval(r.timer); r.keep = keep; r.dur = r.t0 ? (Date.now() - r.t0) / 1000 : 0; if (r.mr && r.mr.state !== 'inactive') r.mr.stop(); else if (ended) ended(); if (r.stream) r.stream.getTracks().forEach(t => t.stop()); vui(null); }
    function done(r) { try { doneIn(r); } finally { if (ended) ended(); } }
    function doneIn(r) { if (dead || !r.keep) return; if (r.dur < .8 || !r.chunks.length) return toast('Vocale troppo corto: tocca, parla e ritocca per fermare'); const b = new Blob(r.chunks, { type: (r.mr.mimeType || r.chunks[0].type || 'audio/webm').split(';')[0] }); S.aus.push({ b, u: url(b), dur: Math.round(r.dur), h: '' }); S.more = !!S.est; o.__ocDirty = true; draw(); }
    const oldGone = x => { if (x && x.p) S.gone.push(x.p); };

    async function addFiles(L) {
      for (const f of L) { if (S.ph.length >= MAXF) { toast(`Al massimo ${MAXF} foto per pasto`); break; } try { const b = await shrink(f); if (dead) return; S.ph.push({ b, u: url(b) }); S.more = !!S.est; } catch (e) { toast(e.message || 'Foto non leggibile'); } }
      draw();
    }
    ['[data-cam]', '[data-gal]'].forEach(s => q(s).addEventListener('change', e => { const L = [...e.target.files]; e.target.value = ''; addFiles(L); }));

    /* ---------- stima ---------- */
    const total = () => S.est.items.reduce((t, x) => { ['kcal', 'p', 'c', 'f'].forEach(k => t[k] += (+x.per100[k] || 0) * x.g / 100); return t; }, { kcal: 0, p: 0, c: 0, f: 0 });
    const blobOf = async x => { if (x.b) return x.b; const r = await d.sb.storage.from('media').download(x.p); if (r.error) throw new Error('non riesco a rileggere i file di questo pasto'); return (x.b = r.data); };
    async function calc() {
      await halt(); keepNote();
      if (!S.ph.length && !S.aus.length && !S.note) { S.err = 'Aggiungi una foto, un vocale o due parole.'; return draw(); }
      if (window.PRIVACY && !(await PRIVACY.aiOk())) { // consenso AI e dati sulla salute: senza, foto e vocale si salvano comunque
        o.style.zIndex = 50; let ok = false; try { ok = await PRIVACY.ensure('ai') && await PRIVACY.ensure('health'); } finally { o.style.zIndex = ''; }
        if (!ok) { S.err = 'Senza consenso l\'AI non calcola niente. Puoi salvare lo stesso foto e vocale: il coach li vede.'; return draw(); }
      }
      S.busy = true; S.err = ''; draw();
      try {
        const images = []; for (const x of S.ph) { const b = await blobOf(x); images.push(await b64(S.ph.length > 3 ? await shrink(b, 960) : b)); } // tante foto: più piccole, così la richiesta passa
        const todo = S.aus.filter(x => !x.h), one = S.aus.length === 1 && todo.length === 1, au = one ? await blobOf(todo[0]) : null; let deaf = '';
        const { data } = await d.sb.auth.getSession(), tok = (data.session && data.session.access_token) || '';
        const post = x => fetch('/api/coach', { method: 'POST', signal: AbortSignal.timeout ? AbortSignal.timeout(115000) : undefined, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ mode: 'meal', ...x }) });
        if (!one && todo.length) { // più vocali: ognuno si trascrive da solo, poi la stima li legge tutti insieme
          const bad = []; let why = '';
          await Promise.all(todo.map(async x => { try { const b = await blobOf(x), r = await post({ hear: 1, audio: await b64(b), mime: b.type }), j = await r.json().catch(() => ({})); if (j.heard) x.h = j.heard; else { bad.push(S.aus.indexOf(x) + 1); why = why || (r.ok ? '' : j.error || ''); } } catch (e) { bad.push(S.aus.indexOf(x) + 1); why = why || 'connessione assente o lenta'; } })); if (dead) return;
          if (bad.length) { bad.sort(); deaf = `${bad.length > 1 ? 'Non ho capito i vocali ' + bad.join(' e ') + ': non sono' : 'Non ho capito il vocale ' + bad[0] + ': non è'} nel conto. ${why ? '(' + why + ') ' : ''}Tocca «Ricalcola» per riprovare o scrivi sotto cosa dicevi.`; if (bad.length === S.aus.length && !images.length && !S.note) throw new Error('Non ho capito le parole dei vocali' + (why ? ': ' + why : '')); }
        }
        const V = S.aus.map(x => x.h).filter(Boolean);
        const r = await post({ images, audio: au ? await b64(au) : '', mime: au ? au.type : '', heard: one ? '' : V.join(' '), ...(V.length > 1 ? { voices: V } : {}), note: S.note, meal, plan: (opt.plan || []).slice(0, 20) });
        const j = await r.json().catch(() => ({})); if (dead) return;
        if (one && j.heard) S.aus[0].h = j.heard;
        if (!r.ok) throw new Error(j.error || (r.status === 413 ? 'File troppo grandi: togli una foto' : 'Stima non riuscita (' + r.status + ')'));
        if (!j.food) { S.est = null; S.err = 'Qui non trovo cibo' + (j.doubts ? ': ' + j.doubts : '') + '. Prova con un\'altra foto o racconta cosa hai mangiato.'; }
        else { S.more = false; S.est = { food: true, title: j.title, items: j.items, conf: j.conf, min: j.min, max: j.max, kcal0: j.tot.kcal, doubts: j.doubts, ask: j.ask, model: j.model, unheard: j.unheard || deaf, fix: Array.isArray(j.fix) ? j.fix : [] }; }
      } catch (e) { if (dead) return; S.err = (e.name === 'TimeoutError' || e.name === 'TypeError' ? 'Connessione assente o lenta' : String(e.message || e)) + '. Puoi riprovare, oppure salvare foto e vocale senza calorie.'; }
      S.busy = false; draw(); const rs = q('[data-res]'); if (rs) rs.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function keepNote() { const t = q('[data-no]'); if (t) S.note = t.value.trim().slice(0, 600); }

    function pick(i) { // cambia un alimento o ne aggiunge uno con la ricerca del Diario (valori per 100 g)
      if (!(window.FOODS && FOODS.pick)) return toast('Ricerca alimenti non disponibile');
      FOODS.pick(i == null ? 'Aggiungi un alimento' : 'Al posto di ' + S.est.items[i].name, x => { if (!x || dead) return; const n = { name: String(x.name || '').slice(0, 120), st: '', g: R(x.g) || (i == null ? 100 : S.est.items[i].g), per100: { kcal: +x.kcal || 0, p: +x.p || 0, c: +x.c || 0, f: +x.f || 0 }, src: 'me', da: 'corretto', ...(i != null && S.est.items[i].dish ? { dish: S.est.items[i].dish } : {}) }; if (i == null) S.est.items.push(n); else S.est.items[i] = n; S.edited = 1; draw(); });
    }

    async function save(noEst) {
      if (S.saving) return; await halt(); keepNote();
      const est = noEst ? null : S.est; if (est && !est.items.some(x => x.g > 0)) return toast('Non c\'è nessun alimento con i grammi');
      if (!est && !S.ph.length && !S.aus.length && !S.note) return toast('Aggiungi una foto, un vocale o due parole.');
      if (!row && S.plan.length && S.repl == null) { S.err = 'Dimmi se questo pasto sostituisce quello del piano che hai già segnato.'; draw(); const c = q('.pfvC'); if (c) c.scrollIntoView({ block: 'center' }); return; }
      S.saving = true; S.err = ''; draw();
      try {
        const M = [], put = async (x, k, ext) => { if (!x.p) { const p = `${d.me.id}/diary/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`; const r = await d.sb.storage.from('media').upload(p, x.b, { contentType: x.b.type, upsert: false }); if (r.error) throw new Error(r.error.message); x.p = p; } M.push(k === 'aud' ? { k, p: x.p, d: x.dur || 0 } : { k, p: x.p }); };
        for (const x of S.ph) await put(x, 'img', 'jpg');
        for (const x of S.aus) { const t = (x.b || {}).type || ''; await put(x, 'aud', /mp4|m4a|aac/.test(t) ? 'm4a' : /ogg/.test(t) ? 'ogg' : 'webm'); }
        const T = est ? total() : null, I = est ? est.items.filter(x => x.g > 0) : [];
        const data = { ...((row && row.data) || opt.meta || {}), media: M };
        delete data.ingredients; delete data.ai;
        if (est) { data.ingredients = I.map(x => ({ name: x.name, g: R(x.g) })); data.ai = { title: est.title, items: I.map(x => ({ name: x.name, st: x.st || '', g: R(x.g), per100: x.per100, src: x.src || 'ai', ...(x.dish ? { dish: x.dish } : {}), ...(x.code ? { code: x.code } : {}) })), conf: est.conf, min: est.min, max: est.max, kcal0: est.kcal0, doubts: est.doubts || '', model: est.model || '', ...(S.edited || (a0 && a0.edited) ? { edited: 1 } : {}) }; }
        const H = heard(); if (H || S.note) data.ai = { ...(data.ai || {}), ...(H ? { heard: H } : {}), ...(H && S.aus.length > 1 ? { voices: S.aus.map(x => x.h || '') } : {}), ...(H && est && (est.fix || []).length ? { fix: est.fix } : {}), ...(S.note ? { note: S.note } : {}) };
        const rep = !row && S.repl === true ? S.plan : []; if (rep.length) data.repl = rep.map(x => ({ kind: x.kind, name: x.name, note: x.note, kcal: x.kcal, p: x.p, c: x.c, f: x.f, data: x.data })); // copia di quello che c'era, per poterlo ricostruire
        const names = I.map(x => x.name).join(', '), name = (est ? est.title || names : S.note || (S.ph.length ? 'Foto del pasto' : 'Vocale del pasto')).slice(0, 300);
        const vals = { name, kcal: T ? R1(T.kcal) : 0, p: T ? R1(T.p) : 0, c: T ? R1(T.c) : 0, f: T ? R1(T.f) : 0, data };
        const r = row ? await d.sb.from('food_diary').update(vals).eq('id', row.id).eq('client_id', d.me.id)
          : await d.sb.from('food_diary').insert({ day, meal, kind: 'food', note: (opt.meta || {}).off ? 'Fuori piano' : '', grams: null, ...vals, client_id: d.me.id, pro_id: d.prof.pro_id || null });
        if (r.error) throw new Error(r.error.message);
        let warn = '';
        if (rep.length) { const x = await d.sb.from('food_diary').delete().in('id', rep.map(z => z.id)).eq('client_id', d.me.id); if (x.error) warn = ' Il pasto del piano però è rimasto segnato: togli la spunta a mano.'; }
        if (S.gone.length) d.sb.storage.from('media').remove(S.gone).catch(() => {});
        close(); toast((row ? 'Modificato' : 'Salvato nel diario') + (T && showK() ? `: ${R(T.kcal)} kcal` : '') + '. Il coach lo vede.' + warn); dispatchEvent(new Event('dc-diary')); if (opt.done) opt.done();
      } catch (e) { S.saving = false; o.__ocDirty = true; S.err = 'Non salvato: ' + String(e.message || e) + '. Foto e vocale sono ancora qui, riprova.'; draw(); }
    }

    function paintT() {
      const T = total(), b = q('[data-tot]'); if (!b) return; const e = S.est, k = e.kcal0 > 0 ? T.kcal / e.kcal0 : 1, tens = n => Math.round(n / 10) * 10;
      b.innerHTML = `${showK() ? `<div class="k">${R(T.kcal)} kcal</div>` : ''}${showM() ? `<div class="m"><span><b>${it1(T.p)} g</b> <small>proteine</small></span><span><b>${it1(T.c)} g</b> <small>carboidrati</small></span><span><b>${it1(T.f)} g</b> <small>grassi</small></span></div>` : ''}<small>${CONF[e.conf] || 'Stima'}${showK() && e.min && e.max ? `: realisticamente tra ${tens(e.min * k)} e ${tens(e.max * k)} kcal` : ''}</small>`;
      e.items.forEach((x, i) => { const s = q(`[data-ik="${i}"]`); if (s) s.textContent = sub(x); });
      inn.querySelectorAll('[data-dk]').forEach(b => { const L = e.items.filter(x => x.dish === b.dataset.dk); b.textContent = `${showK() ? R(L.reduce((t, x) => t + x.per100.kcal * x.g / 100, 0)) + ' kcal · ' : ''}ingredienti ipotizzati, correggi i grammi se li sai`; }); // totale del piatto composto
    }
    const sub = x => [showK() ? R(x.per100.kcal * x.g / 100) + ' kcal' : '', x.st === 'crudo' ? 'a crudo' : x.st === 'cotto' ? 'cotto' : '', x.src === 'crea' ? 'valori CREA' : ''].filter(Boolean).join(' · ') || 'tocca per cambiare';
    function draw() {
      if (dead) return; keepNote(); const e = S.est, foc = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.no != null, B = S.busy || S.saving;
      const alt = !!opt.more && !e; // «Ho mangiato altro»: poche parole e tutti i modi di inserire insieme
      inn.innerHTML = `<p class="note">${alt ? 'Foto, voce o due parole: alimenti, calorie e macro li calcola l\'AI.' : 'Fotografa il piatto, racconta cosa hai mangiato, o tutte e due: insieme la stima è più precisa. Dì le quantità se le sai, i condimenti e cosa hai lasciato.'}</p>
        ${S.ph.length ? `<div class="pfvF">${S.ph.map((x, i) => `<div class="ph"><img ${x.u ? `src="${x.u}"` : `data-pfi="${esc(x.p)}"`} alt="Foto ${i + 1} del pasto">${B ? '' : `<button type="button" data-rm="${i}" aria-label="Togli la foto ${i + 1}">×</button>`}</div>`).join('')}</div>` : ''}
        ${S.ph.length < MAXF && !B ? '<div class="pfvR"><button type="button" data-a="cam">📷 Scatta</button><button type="button" data-a="gal">🖼 Dalla galleria</button></div>' : ''}
        ${alt && !S.aus.length ? '<div style="height:10px"></div>' : `<h3>${S.aus.length > 1 ? 'Vocali' : 'Vocale'}</h3>`}${S.aus.map((x, i) => `<div class="pfvA">${player(x.u ? `preload="metadata" src="${x.u}"` : `preload="none" data-pfu="${esc(x.p)}"`, x.dur)}${B ? '' : `<button type="button" class="pfvX" data-a="rmv" data-i="${i}" aria-label="Togli il vocale${S.aus.length > 1 ? ' ' + (i + 1) : ''}">✕</button>`}</div>${x.h ? `<p class="note">Ho sentito: «${esc(x.h)}»</p>` : ''}`).join('')}
        ${S.aus.length < MAXV && !(B && S.aus.length) ? `<button type="button" class="pfvV${S.aus.length ? ' more' : ''}" data-vo ${B ? 'disabled' : ''}>${VO()}</button>` : ''}
        ${S.more && e && !B ? '<p class="note" data-more><b>Hai cambiato foto o vocali:</b> tocca «Ricalcola» per metterlo nel conto.</p>' : ''}
        ${heard() && e ? fixT(e.fix, 1) : ''}${e && e.unheard ? `<p class="note pfvE">${esc(e.unheard)}</p>` : ''}
        <h3>${e ? 'Correggi a parole' : alt && !S.ph.length && !S.aus.length ? 'Oppure scrivilo' : 'Vuoi aggiungere qualcosa?'}</h3><textarea data-no rows="2" maxlength="600" ${B ? 'disabled' : ''} placeholder="${e ? 'Es. il riso era 80 g a crudo, niente olio' : alt && !S.ph.length && !S.aus.length ? 'Es. un panino con prosciutto e una mela' : 'Facoltativo, es. condito con un cucchiaio d\'olio'}">${esc(S.note)}</textarea>
        ${e ? `<div data-res><h3>${esc(e.title || 'Il tuo pasto')}</h3><div class="pfvT" data-tot></div>
          <div style="margin-top:8px">${e.items.map((x, i) => `${x.dish && (!i || e.items[i - 1].dish !== x.dish) ? `<div class="pfvD"><b>${esc(x.dish)}</b><small data-dk="${esc(x.dish)}"></small></div>` : ''}<div class="pfvI${x.dish ? ' in' : ''}"><button type="button" class="n" data-pk="${i}" title="Tocca per cambiare alimento"><b>${esc(x.name)}</b><small data-ik="${i}"></small></button><label><input type="text" inputmode="numeric" data-g="${i}" value="${R(x.g)}" aria-label="Grammi di ${esc(x.name)}" ${B ? 'disabled' : ''}> g</label><button type="button" class="pfvX" data-ri="${i}" aria-label="Togli ${esc(x.name)}">✕</button></div>`).join('')}</div>
          <button type="button" class="chip" data-a="add">Aggiungi un altro alimento</button>
          ${e.doubts || e.ask ? `<div class="pfvQ">${e.doubts ? esc(e.doubts) : ''}${e.ask ? `<br><b>${esc(e.ask)}</b> Rispondi nel campo qui sopra e tocca «Ricalcola».` : ''}</div>` : ''}</div>` : ''}
        ${S.plan.length && !row && (e || S.ph.length || S.aus.length) ? `<div class="pfvQ"><b>Per oggi hai già segnato «${esc(S.plan[0].name || 'Come da piano')}» in ${esc(meal)}.</b><div class="pfvC"><label><input type="radio" name="pfvRp" value="1" ${S.repl === true ? 'checked' : ''}> Ho mangiato questo al posto di quello</label><label><input type="radio" name="pfvRp" value="0" ${S.repl === false ? 'checked' : ''}> Ho mangiato questo in più</label></div></div>`.replace('Per oggi', day === iso(new Date()) ? 'Per oggi' : 'Quel giorno') : ''}
        ${S.err ? `<p class="pfvE" role="alert">${esc(S.err)}</p>` : ''}
        ${B ? `<div class="pfvW" role="status"><i></i><span>${S.saving ? 'Salvo nel diario…' : S.aus.some(x => !x.h) ? (S.aus.length > 1 ? 'Ascolto i vocali e guardo il piatto…' : 'Ascolto il vocale e guardo il piatto…') : 'Calcolo calorie e macro…'}</span></div>` : `<div class="pfvB">${e ? `<button type="button" class="btn" data-a="save">Salva nel diario</button><button type="button" class="btn ghost" data-a="calc">Ricalcola</button>` : `<button type="button" class="btn" data-a="calc">Calcola calorie e macro</button><button type="button" class="btn ghost" data-a="raw">Salva senza stima</button>`}</div>`}
        ${alt && !B && !S.ph.length && !S.aus.length ? `<h3>Altri modi</h3><div class="pfvM">${opt.more.map((x, i) => `<button type="button" data-more-i="${i}">${esc(x[0])}</button>`).join('')}</div>` : ''}
        <p class="note"${alt ? ' hidden' : ''}>${e ? 'È una stima: grammi e alimenti li correggi tu prima di salvare.' : `Puoi mettere fino a ${MAXF} foto e ${MAXV} vocali per pasto: li conto tutti insieme. Li vedete solo tu e il tuo coach.`}</p>`;
      if (e) paintT(); live(inn); const vb = q('[data-vo]'); if (vb && window.HOLDMIC) HOLDMIC.wire(vb, { active: () => !!rec, start, stop: () => stop(true), cancel: () => stop(false) }); else if (vb) vb.onclick = () => rec ? stop(true) : start();
      if (foc && !B) { const t = q('[data-no]'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
    }
    o.addEventListener('click', e => {
      if (e.target === o && !(window.OUTCLOSE)) return close(); if (e.target.closest('[data-x]')) return close();
      const b = e.target.closest('button'); if (!b || S.busy || S.saving) return; const a = b.dataset.a; if (b.dataset.moreI != null) { keepNote(); const f = opt.more[+b.dataset.moreI][1], t = S.note; close(); return f(t); }
      if (a === 'cam') q('[data-cam]').click(); else if (a === 'gal') q('[data-gal]').click(); else if (a === 'calc') calc(); else if (a === 'save') save(false); else if (a === 'raw') save(true); else if (a === 'add') pick(null);
      else if (a === 'rmv') { oldGone(S.aus.splice(+b.dataset.i || 0, 1)[0]); S.more = !!S.est; draw(); }
      else if (b.dataset.rm != null) { oldGone(S.ph.splice(+b.dataset.rm, 1)[0]); S.more = !!S.est; draw(); }
      else if (b.dataset.pk != null) pick(+b.dataset.pk);
      else if (b.dataset.ri != null) { S.est.items.splice(+b.dataset.ri, 1); S.edited = 1; if (!S.est.items.length) S.est = null; draw(); }
    });
    o.addEventListener('input', e => { if (e.target.dataset.g != null) { const n = parseFloat(String(e.target.value).replace(',', '.')); S.est.items[+e.target.dataset.g].g = isFinite(n) && n >= 0 ? Math.min(n, 5000) : 0; S.edited = 1; paintT(); } });
    o.addEventListener('change', e => { if (e.target.name === 'pfvRp') { S.repl = e.target.value === '1'; if (S.err) { S.err = ''; draw(); } } });
    draw();
    if (opt.start === 'foto') q('[data-cam]') && q('.pfvR') && q('.pfvR').scrollIntoView({ block: 'nearest' });
    if (opt.start === 'voce') { const v = q('[data-vo]'); if (v) v.focus(); start(); }
    if (opt.auto || opt.start === 'auto') calc();
    return o;
  }
  window.MEALAI = { btns, open, media, report, live, drop, shrink, b64 };
})();
