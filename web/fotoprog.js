/* Foto progressi: sezione dedicata (#foto) per professionista e cliente, finestrella in Dashboard.
   Professionista: tutte le foto dei suoi clienti (anche lo storico importato da Coach Plus, con la data originale),
   per cliente o per data, filtro vista (fronte/lato/retro), confronto prima/dopo, foto a schermo intero con frecce.
   Cliente: le sue foto per data, confronto, caricamento.
   Dati: progress_photos (client_id, pro_id, path nel bucket files, angle, taken_on, weight, seen_at).
   Apertura immediata: righe in localStorage (fp:<utente>) e link firmati in sessionStorage (55 minuti). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const ini = n => String(n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const fmtD = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '–';
  const fmtS = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: '2-digit' }) : '–';
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const ANG = ['fronte', 'lato_sinistro', 'lato_destro', 'lato', 'retro', 'posa'];
  const ANG_L = { fronte: 'Fronte', lato_sinistro: 'Lato sinistro', lato_destro: 'Lato destro', lato: 'Lato (da assegnare)', retro: 'Retro', posa: 'Posa', da_assegnare: 'Da assegnare' };
  const normAng = a => ANG.includes(a) ? a : 'da_assegnare';
  const angMatch = (p, f) => !f || f === 'tutte' || normAng(p.angle) === f || (f === 'da_assegnare' && p.angle === 'lato');
  const angL = a => ANG_L[normAng(a)] || 'Da assegnare';
  const angOrd = a => { const i = ANG.indexOf(normAng(a)); return i < 0 ? 9 : i; };
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };

  document.head.insertAdjacentHTML('beforeend', `<style>
.fpBar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 14px}
.fpBar :is(select,input){width:auto!important;flex:0 1 230px;border:1.5px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:inherit;font-size:15px;min-height:42px}
.fpSeg{display:inline-flex;border:1.5px solid var(--line);border-radius:999px;overflow:hidden}.fpSeg button{border:0;background:var(--bg);color:inherit;padding:8px 14px;font-weight:600;cursor:pointer;min-height:40px}
.fpSeg button.on{background:var(--blu);color:var(--tx-onacc,#fff)}
.fpC{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:0 0 12px;background:var(--bg)}
.fpH{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.fpH .av{width:42px;height:42px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:700;flex:none;overflow:hidden}
.fpH .g{flex:1 1 180px;min-width:0}.fpH b{display:block}.fpH small{color:var(--mut);font-size:13px}
.fpStrip{display:flex;gap:10px;overflow-x:auto;padding:10px 2px 4px;scroll-snap-type:x proximity}
.fpS{flex:none;scroll-snap-align:start;display:grid;gap:4px}.fpS .d{font-size:12px;color:var(--mut);font-weight:600;white-space:nowrap}
.fpS .ims{display:flex;gap:4px}
.fpI{position:relative;border:0;padding:0;background:var(--ice);border-radius:10px;overflow:hidden;cursor:zoom-in;width:92px;aspect-ratio:3/4;display:block}
.fpI img{width:100%;height:100%;object-fit:cover;display:block}.fpI .t{position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.55);color:#fff;font-size:10px;border-radius:6px;padding:0 5px}
.fpI .nw{position:absolute;top:4px;left:4px;background:var(--blu);color:var(--tx-onacc,#fff);font-size:10px;border-radius:999px;padding:0 6px}
.fpBig .fpI{width:130px}
.fpCmp{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;max-width:560px}.fpCmp figure{margin:0}.fpCmp .fpI{width:100%}
.fpCmp figcaption{font-size:13px;color:var(--mut);margin-top:4px}
.fpDay{margin:16px 0 4px;font-size:16px}.fpGrid{display:flex;flex-wrap:wrap;gap:8px}
.fpZ{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.9);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px}
.fpZ img{max-width:100%;max-height:calc(100% - 70px);border-radius:10px;object-fit:contain}
.fpZ p{color:#fff;margin:8px 0 0;font-size:15px;text-align:center}
.fpZ button{position:absolute;border:0;background:rgba(255,255,255,.15);color:#fff;border-radius:999px;width:46px;height:46px;font-size:22px;cursor:pointer}
.fpZ .x{top:14px;right:14px}.fpZ .pv{left:10px;top:50%}.fpZ .nx{right:10px;top:50%}
.fpW .fpStrip{padding-top:6px}.fpW .fpI{width:78px}
.fpW .fpWa{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
/* r189: in Dashboard una riga sola, niente striscia foto né tasti sparsi */
.fpBar1{display:flex;align-items:center;gap:8px;padding:8px 12px;margin:0 0 12px}
.fpBar1 .g{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fpBar1 .btn{flex:none;padding:6px 12px;font-size:13px}
.fpMenu{position:relative;flex:none}.fpMenu summary{list-style:none;cursor:pointer;border:1.5px solid var(--line);background:var(--bg);border-radius:99px;width:34px;height:34px;display:grid;place-items:center;font-weight:800}
.fpMenu summary::-webkit-details-marker{display:none}
.fpMenu .fpMi{position:absolute;right:0;top:40px;z-index:30;background:var(--bg);border:1.5px solid var(--line);border-radius:12px;padding:6px;box-shadow:0 14px 34px rgba(0,0,0,.22);min-width:210px}
.fpMenu .fpMi button{display:block;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;font-weight:600;padding:9px 10px;border-radius:8px;cursor:pointer}
.fpMenu .fpMi button:hover{background:var(--ice)}
.fpI.sel{outline:3px solid var(--blu);outline-offset:2px}.fpI.fpFocus{outline:4px solid var(--blu);outline-offset:3px;box-shadow:0 0 0 6px color-mix(in srgb,var(--blu) 25%,transparent)}.fpI .ck{position:absolute;top:4px;right:4px;width:26px;height:26px;box-shadow:0 1px 4px rgba(0,0,0,.35);border-radius:50%;background:rgba(255,255,255,.9);border:2px solid var(--blu);display:grid;place-items:center;font-size:13px;font-weight:800;color:var(--blu)}
.fpI.sel .ck{background:var(--blu);color:#fff}
body.fpSelOn #fpBox .fpI{cursor:pointer}
.fpSB{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + var(--sab,0px));z-index:70;width:max-content;background:var(--blk,#0b0d12);color:#fff;border-radius:16px;padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;box-shadow:0 8px 30px rgba(0,0,0,.3);max-width:calc(100vw - 24px)}
.fpSB span{font-weight:700;margin-right:4px}.fpSB button{border:0;border-radius:999px;padding:9px 14px;font-weight:700;cursor:pointer;min-height:40px;background:var(--blu);color:#fff}.fpSB button.g{background:rgba(255,255,255,.14)}.fpSB button:disabled{opacity:.4;cursor:default}
@media(min-width:901px){.fpSB{bottom:22px}}
@media(max-width:600px){.fpSB{width:calc(100vw - 24px);justify-content:center}.fpSB span{flex-basis:100%;text-align:center}.fpKh{gap:6px;padding:8px}.fpKh .b{min-width:36px;height:36px;padding:0 9px}.fpKh select{max-width:100%;flex:1 1 140px}.fpKh .sp{display:none}}
.fpK{position:fixed;inset:0;z-index:2147483000;background:#0b0d12;color:#fff;display:flex;flex-direction:column}
.fpKh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.12)}
.fpKh .fpSeg{border-color:rgba(255,255,255,.25)}.fpKh .fpSeg button{background:transparent;color:#fff}.fpKh .fpSeg button.on{background:var(--blu)}
.fpKh select{background:#1a1e27;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:7px 8px;min-height:40px;max-width:46vw;font-size:14px}
.fpKh .sp{flex:1}.fpKh .b{border:0;background:rgba(255,255,255,.14);color:#fff;border-radius:999px;min-width:40px;height:40px;padding:0 12px;font-size:16px;font-weight:700;cursor:pointer}
.fpKh label{display:flex;gap:6px;align-items:center;font-size:14px}
.fpKb{flex:1;min-height:0;padding:10px;overflow:auto}
.fpKg{display:grid;gap:10px;height:100%;min-height:300px}
.fpKp{position:relative;overflow:hidden;border-radius:12px;background:#1a1e27;touch-action:none;min-height:200px;display:flex;flex-direction:column}
.fpKp .vw{position:relative;flex:1;overflow:hidden;cursor:grab}.fpKp .vw:active{cursor:grabbing}
.fpKp img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:0 0;user-select:none;-webkit-user-drag:none;pointer-events:none}
.fpKp .cap{font-size:13px;padding:6px 8px;background:rgba(0,0,0,.5);text-align:center}
.fpKs{position:relative;height:100%;min-height:300px;max-width:min(900px,calc((100vh - 140px) * .75));margin:0 auto;border-radius:12px;overflow:hidden;background:#1a1e27;touch-action:none;cursor:ew-resize;user-select:none}
.fpKs .ly{position:absolute;inset:0;overflow:hidden}.fpKs img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:0 0;pointer-events:none;-webkit-user-drag:none}
.fpKs .ln{position:absolute;top:0;bottom:0;width:3px;background:#fff;transform:translateX(-1.5px);pointer-events:none;box-shadow:0 0 8px rgba(0,0,0,.6)}
.fpKs .hd{position:absolute;top:50%;width:46px;height:46px;border-radius:50%;background:rgba(255,255,255,.25);border:2px solid #fff;backdrop-filter:blur(4px);color:#fff;letter-spacing:-2px;font-size:13px!important;display:grid;place-items:center;transform:translate(-50%,-50%);font-weight:800;font-size:18px;pointer-events:none;box-shadow:0 2px 10px rgba(0,0,0,.5)}
.fpKs .tg{position:absolute;top:10px;background:rgba(0,0,0,.6);border-radius:8px;padding:3px 8px;font-size:13px;pointer-events:none}.fpKs .tg.l{left:10px}.fpKs .tg.r{right:10px}
.fpKn{font-size:13px;opacity:.75;padding:0 12px 10px;text-align:center}
.fpCmpA{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
@media(max-width:600px){.fpI{width:78px}.fpBig .fpI{width:104px}}
</style>`);

  /* ---------------- sezione e voce di menu ---------------- */
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13.5" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  function mount() {
    const main = document.querySelector('main') || (document.querySelector('.view') || {}).parentNode; if (!main) return;
    if (!$('v-foto')) main.insertAdjacentHTML('beforeend', '<section class="view" id="v-foto"><div id="fpBox"><h1>Foto progressi</h1><p class="sub">Entra con il tuo account per vedere le foto.</p></div></section>');
    [$('side'), $('tabs')].forEach(nav => {
      if (!nav || nav.querySelector('a[data-k="foto"]')) return;
      const a = document.createElement('a'); a.href = '#foto'; a.dataset.k = 'foto';
      a.innerHTML = ICON + (nav.id === 'tabs' ? '<span class="tabL">Foto</span>' : 'Foto progressi');
      // subito dopo Clienti (coach) o Progressi (cliente); coachapp ridispone comunque l'ordine
      const after = nav.querySelector('a[data-k="clienti"]') || nav.querySelector('a[data-k="progressi"]');
      after && after.nextSibling ? nav.insertBefore(a, after.nextSibling) : nav.appendChild(a);
    });
  }

  /* ---------------- dati ---------------- */
  let R = null, N = {}, A = {}, uid = null, loading = null;
  const ck = () => 'fp:' + ((dc().me || {}).id || '');
  function fromCache() {
    const me = dc().me; if (!me || uid === me.id && R) return;
    uid = me.id; R = null; N = {}; A = {};
    try { const c = JSON.parse(localStorage.getItem(ck()) || 'null'); if (c && c.r) { R = c.r; N = c.n || {}; A = c.a || {}; } } catch (e) {}
  }
  async function load() {
    if (loading) return loading;
    loading = (async () => {
      const { sb, me } = dc(); if (!sb || !me) return;
      const col = isPro() ? 'pro_id' : 'client_id'; let all = [];
      for (let from = 0; from < 20000; from += 1000) {
        const r = await sb.from('progress_photos').select('id,client_id,pro_id,path,angle,taken_on,weight,note,seen_at,created_at').eq(col, me.id).order('taken_on', { ascending: false }).order('id').range(from, from + 999);
        if (r.error) throw r.error; all = all.concat(r.data || []); if ((r.data || []).length < 1000) break;
      }
      const n = {}, a = {};
      if (isPro()) {
        const ids = [...new Set(all.map(p => p.client_id))];
        for (let i = 0; i < ids.length; i += 200) {
          const r = await sb.from('profiles').select('id,name,avatar_url').in('id', ids.slice(i, i + 200));
          (r.data || []).forEach(p => { n[p.id] = p.name || 'Cliente'; if (p.avatar_url) a[p.id] = p.avatar_url; });
        }
      }
      R = all; N = n; A = a; uid = me.id;
      try { localStorage.setItem(ck(), JSON.stringify({ r: R, n: N, a: A })); } catch (e) {}
    })().finally(() => { loading = null; });
    return loading;
  }
  // link firmati: un solo giro per tutte le foto mancanti, conservati 55 minuti
  let U = {}; try { U = JSON.parse(localStorage.getItem('fpU') || sessionStorage.getItem('fpU') || '{}'); for (const k in U) if (!(U[k] && U[k].e > Date.now())) delete U[k]; } catch (e) {} // indirizzi firmati validi 55 min: restano anche riaprendo l'app, così le foto compaiono subito
  const fresh = p => U[p] && U[p].e > Date.now();
  async function sign(paths) {
    const need = [...new Set(paths)].filter(p => p && !fresh(p)); if (!need.length) return;
    const { sb } = dc();
    for (let i = 0; i < need.length; i += 200) {
      const r = await sb.storage.from('files').createSignedUrls(need.slice(i, i + 200), 3600);
      (r.data || []).forEach(x => { if (x.signedUrl && x.path) U[x.path] = { u: x.signedUrl, e: Date.now() + 55 * 6e4 }; });
    }
    try { localStorage.setItem('fpU', JSON.stringify(U)); } catch (e) {}
  }
  const url = p => fresh(p) ? U[p].u : '';
  const nm = id => N[id] || 'Cliente';

  /* ---------------- pezzi di interfaccia ---------------- */
  let Z = []; // elenco foto per lo schermo intero
  let selOn = false, SEL = []; // scelta libera delle foto da confrontare (ordine = ordine di scelta)
  const img = (p, opt = {}) => `<button type="button" class="fpI${SEL.includes(String(p.id)) ? ' sel' : ''}" data-z="${p.id}" title="${esc(angL(p.angle))} · ${esc(fmtD(p.taken_on))}">${url(p.path) ? `<img src="${esc(url(p.path))}" alt="Foto ${esc(angL(p.angle))} del ${esc(fmtD(p.taken_on))}" loading="lazy" decoding="async">` : ''}${opt.tag !== false ? `<span class="t">${esc(angL(p.angle))}</span>` : ''}${isPro() && !p.seen_at ? '<span class="nw">nuova</span>' : ''}${opt.ck !== false ? `<span class="ck" role="checkbox" aria-checked="${SEL.includes(String(p.id))}" aria-label="Scegli per il confronto" title="Scegli per il confronto">${SEL.includes(String(p.id)) ? SEL.indexOf(String(p.id)) + 1 : ''}</span>` : ''}</button>`;
  const byDay = P => { const m = new Map(); P.slice().sort((a, b) => String(b.taken_on).localeCompare(String(a.taken_on))).forEach(p => { if (!m.has(p.taken_on)) m.set(p.taken_on, []); m.get(p.taken_on).push(p); }); m.forEach(L => L.sort((a, b) => angOrd(a.angle) - angOrd(b.angle))); return [...m.entries()]; };
  const wOf = L => (L.find(p => p.weight) || {}).weight;
  function compare(P, ang) {
    let Q = P.filter(p => angMatch(p, ang));
    if (!ang || ang === 'tutte') {
      const cats = ['fronte','lato_sinistro','lato_destro','retro','posa','lato','da_assegnare'];
      const good = cats.find(c => new Set(Q.filter(p => normAng(p.angle) === c).map(p => p.taken_on)).size >= 2);
      if (good) Q = Q.filter(p => normAng(p.angle) === good);
    }
    const days = [...new Set(Q.map(p => p.taken_on))].sort();
    if (days.length < 2) return '';
    const pick = d => Q.filter(p => p.taken_on === d).sort((a, b) => angOrd(a.angle) - angOrd(b.angle))[0];
    const a = pick(days[0]), b = pick(days[days.length - 1]);
    return `${a.angle !== b.angle ? '<p class="note">Attenzione: stai confrontando categorie diverse (' + esc(angL(a.angle)) + ' e ' + esc(angL(b.angle)) + ').</p>' : ''}<div class="fpCmp">${[[a, 'Prima'], [b, 'Ultima']].map(([p, l]) => `<figure>${img(p)}<figcaption><b>${l}</b> · ${esc(fmtD(p.taken_on))}${p.weight ? ' · ' + esc(p.weight) + ' kg' : ''}</figcaption></figure>`).join('')}</div><div class="fpCmpA"><button type="button" class="btn ghost" data-fk="slider" data-ids="${a.id},${b.id}">Slider prima/dopo</button><button type="button" class="btn ghost" data-fk="side" data-ids="${a.id},${b.id}">Affiancate con zoom</button><button type="button" class="btn ghost" data-fsel>Scegli le foto da confrontare</button></div><p class="note" style="margin:4px 0 0">Per confrontare foto qualsiasi tocca il cerchio in alto a destra di ogni foto (2, 3 o più), poi Slider o Affiancate.</p>`;
  }

  /* ---------------- vista professionista ---------------- */
  let vMode = 'cliente', vAng = 'tutte', vCli = '', vQ = '', open = new Set();
  try { const s = sessionStorage.getItem('fpC'); if (s) { vCli = s; sessionStorage.removeItem('fpC'); } } catch (e) {}
  function proHtml() {
    const P0 = R.filter(p => angMatch(p, vAng)); const angN = a => R.filter(p => angMatch(p, a)).length;
    const cl = [...new Set(R.map(p => p.client_id))].sort((a, b) => nm(a).localeCompare(nm(b), 'it'));
    const q = vQ.trim().toLowerCase();
    const P = P0.filter(p => (!vCli || p.client_id === vCli) && (!q || nm(p.client_id).toLowerCase().includes(q)));
    const head = `<h1>Foto progressi</h1><p class="sub">${R.length} ${R.length === 1 ? 'foto' : 'foto'} di ${cl.length} ${cl.length === 1 ? 'cliente' : 'clienti'}, con la data in cui sono state scattate. Ci sono anche quelle portate da Coach Plus.</p>
      <div class="fpBar"><span class="fpSeg" role="group" aria-label="Raggruppa"><button type="button" data-fm="cliente" class="${vMode === 'cliente' ? 'on' : ''}">Per cliente</button><button type="button" data-fm="data" class="${vMode === 'data' ? 'on' : ''}">Per data</button><button type="button" data-fm="categoria" class="${vMode === 'categoria' ? 'on' : ''}">Per categoria</button></span>
        <select data-fc aria-label="Cliente"><option value="">Tutti i clienti</option>${cl.map(c => `<option value="${c}" ${c === vCli ? 'selected' : ''}>${esc(nm(c))}</option>`).join('')}</select>
        <select data-fa aria-label="Vista">${['tutte', ...ANG, 'da_assegnare'].map(a => `<option value="${a}" ${a === vAng ? 'selected' : ''}>${a === 'tutte' ? 'Tutte le categorie (' + R.length + ')' : angL(a) + ' (' + angN(a) + ')'}</option>`).join('')}</select>
        ${vCli ? '' : `<input data-fq type="search" placeholder="Cerca cliente" value="${esc(vQ)}" aria-label="Cerca cliente">`}<button type="button" class="btn${selOn ? '' : ' ghost'}" data-fsel>${selOn ? 'Fine scelta' : 'Scegli foto da confrontare'}</button></div>`;
    if (!R.length) return head + '<p class="note">Nessuna foto ancora. I clienti le caricano dalla loro sezione Foto progressi o Progressi.</p>';
    if (!P.length) return head + '<p class="note">Nessuna foto con questi filtri.</p>';
    Z = P.slice();
    if (vMode === 'categoria') {
      return head + [...ANG, 'da_assegnare'].map(a => { const L = P.filter(p => angMatch(p, a)); if (!L.length) return ''; return `<h3 class="fpDay">${esc(angL(a))} <small class="note">(${L.length})</small></h3>` + byDay(L).map(([d, X]) => `<h4 class="fpDay" style="font-size:14px">${esc(fmtD(d))}</h4><div class="fpGrid fpBig">${X.map(p => `<div style="display:grid;gap:2px">${img(p)}<small class="note" style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(nm(p.client_id))}</small></div>`).join('')}</div>`).join(''); }).join('');
    }
    if (vMode === 'data') {
      return head + byDay(P).map(([d, L]) => `<h3 class="fpDay">${esc(fmtD(d))}</h3><div class="fpGrid fpBig">${L.sort((a, b) => nm(a.client_id).localeCompare(nm(b.client_id), 'it') || angOrd(a.angle) - angOrd(b.angle)).map(p => `<div style="display:grid;gap:2px">${img(p)}<small class="note" style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(nm(p.client_id))}</small></div>`).join('')}</div>`).join('');
    }
    const by = new Map(); P.forEach(p => { if (!by.has(p.client_id)) by.set(p.client_id, []); by.get(p.client_id).push(p); });
    const order = [...by.keys()].sort((a, b) => (by.get(b)[0].taken_on || '').localeCompare(by.get(a)[0].taken_on || '')); // chi ha la foto più recente in alto
    return head + order.map(cid => {
      const L = by.get(cid), D = byDay(L), first = D[D.length - 1][0], last = D[0][0], nw = L.filter(p => !p.seen_at).length, op = open.has(cid) || !!vCli;
      return `<div class="fpC" data-cid="${cid}"><div class="fpH"><span class="av" data-cid="${cid}">${A[cid] ? `<img src="${esc(A[cid])}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc(ini(nm(cid)))}</span>
        <div class="g"><b>${esc(nm(cid))}${nw ? ` <span class="cpTag">${nw} ${nw === 1 ? 'nuova' : 'nuove'}</span>` : ''}</b><small>${L.length} foto in ${D.length} ${D.length === 1 ? 'giorno' : 'giorni'} · dal ${esc(fmtD(first))} al ${esc(fmtD(last))}</small></div>
        <button type="button" class="btn ghost" data-fo="${cid}">${op ? 'Chiudi' : 'Confronta e vedi tutte'}</button><button type="button" class="chip" data-fx="${cid}">Scheda</button></div>
        ${op ? compare(L, vAng) + D.map(([d, X]) => `<h3 class="fpDay" style="font-size:15px">${esc(fmtD(d))}${wOf(X) ? ' · ' + esc(wOf(X)) + ' kg' : ''}</h3><div class="fpGrid fpBig">${X.map(p => img(p)).join('')}</div>`).join('')
          : `<div class="fpStrip">${D.map(([d, X]) => `<div class="fpS"><span class="d">${esc(fmtS(d))}${wOf(X) ? ' · ' + esc(wOf(X)) + ' kg' : ''}</span><span class="ims">${X.map(p => img(p, { tag: vAng === 'tutte' })).join('')}</span></div>`).join('')}</div>`}</div>`;
    }).join('');
  }
  // cosa serve firmare: solo ciò che va disegnato (le strisce chiuse mostrano comunque tutto lo storico del cliente)
  const visible = () => {
    if (isPro()) { const q = vQ.trim().toLowerCase(); return R.filter(p => angMatch(p, vAng) && (!vCli || p.client_id === vCli) && (!q || nm(p.client_id).toLowerCase().includes(q))); }
    return R.filter(p => angMatch(p, vAng));
  };

  /* ---------------- vista cliente ---------------- */
  function cliHtml() {
    const RR = R.filter(p => angMatch(p, vAng)); const D = byDay(RR); Z = RR.slice(); const angN = a => R.filter(p => angMatch(p, a)).length;
    return `<h1>Foto progressi</h1><p class="sub">${R.length ? `${R.length} foto dal ${esc(fmtD(D[D.length - 1][0]))}. ` : ''}Stessa luce, stessa posizione, ogni 2-4 settimane. Le vede solo il tuo coach.</p>
      <div class="fpBar"><span class="fpSeg" role="group" aria-label="Raggruppa"><button type="button" data-fm="data" class="${vMode !== 'categoria' ? 'on' : ''}">Per data</button><button type="button" data-fm="categoria" class="${vMode === 'categoria' ? 'on' : ''}">Per categoria</button></span><select data-fa aria-label="Filtro categoria">${['tutte', ...ANG, 'da_assegnare'].map(a => `<option value="${a}" ${a === vAng ? 'selected' : ''}>${a === 'tutte' ? 'Tutte le categorie (' + R.length + ')' : angL(a) + ' (' + angN(a) + ')'}</option>`).join('')}</select><select id="fpAng" aria-label="Categoria foto">${ANG.filter(a=>a!=='lato').map(a => `<option value="${a}" ${a === vAng ? 'selected' : ''}>${angL(a)}</option>`).join('')}</select><label>Giorno della foto <input type="date" id="fpDay" value="${iso(new Date())}" max="${iso(new Date())}"></label><input id="fpW" inputmode="decimal" placeholder="Peso, kg (facoltativo)" aria-label="Peso" style="max-width:220px">
        <label class="btn" for="fpFile">Carica foto</label><input type="file" id="fpFile" accept="image/*" multiple hidden><button type="button" class="btn${selOn ? '' : ' ghost'}" data-fsel>${selOn ? 'Fine scelta' : 'Scegli foto da confrontare'}</button><span class="note" id="fpSt"></span></div>
      ${RR.length ? compare(RR, vAng) + (vMode === 'categoria' ? [...ANG, 'da_assegnare'].map(a => { const L = RR.filter(p => angMatch(p, a)); if (!L.length) return ''; return `<h3 class="fpDay">${esc(angL(a))} <small class="note">(${L.length})</small></h3>` + byDay(L).map(([d, X]) => `<h4 class="fpDay" style="font-size:14px">${esc(fmtD(d))}${wOf(X) ? ' · ' + esc(wOf(X)) + ' kg' : ''}</h4><div class="fpGrid fpBig">${X.map(p => img(p)).join('')}</div>`).join(''); }).join('') : D.map(([d, X]) => `<h3 class="fpDay">${esc(fmtD(d))}${wOf(X) ? ' · ' + esc(wOf(X)) + ' kg' : ''}</h3><div class="fpGrid fpBig">${X.map(p => img(p)).join('')}</div>`).join('')) : '<p class="note">Nessuna foto in questa categoria. Carica fronte, lato sinistro, lato destro, retro o posa.</p>'}`;
  }
  function shrink(file) {
    return new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : ko(new Error('immagine non leggibile')), 'image/jpeg', .85); URL.revokeObjectURL(im.src); }; im.onerror = () => ko(new Error('immagine non leggibile')); im.src = URL.createObjectURL(file); });
  }
  async function upload(files) {
    const { sb, me, prof } = dc(); const st = $('fpSt'); if (!prof || !prof.pro_id) { st.textContent = 'Serve un coach collegato per caricare le foto.'; return; }
    let ok = 0;
    for (const f of files) {
      st.textContent = `Carico ${ok + 1} di ${files.length}…`;
      try {
        const blob = await shrink(f); const path = `${me.id}/${prof.pro_id}/progress/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
        const up = await sb.storage.from('files').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
        const w8 = parseFloat((($('fpW') || {}).value || '').replace(',', '.'));
        const day = ($('fpDay') || {}).value || iso(new Date()); if (day > iso(new Date())) { st.textContent = 'La data della foto non può essere nel futuro.'; return; } const r = await sb.from('progress_photos').insert({ client_id: me.id, pro_id: prof.pro_id, path, angle: $('fpAng').value, taken_on: day, weight: isFinite(w8) ? w8 : null }); if (r.error) throw r.error; ok++;
      } catch (er) { st.textContent = 'Non caricata: ' + (er.message || er); return; }
    }
    toast(ok === 1 ? 'Foto caricata' : ok + ' foto caricate'); vAng = ($('fpAng') || {}).value || 'tutte'; await load(); draw();
  }

  /* ---------------- disegno ---------------- */
  let seq = 0;
  async function draw() {
    const box = $('fpBox'); if (!box || location.hash.slice(1) !== 'foto') return;
    const { me } = dc(); if (!me) { box.innerHTML = '<h1>Foto progressi</h1><p class="sub">Entra con il tuo account per vedere le foto.</p>'; return; }
    const my = ++seq; fromCache();
    const put = () => { if (my !== seq) return; const y = scrollY; box.innerHTML = isPro() ? proHtml() : cliHtml(); scrollTo(0, y); };
    // disegno subito con gli indirizzi già noti, poi firmo quelli mancanti e ridisegno solo se ne sono arrivati di nuovi
    const paint = async () => { const ps = visible().map(p => p.path), miss = ps.some(p => p && !fresh(p)); put(); if (!miss) return; await sign(ps).catch(() => {}); put(); };
    if (R) await paint(); else box.innerHTML = '<h1>Foto progressi</h1><p class="sub">Carico le foto…</p>';
    const before = JSON.stringify(R);
    try { await load(); } catch (e) { if (!R || !R.length) box.innerHTML = `<h1>Foto progressi</h1><p class="note">Non riesco a caricare le foto (${esc(e.message || e)}). <button class="chip" type="button" data-fr>Riprova</button></p>`; return; }
    if (my === seq && JSON.stringify(R) !== before) await paint();
  }
  function route() {
    try { if (sessionStorage.getItem('fpSel')) { sessionStorage.removeItem('fpSel'); selOn = true; const c = sessionStorage.getItem('fpC'); if (c) { vCli = c; open.add(c); sessionStorage.removeItem('fpC'); } } } catch (e) {}
    if (location.hash.slice(1) !== 'foto') return;
    selBar();
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-foto'));
    document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === 'foto'));
    draw();
  }

  /* ---------------- schermo intero ---------------- */
  function zoom(id) {
    let i = Z.findIndex(p => String(p.id) === String(id)); if (i < 0) return;
    const o = document.createElement('div'); o.className = 'fpZ'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Foto a schermo intero'); document.body.appendChild(o);
    const show = async () => { const p = Z[i]; await sign([p.path]).catch(() => {});
      o.innerHTML = `<img src="${esc(url(p.path))}" alt="Foto ${esc(angL(p.angle))}"><p>${isPro() ? esc(nm(p.client_id)) + ' · ' : ''}${esc(angL(p.angle))} · foto del ${esc(fmtD(p.taken_on))}${p.created_at && String(p.created_at).slice(0,10) !== p.taken_on ? ' · caricata il ' + esc(fmtD(String(p.created_at).slice(0,10))) : ''}${p.weight ? ' · ' + esc(p.weight) + ' kg' : ''} <span style="opacity:.6">(${i + 1}/${Z.length})</span></p>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px"><select data-fp-edit-ang aria-label="Categoria">${[...ANG, ...(ANG.includes(p.angle) ? [] : [p.angle || 'da_assegnare'])].map(a=>`<option value="${esc(a)}" ${a===p.angle?'selected':''}>${angL(a)}</option>`).join('')}</select><input type="date" data-fp-edit-day value="${esc(p.taken_on)}" max="${iso(new Date())}" aria-label="Giorno della foto"><input data-fp-edit-w inputmode="decimal" placeholder="Peso kg" value="${p.weight||''}" style="width:90px"><button type="button" data-fp-save style="position:static;width:auto;height:40px;padding:0 14px;font-size:14px">Salva categoria/data</button></div>
        <button type="button" class="x" data-zx aria-label="Chiudi">×</button>${i > 0 ? '<button type="button" class="pv" data-zp aria-label="Precedente">‹</button>' : ''}${i < Z.length - 1 ? '<button type="button" class="nx" data-zn aria-label="Successiva">›</button>' : ''}`; };
    const close = () => { o.remove(); removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft' && i > 0) { i--; show(); } else if (e.key === 'ArrowRight' && i < Z.length - 1) { i++; show(); } };
    o.addEventListener('click', async e => { if (e.target.closest('[data-fp-save]')) { const p = Z[i], day = o.querySelector('[data-fp-edit-day]').value; if (!day || day > iso(new Date())) { toast('Data foto non valida'); return; } const w = parseFloat(String(o.querySelector('[data-fp-edit-w]').value||'').replace(',', '.')); const upd = { angle: o.querySelector('[data-fp-edit-ang]').value, taken_on: day, weight: isFinite(w) ? w : null }; const r = await dc().sb.from('progress_photos').update(upd).eq('id', p.id).select('id,angle,taken_on,weight').single(); if (r.error || !r.data) { toast('Non salvato: ' + ((r.error && r.error.message) || 'nessuna riga aggiornata')); return; } Object.assign(p, r.data); const rr = (R || []).find(x => String(x.id) === String(p.id)); if (rr) Object.assign(rr, r.data); try { localStorage.setItem(ck(), JSON.stringify({ r: R, n: N, a: A })); } catch (x) {} toast('Foto aggiornata'); show(); draw(); return; } if (e.target.closest('[data-zp]')) { i--; show(); } else if (e.target.closest('[data-zn]')) { i++; show(); } else if (e.target === o || e.target.closest('[data-zx]')) close(); });
    addEventListener('keydown', key); show();
  }

  /* ---------------- azioni ---------------- */
  document.addEventListener('click', e => {
    const zc = e.target.closest('#fpBox .fpI[data-z] .ck'); if (zc) { if (!selOn) selOn = true; toggleSel(zc.closest('.fpI').dataset.z); return; } // il cerchietto sceglie la foto, il resto la apre
    const zs = e.target.closest('#fpBox .fpI[data-z]'); if (zs && selOn) { toggleSel(zs.dataset.z); return; }
    const kb = e.target.closest('#fpBox [data-fk]'); if (kb) { compareOpen(kb.dataset.ids.split(','), kb.dataset.fk); return; }
    if (e.target.closest('#fpBox [data-fsel]')) { selOn = !selOn; if (!selOn) SEL = []; selBar(); draw(); return; }
    const z = e.target.closest('.fpI[data-z]'); if (z && (z.closest('#fpBox') || z.closest('.fpW'))) {
      // si scorre nell'ordine in cui le foto sono sulla pagina (ogni foto una volta sola)
      const ids = [...new Set([...z.closest('#fpBox, .fpW').querySelectorAll('.fpI[data-z]')].map(x => x.dataset.z))];
      Z = ids.map(i => (R || []).find(p => String(p.id) === i)).filter(Boolean); zoom(z.dataset.z); markSeen(z.dataset.z); return; }
    if (!e.target.closest('#fpBox, .fpW')) return;
    const b = e.target.closest('[data-fm],[data-fo],[data-fx],[data-fr],[data-fw],[data-ftop]'); if (!b) return;
    if (b.dataset.fm) { vMode = b.dataset.fm; draw(); }
    else if (b.dataset.fo) { const c = b.dataset.fo; if (vCli === c) { vCli = ''; open.delete(c); } else open.has(c) ? open.delete(c) : open.add(c); draw(); }
    else if (b.dataset.fx) { location.hash = '#clienti'; setTimeout(() => { const t = document.querySelector(`[data-c="${b.dataset.fx}"]`); if (t) t.click(); }, 400); }
    else if (b.dataset.fw !== undefined) { if (b.dataset.fw) { vCli = b.dataset.fw; open.add(b.dataset.fw); } location.hash = '#foto'; }
    else if (b.dataset.ftop !== undefined) { const L = window.LAYOUT; if (L && L.first) { const on = !L.isFirst('dash', 'foto'); L.first('dash', 'foto', on); toast(on ? 'Foto progressi ora è la prima cosa della Dashboard' : 'Foto progressi torna al suo posto'); paintDash(); } }
    else if (b.dataset.fr !== undefined) draw();
  });
  document.addEventListener('change', e => {
    if (!e.target.closest('#fpBox')) return;
    if (e.target.matches('[data-fc]')) { vCli = e.target.value; draw(); }
    else if (e.target.matches('[data-fa]')) { vAng = e.target.value; draw(); }
    else if (e.target.id === 'fpFile') { const f = [...e.target.files]; if (f.length) upload(f); }
  });
  let qT = 0;
  document.addEventListener('input', e => { if (!e.target.matches('#fpBox [data-fq]')) return; vQ = e.target.value; clearTimeout(qT); qT = setTimeout(() => { draw().then(() => { const i = document.querySelector('#fpBox [data-fq]'); if (i) { i.focus(); i.setSelectionRange(vQ.length, vQ.length); } }); }, 250); });
  async function markSeen(id) {
    if (!isPro() || !R) return; const p = R.find(x => String(x.id) === String(id)); if (!p || p.seen_at) return;
    const L = R.filter(x => x.client_id === p.client_id && !x.seen_at).map(x => x.id); const t = new Date().toISOString();
    const r = await dc().sb.from('progress_photos').update({ seen_at: t }).in('id', L); if (r.error) return;
    R.forEach(x => { if (L.includes(x.id)) x.seen_at = t; }); try { localStorage.setItem(ck(), JSON.stringify({ r: R, n: N, a: A })); } catch (e) {}
  }

  /* ---------------- finestrella in Dashboard ---------------- */
  let dashEl = null;
  async function paintDash() {
    const el = dashEl; if (!el || !el.isConnected) return;
    const L = R || [], top = window.LAYOUT && window.LAYOUT.isFirst ? window.LAYOUT.isFirst('dash', 'foto') : false;
    const days = []; const seen = new Set();
    for (const p of L) { const k = p.client_id + '|' + p.taken_on; if (seen.has(k)) continue; seen.add(k); days.push(L.filter(x => x.client_id === p.client_id && x.taken_on === p.taken_on).sort((a, b) => angOrd(a.angle) - angOrd(b.angle))); if (days.length >= 8) break; }
    const dps = days.map(d => d[0].path); if (dps.some(p => p && !fresh(p))) { if (!paintDash.wait && Date.now() - (paintDash.at || 0) > 30000) { paintDash.wait = 1; paintDash.at = Date.now(); sign(dps).catch(() => {}).then(() => { paintDash.wait = 0; if (el.isConnected) paintDash(); }); } }
    if (!el.isConnected) return;
    const nw = L.filter(p => !p.seen_at), nwC = [...new Set(nw.map(p => p.client_id))];
    el.innerHTML = `<div class="c fpW fpBar1"><span class="g"><b>Foto progressi</b> <small>${L.length ? `${L.length} foto di ${new Set(L.map(p => p.client_id)).size} clienti${nw.length ? ` · <b style="color:var(--blu)">${nw.length} nuove</b> (${nwC.slice(0, 3).map(c => esc(nm(c))).join(', ')}${nwC.length > 3 ? '…' : ''})` : ''}` : 'Nessuna foto ancora'}</small></span><button type="button" class="btn" data-fw="">Apri</button><details class="fpMenu"><summary aria-label="Altre azioni foto progressi" title="Altre azioni">⋯</summary><div class="fpMi"><button type="button" data-ftop>${top ? 'Togli dalla cima della Dashboard' : 'Metti come prima cosa in Dashboard'}</button></div></details></div>`;
  }
  async function dash(el) {
    if (!el || !isPro()) return; dashEl = el; fromCache();
    if (R) paintDash(); else el.innerHTML = '<div class="c fpW fpBar1"><span class="g"><b>Foto progressi</b> <small>Carico…</small></span></div>';
    const before = JSON.stringify(R);
    try { await load(); } catch (e) { return; }
    if (JSON.stringify(R) !== before || !el.querySelector('.fpBar1')) paintDash();
  }


  /* ---------------- confronto libero: 2, 3 o più foto, affiancate con zoom o slider prima/dopo ---------------- */
  const byId = id => (R || []).find(p => String(p.id) === String(id));
  function toggleSel(id) {
    id = String(id); const i = SEL.indexOf(id); if (i >= 0) SEL.splice(i, 1); else SEL.push(id);
    document.querySelectorAll('#fpBox .fpI[data-z]').forEach(b => { const k = SEL.indexOf(b.dataset.z), ck = b.querySelector('.ck'); b.classList.toggle('sel', k >= 0); if (ck) ck.textContent = k >= 0 ? k + 1 : ''; });
    selBar();
  }
  function selBar() {
    document.body.classList.toggle('fpSelOn', selOn && location.hash.slice(1) === 'foto');
    let b = document.querySelector('.fpSB');
    if (!(selOn || SEL.length) || location.hash.slice(1) !== 'foto') { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'fpSB'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Confronto foto'); document.body.appendChild(b);
      b.addEventListener('click', async e => { const x = e.target.closest('button'); if (!x) return;
        if (x.dataset.k === 'esc') { selOn = false; SEL = []; selBar(); draw(); }
        else if (x.dataset.k === 'clr') { SEL.slice().forEach(toggleSel); }
        else if (x.dataset.k === 'assign') { const sel = b.querySelector('[data-fp-assign]'); const angle = sel && sel.value; if (!angle || !SEL.length) return; x.disabled = true;
          const ids = SEL.map(Number).filter(Boolean);
          const r = await dc().sb.from('progress_photos').update({ angle }).in('id', ids).select('id,angle');
          if (r.error || !(r.data || []).length) { x.disabled = false; toast('Categoria non assegnata: ' + ((r.error && r.error.message) || 'nessuna riga aggiornata')); return; }
          const done = new Map(r.data.map(z => [String(z.id), z.angle])); (R || []).forEach(z => { if (done.has(String(z.id))) z.angle = done.get(String(z.id)); });
          try { localStorage.setItem(ck(), JSON.stringify({ r: R, n: N, a: A })); } catch (err) {}
          toast(done.size === 1 ? 'Categoria assegnata a 1 foto' : 'Categoria assegnata a ' + done.size + ' foto'); SEL = []; selOn = false; selBar(); draw(); }
        else compareOpen(SEL.slice(), x.dataset.k); }); }
    const n = SEL.length;
    b.innerHTML = `<span>${n ? n + (n === 1 ? ' foto scelta' : ' foto scelte') : 'Tocca le foto da confrontare o assegnare'}</span><button type="button" data-k="side" ${n < 2 ? 'disabled' : ''}>Affiancate</button><button type="button" data-k="slider" ${n < 2 ? 'disabled' : ''}>Slider</button>${n ? `<select data-fp-assign aria-label="Categoria da assegnare" style="min-height:40px;border-radius:10px">${ANG.filter(a => a !== 'lato').map(a => `<option value="${a}">${angL(a)}</option>`).join('')}</select><button type="button" data-k="assign">Assegna categoria</button><button type="button" class="g" data-k="clr">Svuota</button>` : ''}<button type="button" class="g" data-k="esc">Chiudi</button>`;
  }
  addEventListener('hashchange', selBar);
  const capOf = p => `${isPro() ? esc(nm(p.client_id)) + ' · ' : ''}${esc(angL(p.angle))} · ${esc(fmtD(p.taken_on))}${p.weight ? ' · ' + esc(p.weight) + ' kg' : ''}`;
  const optOf = (p, i) => `${i + 1}. ${isPro() ? nm(p.client_id).split(' ')[0] + ' · ' : ''}${angL(p.angle)} · ${fmtS(p.taken_on)}`;
  /* zoom e spostamento: rotella, pizzico a due dita, trascinamento, doppio clic/tocco */
  function zoomer(view, imgs, onChange) {
    const st = { s: 1, x: 0, y: 0 }; const pts = new Map(); let last = null, pinch = null, tap = 0;
    const clamp = () => { st.s = Math.min(8, Math.max(1, st.s)); const w = view.clientWidth, h = view.clientHeight; st.x = Math.min(0, Math.max(w - w * st.s, st.x)); st.y = Math.min(0, Math.max(h - h * st.s, st.y)); };
    const apply = (silent) => { clamp(); imgs().forEach(im => im.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.s})`); if (!silent && onChange) onChange(st); };
    const zoomAt = (f, cx, cy) => { const r = view.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, ns = Math.min(8, Math.max(1, st.s * f)); st.x = px - (px - st.x) * ns / st.s; st.y = py - (py - st.y) * ns / st.s; st.s = ns; apply(); };
    view.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = { x: e.clientX, y: e.clientY };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: st.s }; }
      const now = Date.now(); if (pts.size === 1 && now - tap < 300) { if (st.s > 1.05) { st.s = 1; st.x = 0; st.y = 0; apply(); } else zoomAt(2.5, e.clientX, e.clientY); } tap = now; });
    view.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoomAt((pinch.s * d / pinch.d) / st.s, (a.x + b.x) / 2, (a.y + b.y) / 2); }
      else if (pts.size === 1 && last && st.s > 1) { st.x += e.clientX - last.x; st.y += e.clientY - last.y; apply(); }
      last = { x: e.clientX, y: e.clientY }; });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; last = pts.size ? [...pts.values()][0] : null; };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    return { st, apply, set: o => { Object.assign(st, o); apply(true); }, by: f => { const r = view.getBoundingClientRect(); zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); }, reset: () => { st.s = 1; st.x = 0; st.y = 0; apply(); } };
  }
  async function compareOpen(ids, mode) {
    const P = ids.map(byId).filter(Boolean); if (P.length < 2) { toast('Scegli almeno 2 foto'); return; }
    await sign(P.map(p => p.path)).catch(() => {});
    P.forEach(p => markSeen(p.id));
    const o = document.createElement('div'); o.className = 'fpK'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Confronto foto'); document.body.appendChild(o);
    let L = 0, Rr = P.length - 1, pos = 50, sync = true, zs = [];
    const close = () => { o.remove(); removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); else if (mode === 'slider' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { pos = Math.min(100, Math.max(0, pos + (e.key === 'ArrowLeft' ? -5 : 5))); place(); } };
    addEventListener('keydown', key);
    let place = () => {};
    const paint = () => {
      zs = [];
      const head = `<div class="fpKh"><span class="fpSeg" role="group" aria-label="Modo"><button type="button" data-m="side" class="${mode === 'side' ? 'on' : ''}">Affiancate</button><button type="button" data-m="slider" class="${mode === 'slider' ? 'on' : ''}">Slider</button></span>
        ${mode === 'slider' && P.length > 2 ? `<select data-s="l" aria-label="Foto a sinistra">${P.map((p, i) => `<option value="${i}" ${i === L ? 'selected' : ''}>${esc(optOf(p, i))}</option>`).join('')}</select><select data-s="r" aria-label="Foto a destra">${P.map((p, i) => `<option value="${i}" ${i === Rr ? 'selected' : ''}>${esc(optOf(p, i))}</option>`).join('')}</select>` : ''}
        ${mode === 'side' ? `<label><input type="checkbox" data-sync ${sync ? 'checked' : ''}> Zoom insieme</label>` : ''}
        <span class="sp"></span><button type="button" class="b" data-z="out" aria-label="Riduci">−</button><button type="button" class="b" data-z="in" aria-label="Ingrandisci">+</button><button type="button" class="b" data-z="0">1:1</button><button type="button" class="b" data-x aria-label="Chiudi">×</button></div>`;
      if (mode === 'side') {
        const n = P.length, cols = innerWidth < 700 ? Math.min(n, 2) : Math.min(n, n === 4 ? 2 : 3), rows = Math.ceil(n / cols);
        o.innerHTML = head + `<div class="fpKb"><div class="fpKg" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},minmax(${innerWidth < 700 ? 240 : 280}px,1fr))">${P.map(p => `<div class="fpKp"><div class="vw"><img src="${esc(url(p.path))}" alt="Foto ${esc(angL(p.angle))}" draggable="false"></div><div class="cap">${capOf(p)}</div></div>`).join('')}</div></div><p class="fpKn">Rotella o due dita per ingrandire, trascina per spostarti, doppio tocco per ingrandire o tornare indietro.</p>`;
        o.querySelectorAll('.fpKp .vw').forEach((v, i) => { const z = zoomer(v, () => [v.querySelector('img')], st => { if (sync) zs.forEach((q, j) => { if (j !== i) q.set({ s: st.s, x: st.x * q.w / v.clientWidth, y: st.y * q.h / v.clientHeight }); }); }); z.w = v.clientWidth; z.h = v.clientHeight; zs.push(z); });
      } else {
        const a = P[L], b = P[Rr];
        o.innerHTML = head + `<div class="fpKb"><div class="fpKs" tabindex="0" aria-label="Slider: trascina a destra e a sinistra"><div class="ly"><img src="${esc(url(b.path))}" alt="Destra" draggable="false"></div><div class="ly" data-top><img src="${esc(url(a.path))}" alt="Sinistra" draggable="false"></div><span class="tg l">${capOf(a)}</span><span class="tg r">${capOf(b)}</span><span class="ln"></span><span class="hd" aria-hidden="true">◀▶</span></div></div><p class="fpKn">Trascina con il dito o con il mouse a destra e a sinistra. Rotella o due dita per ingrandire, frecce della tastiera per spostare la linea.</p>`;
        const box = o.querySelector('.fpKs'), top = box.querySelector('[data-top]'), ln = box.querySelector('.ln'), hd = box.querySelector('.hd');
        place = () => { top.style.clipPath = `inset(0 ${100 - pos}% 0 0)`; ln.style.left = pos + '%'; hd.style.left = pos + '%'; };
        place();
        // un dito: sposta la linea; due dita o rotella: zoom uguale sulle due foto
        const z = zoomer(box, () => [...box.querySelectorAll('img')]); zs.push(z);
        let drag = false, nP = 0;
        box.addEventListener('pointerdown', e => { nP++; if (nP === 1) { drag = true; move(e); } else drag = false; }, true);
        const move = e => { if (!drag) return; const r = box.getBoundingClientRect(); pos = Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)); place(); };
        box.addEventListener('pointermove', e => { if (drag && nP === 1) { e.stopImmediatePropagation(); move(e); } }, true);
        const end = () => { nP = Math.max(0, nP - 1); if (!nP) drag = false; };
        box.addEventListener('pointerup', end, true); box.addEventListener('pointercancel', end, true);
      }
    };
    o.addEventListener('click', e => {
      if (e.target.closest('[data-x]')) return close();
      const m = e.target.closest('[data-m]'); if (m) { mode = m.dataset.m; paint(); return; }
      const zb = e.target.closest('[data-z]'); if (zb) { zs.forEach((z, i) => { if (mode === 'side' && !sync && i) return; zb.dataset.z === '0' ? z.reset() : z.by(zb.dataset.z === 'in' ? 1.4 : 1 / 1.4); }); return; }
    });
    o.addEventListener('change', e => { if (e.target.matches('[data-sync]')) sync = e.target.checked; else if (e.target.dataset.s === 'l') { L = +e.target.value; paint(); } else if (e.target.dataset.s === 'r') { Rr = +e.target.value; paint(); } });
    paint();
  }
  addEventListener('hashchange', route);
  addEventListener('dc-auth', () => { R = null; uid = null; vMode = 'cliente'; vAng = 'tutte'; vCli = ''; vQ = ''; open.clear(); selOn = false; SEL = []; mount(); route(); });
  mount(); route();
  async function focus(cid, photoId) { // r256: push foto -> solo quel cliente, sezione aperta, foto esatta evidenziata
    if (isPro() && cid) { vCli = cid; open.add(cid); }
    vMode = 'cliente'; vAng = 'tutte'; vQ = ''; selOn = false; SEL = [];
    if (location.hash.slice(1) !== 'foto') location.hash = '#foto';
    R = null; await draw();
    for (let i = 0; i < 40; i++) {
      const el = photoId ? document.querySelector(`#fpBox .fpI[data-z="${CSS.escape(String(photoId))}"]`) : document.querySelector('#fpBox .fpC');
      if (el) { el.classList.add('fpFocus'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => el.classList.remove('fpFocus'), 6000); if (photoId) markSeen(photoId); return true; }
      await new Promise(r => setTimeout(r, 200));
    }
    return false;
  }
  window.FOTOPROG = { dash, compare: compareOpen, focus, reload: () => { R = null; return draw(); } };
})();
