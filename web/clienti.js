/* Clienti del coach: foto/avatar ovunque compare il nome, icona chat accanto al nome, colonne della tabella a scelta
   (anche colonne personalizzate con valori modificabili), gruppi e sottogruppi come filtri (Clienti e Dashboard),
   vista elenco / griglia / tabella / task, task con scadenza assegnabili ai collaboratori.
   Lato cliente: avatar a scelta nel proprio profilo (profiles.prefs.av).
   Tabelle: profiles, coach_clients (av, fields), client_groups, group_members, client_tasks (assignee_id, client_name, note),
   team_members. SQL: supabase/clienti_org.sql (step 32). Ganci: window.CLX usato da coachapp.js. */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const ini = n => String(n || '?').split(/\s+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase();
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const DAY = 864e5;
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const ago = d => { if (!d) return '–'; const t = new Date(d), n = Math.floor((Date.now() - t) / DAY); return n <= 0 ? 'oggi' : n === 1 ? 'ieri' : n < 30 ? n + ' giorni fa' : t.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }); };
  const fmtD = d => d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const LS = { get: (k, d) => { try { const v = localStorage.getItem('clx:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('clx:' + k, JSON.stringify(v)); } catch (e) {} } };
  function savePref(k, v) { LS.set(k, v); const d = dc(); if (d.sb && d.me && d.prof) { const prefs = Object.assign({}, d.prof.prefs || {}, { ['clx_' + k]: v }); d.prof.prefs = prefs; d.sb.from('profiles').update({ prefs }).eq('id', d.me.id).then(() => {}, () => {}); } }
  const pref = (k, d) => { const p = (dc().prof || {}).prefs || {}; return p['clx_' + k] !== undefined ? p['clx_' + k] : LS.get(k, d); };

  const CHAT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
  /* avatar a scelta: emoji su sfondo colorato */
  const PRESETS = [['leone', '🦁', '#f59e0b'], ['tigre', '🐯', '#ea580c'], ['orso', '🐻', '#92400e'], ['volpe', '🦊', '#f97316'], ['panda', '🐼', '#334155'], ['koala', '🐨', '#64748b'],
    ['aquila', '🦅', '#0b4fb0'], ['delfino', '🐬', '#0891b2'], ['lupo', '🐺', '#475569'], ['unicorno', '🦄', '#a855f7'], ['tartaruga', '🐢', '#15803d'], ['ape', '🐝', '#ca8a04'],
    ['pesi', '🏋️', '#1572e8'], ['yoga', '🧘', '#0d9488'], ['corsa', '🏃', '#dc2626'], ['bici', '🚴', '#16a34a'], ['nuoto', '🏊', '#0284c7'], ['boxe', '🥊', '#b91c1c'],
    ['calcio', '⚽', '#166534'], ['tennis', '🎾', '#65a30d'], ['foglia', '🌿', '#15803d'], ['fuoco', '🔥', '#ea580c'], ['stella', '⭐', '#ca8a04'], ['diamante', '💎', '#1d4ed8']];
  const PRE = Object.fromEntries(PRESETS.map(p => [p[0], { e: p[1], bg: p[2] }]));

  document.head.insertAdjacentHTML('beforeend', `<style>
.clxChat{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;color:var(--blu);background:var(--ice);vertical-align:middle;margin-left:6px;cursor:pointer;flex:none;line-height:0}
.clxChat svg{width:15px;height:15px}.clxChat:hover{background:var(--blu);color:var(--tx-onacc,#fff)}.clxChat:focus-visible{outline:3px solid var(--cry)}
.av.clxE,.ch-av.clxE,.ic.clxE,.accM.clxE,.clxAv.clxE{color:var(--tx-onacc,#fff)!important;background-image:none!important;font-size:1.05em;text-shadow:none}
.av.clxP,.ch-av.clxP,.ic.clxP,.accM.clxP,.clxAv.clxP{background-size:cover!important;background-position:center!important;color:transparent!important}
.clxAv{width:34px;height:34px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:inline-grid;place-items:center;font-weight:700;font-size:13px;flex:none;vertical-align:middle}
.clxNm{display:flex;align-items:center;gap:10px;min-width:0}.clxNm b{overflow:hidden;text-overflow:ellipsis}
.clxBar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:10px 0 6px}
.clxBar button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:999px;padding:7px 13px;font:inherit;font-weight:600;font-size:14px;cursor:pointer}
.clxBar button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}.clxBar button.sub{font-size:13px;padding:5px 11px;border-style:dashed}
.clxBar .clxSep{width:1px;height:22px;background:var(--line);margin:0 4px}
.clxBar button.tool{border-color:transparent;background:var(--ice);color:var(--blu2)}
.clxModes{display:inline-flex;gap:4px;background:var(--ice);border-radius:14px;padding:4px;margin:6px 0 10px}
.clxModes button{border:0;background:none;border-radius:10px;padding:7px 13px;font:inherit;font-weight:700;font-size:14px;color:var(--blu2);cursor:pointer}
.clxModes button.on{background:var(--bg);color:var(--blu);box-shadow:0 1px 4px rgba(11,13,18,.12)}
.clxGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin:8px 0 18px}
.clxCard{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid var(--line);border-radius:18px;padding:14px;background:var(--bg);display:grid;gap:8px;align-content:start;box-shadow:0 2px 0 var(--line)}
.clxCard:hover{border-color:var(--blu)}.clxCard:focus-visible{outline:3px solid var(--cry)}
.clxCard .hd{display:flex;align-items:center;gap:10px}.clxCard .av{width:54px;height:54px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:800;font-size:18px;flex:none}
.clxCard b{font-size:15px;line-height:1.25}.clxCard small{color:var(--mut);font-size:13px;display:block}
.clxTags{display:flex;flex-wrap:wrap;gap:4px}.clxTag{white-space:nowrap;display:inline-block;margin:1px 0;background:var(--ice);color:var(--blu2);border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}
.clxTag.w{background:#fde8e8;color:var(--tx-err,#b42318)}.clxTag.ok{background:#e3f6ee;color:var(--tx-ok,#0f8a5f)}
.clxCell{cursor:pointer;border-radius:8px;padding:2px 4px;margin:-2px -4px;display:inline-block;min-width:22px}.clxCell:hover{background:var(--ice)}
.clxCell.ed{border-bottom:1.5px dashed var(--line)}
.clxOv{position:fixed;inset:0;z-index:9990;background:rgba(11,13,18,.45);display:flex;align-items:flex-end;justify-content:center}
.clxDl{background:var(--bg);color:var(--ink);width:min(620px,100%);max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:16px 16px calc(16px + var(--sab,0px));display:grid;gap:10px;box-shadow:0 -10px 40px rgba(0,0,0,.25)}
@media(min-width:700px){.clxOv{align-items:center}.clxDl{border-radius:22px}}
.clxDl h3{margin:0;font-size:18px}.clxDl label{display:grid;gap:4px;font-size:13px;color:var(--mut)}.clxDl .row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px}
.clxDl .act{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:4px}
.clxPre{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:8px}
.clxPre button{border:2px solid transparent;border-radius:50%;aspect-ratio:1;font-size:24px;cursor:pointer;display:grid;place-items:center;color:var(--tx-onacc,#fff);padding:0}
.clxPre button.on{border-color:var(--ink);box-shadow:0 0 0 2px var(--bg) inset}
.clxCol{display:flex;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:8px 10px}.clxCol span{flex:1}
.clxCol button{border:0;background:var(--ice);border-radius:8px;width:30px;height:30px;cursor:pointer;color:var(--blu2);font-weight:800}
.clxGt{display:grid;gap:6px}.clxGr{display:flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px 10px}.clxGr.sub{margin-left:22px}
.clxGr b{flex:1}.clxGr button{border:0;background:var(--ice);border-radius:9px;padding:6px 10px;cursor:pointer;color:var(--blu2);font:inherit;font-weight:600;font-size:13px}
.clxChk{display:grid;gap:4px;max-height:42vh;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:8px}.clxChk label{display:flex;gap:8px;align-items:center;font-size:15px;color:var(--ink)}
.clxTk{display:grid;gap:8px;margin:8px 0 18px}.clxT{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:var(--bg)}
.clxT input[type=checkbox]{width:22px;height:22px;flex:none}.clxT .g{flex:1;min-width:0}.clxT small{display:block;color:var(--mut);font-size:13px}.clxT.done b{text-decoration:line-through;color:var(--mut)}
.clxT .due{font-size:12px;font-weight:800;border-radius:999px;padding:3px 9px;background:var(--ice);color:var(--blu2);white-space:nowrap}.clxT .due.late{background:#fde8e8;color:var(--tx-err,#b42318)}.clxT .due.today{background:#fff4e0;color:var(--tx-warn,#b45309)}
.clxT .x{border:0;background:none;color:var(--mut);cursor:pointer;font-size:18px}
</style>`);

  /* ---------------- dati ---------------- */
  let X = null, loading = null, ver = 0;
  // Clienti si apre sempre sugli attivi (Davide 26/12): «Tutti» e «Terminati» valgono finché resti nella sezione; gruppi e tipologie restano ricordati
  const base0 = k => k === 'all' || k === 'end' ? 'on' : k;
  const st = { fCl: base0(LS.get('fCl', 'on')), fDash: LS.get('fDash', 'all'), tf: 'open', ta: 'all', tc: '' };
  async function q(p) { try { const r = await p; return r.error ? null : r.data; } catch (e) { return null; } }
  async function load(force) {
    if (X && !force) return X; if (loading) return loading;
    const { sb, me } = dc(); if (!sb || !me || !isPro()) return null;
    loading = (async () => {
      const [cl, cc0, groups, members, tasks, mine, team] = await Promise.all([
        q(sb.from('profiles').select('id,name,avatar_path,created_at,av:prefs->>av').eq('pro_id', me.id).order('name')),
        q(sb.from('coach_clients').select('client_id,ctype,active,notes,av,fields').eq('pro_id', me.id)),
        q(sb.from('client_groups').select('*').eq('pro_id', me.id).order('name')),
        q(sb.from('group_members').select('group_id,client_id')),
        q(sb.from('client_tasks').select('*').eq('pro_id', me.id).order('created_at', { ascending: false })),
        q(sb.from('client_tasks').select('*').eq('assignee_id', me.id).neq('pro_id', me.id).order('created_at', { ascending: false })),
        q(sb.from('team_members').select('member_id,name,role_label,status').eq('owner_id', me.id).in('status', ['active', 'paused']).not('member_id', 'is', null))
      ]);
      const sql31 = cc0 !== null; // colonne nuove presenti
      const cc = sql31 ? cc0 : (await q(sb.from('coach_clients').select('*').eq('pro_id', me.id))) || [];
      const N = { cl: cl || [], cc, groups: groups || [], members: members || [], tasks: tasks || [], mine: mine || [], team: team || [], sql31, url: {} };
      const paths = [...new Set([...N.cl.map(c => c.avatar_path), ...N.cc.map(c => String(c.av || '').startsWith('f:') ? c.av.slice(2) : null)].filter(Boolean))];
      if (paths.length) { const s = await q(sb.storage.from('files').createSignedUrls(paths, 3600 * 6)); (s || []).forEach((u, i) => { if (u && u.signedUrl) N.url[paths[i]] = u.signedUrl; }); }
      X = N; ver++; loading = null; return X;
    })();
    return loading;
  }
  const cMeta = id => (X && X.cc.find(x => x.client_id === id)) || { client_id: id, ctype: '', active: true, notes: '', av: '', fields: {} };
  const cById = id => X && X.cl.find(c => c.id === id);
  const kids = gid => X.groups.filter(g => g.parent_id === gid);
  const subtree = gid => { const out = [gid]; for (let i = 0; i < out.length; i++) kids(out[i]).forEach(k => out.push(k.id)); return out; };
  const groupsOf = cid => X ? X.members.filter(m => m.client_id === cid).map(m => X.groups.find(g => g.id === m.group_id)).filter(Boolean) : [];
  const gPath = g => { const p = g.parent_id && X.groups.find(x => x.id === g.parent_id); return p ? p.name + ' › ' + g.name : g.name; };
  const types = () => X ? [...new Set(X.cc.map(x => x.ctype).filter(Boolean))].sort() : [];
  async function saveMeta(cid, patch) {
    const { sb, me } = dc(); const o = cMeta(cid); const row = { client_id: cid, pro_id: me.id, ctype: o.ctype || '', active: o.active !== false, notes: o.notes || '', ...patch, updated_at: new Date().toISOString() };
    if (X.sql31) { row.av = row.av != null ? row.av : (o.av || ''); row.fields = row.fields || o.fields || {}; } else { delete row.av; delete row.fields; }
    const r = await sb.from('coach_clients').upsert(row); if (r.error) { toast('Non salvato: ' + r.error.message); return false; }
    const ex = X.cc.find(x => x.client_id === cid); ex ? Object.assign(ex, row) : X.cc.push(row);
    const CP = window.COACHPRO && window.COACHPRO.data && window.COACHPRO.data(); if (CP && CP.cc) { const e2 = CP.cc.find(x => x.client_id === cid); const r2 = { client_id: cid, ctype: row.ctype, active: row.active, notes: row.notes }; e2 ? Object.assign(e2, r2) : CP.cc.push(r2); }
    ver++; return true;
  }
  const needSql = () => toast('Serve l\'aggiornamento del database (step 32): poi funziona.');

  /* ---------------- avatar ---------------- */
  function avOf(cid) { // cosa mostrare per un cliente, lato coach
    const c = cById(cid); if (!c) return null; const o = String(cMeta(cid).av || '');
    if (o === 'ini') return { t: ini(c.name) };
    if (o.startsWith('p:') && PRE[o.slice(2)]) return PRE[o.slice(2)];
    if (o.startsWith('f:') && X.url[o.slice(2)]) return { u: X.url[o.slice(2)] };
    const ca = String(c.av || '');
    if (ca.startsWith('p:') && PRE[ca.slice(2)]) return PRE[ca.slice(2)];
    if (c.avatar_path && X.url[c.avatar_path]) return { u: X.url[c.avatar_path] };
    return { t: ini(c.name) };
  }
  function paint(el, a) {
    if (!a) return;
    if (el.dataset.ini == null) el.dataset.ini = el.textContent;
    el.classList.remove('clxE', 'clxP', 'aicP');
    if (a.u) { el.classList.add('clxP'); el.style.backgroundImage = `url("${a.u}")`; el.textContent = el.dataset.ini; }
    else if (a.e) { el.classList.add('clxE'); el.style.backgroundImage = 'none'; el.style.backgroundColor = a.bg; el.textContent = a.e; }
    else { el.style.backgroundImage = ''; el.style.backgroundColor = ''; el.textContent = a.t || el.dataset.ini; }
  }
  const nameMap = () => { const m = {}; X.cl.forEach(c => { const k = norm(c.name); if (k) m[k] = m[k] === undefined ? c.id : null; }); return m; };
  const SKIP_AV = '.acc,.accS,#mnCard,.clxDl,[data-noclx]';
  const NO_CHAT = '#v-messaggi,.clxDl,.lkSo,[data-nochat]';
  function findCid(el, NM) {
    const own = el.dataset.cid || (el.closest('[data-cid]') || {}).dataset?.cid; if (own && UUID.test(own)) return own;
    const tr = el.closest('tr[data-c]'); if (tr && UUID.test(tr.dataset.c)) return tr.dataset.c;
    const p = el.closest('#v-messaggi [data-p]'); if (p && UUID.test(p.dataset.p)) return p.dataset.p;
    const box = el.parentElement; if (!box) return null;
    const b = box.querySelector('b,h1,strong,.nm'); const t = norm(b ? b.textContent : box.textContent);
    if (NM[t]) return NM[t];
    for (const k in NM) if (NM[k] && k.length > 3 && (t.startsWith(k + ' ') || t.endsWith(' ' + k) || t.includes(' ' + k + ' '))) return NM[k];
    return null;
  }
  function decorate(root) {
    if (!X || !isPro()) return; const NM = nameMap();
    root.querySelectorAll('.av,.ch-av,.ic[data-avp],.clxAv').forEach(el => {
      if (el.closest(SKIP_AV)) return;
      const cid = findCid(el, NM); if (!cid || !cById(cid)) return;
      const sig = cid + ':' + ver; if (el.dataset.clxd === sig) return; el.dataset.clxd = sig;
      paint(el, avOf(cid));
      if (el.closest(NO_CHAT) || el.closest('tr[data-c]') || el.closest('.clxCard')) return;
      const box = el.parentElement; const nmEl = box && box.querySelector('b,h1,.nm');
      if (!nmEl || box.querySelector('.clxChat') || (nmEl.parentElement && nmEl.parentElement.querySelector(':scope > .clxChat'))) return;
      nmEl.insertAdjacentHTML('afterend', chatBtn(cid));
    });
  }
  function chatBtn(cid) { const c = cById(cid); return `<span class="clxChat" role="button" tabindex="0" data-clxchat="${esc(cid)}" title="Apri la chat${c ? ' con ' + esc(c.name || '') : ''}" aria-label="Apri la chat${c ? ' con ' + esc(c.name || '') : ''}">${CHAT_SVG}</span>`; }
  const avSpan = (c, cls = 'av') => `<span class="${cls}" data-cid="${esc(c.id)}">${esc(ini(c.name))}</span>`;

  /* lato cliente: il suo avatar scelto (nel suo account) */
  function clientSelf() {
    const { prof } = dc(); if (!prof || isPro()) return; const a = String((prof.prefs || {}).av || '');
    if (!a.startsWith('p:') || !PRE[a.slice(2)]) return;
    document.querySelectorAll('.accM,.acc .av,.accS .av,#xPic').forEach(el => { if (el.dataset.clxd === a) return; el.dataset.clxd = a; paint(el, PRE[a.slice(2)]); });
  }
  function clientPicker() { // dentro "Il mio profilo" (extra.js): scelta dell'avatar
    const pic = $('xPic'); if (!pic || isPro() || document.querySelector('.clxSelf')) return;
    const { prof } = dc(); if (!prof) return; const cur = String((prof.prefs || {}).av || '');
    pic.parentElement.insertAdjacentHTML('afterend', `<div class="clxSelf" style="margin:8px 0 4px"><p class="note" style="margin:0 0 6px">Oppure scegli un avatar (lo vedi tu e il tuo coach):</p>
      <div class="clxPre">${PRESETS.map(p => `<button type="button" data-selfav="p:${p[0]}" style="background:${p[2]}" class="${cur === 'p:' + p[0] ? 'on' : ''}" title="${p[0]}">${p[1]}</button>`).join('')}</div>
      <button type="button" class="chip" data-selfav="" style="margin-top:8px">Usa la mia foto o le iniziali</button></div>`);
  }
  async function setSelfAv(v) {
    const { sb, me, prof } = dc(); const prefs = Object.assign({}, prof.prefs || {}, { av: v }); const r = await sb.from('profiles').update({ prefs }).eq('id', me.id);
    if (r.error) return toast('Non salvato: ' + r.error.message); prof.prefs = prefs; toast(v ? 'Avatar scelto' : 'Torni alla foto');
    document.querySelectorAll('.clxSelf .on').forEach(b => b.classList.remove('on')); const b = document.querySelector(`.clxSelf [data-selfav="${v}"]`); if (b && v) b.classList.add('on');
    document.querySelectorAll('.accM,.acc .av,.accS .av,#xPic').forEach(el => { delete el.dataset.clxd; if (!v) { el.classList.remove('clxE'); el.style.backgroundColor = ''; el.style.backgroundImage = ''; if (el.dataset.ini != null) el.textContent = el.dataset.ini; } });
    if (!v) dispatchEvent(new CustomEvent('dc-auth')); else clientSelf(); dispatchEvent(new Event('dc-photo'));
  }

  /* ---------------- finestre ---------------- */
  function dlg(html, onClick) {
    const o = document.createElement('div'); o.className = 'clxOv'; o.innerHTML = `<div class="clxDl" role="dialog">${html}</div>`;
    document.body.appendChild(o); const close = () => o.remove();
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x="close"]')) return close(); onClick && onClick(e, o, close); });
    o.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    const f = o.querySelector('input:not([type=checkbox]),select,textarea'); if (f && matchMedia('(pointer:fine)').matches) setTimeout(() => f.focus(), 30);
    return o;
  }
  const redraw = () => { if (window.COACHAPP && window.COACHAPP.redraw) window.COACHAPP.redraw(); };

  function avDialog(cid) {
    const c = cById(cid); if (!c) return; if (!X.sql31) return needSql();
    const cur = String(cMeta(cid).av || '');
    dlg(`<h3>Avatar di ${esc(c.name || 'cliente')}</h3><p class="note" style="margin:0">Lo vedi solo tu. Il cliente sceglie il suo nel proprio profilo.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="chip ${cur === '' ? 'on' : ''}" data-av="">Come l'ha scelto il cliente${c.avatar_path ? ' (foto)' : ''}</button><button type="button" class="chip ${cur === 'ini' ? 'on' : ''}" data-av="ini">Iniziali</button>
      <label class="chip" style="cursor:pointer;display:inline-flex;margin:0;color:inherit;font-size:14px">📷 Carica un'immagine<input type="file" accept="image/*" hidden data-up></label></div>
      <div class="clxPre">${PRESETS.map(p => `<button type="button" data-av="p:${p[0]}" style="background:${p[2]}" class="${cur === 'p:' + p[0] ? 'on' : ''}" title="${p[0]}">${p[1]}</button>`).join('')}</div>
      <div class="act"><button type="button" class="btn ghost" data-x="close">Chiudi</button></div>`, async (e, o, close) => {
      const b = e.target.closest('[data-av]'); if (!b) return;
      if (await saveMeta(cid, { av: b.dataset.av })) { close(); refresh(); toast('Avatar aggiornato'); }
    }).querySelector('[data-up]').onchange = async ev => {
      const f = ev.target.files[0]; if (!f) return; const { sb, me } = dc();
      const blob = await shrink(f).catch(() => f); const path = `${cid}/${me.id}/avatar-${Date.now()}.jpg`;
      const r = await sb.storage.from('files').upload(path, blob, { contentType: 'image/jpeg', upsert: true }); if (r.error) return toast('Caricamento non riuscito: ' + (window.ERRIT ? ERRIT(r.error) : r.error.message));
      const s = await sb.storage.from('files').createSignedUrl(path, 3600 * 6); if (s.data) X.url[path] = s.data.signedUrl;
      if (await saveMeta(cid, { av: 'f:' + path })) { document.querySelector('.clxOv')?.remove(); refresh(); toast('Immagine salvata'); }
    };
  }
  function shrink(file) { return new Promise((ok, ko) => { const i = new Image(); i.onload = () => { const s = Math.min(1, 400 / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = Math.round(i.width * s); c.height = Math.round(i.height * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : ko(), 'image/jpeg', .85); URL.revokeObjectURL(i.src); }; i.onerror = ko; i.src = URL.createObjectURL(file); }); }

  /* ---------------- filtri: stato, tipologie, gruppi e sottogruppi ---------------- */
  function match(c, where) {
    const f = where === 'dash' ? st.fDash : st.fCl; const past = () => !!(window.COACHAPP && COACHAPP.past && COACHAPP.past(c.id)); if (f === 'all') return true; if (f === 'end') return past(); if (f === 'on' && past()) return false; if (!X) return true; const m = cMeta(c.id);
    if (f === 'on') return m.active !== false; if (f === 'off') return m.active === false;
    if (f.startsWith('t:')) return m.ctype === f.slice(2);
    if (f.startsWith('g:')) { const ids = subtree(+f.slice(2)); return X.members.some(x => x.client_id === c.id && ids.includes(x.group_id)); }
    if (f === 'task') return X.tasks.some(t => t.client_id === c.id && !t.done_at);
    if (f === 'nog') return !X.members.some(x => x.client_id === c.id);
    return true;
  }
  function bar(where) {
    if (where === 'cl' && mode() === 'task') return '';
    const f = where === 'dash' ? st.fDash : st.fCl; const sel = f.startsWith('g:') ? X && X.groups.find(g => g.id === +f.slice(2)) : null;
    const top = X ? X.groups.filter(g => !g.parent_id) : []; const openP = sel ? (sel.parent_id || sel.id) : null;
    const B = (k, l, cls = '') => `<button type="button" data-clxf="${where}|${esc(k)}" class="${f === k ? 'on' : ''} ${cls}">${esc(l)}</button>`;
    return `<div class="clxBar" data-nochat>${B('all', 'Tutti')}${B('on', 'Attivi')}${B('end', 'Terminati')}${B('off', 'Disattivati')}${X && X.tasks.some(t => !t.done_at) ? B('task', 'Con task aperti') : ''}
      ${types().filter(t => !top.some(g => norm(g.name) === norm(t))).map(t => B('t:' + t, t)).join('')}${top.length ? '<span class="clxSep"></span>' : ''}${top.map(g => B('g:' + g.id, g.name)).join('')}
      ${openP ? kids(openP).map(k => B('g:' + k.id, '↳ ' + k.name, 'sub')).join('') : ''}${top.length ? B('nog', 'Senza gruppo') : ''}
      <span class="clxSep"></span><button type="button" class="tool" data-clx="groups">Gruppi…</button>${where === 'dash' ? '<button type="button" class="tool" data-clx="cols">Colonne…</button>' : ''}</div>`;
  }

  /* ---------------- colonne della tabella ---------------- */
  const yes = v => v ? '<span class="caOk">✓</span>' : '<span class="caNo">–</span>';
  const COLS = {
    last: { l: 'Ultimo allenamento', v: ({ i }) => ago(i.logs[0] && i.logs[0].done_at), a: 'wk' },
    dia: { l: 'Diario 7 gg', v: ({ i }) => i.diaryDays + '/7', a: 'dia' },
    msg: { l: 'Ultimo messaggio', v: ({ i }) => ago(i.lastMsg) + (i.unread ? ` <span class="caW">· ${i.unread} nuovi</span>` : ''), a: 'chat' },
    meal: { l: 'Piano', v: ({ i }) => yes(i.meal), a: 'meal' },
    wk: { l: 'Scheda', v: ({ i }) => yes(i.wk.length), a: 'wk' },
    supp: { l: 'Integrazione', v: ({ i }) => yes(i.supp), a: 'supp' },
    sub: { l: 'Abbonamento', v: ({ i }) => i.sub ? esc(i.sub.status === 'active' ? i.sub.name || 'Attivo' : i.sub.status === 'pending' ? 'Richiesta' : 'In pausa') : '<span class="caNo">–</span>', a: 'csub' },
    subend: { l: 'Scadenza abbonamento', v: ({ i }) => i.sub && i.sub.end_date ? (i.sub.end_date < iso(new Date()) ? `<span class="caW">${fmtD(i.sub.end_date)}</span>` : fmtD(i.sub.end_date)) : '<span class="caNo">–</span>', a: 'csub' },
    type: { l: 'Tipologia', v: ({ c }) => esc(cMeta(c.id).ctype) || '<span class="caNo">–</span>', a: 'e:type', ed: 1 },
    state: { l: 'Stato', v: ({ c }) => cMeta(c.id).active === false ? '<span class="caNo">Disattivato</span>' : 'Attivo', a: 'e:state', ed: 1 },
    groups: { l: 'Gruppi', v: ({ c }) => groupsOf(c.id).map(g => `<span class="clxTag">${esc(g.name)}</span>`).join(' ') || '<span class="caNo">–</span>', a: 'e:groups', ed: 1 },
    tasks: { l: 'Task', v: ({ c }) => { const T = X.tasks.filter(t => t.client_id === c.id && !t.done_at); if (!T.length) return '<span class="caNo">–</span>'; const d = T.map(t => t.due).filter(Boolean).sort()[0]; return `${T.length}${d ? ` · <span class="${d < iso(new Date()) ? 'caW' : ''}">${fmtD(d)}</span>` : ''}`; }, a: 'e:tasks', ed: 1 },
    forms: { l: 'Questionari da leggere', v: ({ i }) => { const n = i.forms.filter(f => f.status === 'done' && !f.seen_at).length; return n ? `<span class="caW">${n}</span>` : '<span class="caNo">0</span>'; }, a: 'go:anamnesi' },
    unread: { l: 'Messaggi da leggere', v: ({ i }) => i.unread ? `<span class="caW">${i.unread}</span>` : '<span class="caNo">0</span>', a: 'chat' },
    notes: { l: 'Note', v: ({ c }) => esc(String(cMeta(c.id).notes || '').slice(0, 60)) || '<span class="caNo">–</span>', a: 'e:notes', ed: 1 },
    since: { l: 'Cliente dal', v: ({ c }) => fmtD(c.created_at), a: null }
  };
  const DEF_COLS = ['last', 'dia', 'msg', 'meal', 'wk', 'sub'];
  const fieldsDef = () => pref('fields', []);
  const cols = () => { const F = fieldsDef().map(f => 'f:' + f.k); return pref('cols', DEF_COLS).filter(k => COLS[k] || F.includes(k)); };
  function colDef(k) {
    if (COLS[k]) return COLS[k]; const f = fieldsDef().find(x => 'f:' + x.k === k); if (!f) return null;
    return { l: f.l, ed: 1, a: 'e:' + k, v: ({ c }) => { const v = (cMeta(c.id).fields || {})[f.k]; if (v == null || v === '') return '<span class="caNo">–</span>'; return f.t === 'check' ? (v ? '<span class="caOk">✓</span>' : '<span class="caNo">–</span>') : f.t === 'date' ? fmtD(v) : esc(v); } };
  }
  function table(C) {
    if (!C.length) return '<p class="note">Nessun cliente con questo filtro.</p>';
    const K = cols().map(k => [k, colDef(k)]).filter(x => x[1]);
    return `<div class="c" style="overflow-x:auto;padding:6px 8px"><table class="caT"><tr><th>Cliente</th>${K.map(([, d]) => `<th>${esc(d.l)}</th>`).join('')}</tr>
      ${C.map(x => `<tr data-c="${esc(x.c.id)}"><td><span class="clxNm">${avSpan(x.c, 'clxAv')}<b>${esc(x.c.name || 'Senza nome')}</b>${chatBtn(x.c.id)}</span></td>${K.map(([k, d]) => `<td>${d.a ? `<span class="clxCell ${d.ed ? 'ed' : ''}" data-clxc="${esc(d.a)}|${esc(x.c.id)}|${esc(k)}" title="${d.ed ? 'Modifica' : 'Apri'}">${d.v(x)}</span>` : d.v(x)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }
  function colsDialog() {
    const all = () => [...Object.keys(COLS), ...fieldsDef().map(f => 'f:' + f.k)];
    const draw = o => { const on = cols(); const rest = all().filter(k => !on.includes(k));
      o.querySelector('[data-cl]').innerHTML = `${on.map((k, j) => `<div class="clxCol"><input type="checkbox" checked data-ck="${esc(k)}"><span>${esc(colDef(k).l)}${k.startsWith('f:') ? ' <small class="note">(tua)</small>' : ''}</span><button type="button" data-mv="${j}|-1" aria-label="Su">↑</button><button type="button" data-mv="${j}|1" aria-label="Giù">↓</button>${k.startsWith('f:') ? `<button type="button" data-delf="${esc(k.slice(2))}" aria-label="Elimina colonna">✕</button>` : ''}</div>`).join('')}
        ${rest.map(k => `<div class="clxCol"><input type="checkbox" data-ck="${esc(k)}"><span>${esc(colDef(k).l)}${k.startsWith('f:') ? ' <small class="note">(tua)</small>' : ''}</span>${k.startsWith('f:') ? `<button type="button" data-delf="${esc(k.slice(2))}" aria-label="Elimina colonna">✕</button>` : ''}</div>`).join('')}`; };
    const o = dlg(`<h3>Colonne della tabella clienti</h3><p class="note" style="margin:0">Scegli cosa vedere a destra del nome e in che ordine. Tocca una cella per aprire o modificare il dato.</p>
      <div class="clxGt" data-cl></div>
      <h3 style="font-size:16px;margin-top:6px">Nuova colonna tua</h3><div class="row2"><label>Nome<input data-nf maxlength="40" placeholder="es. Fase, Livello, Città"></label>
      <label>Tipo<select data-nt data-nosearch><option value="text">Testo</option><option value="num">Numero</option><option value="date">Data</option><option value="check">Sì/No</option><option value="sel">Scelta da elenco</option></select></label></div>
      <label data-no hidden>Voci dell'elenco (separate da virgola)<input data-nopt placeholder="es. Base, Intermedio, Avanzato"></label>
      <div class="act"><button type="button" class="btn ghost" data-addf>Aggiungi colonna</button><button type="button" class="btn ghost" data-reset>Ripristina</button><button type="button" class="btn" data-x="close">Fatto</button></div>`, (e, o) => {
      const ck = e.target.closest('[data-ck]'), mv = e.target.closest('[data-mv]'), df = e.target.closest('[data-delf]');
      let on = cols();
      if (ck) { const k = ck.dataset.ck; on = ck.checked ? [...on, k] : on.filter(x => x !== k); savePref('cols', on); }
      else if (mv) { const [j, d] = mv.dataset.mv.split('|').map(Number); const t = j + d; if (t < 0 || t >= on.length) return; [on[j], on[t]] = [on[t], on[j]]; savePref('cols', on); }
      else if (df) { if (!confirm('Eliminare questa colonna? I valori scritti restano salvati ma non si vedono più.')) return; savePref('fields', fieldsDef().filter(f => f.k !== df.dataset.delf)); savePref('cols', on.filter(x => x !== 'f:' + df.dataset.delf)); }
      else if (e.target.closest('[data-reset]')) savePref('cols', DEF_COLS);
      else if (e.target.closest('[data-addf]')) {
        if (!X.sql31) return needSql();
        const l = o.querySelector('[data-nf]').value.trim(); if (!l) return toast('Scrivi il nome della colonna');
        const t = o.querySelector('[data-nt]').value; const opts = t === 'sel' ? o.querySelector('[data-nopt]').value.split(',').map(s => s.trim()).filter(Boolean) : undefined;
        if (t === 'sel' && !opts.length) return toast('Scrivi le voci dell\'elenco');
        const k = 'c' + Date.now().toString(36); savePref('fields', [...fieldsDef(), { k, l, t, opts }]); savePref('cols', [...on, 'f:' + k]); o.querySelector('[data-nf]').value = '';
      } else return;
      draw(o); redraw();
    });
    o.querySelector('[data-nt]').onchange = ev => { o.querySelector('[data-no]').hidden = ev.target.value !== 'sel'; };
    draw(o);
  }
  async function cellEdit(kind, cid) {
    const c = cById(cid); if (!c) return; const m = cMeta(cid); const nm = esc(c.name || 'cliente');
    if (kind === 'groups') return memberDialog(cid);
    if (kind === 'tasks') return taskDialog({ client_id: cid });
    if (kind === 'state') { if (await saveMeta(cid, { active: m.active === false })) { toast(m.active === false ? 'Cliente disattivato' : 'Cliente riattivato'); refresh(); } return; }
    if (kind === 'type' || kind === 'notes') {
      const T = types();
      dlg(`<h3>${kind === 'type' ? 'Tipologia' : 'Note'} · ${nm}</h3>${kind === 'type' ? `<label>Tipologia<input data-v list="clxTy" value="${esc(m.ctype)}" maxlength="60" placeholder="es. Online, In presenza"></label><datalist id="clxTy">${T.map(t => `<option value="${esc(t)}">`).join('')}</datalist>` : `<label>Note (le vedi solo tu)<textarea data-v rows="5">${esc(m.notes)}</textarea></label>`}
        <div class="act"><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>Salva</button></div>`, async (e, o, close) => {
        if (!e.target.closest('[data-ok]')) return; const v = o.querySelector('[data-v]').value.trim();
        if (await saveMeta(cid, kind === 'type' ? { ctype: v } : { notes: v })) { close(); refresh(); toast('Salvato'); }
      });
      return;
    }
    if (kind.startsWith('f:')) {
      if (!X.sql31) return needSql();
      const f = fieldsDef().find(x => x.k === kind.slice(2)); if (!f) return; const v = (m.fields || {})[f.k];
      const inp = f.t === 'check' ? `<label style="flex-direction:row;display:flex;gap:8px;color:inherit;font-size:15px"><input type="checkbox" data-v ${v ? 'checked' : ''}> Sì</label>`
        : f.t === 'sel' ? `<label>${esc(f.l)}<select data-v data-nosearch><option value="">–</option>${(f.opts || []).map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`
        : `<label>${esc(f.l)}<input data-v type="${f.t === 'num' ? 'number' : f.t === 'date' ? 'date' : 'text'}" value="${esc(v == null ? '' : v)}" maxlength="200" step="any"></label>`;
      dlg(`<h3>${esc(f.l)} · ${nm}</h3>${inp}<div class="act"><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>Salva</button></div>`, async (e, o, close) => {
        if (!e.target.closest('[data-ok]')) return; const el = o.querySelector('[data-v]');
        let val = f.t === 'check' ? el.checked : el.value.trim(); if (f.t === 'num' && val !== '') val = +val;
        const fields = Object.assign({}, m.fields || {}, { [f.k]: val }); if (val === '' || val === false) delete fields[f.k];
        if (await saveMeta(cid, { fields })) { close(); refresh(); toast('Salvato'); }
      });
    }
  }

  /* ---------------- gruppi e sottogruppi ---------------- */
  function groupsDialog() {
    const draw = o => { const top = X.groups.filter(g => !g.parent_id);
      const row = (g, sub) => { const n = X.members.filter(m => m.group_id === g.id).length; return `<div class="clxGr ${sub ? 'sub' : ''}"><b>${esc(g.name)}</b><small class="note">${n} ${n === 1 ? 'cliente' : 'clienti'}</small>
        ${'visible' in g ? `<button type="button" data-gv="${g.id}" title="${g.visible ? 'I membri vedono di farne parte. Tocca per renderla una tua categoria privata.' : 'Categoria organizzativa: i clienti non la vedono. Tocca per renderla visibile ai membri.'}">${g.visible ? '👥 Visibile ai clienti' : '🔒 Solo tu'}</button>` : ''}<button type="button" data-gm="${g.id}">Clienti</button>${sub ? '' : `<button type="button" data-gs="${g.id}">Sottogruppo</button>`}<button type="button" data-gr="${g.id}">Rinomina</button><button type="button" data-gd="${g.id}" aria-label="Elimina">✕</button></div>`; };
      o.querySelector('[data-gl]').innerHTML = top.length ? top.map(g => row(g, false) + kids(g.id).map(k => row(k, true)).join('')).join('') : '<p class="note">Nessun gruppo ancora. Creane uno qui sotto: poi lo trovi come filtro in Clienti e in Dashboard.</p>'; };
    const o = dlg(`<h3>Gruppi e sottogruppi di clienti</h3><p class="note" style="margin:0">Servono a riconoscere i clienti a colpo d'occhio e a filtrarli. Sono gli stessi gruppi usati per assegnare schede e questionari. 🔒 Solo tu = categoria organizzativa che i clienti non vedono mai; 👥 Visibile ai clienti = i membri vedono di farne parte (per esempio nella community). I nuovi gruppi partono privati.</p>
      <div class="clxGt" data-gl></div><div class="row2"><label>Nuovo gruppo<input data-gn maxlength="60" placeholder="es. Azienda Rossi, Agonisti, Gennaio 2027"></label></div>
      <div class="act"><button type="button" class="btn ghost" data-gadd>Crea gruppo</button><button type="button" class="btn" data-x="close">Fatto</button></div>`, async (e, o) => {
      const { sb, me } = dc(); const t = e.target;
      if (t.closest('[data-gadd]') || t.closest('[data-gs]')) {
        const parent = t.closest('[data-gs]') ? +t.closest('[data-gs]').dataset.gs : null;
        const name = parent ? prompt('Nome del sottogruppo') : o.querySelector('[data-gn]').value.trim(); if (!name || !name.trim()) return parent ? null : toast('Scrivi il nome del gruppo');
        const r = await sb.from('client_groups').insert({ pro_id: me.id, name: name.trim().slice(0, 60), parent_id: parent }).select().single(); if (r.error) return toast('Non creato: ' + r.error.message);
        X.groups.push(r.data); o.querySelector('[data-gn]').value = ''; ver++;
      } else if (t.closest('[data-gr]')) {
        const g = X.groups.find(x => x.id === +t.closest('[data-gr]').dataset.gr); const name = prompt('Nuovo nome', g.name); if (!name || !name.trim()) return;
        const r = await sb.from('client_groups').update({ name: name.trim().slice(0, 60) }).eq('id', g.id); if (r.error) return toast('Non salvato: ' + r.error.message); g.name = name.trim().slice(0, 60); ver++;
      } else if (t.closest('[data-gd]')) {
        const g = X.groups.find(x => x.id === +t.closest('[data-gd]').dataset.gd); if (!confirm(`Eliminare il gruppo «${g.name}»${kids(g.id).length ? ' e i suoi sottogruppi' : ''}? I clienti restano.`)) return;
        const r = await sb.from('client_groups').delete().eq('id', g.id); if (r.error) return toast('Non eliminato: ' + r.error.message);
        const gone = subtree(g.id); X.groups = X.groups.filter(x => !gone.includes(x.id)); X.members = X.members.filter(m => !gone.includes(m.group_id)); ver++;
        if (gone.includes(+String(st.fCl).slice(2))) st.fCl = 'on'; if (gone.includes(+String(st.fDash).slice(2))) st.fDash = 'all';
      } else if (t.closest('[data-gv]')) {
        const g = X.groups.find(x => x.id === +t.closest('[data-gv]').dataset.gv); const v = !g.visible;
        if (v && !confirm(`Rendere «${g.name}» visibile ai clienti? I suoi membri vedranno di farne parte.`)) return;
        const r = await sb.from('client_groups').update({ visible: v }).eq('id', g.id); if (r.error) return toast('Non salvato: ' + r.error.message); g.visible = v; ver++;
      } else if (t.closest('[data-gm]')) return groupMembers(+t.closest('[data-gm]').dataset.gm);
      else return;
      draw(o); redraw();
    });
    draw(o);
  }
  function groupMembers(gid) {
    const g = X.groups.find(x => x.id === gid); const inG = new Set(X.members.filter(m => m.group_id === gid).map(m => m.client_id));
    dlg(`<h3>Clienti in «${esc(gPath(g))}»</h3><input data-s placeholder="Cerca un cliente" data-nofind><div class="clxChk">${X.cl.map(c => `<label data-n="${esc(norm(c.name))}"><input type="checkbox" value="${esc(c.id)}" ${inG.has(c.id) ? 'checked' : ''}> ${esc(c.name || 'Senza nome')}</label>`).join('')}</div>
      <div class="act"><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>Salva</button></div>`, async (e, o, close) => {
      if (!e.target.closest('[data-ok]')) return; const { sb } = dc();
      const want = new Set([...o.querySelectorAll('.clxChk input:checked')].map(i => i.value));
      const add = [...want].filter(id => !inG.has(id)), del = [...inG].filter(id => !want.has(id));
      if (add.length) { const r = await sb.from('group_members').insert(add.map(client_id => ({ group_id: gid, client_id }))); if (r.error) return toast('Non salvato: ' + r.error.message); }
      if (del.length) { const r = await sb.from('group_members').delete().eq('group_id', gid).in('client_id', del); if (r.error) return toast('Non salvato: ' + r.error.message); }
      X.members = X.members.filter(m => !(m.group_id === gid && del.includes(m.client_id))).concat(add.map(client_id => ({ group_id: gid, client_id }))); ver++;
      close(); refresh(); toast('Gruppo aggiornato');
    }).querySelector('[data-s]').oninput = ev => { const w = norm(ev.target.value); ev.target.parentElement.querySelectorAll('.clxChk label').forEach(l => { l.hidden = w && !l.dataset.n.includes(w); }); };
  }
  function memberDialog(cid) {
    const c = cById(cid); const mine = new Set(X.members.filter(m => m.client_id === cid).map(m => m.group_id));
    if (!X.groups.length) return groupsDialog();
    dlg(`<h3>Gruppi di ${esc(c.name || 'cliente')}</h3><div class="clxChk">${X.groups.filter(g => !g.parent_id).map(g => [g, ...kids(g.id)]).flat().map(g => `<label style="${g.parent_id ? 'margin-left:22px' : ''}"><input type="checkbox" value="${g.id}" ${mine.has(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('')}</div>
      <div class="act"><button type="button" class="btn ghost" data-gall>Gestisci gruppi…</button><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>Salva</button></div>`, async (e, o, close) => {
      if (e.target.closest('[data-gall]')) { close(); return groupsDialog(); }
      if (!e.target.closest('[data-ok]')) return; const { sb } = dc();
      const want = new Set([...o.querySelectorAll('.clxChk input:checked')].map(i => +i.value));
      const add = [...want].filter(g => !mine.has(g)), del = [...mine].filter(g => !want.has(g));
      if (add.length) { const r = await sb.from('group_members').insert(add.map(group_id => ({ group_id, client_id: cid }))); if (r.error) return toast('Non salvato: ' + r.error.message); }
      if (del.length) { const r = await sb.from('group_members').delete().eq('client_id', cid).in('group_id', del); if (r.error) return toast('Non salvato: ' + r.error.message); }
      X.members = X.members.filter(m => !(m.client_id === cid && del.includes(m.group_id))).concat(add.map(group_id => ({ group_id, client_id: cid }))); ver++;
      close(); refresh(); toast('Gruppi aggiornati');
    });
  }

  /* ---------------- task ---------------- */
  const who = id => { if (!id) return 'Io'; const { me } = dc(); if (me && id === me.id) return 'Io'; const t = X.team.find(m => m.member_id === id); return t ? t.name || 'Collaboratore' : 'Collaboratore'; };
  function dueTag(t) { if (!t.due) return ''; const today = iso(new Date()); const cls = t.done_at ? '' : t.due < today ? 'late' : t.due === today ? 'today' : ''; return `<span class="due ${cls}">${t.due === today ? 'oggi' : (t.due < today && !t.done_at ? 'scaduto · ' : 'entro ') + fmtD(t.due)}</span>`; }
  function tasksHtml() {
    if (!X) return '<p class="note">Carico…</p>';
    const today = iso(new Date()), wk = iso(new Date(Date.now() + 7 * DAY));
    let T = X.tasks.slice();
    if (st.tc) T = T.filter(t => t.client_id === st.tc);
    if (st.ta !== 'all') T = T.filter(t => st.ta === 'me' ? (!t.assignee_id || t.assignee_id === dc().me.id) : t.assignee_id === st.ta);
    T = T.filter(t => st.tf === 'done' ? t.done_at : !t.done_at).filter(t => st.tf === 'late' ? t.due && t.due < today : st.tf === 'week' ? t.due && t.due <= wk : true);
    T.sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0);
    const B = (k, v, l) => `<button type="button" data-clxt="${k}|${esc(v)}" class="${st[k] === v ? 'on' : ''}">${esc(l)}</button>`;
    const late = X.tasks.filter(t => !t.done_at && t.due && t.due < today).length;
    const fc = st.tc && cById(st.tc);
    return `<div class="clxBar" data-nochat>${B('tf', 'open', 'Da fare')}${B('tf', 'late', 'Scaduti' + (late ? ' ' + late : ''))}${B('tf', 'week', 'Entro 7 giorni')}${B('tf', 'done', 'Fatti')}
      ${X.team.length ? '<span class="clxSep"></span>' + B('ta', 'all', 'Tutti') + B('ta', 'me', 'Miei') + X.team.map(m => B('ta', m.member_id, m.name || 'Collaboratore')).join('') : ''}
      ${fc ? `<span class="clxSep"></span><button type="button" class="on" data-clxt="tc|">${esc(fc.name)} ✕</button>` : ''}<span class="clxSep"></span><button type="button" class="tool" data-clx="task-new">Nuovo task</button></div>
      ${!X.sql31 ? '<p class="note">Per assegnare i task ai collaboratori e aggiungere le note serve l\'aggiornamento del database (step 32).</p>' : ''}
      <div class="clxTk">${T.length ? T.map(t => { const c = cById(t.client_id); return `<div class="clxT ${t.done_at ? 'done' : ''}"><input type="checkbox" data-clxdone="${t.id}" ${t.done_at ? 'checked' : ''} aria-label="Fatto">
        ${c ? avSpan(c, 'clxAv') : ''}<div class="g"><b>${esc(t.title)}</b><small>${c ? `<span data-cid="${esc(c.id)}">${esc(c.name)}</span>` : esc(t.client_name || 'Cliente')}${X.team.length ? ' · a ' + esc(who(t.assignee_id)) : ''}${t.note ? ' · ' + esc(t.note) : ''}</small></div>
        ${c ? chatBtn(c.id) : ''}${dueTag(t)}<button type="button" class="x" data-clxed="${t.id}" aria-label="Modifica" title="Modifica">✎</button><button type="button" class="x" data-clxdel="${t.id}" aria-label="Elimina" title="Elimina">✕</button></div>`; }).join('') : `<p class="note">${st.tf === 'done' ? 'Nessun task fatto.' : 'Niente da fare con questo filtro.'}</p>`}</div>
      ${X.mine.length ? `<h2 style="font-size:18px">Assegnati a te dallo studio</h2><div class="clxTk">${X.mine.filter(t => st.tf === 'done' ? t.done_at : !t.done_at).map(t => `<div class="clxT ${t.done_at ? 'done' : ''}"><input type="checkbox" data-clxmine="${t.id}" ${t.done_at ? 'checked' : ''} aria-label="Fatto"><div class="g"><b>${esc(t.title)}</b><small>${esc(t.client_name || 'Cliente dello studio')}${t.note ? ' · ' + esc(t.note) : ''}</small></div>${dueTag(t)}</div>`).join('') || '<p class="note">Niente da fare.</p>'}</div>` : ''}`;
  }
  function taskDialog(t) {
    const isNew = !t.id; const { me } = dc();
    dlg(`<h3>${isNew ? 'Nuovo task' : 'Modifica task'}</h3>
      <label>Cliente<select data-f="c">${X.cl.map(c => `<option value="${esc(c.id)}" ${c.id === t.client_id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</select></label>
      <label>Cosa fare<input data-f="t" maxlength="200" value="${esc(t.title || '')}" placeholder="es. Rivedere il piano dopo il check"></label>
      <div class="row2"><label>Scadenza<input data-f="d" type="date" value="${esc(t.due || '')}"></label>
      ${X.team.length && X.sql31 ? `<label>Assegna a<select data-f="a" data-nosearch><option value="">Io</option>${X.team.map(m => `<option value="${esc(m.member_id)}" ${t.assignee_id === m.member_id ? 'selected' : ''}>${esc(m.name || 'Collaboratore')}${m.role_label ? ' · ' + esc(m.role_label) : ''}${m.status === 'paused' ? ' (in pausa)' : ''}</option>`).join('')}</select></label>` : ''}</div>
      ${X.sql31 ? `<label>Nota (facoltativa)<textarea data-f="n" rows="3" maxlength="1000">${esc(t.note || '')}</textarea></label>` : ''}
      ${X.team.length ? '<p class="note" style="margin:0">Il collaboratore vede il task con il nome del cliente e la nota, e lo segna fatto. Non vede chat e dati del cliente.</p>' : ''}
      <div class="act"><button type="button" class="btn ghost" data-x="close">Annulla</button><button type="button" class="btn" data-ok>${isNew ? 'Crea task' : 'Salva'}</button></div>`, async (e, o, close) => {
      if (!e.target.closest('[data-ok]')) return; const g = k => o.querySelector(`[data-f="${k}"]`); const { sb } = dc();
      const cid = g('c').value, title = g('t').value.trim(); if (!title) return toast('Scrivi cosa fare');
      const row = { client_id: cid, title, due: g('d').value || null };
      if (X.sql31) { row.client_name = String((cById(cid) || {}).name || '').slice(0, 120); row.note = g('n') ? g('n').value.trim() : ''; row.assignee_id = g('a') && g('a').value ? g('a').value : null; }
      const r = isNew ? await sb.from('client_tasks').insert({ ...row, pro_id: me.id }).select().single() : await sb.from('client_tasks').update(row).eq('id', t.id).select().single();
      if (r.error) return toast('Non salvato: ' + r.error.message);
      if (isNew) X.tasks.unshift(r.data); else Object.assign(X.tasks.find(x => x.id === t.id) || {}, r.data);
      syncCP(); ver++; close(); refresh(); toast(isNew ? 'Task creato' : 'Task salvato');
    });
  }
  function syncCP() { const CP = window.COACHPRO && window.COACHPRO.data && window.COACHPRO.data(); if (CP && CP.tasks) CP.tasks = X.tasks.map(t => ({ ...t })); }

  /* ---------------- viste dei clienti ---------------- */
  const mode = () => LS.get('mode', 'list');
  function modes() { const m = mode(); return `<div class="clxModes" role="tablist" data-nochat>${[['list', 'Elenco'], ['grid', 'Griglia'], ['table', 'Tabella'], ['task', 'Task']].map(x => `<button type="button" role="tab" data-clxm="${x[0]}" class="${m === x[0] ? 'on' : ''}">${x[1]}${x[0] === 'task' && X ? ((n => n ? ' · ' + n : '')(X.tasks.filter(t => !t.done_at).length)) : ''}</button>`).join('')}</div>`; }
  function grid(C) {
    if (!C.length) return '<p class="note">Nessun cliente con questo filtro.</p>';
    return `<div class="clxGrid">${C.map(({ c, i }) => { const m = cMeta(c.id), G = groupsOf(c.id), T = X ? X.tasks.filter(t => t.client_id === c.id && !t.done_at) : [];
      return `<div class="clxCard" role="button" tabindex="0" data-a="cl:${esc(c.id)}"><div class="hd">${avSpan(c)}<div style="min-width:0"><b>${esc(c.name || 'Senza nome')}</b>${chatBtn(c.id)}<small>${esc(m.ctype || '')}${m.active === false ? (m.ctype ? ' · ' : '') + 'disattivato' : ''}</small></div></div>
        ${G.length ? `<div class="clxTags">${G.map(g => `<span class="clxTag">${esc(g.name)}</span>`).join('')}</div>` : ''}
        <small>Ultimo allenamento ${ago(i.logs[0] && i.logs[0].done_at)} · diario ${i.diaryDays}/7</small>
        <div class="clxTags">${i.unread ? `<span class="clxTag w">${i.unread} messaggi</span>` : ''}${T.length ? `<span class="clxTag ${T.some(t => t.due && t.due < iso(new Date())) ? 'w' : ''}">${T.length} task</span>` : ''}<span class="clxTag ${i.meal ? 'ok' : 'w'}">${i.meal ? 'piano ✓' : 'senza piano'}</span><span class="clxTag ${i.wk.length ? 'ok' : 'w'}">${i.wk.length ? 'scheda ✓' : 'senza scheda'}</span>${window.PLANSCHED?PLANSCHED.forClient(c.id).map(s=>`<span class="clxTag ok" title="Invio automatico programmato">📅 ${esc(PLANSCHED.fmt(s.send_at))}</span>`).join(''):''}</div></div>`; }).join('')}</div>`;
  }
  function body(C, listHtml) { const m = mode(); return m === 'grid' ? grid(C) : m === 'table' ? `<div class="clxBar" data-nochat><button type="button" class="tool" data-clx="cols">Colonne…</button></div>` + table(C) : m === 'task' ? `<div id="clxTasks">${tasksHtml()}</div>` : listHtml; }

  addEventListener('dc-plan-schedule', () => refresh());
  if (window.PLANSCHED) PLANSCHED.list().then(() => refresh()).catch(() => {});
  addEventListener('hashchange', () => { if (!/^#clienti/.test(location.hash)) st.fCl = base0(st.fCl); });
  function refresh() { if (/^#(clienti|dashboard)$/.test(location.hash)) redraw(); const tb = $('clxTasks'); if (tb) tb.innerHTML = tasksHtml(); setTimeout(() => decorate(document), 30); }

  /* ---------------- clic ---------------- */
  document.addEventListener('click', async e => {
    const t = e.target;
    const ch = t.closest('[data-clxchat]'); if (ch) { e.preventDefault(); e.stopPropagation(); const id = ch.dataset.clxchat; return window.chatOpen ? window.chatOpen(id) : (location.hash = '#messaggi'); }
    const sf = t.closest('[data-selfav]'); if (sf) { e.preventDefault(); e.stopPropagation(); return setSelfAv(sf.dataset.selfav); }
    if (!isPro()) return;
    const hav = t.closest('#caCl .caH .av'); if (hav && X) { e.stopPropagation(); const cid = hav.dataset.cid || findCid(hav, nameMap()); if (cid) avDialog(cid); return; }
    const f = t.closest('[data-clxf]'); if (f) { e.stopPropagation(); const [w, k] = f.dataset.clxf.split('|'); if (w === 'dash') st.fDash = k; else st.fCl = k; LS.set(w === 'dash' ? 'fDash' : 'fCl', w === 'dash' ? k : base0(k)); return redraw(); }
    const md = t.closest('[data-clxm]'); if (md) { e.stopPropagation(); LS.set('mode', md.dataset.clxm); if (md.dataset.clxm === 'task') await load(); return redraw(); }
    const tf = t.closest('[data-clxt]'); if (tf) { e.stopPropagation(); const [k, v] = tf.dataset.clxt.split('|'); st[k] = v; const tb = $('clxTasks'); if (tb) { tb.innerHTML = tasksHtml(); decorate(tb); } return; }
    const cell = t.closest('[data-clxc]'); if (cell) {
      e.stopPropagation(); const [a, cid, k] = cell.dataset.clxc.split('|'); const name = (cById(cid) || {}).name || 'Cliente';
      if (a.startsWith('e:')) return X ? cellEdit(a.slice(2), cid) : null;
      if (a === 'chat') return window.chatOpen ? window.chatOpen(cid) : (location.hash = '#messaggi');
      if (a === 'meal') return window.mealEditor && window.mealEditor(cid, name);
      if (a === 'supp') return window.suppEditor && window.suppEditor(cid, name);
      if (a === 'wk') return window.trainOpen ? window.trainOpen(cid) : (location.hash = '#allenamento');
      if (a === 'dia') return window.COACHAPP && window.COACHAPP.open(cid, 'dia');
      if (a === 'csub') return window.COACHAPP && window.COACHAPP.csub ? window.COACHAPP.csub(cid) : window.COACHAPP.open(cid);
      if (a.startsWith('go:')) { location.hash = '#' + a.slice(3); return; }
      return void k;
    }
    const b = t.closest('[data-clx]'); if (b) { e.stopPropagation(); await load(); const a = b.dataset.clx;
      if (a === 'groups') groupsDialog(); else if (a === 'cols') colsDialog(); else if (a === 'task-new') taskDialog({ client_id: st.tc || (X.cl[0] || {}).id }); else if (a.startsWith('task-for:')) taskDialog({ client_id: a.slice(9) }); else if (a.startsWith('grp-for:')) memberDialog(a.slice(8)); return; }
    const dn = t.closest('[data-clxdone]'); if (dn) {
      e.stopPropagation(); const id = +dn.dataset.clxdone; const x = X.tasks.find(y => y.id === id); const { sb } = dc(); const v = dn.checked ? new Date().toISOString() : null;
      const r = await sb.from('client_tasks').update({ done_at: v }).eq('id', id); if (r.error) { dn.checked = !dn.checked; return toast('Non salvato: ' + r.error.message); }
      if (x) x.done_at = v; syncCP(); ver++; setTimeout(refresh, 250); return;
    }
    const mn = t.closest('[data-clxmine]'); if (mn) {
      e.stopPropagation(); const id = +mn.dataset.clxmine; const { sb } = dc(); const r = await sb.rpc('task_set_done', { p_id: id, p_done: mn.checked });
      if (r.error) { mn.checked = !mn.checked; return toast('Non salvato: ' + r.error.message); } const x = X.mine.find(y => y.id === id); if (x) x.done_at = r.data; setTimeout(refresh, 250); return;
    }
    const ed = t.closest('[data-clxed]'); if (ed) { e.stopPropagation(); const x = X.tasks.find(y => y.id === +ed.dataset.clxed); if (x) taskDialog(x); return; }
    const dl = t.closest('[data-clxdel]'); if (dl) { e.stopPropagation(); if (!confirm('Eliminare il task?')) return; const id = +dl.dataset.clxdel; const r = await dc().sb.from('client_tasks').delete().eq('id', id); if (r.error) return toast('Non eliminato: ' + r.error.message); X.tasks = X.tasks.filter(y => y.id !== id); syncCP(); ver++; refresh(); }
  }, true);
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.clxChat,.clxCard')) { e.preventDefault(); e.target.click(); } }, true);

  /* ---------------- avvio ---------------- */
  let pend = false;
  const mo = new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; if (isPro()) decorate(document); else { clientSelf(); clientPicker(); } }); });
  function start() { mo.observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  addEventListener('dc-auth', () => {
    X = null; ver++; if (!isPro()) { setTimeout(clientSelf, 600); return; }
    const p = (dc().prof || {}).prefs || {}; ['cols', 'fields'].forEach(k => { if (p['clx_' + k] !== undefined) LS.set(k, p['clx_' + k]); });
    load(true).then(() => { if (/^#(clienti|dashboard)$/.test(location.hash)) redraw(); decorate(document); });
  });
  if (window.DC && dc().me && isPro()) load(true).then(() => { redraw(); decorate(document); });

  window.CLX = {
    filter: () => st.fCl, on: () => !!X && isPro(), ready: () => !!X, load, bar, match, table, grid, body, modes, tasksHtml, chatBtn, avSpan, decorate,
    groupsOf: id => X ? groupsOf(id) : [], openTasks: id => X ? X.tasks.filter(t => t.client_id === id && !t.done_at).length : 0,
    avatar: cid => X && avOf(cid), presets: PRESETS, team: () => X ? X.team : []
  };
})();
