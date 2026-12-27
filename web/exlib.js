/* Libreria esercizi del coach: categorie e sottocategorie modificabili, ricerca con filtri,
   link con anteprima (immagine + titolo), video in più, import da una cartella Google Drive.
   Usata da train.js: EXLIB.mount (tab Esercizi), EXLIB.pick (scegli esercizio nella scheda), EXLIB.media (vista cliente). */
(() => {
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const toast = m => { const t = document.getElementById('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m && m[1]; };
const urlOf = u => { let s = String(typeof u === 'string' ? u : (u && (u.url || u.href || (typeof u.link === 'string' ? u.link : ''))) || '').trim().replace(/^["']|["']$/g, ''); if (s.startsWith('//')) s = 'https:' + s; else if (/^(www\.|drive\.google\.|docs\.google\.|youtube\.|youtu\.be\/|m\.youtube\.)/i.test(s)) s = 'https://' + s; return s; };
const drId = u => { const s = urlOf(u); const m = s.match(/(?:drive|docs)\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/) || s.match(/drive\.usercontent\.google\.com\/download\?id=([\w-]{20,})/) || s.match(/\/v\/([\w-]{20,})(?:[?#]|$)/) || s.match(/(?:^|\/)file\/d\/([\w-]{20,})/) || (/google\.com/.test(s) && s.match(/[?&]id=([\w-]{20,})/)); return m ? m[1] : null; };
const safe = n => String(n || 'file').normalize('NFD').replace(/[^\w.\-]+/g, '_').slice(-80);

const st = document.createElement('style');
st.textContent = `
.xlLib{display:grid;grid-template-columns:270px 1fr;gap:16px;align-items:start}
.xl-side{border:1px solid var(--line);border-radius:16px;padding:10px;background:var(--bg);position:sticky;top:10px;max-height:calc(100vh - 40px);overflow:auto}
.xl-side h3{font-size:14px;margin:4px 6px 8px;display:flex;align-items:center;gap:6px}
.xl-side h3 span{flex:1}
.xl-node{display:flex;align-items:center;gap:2px;border-radius:10px}
.xl-node.on>.xl-nm{background:var(--blu);color:var(--tx-onacc,#fff)}
.xl-tw{width:26px;height:30px;border:0;background:none;cursor:pointer;color:var(--mut);font-size:12px;flex:none}
.xl-nm{flex:1;text-align:left;border:0;background:none;cursor:pointer;padding:6px 8px;border-radius:10px;color:inherit;font:inherit;font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.xl-nm:hover{background:var(--ice)}
.xl-nm small{opacity:.65;margin-left:4px}
.xl-mn{width:28px;height:30px;border:0;background:none;cursor:pointer;color:var(--mut);font-size:16px;flex:none;opacity:.5}
.xl-node:hover .xl-mn{opacity:1}
.xl-kids{margin-left:14px;border-left:1.5px solid var(--line);padding-left:4px}
.xl-drop{outline:2px dashed var(--blu)}
.xl-f{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 12px}
.xl-f select{min-height:40px;max-width:200px;font-size:14px}
.xl-f .chip.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.xl-crumb{font-size:13px;color:var(--mut);margin:-4px 0 8px}
.xl-crumb button{border:0;background:none;color:var(--blu);cursor:pointer;padding:0;font:inherit}
.xl-it{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--bg);cursor:pointer;text-align:left;color:inherit;width:100%}
.xl-it:hover{border-color:var(--blu)}
.xl-it .grow{flex:1;min-width:0}
.xl-it b{display:block}
.xl-it small{display:block;color:var(--mut);font-size:12.5px}
.xl-it .ic{width:40px;height:40px;border-radius:10px;background:var(--ice);display:grid;place-items:center;flex:none;font-size:18px}
.xl-it .ic.th{width:84px;height:56px;position:relative;overflow:hidden;padding:0;border:0;cursor:pointer;color:inherit}
.xl-it .ic.th img,.xl-it .ic.th video{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.xvV,.xvY,.xvY img,.xvY iframe,.xvD,.xvD img,.xvD video{width:100%;height:100%;object-fit:cover;display:block;border:0;pointer-events:none}.xvY,.xvD{position:relative}.xvY iframe,.xvD video{position:absolute;inset:0}
.xl-it .ic.th i{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:26px;height:26px;border-radius:50%;background:rgba(11,13,18,.62);color:var(--tx-onacc,#fff);font-style:normal;font-size:12px;display:grid;place-items:center;pointer-events:none}
.xl-pv{margin:-2px 0 8px;border:1px solid var(--line);border-top:0;border-radius:0 0 14px 14px;padding:8px;background:var(--bg)}
.xl-pv .tr-vid{margin:0}
.tr-ov #pQ{width:100%;box-sizing:border-box}
.xl-it input[type=checkbox]{width:22px;height:22px;flex:none}
.xl-tg{display:inline-block;background:var(--ice);color:var(--blu);border-radius:6px;padding:1px 6px;font-size:11px;font-weight:700;margin:2px 4px 0 0}
.xl-list{display:grid;gap:8px}
.xl-bulk{position:sticky;bottom:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--blk);color:var(--tx-onacc,#fff);border-radius:14px;padding:10px 12px;margin-top:10px;z-index:5}
.xl-bulk select{min-height:38px;max-width:260px}
.xl-lk{display:flex;gap:10px;align-items:stretch;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--bg);text-decoration:none;color:inherit;max-width:520px;margin:6px 0}
.xl-lk img{width:96px;height:96px;object-fit:contain;background:#fff;flex:none}
.xl-lk .ph{width:96px;height:96px;display:grid;place-items:center;background:var(--ice);font-size:28px;flex:none}
.xl-lk .tx{padding:8px 10px 8px 0;min-width:0;display:flex;flex-direction:column;justify-content:center}
.xl-lk .tx b{font-size:14px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.xl-lk .tx small{color:var(--mut);font-size:12px;margin-top:3px}
.xl-lkr{display:flex;gap:6px;align-items:center}
.xl-lkr .xl-lk{flex:1}
.xl-mob{display:none}
.xl-mur{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 64px 34px;gap:6px;align-items:center;margin:4px 0}
.xl-mur select,.xl-mur input[type=number]{min-height:38px;font-size:14px;min-width:0}
.xl-mur input[type=range]{width:100%;min-width:0}
.xl-muT{font-weight:700;margin-left:auto}.xl-muT.ko{color:var(--tx-err,#c62828)}
.xl-mub{margin:8px 0 0;display:grid;gap:4px}.xl-mub div{display:grid;grid-template-columns:minmax(0,150px) 1fr 40px;gap:8px;align-items:center;font-size:13px}.xl-mub i{display:block;height:8px;border-radius:4px;background:var(--blu)}.xl-mub span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tr-bx .tr-vid{position:relative;width:100%;max-width:520px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000;margin:8px 0}
.tr-bx .tr-vid iframe,.tr-bx .tr-vid video{position:absolute;inset:0;width:100%;height:100%;border:0}
.tr-bx .tr-fs{display:none}
.tr-vid.tr-vv{aspect-ratio:var(--ar,16/9)!important;width:min(100%,640px,calc(70vh * var(--arn,1.7778)))!important;max-width:min(100%,640px,calc(70vh * var(--arn,1.7778)))!important;margin-left:auto!important;margin-right:auto!important}.tr-vid.tr-vv video{object-fit:contain;background:#000}.tr-vid.tr-vv.fsx{width:100vw!important;max-width:none!important;aspect-ratio:auto!important}
@media(max-width:820px){.xlLib{grid-template-columns:1fr}.xl-side{position:static;max-height:none;display:none}.xlLib.tree .xl-side{display:block}.xl-mob{display:inline-flex}}
`;
document.head.appendChild(st);

let S = null; // contesto: { sb, me, getEX, setEX, overlay, signed, hydrate }
let CATS = [], catsFor = '';
const ui = { q: '', cat: null, f: { kind: '', muscle: '', pattern: '', equipment: '', level: '', video: false, link: false }, open: {}, sel: null, more: 0, tree: false };

async function loadCats(force) {
  if (!S) return CATS;
  if (!force && catsFor === S.me.id) return CATS;
  const r = await S.sb.from('exercise_cats').select('*').eq('pro_id', S.me.id).order('pos').order('name');
  CATS = r.error ? [] : r.data; catsFor = S.me.id; return CATS;
}
const kids = pid => CATS.filter(c => (c.parent_id || null) === (pid || null)).sort((a, b) => (a.pos - b.pos) || a.name.localeCompare(b.name));
const catById = id => CATS.find(c => +c.id === +id);
const subtree = id => { const s = new Set([+id]); let ch = true; while (ch) { ch = false; CATS.forEach(c => { if (c.parent_id && s.has(+c.parent_id) && !s.has(+c.id)) { s.add(+c.id); ch = true; } }); } return s; };
const pathOf = id => { const p = []; let c = catById(id), n = 0; while (c && n++ < 20) { p.unshift(c); c = catById(c.parent_id); } return p; };
const catOpts = (sel, skip) => { const out = []; const walk = (pid, d) => kids(pid).forEach(c => { if (skip && subtree(skip).has(+c.id)) return; out.push(`<option value="${c.id}" ${+sel === +c.id ? 'selected' : ''}>${'  '.repeat(d)}${d ? '└ ' : ''}${esc(c.name)}</option>`); walk(c.id, d + 1); }); walk(null, 0); return out.join(''); };
// "Schema motorio" dell'editor: le voci finali dell'albero categorie (es. Forza › Quadricipiti › Accosciata), raggruppate per Tipologia › Gruppo;
// chi non ha categorie (o un esercizio senza categoria) sceglie tra gli schemi standard e quelli già usati. Valore "p:Nome" = solo schema, senza categoria.
const schemaOpts = (E, EX) => {
  const leafs = []; const walk = (pid, path) => kids(pid).forEach(c => { const p = path.concat(c); if (!kids(c.id).length || +c.id === +E.cat_id) leafs.push(p); walk(c.id, p); }); walk(null, []);
  const groups = new Map(); leafs.forEach(p => { const g = p.slice(0, -1).map(c => c.name).join(' › ') || 'Generale'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p[p.length - 1]); });
  const own = [...groups].map(([g, cs]) => `<optgroup label="${esc(g)}">${cs.map(c => `<option value="${c.id}" ${+E.cat_id === +c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('');
  const pats = [...new Set(((window.MUSCLES && MUSCLES.PATTERNS) || []).concat((EX || []).map(x => x.pattern).filter(Boolean), E.pattern ? [E.pattern] : []))].sort((x, y) => x.localeCompare(y));
  const free = pats.map(n => `<option value="p:${esc(n)}" ${!E.cat_id && E.pattern === n ? 'selected' : ''}>${esc(n)}</option>`).join('');
  return `<option value="">— Nessuno</option>${own}${free ? `<optgroup label="${own ? 'Solo schema, senza categoria' : 'Schemi motori'}">${free}</optgroup>` : ''}`;
};
const muBars = e => (e.muscles || []).length ? `<div class="xl-mub" aria-label="Muscoli coinvolti">${e.muscles.map(x => `<div><span>${esc(x.m)}</span><i style="width:${Math.max(2, +x.p || 0)}%"></i><b>${+x.p || 0}%</b></div>`).join('')}</div>` : '';

const FIELDS = [['kind', 'Tipologia'], ['muscle', 'Gruppo muscolare'], ['pattern', 'Schema motorio'], ['equipment', 'Attrezzo'], ['level', 'Livello']];
const vals = (e, k) => k === 'equipment' ? String(e.equipment || '').split(',').map(s => s.trim()).filter(Boolean) : [String(e[k] || '').trim()].filter(Boolean);
function hay(e) { if (e._h && e._hv === e.updated_at + e.name + e.cat_id) return e._h; e._hv = e.updated_at + e.name + e.cat_id; return (e._h = SMART.prep([e.name, e.kind, e.muscle, e.pattern, e.equipment, e.level, (e.tags || []).join(' '), e.cat_id ? pathOf(e.cat_id).map(c => c.name).join(' ') : ''].join(' '))); }
function filter(EX, opt = {}) {
  const Q = SMART.qWords(ui.q), sc = new Map();
  const inCat = ui.cat ? subtree(ui.cat) : null;
  const L = EX.filter(e => {
    if (inCat && !(e.cat_id && inCat.has(+e.cat_id))) return false;
    if (ui.cat === 0 && e.cat_id) return false;
    for (const [k] of FIELDS) if (ui.f[k] && !vals(e, k).includes(ui.f[k])) return false;
    if (ui.f.video && !(e.video_url || e.video_path || (e.videos || []).some(Boolean))) return false;
    if (vOnly() && !ui.allV && window.EXVID.hidden(e, EX)) return false; // profilo con "solo esercizi con video": nascosti tutti quelli senza video
    if (ui.f.link && !(e.links || []).length) return false;
    if (Q.length) { const v = SMART.score(Q, hay(e), e.name); if (!v) return false; sc.set(e, v); }
    return true;
  });
  return Q.length ? L.map((e, i) => [sc.get(e), i, e]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(r => r[2]) : L;
}
const vOnly = () => !!(window.EXVID && EXVID.on());
// quanti esercizi senza video sono nascosti (solo profili con la regola attiva)
const hidN = EX => vOnly() ? EX.filter(e => EXVID.hidden(e, EX)).length : 0;
const hidTxt = EX => { const n = hidN(EX); return n ? ` <button type="button" class="chip" data-allv="1" title="Esercizi senza video: restano salvati, ma fuori dalla libreria">${ui.allV ? '🎬 Nascondi i ' + n + ' senza video' : '+ ' + n + ' senza video nascosti · Mostra'}</button>` : ''; };
function facets(EX) {
  const out = {};
  FIELDS.forEach(([k]) => { const m = {}; const keep = ui.f[k]; ui.f[k] = ''; filter(EX).forEach(e => vals(e, k).forEach(v => m[v] = (m[v] || 0) + 1)); ui.f[k] = keep; out[k] = Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])); });
  return out;
}
const countIn = (EX, id) => { const s = subtree(id); return EX.filter(e => e.cat_id && s.has(+e.cat_id)).length; };

/* ---------- vista "Esercizi" del coach ---------- */
async function mount(el, ctx) {
  S = ctx; await loadCats();
  draw(el);
}
function draw(el) {
  const EX = S.getEX();
  const VX = vOnly() && !ui.allV ? EX.filter(e => !EXVID.hidden(e)) : EX; // per i conteggi: solo quelli in libreria
  const L = filter(EX), F = facets(EX), lim = 150 + ui.more;
  const tree = pid => kids(pid).map(c => { const k = kids(c.id).length, open = ui.open[c.id]; return `<div><div class="xl-node ${+ui.cat === +c.id ? 'on' : ''}" data-dc="${c.id}"><button type="button" class="xl-tw" data-tw="${c.id}">${k ? (open ? '▾' : '▸') : ''}</button><button type="button" class="xl-nm" data-cat="${c.id}" title="${esc(c.name)}">${esc(c.name)}<small>${countIn(VX, c.id)}</small></button><button type="button" class="xl-mn" data-cm="${c.id}" aria-label="Opzioni categoria">⋯</button></div>${k && open ? `<div class="xl-kids">${tree(c.id)}</div>` : ''}</div>`; }).join('');
  const noCat = VX.filter(e => !e.cat_id).length;
  const crumb = ui.cat ? `<div class="xl-crumb"><button type="button" data-cat="">Tutte</button> › ${pathOf(ui.cat).map((c, i, a) => i < a.length - 1 ? `<button type="button" data-cat="${c.id}">${esc(c.name)}</button>` : `<b>${esc(c.name)}</b>`).join(' › ')}</div>` : '';
  const anyF = ui.q || Object.values(ui.f).some(Boolean) || ui.cat != null;
  el.innerHTML = `<div class="xlLib ${ui.tree ? 'tree' : ''}">
    <aside class="xl-side"><h3><span>Categorie</span><button type="button" class="chip" data-newcat="" title="Nuova categoria principale">+ Nuova</button></h3>
      <div class="xl-node ${ui.cat == null ? 'on' : ''}"><span class="xl-tw"></span><button type="button" class="xl-nm" data-cat="">Tutti gli esercizi<small>${VX.length}</small></button></div>
      ${tree(null) || '<p class="note" style="margin:6px">Nessuna categoria. Creane una (es. Forza › Pettorali › Spinta orizzontale) o importa la tua cartella Drive.</p>'}
      ${noCat ? `<div class="xl-node ${ui.cat === 0 ? 'on' : ''}" data-dc="0"><span class="xl-tw"></span><button type="button" class="xl-nm" data-cat="0">Senza categoria<small>${noCat}</small></button></div>` : ''}
      <p class="note" style="font-size:12px;margin:10px 6px 0">Trascina un esercizio o una categoria su un'altra categoria per spostarli.</p>
    </aside>
    <section>
      <div class="tr-top" style="margin-bottom:6px"><input type="search" id="xlQ" class="grow" placeholder="Cerca per nome, muscolo, attrezzo, categoria…" value="${esc(ui.q)}" style="max-width:420px">
        <button type="button" class="btn" id="xlNew">+ Nuovo esercizio</button>
        <button type="button" class="chip xl-mob" id="xlTree">${ui.tree ? 'Nascondi categorie' : 'Categorie'}</button>
        <button type="button" class="chip" id="xlImp">Importa da Google Drive</button>
        ${EX.length < 5 ? '<button type="button" class="chip" id="trBase">Importa 25 esercizi base</button>' : ''}
        <button type="button" class="chip" id="xlSel">${ui.sel ? 'Fine selezione' : 'Seleziona più esercizi'}</button></div>
      <div class="xl-f">${FIELDS.map(([k, lab]) => F[k].length || ui.f[k] ? `<select data-f="${k}"><option value="">${lab}: tutti</option>${F[k].map(([v, n]) => `<option value="${esc(v)}" ${ui.f[k] === v ? 'selected' : ''}>${esc(v)} (${n})</option>`).join('')}</select>` : '').join('')}
        <button type="button" class="chip ${ui.f.video ? 'on' : ''}" data-tg="video">🎬 Con video</button><button type="button" class="chip ${ui.f.link ? 'on' : ''}" data-tg="link">🔗 Con link</button>${anyF ? '<button type="button" class="chip" id="xlClr">Azzera filtri</button>' : ''}</div>
      ${crumb}<p class="note" style="margin:0 0 8px">${L.length} esercizi${L.length !== VX.length ? ' su ' + VX.length : ''}${hidTxt(EX)}</p>
      <div class="xl-list">${L.slice(0, lim).map(e => row(e)).join('') || '<p class="note">Nessun esercizio con questi filtri.</p>'}</div>
      ${L.length > lim ? `<div class="tr-row"><button type="button" class="chip" id="xlMore">Mostra altri ${Math.min(150, L.length - lim)}</button></div>` : ''}
      ${ui.sel ? `<div class="xl-bulk"><b>${ui.sel.size} selezionati</b><select id="xlMv"><option value="">Sposta in categoria…</option><option value="0">— Senza categoria</option>${catOpts()}</select><button type="button" class="chip" id="xlAll">Seleziona tutti i ${L.length}</button><button type="button" class="chip" id="xlDelS" style="color:var(--tx-err,#ffb4b4)">Elimina</button></div>` : ''}
    </section></div>`;
  const qi = el.querySelector('#xlQ');
  qi.oninput = () => { ui.q = qi.value; ui.more = 0; const p = qi.selectionStart; draw(el); const n = el.querySelector('#xlQ'); n.focus(); n.setSelectionRange(p, p); };
  el.onchange = async ev => {
    const f = ev.target.closest('[data-f]'); if (f) { ui.f[f.dataset.f] = f.value; ui.more = 0; return draw(el); }
    if (ev.target.id === 'xlMv' && ev.target.value !== '') { const to = +ev.target.value || null; const ids = [...ui.sel]; if (!ids.length) return; const r = await S.sb.from('exercises').update({ cat_id: to }).in('id', ids); if (r.error) return toast('Non spostati: ' + r.error.message); S.setEX(EX.map(e => ids.includes(+e.id) ? { ...e, cat_id: to } : e)); ui.sel = new Set(); toast(ids.length + ' esercizi spostati'); draw(el); }
    const ck = ev.target.closest('[data-ck]'); if (ck) { const id = +ck.dataset.ck; ck.checked ? ui.sel.add(id) : ui.sel.delete(id); const b = el.querySelector('.xl-bulk b'); if (b) b.textContent = ui.sel.size + ' selezionati'; }
  };
  el.onclick = async ev => {
    if (ev.target.closest('[data-allv]')) { ui.allV = !ui.allV; return draw(el); }
    const t = ev.target;
    if (t.closest('[data-ck]')) return;
    const c = t.closest('[data-cat]'); if (c) { ui.cat = c.dataset.cat === '' ? null : +c.dataset.cat; if (ui.cat) pathOf(ui.cat).forEach(x => ui.open[x.id] = true); ui.more = 0; return draw(el); }
    const tw = t.closest('[data-tw]'); if (tw) { ui.open[tw.dataset.tw] = !ui.open[tw.dataset.tw]; return draw(el); }
    const cm = t.closest('[data-cm]'); if (cm) return catMenu(el, +cm.dataset.cm);
    const nc = t.closest('[data-newcat]'); if (nc) return catEdit(el, null, nc.dataset.newcat ? +nc.dataset.newcat : null);
    const tg = t.closest('[data-tg]'); if (tg) { ui.f[tg.dataset.tg] = !ui.f[tg.dataset.tg]; return draw(el); }
    if (t.id === 'xlClr') { ui.q = ''; ui.cat = null; Object.keys(ui.f).forEach(k => ui.f[k] = typeof ui.f[k] === 'boolean' ? false : ''); return draw(el); }
    if (t.id === 'xlMore') { ui.more += 150; return draw(el); }
    if (t.id === 'xlTree') { ui.tree = !ui.tree; return draw(el); }
    if (t.id === 'xlSel') { ui.sel = ui.sel ? null : new Set(); return draw(el); }
    if (t.id === 'xlAll') { L.forEach(e => ui.sel.add(+e.id)); return draw(el); }
    if (t.id === 'xlDelS') { const ids = [...ui.sel]; if (!ids.length || !confirm(`Eliminare ${ids.length} esercizi? Spariscono anche dalle schede.`)) return; const r = await S.sb.from('exercises').delete().in('id', ids); if (r.error) return toast(r.error.message); S.setEX(EX.filter(e => !ids.includes(+e.id))); ui.sel = new Set(); return draw(el); }
    if (t.id === 'xlNew') return editor(el, null);
    if (t.id === 'xlImp') return importDrive(el);
    if (t.id === 'trBase') return S.base && S.base().then(() => draw(el));
    if (t.closest('.xl-pv')) return;
    const xv = t.closest('[data-xv]'); if (xv && !ui.sel) { const e = EX.find(x => +x.id === +xv.dataset.xv); if (e) return togglePv(el, xv.closest('.xl-it'), e); }
    const it = t.closest('[data-ex]'); if (it) { if (ui.sel) { const cb = it.querySelector('[data-ck]'); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); return; } return editor(el, EX.find(e => +e.id === +it.dataset.ex)); }
  };
  // trascina e rilascia: esercizi e categorie su una categoria
  signAll(el); live(el);
  el.querySelectorAll('[data-ex]').forEach(x => { x.draggable = true; x.ondragstart = e => e.dataTransfer.setData('text/plain', 'ex:' + x.dataset.ex); });
  el.querySelectorAll('[data-dc]').forEach(x => {
    if (+x.dataset.dc) { x.draggable = true; x.ondragstart = e => { e.stopPropagation(); e.dataTransfer.setData('text/plain', 'cat:' + x.dataset.dc); }; }
    x.ondragover = e => { e.preventDefault(); x.classList.add('xl-drop'); };
    x.ondragleave = () => x.classList.remove('xl-drop');
    x.ondrop = async e => {
      e.preventDefault(); x.classList.remove('xl-drop');
      const [k, id] = e.dataTransfer.getData('text/plain').split(':'); const to = +x.dataset.dc || null;
      if (k === 'ex') { const ids = ui.sel && ui.sel.has(+id) ? [...ui.sel] : [+id]; const r = await S.sb.from('exercises').update({ cat_id: to }).in('id', ids); if (r.error) return toast(r.error.message); S.setEX(S.getEX().map(e => ids.includes(+e.id) ? { ...e, cat_id: to } : e)); toast(ids.length > 1 ? ids.length + ' esercizi spostati' : 'Esercizio spostato'); }
      if (k === 'cat') { if (to && subtree(+id).has(to)) return toast('Non puoi spostarla dentro sé stessa'); const r = await S.sb.from('exercise_cats').update({ parent_id: to }).eq('id', +id); if (r.error) return toast(r.error.message); catById(id).parent_id = to; toast('Categoria spostata'); }
      draw(el);
    };
  });
}
/* miniatura cliccabile: immagine di partenza del video (YouTube/Drive) o primo fotogramma del video caricato; il tocco apre l'anteprima senza scegliere l'esercizio */
function thHtml(e) {
  const pv = prevHtml(e);
  if (pv) return `<span class="ic th" data-xv="${e.id}" role="button" tabindex="0" aria-label="Guarda il video di ${esc(e.name)}" title="Guarda il video">${pv}</span>`;
  const vid = e.video_url || e.video_path || (e.videos || []).length;
  return `<span class="ic">${vid ? '🎬' : '🏋️'}</span>`;
}
/* Anteprima video nel quadrato: video caricato = riproduzione muta in loop; YouTube = embed muto in loop caricato solo quando visibile;
   Drive/altri link = immagine di copertina (il lettore Drive non parte in automatico), il tocco apre il player. Senza video: '' (resta l'immagine/icona). */
function prevHtml(e, cls) {
  if (!e) return '';
  if (window.OMINO && OMINO.has(e)) return OMINO.html(e, false); // YouTube esterno -> mini video omino
  const c = cls || '';
  if (e.video_path) { const po = thumb(e); return `<video class="${c} xvV" muted loop playsinline preload="metadata" data-xsv="${esc(e.video_path)}"${po ? ` poster="${esc(po)}"` : ''} aria-hidden="true"></video>`; }
  const urls = [e.video_url, ...(e.videos || [])].map(urlOf).filter(Boolean);
  for (const u of urls) { const y = ytId(u); if (y) return `<span class="${c} xvY" data-yt="${y}" aria-hidden="true"><img src="https://i.ytimg.com/vi/${y}/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span>`; }
  for (const u of urls) { const d = drId(u); if (d) return `<span class="${c} xvD" data-dr="${d}" aria-hidden="true"><img src="https://drive.google.com/thumbnail?id=${d}&sz=w400" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"></span>`; }
  const im = thumb(e);
  if (im) return `<img class="${c}" src="${esc(im)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">${urls.length ? '<i>▶</i>' : ''}`;
  return '';
}
/* Riproduce solo le anteprime visibili (IntersectionObserver), pausa fuori schermo; max 4 embed YouTube e 2 video Drive insieme.
   Un osservatore globale aggancia anche le anteprime aggiunte dopo (schede, pannelli, overlay) senza dipendere da chi le disegna. */
let xvIO = null;
const ytOn = () => document.querySelectorAll('.xvY iframe').length;
const drOn = () => document.querySelectorAll('.xvD video').length;
const saveData = () => !!(navigator.connection && navigator.connection.saveData);
const drVis = new Set();
function drStart(el) {
  if (el.querySelector('video') || drOn() >= 4 || saveData() || !el.isConnected) return;
  const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'metadata'; v.setAttribute('aria-hidden', 'true'); v.setAttribute('muted', '');
  v.src = `/v/${el.dataset.dr}`;
  v.addEventListener('canplay', () => v.play().catch(() => {}), { once: true });
  v.addEventListener('error', () => { v.remove(); el.dataset.drErr = '1'; drFill(); }, { once: true });
  el.appendChild(v);
}
function drFill() { drVis.forEach(el => { if (!el.isConnected) { drVis.delete(el); return; } if (!el.dataset.drErr) drStart(el); }); }
function playV(el) {
  signAll(el.parentElement || el);
  const go = () => { if (el.dataset.xvOn) el.play().catch(() => {}); };
  if (el.src) { if (el.readyState >= 2) go(); else el.addEventListener('canplay', go, { once: true }); return; }
  const t = setInterval(() => { if (el.src) { clearInterval(t); el.addEventListener('canplay', go, { once: true }); el.load(); if (el.readyState >= 2) go(); } }, 250);
  setTimeout(() => clearInterval(t), 8000);
}
function live(root) {
  const scope = root && root.querySelectorAll ? root : document;
  if (!('IntersectionObserver' in window)) { scope.querySelectorAll('.xvV,video.xdv').forEach(v => { v.dataset.xvOn = '1'; if (!v.src && v.dataset.dsrc) v.src = v.dataset.dsrc; vfit(v); playV(v); }); return; }
  if (!xvIO) xvIO = new IntersectionObserver(es => es.forEach(en => {
    const el = en.target;
    if (el.classList.contains('xvV')) { if (en.isIntersecting) { el.dataset.xvOn = '1'; playV(el); } else { delete el.dataset.xvOn; el.pause(); } return; }
    if (el.classList.contains('xvY')) {
      if (en.isIntersecting && !el.querySelector('iframe') && ytOn() < 4) { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${el.dataset.yt}?autoplay=1&mute=1&loop=1&playlist=${el.dataset.yt}&controls=0&playsinline=1&rel=0`; f.allow = 'autoplay; encrypted-media'; f.title = 'Anteprima video'; f.setAttribute('aria-hidden', 'true'); el.appendChild(f); }
      else if (!en.isIntersecting && el.querySelector('iframe')) el.querySelector('iframe').remove();
      return;
    }
    if (el.classList.contains('xdv')) { // lettore grande: parte da solo (muto) quando l'esercizio è sullo schermo, si ferma quando esce
      if (en.isIntersecting && en.intersectionRatio >= 0.15) { el.dataset.xvOn = '1'; el.muted = true; if (!el.src && el.dataset.dsrc) el.src = el.dataset.dsrc; const go = () => { if (el.dataset.xvOn) el.play().catch(() => {}); }; if (el.src) { go(); el.addEventListener('canplay', go, { once: true }); } else playV(el); }
      else if (!en.isIntersecting || en.intersectionRatio < 0.2) { delete el.dataset.xvOn; if (!el.paused) el.pause(); }
      return;
    }
    if (el.classList.contains('xvD')) { // video su Drive: anteprima in movimento dal file condiviso; se Drive non lo serve, resta la copertina
      if (en.isIntersecting) { drVis.add(el); if (!el.dataset.drErr) drStart(el); }
      else { drVis.delete(el); const v = el.querySelector('video'); if (v) { v.removeAttribute('src'); v.load(); v.remove(); drFill(); } }
    }
  }), { rootMargin: '120px', threshold: [0, 0.15, 0.2, 0.5, 0.8] });
  scope.querySelectorAll('.xvV,.xvY,.xvD,video.xdv').forEach(el => { if (el.dataset.xio) return; el.dataset.xio = '1'; xvIO.observe(el); vfit(el); });
}
let xvMoT = null;
const xvMo = new MutationObserver(() => { clearTimeout(xvMoT); xvMoT = setTimeout(() => live(document), 300); });
if (document.body) xvMo.observe(document.body, { childList: true, subtree: true }); else addEventListener('DOMContentLoaded', () => xvMo.observe(document.body, { childList: true, subtree: true }));
/* Player grande al tocco sul quadrato: controlli e audio attivabile, chiudibile. */
const notesHtml = e => `<div class="tr-tech" style="margin-top:10px"><b>Descrizione tecnica</b><p style="white-space:pre-wrap;margin:6px 0 0">${esc((e && e.notes) || 'Descrizione tecnica non ancora inserita per questo esercizio.')}</p></div>`;
function openPlayer(e) {
  if (!e) return;
  const o = document.createElement('div'); o.className = 'xvOv';
  o.innerHTML = `<style>.xvOv{position:fixed;inset:0;background:rgba(11,13,18,.62);z-index:80;display:flex;align-items:center;justify-content:center;padding:14px}.xvOv .xvB{background:var(--bg);color:var(--ink);border-radius:20px;max-width:640px;width:100%;max-height:92vh;overflow:auto;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.35)}.xvOv h2{margin:0 0 10px;font-size:18px}</style><div class="xvB"><h2>${esc(e.name)}</h2>${media(e) || '<p class="note">Questo esercizio non ha ancora un video.</p>'}${notesHtml(e)}<div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" class="chip" data-x>Chiudi</button></div></div>`;
  document.body.appendChild(o); signAll(o); live(o); const b = o.querySelector('[data-play]'); if (b) b.click(); o.querySelectorAll('video.xdv').forEach(v => { if (!v.src && v.dataset.dsrc) v.src = v.dataset.dsrc; v.play && v.play().catch(() => {}); });
  o.addEventListener('click', ev => { if (ev.target === o || ev.target.closest('[data-x]')) o.remove(); });
}
const SIG = {};
async function signAll(el) {
  const sb = (S && S.sb) || (window.DC && window.DC.sb); if (!sb || !el || !el.querySelectorAll) return;
  el.querySelectorAll('[data-xsv],[data-vid^="media:"]').forEach(async v => { if (v.src) return; const p = v.dataset.xsv || v.dataset.vid.slice(6); try { if (!SIG[p]) { const { data } = await sb.storage.from('media').createSignedUrl(p, 21600); SIG[p] = data && data.signedUrl; } if (SIG[p]) v.src = SIG[p] + (v.dataset.xsv ? '#t=0.5' : ''); } catch (x) {} });
}
function togglePv(el, row, e) {
  const nx = row.nextElementSibling; if (nx && nx.classList.contains('xl-pv')) { nx.remove(); return; }
  el.querySelectorAll('.xl-pv').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'xl-pv'; d.innerHTML = (media(e) || '<p class="note">Nessun video per questo esercizio.</p>') + muBars(e) + notesHtml(e);
  row.after(d); signAll(d); live(d); const b = d.querySelector('[data-play]'); if (b) b.click(); d.querySelectorAll('video.xdv').forEach(v => { if (!v.src && v.dataset.dsrc) v.src = v.dataset.dsrc; v.play && v.play().catch(() => {}); });
}
function row(e) {
  const p = e.cat_id ? pathOf(e.cat_id).map(c => c.name).join(' › ') : '';
  const tags = [e.kind, e.muscle, e.pattern, e.level].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
  return `<div class="xl-it" data-ex="${e.id}" data-dck="ex:${e.id}" role="button" tabindex="0">${ui.sel ? `<input type="checkbox" data-ck="${e.id}" ${ui.sel.has(+e.id) ? 'checked' : ''}>` : ''}${thHtml(e)}<span class="grow"><b>${esc(e.name)}</b><small>${esc(p || [e.muscle, e.equipment].filter(Boolean).join(' · '))}</small><span>${tags.slice(0, 3).map(t => `<span class="xl-tg">${esc(t)}</span>`).join('')}${e.equipment ? `<span class="xl-tg" style="background:transparent;border:1px solid var(--line);color:var(--mut)">${esc(e.equipment)}</span>` : ''}${(e.links || []).length ? '<span class="xl-tg">🔗 ' + e.links.length + '</span>' : ''}${(e.alts || []).length ? '<span class="xl-tg">⇄ ' + e.alts.length + '</span>' : ''}</span></span></div>`;
}

/* ---------- categorie ---------- */
function catMenu(el, id) {
  const c = catById(id); if (!c) return;
  const o = S.overlay(`<h2>${esc(c.name)}</h2><p class="note">${pathOf(id).map(x => esc(x.name)).join(' › ')} · ${countIn(S.getEX(), id)} esercizi</p>
    <div class="tr-row"><button type="button" class="btn" data-a="sub">+ Sottocategoria</button><button type="button" class="chip" data-a="ren">Rinomina / sposta</button><button type="button" class="chip" data-a="up">↑ Su</button><button type="button" class="chip" data-a="dn">↓ Giù</button><button type="button" class="chip" data-a="new">+ Esercizio qui</button><button type="button" class="chip" data-a="del" style="color:var(--tx-err,#c62828)">Elimina</button></div>
    <div class="tr-ft"><button type="button" class="chip" data-x>Chiudi</button></div>`);
  o.onclick = async ev => {
    if (ev.target === o || ev.target.closest('[data-x]')) return o.remove();
    const a = ev.target.closest('[data-a]'); if (!a) return; o.remove();
    if (a.dataset.a === 'sub') return catEdit(el, null, id);
    if (a.dataset.a === 'ren') return catEdit(el, c, c.parent_id);
    if (a.dataset.a === 'new') return editor(el, null, id);
    if (a.dataset.a === 'up' || a.dataset.a === 'dn') {
      const sib = kids(c.parent_id); const i = sib.findIndex(x => +x.id === +id), j = a.dataset.a === 'up' ? i - 1 : i + 1; if (j < 0 || j >= sib.length) return;
      [sib[i], sib[j]] = [sib[j], sib[i]]; sib.forEach((x, k) => x.pos = k);
      await Promise.all(sib.map(x => S.sb.from('exercise_cats').update({ pos: x.pos }).eq('id', x.id))); return draw(el);
    }
    if (a.dataset.a === 'del') {
      const n = countIn(S.getEX(), id), sub = subtree(id).size - 1;
      if (!confirm(`Eliminare "${c.name}"${sub ? ` e le sue ${sub} sottocategorie` : ''}? ${n ? `I ${n} esercizi dentro restano nella libreria, senza categoria.` : ''}`)) return;
      const r = await S.sb.from('exercise_cats').delete().eq('id', id); if (r.error) return toast(r.error.message);
      const gone = subtree(id); CATS = CATS.filter(x => !gone.has(+x.id)); S.setEX(S.getEX().map(e => e.cat_id && gone.has(+e.cat_id) ? { ...e, cat_id: null } : e)); if (ui.cat && gone.has(+ui.cat)) ui.cat = null; return draw(el);
    }
  };
}
function catEdit(el, c, parent) {
  const o = S.overlay(`<h2>${c ? 'Modifica categoria' : 'Nuova categoria'}</h2>
    <label>Nome</label><input type="text" id="cN" value="${esc(c ? c.name : '')}" placeholder="es. Pettorali">
    <label>Dentro a</label><select id="cP"><option value="">— Categoria principale</option>${catOpts(parent, c && c.id)}</select>
    <div class="tr-ft"><button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="cS">Salva</button></div>`);
  setTimeout(() => o.querySelector('#cN').focus(), 50);
  o.onclick = async ev => {
    if (ev.target === o || ev.target.closest('[data-x]')) return o.remove();
    if (ev.target.id !== 'cS') return;
    const name = o.querySelector('#cN').value.trim(), p = +o.querySelector('#cP').value || null; if (!name) return toast('Serve il nome');
    const r = c ? await S.sb.from('exercise_cats').update({ name, parent_id: p }).eq('id', c.id).select().single() : await S.sb.from('exercise_cats').insert({ pro_id: S.me.id, name, parent_id: p, pos: kids(p).length }).select().single();
    if (r.error) return toast('Non salvata: ' + r.error.message);
    CATS = CATS.filter(x => +x.id !== +r.data.id).concat(r.data); if (p) ui.open[p] = true; o.remove(); draw(el);
  };
}

/* ---------- link con anteprima ---------- */
async function preview(url) {
  try { const r = await S.sb.functions.invoke('exlib', { body: { action: 'preview', url } }); if (r.error) throw r.error; return r.data; }
  catch (e) { let site = ''; try { site = new URL(/^https?:/.test(url) ? url : 'https://' + url).hostname.replace(/^www\./, ''); } catch (x) {} return { url, title: site || url, image: '', site }; }
}
const linkCard = l => `<a class="xl-lk" href="${esc(l.url)}" target="_blank" rel="noopener">${l.image ? `<img src="${esc(l.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=ph>🔗</span>'">` : '<span class="ph">🔗</span>'}<span class="tx"><b>${esc(l.title || l.url)}</b><small>${esc(l.site || '')}</small></span></a>`;

/* ---------- editor esercizio ---------- */
function editor(el, e, catPre) {
  // la lista caricata da train.js ha solo alcune colonne: prima di modificare prendo la riga intera, così il salvataggio non azzera schema, categoria e percentuali
  if (e && e.id && !('muscles' in e && 'cat_id' in e && 'pattern' in e) && !e._full) {
    return Promise.resolve(S.sb.from('exercises').select('*').eq('id', e.id).maybeSingle()).then(r => { if (r && r.data) Object.assign(e, r.data); e._full = 1; return editor(el, e, catPre); }, () => { e._full = 1; return editor(el, e, catPre); });
  }
  const EX = S.getEX();
  const E = e ? { ...e, alts: [...(e.alts || [])], links: [...(e.links || [])], videos: [...(e.videos || [])], tags: [...(e.tags || [])], muscles: (e.muscles || []).map(x => ({ ...x })) } : { name: '', muscle: '', equipment: '', kind: '', pattern: '', level: '', video_url: '', video_path: '', notes: '', alts: [], links: [], videos: [], tags: [], muscles: [], cat_id: catPre ?? (ui.cat || null) };
  if (!e && E.cat_id) { const p = pathOf(E.cat_id); if (p[0]) E.kind = p[0].name; if (p[1]) E.muscle = p[1].name; if (p[2]) E.pattern = p[2].name; }
  const MU = window.MUSCLES; if (!e && MU && E.pattern && !E.muscles.length) E.muscles = MU.suggest(E.pattern);
  let vfile = null, altQ = '';
  const dl = k => { const s = new Set(); EX.forEach(x => vals(x, k).forEach(v => s.add(v))); return `<datalist id="dl-${k}">${[...s].sort().map(v => `<option value="${esc(v)}">`).join('')}</datalist>`; };
  const o = S.overlay(`<h2>${e ? 'Modifica esercizio' : 'Nuovo esercizio'}</h2>
    ${e && (e.video_url || e.video_path || (e.videos || []).length) ? `<div id="eMd">${media({ ...e, links: [] })}</div>` : ''}
    <label>Nome</label><input type="text" id="eN" value="${esc(E.name)}">
    <label>Schema motorio</label><select id="eC">${schemaOpts(E, EX)}</select><input type="hidden" id="eP2" value="${esc(E.pattern)}">
    <div class="tr-2"><div><label>Tipologia</label><input type="text" id="eK" list="dl-kind" value="${esc(E.kind)}" placeholder="es. Forza"></div><div><label>Gruppo muscolare</label><input type="text" id="eM" list="dl-muscle" value="${esc(E.muscle)}" placeholder="es. Pettorali"></div></div>
    <div class="tr-2"><div><label>Attrezzo (più di uno separati da virgola)</label><input type="text" id="eQ" list="dl-equipment" value="${esc(E.equipment)}" placeholder="es. Manubri, Panca"></div></div>
    <div class="tr-2"><div><label>Livello</label><select id="eL">${['', 'Base', 'Intermedio', 'Avanzato'].map(v => `<option ${E.level === v ? 'selected' : ''} value="${v}">${v || '—'}</option>`).join('')}</select></div><div><label>Tag liberi (separati da virgola)</label><input type="text" id="eTg" value="${esc(E.tags.join(', '))}" placeholder="es. riabilitazione, casa"></div></div>
    ${dl('kind')}${dl('muscle')}${dl('equipment')}
    <label>Muscoli coinvolti: percentuale di lavoro di ogni gruppo (totale 100%)</label><div id="eMu"></div>
    <div class="tr-row"><button type="button" class="chip" id="eMuA">+ Muscolo</button><button type="button" class="chip" id="eMuS">Proponi dallo schema motorio</button><button type="button" class="chip" id="eMuN">Riporta a 100</button><span class="xl-muT" id="eMuT"></span></div>
    <label>Video: link (YouTube, Google Drive, Vimeo…)</label><input type="text" id="eV" value="${esc(E.video_url)}" placeholder="https://…">
    <label>oppure carica un video (anche oltre 50 MB: prima di caricarlo lo riduco io)</label><input type="file" id="eF" accept="video/*"><p class="note" id="eFn" hidden></p>${E.video_path ? '<p class="note">Video caricato presente. Caricane uno nuovo per sostituirlo.</p>' : ''}
    <details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700;color:var(--blu)">Non hai l'attrezzo per girarlo? Generalo con l'AI (gratis con Gemini)</summary>
      <p class="note">Copia il testo, incollalo in Gemini scegliendo "Video", scarica il risultato e caricalo qui sopra.</p>
      <div class="tr-pr" id="eP"></div><div class="tr-row"><button type="button" class="chip" id="eCp">Copia testo</button><a class="chip" href="https://gemini.google.com/app" target="_blank" rel="noopener">Apri Gemini</a></div></details>
    <label>Altri video (un link per riga)</label><textarea id="eVs" rows="2" placeholder="https://drive.google.com/file/d/…">${esc(E.videos.join('\n'))}</textarea>
    <label>Note tecniche per il cliente</label><textarea id="eT" rows="6">${esc(E.notes)}</textarea>
    <label>Link utili (prodotti, articoli, video): si vede l'anteprima con immagine e titolo</label>
    <div id="eLk"></div><div class="tr-row"><input type="url" id="eLu" placeholder="Incolla un link, es. un prodotto Amazon" style="flex:1;min-width:200px"><button type="button" class="chip" id="eLa">+ Aggiungi link</button></div>
    <label>Esercizi alternativi (il cliente può scambiarlo se manca l'attrezzo)</label><input type="search" id="eAq" placeholder="Cerca un esercizio da collegare"><div class="tr-alt" id="eA" style="margin-top:6px"></div>
    <div class="tr-ft">${e ? '<button type="button" class="chip" id="eDel" style="color:var(--tx-err,#c62828)">Elimina</button><button type="button" class="chip" id="eDup">Duplica</button><span style="flex:1"></span>' : ''}<button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="eS">Salva</button></div>`);
  const drawL = () => { o.querySelector('#eLk').innerHTML = E.links.map((l, i) => `<div class="xl-lkr">${linkCard(l)}<button type="button" class="tr-x" data-rl="${i}" aria-label="Togli link">✕</button></div>`).join(''); };
  const drawA = () => { const t = norm(altQ); const on = E.alts.map(id => EX.find(x => +x.id === +id)).filter(Boolean); const tk = t.split(/\s+/).filter(Boolean); const cand = tk.length ? SMART.filter(EX.filter(x => (!e || x.id !== e.id) && !E.alts.includes(x.id)), altQ, x => hay(x), x => x.name).slice(0, 12) : []; o.querySelector('#eA').innerHTML = on.concat(cand).map(x => `<button type="button" data-a="${x.id}" class="${E.alts.includes(x.id) ? 'on' : ''}">${esc(x.name)}</button>`).join('') || '<span class="note">Scrivi sopra per trovare gli esercizi da collegare.</span>'; };
  const drawMu = () => { const L = MU ? MU.LIST : []; o.querySelector('#eMu').innerHTML = E.muscles.map((x, i) => `<div class="xl-mur"><select data-mm="${i}" aria-label="Gruppo muscolare">${(L.includes(x.m) ? L : [x.m].concat(L)).map(m => `<option ${m === x.m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select><input type="range" min="0" max="100" step="1" data-mr="${i}" value="${+x.p || 0}" aria-label="Percentuale"><input type="number" min="0" max="100" inputmode="numeric" data-mp="${i}" value="${+x.p || 0}" aria-label="Percentuale ${esc(x.m)}"><button type="button" class="tr-x" data-mx="${i}" aria-label="Togli muscolo">✕</button></div>`).join('') || '<p class="note" style="margin:4px 0">Nessun muscolo indicato. Aggiungili o fatti proporre i valori dallo schema motorio.</p>'; muTot(); };
  const muTot = () => { const t = E.muscles.reduce((a, b) => a + (+b.p || 0), 0); const el2 = o.querySelector('#eMuT'); el2.textContent = E.muscles.length ? `Totale ${t}%` : ''; el2.classList.toggle('ko', !!E.muscles.length && t !== 100); };
  o.querySelector('#eMu').addEventListener('input', ev => { const t = ev.target; const i = +(t.dataset.mp ?? t.dataset.mr ?? t.dataset.mm); if (!E.muscles[i]) return; if (t.dataset.mm != null) E.muscles[i].m = t.value; else { E.muscles[i].p = Math.max(0, Math.min(100, Math.round(+t.value || 0))); const tw = o.querySelector(t.dataset.mp != null ? `[data-mr="${i}"]` : `[data-mp="${i}"]`); if (tw) tw.value = E.muscles[i].p; } muTot(); });
  drawL(); drawA(); drawMu(); if (S.hydrate) S.hydrate(o);
  const drawP = () => { const g = s => o.querySelector(s).value.trim(); o.querySelector('#eP').textContent = `Video realistico in formato 16:9, 8 secondi, palestra luminosa con sfondo neutro. Un atleta in abbigliamento sportivo nero esegue l'esercizio "${g('#eN') || 'esercizio'}"${g('#eM') ? ' (muscolo principale: ' + g('#eM') + ')' : ''}${g('#eQ') ? ' con ' + g('#eQ') : ''}, tecnica perfetta da manuale, ritmo controllato (2 secondi in discesa, 2 in salita), 2 ripetizioni complete. Inquadratura a figura intera, vista laterale di tre quarti, camera fissa. Nessun testo a schermo, nessuna musica.`; };
  drawP(); ['#eN', '#eM', '#eQ'].forEach(s => o.querySelector(s).addEventListener('input', drawP));
  o.querySelector('#eCp').onclick = async () => { try { await navigator.clipboard.writeText(o.querySelector('#eP').textContent); toast('Testo copiato'); } catch (x) {} };
  o.querySelector('#eAq').oninput = ev => { altQ = ev.target.value; drawA(); };
  o.querySelector('#eF').onchange = ev => { vfile = ev.target.files[0] || null; const n = o.querySelector('#eFn'); const big = vfile && vfile.size > 50 * 1024 * 1024; n.hidden = !big; if (big) n.textContent = `Il video pesa ${Math.round(vfile.size / 1048576)} MB: quando premi Salva lo riduco sotto 50 MB e poi lo carico. Ci vuole circa quanto dura il video: tieni aperta questa schermata.`; };
  o.querySelector('#eC').onchange = ev => { const v = ev.target.value; const set = (s, x) => { const i = o.querySelector(s); if (x) i.value = x; }; if (v.startsWith('p:')) o.querySelector('#eP2').value = v.slice(2); else { const p = pathOf(+v); set('#eK', p[0] && p[0].name); set('#eM', p[1] && p[1].name); o.querySelector('#eP2').value = p.length >= 3 ? p[p.length - 1].name : ''; } if (MU && !E.muscles.length) { E.muscles = MU.suggest(o.querySelector('#eP2').value); drawMu(); } };
  const addLink = async () => { const i = o.querySelector('#eLu'); const u = i.value.trim(); if (!u) return; const b = o.querySelector('#eLa'); b.disabled = true; b.textContent = 'Leggo l\'anteprima…'; const p = await preview(u); E.links.push({ url: p.url || u, title: p.title, image: p.image, site: p.site }); i.value = ''; b.disabled = false; b.textContent = '+ Aggiungi link'; drawL(); };
  o.querySelector('#eLa').onclick = addLink; o.querySelector('#eLu').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); addLink(); } };
  o.addEventListener('click', async ev => {
    if (ev.target.closest('[data-x]')) return o.remove();
    const mx = ev.target.closest('[data-mx]'); if (mx) { E.muscles.splice(+mx.dataset.mx, 1); return drawMu(); }
    if (ev.target.id === 'eMuA') { const used = new Set(E.muscles.map(x => x.m)); E.muscles.push({ m: (MU ? MU.LIST : ['Altro']).find(m => !used.has(m)) || 'Altro', p: Math.max(0, 100 - E.muscles.reduce((a, b) => a + (+b.p || 0), 0)) }); return drawMu(); }
    if (ev.target.id === 'eMuS') { const sg = MU ? MU.suggest(o.querySelector('#eP2').value) : []; if (!sg.length) return toast('Scegli prima uno schema motorio'); if (E.muscles.length && !confirm('Sostituire le percentuali attuali con la proposta per questo schema motorio?')) return; E.muscles = sg; return drawMu(); }
    if (ev.target.id === 'eMuN') { if (MU) E.muscles = MU.norm(E.muscles); return drawMu(); }
    const rl = ev.target.closest('[data-rl]'); if (rl) { E.links.splice(+rl.dataset.rl, 1); return drawL(); }
    const a = ev.target.closest('[data-a]'); if (a) { const id = +a.dataset.a; E.alts = E.alts.includes(id) ? E.alts.filter(x => x !== id) : E.alts.concat(id); return drawA(); }
    if (ev.target.id === 'eDel') { if (!confirm('Eliminare l\'esercizio? Sparisce anche dalle schede.')) return; const r = await S.sb.from('exercises').delete().eq('id', e.id); if (r.error) return toast(r.error.message); if (e.video_path) S.sb.storage.from('media').remove([e.video_path]); S.setEX(S.getEX().filter(x => x.id !== e.id)); o.remove(); return draw(el); }
    if (ev.target.id === 'eDup') { o.remove(); const c = { ...e, id: undefined, name: e.name + ' (copia)', src: null }; return editor(el, null, e.cat_id) || setTimeout(() => { const n = document.querySelector('.tr-ov:last-child #eN'); if (n) n.value = c.name; }, 0); }
    if (ev.target.id !== 'eS') return;
    const g = s => o.querySelector(s).value.trim();
    const row = { pro_id: S.me.id, name: g('#eN'), cat_id: +g('#eC') || null, kind: g('#eK'), muscle: g('#eM'), pattern: g('#eP2'), equipment: g('#eQ'), level: g('#eL'), tags: g('#eTg').split(',').map(s => s.trim()).filter(Boolean), video_url: g('#eV'), videos: g('#eVs').split(/\s+/).filter(u => /^https?:/.test(u)), notes: o.querySelector('#eT').value.trim(), alts: E.alts, links: E.links, video_path: E.video_path || '', muscles: MU ? MU.norm(E.muscles) : E.muscles };
    if (e && !('muscles' in e) && !E.muscles.length) delete row.muscles;
    if (!row.name) return toast('Serve il nome');
    ev.target.disabled = true; ev.target.textContent = vfile ? 'Carico il video…' : 'Salvo…';
    try {
      if (vfile) { if (window.VIDSHRINK) { const btn = ev.target; vfile = await VIDSHRINK.smart(vfile, { onProgress: pc => { btn.textContent = `Riduco il video… ${pc}%`; } }); btn.textContent = 'Carico il video…'; } const p = `${S.me.id}/${Date.now()}-${safe(vfile.name)}`; const up = await S.sb.storage.from('media').upload(p, vfile, { contentType: vfile.type || 'video/mp4' }); if (up.error) throw up.error; if (E.video_path) S.sb.storage.from('media').remove([E.video_path]); row.video_path = p; }
      const r = e ? await S.sb.from('exercises').update(row).eq('id', e.id).select().single() : await S.sb.from('exercises').insert(row).select().single();
      if (r.error) throw r.error;
      S.setEX(S.getEX().filter(x => x.id !== r.data.id).concat(r.data).sort((a, b) => a.name.localeCompare(b.name)));
      o.remove(); toast(vOnly() && EXVID.hidden(r.data) ? 'Esercizio salvato. Senza video resta fuori dalla libreria: aggiungi il video per vederlo' : 'Esercizio salvato'); draw(el);
    } catch (x) { ev.target.disabled = false; ev.target.textContent = 'Salva'; toast('Non salvato: ' + (x.message || x)); }
  });
}

/* ---------- import da Google Drive ---------- */
function importDrive(el) {
  const o = S.overlay(`<h2>Importa da Google Drive</h2>
    <p class="note">Ogni cartella diventa una categoria; una cartella con dentro un documento di tecnica o dei video diventa un esercizio. Il documento finisce nelle note, i video restano su Drive e si vedono nell'app, i documenti "Link utili" diventano link con anteprima. Puoi ripeterlo: gli esercizi già importati vengono aggiornati, non duplicati.</p>
    <p class="note"><b>Prima:</b> in Drive, tasto destro sulla cartella › Condividi › Accesso generale: "Chiunque abbia il link".</p>
    <label>Link della cartella</label><input type="url" id="dF" placeholder="https://drive.google.com/drive/folders/…">
    <p id="dS" class="note"></p>
    <div class="tr-ft"><button type="button" class="chip" data-x>Chiudi</button><button type="button" class="btn" id="dGo">Importa</button></div>`);
  let stop = false;
  o.onclick = async ev => {
    if (ev.target.closest('[data-x]')) { stop = true; o.remove(); return; }
    if (ev.target.id !== 'dGo') return;
    const folder = o.querySelector('#dF').value.trim(); if (!folder) return toast('Incolla il link della cartella');
    const b = ev.target, s = o.querySelector('#dS'); b.disabled = true; b.textContent = 'Importo…';
    let job = null;
    try {
      for (let i = 0; i < 200 && !stop; i++) {
        const r = await S.sb.functions.invoke('exlib', { body: { action: 'import', folder, job } }); if (r.error) { let m = r.error.message; try { m = (await r.error.context.json()).error || m; } catch (x) {} throw new Error(m); }
        const d = r.data; if (d.error) throw new Error(d.error); job = d.id;
        s.textContent = `${d.done} esercizi importati, ${d.seen} cartelle lette${d.left ? ', ne restano ' + d.left + '…' : '.'}`;
        if (d.status !== 'run') break;
      }
      let all = []; for (let k = 0; ; k += 1000) { const r = await S.sb.from('exercises').select('*').eq('pro_id', S.me.id).order('name').order('id').range(k, k + 999); if (r.error) break; all = all.concat(r.data); if (r.data.length < 1000) break; } await loadCats(true);
      if (all.length) S.setEX(all);
      s.textContent += ' Fatto.'; b.textContent = 'Importa di nuovo'; b.disabled = false; draw(el);
    } catch (x) { s.textContent = 'Import fermo: ' + (x.message || x); b.disabled = false; b.textContent = 'Riprova'; }
  };
}

/* ---------- scelta esercizio (editor scheda) ---------- */
async function pick(ctx) {
  S = ctx; await loadCats();
  return new Promise(res => {
    const o = S.overlay(`<h2>${esc(ctx.title || 'Aggiungi esercizio')}</h2><input type="search" id="pQ" placeholder="Cerca per nome, muscolo, attrezzo…" value="${esc(ui.q)}"><div class="xl-f" id="pF"></div><div id="pC" class="xl-crumb"></div><div class="xl-list" id="pL"></div><div class="tr-ft"><button type="button" class="chip" data-x>Chiudi</button></div>`);
    let added = 0;
    const paint = () => {
      const EX = S.getEX(), L = filter(EX), F = facets(EX);
      o.querySelector('#pF').innerHTML = `<select data-pc><option value="">Categoria: tutte</option>${catOpts(ui.cat)}</select>` + FIELDS.map(([k, lab]) => F[k].length || ui.f[k] ? `<select data-f="${k}"><option value="">${lab}: tutti</option>${F[k].map(([v, n]) => `<option value="${esc(v)}" ${ui.f[k] === v ? 'selected' : ''}>${esc(v)} (${n})</option>`).join('')}</select>` : '').join('') + `<button type="button" class="chip ${ui.f.video ? 'on' : ''}" data-tg="video">🎬 Con video</button>`;
      o.querySelector('#pC').innerHTML = esc(L.length + ' esercizi' + (added ? ' · ' + added + ' aggiunti alla scheda' : '')) + hidTxt(EX);
      o.querySelector('#pL').innerHTML = L.slice(0, 80).map(e => `<div class="xl-it" data-pk="${e.id}" role="button" tabindex="0">${thHtml(e)}<span class="grow"><b>${esc(e.name)}</b><small>${esc(e.cat_id ? pathOf(e.cat_id).map(c => c.name).join(' › ') : [e.muscle, e.equipment].filter(Boolean).join(' · '))}</small></span><span class="chip">${ctx.single ? 'Scegli' : '+ Aggiungi'}</span></div>`).join('') || '<p class="note">Nessun esercizio.</p>'; signAll(o.querySelector('#pL')); live(o.querySelector('#pL'));
    };
    paint();
    o.querySelector('#pQ').oninput = ev => { ui.q = ev.target.value; paint(); };
    o.onchange = ev => { const f = ev.target.closest('[data-f]'); if (f) { ui.f[f.dataset.f] = f.value; paint(); } const c = ev.target.closest('[data-pc]'); if (c) { ui.cat = +c.value || null; paint(); } };
    o.onclick = ev => {
      if (ev.target === o || ev.target.closest('[data-x]')) { o.remove(); return res(null); }
      const tg = ev.target.closest('[data-tg]'); if (tg) { ui.f[tg.dataset.tg] = !ui.f[tg.dataset.tg]; return paint(); }
      if (ev.target.closest('[data-allv]')) { ui.allV = !ui.allV; return paint(); }
      if (ev.target.closest('.xl-pv')) return;
      const xv = ev.target.closest('[data-xv]'); if (xv) { const e = S.getEX().find(x => +x.id === +xv.dataset.xv); return e && togglePv(o, xv.closest('.xl-it'), e); }
      const p = ev.target.closest('[data-pk]'); if (p && ctx.single) { o.remove(); ctx.onPick && ctx.onPick(+p.dataset.pk); return res(+p.dataset.pk); } if (p) { added++; ctx.onPick && ctx.onPick(+p.dataset.pk); p.querySelector('.chip').textContent = '✓ Aggiunto'; o.querySelector('#pC').textContent = o.querySelector('#pC').textContent.replace(/ · .*$/, '') + ' · ' + added + ' aggiunti alla scheda'; }
    };
    setTimeout(() => o.querySelector('#pQ').focus(), 50);
  });
}

/* ---------- vista cliente: video (YouTube, Drive, caricato) e link ---------- */
const fs = '<button type="button" class="tr-fs" data-fs aria-label="Schermo intero" title="Schermo intero">⛶</button>';
/* anteprima leggera: immagine del video + play; il lettore (iframe) si carica solo al tocco */
const poster = (src, img, name) => `<div class="tr-vid">${fs}<button type="button" class="tr-pl" data-play="${esc(src)}" aria-label="Guarda il video ${esc(name)}"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'"><span>▶</span></button></div>`;
document.addEventListener('click', e => {
  const b = e.target.closest('.tr-vid [data-play]'); if (!b) return; // solo i video degli esercizi: data-play c'è anche sul ▶ dei vocali in chat (27/12)
  const f = document.createElement('iframe'); f.src = b.dataset.play; f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.title = b.getAttribute('aria-label') || 'Video';
  b.replaceWith(f);
});
/* Video Drive: lettore del telefono/computer (controlli in basso, sempre visibile) con il file servito dal nostro dominio (/v/ID, api/pushdiag.mjs):
   Drive blocca il <video> diretto da un altro sito (Cross-Origin-Resource-Policy). Se il file non arriva si torna al lettore Drive. */
const dvid = (d, name) => `<div class="tr-vid tr-vv">${fs}<video class="xdv" controls playsinline autoplay muted loop preload="auto" disablepictureinpicture controlslist="nodownload" poster="https://drive.google.com/thumbnail?id=${d}&sz=w1000" data-dsrc="/v/${d}" data-dfb="https://drive.google.com/file/d/${d}/preview" aria-label="Video ${esc(name)}"></video></div>`;
/* adatta il riquadro alla forma del video (verticale o orizzontale) così si vede intero senza ingrandire */
function vfit(v) {
  if (!v || v.tagName !== 'VIDEO' || !v.classList.contains('xdv') || v.dataset.fit) return; v.dataset.fit = '1';
  const box = v.closest('.tr-vid'); if (!box) return;
  const set = (w, h) => { if (!(w > 0 && h > 0)) return; box.style.setProperty('--ar', `${w} / ${h}`); box.style.setProperty('--arn', String(w / h)); box.classList.toggle('tr-vert', h > w); };
  const p = v.getAttribute('poster'); if (p) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => { if (!v.videoWidth) set(im.naturalWidth, im.naturalHeight); }; im.src = p; }
  v.addEventListener('loadedmetadata', () => set(v.videoWidth, v.videoHeight));
  v.addEventListener('error', () => { const fb = v.dataset.dfb; if (!fb || !v.dataset.dsrc) return; const f = document.createElement('iframe'); f.src = fb; f.allow = 'autoplay; encrypted-media; fullscreen'; f.allowFullscreen = true; f.title = v.getAttribute('aria-label') || 'Video'; v.replaceWith(f); });
  v.addEventListener('volumechange', () => { if (!v.muted) v.dataset.unm = '1'; });
}
function one(u0, name) {
  const u = urlOf(u0); if (!u) return '';
  const y = ytId(u); if (y) return poster(`https://www.youtube-nocookie.com/embed/${y}?autoplay=1&playsinline=1`, `https://i.ytimg.com/vi/${y}/hqdefault.jpg`, name);
  const d = drId(u); if (d) return dvid(d, name);
  if (/\.(mp4|webm|mov)(\?|#|$)/i.test(u)) return `<div class="tr-vid tr-vv">${fs}<video class="xdv" controls playsinline autoplay muted loop preload="auto" src="${esc(u)}" aria-label="Video ${esc(name)}"></video></div>`;
  if (/^https?:\/\//i.test(u)) return `<div class="tr-vid">${fs}<iframe src="${esc(u)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen title="Video ${esc(name)}"></iframe></div>`;
  return '<div class="tr-novid">▶<br>Video non disponibile per questo esercizio</div>';
}
function media(e) {
  if (!e) return '';
  let h = '';
  if (window.OMINO && OMINO.has(e)) { h += OMINO.html(e, true); (e.links || []).forEach(l => h += linkCard(l)); return h; }
  const seen = new Set(); const add = u => { const s = urlOf(u); const key = ytId(s) || drId(s) || s; if (!s || seen.has(key)) return; seen.add(key); h += one(s, e.name); };
  if (e.video_path) h += `<div class="tr-vid tr-vv">${fs}<video class="xdv" controls playsinline autoplay muted loop preload="auto" data-vid="media:${esc(e.video_path)}"></video></div>`;
  add(e.video_url); (e.videos || []).forEach(add);
  (e.links || []).forEach(l => h += linkCard(l));
  return h;
}

/* immagine di copertina per i riquadri: prima anteprima video disponibile */
function thumb(e) {
  if (!e) return '';
  if (window.OMINO && OMINO.has(e)) return '';
  for (const u of [e.video_url, ...(e.videos || [])]) { if (!u) continue; const y = ytId(u); if (y) return `https://i.ytimg.com/vi/${y}/mqdefault.jpg`; const d = drId(u); if (d) return `https://drive.google.com/thumbnail?id=${d}&sz=w400`; }
  const l = (e.links || []).find(l => l && l.image); return l ? l.image : '';
}

window.EXLIB = { mount, pick, media, linkCard, loadCats, preview, thumb, thHtml, signAll, prevHtml, live, openPlayer };
})();
