/* Calendario completo (Appuntamenti del cliente e Agenda del coach): vista giorno, settimana, mese.
   Eventi: Google Calendar collegato via API (tutti i calendari, colori identici a Google, modificabile
   da web/tablet/telefono nei due sensi), calendario del telefono/tablet (app Android), iCal collegato (web),
   appuntamenti dell'app, giorni della spesa.
   Sorgente primaria per Google: se l'API Google è collegata vince lei (niente doppie scritture: dal
   calendario del dispositivo restano solo i calendari locali non Google); senza API vale il percorso
   nativo Android come prima. window.CALVIEW.mount(el), reload(), goto(), openNew(), summary(). */
(() => {
  const $ = id => document.getElementById(id);
  const dc = () => window.DC || {};
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Link cliccabili nei testi evento (r20): tokenizza il testo GREZZO, escapa tutto il resto.
  // Solo http/https, meet.google.com e www. (mai javascript:/data:); Meet reso come "Partecipa".
  const CVURL = /(https?:\/\/[^\s<>"']+|meet\.google\.com\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
  const cvAnchor = u => { const href = /^https?:\/\//i.test(u) ? u : 'https://' + u, meet = /meet\.google\.com\//i.test(u);
    return `<a data-cvlink href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="${meet ? 'cvMeet' : 'cvLink'}">${meet ? '🎥 Partecipa' : esc(u)}</a>`; };
  const linkify = txt => { const t = String(txt ?? ''); let out = '', last = 0; t.replace(CVURL, (m, _g, off) => { let u = m, tail = ''; while (/[.,;:!?)\]]$/.test(u)) { tail = u.slice(-1) + tail; u = u.slice(0, -1); } out += esc(t.slice(last, off)) + cvAnchor(u) + esc(tail); last = off + m.length; return m; }); return out + esc(t.slice(last)); };
  const evLinks = e => { if (!e) return ''; const seen = new Set(), list = []; [e.t, e.loc, e.notes].forEach(x => { String(x || '').replace(CVURL, m => { let u = m; while (/[.,;:!?)\]]$/.test(u)) u = u.slice(0, -1); if (u && !seen.has(u)) { seen.add(u); list.push(u); } return m; }); });
    return list.length ? `<p class="note cvLinkRow" style="margin:0">Link: ${list.map(cvAnchor).join(' · ')}</p>` : ''; };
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
.cvT .seg{display:inline-flex;padding:0;border:1.5px solid var(--line);border-radius:10px;overflow:hidden}.cvT .seg button{border:0;border-radius:0;min-height:36px}.cvT .seg button.on{background:var(--blu);color:var(--tx-onacc,#fff)}
.cvT .add{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.cvM{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
.cvM .hd{font-size:12px;font-weight:700;color:var(--mut);text-align:center;padding:6px 0;border-bottom:1px solid var(--line);text-transform:capitalize}
.cvM .cvC{min-height:92px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:4px;cursor:pointer;min-width:0;overflow:hidden}
.cvM .cvC:nth-child(7n){border-right:0}.cvM .cvC.out{background:color-mix(in srgb,var(--line) 30%,transparent)}.cvM .cvC.out .n{opacity:.45}
.cvM .n{font-size:12.5px;font-weight:700;display:inline-grid;place-items:center;min-width:24px;height:24px;border-radius:12px}.cvM .cvC.cvTd .n{background:var(--blu);color:var(--tx-onacc,#fff)}
.cvChip{display:block;font-size:11.5px;line-height:1.25;border-radius:5px;padding:1px 5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;border:0;width:100%;text-align:left;font-family:inherit}
.cvChip.dot{background:none!important;color:inherit!important;padding-left:2px}.cvChip.dot i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:4px;vertical-align:1px}
.cvChip em{font-style:normal}.cvMore{font-size:11.5px;color:var(--mut);font-weight:700;margin-top:2px}
.cvG{display:grid;grid-template-columns:44px repeat(var(--n),minmax(0,1fr));position:relative}
.cvG .dh{font-size:12px;text-align:center;padding:6px 2px;border-bottom:1px solid var(--line);cursor:pointer;text-transform:capitalize;line-height:1.2}.cvG .dh b{display:block;font-size:18px}.cvG .dh.cvTd b{color:var(--blu)}
.cvAD{grid-column:1/-1;display:grid;grid-template-columns:44px repeat(var(--n),minmax(0,1fr));border-bottom:1px solid var(--line);min-height:6px}
.cvAD>div{padding:2px;min-width:0}.cvAD small{font-size:10.5px;color:var(--mut);padding:4px 2px 12px;display:block;line-height:1.15;align-self:center}
.cvS{max-height:min(62vh,640px);overflow-y:auto;grid-column:1/-1;display:grid;grid-template-columns:44px repeat(var(--n),minmax(0,1fr))}
.cvH{position:relative}.cvH div{height:${HH}px;font-size:10.5px;color:var(--mut);text-align:right;padding-right:6px;transform:translateY(-7px)}
.cvD{position:relative;border-left:1px solid var(--line);background:repeating-linear-gradient(to bottom,transparent 0 ${HH - 1}px,var(--line) ${HH - 1}px ${HH}px);cursor:cell}
.cvE,.cvChip{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:none}
.cvE.cvMov,.cvChip.cvMov{cursor:grab}
.cvLink{color:inherit;text-decoration:underline;text-underline-offset:2px;word-break:break-all}
.cvF .cvLink{color:var(--blu)}
.cvMeet{display:inline-block;background:var(--blu);color:var(--tx-onacc,#fff)!important;text-decoration:none;font-weight:700;border-radius:999px;padding:2px 10px;margin:1px 2px}
.cvChip .cvMeet,.cvE .cvMeet{background:rgba(255,255,255,.28);color:inherit!important;padding:0 6px}
.cvLinkRow{word-break:break-word}
.cvE.cvPress,.cvChip.cvPress{transform:scale(1.05);box-shadow:0 6px 18px rgba(11,13,18,.35);z-index:6}
body.cvDragging,body.cvDragging *{cursor:grabbing!important}
.cvE{position:absolute;border-radius:6px;padding:2px 5px;font-size:11.5px;line-height:1.25;overflow:hidden;cursor:pointer;border:1px solid rgba(255,255,255,.6);box-sizing:border-box;text-align:left;font-family:inherit}
.cvE::after{content:'';position:absolute;left:30%;right:30%;bottom:1px;height:3px;border-radius:2px;background:rgba(255,255,255,.55);cursor:ns-resize}
.cvE small{color:inherit!important}.cvE b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cvE small{opacity:.9}
.cvNow{position:absolute;left:0;right:0;height:2px;background:#e5484d;z-index:3}.cvNow:before{content:'';position:absolute;left:-4px;top:-4px;width:10px;height:10px;border-radius:50%;background:#e5484d}
.cvLg{display:flex;gap:10px;flex-wrap:wrap;padding:8px 12px;border-top:1px solid var(--line);font-size:12.5px;color:var(--mut)}.cvLg label{display:inline-flex;gap:5px;align-items:center;cursor:pointer}.cvLg i{width:10px;height:10px;border-radius:3px;display:inline-block}
.cvO{position:fixed;inset:0;background:rgba(11,13,18,.5);z-index:1500;display:grid;place-items:center;padding:14px}
.cvF{background:var(--bg);color:inherit;border-radius:18px;padding:16px;width:min(460px,100%);max-height:92vh;overflow:auto;display:grid;gap:10px}
.cvF h2{margin:0;font-size:19px}.cvF label{display:grid;gap:4px;font-size:13px;font-weight:700;color:var(--mut)}
.cvF input,.cvF select,.cvF textarea{border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font-size:16px;background:var(--bg);color:var(--ink,inherit);font-family:inherit;min-height:44px;box-sizing:border-box;width:100%}
.cvF .r2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cvF .ck{display:flex;gap:8px;align-items:center;font-size:15px;color:inherit;font-weight:600}.cvF .ck input{width:auto;min-height:0}
.cvPal{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.cvPal button{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;color:var(--tx-onacc,#fff);font-size:13px;padding:0}.cvPal button.on{outline:3px solid var(--ink,#0b0d12);outline-offset:2px}.cvPal button:not(.on){font-size:0}
.cvF .bt{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.cvF .del{margin-right:auto;color:var(--tx-err,#c62828);border-color:var(--tx-err,#f3c2c2)}
.cvE.cvDragSrc,.cvChip.cvDragSrc{opacity:.35}
.cvGhost{position:fixed;z-index:1600;pointer-events:none;box-shadow:0 8px 24px rgba(11,13,18,.35);border-radius:6px;padding:2px 5px;font-size:11.5px;line-height:1.25;overflow:hidden;box-sizing:border-box;font-family:inherit;transform:scale(1.03)}
.cvGhost b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cvDrop{background:color-mix(in srgb,var(--blu) 14%,transparent)!important}
body.cvDragging{user-select:none;-webkit-user-select:none}
@media(max-width:600px){.cvChip em{display:none}.cvM .cvC{min-height:64px;padding:2px}.cvChip{font-size:10.5px;padding:0 3px}.cvT .ttl{order:-1;flex-basis:100%}.cvG{grid-template-columns:34px repeat(var(--n),minmax(0,1fr))}.cvS,.cvAD{grid-template-columns:34px repeat(var(--n),minmax(0,1fr))}.cvH div{font-size:9.5px;padding-right:3px}.cvE{font-size:10.5px;padding:1px 3px}}
</style>`);

  const S = { mode: localStorage.getItem('cvMode') || 'week', d: day0(new Date()), host: null, ev: [], cals: [], gcals: [], gcolors: { event: {}, calendar: {} }, gon: false, hide: new Set(JSON.parse(localStorage.getItem('cvHide') || '[]')), at: 0, loading: false };
  const natEdit = () => !!(window.NATIVE && NATIVE.has('calEdit') && window.CALSYNC && CALSYNC.native && CALSYNC.native());
  const editable = () => natEdit() || (isPro() && S.gon); // Google via API: modificabile anche da web e tablet, senza app Android
  // scrivibile: il server manda writable (include il calendario dell'app); in mancanza, owner/writer o calendario principale
  const gWritable = c => !!c && (c.writable != null ? !!c.writable : (c.accessRole === 'owner' || c.accessRole === 'writer' || !!c.primary));

  /* ---------- dati ---------- */
  async function load(force) {
    if (S.loading) return; if (!force && Date.now() - S.at < 60e3 && S.ev.length) return; S.loading = true;
    const { sb, me } = dc(); const L = [];
    try {
      const f = addD(new Date(), -120).toISOString(), t = addD(new Date(), 400).toISOString();
      const apptGcal = new Set();
      if (sb && me) {
        let ap = (await sb.from('appointments').select('id,title,kind,starts_at,ends_at,status,place,gcal_id,rrule').or(`client_id.eq.${me.id},pro_id.eq.${me.id}`).neq('status', 'cancelled').gte('starts_at', f).lt('starts_at', t)).data;
        if (ap) { try { const rec = (await sb.from('appointments').select('id,title,kind,starts_at,ends_at,status,place,gcal_id,rrule').or(`client_id.eq.${me.id},pro_id.eq.${me.id}`).neq('status', 'cancelled').not('rrule', 'is', null).lt('starts_at', t)).data || []; const seen = new Set(ap.map(x => x.id)); rec.forEach(x => { if (!seen.has(x.id)) ap.push(x); }); } catch (e) {} } // serie iniziate prima della finestra: le occorrenze future devono comparire
        if (!ap) ap = (await sb.from('appointments').select('id,title,kind,starts_at,ends_at,status,place,gcal_id').or(`client_id.eq.${me.id},pro_id.eq.${me.id}`).neq('status', 'cancelled').gte('starts_at', f).lt('starts_at', t)).data || []; // prima di calendario-ricorrenze.sql
        let exByM = {};
        try { const xr = await sb.from('appointment_exceptions').select('*').in('appointment_id', ap.filter(a => a.rrule).map(a => a.id)); (xr.data || []).forEach(x => { (exByM[x.appointment_id] = exByM[x.appointment_id] || []).push({ origStart: x.orig_start, cancelled: x.cancelled, starts_at: x.starts_at, ends_at: x.ends_at, title: x.title, place: x.place, note: x.note }); }); } catch (e) {}
        ap.forEach(a => { if (a.gcal_id) apptGcal.add(a.gcal_id);
          const mk = (s2, e2, x) => ({ k: 'app', id: a.id, gcalId: a.gcal_id || '', s: s2, e: e2, t: ((x && x.title) || a.title || a.kind || 'Appuntamento') + (a.status === 'requested' ? ' (da confermare)' : ''), loc: (x && x.place) || a.place || '', notes: (x && x.note) || '', cal: 'Appuntamenti app', color: '#1572e8', rec: !!a.rrule, rrule: a.rrule || '', origStart: x ? x.origStart : a.starts_at, master: a, ex: x || null });
          if (a.rrule && window.RECUR) RECUR.occurrences(a, exByM[a.id] || [], new Date(f), new Date(t)).forEach(o => L.push(mk(o.s, o.e, o.ex ? { ...o.ex, origStart: o.origStart.toISOString() } : { origStart: o.origStart.toISOString() })));
          else L.push(mk(new Date(a.starts_at), new Date(a.ends_at), null)); });
        if (!isPro()) try { const r = await sb.from('shop_lists').select('data').eq('user_id', me.id).maybeSingle(); const T = r.data && r.data.data && r.data.data.trip; if (T && window.SHOP) window.SHOP.nextTrips(T, 60).forEach(s => L.push({ k: 'shop', s, e: new Date(+s + (+T.dur || 60) * 6e4), t: '🛒 Spesa', cal: 'Spesa', color: '#22a06b' })); } catch (e) {}
      }
      // Google via API (solo coach): tutti i calendari selezionati, colori identici a Google
      S.gon = false; S.gerr = '';
      if (isPro() && window.GCAL) {
        try {
          if (await GCAL.connected()) {
            const cr = await GCAL.calendars(force); S.gcals = cr.calendars || []; S.gcolors = cr.colors || { event: {}, calendar: {} };
            S.gon = true; // collegato e calendari letti: l'editor resta attivo anche se la lettura eventi inciampa
            let er = { events: [], calendars: [] };
            try { er = await GCAL.events(f, t, force); } catch (e2) { S.gerr = 'Lettura eventi Google non riuscita: ' + (e2.message || e2); }
            if (er.calendars && er.calendars.length) S.gcals = er.calendars;
            const byId = new Map(S.gcals.map(c => [c.id, c])); const pal = (S.gcolors && S.gcolors.event) || {};
            (er.events || []).forEach(ev => {
              if (apptGcal.has(ev.id) || (ev.recurringEventId && apptGcal.has(ev.recurringEventId))) return; // già mostrato come appuntamento dell'app (master o sua occorrenza): niente doppioni
              // evento nato nell'app ma appuntamento annullato/inesistente: resta visibile come evento Google,
              // così si può eliminare da qui (la copia Google non resta orfana in sola lettura)
              const c = byId.get(ev.calendarId) || {}; const pc = ev.colorId && pal[ev.colorId];
              L.push({ k: 'g', id: ev.id, calId: ev.calendarId, s: ev.allDay ? new Date(String(ev.start).slice(0, 10) + 'T00:00:00') : new Date(ev.start), e: ev.allDay ? new Date(String(ev.end).slice(0, 10) + 'T00:00:00') : new Date(ev.end),
                t: ev.summary || '(senza titolo)', loc: ev.location || '', notes: ev.description || '', allDay: ev.allDay, rec: !!ev.recurringEventId, recId: ev.recurringEventId || '', origStart: ev.originalStartTime || '', dcApp: ev.dcApp || '',
                rrule: ((ev.recurrence || []).find(x => /^RRULE:/i.test(x)) || '').replace(/^RRULE:/i, ''), masterRec: !!(ev.recurrence && ev.recurrence.length),
                colorId: ev.colorId || '', cal: c.summary || 'Google Calendar', writable: gWritable(c), attendees: ev.attendees || [],
                color: col(pc && pc.background) || col(c.backgroundColor) || '#7a8699', fg: col(pc && pc.foreground) || col(c.foregroundColor) || '' });
            });
          }
        } catch (e) { S.gon = false; S.gerr = 'Google Calendar non raggiungibile: ' + (e.message || e); if (force) toast('Google Calendar: ' + (e.message || e)); }
      }
      if (window.CALSYNC && CALSYNC.native && CALSYNC.native()) {
        const r = await NATIVE.call('cal-read', { ask: false, days: 400, back: 120 });
        const all = (r.calendars || []).map(c => ({ ...c, color: col(c.color) || '#7a8699' }));
        // con l'API Google attiva il dispositivo porta solo i calendari locali: i Google arrivano già dall'API
        S.cals = S.gon ? all.filter(c => c.google === false) : all;
        const keep = new Set(S.cals.map(c => c.id));
        const dt = (v, ad) => ad ? new Date(String(v).slice(0, 10) + 'T00:00:00') : new Date(v); // giorni interi: mezzanotte UTC → giorno locale
        (r.events || []).filter(e => keep.has(e.calId)).forEach(e => L.push({ k: 'dev', id: e.id, calId: e.calId, s: dt(e.s, e.allDay), e: dt(e.e, e.allDay), t: e.t, loc: e.loc, notes: e.notes, allDay: e.allDay, rec: e.rec, cal: e.cal, colorKey: e.colorKey || '', color: col(e.color) || (S.cals.find(c => c.id === e.calId) || {}).color || '#7a8699' }));
      } else if (!S.gon && window.CALSYNC && CALSYNC.linked && CALSYNC.linked()) {
        S.cals = []; (await CALSYNC.events()).forEach(e => L.push({ k: 'ics', s: e.s, e: e.e, t: e.t, loc: e.loc, allDay: e.allDay, cal: 'Il tuo calendario', color: '#7a8699' }));
      }
    } catch (e) { toast('Calendario: ' + (e.message || e)); }
    // niente doppioni tra sorgenti (Google API, dispositivo, iCal): stessa copia una sola volta, vince Google
    const PR = { g: 0, app: 1, dev: 2, ics: 3, shop: 4 }; const byK = new Map();
    L.forEach(e => { const k = String(e.t || '').trim().toLowerCase() + '|' + (+e.s) + '|' + (+e.e); const o = byK.get(k); if (!o || (PR[e.k] ?? 9) < (PR[o.k] ?? 9)) byK.set(k, e); });
    S.ev = [...byK.values()]; S.at = Date.now(); S.loading = false;
  }
  const calKey = e => e.k === 'dev' ? 'c:' + e.calId : e.k === 'g' ? 'g:' + e.calId : e.k;
  const visible = () => S.ev.filter(e => !S.hide.has(calKey(e)));
  const inDay = (e, d) => { const a = day0(d), b = addD(a, 1); return e.s < b && e.e > a || (+e.s === +a && e.allDay); };

  /* ---------- disegno ---------- */
  function title() {
    if (S.mode === 'month') return S.d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    if (S.mode === 'day') return S.d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    const a = monday(S.d), b = addD(a, 6); return `${a.getDate()}${a.getMonth() !== b.getMonth() ? ' ' + a.toLocaleDateString('it-IT', { month: 'short' }) : ''} – ${b.getDate()} ${b.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' })}`;
  }
  const chip = (e, dot) => `<div role="button" tabindex="0" class="cvChip${dot ? ' dot' : ''}${canMove(e) ? ' cvMov' : ''}" data-ev="${S.ev.indexOf(e)}" data-dck="ev:${e.k}:${esc(e.calId || '')}:${esc(e.id || '')}:${e.s.toISOString()}" style="background:${e.color};color:${e.fg || ink(e.color)}" title="${esc(e.t)}">${dot ? `<i style="background:${e.color}"></i>${e.allDay ? '' : '<em>' + hm(e.s) + ' </em>'}` : ''}${linkify(e.t)}</div>`;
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
        return `<div role="button" tabindex="0" class="cvE${canMove(e._o) ? ' cvMov' : ''}" data-ev="${S.ev.indexOf(e._o)}" data-dck="ev:${e._o.k}:${esc(e._o.calId || '')}:${esc(e._o.id || '')}:${e._o.s.toISOString()}" style="top:${top}px;height:${h}px;left:calc(${c / k * 100}% + 1px);width:calc(${100 / k}% - 3px);background:${e.color};color:${e.fg || ink(e.color)}"><b>${linkify(e.t)}</b>${h > 30 ? `<small>${hm(e._o.s)}–${hm(e._o.e)}</small>` : ''}</div>`; }).join('')}</div>`;
    }).join('');
    return `<div class="cvG" style="--n:${n}">${head}<div class="cvAD" style="--n:${n}"><small>tutto il g.</small>${ad}</div><div class="cvS" style="--n:${n}">${hours}${cols}</div></div>`;
  }
  function legend() {
    // il pallino usa il colore REALE del calendario Google (backgroundColor), non quello del singolo evento
    const L = []; const seen = new Set();
    S.gcals.filter(c => c.selected).forEach(c => { const k = 'g:' + c.id; seen.add(k); L.push([k, c.summary, col(c.backgroundColor) || '#7a8699']); });
    S.cals.forEach(c => { const k = 'c:' + c.id; if (!seen.has(k)) { seen.add(k); L.push([k, c.title, c.color]); } });
    S.ev.forEach(e => { const k = calKey(e); if (seen.has(k)) return; seen.add(k); L.push([k, e.cal, e.color]); });
    return L.length ? `<div class="cvLg">${L.map(([k, t, c]) => `<label><input type="checkbox" data-cal="${esc(k)}" ${S.hide.has(k) ? '' : 'checked'}><i style="background:${c}"></i>${esc(t)}</label>`).join('')}</div>` : '';
  }
  function draw() {
    const el = S.host; if (!el || !el.isConnected) return; const sc = el.querySelector('.cvS'), keep = sc ? sc.scrollTop : null;    el.innerHTML = `<div class="cvW"><div class="cvT"><button type="button" data-nav="0">Oggi</button><button type="button" data-nav="-1" aria-label="Precedente">‹</button><button type="button" data-nav="1" aria-label="Successivo">›</button><span class="ttl">${esc(title())}</span>
      <span class="seg">${[['day', 'Giorno'], ['week', 'Settimana'], ['month', 'Mese']].map(([k, t]) => `<button type="button" data-mode="${k}" class="${S.mode === k ? 'on' : ''}">${t}</button>`).join('')}</span>${S.gon ? '<button type="button" data-gsync title="Ricarica da Google Calendar">↻ Google</button>' : ''}${editable() ? '<button type="button" class="add" data-new>+ Evento</button>' : ''}</div>
      ${S.mode === 'month' ? month() : grid(S.mode === 'day' ? 1 : 7)}${legend()}</div>
      ${S.gerr ? `<p class="note" style="margin:6px 2px 0;color:var(--tx-err,#c62828)">${esc(S.gerr)} <button type="button" class="chip" data-gretry>Riprova</button></p>` : ''}
      ${S.gon ? '<p class="note" style="margin:6px 2px 0">Questo è il tuo Google Calendar: tocca un evento per modificarlo, tienilo premuto e trascinalo per spostarlo (bordo basso per allungarlo o accorciarlo), tocca un orario vuoto per crearne uno. Ogni modifica va su Google e quelle fatte su Google arrivano qui.</p>' : isPro() && !editable() ? '<p class="note" style="margin:6px 2px 0">Per modificare il calendario da qui collega Google Calendar: <button type="button" class="chip" data-gconnect>Collega Google Calendar</button></p>' : !editable() && window.NATIVE && NATIVE.inApp() ? '<p class="note" style="margin:6px 2px 0">Aggiorna l\'app all\'ultima versione per aggiungere e modificare gli eventi da qui.</p>' : ''}`;
    const s2 = el.querySelector('.cvS');
    if (s2) {
      if (S.scrollDay && S.mode === 'day') { // vista Giorno appena aperta: parti dal primo evento del giorno, non da metà colonna
        const d0 = day0(S.d), d1 = addD(d0, 1);
        const first = visible().filter(e => !e.allDay && e.s < d1 && e.e > d0).sort((a, b) => a.s - b.s)[0];
        s2.scrollTop = first ? Math.max(0, (Math.max(+first.s, +d0) - d0) / 36e5 * HH - 24) : 7 * HH;
        S.scrollDay = false;
      } else s2.scrollTop = keep != null ? keep : 7 * HH;
    }
  }
  // passando a Giorno da Settimana/Mese: se il giorno corrente è vuoto ma il periodo ha eventi, apri il primo giorno con eventi (oggi se c'è)
  function dayPick(fromMode) {
    const has = d => visible().some(e => inDay(e, d));
    if (has(S.d)) return;
    let days = [];
    if (fromMode === 'week') { const a = monday(S.d); days = [...Array(7).keys()].map(i => addD(a, i)); }
    else if (fromMode === 'month') { const a = new Date(S.d.getFullYear(), S.d.getMonth(), 1); days = [...Array(31).keys()].map(i => addD(a, i)).filter(d => d.getMonth() === S.d.getMonth()); }
    else return;
    const td = day0(new Date());
    if (days.some(d => +d === +td) && has(td)) { S.d = td; return; }
    const f = days.find(has); if (f) S.d = f;
  }
  async function render(force) { await load(force); draw(); }

  /* ---------- modifica ---------- */
  function confirmInApp(msg, okLabel) { // conferma interna all'app (niente finestra nativa del browser)
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'cvO'; o.style.zIndex = '9999';
      o.innerHTML = `<div class="cvF"><p style="margin:0;font-size:16px">${esc(msg)}</p><div class="bt"><button type="button" class="btn ghost" data-cx>Annulla</button><button type="button" class="btn" data-cok style="background:#c62828;color:#fff">${esc(okLabel || 'Elimina')}</button></div></div>`;
      document.body.appendChild(o);
      o.onclick = ev => { if (ev.target.closest('[data-cok]')) { o.remove(); res(true); } else if (ev.target === o || ev.target.closest('[data-cx]')) { o.remove(); res(false); } };
    });
  }
  function gEditor(e, at, adNew) { // evento Google: stesso editor, salvataggio via API (va su Google Calendar)
    const s = e ? e.s : at || (() => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); return x; })(), en = e ? e.e : new Date(+s + 3600e3);
    const W = S.gcals.filter(gWritable);
    const cur = e ? e.calId : ((W.find(c => c.primary) || W[0] || {}).id || '');
    const pal = (S.gcolors && S.gcolors.event) || {};
    const o = document.createElement('div'); o.className = 'cvO';
    o.innerHTML = `<form class="cvF"><h2>${e ? 'Modifica evento' : 'Nuovo evento'} <small style="font-size:13px;color:var(--mut)">Google Calendar</small></h2>
      <label>Titolo<input name="t" required value="${esc(e ? e.t : '')}" placeholder="Es. Palestra, cena, call"></label>
      <label class="ck"><input type="checkbox" name="ad" ${(e && e.allDay) || adNew ? 'checked' : ''}> Tutto il giorno</label>
      <div class="r2"><label>Inizio<input type="date" name="d" value="${ymd(s)}" required></label><label class="tm">Ora<input type="time" name="h" value="${hm(s)}"></label></div>
      <div class="r2"><label>Fine<input type="date" name="d2" value="${ymd(e && e.allDay ? addD(en, -1) : en)}" required></label><label class="tm">Ora<input type="time" name="h2" value="${hm(en)}"></label></div>
      ${W.length ? `<label>Calendario<select name="cal" ${e && e.rec ? 'disabled' : ''}>${W.map(c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>● ${esc(c.summary)}${c.primary ? ' (principale)' : ''}</option>`).join('')}</select></label>` : ''}
      <div><b style="font-size:13px;color:var(--mut)">Colore (come su Google)</b><div class="cvPal" id="cvGPal"></div></div>
      <label>Luogo<input name="loc" value="${esc(e ? e.loc : '')}"></label>
      <label>Note<textarea name="n" rows="2">${esc(e ? e.notes : '')}</textarea></label>
      ${evLinks(e)}
      <label>Promemoria<select name="al"><option value="">Predefinito del calendario</option><option value="0">All'orario dell'evento</option><option value="10">10 minuti prima</option><option value="30">30 minuti prima</option><option value="60">1 ora prima</option><option value="1440">1 giorno prima</option></select></label>
      ${recurHtml(e ? e.rrule : '', s)}
      ${e && e.rec ? '<label>Applica a<select name="scope"><option value="instance">Solo questa occorrenza</option><option value="following">Questa e le successive</option><option value="series">Tutta la serie</option></select></label>' : ''}
      ${e && e.attendees && e.attendees.length ? `<p class="note" style="margin:0">Con: ${esc(e.attendees.join(', '))}</p>` : ''}
      <div class="bt">${e ? '<button type="button" class="btn ghost del" data-del>Elimina</button>' : ''}<button type="button" class="btn ghost" data-x>Annulla</button><button class="btn" type="submit">Salva su Google</button></div></form>`;
    document.body.appendChild(o);
    const f = o.querySelector('form'), tm = () => o.querySelectorAll('.tm').forEach(x => x.style.visibility = f.ad.checked ? 'hidden' : '');
    tm(); f.ad.onchange = tm;
    let pick = e ? (e.colorId || '') : '';
    const paintPal = () => { const el = o.querySelector('#cvGPal'); const cc = (S.gcals.find(c => c.id === (f.cal ? f.cal.value : cur)) || {}).backgroundColor || '#7a8699';
      el.innerHTML = `<button type="button" data-pk="" class="${pick ? '' : 'on'}" style="background:${col(cc)};color:#fff" title="Colore del calendario">✓</button>` + Object.keys(pal).sort((a, b) => +a - +b).map(k => `<button type="button" data-pk="${esc(k)}" class="${pick === k ? 'on' : ''}" style="background:${col(pal[k].background)};color:${col(pal[k].foreground) || '#fff'}" title="Colore Google ${esc(k)}">✓</button>`).join(''); };
    paintPal(); if (f.cal) f.cal.onchange = paintPal;
    wireRecur(o, f, () => new Date(f.d.value + 'T' + (f.h.value || '09:00')));
    o.addEventListener('click', ev => { const b = ev.target.closest('[data-pk]'); if (!b) return; pick = b.dataset.pk; o.querySelectorAll('#cvGPal [data-pk]').forEach(x => x.classList.toggle('on', x === b)); });
    f.d.onchange = () => { if (f.d2.value < f.d.value) f.d2.value = f.d.value; };
    const payload = () => { const ad = f.ad.checked; const p = { summary: f.t.value.trim(), location: f.loc.value, description: f.n.value, colorId: pick, allDay: ad, timeZone: 'Europe/Rome' };
      if (ad) { p.startDate = f.d.value; p.endDate = ymd(addD(new Date(f.d2.value + 'T00:00:00'), 1)); }
      else { p.start = new Date(f.d.value + 'T' + (f.h.value || '09:00')).toISOString(); p.end = new Date(f.d2.value + 'T' + (f.h2.value || '10:00')).toISOString(); }
      if (f.al && f.al.value !== '') p.reminderMinutes = +f.al.value;
      const rr = readRecur(f, ad ? new Date(f.d.value + 'T00:00:00') : new Date(f.d.value + 'T' + (f.h.value || '09:00')));
      const scope = f.scope ? f.scope.value : 'instance';
      if (!e || scope === 'series' || scope === 'following') p.recurrence = rr ? ['RRULE:' + rr] : [];
      return p; };
    o.onclick = async ev => {
      if (ev.target === o || ev.target.closest('[data-x]')) return o.remove();
      if (ev.target.closest('[data-del]')) { const scope = f.scope ? f.scope.value : 'instance'; if (!await confirmInApp(scope === 'series' ? 'Eliminare tutta la serie? Sparisce anche da Google Calendar.' : scope === 'following' ? 'Eliminare questa occorrenza e le successive? Spariscono anche da Google Calendar.' : 'Eliminare questo evento? Sparisce anche da Google Calendar.')) return;
        try { await GCAL.remove(e.calId, e.id, { scope, recurringEventId: e.recId, originalStartTime: e.origStart }); o.remove(); toast('Evento eliminato da Google Calendar'); after(); } catch (er) { toast('Non eliminato: ' + er.message); } }
    };
    f.onsubmit = async ev => {
      ev.preventDefault(); const p = payload();
      if (!p.allDay && Date.parse(p.end) <= Date.parse(p.start)) return toast('La fine deve essere dopo l\'inizio');
      const b = f.querySelector('[type=submit]'); b.disabled = true;
      try {
        if (!e) await GCAL.create(f.cal.value, p);
        else {
          let calId = e.calId, id = e.id;
          if (f.cal && f.cal.value !== e.calId && !e.rec) { const mv = await GCAL.move(e.calId, e.id, f.cal.value); calId = f.cal.value; id = mv.id; }
          await GCAL.patch(calId, id, p, { scope: f.scope ? f.scope.value : 'instance', recurringEventId: e.recId, originalStartTime: e.origStart });
        }
        o.remove(); toast(e ? 'Evento aggiornato su Google Calendar' : 'Evento aggiunto: lo trovi anche in Google Calendar'); after();
      } catch (er) { b.disabled = false; toast('Non salvato: ' + er.message); }
    };
  }
  /* ---------- appuntamenti dell'app ricorrenti: persistenza via RECUR (master + eccezioni) ---------- */
  async function appState(masterId) {
    const { sb } = dc();
    const m = (await sb.from('appointments').select('*').eq('id', masterId).single()).data;
    let ex = []; try { ex = ((await sb.from('appointment_exceptions').select('*').eq('appointment_id', masterId)).data || []).map(x => ({ masterId: x.appointment_id, origStart: x.orig_start, cancelled: x.cancelled, starts_at: x.starts_at, ends_at: x.ends_at, title: x.title, place: x.place, note: x.note })); } catch (e) {}
    return { masters: [m], exceptions: ex };
  }
  async function appPersist(before, afterSt) {
    const { sb, me } = dc(); const rid = m => (m && m._newId) || m.id; // id reale DB (i master nuovi nascono con id temporaneo)
    const bM = new Map(before.masters.map(x => [rid(x), x])), aM = new Map(afterSt.masters.map(x => [rid(x), x]));
    for (const [id, m] of aM) {
      const row = { pro_id: m.pro_id, client_id: m.client_id, kind: m.kind, title: m.title, place: m.place, note: m.note, starts_at: m.starts_at, ends_at: m.ends_at, status: m.status || 'confirmed', rrule: m.rrule || null };
      if (!bM.has(id)) { const r = await sb.from('appointments').insert(row).select().single(); if (r.error) throw new Error(r.error.message); m._newId = r.data.id; }
      else if (JSON.stringify(bM.get(id)) !== JSON.stringify(m)) { const r = await sb.from('appointments').update(row).eq('id', id); if (r.error) throw new Error(r.error.message); }
    }
    for (const id of bM.keys()) if (!aM.has(id)) { const r = await sb.from('appointments').update({ status: 'cancelled' }).eq('id', id); if (r.error) throw new Error(r.error.message); }
    const idOf = id => { const m = afterSt.masters.find(x => x.id === id) || before.masters.find(x => x.id === id); return m ? rid(m) : id; };
    const bX = new Map(before.exceptions.map(x => [idOf(x.masterId) + '|' + x.origStart, x])), aX = new Map(afterSt.exceptions.map(x => [idOf(x.masterId) + '|' + x.origStart, x]));
    for (const [k, x] of aX) if (JSON.stringify(bX.get(k)) !== JSON.stringify(x)) { const r = await sb.from('appointment_exceptions').upsert({ appointment_id: idOf(x.masterId), orig_start: x.origStart, cancelled: !!x.cancelled, starts_at: x.starts_at || null, ends_at: x.ends_at || null, title: x.title || null, place: x.place || null, note: x.note || null }, { onConflict: 'appointment_id,orig_start' }); if (r.error) throw new Error(r.error.message); }
    for (const k of bX.keys()) if (!aX.has(k)) { const [mid, os] = k.split('|'); const r = await sb.from('appointment_exceptions').delete().eq('appointment_id', mid).eq('orig_start', os); if (r.error) throw new Error(r.error.message); }
  }
  function appEditor(e) { // occorrenza di appuntamento dell'app (coach): modifica/elimina con ambito
    const m = e.master; const o = document.createElement('div'); o.className = 'cvO';
    o.innerHTML = `<form class="cvF"><h2>Modifica appuntamento</h2>
      <label>Titolo<input name="t" value="${esc(e.t.replace(/ \(da confermare\)$/, ''))}"></label>
      <div class="r2"><label>Giorno<input type="date" name="d" value="${ymd(e.s)}" required></label><label>Ora<input type="time" name="h" value="${hm(e.s)}"></label></div>
      <div class="r2"><label>Fine<input type="date" name="d2" value="${ymd(e.e)}" required></label><label>Ora fine<input type="time" name="h2" value="${hm(e.e)}"></label></div>
      <label>Luogo o link<input name="loc" value="${esc(e.loc || '')}"></label>
      ${recurHtml(m.rrule || '', new Date(m.starts_at))}
      ${m.rrule ? '<label>Applica a<select name="scope"><option value="instance">Solo questa occorrenza</option><option value="following">Questa e le successive</option><option value="series">Tutta la serie</option></select></label>' : ''}
      <div class="bt"><button type="button" class="btn ghost del" data-del>Elimina</button><button type="button" class="btn ghost" data-x>Annulla</button><button class="btn" type="submit">Salva</button></div></form>`;
    document.body.appendChild(o); const f = o.querySelector('form');
    wireRecur(o, f, () => new Date(m.starts_at));
    const run = async op => { const st = await appState(m.id); const afterSt = op.del ? RECUR.applyDelete(st, op) : RECUR.applyEdit(st, op); await appPersist(st, afterSt); o.remove(); toast('Appuntamento aggiornato'); after(); };
    o.onclick = async ev => {
      if (ev.target === o || ev.target.closest('[data-x]')) return o.remove();
      if (ev.target.closest('[data-del]')) { const scope = f.scope ? f.scope.value : 'series'; if (!await confirmInApp(scope === 'series' ? 'Annullare tutta la serie?' : scope === 'following' ? 'Annullare questa occorrenza e le successive?' : 'Annullare solo questa occorrenza?')) return;
        try { await run({ del: true, scope, masterId: m.id, origStart: e.origStart }); } catch (er) { toast('Non eliminato: ' + er.message); } }
    };
    f.onsubmit = async ev => { ev.preventDefault(); const st = new Date(f.d.value + 'T' + (f.h.value || '09:00')), en = new Date(f.d2.value + 'T' + (f.h2.value || '10:00')); if (en <= st) return toast('La fine deve essere dopo l\'inizio');
      const scope = f.scope ? f.scope.value : 'series';
      const patch = { title: f.t.value.trim(), place: f.loc.value, starts_at: st.toISOString(), ends_at: en.toISOString() };
      if (scope !== 'instance') patch.rrule = readRecur(f, new Date(m.starts_at)) || null;
      try { await run({ scope, masterId: m.id, origStart: e.origStart, patch }); } catch (er) { toast('Non salvato: ' + er.message); } };
  }
  function editor(e, at, adNew) {
    const ed = editable(), dev = !e || e.k === 'dev';
    if (e && e.k === 'app' && isPro() && window.RECUR && e.master) return appEditor(e);
    if (e && e.k === 'g' && e.writable) return gEditor(e, at);
    if (e && !dev) { // appuntamento dell'app, spesa, iCal, Google in sola lettura: solo lettura
      const o = document.createElement('div'); o.className = 'cvO';
      o.innerHTML = `<div class="cvF"><h2>${linkify(e.t)}</h2><p style="margin:0">${e.allDay ? e.s.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) : e.s.toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' – ' + hm(e.e)}</p>${e.loc ? `<p class="note" style="margin:0">📍 ${linkify(e.loc)}</p>` : ''}${e.notes ? `<p class="note" style="margin:0;white-space:pre-line">${linkify(e.notes)}</p>` : ''}
        <p class="note" style="margin:0">${e.k === 'app' ? 'Appuntamento dell\'app: lo gestisci dall\'elenco qui sopra.' : e.k === 'shop' ? 'Giorno della spesa: lo cambi in Nutrizione → Spesa.' : e.k === 'g' ? 'Calendario Google «' + esc(e.cal) + '» in sola lettura: si modifica da Google Calendar.' + (e.dcApp ? ' Questo evento è una copia creata dall\'app e l\'appuntamento non è più attivo: puoi eliminarla da qui.' : '') : 'Dal tuo calendario collegato.'}</p><p class="note" data-gerr style="margin:0;color:var(--tx-err,#c62828)" hidden></p><div class="bt">${e.k === 'g' ? '<button type="button" class="btn ghost del" data-gdel>Elimina da Google</button>' : ''}<button type="button" class="btn ghost" data-x>Chiudi</button></div></div>`;
      document.body.appendChild(o); o.onclick = async ev => { if (ev.target === o || ev.target.closest('[data-x]')) o.remove();
        if (ev.target.closest('[data-gdel]')) { if (!await confirmInApp(e.dcApp ? 'Eliminare questo evento da Google Calendar? È una copia creata dall\'app e l\'appuntamento non è più attivo.' : 'Eliminare questo evento da Google Calendar? Se il calendario è davvero in sola lettura, Google rifiuterà e vedrai l\'errore qui nella scheda.')) return;
          const ge = o.querySelector('[data-gerr]'); if (ge) { ge.hidden = true; ge.textContent = ''; }
          try { await GCAL.remove(e.calId, e.id, e.rec ? { recurringEventId: e.recId, originalStartTime: e.origStart } : {}); o.remove(); toast('Evento eliminato da Google Calendar'); after(); }
          catch (er) { if (ge) { ge.textContent = 'Non eliminato: ' + er.message; ge.hidden = false; } toast('Non eliminato: ' + er.message); } } }; return;
    }
    if (!ed) return;
    if (!e && S.gon) return gEditor(null, at, adNew);
    const s = e ? e.s : at || (() => { const x = new Date(); x.setMinutes(0, 0, 0); x.setHours(x.getHours() + 1); return x; })(), en = e ? e.e : new Date(+s + 3600e3);
    const W = S.cals.filter(c => c.w); const cur = e ? e.calId : (W.find(c => c.main) || W.find(c => c.google) || W.find(c => c.primary) || W[0] || {}).id;
    const o = document.createElement('div'); o.className = 'cvO';
    o.innerHTML = `<form class="cvF"><h2>${e ? 'Modifica evento' : 'Nuovo evento'}</h2>
      <label>Titolo<input name="t" required value="${esc(e ? e.t : '')}" placeholder="Es. Palestra, cena, call"></label>
      <label class="ck"><input type="checkbox" name="ad" ${(e && e.allDay) || adNew ? 'checked' : ''}> Tutto il giorno</label>
      <div class="r2"><label>Inizio<input type="date" name="d" value="${ymd(s)}" required></label><label class="tm">Ora<input type="time" name="h" value="${hm(s)}"></label></div>
      <div class="r2"><label>Fine<input type="date" name="d2" value="${ymd(e && e.allDay ? addD(en, -1) : en)}" required></label><label class="tm">Ora<input type="time" name="h2" value="${hm(en)}"></label></div>
      ${W.length ? `<label>Calendario<select name="cal" ${e && e.rec ? 'disabled' : ''}>${W.map(c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>● ${esc(c.title)}${c.acc && c.acc !== c.title ? ' · ' + esc(c.acc) : ''}${c.accType && !c.google ? ' (solo su questo telefono)' : ''}</option>`).join('')}</select></label>` : ''}
 ${window.NATIVE && NATIVE.has('calColor') ? '<div><b style="font-size:13px;color:var(--mut)">Colore</b><div class="cvPal" id="cvPal"><small class="note">…</small></div></div>' : ''}
      <label>Luogo<input name="loc" value="${esc(e ? e.loc : '')}"></label>
      <label>Note<textarea name="n" rows="2">${esc(e ? e.notes : '')}</textarea></label>
      ${evLinks(e)}
      ${e ? '' : '<label>Promemoria<select name="al"><option value="">Nessuno</option><option value="10">10 minuti prima</option><option value="30" selected>30 minuti prima</option><option value="60">1 ora prima</option><option value="1440">1 giorno prima</option></select></label>'}
      ${e ? '' : recurHtml('', s)}
      ${e && e.rec ? '<p class="note" style="margin:0">Evento ripetuto: cambi solo questa volta.</p>' : ''}
      <div class="bt">${e ? '<button type="button" class="btn ghost del" data-del>Elimina</button>' : ''}<button type="button" class="btn ghost" data-x>Annulla</button><button class="btn" type="submit">Salva</button></div></form>`;
    document.body.appendChild(o);
    const f = o.querySelector('form'), tm = () => o.querySelectorAll('.tm').forEach(x => x.style.visibility = f.ad.checked ? 'hidden' : '');
    tm(); f.ad.onchange = tm;
    let pick = e ? (e.colorKey || '') : '', pal = [];
    const paintPal = async () => { const el = o.querySelector('#cvPal'); if (!el) return; const cid = f.cal ? f.cal.value : (e && e.calId); const cc = (S.cals.find(c => c.id === cid) || {}).color || '#7a8699';
      try { pal = (await NATIVE.call('cal-colors', { calId: cid })).colors || []; } catch (er) { pal = []; }
      el.innerHTML = `<button type="button" data-pk="" class="${pick ? '' : 'on'}" style="background:${cc}" title="Colore del calendario">✓</button>` + pal.map(p => `<button type="button" data-pk="${esc(p.key)}" class="${pick === p.key ? 'on' : ''}" style="background:${col(p.color)}" title="Colore ${esc(p.key)}"></button>`).join('') + (pal.length ? '' : '<small class="note">Questo calendario usa solo il suo colore.</small>'); };
    paintPal(); if (f.cal) f.cal.onchange = () => { pick = ''; paintPal(); };
    wireRecur(o, f, () => new Date(f.d.value + 'T' + (f.h.value || '09:00')));
    o.addEventListener('click', ev => { const b = ev.target.closest('[data-pk]'); if (!b) return; pick = b.dataset.pk; o.querySelectorAll('#cvPal [data-pk]').forEach(x => x.classList.toggle('on', x === b)); });
    f.d.onchange = () => { if (f.d2.value < f.d.value) f.d2.value = f.d.value; };
    o.onclick = async ev => {
      if (ev.target === o || ev.target.closest('[data-x]')) return o.remove();
      if (ev.target.closest('[data-del]')) { if (!await confirmInApp('Eliminare questo evento? Sparisce anche da Google Calendar.')) return;
        try { await NATIVE.call('cal-del', { evId: e.id, inst: e.rec ? e.s.toISOString() : undefined }); o.remove(); toast('Evento eliminato'); after(); } catch (er) { toast('Non eliminato: ' + er.message); } }
    };
    f.onsubmit = async ev => {
      ev.preventDefault(); const ad = f.ad.checked;
      const st = ad ? new Date(f.d.value + 'T00:00:00') : new Date(f.d.value + 'T' + (f.h.value || '09:00')), et = ad ? addD(new Date(f.d2.value + 'T00:00:00'), 1) : new Date(f.d2.value + 'T' + (f.h2.value || '10:00'));
      if (et <= st) return toast('La fine deve essere dopo l\'inizio');
      const x = { title: f.t.value.trim(), s: st.toISOString(), e: et.toISOString(), allDay: ad, loc: f.loc.value, notes: f.n.value };
      if (ad) { x.s = ymd(st) + 'T00:00:00.000Z'; x.e = ymd(et) + 'T00:00:00.000Z'; } // Android vuole i giorni interi a mezzanotte UTC
      if (o.querySelector('#cvPal')) { x.colorKey = pick; const p = pal.find(q => q.key === pick); if (p) x.color = col(p.color); }
      if (e) { x.id = e.id; if (e.rec) x.inst = e.s.toISOString(); else if (f.cal && f.cal.value !== e.calId) x.calId = f.cal.value; } else { if (f.cal) x.calId = f.cal.value; if (f.al && f.al.value) x.alarm = +f.al.value; const rr = readRecur(f, st); if (rr) x.rrule = rr; }
      const b = f.querySelector('[type=submit]'); b.disabled = true;
      try { const r = await NATIVE.call('cal-save', { ev: x }); if (r.denied) throw new Error('permesso calendario negato'); o.remove(); toast(e ? (r.moved ? 'Evento spostato nel calendario scelto' : 'Evento aggiornato') : ((S.cals.find(c => c.id === x.calId) || {}).google === false ? 'Evento aggiunto in un calendario solo del telefono: per vederlo su Google scegli il calendario Google' : 'Evento aggiunto: lo trovi anche in Google Calendar')); after(); }
      catch (er) { b.disabled = false; toast('Non salvato: ' + er.message); }
    };
  }
  function after() { S.at = 0; render(true); if (window.CALSYNC && CALSYNC.reload) CALSYNC.reload(); [6000, 20000].forEach(t => setTimeout(() => { if (S.host && S.host.isConnected) render(true); }, t)); }
  // allineamento con Google: chiede la sincronizzazione all'apertura (max una volta al minuto) e rilegge il calendario ogni 30 secondi mentre è a schermo
  let syncAt = 0;
  function gsync() { if (!(window.NATIVE && NATIVE.has('calSync')) || Date.now() - syncAt < 60e3) return; syncAt = Date.now(); NATIVE.call('cal-sync', {}).then(() => [5000, 15000].forEach(t => setTimeout(() => { if (S.host && S.host.isConnected && !document.hidden) render(true); }, t))).catch(() => {}); }
  setInterval(() => { if (S.host && S.host.isConnected && !document.hidden && !document.querySelector('.cvO') && !D.on && !D.e && window.CALSYNC && CALSYNC.native && CALSYNC.native()) render(true); }, 30000);
  // Google via API: le modifiche fatte su Google arrivano da sole (watch lato server + rilettura leggera ogni minuto)
  setInterval(() => { if (S.gon && S.host && S.host.isConnected && !document.hidden && !document.querySelector('.cvO') && !D.on && !D.e) render(true); }, 60000);
  addEventListener('dc-gcal', () => { if (S.host && S.host.isConnected) render(true); });


  /* ---------- tieni premuto e trascina (come Google Calendar) ---------- */
  // Tieni premuto ~0,4 s su un evento del calendario del dispositivo, trascinalo su un altro giorno/ora e rilascia:
  // l'evento si sposta (stessa durata), Google Calendar si aggiorna da solo. Passi da 15 minuti.
  const D = { t: null, tp: null, e: null, src: null, x0: 0, y0: 0, lx: 0, ly: 0, on: false, gh: null, off: 0, tgt: null, quiet: 0, scr: null, mode: 'move', newEnd: null, pid: null, touch: false, scroll: false, scrolled: 0 };
  const canMove = e => !!e && ((e.k === 'dev' && natEdit() && (S.cals.find(c => c.id === e.calId) || { w: true }).w !== false) || (e.k === 'g' && S.gon && e.writable) || (e.k === 'app' && isPro()));
  const pt = ev => ({ x: ev.clientX, y: ev.clientY });
  const LONGPRESS = 330, LONGPRESS_RESIZE = 220, MOVE_MOUSE = 5, MOVE_TOUCH = 14;
  function dStart(ev) {
    if (D.pid != null || (ev.pointerType === 'mouse' && ev.button > 0)) return;
    if (ev.target.closest && ev.target.closest('a[data-cvlink]')) return; // il drag non parte da un link
    const b = ev.target.closest && ev.target.closest('.cvW [data-ev]'); if (!b || !S.host || !S.host.contains(b)) return;
    const e = S.ev[+b.dataset.ev]; if (!canMove(e)) return;
    const p = pt(ev); const r = b.getBoundingClientRect();
    const resize = b.classList.contains('cvE') && !e.allDay && r.height >= 20 && p.y > r.bottom - 14; // bordo basso: allunga/accorcia
    Object.assign(D, { e, src: b, x0: p.x, y0: p.y, lx: p.x, ly: p.y, on: false, mode: resize ? 'resize' : 'move', newEnd: null, pid: ev.pointerId, touch: ev.pointerType === 'touch', scroll: false, scrolled: 0 });
    try { b.setPointerCapture(ev.pointerId); } catch (er) {}
    clearTimeout(D.t); clearTimeout(D.tp);
    if (D.touch) { // touch: tieni premuto per sollevare l'evento (come Google Calendar); uno swipe rapido scorre la griglia
      D.tp = setTimeout(() => { if (D.src) D.src.classList.add('cvPress'); }, 150);
      D.t = setTimeout(() => dGo(pt(ev)), resize ? LONGPRESS_RESIZE : LONGPRESS);
    }
  }
  function dGo(p) {
    const b = D.src; if (!b || !b.isConnected || D.on) return; D.on = true; document.body.classList.add('cvDragging');
    if (navigator.vibrate) try { navigator.vibrate(25); } catch (er) {}
    const r = b.getBoundingClientRect(); D.off = p.y - r.top;
    const g = document.createElement('div'); g.className = 'cvGhost'; g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${Math.max(r.width, 90)}px;height:${b.classList.contains('cvE') ? r.height : 22}px;background:${D.e.color};color:${ink(D.e.color)}`;
    g.innerHTML = `<b>${esc(D.e.t)}</b><small></small>`; document.body.appendChild(g); D.gh = g; b.classList.add('cvDragSrc'); b.classList.remove('cvPress'); dMove(null, p);
  }
  function dCleanup() {
    clearTimeout(D.t); clearTimeout(D.tp); clearInterval(D.scr); D.scr = null; D.on = false; document.body.classList.remove('cvDragging');
    if (D.gh) D.gh.remove(); D.gh = null; if (D.src) D.src.classList.remove('cvDragSrc', 'cvPress'); document.querySelectorAll('.cvDrop').forEach(x => x.classList.remove('cvDrop'));
  }
  async function dEnd(cancel) {
    const was = D.on, scrolled = D.scrolled; dCleanup();
    const e = D.e, t = D.tgt, mode = D.mode, ne = D.newEnd; D.e = D.src = D.tgt = null; D.mode = 'move'; D.newEnd = null; D.pid = null; D.scroll = false; D.scrolled = 0;
    if (!was) { if (scrolled > 6) D.quiet = Date.now(); return; }
    D.quiet = Date.now();
    if (cancel || !e) { draw(); return; }
    if (mode === 'resize') {
      if (!ne || +ne === +e.e) { draw(); return; }
      const scope = await scopeAsk(e); if (!scope) { draw(); return; }
      resizeTo(e, ne, scope); return;
    }
    if (!t || (+t.s === +e.s && !!t.allDay === !!e.allDay)) { draw(); return; }
    const scope = await scopeAsk(e); if (!scope) { draw(); return; }
    moveTo(e, t, scope);
  }
  // evento ricorrente Google: "solo questo evento o tutta la serie?" (come Google Calendar)
  function scopeAsk(e, verb) {
    if (!((e.k === 'g' || e.k === 'app') && e.rec)) return Promise.resolve('instance');
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'cvO'; o.style.zIndex = '9999';
      o.innerHTML = `<div class="cvF"><h2>Evento ripetuto</h2><p style="margin:0">${esc(verb || 'Vuoi spostare')} solo questo evento, questo e i successivi, o tutta la serie?</p><div class="bt"><button type="button" class="btn ghost" data-cx>Annulla</button><button type="button" class="btn ghost" data-one>Solo questo</button><button type="button" class="btn ghost" data-fol>Questo e i successivi</button><button type="button" class="btn" data-all>Tutta la serie</button></div></div>`;
      document.body.appendChild(o);
      o.onclick = ev => { if (ev.target.closest('[data-all]')) { o.remove(); res('series'); } else if (ev.target.closest('[data-fol]')) { o.remove(); res('following'); } else if (ev.target.closest('[data-one]')) { o.remove(); res('instance'); } else if (ev.target === o || ev.target.closest('[data-cx]')) { o.remove(); res(null); } };
    });
  }
  /* ---------- sezione "Ripeti" (editor evento, parità Google Calendar) ---------- */
  function recurHtml(rrule, start) {
    const R = window.RECUR; const r = R && rrule ? R.parse(rrule) : null;
    const cur = !r ? '' : r.freq === 'DAILY' && r.interval === 1 ? 'daily' : r.freq === 'WEEKLY' && r.interval === 1 && r.byday.length <= 1 ? 'weekly' : r.freq === 'MONTHLY' && r.interval === 1 && !r.byday.length ? 'monthly-date' : r.freq === 'MONTHLY' && r.interval === 1 && r.byday.length === 1 && r.byday[0].ord != null ? 'monthly-weekday' : r.freq === 'YEARLY' && r.interval === 1 ? 'yearly' : 'custom';
    const dow = start.getDay(), dn = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][dow];
    const wd = R ? R.nthWeekday(start) : 1, ordL = { 1: 'primo', 2: 'secondo', 3: 'terzo', 4: 'quarto', 5: 'ultimo' }[wd];
    const days = r && r.byday.length ? r.byday.map(b => b.dow) : [dow];
    const endMode = r && r.count ? 'count' : r && r.until ? 'until' : 'never';
    const untilV = r && r.until ? ymd(new Date(r.until)) : '';
    return `<label>Ripeti<select name="rep">
      <option value="" ${cur === '' ? 'selected' : ''}>Non si ripete</option>
      <option value="daily" ${cur === 'daily' ? 'selected' : ''}>Ogni giorno</option>
      <option value="weekly" ${cur === 'weekly' ? 'selected' : ''}>Ogni settimana (${dn})</option>
      <option value="monthly-date" ${cur === 'monthly-date' ? 'selected' : ''}>Ogni mese il giorno ${start.getDate()}</option>
      <option value="monthly-weekday" ${cur === 'monthly-weekday' ? 'selected' : ''}>Ogni mese il ${ordL} ${dn}</option>
      <option value="yearly" ${cur === 'yearly' ? 'selected' : ''}>Ogni anno</option>
      <option value="custom" ${cur === 'custom' ? 'selected' : ''}>Personalizzata…</option></select></label>
    <div data-repCustom ${cur === 'custom' ? '' : 'hidden'} style="display:grid;gap:8px;border:1px solid var(--line);border-radius:12px;padding:10px">
      <div class="r2"><label>Ogni<input type="number" name="repInt" min="1" max="99" value="${r ? r.interval : 1}"></label>
      <label>Frequenza<select name="repFreq">${[['DAILY', 'giorni'], ['WEEKLY', 'settimane'], ['MONTHLY', 'mesi'], ['YEARLY', 'anni']].map(([v, t]) => `<option value="${v}" ${r && r.freq === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <div data-repDays><b style="font-size:13px;color:var(--mut)">Giorni della settimana</b><div style="display:flex;gap:4px;flex-wrap:wrap">${['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((x, i) => { const d = (i + 1) % 7; return `<label class="ck" style="border:1px solid var(--line);border-radius:8px;padding:4px 7px"><input type="checkbox" name="repDow" value="${d}" ${days.includes(d) ? 'checked' : ''}>${x}</label>`; }).join('')}</div></div>
      <div data-repMonth><label>Mensile per<select name="repMonthMode"><option value="date" ${r && r.byday.length ? '' : 'selected'}>data (giorno ${start.getDate()})</option><option value="weekday" ${r && r.byday.length ? 'selected' : ''}>giorno della settimana (${ordL} ${dn})</option></select></label></div>
      <div class="r2"><label>Fine<select name="repEnd"><option value="never" ${endMode === 'never' ? 'selected' : ''}>Mai</option><option value="until" ${endMode === 'until' ? 'selected' : ''}>In data</option><option value="count" ${endMode === 'count' ? 'selected' : ''}>Dopo N volte</option></select></label>
      <label data-repUntil ${endMode === 'until' ? '' : 'hidden'}>Data fine<input type="date" name="repUntil" value="${untilV}"></label>
      <label data-repCount ${endMode === 'count' ? '' : 'hidden'}>Occorrenze<input type="number" name="repCount" min="1" max="999" value="${r && r.count ? r.count : 10}"></label></div>
    </div>
    <p class="note" data-repSum style="margin:0">${r && R ? esc(R.describe(r, start)) : ''}</p>`;
  }
  function readRecur(f, start) {
    const R = window.RECUR; if (!R || !f.rep) return '';
    const v = f.rep.value; if (!v) return '';
    let r;
    if (v !== 'custom') r = R.preset(v, start);
    else {
      r = { freq: f.repFreq.value, interval: Math.max(1, +f.repInt.value || 1), byday: [], bymonthday: [], bymonth: [], count: null, until: null };
      if (r.freq === 'WEEKLY') r.byday = [...f.querySelectorAll('[name=repDow]:checked')].map(x => ({ ord: null, dow: +x.value }));
      if (r.freq === 'MONTHLY') { if (f.repMonthMode.value === 'weekday') r.byday = R.preset('monthly-weekday', start).byday; else r.bymonthday = [start.getDate()]; }
      if (r.freq === 'YEARLY') { r.bymonth = [start.getMonth() + 1]; r.bymonthday = [start.getDate()]; }
    }
    if (f.repEnd && f.repEnd.value === 'until' && f.repUntil.value) r.until = new Date(f.repUntil.value + 'T23:59:59');
    if (f.repEnd && f.repEnd.value === 'count') r.count = Math.max(1, +f.repCount.value || 1);
    return R.build(r);
  }
  function wireRecur(o, f, startFn) {
    if (!f.rep) return;
    const upd = () => { const c = o.querySelector('[data-repCustom]'); if (c) c.hidden = f.rep.value !== 'custom';
      const u = o.querySelector('[data-repUntil]'), n = o.querySelector('[data-repCount]'); if (u) u.hidden = !(f.repEnd && f.repEnd.value === 'until'); if (n) n.hidden = !(f.repEnd && f.repEnd.value === 'count');
      const dd = o.querySelector('[data-repDays]'), mm = o.querySelector('[data-repMonth]'); if (dd) dd.hidden = !(f.repFreq && f.repFreq.value === 'WEEKLY'); if (mm) mm.hidden = !(f.repFreq && f.repFreq.value === 'MONTHLY');
      const sm = o.querySelector('[data-repSum]'); if (sm && window.RECUR) { const rr = readRecur(f, startFn()); sm.textContent = rr ? RECUR.describe(rr, startFn()) : ''; } };
    f.addEventListener('change', upd); upd();
  }
  async function gcalCalOf(gid) { // calendario Google di un appuntamento dell'app (per spostare anche la copia Google)
    try { const { sb, me } = dc(); const r = await sb.from('gcal_busy').select('calendar_id').eq('pro_id', me.id).eq('gid', gid).maybeSingle(); return (r.data && r.data.calendar_id) || 'primary'; } catch (er) { return 'primary'; }
  }
  async function appSave(e, ns, ne2) { // appuntamento dell'app: aggiorna la riga e, se c'è, la copia su Google
    const { sb } = dc();
    if (e.gcalId && S.gon) await GCAL.patch(await gcalCalOf(e.gcalId), e.gcalId, { allDay: false, start: ns.toISOString(), end: ne2.toISOString(), timeZone: 'Europe/Rome' });
    const r = await sb.from('appointments').update({ starts_at: ns.toISOString(), ends_at: ne2.toISOString() }).eq('id', e.id);
    if (r.error) throw new Error(r.error.message);
  }
  async function resizeTo(e, ne, scope) {
    const old = e.e; e.e = ne; draw();
    if (e.k === 'g') {
      try {
        if (scope === 'series') await GCAL.patch(e.calId, e.id, { endShiftMs: +ne - +old }, { scope: 'series', recurringEventId: e.recId });
        else if (scope === 'following') await GCAL.patch(e.calId, e.id, { endShiftMs: +ne - +old, recurrence: e.rrule ? ['RRULE:' + e.rrule] : [] }, { scope: 'following', recurringEventId: e.recId, originalStartTime: e.origStart });
        else await GCAL.patch(e.calId, e.id, { allDay: false, start: e.s.toISOString(), end: ne.toISOString(), timeZone: 'Europe/Rome' }, { scope: 'instance', recurringEventId: e.recId, originalStartTime: e.origStart });
        toast('Durata aggiornata su Google: fino alle ' + hm(ne)); after();
      } catch (er) { e.e = old; draw(); toast('Durata non aggiornata: ' + (er.message || er)); }
      return;
    }
    if (e.k === 'app') {
      try {
        if (e.rec && window.RECUR && e.master) { const st = await appState(e.master.id); const afterSt = RECUR.applyEdit(st, { scope, masterId: e.master.id, origStart: e.origStart, patch: { starts_at: e.s.toISOString(), ends_at: ne.toISOString() } }); await appPersist(st, afterSt); }
        else await appSave(e, e.s, ne);
        toast('Durata aggiornata: fino alle ' + hm(ne)); after(); }
      catch (er) { e.e = old; draw(); toast('Durata non aggiornata: ' + (er.message || er)); }
      return;
    }
    const x = { id: e.id, title: e.t, s: e.s.toISOString(), e: ne.toISOString(), allDay: false, loc: e.loc || '', notes: e.notes || '' };
    if (e.rec) x.inst = e.s.toISOString();
    try { const r = await NATIVE.call('cal-save', { ev: x }); if (r.denied) throw new Error('permesso calendario negato'); toast('Durata aggiornata: fino alle ' + hm(ne)); after(); }
    catch (er) { e.e = old; draw(); toast('Durata non aggiornata: ' + (er.message || er)); }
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
    if (!D.on) {
      const dx = p.x - D.x0, dy = p.y - D.y0, dist = Math.hypot(dx, dy);
      if (!D.touch) { if (dist > MOVE_MOUSE) dGo(p); return; } // mouse/penna: trascina subito, come Google Calendar
      if (D.scroll) { // swipe rapido prima del long-press: scorri la griglia (o la pagina in vista Mese)
        const sc = S.host && S.host.querySelector('.cvS'); const dyy = D.ly - p.y; D.scrolled += Math.abs(dyy);
        if (sc) sc.scrollTop += dyy; else window.scrollBy(0, dyy);
        D.lx = p.x; D.ly = p.y; return;
      }
      if (dist > MOVE_TOUCH) { clearTimeout(D.t); clearTimeout(D.tp); if (D.src) D.src.classList.remove('cvPress'); D.scroll = true; D.lx = p.x; D.ly = p.y; }
      return;
    }
    if (ev && ev.cancelable) ev.preventDefault();
    if (D.mode === 'resize') { // nuovo orario di fine dal bordo basso, passi da 15 minuti
      const cd = D.src.closest('[data-col]'); if (!cd) return; const r = cd.getBoundingClientRect();
      let m = Math.round((p.y - r.top) / HH * 4) * 15; const sMin = (D.e.s - day0(D.e.s)) / 6e4; m = Math.max(sMin + 15, Math.min(m, 24 * 60));
      const ne = new Date(cd.dataset.col + 'T00:00:00'); ne.setMinutes(m); D.newEnd = ne;
      const g = D.gh; if (g) { g.style.height = Math.max(MINV / 36e5 * HH - 2, (ne - D.e.s) / 36e5 * HH - 2) + 'px'; g.querySelector('small').textContent = hm(D.e.s) + '–' + hm(ne); }
      return;
    }
    const t = target(p); D.tgt = t; document.querySelectorAll('.cvDrop').forEach(x => x.classList.remove('cvDrop'));
    const g = D.gh; if (!g) return;
    if (t && t.y != null) { g.style.left = (t.x + 1) + 'px'; g.style.top = t.y + 'px'; g.style.width = (t.w - 3) + 'px'; g.style.height = Math.max(MINV / 36e5 * HH - 2, t.h) + 'px'; }
    else { g.style.left = (p.x - 40) + 'px'; g.style.top = (p.y - 11) + 'px'; if (t && t.el) t.el.classList.add('cvDrop'); }
    g.querySelector('small').textContent = t ? (t.allDay ? t.s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }) : t.s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }) + ' ' + hm(t.s) + '–' + hm(t.e)) : '';
    // scorrimento automatico vicino ai bordi della griglia oraria
    const sc = S.host && S.host.querySelector('.cvS'); clearInterval(D.scr); D.scr = null;
    if (sc) { const r = sc.getBoundingClientRect(), v = p.y < r.top + 36 ? -10 : p.y > r.bottom - 36 ? 10 : 0; if (v) D.scr = setInterval(() => { sc.scrollTop += v; const t2 = target(p); if (t2) { D.tgt = t2; if (t2.y != null) g.style.top = t2.y + 'px'; } }, 30); }
  }
  async function moveTo(e, t, scope) {
    const old = { s: e.s, e: e.e, allDay: e.allDay }; e.s = t.s; e.e = t.e; e.allDay = t.allDay; draw(); // subito a schermo, poi sul calendario vero
    const when = t.allDay ? t.s.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' }) : t.s.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric' }) + ' alle ' + hm(t.s);
    if (e.k === 'g') { // spostamento su Google via API
      try {
        if (scope === 'series') await GCAL.patch(e.calId, e.id, { shiftMs: +t.s - +old.s }, { scope: 'series', recurringEventId: e.recId });
        else if (scope === 'following') { const p = t.allDay ? { allDay: true, startDate: ymd(t.s), endDate: ymd(t.e) } : { allDay: false, start: t.s.toISOString(), end: t.e.toISOString(), timeZone: 'Europe/Rome' }; p.recurrence = e.rrule ? ['RRULE:' + e.rrule] : []; await GCAL.patch(e.calId, e.id, p, { scope: 'following', recurringEventId: e.recId, originalStartTime: e.origStart }); }
        else { const p = t.allDay ? { allDay: true, startDate: ymd(t.s), endDate: ymd(t.e) } : { allDay: false, start: t.s.toISOString(), end: t.e.toISOString(), timeZone: 'Europe/Rome' };
          await GCAL.patch(e.calId, e.id, p, { scope: 'instance', recurringEventId: e.recId, originalStartTime: e.origStart }); }
        if (window.GHIST) { if (scope === 'series' || e.rec) GHIST.recordIrreversible('Spostamento evento ricorrente', 'gli spostamenti di serie/ripetizioni non si annullano da qui: correggili dall\'evento'); else { const mk = (a, b) => a.allDay ? { allDay: true, startDate: ymd(a.s), endDate: ymd(a.e) } : { allDay: false, start: a.s.toISOString(), end: a.e.toISOString(), timeZone: 'Europe/Rome' }; GHIST.record('Spostamento «' + e.t + '»', async () => { await GCAL.patch(e.calId, e.id, mk(old), { scope: 'instance' }); after(); }, async () => { await GCAL.patch(e.calId, e.id, mk(t), { scope: 'instance' }); after(); }); } }
        toast((scope === 'series' ? 'Spostata tutta la serie su Google: ' : e.rec ? 'Spostata solo questa ripetizione: ' : 'Spostato su Google: ') + when); after();
      } catch (er) { Object.assign(e, old); draw(); toast('Non spostato: ' + (er.message || er)); }
      return;
    }
    if (e.k === 'app') {
      try {
        if (e.rec && window.RECUR && e.master) { const st = await appState(e.master.id); const afterSt = RECUR.applyEdit(st, { scope, masterId: e.master.id, origStart: e.origStart, patch: { starts_at: t.s.toISOString(), ends_at: t.e.toISOString() } }); await appPersist(st, afterSt); if (window.GHIST) GHIST.record('Spostamento «' + e.t + '»', async () => { await appPersist(afterSt, st); after(); }, async () => { await appPersist(st, afterSt); after(); }); }
        else { await appSave(e, t.s, t.e); if (window.GHIST) GHIST.record('Spostamento «' + e.t + '»', async () => { await appSave(e, old.s, old.e); after(); }, async () => { await appSave(e, t.s, t.e); after(); }); }
        toast('Appuntamento spostato: ' + when); after(); }
      catch (er) { Object.assign(e, old); draw(); toast('Non spostato: ' + (er.message || er)); }
      return;
    }
    const x = { id: e.id, title: e.t, s: t.s.toISOString(), e: t.e.toISOString(), allDay: t.allDay, loc: e.loc || '', notes: e.notes || '' };
    if (t.allDay) { x.s = ymd(t.s) + 'T00:00:00.000Z'; x.e = ymd(t.e) + 'T00:00:00.000Z'; }
    if (e.rec) x.inst = old.s.toISOString();
    try { const r = await NATIVE.call('cal-save', { ev: x }); if (r.denied) throw new Error('permesso calendario negato'); toast((e.rec ? 'Spostata solo questa ripetizione: ' : 'Spostato: ') + when); after(); }
    catch (er) { Object.assign(e, old); draw(); toast('Non spostato: ' + (er.message || er)); }
  }
  document.addEventListener('pointerdown', dStart);
  document.addEventListener('pointermove', ev => { if (D.pid != null && ev.pointerId === D.pid) dMove(ev); });
  document.addEventListener('pointerup', ev => { if (D.pid != null && ev.pointerId === D.pid) dEnd(false); });
  document.addEventListener('pointercancel', ev => { if (D.pid != null && ev.pointerId === D.pid) dEnd(true); });
  document.addEventListener('contextmenu', ev => { if (D.on || (D.e && ev.target.closest('.cvW'))) ev.preventDefault(); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && D.on) dEnd(true); });

  document.addEventListener('click', e => {
    if (Date.now() - D.quiet < 500) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.closest('[data-gconnect]')) { if (window.GCAL) GCAL.connect().catch(er => toast('Non riuscito: ' + er.message)); return; }
    if (e.target.closest('a[data-cvlink]')) return; // link evento: naviga (nuova scheda), non aprire l'editor
    const w = e.target.closest('.cvW'); if (!w || !S.host || !S.host.contains(w)) return;
    const nv = e.target.closest('[data-nav]'); if (nv) { const k = +nv.dataset.nav; if (!k) S.d = day0(new Date()); else if (S.mode === 'month') S.d = new Date(S.d.getFullYear(), S.d.getMonth() + k, 1); else S.d = addD(S.d, k * (S.mode === 'week' ? 7 : 1)); if (S.mode === 'day') S.scrollDay = true; return draw(); }
    const md = e.target.closest('[data-mode]'); if (md) { const from = S.mode; S.mode = md.dataset.mode; localStorage.setItem('cvMode', S.mode); if (S.mode === 'day') { dayPick(from); S.scrollDay = true; } return draw(); }
    if (e.target.closest('[data-new]')) return editor(null, S.mode === 'day' ? (() => { const x = new Date(S.d); x.setHours(9, 0, 0, 0); return x; })() : null);
    if (e.target.closest('[data-gsync]')) { const b = e.target.closest('[data-gsync]'); b.disabled = true; b.textContent = '↻ …'; GCAL.sync().then(() => render(true)).catch(er => toast('Google: ' + er.message)).finally(() => { b.disabled = false; b.textContent = '↻ Google'; }); return; }
    const ev = e.target.closest('[data-ev]'); if (ev) { const x = S.ev[+ev.dataset.ev]; if (x) editor(x); return; }
    if (e.target.closest('[data-gretry]')) { S.at = 0; return render(true); }
    const mc = e.target.closest('.cvC[data-day]'); if (mc && editable()) { const at = new Date(mc.dataset.day + 'T09:00:00'); return editor(null, at); }
    const dh = e.target.closest('[data-day]'); if (dh) { S.d = new Date(dh.dataset.day + 'T00:00:00'); S.mode = 'day'; S.scrollDay = true; localStorage.setItem('cvMode', 'day'); return draw(); }
    const ad = e.target.closest('[data-adday]'); if (ad && editable()) { const at = new Date(ad.dataset.adday + 'T00:00:00'); return editor(null, at, true); }
    const cl = e.target.closest('[data-col]'); if (cl && editable()) { const r = cl.getBoundingClientRect(), m = Math.floor((e.clientY - r.top) / HH * 2) * 30; const at = new Date(cl.dataset.col + 'T00:00:00'); at.setMinutes(m); editor(null, at); }
  });
  document.addEventListener('keydown', e => { const b = e.target.closest && e.target.closest('.cvW [data-ev]'); if (!b || e.target !== b || (e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); const x = S.ev[+b.dataset.ev]; if (x) editor(x); });
  document.addEventListener('change', e => { const c = e.target.closest('.cvW [data-cal]'); if (!c) return; c.checked ? S.hide.delete(c.dataset.cal) : S.hide.add(c.dataset.cal); localStorage.setItem('cvHide', JSON.stringify([...S.hide])); draw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.host && S.host.isConnected) { S.at = 0; render(true); gsync(); } });
  addEventListener('dc-auth', () => { S.ev = []; S.cals = []; S.at = 0; });

  // per l'assistente vocale: vai a una data, apri il nuovo evento, riassumi cosa si vede
  const fmtEv = e => (e.allDay ? 'tutto il giorno' : hm(e.s) + '–' + hm(e.e)) + ' ' + e.t + (e.loc ? ' (' + e.loc + ')' : '');
  window.CALVIEW = { mount: el => { S.host = el; if (S.mode === 'day') S.scrollDay = true; draw(); render(); gsync(); }, reload: () => { S.at = 0; return render(true); }, _S: S,
    goto: (date, mode) => { const d = date ? new Date(String(date).slice(0, 10) + 'T00:00:00') : day0(new Date()); if (!isNaN(d)) S.d = d; if (mode) { S.mode = mode; localStorage.setItem('cvMode', mode); } if (S.mode === 'day') S.scrollDay = true; draw(); return title(); },
    openNew: at => { const d = at ? new Date(at) : null; editor(null, d && !isNaN(d) ? d : null); },
    summary: () => { const td = day0(new Date()), tm = addD(td, 1); const V = visible();
      return { vista: title(), modo: S.mode, google: S.gon, modificabile: editable(),
        oggi: V.filter(e => inDay(e, td)).sort((a, b) => a.s - b.s).slice(0, 12).map(fmtEv),
        domani: V.filter(e => inDay(e, tm)).sort((a, b) => a.s - b.s).slice(0, 12).map(fmtEv),
        calendari: S.gcals.filter(c => c.selected).map(c => c.summary) }; } };
})();
