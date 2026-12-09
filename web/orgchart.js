/* Organigramma (studio, aziende clienti, gruppi): nella sezione Collaboratori.
   Lo modifica solo l'amministratore (il titolare che l'ha creato); i collaboratori dello studio lo vedono in sola lettura
   se è "visibile al team". Viste: cascata verticale, cascata orizzontale, a cerchio, ad anelli, a piramide, a colonne,
   riquadri annidati, elenco ad albero. Tabelle org_charts e org_nodes (supabase/clienti_org.sql, step 32). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const ini = n => String(n || '?').split(/\s+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const VIEWS = [['vert', 'Cascata verticale'], ['oriz', 'Cascata orizzontale'], ['cerchio', 'A cerchio'], ['anelli', 'Ad anelli'], ['piramide', 'A piramide'], ['colonne', 'A colonne (reparti)'], ['nidi', 'Riquadri annidati'], ['elenco', 'Elenco ad albero']];
  const COLORS = ['#1572e8', '#0b4fb0', '#0b0d12', '#0d9488', '#15803d', '#ca8a04', '#ea580c', '#dc2626', '#a855f7', '#64748b'];
  const DEPTH = ['#0b0d12', '#1572e8', '#5fb4ff', '#8cc0ff', '#bcd9fb', '#e7f1fd'];
  const light = c => { const h = String(c || '').replace('#', ''); if (h.length !== 6) return false; const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4), 16); return (r * 299 + g * 587 + b * 114) / 1000 > 165; };

  document.head.insertAdjacentHTML('beforeend', `<style>
#orgBox{margin-top:26px}#orgBox h2{font-size:20px;margin:0 0 4px}
.orgTop{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}
.orgTop select{max-width:280px}
.orgV{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px}
.orgV button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;padding:6px 12px;font:inherit;font-weight:600;font-size:13px;cursor:pointer}
.orgV button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.orgStage{border:1px solid var(--line);border-radius:18px;background:var(--ice2);overflow:auto;max-height:76vh;padding:14px;box-shadow:0 3px 0 var(--line)}
.orgStage svg{display:block;margin:0 auto}.orgStage svg text{font-family:inherit}
.orgStage g[data-n]{cursor:default}.orgStage.ed g[data-n],.orgStage.ed [data-n]{cursor:pointer}
.orgStage.ed g[data-n]:hover rect,.orgStage.ed g[data-n]:hover circle.b{stroke:var(--cry);stroke-width:3}
.orgPy{display:grid;gap:14px;justify-items:center}.orgPy .lv{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.orgCard{border-radius:14px;padding:8px 12px;min-width:120px;max-width:200px;text-align:center;box-shadow:0 2px 0 rgba(11,13,18,.12)}
.orgCard b{display:block;font-size:14px}.orgCard small{display:block;font-size:12px;opacity:.85}
.orgCols{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(190px,1fr);gap:12px;align-items:start}
.orgCol{display:grid;gap:6px}.orgCol .orgCard{max-width:none}.orgCol .it{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:7px 10px;font-size:14px}.orgCol .it small{color:var(--mut);display:block;font-size:12px}
.orgNest{border-radius:14px;padding:10px;display:grid;gap:8px;border:2px solid}.orgNest>.hd b{font-size:14px}.orgNest>.hd small{font-size:12px;opacity:.85;margin-left:6px}
.orgNest>.ch{display:flex;flex-wrap:wrap;gap:8px}
.orgList,.orgList ul{list-style:none;margin:0;padding-left:18px;border-left:2px solid var(--line)}.orgList{border:0;padding:0}
.orgList li{margin:6px 0}.orgList .it{display:inline-flex;gap:8px;align-items:center;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:6px 10px}
.orgList .dot{width:12px;height:12px;border-radius:50%;flex:none}
.orgEmpty{padding:24px;text-align:center;color:var(--mut)}
</style>`);

  let S = null, sel = LSget('chart', null), viewLocal = null;
  function LSget(k, d) { try { const v = localStorage.getItem('org:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function LSset(k, v) { try { localStorage.setItem('org:' + k, JSON.stringify(v)); } catch (e) {} }
  async function q(p) { try { const r = await p; return r.error ? { err: r.error } : { data: r.data }; } catch (e) { return { err: e }; } }

  async function load() {
    const { sb, me } = dc();
    const ch = await q(sb.from('org_charts').select('*').order('created_at'));
    if (ch.err) return { off: true };
    const charts = ch.data || [];
    let cur = charts.find(c => c.id === sel) || charts.find(c => c.owner_id === me.id) || charts[0] || null;
    sel = cur ? cur.id : null; LSset('chart', sel); if (viewLocal == null && sel) viewLocal = LSget('view:' + sel, null);
    const [nodes, team, cl, groups, members] = await Promise.all([
      cur ? q(sb.from('org_nodes').select('*').eq('chart_id', cur.id).order('pos').order('id')) : { data: [] },
      q(sb.from('team_members').select('member_id,name,role_label,status').eq('owner_id', me.id).in('status', ['active', 'paused']).not('member_id', 'is', null)),
      q(sb.from('profiles').select('id,name').eq('pro_id', me.id).eq('role', 'client').order('name')),
      q(sb.from('client_groups').select('id,parent_id,name').eq('pro_id', me.id).order('name')),
      q(sb.from('group_members').select('group_id,client_id'))
    ]);
    return { charts, cur, nodes: nodes.data || [], team: team.data || [], cl: cl.data || [], groups: groups.data || [], members: members.data || [] };
  }
  const admin = () => S && S.cur && S.cur.owner_id === (dc().me || {}).id;
  const view = () => viewLocal || (S && S.cur && S.cur.view) || 'vert';

  /* ---------- albero ---------- */
  function tree() {
    const N = S.nodes.map(n => ({ ...n, kids: [] })); const by = Object.fromEntries(N.map(n => [n.id, n]));
    const roots = []; N.forEach(n => { const p = n.parent_id && by[n.parent_id]; if (p && p !== n) p.kids.push(n); else roots.push(n); });
    let leaf = 0; const walk = (n, d) => { n.depth = d; if (!n.kids.length) { n.x = leaf++; n.leaves = 1; } else { n.kids.forEach(k => walk(k, d + 1)); n.x = (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2; n.leaves = n.kids.reduce((a, k) => a + k.leaves, 0); } };
    roots.forEach(r => walk(r, 0)); const maxD = N.reduce((a, n) => Math.max(a, n.depth), 0);
    return { N, roots, leaves: Math.max(1, leaf), maxD };
  }
  const fill = n => n.color || DEPTH[Math.min(n.depth, DEPTH.length - 1)];
  const ink = n => light(fill(n)) ? '#0b0d12' : '#ffffff';
  function avatarOf(n) { if (n.person_kind === 'client' && n.person_id && window.CLX && window.CLX.avatar) return window.CLX.avatar(n.person_id); return null; }
  function badge(n, cx, cy, r) {
    const a = avatarOf(n); const id = 'orgc' + n.id;
    if (a && a.u) return `<clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><image href="${esc(a.u)}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>`;
    if (a && a.e) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${a.bg}"/><text x="${cx}" y="${cy + r * .38}" text-anchor="middle" font-size="${r * 1.1}">${a.e}</text>`;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(255,255,255,.22)"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="${r * .8}" font-weight="700" fill="${ink(n)}">${esc(ini(n.label))}</text>`;
  }
  function boxNode(n, x, y, w, h) {
    return `<g data-n="${n.id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill(n)}" stroke="rgba(11,13,18,.12)"/>${badge(n, x + 22, y + h / 2, 14)}
      <text x="${x + 44}" y="${y + (n.role ? 23 : 32)}" font-size="13" font-weight="700" fill="${ink(n)}">${esc(cut(n.label, 18))}</text>
      ${n.role ? `<text x="${x + 44}" y="${y + 40}" font-size="11" fill="${ink(n)}" opacity=".85">${esc(cut(n.role, 22))}</text>` : ''}<title>${esc(n.label)}${n.role ? ' · ' + esc(n.role) : ''}</title></g>`;
  }
  function svgTree(T, horiz) {
    const W = 180, H = 56, GX = horiz ? 220 : 196, GY = horiz ? 74 : 104, P = 16;
    const pos = n => horiz ? [P + n.depth * GX, P + n.x * GY] : [P + n.x * GX, P + n.depth * GY];
    const w = horiz ? P * 2 + T.maxD * GX + W : P * 2 + (T.leaves - 1) * GX + W, h = horiz ? P * 2 + (T.leaves - 1) * GY + H : P * 2 + T.maxD * GY + H;
    let lines = '', boxes = '';
    T.N.forEach(n => { const [x, y] = pos(n); boxes += boxNode(n, x, y, W, H);
      n.kids.forEach(k => { const [kx, ky] = pos(k);
        lines += horiz ? `<path d="M${x + W} ${y + H / 2} H${x + W + (kx - x - W) / 2} V${ky + H / 2} H${kx}" fill="none" stroke="var(--mut)" stroke-width="1.6"/>`
          : `<path d="M${x + W / 2} ${y + H} V${y + H + (ky - y - H) / 2} H${kx + W / 2} V${ky}" fill="none" stroke="var(--mut)" stroke-width="1.6"/>`; }); });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Organigramma">${lines}${boxes}</svg>`;
  }
  function svgRadial(T) {
    const one = T.roots.length === 1, R = 150, C0 = one ? 0 : 1; const maxR = (T.maxD + C0) * R + 70; const s = maxR * 2, c = maxR;
    const pt = n => { const d = n.depth + C0; if (d === 0) return [c, c]; const a = (n.x + .5) / T.leaves * Math.PI * 2 - Math.PI / 2; return [c + Math.cos(a) * d * R, c + Math.sin(a) * d * R]; };
    let lines = '', dots = '';
    const draw = n => { const [x, y] = pt(n); const r = n.depth === 0 && one ? 34 : 26;
      dots += `<g data-n="${n.id}"><circle class="b" cx="${x}" cy="${y}" r="${r}" fill="${fill(n)}" stroke="var(--bg)" stroke-width="3"/>${badge(n, x, y, r - 6)}
        <text x="${x}" y="${y + r + 15}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${esc(cut(n.label, 20))}</text>${n.role ? `<text x="${x}" y="${y + r + 29}" text-anchor="middle" font-size="11" fill="var(--mut)">${esc(cut(n.role, 22))}</text>` : ''}<title>${esc(n.label)}</title></g>`;
      n.kids.forEach(k => { const [kx, ky] = pt(k); lines += `<line x1="${x}" y1="${y}" x2="${kx}" y2="${ky}" stroke="var(--mut)" stroke-width="1.5"/>`; draw(k); }); };
    if (!one) { T.roots.forEach(r => { const [x, y] = pt(r); lines += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="4 4"/>`; }); dots += `<circle cx="${c}" cy="${c}" r="30" fill="var(--blk)"/><text x="${c}" y="${c + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${esc(cut(S.cur.name, 12))}</text>`; }
    T.roots.forEach(draw);
    for (let d = 1; d <= T.maxD + C0; d++) lines = `<circle cx="${c}" cy="${c}" r="${d * R}" fill="none" stroke="var(--line)" stroke-dasharray="3 6"/>` + lines;
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" role="img" aria-label="Organigramma a cerchio">${lines}${dots}</svg>`;
  }
  function svgSun(T) {
    const one = T.roots.length === 1, R0 = 70, RW = 78, rings = T.maxD + (one ? 0 : 1); const c = R0 + rings * RW + 10, s = c * 2;
    const arc = (a0, a1, r0, r1) => { const p = (a, r) => [c + Math.cos(a) * r, c + Math.sin(a) * r]; const big = a1 - a0 > Math.PI ? 1 : 0; const [x0, y0] = p(a0, r1), [x1, y1] = p(a1, r1), [x2, y2] = p(a1, r0), [x3, y3] = p(a0, r0);
      if (a1 - a0 >= Math.PI * 2 - 1e-6) return `M${c - r1} ${c}A${r1} ${r1} 0 1 1 ${c + r1} ${c}A${r1} ${r1} 0 1 1 ${c - r1} ${c}M${c - r0} ${c}A${r0} ${r0} 0 1 0 ${c + r0} ${c}A${r0} ${r0} 0 1 0 ${c - r0} ${c}Z`;
      return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z`; };
    let out = ''; const ctr = one ? T.roots[0] : null;
    out += ctr ? `<g data-n="${ctr.id}"><circle cx="${c}" cy="${c}" r="${R0}" fill="${fill(ctr)}"/><text x="${c}" y="${c + (ctr.role ? -2 : 4)}" text-anchor="middle" font-size="13" font-weight="700" fill="${ink(ctr)}">${esc(cut(ctr.label, 14))}</text>${ctr.role ? `<text x="${c}" y="${c + 15}" text-anchor="middle" font-size="11" fill="${ink(ctr)}" opacity=".85">${esc(cut(ctr.role, 16))}</text>` : ''}</g>`
      : `<circle cx="${c}" cy="${c}" r="${R0}" fill="var(--blk)"/><text x="${c}" y="${c + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${esc(cut(S.cur.name, 14))}</text>`;
    const draw = (n, a0, a1) => { const ring = n.depth - (one ? 1 : 0); if (ring >= 0) { const r0 = R0 + ring * RW + 2, r1 = r0 + RW - 4; const m = (a0 + a1) / 2, rm = (r0 + r1) / 2; const span = (a1 - a0) * rm; const lab = span > 40 ? cut(n.label, Math.max(4, Math.floor(span / 8))) : '';
        out += `<g data-n="${n.id}"><path d="${arc(a0, a1, r0, r1)}" fill="${fill(n)}" stroke="var(--bg)" stroke-width="2"/>${lab ? `<text x="${c + Math.cos(m) * rm}" y="${c + Math.sin(m) * rm + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="${ink(n)}">${esc(lab)}</text>` : ''}<title>${esc(n.label)}${n.role ? ' · ' + esc(n.role) : ''}</title></g>`; }
      let a = a0; n.kids.forEach(k => { const b = a + (a1 - a0) * k.leaves / n.leaves; draw(k, a, b); a = b; }); };
    if (one) draw(ctr, -Math.PI / 2, Math.PI * 1.5); else { let a = -Math.PI / 2; T.roots.forEach(r => { const b = a + Math.PI * 2 * r.leaves / T.leaves; draw(r, a, b); a = b; }); }
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" role="img" aria-label="Organigramma ad anelli">${out}</svg>`;
  }
  const card = n => `<div class="orgCard" data-n="${n.id}" style="background:${fill(n)};color:${ink(n)}"><b>${esc(n.label)}</b>${n.role ? `<small>${esc(n.role)}</small>` : ''}</div>`;
  function pyramid(T) { const L = []; T.N.forEach(n => (L[n.depth] = L[n.depth] || []).push(n)); L.forEach(l => l.sort((a, b) => a.x - b.x)); return `<div class="orgPy">${L.map(l => `<div class="lv">${l.map(card).join('')}</div>`).join('')}</div>`; }
  function columns(T) {
    const heads = T.roots.length === 1 ? T.roots[0].kids : T.roots; const top = T.roots.length === 1 ? card(T.roots[0]) : '';
    const desc = (n, d) => n.kids.map(k => `<div class="it" data-n="${k.id}" style="margin-left:${d * 12}px;border-left:4px solid ${fill(k)}">${esc(k.label)}${k.role ? `<small>${esc(k.role)}</small>` : ''}</div>` + desc(k, d + 1)).join('');
    return `${top ? `<div style="display:flex;justify-content:center;margin-bottom:12px">${top}</div>` : ''}<div class="orgCols">${heads.map(h => `<div class="orgCol">${card(h)}${desc(h, 0)}</div>`).join('') || '<p class="note">Aggiungi persone sotto al vertice per vedere le colonne.</p>'}</div>`;
  }
  function nested(T) { const box = n => `<div class="orgNest" data-n="${n.id}" style="border-color:${fill(n)};background:color-mix(in srgb, ${fill(n)} 10%, var(--bg))"><div class="hd"><b>${esc(n.label)}</b>${n.role ? `<small>${esc(n.role)}</small>` : ''}</div>${n.kids.length ? `<div class="ch">${n.kids.map(box).join('')}</div>` : ''}</div>`; return `<div style="display:grid;gap:10px">${T.roots.map(box).join('')}</div>`; }
  function list(T) { const li = n => `<li><span class="it" data-n="${n.id}"><span class="dot" style="background:${fill(n)}"></span><b>${esc(n.label)}</b>${n.role ? `<small class="note">${esc(n.role)}</small>` : ''}</span>${n.kids.length ? `<ul>${n.kids.map(li).join('')}</ul>` : ''}</li>`; return `<ul class="orgList">${T.roots.map(li).join('')}</ul>`; }
  function stage() {
    if (!S.nodes.length) return `<div class="orgEmpty">${admin() ? 'Ancora vuoto. Aggiungi la prima persona o importa il tuo team.' : 'L\'amministratore non ha ancora disegnato l\'organigramma.'}</div>`;
    const T = tree(), v = view();
    return v === 'oriz' ? svgTree(T, true) : v === 'cerchio' ? svgRadial(T) : v === 'anelli' ? svgSun(T) : v === 'piramide' ? pyramid(T) : v === 'colonne' ? columns(T) : v === 'nidi' ? nested(T) : v === 'elenco' ? list(T) : svgTree(T, false);
  }

  /* ---------- disegno della sezione ---------- */
  async function draw() {
    const sec = $('v-collaboratori'); if (!sec) return; let box = $('orgBox');
    if (!box) { box = document.createElement('div'); box.id = 'orgBox'; sec.appendChild(box); }
    const { me } = dc(); if (!me || !isPro()) { box.innerHTML = ''; return; }
    if (!S) box.innerHTML = '<h2>Organigramma</h2><p class="note">Carico…</p>';
    S = await load();
    if (S.off) { box.innerHTML = '<h2>Organigramma</h2><p class="note">Si attiva con l\'aggiornamento del database (step 32).</p>'; return; }
    paint();
  }
  function paint() {
    const box = $('orgBox'); if (!box || !S) return; const { me } = dc(); const mine = S.charts.filter(c => c.owner_id === me.id), other = S.charts.filter(c => c.owner_id !== me.id);
    const A = admin(), v = view();
    box.innerHTML = `<h2>Organigramma</h2><p class="sub" style="margin:0">Chi fa cosa nello studio, in un'azienda cliente o in un gruppo. Lo modifica solo l'amministratore; i collaboratori lo vedono se lo rendi visibile al team.</p>
      <div class="orgTop">${S.charts.length > 1 ? `<label class="note" style="display:flex;gap:6px;align-items:center">Organigramma<select data-org="pick" data-nosearch>${mine.length ? `<optgroup label="I miei">${mine.map(c => `<option value="${c.id}" ${S.cur && c.id === S.cur.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>` : ''}${other.length ? `<optgroup label="Del mio studio (sola lettura)">${other.map(c => `<option value="${c.id}" ${S.cur && c.id === S.cur.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>` : ''}</select></label>` : S.cur ? `<b>${esc(S.cur.name)}</b>` : ''}${S.cur && !A ? ' <span class="note">Sola lettura: lo modifica l\'amministratore</span>' : ''}
        <button type="button" class="btn ghost" data-org="new">Nuovo organigramma</button>
        ${A ? `<button type="button" class="btn ghost" data-org="rename">Rinomina</button><label class="note" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-org="shared" ${S.cur.shared ? 'checked' : ''}> Visibile ai collaboratori</label><button type="button" class="btn ghost" data-org="delchart">Elimina</button>` : ''}</div>
      ${S.cur ? `<div class="orgV" role="tablist" aria-label="Vista">${VIEWS.map(x => `<button type="button" role="tab" data-orgv="${x[0]}" class="${v === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}${A && v !== S.cur.view ? '<button type="button" data-org="saveview" style="border-style:dashed">Usa come vista per tutti</button>' : ''}</div>
      ${A ? `<div class="orgTop"><button type="button" class="btn" data-org="add">Persona o ruolo</button>${S.team.length || true ? '<button type="button" class="btn ghost" data-org="team">Importa il mio team</button>' : ''}${S.groups.length ? '<button type="button" class="btn ghost" data-org="group">Crea da un gruppo di clienti</button>' : ''}<span class="note">Tocca un riquadro per modificarlo o spostarlo.</span></div>` : ''}
      <div class="orgStage ${A ? 'ed' : ''}" data-org="stage">${stage()}</div>` : `<div class="orgEmpty">Nessun organigramma. Crea il primo: puoi partire dal tuo team con un tocco.</div>`}`;
  }

  /* ---------- modifica (solo amministratore) ---------- */
  function dlg(html, onClick) {
    const o = document.createElement('div'); o.className = 'clxOv'; o.innerHTML = `<div class="clxDl" role="dialog">${html}</div>`; document.body.appendChild(o);
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x="close"]')) return o.remove(); onClick && onClick(e, o, () => o.remove()); });
    return o;
  }
  const descendants = id => { const out = new Set([id]); let grow = true; while (grow) { grow = false; S.nodes.forEach(n => { if (n.parent_id && out.has(n.parent_id) && !out.has(n.id)) { out.add(n.id); grow = true; } }); } return out; };
  function nodeDialog(n) {
    const isNew = !n.id; const { prof } = dc(); const bad = n.id ? descendants(n.id) : new Set();
    const link = n.person_kind === 'me' ? 'me' : n.person_kind && n.person_id ? n.person_kind + ':' + n.person_id : '';
    dlg(`<h3>${isNew ? 'Nuova persona o ruolo' : 'Modifica'}</h3>
      <div class="row2"><label>Nome<input data-f="l" maxlength="80" value="${esc(n.label || '')}" placeholder="es. Marco Bianchi o Reparto vendite"></label><label>Ruolo<input data-f="r" maxlength="80" value="${esc(n.role || '')}" placeholder="es. Nutrizionista, Responsabile"></label></div>
      <div class="row2"><label>Sotto a<select data-f="p"><option value="">Nessuno (vertice)</option>${S.nodes.filter(x => !bad.has(x.id)).map(x => `<option value="${x.id}" ${x.id === n.parent_id ? 'selected' : ''}>${esc(x.label)}${x.role ? ' · ' + esc(x.role) : ''}</option>`).join('')}</select></label>
      <label>Collega a una persona dell'app<select data-f="k"><option value="">Nessuno</option><option value="me" ${link === 'me' ? 'selected' : ''}>Io (${esc(prof.name || 'amministratore')})</option>${S.team.length ? `<optgroup label="Collaboratori">${S.team.map(m => `<option value="team:${m.member_id}" ${link === 'team:' + m.member_id ? 'selected' : ''}>${esc(m.name || 'Collaboratore')}</option>`).join('')}</optgroup>` : ''}${S.cl.length ? `<optgroup label="Clienti">${S.cl.map(c => `<option value="client:${c.id}" ${link === 'client:' + c.id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</optgroup>` : ''}</select></label></div>
      <label>Colore</label><div style="display:flex;gap:8px;flex-wrap:wrap">${['', ...COLORS].map(c => `<button type="button" data-col="${c}" title="${c ? c : 'Automatico per livello'}" style="width:32px;height:32px;border-radius:50%;cursor:pointer;border:3px solid ${(n.color || '') === c ? 'var(--ink)' : 'transparent'};background:${c || 'linear-gradient(135deg,#0b0d12,#1572e8,#e7f1fd)'}"></button>`).join('')}</div>
      <div class="act">${isNew ? '' : '<button type="button" class="btn ghost" data-del style="margin-right:auto">Elimina</button>'}<button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>${isNew ? 'Aggiungi' : 'Salva'}</button></div>`, async (e, o, close) => {
      const { sb } = dc(); const col = e.target.closest('[data-col]');
      if (col) { n.color = col.dataset.col; o.querySelectorAll('[data-col]').forEach(b => b.style.borderColor = b === col ? 'var(--ink)' : 'transparent'); return; }
      const g = k => o.querySelector(`[data-f="${k}"]`);
      const k = g('k').value; const kAuto = () => { if (!k) return ''; if (k === 'me') return prof.name || ''; const [t, id] = k.split(':'); return t === 'team' ? (S.team.find(m => m.member_id === id) || {}).name : (S.cl.find(c => c.id === id) || {}).name; };
      if (e.target.closest('[data-del]')) {
        if (!confirm(`Eliminare «${n.label}»? Chi sta sotto sale di un livello.`)) return;
        const up = await sb.from('org_nodes').update({ parent_id: n.parent_id || null }).eq('parent_id', n.id); if (up.error) return toast('Non eliminato: ' + up.error.message);
        const r = await sb.from('org_nodes').delete().eq('id', n.id); if (r.error) return toast('Non eliminato: ' + r.error.message);
        close(); return draw();
      }
      if (!e.target.closest('[data-ok]')) return;
      const row = { label: (g('l').value.trim() || kAuto() || '').slice(0, 80), role: g('r').value.trim().slice(0, 80), parent_id: g('p').value ? +g('p').value : null, color: n.color || '',
        person_kind: k ? k.split(':')[0] : '', person_id: k && k !== 'me' ? k.split(':')[1] : k === 'me' ? dc().me.id : null };
      if (!row.label) return toast('Scrivi il nome');
      const r = isNew ? await sb.from('org_nodes').insert({ ...row, chart_id: S.cur.id, pos: S.nodes.length }) : await sb.from('org_nodes').update(row).eq('id', n.id);
      if (r.error) return toast('Non salvato: ' + r.error.message);
      close(); draw();
    });
  }
  async function importTeam() {
    const { sb, me, prof } = dc(); let root = S.nodes.find(n => n.person_kind === 'me');
    if (!root) { const r = await sb.from('org_nodes').insert({ chart_id: S.cur.id, label: prof.name || 'Titolare', role: 'Titolare', person_kind: 'me', person_id: me.id, pos: 0 }).select().single(); if (r.error) return toast('Non importato: ' + r.error.message); root = r.data; }
    const have = new Set(S.nodes.filter(n => n.person_kind === 'team').map(n => n.person_id));
    const add = S.team.filter(m => !have.has(m.member_id)).map((m, i) => ({ chart_id: S.cur.id, parent_id: root.id, label: m.name || 'Collaboratore', role: m.role_label || 'Collaboratore', person_kind: 'team', person_id: m.member_id, pos: S.nodes.length + i + 1 }));
    if (add.length) { const r = await sb.from('org_nodes').insert(add); if (r.error) return toast('Non importato: ' + r.error.message); }
    toast(add.length ? `Aggiunti ${add.length} collaboratori` : S.team.length ? 'Il team è già tutto dentro' : 'Aggiunto il vertice: invita i collaboratori dalla sezione qui sopra'); draw();
  }
  function fromGroup() {
    dlg(`<h3>Crea da un gruppo di clienti</h3><p class="note" style="margin:0">Il gruppo diventa il vertice, i sottogruppi i reparti, i clienti le persone. Utile per un'azienda o una squadra che segui.</p>
      <label>Gruppo<select data-g data-nosearch>${S.groups.filter(g => !g.parent_id).map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></label>
      <div class="act"><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>Crea</button></div>`, async (e, o, close) => {
      if (!e.target.closest('[data-ok]')) return; const { sb } = dc(); const gid = +o.querySelector('[data-g]').value; const nm = id => (S.cl.find(c => c.id === id) || {}).name || 'Cliente';
      const ins = async row => { const r = await sb.from('org_nodes').insert({ chart_id: S.cur.id, ...row }).select().single(); if (r.error) throw r.error; return r.data; };
      try {
        const make = async (g, parent) => { const n = await ins({ parent_id: parent, label: g.name.slice(0, 80), role: parent ? 'Reparto' : 'Gruppo' });
          const subs = S.groups.filter(x => x.parent_id === g.id); const inSub = new Set(S.members.filter(m => subs.some(s => s.id === m.group_id)).map(m => m.client_id));
          const ppl = S.members.filter(m => m.group_id === g.id && !inSub.has(m.client_id)).map(m => ({ chart_id: S.cur.id, parent_id: n.id, label: nm(m.client_id).slice(0, 80), role: '', person_kind: 'client', person_id: m.client_id }));
          if (ppl.length) { const r = await sb.from('org_nodes').insert(ppl); if (r.error) throw r.error; }
          for (const s of subs) await make(s, n.id); };
        await make(S.groups.find(g => g.id === gid), null); close(); toast('Organigramma creato dal gruppo'); draw();
      } catch (er) { toast('Non creato: ' + (er.message || er)); }
    });
  }

  document.addEventListener('click', async e => {
    const box = e.target.closest('#orgBox'); if (!box || !S) return; const { sb, me } = dc();
    const vb = e.target.closest('[data-orgv]'); if (vb) { viewLocal = vb.dataset.orgv; LSset('view:' + S.cur.id, viewLocal); return paint(); }
    const nd = e.target.closest('[data-n]'); if (nd && admin() && e.target.closest('[data-org="stage"]')) { const n = S.nodes.find(x => x.id === +nd.dataset.n); if (n) nodeDialog({ ...n }); return; }
    const b = e.target.closest('[data-org]'); if (!b) return; const a = b.dataset.org;
    if (a === 'new') {
      dlg(`<h3>Nuovo organigramma</h3><label>Nome<input data-nm maxlength="80" placeholder="es. Studio Davide, Azienda Rossi Spa"></label><label>Tipo<select data-k data-nosearch><option value="team">Il mio studio / team</option><option value="azienda">Azienda cliente</option><option value="gruppo">Gruppo o squadra</option></select></label>
        <div class="act"><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>Crea</button></div>`, async (ev, o, close) => {
        if (!ev.target.closest('[data-ok]')) return; const name = o.querySelector('[data-nm]').value.trim(); if (!name) return toast('Scrivi il nome');
        const r = await sb.from('org_charts').insert({ owner_id: me.id, name, kind: o.querySelector('[data-k]').value }).select().single(); if (r.error) return toast('Non creato: ' + r.error.message);
        sel = r.data.id; viewLocal = null; close(); draw();
      });
    } else if (a === 'rename') { const n = prompt('Nuovo nome', S.cur.name); if (!n || !n.trim()) return; const r = await sb.from('org_charts').update({ name: n.trim().slice(0, 80), updated_at: new Date().toISOString() }).eq('id', S.cur.id); if (r.error) return toast(r.error.message); draw(); }
    else if (a === 'shared') { const r = await sb.from('org_charts').update({ shared: b.checked }).eq('id', S.cur.id); if (r.error) { b.checked = !b.checked; return toast(r.error.message); } S.cur.shared = b.checked; toast(b.checked ? 'Lo vedono i collaboratori' : 'Lo vedi solo tu'); }
    else if (a === 'delchart') { if (!confirm(`Eliminare l'organigramma «${S.cur.name}»?`)) return; const r = await sb.from('org_charts').delete().eq('id', S.cur.id); if (r.error) return toast(r.error.message); sel = null; draw(); }
    else if (a === 'saveview') { const r = await sb.from('org_charts').update({ view: view() }).eq('id', S.cur.id); if (r.error) return toast(r.error.message); S.cur.view = view(); toast('Vista salvata per tutti'); paint(); }
    else if (a === 'add') nodeDialog({ parent_id: (S.nodes.find(n => !n.parent_id) || {}).id || null });
    else if (a === 'team') importTeam();
    else if (a === 'group') fromGroup();
  });
  document.addEventListener('change', e => { const s = e.target.closest('#orgBox [data-org="pick"]'); if (!s) return; sel = +s.value; viewLocal = LSget('view:' + sel, null); draw(); });

  const go = () => { if (location.hash === '#collaboratori') setTimeout(draw, 50); };
  addEventListener('hashchange', go);
  addEventListener('dc-auth', () => { S = null; go(); });
  if (window.DC && dc().me) go();
  window.ORGCHART = { draw, views: VIEWS };
})();
