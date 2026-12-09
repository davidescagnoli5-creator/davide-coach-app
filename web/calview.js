/* Calendario completo (Appuntamenti del cliente e Agenda del coach): vista giorno, settimana, mese.
   Eventi: calendario del telefono/tablet (app Android, con i colori dei calendari Google), iCal collegato (web),
   appuntamenti dell'app, giorni della spesa. Nell'app (build 10+) si creano, modificano e cancellano gli eventi
   del calendario del dispositivo: Google Calendar li sincronizza da solo, nei due sensi.
   window.CALVIEW.mount(el), reload(). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 3200); } };
  const isPro = () => ((dc().prof || {}).role) === 'pro';
  const pad = n => String(n).padStart(2, '0');
  const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = d => { const x = day0(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const col = c => { c = String(c || '').trim(); if (/^#[0-9a-f]{8}$/i.test(c)) c = '#' + c.slice(3); return /^#[0-9a-f]{6}$/i.test(c) ? c : ''; };
  const ink = c => { const n = parseInt(c.slice(1), 16), l = (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; return l > 0.62 ? '#0b0d12' : '#fff'; };
  const HH = 44; // altezza di un'ora nella griglia

  document.head.insertAdjacentHTML('beforeend', `<style>
.cvW{border:1px solid var(--line);border-radius:16px;background:var(--bg);overflow:hidden}
.cvT{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border-bottom:1px solid var(--line)}
.cvT .ttl{font-weight:800;font-size:17px;flex:1;min-width:140px;text-transform:capitalize}
.cvT button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:10px;padding:6px 11px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;min-height:38px}
.cvT .seg{display:inline-flex;padding:0;border:1.5px solid var(--line);border-radius:10px;overflow:hidden}.cvT .seg button{border:0;border-radius:0;min-height:36px}.cvT .seg button.on{background:var(--blu);color:#fff}
.cvT .add{background:var(--blu);border-color:var(--blu);color:#fff}
.cvM{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
.cvM .hd{font-size:12px;font-weight:700;color:var(--mut);text-align:center;padding:6px 0;border-bottom:1px solid var(--line);text-transform:capitalize}
.cvM .cvC{min-height:92px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:4px;cursor:pointer;min-width:0;overflow:hidden}
.cvM .cvC:nth-child(7n){border-right:0}.cvM .cvC.out{background:color-mix(in srgb,var(--line) 30%,transparent)}.cvM .cvC.out .n{opacity:.45}
.cvM .n{font-size:12.5px;font-weight:700;display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:12px}.cvM .cvC.cvTd .n{background:var(--blu);color:#fff}
.cvChip{display:block;font-size:11.5px;line-height:1.25;border-radius:5px;padding:1px 5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;border:0;width:100%;text-align:left;font-family:inherit}
.cvChip.dot{background:none!important;color:inherit!important;padding-left:2px}.cvChip.dot i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:1px}
.cvChip em{font-style:normal}.cvMore{font-size:11.5px;color:var(--mut);font-weight:700;margin-top:2px}
.cvG{display:grid;grid-template-columns:44px repeat(var(--n),minmax(0,1fr));position:relative}
.cvG .dh{font-size:12px;text-align:center;padding:6px 2px;border-bottom:1px solid var(--line);cursor:pointer;text-transform:capitalize;line-height:1.2}.cvG .dh b{display:block;font-size:18px}.cvG .dh.cvTd b{color:var(--blu)}
.cvAD{grid-column:1/-1;display:grid;grid-template-columns:44px repeat(var(--n),minmax(0,1fr));border-bottom:1px solid var(--line);min-height:6px}
.cvAD>div{padding:2px;min-width:0}.cvAD small{font-size:10.5px;color:var(--mut);padding:4px 2px}
.cvS{max-height:min(62vh,640px);overflow-y:auto;grid-column:1/-1;display:grid;grid-template-columns:44px repeat(var(--n),minmax(0,1fr))}
.cvH{position:relative}.cvH div{height:${HH}px;font-size:10.5px;color:var(--mut);text-align:right;padding-right:6px;transform:translateY(-7px)}
.cvD{position:relative;border-left:1px solid var(--line);background:repeating-linear-gradient(to bottom,transparent 0 ${HH - 1}px,var(--line) ${HH - 1}px ${HH}px);cursor:cell}
.cvE,.cvChip{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.cvE{position:absolute;border-radius:6px;padding:2px 5px;font-size:11.5px;line-height:1.25;overflow:hidden;cursor:pointer;border:1px solid rgba(255,255,255,.6);box-sizing:border-box;text-align:left;font-family:inherit}
.cvE small{color:inherit!important}.cvE b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cvE small{opacity:.9}
.cvNow{position:absolute;left:0;right:0;height:2px;background:#e5484d;z-index:3}.cvNow:before{content:'';position:absolute;left:-4px;top:-4px;width:10px;height:10px;border-radius:50%;background:#e5484d}
.cvLg{display:flex;gap:10px;flex-wrap:wrap;padding:8px 12px;border-top:1px solid var(--line);font-size:12.5px;color:var(--mut)}.cvLg label{display:inline-flex;gap:5px;align-items:center;cursor:pointer}.cvLg i{width:10px;height:10px;border-radius:3px;display:inline-block}
.cvO{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:1500;display:grid;place-items:center;padding:14px}
.cvF{background:var(--bg);color:inherit;border-radius:18px;padding:16px;width:min(460px,100%);max-height:92vh;overflow:auto;display:grid;gap:10px}
.cvF h2{margin:0;font-size:19px}.cvF label{display:grid;gap:4px;font-size:13px;font-weight:700;color:var(--mut)}
.cvF input,.cvF select,.cvF textarea{border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px;background:var(--bg);color:var(--ink,inherit);font-family:inherit;min-height:44px;box-sizing:border-box;width:100%}
.cvF .r2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cvF .ck{display:flex;gap:8px;align-items:center;font-size:15px;color:inherit;font-weight:600}.cvF .ck input{width:auto;min-height:0}
.cvPal{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.cvPal button{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;color:#fff;font-size:13px;padding:0}.cvPal button.on{outline:3px solid var(--ink,#0b0d12);outline-offset:2px}.cvPal button:not(.on){font-size:0}
.cvF .bt{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.cvF .del{margin-right:auto;color:#c62828;border-color:#f3c2c2}
.cvE.cvDragSrc,.cvChip.cvDragSrc{opacity:.35}
.cvGhost{position:fixed;z-index:1600;pointer-events:none;box-shadow:0 8px 24px rgba(11,13,18,.35);border-radius:6px;padding:2px 5px;font-size:11.5px;line-height:1.25;overflow:hidden;box-sizing:border-box;font-family:inherit;transform:scale(1.03)}
.cvGhost b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cvDrop{background:color-mix(in srgb,var(--blu) 14%,transparent)!important}
body.cvDragging{user-select:none;-webkit-user-select:none}
@media(max-width:600px){.cvChip em{display:none}.cvM .cvC{min-height:64px;padding:2px}.cvChip{font-size:10.5px;padding:0 3px}.cvT .ttl{order:-1;flex-basis:100%}.cvG{grid-template-columns:34px repeat(var(--n),minmax(0,1fr))}.cvS,.cvAD{grid-template-columns:34px repeat(var(--n),minmax(0,1fr))}.cvH div{font-size:9.5px;padding-right:3px}.cvE{font-size:10.5px;padding:1px 3px}}
</style>`);

  const S = { mode: localStorage.getItem('cvMode') || 'week', d: day0(new Date()), host: null, ev: [], cals: [], hide: new Set(JSON.parse(localStorage.getItem('cvHide') || '[]')), at: 0, loading: false };
  const natEd = () => !!(window.NATIVE && NATIVE.has('calEdit') && window.CALSYNC && CALSYNC.native && CALSYNC.native());
  const gMode = () => !natEd() && !!(window.CALSYNC && CALSYNC.google && CALSYNC.google()); // Google Calendar collegato con un clic (computer e browser)
  const editable = () => natEd() || gMode();
  // stesse richieste per i due "motori": calendario del dispositivo (ponte nativo) o Google Calendar (funzione gcal)
  const GA = { 'cal-read': 'g_read', 'cal-save': 'g_save', 'cal-del': 'g_del', 'cal-colors': 'g_colors' };
  const BK = (type, p) => gMode() ? GCAL.fn(GA[type], p) : NATIVE.call(type, p);
  const hasColor = () => gMode() || !!(window.NATIVE && NATIVE.has('calColor'));

  /* ---------- dati ---------- */
  async function load(force) {
    if (S.loading) return; if (!force && Date.now() - S.at < 60e3 && S.ev.length) return; S.loading = true;
    const { sb, me } = dc(); const L = [];
    try {
      if (natEd() || gMode() || (window.CALSYNC && CALSYNC.native && CALSYNC.native())) {
        const gm = gMode(), w0 = addD(S.d, -75), w1 = addD(S.d, 120); if (gm) S.win = [w0, w1];
        const r = gm ? await GCAL.fn('g_read', { from: w0.toISOString(), to: w1.toISOString() }) : await NATIVE.call('cal-read', { ask: false, days: 400, back: 120 });
        S.cals = (r.calendars || []).map(c => ({ ...c, color: col(c.color) || '#7a8699' }));
        const dt = (v, ad) => ad ? new Date(String(v).slice(0, 10) + 'T00:00:00') : new Date(v); // giorni interi: mezzanotte UTC → giorno locale
        (r.events || []).forEach(e => L.push({ k: 'dev', id: e.id, calId: e.calId, s: dt(e.s, e.allDay), e: dt(e.e, e.allDay), t: e.t, loc: e.loc, notes: e.notes, allDay: e.allDay, rec: e.rec, cal: e.cal, colorKey: e.colorKey || '', color: col(e.color) || (S.cals.find(c => c.id === e.calId) || {}).color || '#7a8699' }));
      } else if (window.CALSYNC && CALSYNC.linked && CALSYNC.linked()) {
        S.cals = []; (await CALSYNC.events()).forEach(e => L.push({ k: 'ics', s: e.s, e: e.e, t: e.t, loc: e.loc, allDay: e.allDay, cal: 'Il tuo calendario', color: '#7a8699' }));
      }
      if (sb && me) {
        const f = addD(new Date(), -120).toISOString(), t = addD(new Date(), 400).toISOString();
        const ap = (await sb.from('appointments').select('id,title,kind,starts_at,ends_at,status,place').or(`client_id.eq.${me.id},pro_id.eq.${me.id}`).neq('status', 'cancelled').gte('starts_at', f).lt('starts_at', t)).data || [];
        ap.forEach(a => L.push({ k: 'app', id: a.id, s: new Date(a.starts_at), e: new Date(a.ends_at), t: (a.title || a.kind || 'Appuntamento') + (a.status === 'requested' ? ' (da confermare)' : ''), loc: a.place || '', cal: 'Appuntamenti app', color: '#1572e8' }));
        if (!isPro()) try { const r = await sb.from('shop_lists').select('data').eq('user_id', me.id).maybeSingle(); const T = r.data && r.data.data && r.data.data.trip; if (T && window.SHOP) window.SHOP.nextTrips(T, 60).forEach(s => L.push({ k: 'shop', s, e: new Date(+s + (+T.dur || 60) * 6e4), t: '🛒 Spesa', cal: 'Spesa', color: '#22a06b' })); } catch (e) {}
      }
    } catch (e) { toast('Calendario: ' + (e.message || e)); }
    S.ev = L; S.at = Date.now(); S.loading = false; S.g = gMode();
  }
  const calKey = e => e.k === 'dev' ? 'c:' + e.calId : e.k;
  const visible = () => S.ev.filter(e => !S.hide.has(calKey(e)));
  const inDay = (e, d) => { const a = day0(d), b = addD(a, 1); return e.s < b && e.e > a || (+e.s === +a && e.allDay); };

  /* ---------- disegno ---------- */
  function title() {
    if (S.mode === 'month') return S.d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    if (S.mode === 'day') return S.d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    const a = monday(S.d), b = addD(a, 6); return `${a.getDate()}${a.getMonth() !== b.getMonth() ? ' ' + a.toLocaleDateString('it-IT', { month: 'short' }) : ''} – ${b.getDate()} ${b.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })}`;
  }
  const chip = (e, dot) => `<button type="button" class="cvChip${dot ? ' dot' : ''}" data-ev="${S.ev.indexOf(e)}" style="background:${e.color};color:${ink(e.color)}" title="${esc(e.t)}">${dot ? `<i style="background:${e.color}"></i>${e.allDay ? '' : '<em>' + hm(e.s) + ' </em>'}` : ''}${esc(e.t)}</button>`;
  function month() {
    const first = new Date(S.d.getFullYear(), S.d.getMonth(), 1), start = monday(first), td = ymd(new Date()), V = visible();
    let h = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'].map(x => `<div class="hd">${x}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = addD(start, i); if (i >= 35 && d.getMonth() !== S.d.getMonth()) break;
      const L = V.filter(e => inDay(e, d)).sort((a, b) => (b.allDay - a.allDay) || (a.s - b.s));
      h += `<div class="cvC${d.getMonth() !== S.d.getMonth() ? ' out' : ''}${ymd(d) === td ? ' cvTd' : ''}" data-day="${ymd(d)}"><span class="n">${d.getDate()}</span>${L.slice(0, 3).map(e => chip(e, !e.allDay)).join('')}${L.length > 3 ? `<div class="cvMore">+${L.length - 3} altri</div>` : ''}</div>`;
    }
    return `<div class="cvM">${h}</div>`;
  }
  const MINV = 25 * 6e4; // durata minima disegnata (25 min ≈ 18 px): conta anche per affiancare, così i blocchi corti non si coprono
  function lanes(L) { // eventi sovrapposti affiancati: [evento, colonna, colonne del gruppo]
    const ve = e => Math.max(+e.e, +e.s + MINV);
    L.sort((a, b) => a.s - b.s || b.e - a.e); const out = []; let grp = [], end = 0;
    const flush = () => { const cols = []; const tmp = grp.map(e => { let c = cols.findIndex(t => t <= +e.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = ve(e); return [e, c]; }); tmp.forEach(([e, c]) => out.push([e, c, cols.length])); grp = []; end = 0; };
    L.forEach(e => { if (grp.length && +e.s >= end) flush(); grp.push(e); end = Math.max(end, ve(e)); }); if (grp.length) flush(); return out;
  }
  function grid(n) {
    const a = n === 1 ? day0(S.d) : monday(S.d), days = [...Array(n).keys()].map(i => addD(a, i)), td = ymd(new Date()), V = visible();
    const head = `<div></div>${days.map(d => `<div class="dh${ymd(d) === td ? ' cvTd' : ''}" data-day="${ymd(d)}">${d.toLocaleDateString('it-IT', { weekday: 'short' })}<b>${d.getDate()}</b></div>`).join('')}`;
    const ad = days.map(d => `<div data-adday="${ymd(d)}">${V.filter(e => e.allDay && inDay(e, d)).map(e => chip(e)).join('')}</div>`).join('');
    const hours = `<div class="cvH">${[...Array(24).keys()].map(h => `<div>${h ? pad(h) + ':00' : ''}</div>`).join('')}</div>`;
    const cols = days.map(d => {
      const d0 = day0(d), d1 = addD(d0, 1);
      const L = V.filter(e => !e.allDay && e.s < d1 && e.e > d0).map(e => ({ ...e, _o: e, s: e.s < d0 ? d0 : e.s, e: e.e > d1 ? d1 : e.e }));
      const now = ymd(d) === td ? `<div class="cvNow" style="top:${(new Date() - d0) / 36e5 * HH}px"></div>` : '';
      return `<div class="cvD" data-col="${ymd(d)}" style="height:${24 * HH}px">${now}${lanes(L).map(([e, c, k]) => { const top = (e.s - d0) / 36e5 * HH, h = Math.max(MINV / 36e5 * HH - 2, (e.e - e.s) / 36e5 * HH - 2);
        return `<button type="button" class="cvE" data-ev="${S.ev.indexOf(e._o)}" style="top:${top}px;height:${h}px;left:calc(${c / k * 100}% + 1px);width:calc(${100 / k}% - 3px);background:${e.color};color:${ink(e.color)}"><b>${esc(e.t)}</b>${h > 30 ? `<small>${hm(e._o.s)}–${hm(e._o.e)}</small>` : ''}</button>`; }).join('')}</div>`;
    }).join('');
    return `<div class="cvG" style="--n:${n}">${head}<div class="cvAD" style="--n:${n}"><small>tutto il g.</small>${ad}</div><div class="cvS" style="--n:${n}">${hours}${cols}</div></div>`;
  }
  function legend() {
    const L = []; const seen = new Set(); S.ev.forEach(e => { const k = calKey(e); if (seen.has(k)) return; seen.add(k); L.push([k, e.cal, (e.k === 'dev' && (S.cals.find(c => c.id === e.calId) || {}).color) || e.color]); });
    S.cals.forEach(c => { const k = 'c:' + c.id; if (c.sel !== false && !seen.has(k)) { seen.add(k); L.push([k, c.title, c.color]); } });
    return L.length ? `<div class="cvLg">${L.map(([k, t, c]) => `<label><input type="checkbox" data-cal="${esc(k)}" ${S.hide.has(k) ? '' : 'checked'}><i style="background:${c}"></i>${esc(t)}</label>`).join('')}</div>` : '';
  }
  function draw() {
    const el = S.host; if (!el || !el.isConnected) return; const sc = el.querySelector('.cvS'), keep = sc ? sc.scrollTop : null;
    el.innerHTML = `<div class="cvW"><div class="cvT"><button type="button" data-nav="0">Oggi</button><button type="button" data-nav="-1" aria-label="Precedente">‹</button><button type="button" data-nav="1" aria-label="Successivo">›</button><span class="ttl">${esc(title())}</span>
      <span class="seg">${[['day', 'Giorno'], ['week', 'Settimana'], ['month', 'Mese']].map(([k, t]) => `<button type="button" data-mode="${k}" class="${S.mode === k ? 'on' : ''}">${t}</button>`).join('')}</span>${editable() ? '<button type="button" class="add" data-new>+ Evento</button>' : ''}</div>
      ${S.mode === 'month' ? month() : grid(S.mode === 'day' ? 1 : 7)}${legend()}</div>
      ${!editable() && window.NATIVE && NATIVE.inApp() ? '<p class="note" style="margin:6px 2px 0">Aggiorna l\'app all\'ultima versione per aggiungere e modificare gli eventi da qui.</p>' : !editable() && !(window.NATIVE && NATIVE.inApp()) ? '<p class="note" style="margin:6px 2px 0">Per creare, spostare e modificare gli eventi da qui collega Google Calendar (qui sopra), oppure usa l\'app sul telefono o tablet.</p>' : ''}`;
    const s2 = el.querySelector('.cvS'); if (s2) s2.scrollTop = keep != null ? keep : 7 * HH;
  }
  async function render(force) { if (gMode() && (!S.g || !S.win || S.d < addD(S.win[0], 40) || S.d > addD(S.win[1], -45))) force = true; await load(force); draw(); }

  /* ---------- modifica ---------- */
  function editor(e, at) {
    const ed = editable(), dev = !e || e.k === 'dev';
    if (e && !dev) { // appuntamento dell'app, spesa, iCal: solo lettura
      const o = document.createElement('div'); o.className = 'cvO';
      o.innerHTML = `<div class="cvF"><h2>${esc(e.t)}</h2><p style="margin:0">${e.allDay ? e.s.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) : e.s.toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' – ' + hm(e.e)}</p>${e.loc ? `<p class="note" style="margin:0">📍 ${esc(e.loc)}</p>` : ''}
        <p class="note" style="margin:0">${e.k === 'app' ? 'Appuntamento dell\'app: lo gestisci dall\'elenco qui sopra.' : e.k === 'shop' ? 'Giorno della spesa: lo cambi in Nutrizione → Spesa.' : 'Dal tuo calendario collegato.'}</p><div class="bt"><button type="button" class="btn ghost" data-x>Chiudi</button></div></div>`;
      document.body.appendChild(o); o.onclick = ev => { if (ev.target === o || ev.target.closest('[data-x]')) o.remove(); }; return;
    }
    if (!ed) return;
    const s = e ? e.s : at || (() => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); return x; })(), en = e ? e.e : new Date(+s + 3600e3);
    const W = S.cals.filter(c => c.w); const cur = e ? e.calId : (W.find(c => c.main) || W.find(c => c.google) || W.find(c => c.primary) || W[0] || {}).id;
    const o = document.createElement('div'); o.className = 'cvO';
    o.innerHTML = `<form class="cvF"><h2>${e ? 'Modifica evento' : 'Nuovo evento'}</h2>
      <label>Titolo<input name="t" required value="${esc(e ? e.t : '')}" placeholder="Es. Palestra, cena, call"></label>
      <label class="ck"><input type="checkbox" name="ad" ${e && e.allDay ? 'checked' : ''}> Tutto il giorno</label>
      <div class="r2"><label>Inizio<input type="date" name="d" value="${ymd(s)}" required></label><label class="tm">Ora<input type="time" name="h" value="${hm(s)}"></label></div>
      <div class="r2"><label>Fine<input type="date" name="d2" value="${ymd(e && e.allDay ? addD(en, -1) : en)}" required></label><label class="tm">Ora<input type="time" name="h2" value="${hm(en)}"></label></div>
      ${W.length ? `<label>Calendario<select name="cal" ${e && e.rec ? 'disabled' : ''}>${W.map(c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>● ${esc(c.title)}${c.acc && c.acc !== c.title ? ' · ' + esc(c.acc) : ''}${c.accType && !c.google ? ' (solo su questo telefono)' : ''}</option>`).join('')}</select></label>` : ''}
 ${hasColor() ? '<div><b style="font-size:13px;color:var(--mut)">Colore</b><div class="cvPal" id="cvPal"><small class="note">…</small></div></div>' : ''}
      <label>Luogo<input name="loc" value="${esc(e ? e.loc : '')}"></label>
      <label>Note<textarea name="n" rows="2">${esc(e ? e.notes : '')}</textarea></label>
      ${e ? '' : '<label>Promemoria<select name="al"><option value="">Nessuno</option><option value="10">10 minuti prima</option><option value="30" selected>30 minuti prima</option><option value="60">1 ora prima</option><option value="1440">1 giorno prima</option></select></label>'}
      ${e && e.rec ? '<p class="note" style="margin:0">Evento ripetuto: cambi solo questa volta.</p>' : ''}
      <div class="bt">${e ? '<button type="button" class="btn ghost del" data-del>Elimina</button>' : ''}<button type="button" class="btn ghost" data-x>Annulla</button><button class="btn" type="submit">Salva</button></div></form>`;
    document.body.appendChild(o);
    const f = o.querySelector('form'), tm = () => o.querySelectorAll('.tm').forEach(x => x.style.visibility = f.ad.checked ? 'hidden' : '');
    tm(); f.ad.onchange = tm;
    let pick = e ? (e.colorKey || '') : '', pal = [];
    const paintPal = async () => { const el = o.querySelector('#cvPal'); if (!el) return; const cid = f.cal ? f.cal.value : (e && e.calId); const cc = (S.cals.find(c => c.id === cid) || {}).color || '#7a8699';
      try { pal = (await BK('cal-colors', { calId: cid })).colors || []; } catch (er) { pal = []; }
      el.innerHTML = `<button type="button" data-pk="" class="${pick ? '' : 'on'}" style="background:${cc}" title="Colore del calendario">✓</button>` + pal.map(p => `<button type="button" data-pk="${esc(p.key)}" class="${pick === p.key ? 'on' : ''}" style="background:${col(p.color)}" title="${esc(p.name || 'Colore ' + p.key)}"></button>`).join('') + (pal.length ? '' : '<small class="note">Questo calendario usa solo il suo colore.</small>'); };
    paintPal(); if (f.cal) f.cal.onchange = () => { pick = ''; paintPal(); };
    o.addEventListener('click', ev => { const b = ev.target.closest('[data-pk]'); if (!b) return; pick = b.dataset.pk; o.querySelectorAll('#cvPal [data-pk]').forEach(x => x.classList.toggle('on', x === b)); });
    f.d.onchange = () => { if (f.d2.value < f.d.value) f.d2.value = f.d.value; };
    o.onclick = async ev => {
      if (ev.target === o || ev.target.closest('[data-x]')) return o.remove();
      if (ev.target.closest('[data-del]')) { if (!confirm('Eliminare questo evento? Sparisce anche da Google Calendar.')) return;
        try { await BK('cal-del', { evId: e.id, inst: e.rec ? e.s.toISOString() : undefined }); o.remove(); toast('Evento eliminato'); after(); } catch (er) { toast('Non eliminato: ' + er.message); } }
    };
    f.onsubmit = async ev => {
      ev.preventDefault(); const ad = f.ad.checked;
      const st = ad ? new Date(f.d.value + 'T00:00:00') : new Date(f.d.value + 'T' + (f.h.value || '09:00')), et = ad ? addD(new Date(f.d2.value + 'T00:00:00'), 1) : new Date(f.d2.value + 'T' + (f.h2.value || '10:00'));
      if (et <= st) return toast('La fine deve essere dopo l\'inizio');
      const x = { title: f.t.value.trim(), s: st.toISOString(), e: et.toISOString(), allDay: ad, loc: f.loc.value, notes: f.n.value };
      if (ad) { x.s = ymd(st) + 'T00:00:00.000Z'; x.e = ymd(et) + 'T00:00:00.000Z'; } // Android vuole i giorni interi a mezzanotte UTC
      if (o.querySelector('#cvPal')) { x.colorKey = pick; const p = pal.find(q => q.key === pick); if (p) x.color = col(p.color); }
      if (e) { x.id = e.id; if (e.rec) x.inst = e.s.toISOString(); else if (f.cal && f.cal.value !== e.calId) x.calId = f.cal.value; } else { if (f.cal) x.calId = f.cal.value; if (f.al && f.al.value) x.alarm = +f.al.value; }
      const b = f.querySelector('[type=submit]'); b.disabled = true;
      try { const r = await BK('cal-save', { ev: x }); if (r.denied) throw new Error('permesso calendario negato'); o.remove(); toast(e ? (r.moved ? 'Evento spostato nel calendario scelto' : 'Evento aggiornato') : ((S.cals.find(c => c.id === x.calId) || {}).google === false ? 'Evento aggiunto in un calendario solo del telefono: per vederlo su Google scegli il calendario Google' : 'Evento aggiunto: lo trovi anche in Google Calendar')); after(); }
      catch (er) { b.disabled = false; toast('Non salvato: ' + er.message); }
    };
  }
  function after() { S.at = 0; render(true); if (window.CALSYNC && CALSYNC.reload) CALSYNC.reload(); [6000, 20000].forEach(t => setTimeout(() => { if (S.host && S.host.isConnected) render(true); }, t)); }
  // allineamento con Google: chiede la sincronizzazione all'apertura (max una volta al minuto) e rilegge il calendario ogni 30 secondi mentre è a schermo
  let syncAt = 0;
  function gsync() { if (!(window.NATIVE && NATIVE.has('calSync')) || Date.now() - syncAt < 60e3) return; syncAt = Date.now(); NATIVE.call('cal-sync', {}).then(() => [5000, 15000].forEach(t => setTimeout(() => { if (S.host && S.host.isConnected && !document.hidden) render(true); }, t))).catch(() => {}); }
  setInterval(() => { if (S.host && S.host.isConnected && !document.hidden && !document.querySelector('.cvO') && !D.on && !D.e && (gMode() || window.CALSYNC && CALSYNC.native && CALSYNC.native())) render(true); }, 30000);


  /* ---------- tieni premuto e trascina (come Google Calendar) ---------- */
  // Tieni premuto ~0,4 s su un evento del calendario del dispositivo, trascinalo su un altro giorno/ora e rilascia:
  // l'evento si sposta (stessa durata), Google Calendar si aggiorna da solo. Passi da 15 minuti.
  const D = { t: null, e: null, src: null, x0: 0, y0: 0, on: false, gh: null, off: 0, tgt: null, quiet: 0, scr: null };
  const canMove = e => e && e.k === 'dev' && editable() && (S.cals.find(c => c.id === e.calId) || { w: true }).w !== false;
  const pt = ev => { const t = ev.touches ? (ev.touches[0] || ev.changedTouches[0]) : ev; return { x: t.clientX, y: t.clientY }; };
  function dStart(ev) {
    if (ev.button > 0) return; const b = ev.target.closest && ev.target.closest('.cvW [data-ev]'); if (!b || !S.host || !S.host.contains(b)) return;
    const e = S.ev[+b.dataset.ev]; if (!canMove(e)) return;
    const p = pt(ev); Object.assign(D, { e, src: b, x0: p.x, y0: p.y, on: false });
    clearTimeout(D.t); D.t = setTimeout(() => dGo(p), 420);
  }
  function dGo(p) {
    const b = D.src; if (!b || !b.isConnected) return; D.on = true; document.body.classList.add('cvDragging');
    if (navigator.vibrate) try { navigator.vibrate(25); } catch (er) {}
    const r = b.getBoundingClientRect(); D.off = p.y - r.top;
    const g = document.createElement('div'); g.className = 'cvGhost'; g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${Math.max(r.width, 90)}px;height:${b.classList.contains('cvE') ? r.height : 22}px;background:${D.e.color};color:${ink(D.e.color)}`;
    g.innerHTML = `<b>${esc(D.e.t)}</b><small></small>`; document.body.appendChild(g); D.gh = g; b.classList.add('cvDragSrc'); dMove(null, p);
  }
  function dEnd(cancel) {
    clearTimeout(D.t); clearInterval(D.scr); D.scr = null; const was = D.on; D.on = false; document.body.classList.remove('cvDragging');
    if (D.gh) D.gh.remove(); D.gh = null; if (D.src) D.src.classList.remove('cvDragSrc'); document.querySelectorAll('.cvDrop').forEach(x => x.classList.remove('cvDrop'));
    const e = D.e, t = D.tgt; D.e = D.src = D.tgt = null; if (!was) return; D.quiet = Date.now();
    if (cancel || !e || !t || (+t.s === +e.s && !!t.allDay === !!e.allDay)) return;
    moveTo(e, t);
  }
  function target(p) { // dove cadrebbe l'evento: {s, e, allDay, el}
    const el = document.elementFromPoint(p.x, p.y); if (!el) return null; const e = D.e, dur = e.e - e.s;
    const cd = el.closest('.cvW [data-col]');
    if (cd) { const r = cd.getBoundingClientRect(); const top = (D.src.classList.contains('cvE') ? p.y - D.off : p.y) - r.top; let m = Math.round(top / HH * 4) * 15; m = Math.max(0, Math.min(m, 24 * 60 - 15));
      const s = new Date(cd.dataset.col + 'T00:00:00'); s.setMinutes(m); const keep = e.allDay ? 3600e3 : dur; return { s, e: new Date(+s + keep), allDay: false, el: cd, y: r.top + m / 60 * HH, x: r.left, w: r.width, h: keep / 36e5 * HH - 2 }; }
    const cell = el.closest('.cvW [data-day].cvC, .cvW [data-adday]');
    if (cell) { const day = new Date((cell.dataset.day || cell.dataset.adday) + 'T00:00:00');
      if (e.allDay) { const n = Math.max(1, Math.round((day0(e.e) - day0(e.s)) / 864e5)); return { s: day, e: addD(day, n), allDay: true, el: cell }; }
      if (cell.dataset.adday) return { s: day, e: addD(day, 1), allDay: true, el: cell };
      const s = new Date(day); s.setHours(e.s.getHours(), e.s.getMinutes(), 0, 0); return { s, e: new Date(+s + dur), allDay: false, el: cell }; }
    return null;
  }
  function dMove(ev, p0) {
    if (!D.e) return; const p = p0 || pt(ev);
    if (!D.on) { if (Math.abs(p.x - D.x0) > 9 || Math.abs(p.y - D.y0) > 9) { clearTimeout(D.t); D.e = D.src = null; } return; }
    if (ev && ev.cancelable) ev.preventDefault();
    const t = target(p); D.tgt = t; document.querySelectorAll('.cvDrop').forEach(x => x.classList.remove('cvDrop'));
    const g = D.gh; if (!g) return;
    if (t && t.y != null) { g.style.left = (t.x + 1) + 'px'; g.style.top = t.y + 'px'; g.style.width = (t.w - 3) + 'px'; g.style.height = Math.max(MINV / 36e5 * HH - 2, t.h) + 'px'; }
    else { g.style.left = (p.x - 40) + 'px'; g.style.top = (p.y - 11) + 'px'; if (t && t.el) t.el.classList.add('cvDrop'); }
    g.querySelector('small').textContent = t ? (t.allDay ? t.s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }) : t.s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }) + ' ' + hm(t.s) + '–' + hm(t.e)) : '';
    // scorrimento automatico vicino ai bordi della griglia oraria
    const sc = S.host && S.host.querySelector('.cvS'); clearInterval(D.scr); D.scr = null;
    if (sc) { const r = sc.getBoundingClientRect(), v = p.y < r.top + 36 ? -10 : p.y > r.bottom - 36 ? 10 : 0; if (v) D.scr = setInterval(() => { sc.scrollTop += v; const t2 = target(p); if (t2) { D.tgt = t2; if (t2.y != null) g.style.top = t2.y + 'px'; } }, 30); }
  }
  async function moveTo(e, t) {
    const old = { s: e.s, e: e.e, allDay: e.allDay }; e.s = t.s; e.e = t.e; e.allDay = t.allDay; draw(); // subito a schermo, poi sul calendario vero
    const x = { id: e.id, title: e.t, s: t.s.toISOString(), e: t.e.toISOString(), allDay: t.allDay, loc: e.loc || '', notes: e.notes || '' };
    if (t.allDay) { x.s = ymd(t.s) + 'T00:00:00.000Z'; x.e = ymd(t.e) + 'T00:00:00.000Z'; }
    if (e.rec) x.inst = old.s.toISOString();
    try { const r = await BK('cal-save', { ev: x }); if (r.denied) throw new Error('permesso calendario negato'); toast((e.rec ? 'Spostata solo questa ripetizione: ' : 'Spostato: ') + (t.allDay ? t.s.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' }) : t.s.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' }) + ' alle ' + hm(t.s))); after(); }
    catch (er) { Object.assign(e, old); draw(); toast('Non spostato: ' + (er.message || er)); }
  }
  document.addEventListener('touchstart', dStart, { passive: true });
  document.addEventListener('touchmove', ev => dMove(ev), { passive: false });
  document.addEventListener('touchend', () => dEnd(false)); document.addEventListener('touchcancel', () => dEnd(true));
  document.addEventListener('mousedown', ev => { if (!('ontouchstart' in window) || !ev.sourceCapabilities || !ev.sourceCapabilities.firesTouchEvents) dStart(ev); });
  document.addEventListener('mousemove', ev => { if (D.e && !ev.sourceCapabilities?.firesTouchEvents) dMove(ev); });
  document.addEventListener('mouseup', ev => { if (D.e && !ev.sourceCapabilities?.firesTouchEvents) dEnd(false); });
  document.addEventListener('contextmenu', ev => { if (D.on || (D.e && ev.target.closest('.cvW'))) ev.preventDefault(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && D.on) dEnd(true); });

  document.addEventListener('click', e => {
    if (Date.now() - D.quiet < 500) { e.preventDefault(); e.stopPropagation(); return; }
    const w = e.target.closest('.cvW'); if (!w || !S.host || !S.host.contains(w)) return;
    const nv = e.target.closest('[data-nav]'); if (nv) { const k = +nv.dataset.nav; if (!k) S.d = day0(new Date()); else if (S.mode === 'month') S.d = new Date(S.d.getFullYear(), S.d.getMonth() + k, 1); else S.d = addD(S.d, k * (S.mode === 'week' ? 7 : 1)); draw(); if (gMode()) render(); return; }
    const md = e.target.closest('[data-mode]'); if (md) { S.mode = md.dataset.mode; localStorage.setItem('cvMode', S.mode); return draw(); }
    if (e.target.closest('[data-new]')) return editor(null, S.mode === 'day' ? (() => { const x = new Date(S.d); x.setHours(9, 0, 0, 0); return x; })() : null);
    const ev = e.target.closest('[data-ev]'); if (ev) { const x = S.ev[+ev.dataset.ev]; if (x) editor(x); return; }
    const dh = e.target.closest('[data-day]'); if (dh) { S.d = new Date(dh.dataset.day + 'T00:00:00'); S.mode = 'day'; localStorage.setItem('cvMode', 'day'); return draw(); }
    const cl = e.target.closest('[data-col]'); if (cl && editable()) { const r = cl.getBoundingClientRect(), m = Math.floor((e.clientY - r.top) / HH * 2) * 30; const at = new Date(cl.dataset.col + 'T00:00:00'); at.setMinutes(m); editor(null, at); }
  });
  document.addEventListener('change', e => { const c = e.target.closest('.cvW [data-cal]'); if (!c) return; c.checked ? S.hide.delete(c.dataset.cal) : S.hide.add(c.dataset.cal); localStorage.setItem('cvHide', JSON.stringify([...S.hide])); draw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.host && S.host.isConnected) { S.at = 0; render(true); gsync(); } });
  addEventListener('dc-auth', () => { S.ev = []; S.cals = []; S.at = 0; });

  window.CALVIEW = { mount: el => { S.host = el; draw(); render(); gsync(); }, reload: () => { S.at = 0; return render(true); }, _S: S };
})();
