/* Condivisione degli allenamenti completati: immagine verticale 1080×1920 per le storie (Instagram, WhatsApp, Facebook).
   Su telefono il tasto Condividi apre il foglio di sistema, dove c'è Instagram → Storia. Su computer scarica l'immagine.
   Mostra il coach e il link alla sua vetrina pubblica (se pubblicata), così ogni storia porta clienti al coach.
   Condividere dà 10 punti (una volta per allenamento). window.SHARE.open(log, logs), .offer(log, logs). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  document.head.insertAdjacentHTML('beforeend', `<style>
.shrO{position:fixed;inset:0;z-index:90;background:rgba(11,13,18,.72);display:grid;place-items:center;padding:12px;overflow:auto}
.shrB{background:var(--bg);border-radius:20px;padding:16px;max-width:860px;width:100%;display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:16px;max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box}
.shrB img{width:100%;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);display:block;background:#0b0d12;aspect-ratio:9/16}
.shrB h2{margin:0 0 4px;font-size:20px}.shrB .c{display:grid;gap:10px;align-content:start}
.shrS{display:flex;gap:6px;flex-wrap:wrap}.shrS button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:10px;padding:8px 12px;font-weight:700;cursor:pointer;min-height:40px}.shrS button.on{border-color:var(--blu);background:var(--ice)}
.shrB label.o{display:flex;gap:8px;align-items:center;font-size:14px}.shrB label.o input{width:auto;min-height:0}
.shrF{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}
.shrT{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + var(--sab));z-index:85;background:var(--blk,#0b0d12);color:var(--tx-onacc,#fff);border-radius:16px;padding:12px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 8px 30px rgba(0,0,0,.3);max-width:calc(100vw - 24px);animation:shrUp .25s ease-out}
.shrT b{display:block}.shrT small{opacity:.8}.shrT button{border:0;border-radius:10px;padding:10px 14px;font-weight:800;cursor:pointer}.shrT .y{background:var(--blu);color:var(--tx-onacc,#fff)}.shrT .n{background:transparent;color:var(--tx-onacc,#fff);opacity:.7}
/* l'avviso non copre mai l'ultimo tasto della pagina: sotto resta lo spazio per scorrere oltre */
body:has(>.shrT) main::after{content:"";display:block;height:110px}
@keyframes shrUp{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
@media(max-width:640px){.shrB{grid-template-columns:1fr}.shrB img{max-width:260px;margin:0 auto}}
</style>`);

  const STY = { cristallo: ['#0b5cff', '#5cc8ff', '#ffffff'], notte: ['#0b0d12', '#1d2a44', '#ffffff'], bianco: ['#ffffff', '#e8f3ff', '#0b0d12'], foto: ['#000', '#000', '#ffffff'] };
  let coach = null;
  async function coachInfo() {
    if (coach) return coach; const { sb, prof } = dc(); coach = { name: '', url: '' };
    try { if (prof && prof.pro_id) { const r = await sb.from('profiles').select('name').eq('id', prof.pro_id).maybeSingle(); coach.name = (r.data && r.data.name) || ''; }
      const s = await sb.rpc('my_coach_showcase'); if (s.data) coach.url = `${location.host}/c/${s.data}`; } catch (e) {}
    return coach;
  }
  function stats(l, logs) {
    const D = l.data || []; let sets = 0, vol = 0, reps = 0; const ex = [];
    D.forEach(x => { const done = (x.sets || []).filter(s => s.done); if (!done.length) return; sets += done.length;
      let best = null; done.forEach(s => { const kg = +s.load || 0, r = +s.reps || 0; vol += kg * r; reps += r; if (!best || kg > best.kg || (kg === best.kg && r > best.r)) best = { kg, r }; });
      ex.push({ n: x.name || 'Esercizio', sets: done.length, best }); });
    const t = new Date(l.done_at || Date.now()), m0 = new Date(t.getFullYear(), t.getMonth(), 1);
    const inMonth = (logs || []).filter(x => { const d = new Date(x.done_at); return d >= m0 && d <= t; }).length || 1;
    const wk = (logs || []).filter(x => { const d = new Date(x.done_at); return d > t - 7 * 864e5 && d <= t; }).length || 1;
    return { sets, vol: Math.round(vol), reps, ex, inMonth, wk };
  }
  function wrap(g, text, x, y, maxW, lh, maxL) {
    const words = String(text).split(/\s+/); let line = '', n = 0;
    for (let i = 0; i < words.length; i++) { const t = line ? line + ' ' + words[i] : words[i];
      if (g.measureText(t).width > maxW && line) { if (n === maxL - 1) { while (g.measureText(line + '…').width > maxW) line = line.slice(0, -1); g.fillText(line + '…', x, y + n * lh); return n + 1; } g.fillText(line, x, y + n * lh); n++; line = words[i]; } else line = t; }
    if (line) { g.fillText(line, x, y + n * lh); n++; } return n;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  async function render(l, logs, O) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'); const S = stats(l, logs), C = await coachInfo(), P = STY[O.sty] || STY.cristallo, ink = P[2];
    const F = (w, s) => `${w} ${s}px Inter, "Segoe UI", system-ui, -apple-system, Roboto, sans-serif`;
    if (O.sty === 'foto' && O.img) { const im = O.img, s = Math.max(1080 / im.width, 1920 / im.height); g.drawImage(im, (1080 - im.width * s) / 2, (1920 - im.height * s) / 2, im.width * s, im.height * s);
      const sh = g.createLinearGradient(0, 0, 0, 1920); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(.35, 'rgba(0,0,0,.15)'); sh.addColorStop(.6, 'rgba(0,0,0,.35)'); sh.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = sh; g.fillRect(0, 0, 1080, 1920); }
    else { const bg = g.createLinearGradient(0, 0, 1080, 1920); bg.addColorStop(0, P[0]); bg.addColorStop(1, P[1]); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
      g.globalAlpha = O.sty === 'bianco' ? .06 : .1; g.fillStyle = O.sty === 'bianco' ? '#0b5cff' : '#fff'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(1080 * ((i * 37) % 100) / 100, 1920 * ((i * 61) % 100) / 100, 120 + i * 40, 0, 7); g.fill(); } g.globalAlpha = 1; }
    g.fillStyle = ink; g.textBaseline = 'alphabetic';
    // in alto: data e "allenamento completato"
    const d = new Date(l.done_at || Date.now());
    g.font = F(700, 36); g.globalAlpha = .85; g.fillText(d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase(), 80, 190); g.globalAlpha = 1;
    g.font = F(900, 92); g.fillText('ALLENAMENTO', 80, 300); g.fillText('COMPLETATO ✓', 80, 400);
    g.font = F(600, 52); const nl = wrap(g, l.name || '', 80, 490, 920, 62, 2);
    let y = 490 + nl * 62 + 50;
    // numeri grandi
    const big = [[S.sets, 'serie'], O.load && S.vol ? [S.vol >= 10000 ? (S.vol / 1000).toFixed(1).replace('.', ',') + ' t' : S.vol.toLocaleString('it-IT') + ' kg', 'sollevati'] : [S.reps, 'ripetizioni'], [S.ex.length, S.ex.length === 1 ? 'esercizio' : 'esercizi']];
    const bw = 300; big.forEach(([v, t], i) => { const x = 80 + i * (bw + 10); g.globalAlpha = O.sty === 'bianco' ? 1 : .16; g.fillStyle = O.sty === 'bianco' ? '#ffffff' : '#ffffff'; rr(g, x, y, bw, 190, 28); g.fill(); g.globalAlpha = 1;
      if (O.sty === 'bianco') { g.strokeStyle = '#d6e4f5'; g.lineWidth = 3; g.stroke(); } g.fillStyle = ink; g.font = F(900, String(v).length > 6 ? 58 : 76); g.fillText(String(v), x + 28, y + 105); g.font = F(600, 32); g.globalAlpha = .85; g.fillText(t, x + 28, y + 158); g.globalAlpha = 1; });
    y += 250;
    // esercizi
    g.font = F(800, 36); g.globalAlpha = .9; g.fillText('ESERCIZI', 80, y); g.globalAlpha = 1; y += 30;
    const L = S.ex.slice(0, O.sty === 'foto' ? 4 : 6);
    L.forEach(x => { y += 70; g.font = F(700, 40); const right = O.load && x.best && x.best.kg ? `${String(x.best.kg).replace('.', ',')} kg × ${x.best.r}` : `${x.sets} × ${x.best ? x.best.r : ''}`;
      g.font = F(800, 40); const rw = g.measureText(right).width; g.fillText(right, 1000 - rw, y); g.font = F(600, 40); wrap(g, x.n, 80, y, 900 - rw - 40, 46, 1);
      g.globalAlpha = .25; g.fillRect(80, y + 24, 920, 2); g.globalAlpha = 1; });
    if (S.ex.length > L.length) { y += 64; g.font = F(600, 34); g.globalAlpha = .8; g.fillText(`+ altri ${S.ex.length - L.length}`, 80, y); g.globalAlpha = 1; }
    // badge in basso
    let by = 1450; const feel = ['', '😫', '😕', '🙂', '💪', '🔥'][l.feeling || 0];
    const chips = [`${S.inMonth}° allenamento del mese`, S.wk > 1 ? `${S.wk} questa settimana` : '', feel ? feel + ' sensazione ' + l.feeling + '/5' : ''].filter(Boolean);
    g.font = F(700, 34); let cx = 80; chips.forEach(t => { const w = g.measureText(t).width + 48; if (cx + w > 1000) { cx = 80; by += 80; } g.globalAlpha = O.sty === 'bianco' ? 1 : .18; g.fillStyle = O.sty === 'bianco' ? '#0b5cff' : '#fff'; rr(g, cx, by, w, 64, 32); g.fill(); g.globalAlpha = 1; g.fillStyle = O.sty === 'bianco' ? '#fff' : ink; g.fillText(t, cx + 24, by + 44); g.fillStyle = ink; cx += w + 14; });
    // piede: atleta e coach
    const me = (dc().prof || {}).name || '';
    g.font = F(600, 34); g.globalAlpha = .85; let fy = 1700;
    if (O.me && me) { g.fillText(me, 80, fy); fy += 52; }
    g.globalAlpha = 1;
    if (O.coach && C.name) { g.font = F(800, 44); g.fillText('Coach ' + C.name, 80, fy + 10); fy += 60; if (C.url) { g.font = F(600, 32); g.globalAlpha = .85; g.fillText(C.url, 80, fy + 4); g.globalAlpha = 1; } }
    return c;
  }
  function open(l, logs) {
    const O = { sty: 'cristallo', load: true, coach: true, me: false, img: null };
    const o = document.createElement('div'); o.className = 'shrO'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Condividi allenamento');
    o.innerHTML = `<div class="shrB"><img alt="Anteprima della storia"><div class="c"><div><h2>Condividi l'allenamento</h2><p class="note" style="margin:0">Tocca Condividi e scegli Instagram → Storia, WhatsApp, Facebook o salva nella galleria. Da computer scarichi l'immagine.</p></div>
      <div><b style="font-size:14px">Stile</b><div class="shrS">${[['cristallo', 'Cristallo'], ['notte', 'Notte'], ['bianco', 'Bianco'], ['foto', 'La mia foto']].map(([k, t]) => `<button type="button" data-st="${k}" class="${k === O.sty ? 'on' : ''}">${t}</button>`).join('')}</div>
        <input type="file" accept="image/*" id="shrImg" hidden></div>
      <label class="o"><input type="checkbox" data-op="load" checked> Mostra carichi e kg sollevati</label>
      <label class="o"><input type="checkbox" data-op="coach" checked> Mostra il mio coach e il suo link</label>
      <label class="o"><input type="checkbox" data-op="me"> Mostra il mio nome</label>
      <div class="shrF"><button type="button" class="btn" data-a="share">Condividi</button>${window.NATIVE && NATIVE.inApp() ? '' : '<button type="button" class="btn ghost" data-a="dl">Scarica immagine</button>'}<button type="button" class="chip" data-a="x">Chiudi</button></div></div></div>`;
    document.body.appendChild(o);
    let cv = null; const img = o.querySelector('img');
    const paint = async () => { cv = await render(l, logs, O); img.src = cv.toDataURL('image/jpeg', .9); };
    paint();
    const blob = () => new Promise(r => cv.toBlob(r, 'image/jpeg', .92));
    const fname = `allenamento-${new Date(l.done_at || Date.now()).toISOString().slice(0, 10)}.jpg`;
    const award = () => { if (window.DCPOINTS) window.DCPOINTS.award('community', 'share' + l.id, 10); };
    o.addEventListener('click', async e => {
      if (e.target === o) return o.remove();
      const st = e.target.closest('[data-st]'); if (st) { if (st.dataset.st === 'foto' && !O.img) return o.querySelector('#shrImg').click(); O.sty = st.dataset.st; o.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('on', b === st)); return paint(); }
      const a = (e.target.closest('[data-a]') || {}).dataset?.a; if (!a) return;
      if (a === 'x') return o.remove();
      if (!cv) return;
      if (window.NATIVE && NATIVE.inApp()) { const r = await NATIVE.shareImage(cv.toDataURL('image/jpeg', .92), fname, 'Condividi l\'allenamento').catch(er => { toast('Non condiviso: ' + er.message); return 'err'; }); if (r === 'native') { award(); toast('Scegli Instagram, WhatsApp o dove vuoi: +10 punti'); } return; }
      const b = await blob(); const file = new File([b], fname, { type: 'image/jpeg' });
      if (a === 'share' && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Allenamento completato' }); award(); toast('Condiviso: +10 punti'); } catch (er) {} return; }
      const u = URL.createObjectURL(b), x = document.createElement('a'); x.href = u; x.download = fname; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
      award(); toast(a === 'share' ? 'Questo dispositivo non condivide direttamente: ho scaricato l\'immagine, caricala nella storia' : 'Immagine scaricata: +10 punti');
    });
    o.addEventListener('change', e => {
      if (e.target.id === 'shrImg') { const f = e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { O.img = im; O.sty = 'foto'; o.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === 'foto')); paint(); }; im.src = URL.createObjectURL(f); return; }
      const k = e.target.dataset.op; if (k) { O[k] = e.target.checked; paint(); }
    });
  }
  function offer(l, logs) {
    document.querySelectorAll('.shrT').forEach(x => x.remove());
    const t = document.createElement('div'); t.className = 'shrT'; t.innerHTML = `<span>🏆</span><span style="flex:1"><b>Allenamento chiuso</b><small>Mettilo nelle storie e fai vedere il lavoro</small></span><button type="button" class="y">Condividi</button><button type="button" class="n" aria-label="Chiudi">×</button>`;
    document.body.appendChild(t); const k = setTimeout(() => t.remove(), 15000);
    t.querySelector('.y').onclick = () => { clearTimeout(k); t.remove(); open(l, logs); }; t.querySelector('.n').onclick = () => { clearTimeout(k); t.remove(); };
  }
  addEventListener('dc-auth', () => { coach = null; });
  window.SHARE = { open, offer, render, stats };
})();
