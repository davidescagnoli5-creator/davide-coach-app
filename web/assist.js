/* Assistente digitale del professionista (window.ASSIST).
   Icona con l'immagine dell'assistente in ogni sezione (titoli, macro/meso/microcicli, finestre aperte, editor automazioni)
   e pulsante fisso. Legge la schermata che il coach sta guardando (testo, controlli, dati del cliente in vista),
   risponde e propone azioni: le modifiche ai dati partono solo dopo "Applica" del coach.
   Più compiti insieme (schede), lavora mentre il coach usa l'app, vocali e chat vocale.
   Nome e immagine: profiles.ai.asst = { nome, img } (ogni professionista sceglie i suoi). Server: /api/coach mode 'assist'. */
(() => {
  const dc = () => window.DC || {};
  const isPro = () => ((dc().prof || {}).role === 'pro');
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4200); } };
  const DEF_IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fb4ff"/><stop offset="1" stop-color="#0b4fb0"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><path d="M32 14l4.5 11.5L48 30l-11.5 4.5L32 46l-4.5-11.5L16 30l11.5-4.5z" fill="#fff"/><circle cx="47" cy="17" r="3.5" fill="#fff" opacity=".85"/></svg>');
  const who = () => { const a = ((dc().prof || {}).ai || {}).asst || {}; return { nome: String(a.nome || '').trim() || 'Assistente', img: a.img || DEF_IMG }; };
  // Modalità autonoma (predefinita, Davide 13/12): ricevuto un compito lo porta a termine applicando subito le modifiche, senza chiedere conferme.
  // Resta la conferma solo per i messaggi ai clienti (arrivano a una persona). Si spegne da Impostazioni dell'assistente (profiles.ai.asst.ask = true).
  const AUTO = () => !(((dc().prof || {}).ai || {}).asst || {}).ask;
  const MAXSTEP = 12;
  const SECT = { oggi: 'Oggi', dashboard: 'Dashboard', clienti: 'Clienti', messaggi: 'Messaggi', piani: 'Piani', allenamento: 'Allenamento', nutrizione: 'Nutrizione', integrazione: 'Integrazione', mappa: 'Mappe strategiche', anamnesi: 'Questionari', community: 'Community', bacheca: 'Bacheca', abbonamento: 'Abbonamento', coach: 'Assistente', progressi: 'Progressi', checkin: 'Check-in', dispositivi: 'Dispositivi', idee: 'Idee', automazioni: 'Automazioni', segnali: 'Segnali', agenda: 'Agenda', esecuzioni: 'Esecuzioni', modelli: 'Modelli', notifiche: 'Notifiche', vetrina: 'Vetrina' };
  const DLG = '[role=dialog],.tr-ov,.plO,.flEd,.pshO,.dyO,.arO,.shrO,.accS,.xo,.cpSh,.pl-ov,.layO,.msO,.pvO,.fbO,.cvO,.bzSh,.thO,.qx-vw,.lkSo,.cpZoom';
  const MINE = '#asPn,#asFab,.asI';
  const SENS = /salv|elimin|invi|archiv|applic|confer|cancell|attiv|pubblic|assegn|rimuov|togli|^\s*(sì|si|ok)(?=$|\s)|disattiv|pausa|avvia|paga|esci|logout|svuota|ripristin|importa|sostitu|crea/i;

  /* ---------------- stile ---------------- */
  const st = document.createElement('style');
  st.textContent = `
#asFab{position:fixed;right:16px;bottom:calc(var(--sab,0px) + 96px);touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;width:58px;height:58px;border-radius:50%;border:3px solid #fff;padding:0;background:var(--blu,#1572e8);box-shadow:0 8px 24px rgba(11,79,176,.35),0 2px 6px rgba(0,0,0,.18);cursor:pointer;z-index:2147480000;overflow:visible}
#asFab.drag{cursor:grabbing;transform:scale(1.08);box-shadow:0 14px 34px rgba(11,79,176,.45),0 4px 10px rgba(0,0,0,.2);transition:none}
#asFab img{pointer-events:none;-webkit-user-drag:none;width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
#asFab.busy::after{content:"";position:absolute;inset:-7px;border-radius:50%;border:3px solid transparent;border-top-color:var(--cry,#5fb4ff);border-right-color:var(--blu,#1572e8);animation:asSp 1s linear infinite}
#asFab .n{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#d93025;color:var(--tx-onacc,#fff);font:700 11px/20px system-ui;text-align:center;padding:0 5px;border:2px solid #fff}
#asFab[hidden],.asOff #asFab{display:none}
@keyframes asSp{to{transform:rotate(360deg)}}
.asI{display:inline-grid;place-items:center;vertical-align:middle;width:30px;height:30px;min-width:30px;border-radius:50%;border:2px solid var(--blu,#1572e8);padding:0;margin:0 0 0 10px;background:#fff;cursor:pointer;box-shadow:0 2px 8px rgba(21,114,232,.25);overflow:hidden;flex:none;position:relative}
.asI img{width:100%;height:100%;object-fit:cover;border-radius:50%}
.asI:hover{transform:scale(1.08)}.asI.asIn{width:26px;height:26px;min-width:26px;margin-left:8px;vertical-align:-6px}h1 .asI{width:36px;height:36px;min-width:36px}
#asPn{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);background:var(--bg,#fff);color:var(--ink,#0b0d12);z-index:2147481000;display:flex;flex-direction:column;box-shadow:-12px 0 40px rgba(11,13,18,.22);transform:translateX(105%);transition:transform .22s ease;padding-bottom:var(--sab,0px);font-size:15px}
#asPn.on{transform:none}
.asH{display:flex;align-items:center;gap:10px;padding:12px 12px 10px 14px;border-bottom:1px solid var(--line,#d6e3f5)}
.asH .av{width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid var(--blu,#1572e8);flex:none}
.asH .g{flex:1;min-width:0}.asH b{display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* r100: telefono stretto: pulsanti più compatti e il ＋ in testa nascosto (c'è già «+ Nuova chat» subito sotto), così il nome dell'assistente resta leggibile */
@media(max-width:420px){.asH{gap:6px;padding:10px 8px 8px 10px}.asH .av{width:38px;height:38px}.asH .asB{width:36px;height:36px;font-size:16px}.asH .asB[data-a="new"]{display:none}}.asH small{display:block;color:var(--mut,#566173);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.asB{width:40px;height:40px;border-radius:50%;border:1.5px solid var(--line,#d6e3f5);background:var(--bg,#fff);color:var(--ink,#0b0d12);display:grid;place-items:center;cursor:pointer;font-size:17px;flex:none}
.asB svg{width:20px;height:20px}.asB.on{background:var(--blu,#1572e8);border-color:var(--blu,#1572e8);color:var(--tx-onacc,#fff)}
.asT{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid var(--line,#d6e3f5);scrollbar-width:none}
.asT button{flex:none;border:1.5px solid var(--line,#d6e3f5);background:var(--bg,#fff);color:inherit;border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer;max-width:170px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}
.asT button.on{background:var(--ice,#e7f1fd);border-color:var(--blu,#1572e8);font-weight:700}
.asT button.busy::before{content:"";display:inline-block;width:9px;height:9px;border-radius:50%;border:2px solid var(--blu,#1572e8);border-top-color:transparent;margin-right:6px;animation:asSp .8s linear infinite;vertical-align:-1px}
.asT button.new::after{content:"";position:absolute;top:4px;right:5px;width:7px;height:7px;border-radius:50%;background:#d93025}
.asM{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--ice2,#f4f8fe)}
.asMs{max-width:88%;padding:9px 12px;border-radius:16px;line-height:1.42;white-space:pre-wrap;word-wrap:break-word}
.asMs.u{align-self:flex-end;background:var(--blu,#1572e8);color:var(--tx-onacc,#fff);border-bottom-right-radius:5px}
.asMs.a{align-self:flex-start;background:var(--bg,#fff);border:1px solid var(--line,#d6e3f5);border-bottom-left-radius:5px}
.asMs.s{align-self:center;background:none;color:var(--mut,#566173);font-size:12.5px;padding:2px 8px;text-align:center}
.asMs .say{display:block;border:0;background:none;color:var(--blu,#1572e8);font:inherit;font-size:12px;font-weight:700;cursor:pointer;padding:4px 0 0}
.asCard{align-self:stretch;background:var(--bg,#fff);border:1.5px solid var(--blu,#1572e8);border-radius:14px;padding:10px 12px}
.asCard b{display:block;margin-bottom:6px}.asCard ol{margin:0 0 8px;padding-left:20px}.asCard li{margin:3px 0}
.asCard .d{display:block;color:var(--mut,#566173);font-size:12.5px}.asCard .d del{color:var(--tx-err,#c62828)}.asCard .d ins{color:var(--tx-ok,#1b7f3a);text-decoration:none;font-weight:600}
.asCard .r{display:flex;gap:8px;flex-wrap:wrap}.asCard .r button{flex:1;min-height:42px;border-radius:999px;font:inherit;font-weight:700;cursor:pointer;border:1.5px solid var(--blu,#1572e8)}
.asCard textarea.asSp{display:block;width:100%;box-sizing:border-box;min-height:110px;margin:6px 0 2px;font:inherit;font-size:14px;line-height:1.45;padding:8px 10px;border-radius:10px;border:1px solid var(--line,#d6e2f0);background:var(--card,#fff);color:var(--tx,#14213d);resize:vertical}.asCard .spT{white-space:pre-wrap}
.asCard .ok{background:var(--blu,#1572e8);color:var(--tx-onacc,#fff)}.asCard .no{background:var(--bg,#fff);color:var(--blu,#1572e8)}
.asCard.done{border-color:var(--line,#d6e3f5);opacity:.8}.asCard .res{font-size:13px;margin-top:6px}.asCard .res.err{color:var(--tx-err,#c62828)}
.asCtx{display:flex;align-items:center;gap:6px;padding:6px 12px 0;font-size:12.5px;color:var(--mut,#566173)}
.asCtx span{background:var(--ice,#e7f1fd);color:var(--ink,#0b0d12);border-radius:999px;padding:3px 10px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.asCtx button{border:0;background:none;color:var(--mut,#566173);cursor:pointer;font-size:14px}
.asF{display:flex;gap:8px;align-items:flex-end;padding:8px 12px 12px}
.asF textarea{flex:1;min-height:44px;max-height:140px;resize:none;border:1.5px solid var(--line,#d6e3f5);border-radius:22px;padding:11px 14px;font:inherit;background:var(--bg,#fff);color:inherit}
.asF .snd{background:var(--blu,#1572e8);border-color:var(--blu,#1572e8);color:var(--tx-onacc,#fff)}
.asF .rec{background:#c62828;border-color:var(--tx-err,#c62828);color:var(--tx-onacc,#fff);animation:asP 1.2s infinite}
@keyframes asP{50%{box-shadow:0 0 0 7px rgba(198,40,40,.18)}}
.asV{position:absolute;inset:0;background:linear-gradient(170deg,#0b1a33,#0b4fb0);color:var(--tx-onacc,#fff);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;z-index:3}
.asV[hidden]{display:none}.asV .big{width:150px;height:150px;border-radius:50%;object-fit:cover;border:4px solid rgba(255,255,255,.9);cursor:pointer;transition:transform .2s}
.asV.l .big{animation:asL 1.4s ease-in-out infinite}.asV.s .big{animation:asS .5s ease-in-out infinite alternate}.asV.t .big{opacity:.75}
@keyframes asL{50%{box-shadow:0 0 0 18px rgba(95,180,255,.25)}}@keyframes asS{to{transform:scale(1.05);box-shadow:0 0 0 10px rgba(255,255,255,.18)}}
#asFab.vox{box-shadow:0 0 0 4px #22c55e,0 6px 18px rgba(0,0,0,.25)!important;animation:asVx 1.6s ease-in-out infinite}#asFab.voxS{animation:asS .5s ease-in-out infinite alternate}@keyframes asVx{50%{box-shadow:0 0 0 9px rgba(34,197,94,.35),0 6px 18px rgba(0,0,0,.25)}}.asV .vh{max-width:320px;opacity:.75;font-size:12.5px;line-height:1.35}
.asV p{margin:0;max-width:340px;font-size:15px;line-height:1.4;min-height:42px;opacity:.95}.asV .stt{font-weight:800;font-size:18px}
.asV .r{display:flex;gap:10px}.asV .r button{border:1.5px solid rgba(255,255,255,.8);background:transparent;color:var(--tx-onacc,#fff);border-radius:999px;padding:10px 18px;font:inherit;font-weight:700;cursor:pointer}
.asS{position:absolute;inset:0;background:var(--bg,#fff);z-index:4;padding:18px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.asHi{position:absolute;inset:0;background:var(--bg,#fff);z-index:4;display:flex;flex-direction:column}.asHi[hidden]{display:none}
.asHi .hh{display:flex;gap:8px;align-items:center;padding:12px 12px 8px;border-bottom:1px solid var(--line,#d6e3f5)}.asHi .hh b{flex:1;font-size:17px}
.asHi input{min-height:42px;border:1.5px solid var(--line,#d6e3f5);border-radius:12px;padding:0 12px;font:inherit;margin:10px 12px 4px;width:calc(100% - 24px);box-sizing:border-box}
.asHi .hl{flex:1;overflow:auto;padding:4px 12px 16px}.asHi h4{margin:14px 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut,#566173);display:flex;justify-content:space-between;align-items:center;gap:8px}
.asHi h4 button{border:1.5px solid var(--blu,#1572e8);background:var(--bg,#fff);color:var(--blu,#1572e8);border-radius:999px;padding:3px 10px;font:inherit;font-size:12px;text-transform:none;letter-spacing:0;cursor:pointer;font-weight:700}
.asHi .it{display:block;width:100%;text-align:left;border:1px solid var(--line,#d6e3f5);background:var(--bg,#fff);color:inherit;border-radius:12px;padding:9px 12px;margin:0 0 6px;cursor:pointer;font:inherit}
.asHi .it.on{border-color:var(--blu,#1572e8);background:var(--ice,#e7f1fd)}.asHi .it b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.asHi .it small{color:var(--mut,#566173);font-size:12px}
.asS[hidden]{display:none}.asS label{display:flex;flex-direction:column;gap:6px;font-weight:700}.asS input[type=text]{min-height:44px;border:1.5px solid var(--line,#d6e3f5);border-radius:12px;padding:0 12px;font:inherit}
.asS .pv{display:flex;gap:14px;align-items:center}.asS .pv img{width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid var(--blu,#1572e8)}
.asS .r{display:flex;gap:8px;margin-top:auto}.asS .r button{flex:1;min-height:46px;border-radius:999px;font:inherit;font-weight:700;cursor:pointer;border:1.5px solid var(--blu,#1572e8);background:var(--bg,#fff);color:var(--blu,#1572e8)}.asS .r .ok{background:var(--blu,#1572e8);color:var(--tx-onacc,#fff)}
.asS .note{color:var(--mut,#566173);font-size:13px;font-weight:400;margin:0}
.asAt{display:flex;gap:8px;overflow-x:auto;padding:8px 12px 0;scrollbar-width:none}.asAt[hidden]{display:none}
.asAt .it{position:relative;flex:none;width:64px;height:64px;border-radius:12px;overflow:hidden;border:1.5px solid var(--line,#d6e3f5);background:var(--ice,#e7f1fd)}
.asAt .it img{width:100%;height:100%;object-fit:cover;display:block}.asAt .it .k{position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.65);color:#fff;border-radius:6px;font:700 10px/16px system-ui;padding:0 5px}
.asAt .it button{position:absolute;top:2px;right:2px;width:22px;height:22px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:12px;line-height:22px;padding:0;cursor:pointer}
.asAt .it.ld{display:grid;place-items:center;font-size:11px;color:var(--mut,#566173);text-align:center;padding:4px}
.asMs .ath{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}.asMs .ath span{position:relative;display:block}.asMs .ath img{width:72px;height:72px;object-fit:cover;border-radius:10px;display:block;border:1px solid rgba(255,255,255,.5)}
.asMs .ath i{position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.65);color:#fff;border-radius:6px;font:700 10px/16px system-ui;font-style:normal;padding:0 5px}
#asPn.drop::after{content:"Rilascia qui foto o video";position:absolute;inset:10px;border:3px dashed var(--blu,#1572e8);border-radius:18px;background:rgba(231,241,253,.92);display:grid;place-items:center;font-weight:800;color:var(--blu,#1572e8);z-index:5;pointer-events:none}
@media (max-width:600px){#asPn{width:100vw}}
@media print{#asFab,#asPn,.asI{display:none!important}}`;
  document.head.appendChild(st);

  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>';
  const WAVE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>';
  const CLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5l-8.6 8.6a5.5 5.5 0 01-7.8-7.8l8.6-8.6a3.7 3.7 0 015.2 5.2l-8.6 8.6a1.8 1.8 0 01-2.6-2.6l7.9-7.9"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  /* ---------------- compiti (più insieme, salvati sul dispositivo) ---------------- */
  let T = [], cur = null, open = false, booted = false;
  const KEY = () => 'asT:' + ((dc().me || {}).id || 'x');
  // Chat salvate: tutte (fino a 300) sul dispositivo e, se c'è la tabella assist_chats (SQL assist-chat), anche nel database: si ritrovano su ogni dispositivo.
  // Ogni chat può essere legata a un cliente (cid): nella scheda del cliente c'è il collegamento diretto alle sue chat.
  const cardTxt = m => (m.st === 'ok' ? 'Applicato: ' : m.st === 'no' ? 'Annullato: ' : 'Proposta non confermata: ') + (m.desc || []).map(h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).join('; ').slice(0, 400);
  const slim = t => ({ id: t.id, title: t.title, cid: t.cid || null, cname: t.cname || '', at: t.at || Date.now(), up: t.up || t.at || Date.now(),
    msgs: t.msgs.slice(-150).map(m => m.card ? { r: 's', x: cardTxt(m) } : { r: m.r, x: m.x, ...(m.rep ? { rep: m.rep } : {}), ...(m.att ? { att: m.att.map(a => ({ k: a.k, th: String(a.th || '').length < 40000 ? a.th : '' })) } : {}), ...(m.vis ? { vis: m.vis } : {}) }) });
  const save = () => { const all = T.slice().sort((a, b) => (a.up || a.at) - (b.up || b.at)).slice(-300); try { localStorage.setItem(KEY(), JSON.stringify(all.map(slim))); } catch (e) { try { localStorage.setItem(KEY(), JSON.stringify(all.slice(-80).map(slim))); } catch (x) {} } syncSoon(); };
  let DBX = null, syncT = 0; const synced = {};
  function syncSoon() { if (DBX === false) return; clearTimeout(syncT); syncT = setTimeout(syncUp, 1500); }
  async function syncUp() {
    const { sb, me } = dc(); if (!sb || !me || DBX === false) return;
    const rows = T.filter(t => t.msgs.length && (t.up || t.at) > (synced[t.id] || 0)).slice(-20).map(t => { const x = slim(t); return { id: t.id, pro_id: me.id, client_id: x.cid, title: x.title, msgs: x.msgs, created_at: new Date(x.at).toISOString(), updated_at: new Date(x.up).toISOString() }; });
    if (!rows.length) return;
    const r = await sb.from('assist_chats').upsert(rows, { onConflict: 'id' }).then(x => x, e => ({ error: e }));
    if (r.error) { if (/assist_chats|relation|schema cache|PGRST205|42P01/i.test(String(r.error.message || r.error.code || ''))) DBX = false; return; }
    DBX = true; rows.forEach(x => { synced[x.id] = new Date(x.updated_at).getTime(); });
  }
  async function syncDown() {
    const { sb, me } = dc(); if (!sb || !me || DBX === false) return;
    const r = await sb.from('assist_chats').select('id,client_id,title,msgs,created_at,updated_at').eq('pro_id', me.id).order('updated_at', { ascending: false }).limit(300).then(x => x, e => ({ error: e }));
    if (r.error) { if (/assist_chats|relation|schema cache|PGRST205|42P01/i.test(String(r.error.message || r.error.code || ''))) DBX = false; return; }
    DBX = true; let ch = false;
    (r.data || []).forEach(x => { const up = new Date(x.updated_at).getTime(); synced[x.id] = up; const l = T.find(t => t.id === x.id);
      if (!l) { T.push({ id: x.id, title: x.title || 'Chat', cid: x.client_id, cname: '', at: new Date(x.created_at).getTime(), up, msgs: x.msgs || [], busy: 0, unread: false }); ch = true; }
      else if (up > (l.up || l.at) && !l.busy) { Object.assign(l, { title: x.title || l.title, cid: x.client_id, msgs: x.msgs || l.msgs, up }); ch = true; } });
    if (ch) { try { localStorage.setItem(KEY(), JSON.stringify(T.slice().sort((a, b) => (a.up || a.at) - (b.up || b.at)).slice(-300).map(slim))); } catch (e) {} if (open) paintAll(); }
    syncSoon();
  }
  const load = () => { try { T = (JSON.parse(localStorage.getItem(KEY()) || '[]') || []).map(t => ({ ...t, busy: 0, unread: false })); } catch (e) { T = []; } };
  const newTask = (cid, cname) => { const t = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), title: 'Nuova chat', msgs: [], at: Date.now(), up: Date.now(), cid: cid || null, cname: cname || '', busy: 0, unread: false }; T.push(t); cur = t.id; return t; };
  const clientName = id => { const c = (C.cl || []).find(x => x.id === id); return c ? c.name : ''; };
  const tName = t => t.cid ? (clientName(t.cid) || t.cname || 'Cliente') : '';
  const task = id => T.find(t => t.id === (id || cur));

  /* ---------------- pulsante fisso e icone nelle sezioni ---------------- */
  const fab = document.createElement('button'); fab.id = 'asFab'; fab.type = 'button'; fab.hidden = true;
  document.body.appendChild(fab);
  /* Icona trascinabile (dito, mouse, penna): un tocco senza spostamento apre il pannello; trascinata resta dove la lasci,
     anche dopo il riavvio (localStorage asFabPos, frazioni dello schermo), sempre dentro l'area sicura (--sab e intaglio in alto). */
  const POS_K = 'asFabPos', DRAG_PX = 8, FM = 8;
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;visibility:hidden;pointer-events:none;height:var(--sab,0px);padding-top:env(safe-area-inset-top,0px);box-sizing:content-box';
  document.body.appendChild(probe);
  const insets = () => ({ b: probe.offsetHeight - (parseFloat(getComputedStyle(probe).paddingTop) || 0), t: parseFloat(getComputedStyle(probe).paddingTop) || 0 });
  const fabBox = (x, y) => {
    const w = fab.offsetWidth || 58, h = fab.offsetHeight || 58, vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight, i = insets();
    return { x: Math.min(Math.max(x, FM), Math.max(FM, vw - w - FM)), y: Math.min(Math.max(y, i.t + FM), Math.max(i.t + FM, vh - i.b - h - FM)) };
  };
  const placeFab = (x, y) => { const p = fabBox(x, y); fab.style.left = p.x + 'px'; fab.style.top = p.y + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto'; return p; };
  const readPos = () => { try { const p = JSON.parse(localStorage.getItem(POS_K) || 'null'); return p && isFinite(p.fx) && isFinite(p.fy) ? p : null; } catch (e) { return null; } };
  const restoreFab = () => { const p = readPos(); if (!p || fab.hidden) return; const w = fab.offsetWidth || 58, h = fab.offsetHeight || 58; placeFab(p.fx * ((document.documentElement.clientWidth || innerWidth) - w), p.fy * (innerHeight - h)); };
  const D = { id: null, sx: 0, sy: 0, ox: 0, oy: 0, moved: false, eat: 0 };
  fab.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    if (e.pointerType === 'mouse') e.preventDefault(); /* niente selezione/trascinamento nativo del browser, che annullerebbe il puntatore */
    const r = fab.getBoundingClientRect();
    D.id = e.pointerId; D.sx = e.clientX; D.sy = e.clientY; D.ox = r.left; D.oy = r.top; D.moved = false;
    try { fab.setPointerCapture(e.pointerId); } catch (_) {}
  });
  fab.addEventListener('pointermove', e => {
    if (D.id !== e.pointerId) return;
    const dx = e.clientX - D.sx, dy = e.clientY - D.sy;
    if (!D.moved && Math.hypot(dx, dy) < DRAG_PX) return;
    if (!D.moved) { D.moved = true; fab.classList.add('drag'); }
    e.preventDefault(); placeFab(D.ox + dx, D.oy + dy);
  });
  const endDrag = (e, cancel) => {
    if (D.id !== e.pointerId) return;
    D.id = null; fab.classList.remove('drag');
    try { fab.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!D.moved) return;
    D.eat = Date.now();
    const r = fab.getBoundingClientRect(), w = r.width || 58, h = r.height || 58;
    const vw = (document.documentElement.clientWidth || innerWidth) - w, vh = innerHeight - h;
    try { localStorage.setItem(POS_K, JSON.stringify({ fx: vw > 0 ? r.left / vw : 1, fy: vh > 0 ? r.top / vh : 1 })); } catch (_) {}
  };
  fab.addEventListener('pointerup', e => endDrag(e));
  fab.addEventListener('pointercancel', e => endDrag(e, true));
  fab.addEventListener('contextmenu', e => e.preventDefault());
  fab.addEventListener('dragstart', e => e.preventDefault());
  fab.addEventListener('click', e => { if (D.eat && Date.now() - D.eat < 400) { D.eat = 0; e.preventDefault(); e.stopPropagation(); return; } openPanel(null); });
  addEventListener('resize', () => restoreFab());
  addEventListener('orientationchange', () => setTimeout(restoreFab, 250));
  const paintFab = () => {
    const w = who(), busy = T.some(t => t.busy), un = T.filter(t => t.unread).length;
    fab.title = w.nome + ': chiedimi qualcosa su questa schermata'; fab.setAttribute('aria-label', fab.title);
    fab.innerHTML = `<img src="${esc(w.img)}" alt="">${un ? `<span class="n">${un}</span>` : ''}`;
    fab.classList.toggle('busy', busy); { const was = fab.hidden; fab.hidden = !isPro() || open; if (was && !fab.hidden) restoreFab(); }
    document.querySelectorAll('.asI img').forEach(i => { if (i.getAttribute('src') !== w.img) i.src = w.img; });
    document.querySelectorAll('.asI').forEach(b => { b.title = 'Chiedi a ' + w.nome; b.setAttribute('aria-label', b.title); });
  };
  const SPOTS = [
    ['.view h1', el => el.closest('.view')],
    ['details.cyM > summary', el => el.parentElement],
    ['details.cyMi > summary', el => el.parentElement],
    ['.plWk .g > b', el => el.closest('.tr-ov,[role=dialog]') || el.closest('.plWk')],
    ['.tr-ov h2, .plO h2, .dyO h2, .xo h2, .pshO h2, [role=dialog] > h2, [role=dialog] .bx > h2', el => el.closest(DLG)],
    ['.flTop', el => el.closest('.flEd')]
  ];
  function spots() {
    if (!isPro()) return;
    const w = who();
    for (const [sel, scopeOf] of SPOTS) document.querySelectorAll(sel).forEach(el => {
      if (el.closest(MINE) || el.querySelector(':scope > .asI, :scope > .g > b > .asI')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'asI'; b.title = 'Chiedi a ' + w.nome; b.setAttribute('aria-label', b.title);
      b.innerHTML = `<img src="${esc(w.img)}" alt="">`;
      b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openPanel(scopeOf(el) || null, el); });
      if (el.matches('.flTop')) el.insertBefore(b, el.querySelector('[data-x=act]') || null);
      else if (el.tagName === 'SUMMARY') { const gb = el.querySelector(':scope > .g > b'), fx = [...el.children].find(c => c.tagName === 'SPAN' && c.style.flex); if (gb) { b.classList.add('asIn'); gb.appendChild(b); } else if (fx) el.insertBefore(b, fx); else el.appendChild(b); }
      else el.appendChild(b);
    });
  }
  let moT = null;
  new MutationObserver(() => { clearTimeout(moT); moT = setTimeout(spots, 350); }).observe(document.body, { childList: true, subtree: true });

  /* ---------------- pannello ---------------- */
  const pn = document.createElement('aside'); pn.id = 'asPn'; pn.setAttribute('aria-label', 'Assistente'); pn.setAttribute('data-nosearch', ''); // niente caselle "Cerca" iniettate (findall.js) nella chat: coprivano i messaggi
  pn.innerHTML = `<div class="asH"><img class="av" alt=""><div class="g"><b></b><small></small></div>
    <button type="button" class="asB" data-a="hist" title="Tutte le chat, divise per cliente" aria-label="Tutte le chat">☰</button>
    <button type="button" class="asB" data-a="new" title="Nuova chat" aria-label="Nuova chat">＋</button>
    <button type="button" class="asB" data-a="voice" title="Chat vocale con risposta immediata" aria-label="Chat vocale">${WAVE}</button>
    <button type="button" class="asB" data-a="set" title="Nome e immagine dell'assistente" aria-label="Impostazioni assistente">⚙</button>
    <button type="button" class="asB" data-a="close" title="Chiudi (continua a lavorare)" aria-label="Chiudi">✕</button></div>
    <div class="asT"></div><div class="asM" aria-live="polite"></div>
    <div class="asCtx" hidden><span></span><button type="button" data-a="noctx" title="Non usare questa parte" aria-label="Togli il riferimento">✕</button></div>
    <div class="asAt" hidden></div>
    <form class="asF"><button type="button" class="asB" data-a="att" title="Allega foto o video da far analizzare" aria-label="Allega foto o video">${CLIP}</button><input type="file" accept="image/*,video/*" multiple hidden><button type="button" class="asB" data-a="mic" title="Detta a voce: le parole compaiono mentre parli" aria-label="Detta a voce">${MIC}</button><textarea rows="1" placeholder="Chiedi o ordina qualcosa…"></textarea><button type="submit" class="asB snd" aria-label="Invia">${SEND}</button></form>
    <div class="asV" hidden><div class="stt"></div><img class="big" alt="" title="Tocca per interrompere e parlare"><p class="lv"></p><div class="r"><button type="button" data-a="vmin" title="Continua ad ascoltarti mentre usi l'app">Riduci</button><button type="button" data-a="vend">Chiudi la chat vocale</button></div><small class="vh"></small></div>
    <div class="asS" hidden></div><div class="asHi" hidden></div>`;
  document.body.appendChild(pn);
  const M = pn.querySelector('.asM'), TA = pn.querySelector('textarea');
  let scope = null, scopeHead = null; // parte della schermata su cui il coach ha toccato l'icona

  function openPanel(sc, head) {
    if (!isPro()) return; if (!booted) boot();
    scope = sc && !sc.matches('.view') ? sc : null; scopeHead = head || null;
    if (!task()) newTask();
    open = true; pn.classList.add('on'); paintAll(); paintFab();
    setTimeout(() => TA.focus({ preventScroll: true }), 230);
  }
  function closePanel() { open = false; pn.classList.remove('on'); paintFab(); }
  const scopeLabel = () => { if (!scope || !scope.isConnected) return ''; const h = scopeHead && scopeHead.isConnected ? scopeHead : scope.querySelector('summary,h2,h1,b'); return (h ? h.innerText : scope.innerText).replace(/\s+/g, ' ').trim().slice(0, 70); };
  function sectionName() { const v = document.querySelector('.view.on'); const k = v ? v.id.slice(2) : ''; const d = topDialog(); const h = d && d.querySelector('h2,h3,b'); return (SECT[k] || k || 'App') + (d && h ? ' › ' + h.innerText.replace(/\s+/g, ' ').trim().slice(0, 50) : ''); }
  function paintHead() { const w = who(); pn.querySelector('.av').src = w.img; pn.querySelector('.asH b').textContent = w.nome; const t = task(); pn.querySelector('.asH small').textContent = (t && tName(t) ? 'Chat su ' + tName(t) + ' · ' : '') + (t && t.busy ? 'Sta lavorando…' : 'Vede: ' + sectionName()); pn.querySelector('.asV .big').src = w.img; }
  function paintTabs() {
    const rec = T.filter(t => t.msgs.length || t.id === cur || t.busy).sort((a, b) => (b.up || b.at) - (a.up || a.at)); const sh = rec.slice(0, 5); const c0 = task(); if (c0 && !sh.includes(c0)) sh.push(c0);
    pn.querySelector('.asT').innerHTML = '<button type="button" data-a="new" title="Nuova chat (le altre restano salvate in ☰)">+ Nuova chat</button>' + sh.map(t => `<button type="button" data-t="${t.id}" class="${t.id === cur ? 'on' : ''}${t.busy ? ' busy' : ''}${t.unread ? ' new' : ''}" title="${esc((tName(t) ? tName(t) + ' · ' : '') + t.title)}">${tName(t) ? '👤 ' : ''}${esc(t.title)}</button>`).join('') + (T.filter(t => t.msgs.length).length > sh.length ? `<button type="button" data-a="hist">Tutte (${T.filter(t => t.msgs.length).length})</button>` : '');
  }
  function paintCtx() { const c = pn.querySelector('.asCtx'), l = scopeLabel(); c.hidden = !l; c.querySelector('span').textContent = l ? 'Su: ' + l : ''; }
  function paintMsgs() {
    const t = task(); if (!t) return;
    M.innerHTML = t.msgs.length ? '' : `<div class="asMs a">Ciao, sono ${esc(who().nome)}. Vedo quello che hai sullo schermo: chiedimi qualcosa o dimmi cosa cambiare (anche a voce). ${AUTO() ? 'Dammi un compito e lo porto a termine da solo.' : 'Le modifiche le applico solo dopo la tua conferma.'} Con \"+ Nuova chat\" ne apri un'altra in qualsiasi momento: tutte restano salvate in ☰, divise per cliente. Puoi chiudere il pannello: continuo a lavorare.</div>`;
    t.msgs.forEach((m, i) => M.appendChild(msgEl(t, m, i)));
    if (t.busy) { const d = document.createElement('div'); d.className = 'asMs s'; d.textContent = t.step || 'Sto guardando la schermata…'; M.appendChild(d); }
    M.scrollTop = M.scrollHeight;
  }
  function msgEl(t, m, i) {
    if (m.card) return cardEl(t, m);
    const d = document.createElement('div'); d.className = 'asMs ' + (m.r === 'u' ? 'u' : m.r === 's' ? 's' : 'a');
    const sp = document.createElement('span'); if (window.LINKIFY) sp.innerHTML = window.LINKIFY(m.x); else sp.textContent = m.x; d.appendChild(sp);
    if (m.att && m.att.length) { const g = document.createElement('div'); g.className = 'ath'; g.innerHTML = m.att.map(a => `<span><img src="${esc(a.th)}" alt="${a.k === 'video' ? 'Video allegato' : 'Foto allegata'}">${a.k === 'video' ? '<i>video</i>' : ''}</span>`).join(''); d.prepend(g); }
    if (m.rep && window.DAYREP) try { DAYREP.decorate(d, m, t); } catch (e) {} // report del giorno: tasti Applica / Non mandare
    if (m.r === 'a') { const b = document.createElement('button'); b.type = 'button'; b.className = 'say'; b.textContent = '▶ Ascolta'; b.setAttribute('aria-label', 'Ascolta la risposta'); /* AX r43: sempre presente (speak usa voce nativa o sintesi); secondo tocco ferma la lettura */ b.onclick = () => { if (b.dataset.on) { hush(); b.dataset.on = ''; b.textContent = '▶ Ascolta'; b.setAttribute('aria-label', 'Ascolta la risposta'); return; } b.dataset.on = '1'; b.textContent = '⏹ Ferma la lettura'; b.setAttribute('aria-label', 'Ferma la lettura'); speak(m.x, () => { b.dataset.on = ''; b.textContent = '▶ Ascolta'; b.setAttribute('aria-label', 'Ascolta la risposta'); }); }; d.appendChild(b); }
    return d;
  }
  /* ---------------- tutte le chat, divise per cliente ---------------- */
  const HI = pn.querySelector('.asHi'); let hiCid = null, hiQ = '';
  function hideHist() { HI.hidden = true; }
  async function hist(cid, name) {
    hiCid = cid || null; HI.hidden = false; if (!C.cl) { try { await clients(); } catch (e) {} }
    HI.innerHTML = `<div class="hh"><b>${hiCid ? 'Chat su ' + esc(clientName(hiCid) || name || 'cliente') : 'Tutte le chat'}</b>${hiCid ? '<button type="button" class="asB" data-h="all" title="Tutte le chat" aria-label="Tutte le chat">☰</button>' : ''}<button type="button" class="asB" data-h="x" title="Chiudi" aria-label="Chiudi">✕</button></div>
      <input type="search" placeholder="Cerca nelle chat" value="${esc(hiQ)}"><div class="hl"></div>`;
    const inp = HI.querySelector('input'); inp.oninput = () => { hiQ = inp.value; paintHist(); };
    paintHist();
  }
  function paintHist() {
    const L = HI.querySelector('.hl'); if (!L) return; const q = hiQ.trim().toLowerCase();
    const ch = T.filter(t => t.msgs.length && (!hiCid || t.cid === hiCid) && (!q || (t.title + ' ' + tName(t) + ' ' + t.msgs.map(m => m.x || '').join(' ')).toLowerCase().includes(q))).sort((a, b) => (b.up || b.at) - (a.up || a.at));
    const G = new Map(); ch.forEach(t => { const k = t.cid || ''; if (!G.has(k)) G.set(k, []); G.get(k).push(t); });
    if (hiCid && !G.has(hiCid)) G.set(hiCid, []);
    const keys = [...G.keys()].sort((a, b) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0) || ((G.get(b)[0] || {}).up || 0) - ((G.get(a)[0] || {}).up || 0));
    const dt = ms => { const d = new Date(ms); return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); };
    L.innerHTML = (keys.length ? keys.map(k => `<h4><span>${k ? '👤 ' + esc(clientName(k) || (G.get(k)[0] || {}).cname || 'Cliente') : 'Senza cliente'} · ${G.get(k).length}</span>${k ? `<button type="button" data-hn="${esc(k)}">+ Nuova chat</button>` : ''}</h4>` + G.get(k).map(t => `<button type="button" class="it${t.id === cur ? ' on' : ''}" data-ho="${t.id}"><b>${esc(t.title)}</b><small>${dt(t.up || t.at)} · ${t.msgs.filter(m => m.r === 'u').length} richieste${t.busy ? ' · sta lavorando' : ''}</small></button>`).join('')).join('') : '<p class="note" style="margin:14px 0">Nessuna chat ancora.</p>')
      + (DBX === false ? '<p class="note" style="margin:14px 0 0;font-size:12px">Le chat sono salvate su questo dispositivo. Per ritrovarle su tutti i dispositivi serve l\'aggiornamento del database (file assist-chat.sql).</p>' : '');
  }
  HI.addEventListener('click', e => {
    const o = e.target.closest('[data-ho]'), n = e.target.closest('[data-hn]'), h = e.target.closest('[data-h]');
    if (o) { cur = o.dataset.ho; hideHist(); paintAll(); return; }
    if (n) { newTask(n.dataset.hn, clientName(n.dataset.hn)); hideHist(); paintAll(); TA.focus(); return; }
    if (h && h.dataset.h === 'x') hideHist();
    if (h && h.dataset.h === 'all') hist(null);
  });
  // dalla scheda del cliente: le sue chat (o una nuova se non ce ne sono)
  async function openClient(cid, name) {
    if (!isPro()) return; openPanel(null);
    if (!C.cl) { try { await clients(); } catch (e) {} }
    if (T.some(t => t.cid === cid && t.msgs.length)) hist(cid, name); else { const t0 = task(); if (t0 && !t0.msgs.length && !t0.busy) { t0.cid = cid; t0.cname = name || ''; } else newTask(cid, name); paintAll(); }
  }
  // pulsante nella scheda cliente (Clienti › cliente): accanto a Chat, Piano alimentare…
  function clientBtn() {
    if (!isPro()) return; const row = document.querySelector('#caCl .caA'); if (!row || row.querySelector('[data-asc]')) return;
    const cb = row.querySelector('[data-a^="chat:"]'); const cid = cb && cb.dataset.a.slice(5); if (!cid) return;
    const nm = ((document.querySelector('#caCl .caH h1') || {}).innerText || '').trim();
    const n = T.filter(t => t.cid === cid && t.msgs.length).length;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.dataset.asc = cid; b.textContent = 'Chat con ' + who().nome + (n ? ' (' + n + ')' : '');
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); openClient(cid, nm); };
    row.insertBefore(b, cb.nextSibling);
  }
  let cbT = 0; new MutationObserver(() => { clearTimeout(cbT); cbT = setTimeout(clientBtn, 200); }).observe(document.body, { childList: true, subtree: true });

  function paintAll() { if (!open) return; const t = task(); if (t && t.unread) { t.unread = false; } paintHead(); paintTabs(); paintCtx(); paintMsgs(); paintFab(); }

  pn.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'), tb = e.target.closest('[data-t]');
    if (tb) { cur = tb.dataset.t; paintAll(); return; }
    if (!a) return; const k = a.dataset.a;
    if (k === 'close') closePanel();
    if (k === 'new') { const t0 = task(); if (!(t0 && !t0.msgs.length && !t0.busy)) newTask(); scope = null; hideHist(); paintAll(); TA.focus(); }
    if (k === 'hist') { hist(null); }
    if (k === 'noctx') { scope = null; paintCtx(); }
    if (k === 'mic') { if (window.DICT && DICT.start) { TA.focus(); DICT.start(TA, a); } else voiceMsg(a); } // dettatura: parole in tempo reale nel campo, ritocco il microfono = fermo senza inviare
    if (k === 'att') FI.click();
    if (k === 'unatt') { PEND.splice(+a.dataset.i, 1); paintAtt(); }
    if (k === 'voice') voiceStart();
    if (k === 'vend') voiceStop();
    if (k === 'vmin') closePanel();
    if (k === 'set') settings();
  });
  pn.querySelector('.asV .big').onclick = () => { if (V.on && V.speaking) { hush(); bargeOff(); vState('l', 'Ti ascolto', ''); listen(); } };
  pn.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const dA = window.DICT && DICT.active && DICT.active(); // Invia mentre detti: si ferma l'ascolto e parte subito
    if (dA && dA.el === TA) await DICT.finish(TA);
    const x = TA.value.trim();
    if (PEND.some(p => p.ld)) return toast('Aspetta: sto ancora preparando gli allegati');
    const at = PEND.splice(0); if (!x && !at.length) return;
    TA.value = ''; TA.style.height = ''; paintAtt();
    ask(x || (at.length > 1 ? 'Analizza questi allegati' : at[0].kind === 'video' ? 'Analizza questo video' : 'Analizza questa foto'), { attach: at });
  };
  TA.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); pn.querySelector('form').requestSubmit(); } });
  TA.addEventListener('input', () => { TA.style.height = 'auto'; TA.style.height = Math.min(140, TA.scrollHeight) + 'px'; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && open && !pn.querySelector('.asS:not([hidden]),.asV:not([hidden])')) closePanel(); });
  addEventListener('hashchange', () => { if (open) setTimeout(paintHead, 300); });

  /* ---------------- cosa vede il coach ---------------- */
  const visible = el => { if (!el || !el.isConnected || el.closest(MINE)) return false; const r = el.getClientRects(); if (!r.length) return false; const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
  const zOf = el => { let z = 0; for (let x = el; x && x !== document.body; x = x.parentElement) { const v = parseInt(getComputedStyle(x).zIndex); if (!isNaN(v)) z = Math.max(z, v); } return z; };
  function topDialog() {
    let best = null, bz = -1;
    document.querySelectorAll(DLG).forEach(d => { if (!visible(d)) return; if (d.parentElement && d.parentElement.closest(DLG) && visible(d.parentElement.closest(DLG))) return; const z = zOf(d); if (z >= bz) { bz = z; best = d; } });
    return best;
  }
  const clean = s => String(s || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  const labelOf = el => {
    const l = el.getAttribute('aria-label') || el.title || '';
    let t = '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) { const lb = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)); t = lb ? clean(lb.innerText).split('\n')[0] : ''; t = t || el.placeholder || el.name || ''; }
    else t = clean(el.innerText).replace(/\n/g, ' ');
    return (l && t && !t.includes(l) ? l + ' · ' + t : l || t).slice(0, 70);
  };
  function controls(root, refs, max) {
    const out = [];
    root.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[data-nd],[contenteditable=true]').forEach(el => {
      if (out.length >= max || !visible(el) || el.disabled) return;
      if (el.closest('summary') && el.tagName !== 'SUMMARY' && !/^(BUTTON|INPUT|SELECT)$/.test(el.tagName)) return;
      const n = refs.size + 1; refs.set(n, el);
      const tg = el.tagName.toLowerCase(), ty = tg === 'input' ? (el.type || 'text') : tg;
      let s = `[${n}] ${ty === 'summary' ? 'apri/chiudi' : ty} "${labelOf(el)}"`;
      if (tg === 'select') s += ' = "' + ((el.selectedOptions[0] || {}).text || '') + '" opzioni: ' + [...el.options].slice(0, 12).map(o => o.text.trim()).filter(Boolean).join(' | ');
      else if (ty === 'checkbox' || ty === 'radio') s += el.checked ? ' (spuntato)' : ' (non spuntato)';
      else if (/input|textarea/.test(tg)) s += ' = "' + String(el.value || '').slice(0, 80) + '"';
      out.push(s);
    });
    return out;
  }
  function snapshot() {
    // le parti con data-noai (es. dati dei dispositivi nel ritmo circadiano) non vanno all'AI: nascoste solo mentre leggo la schermata
    const hid = [...document.querySelectorAll('[data-noai]')].filter(x => x.style.display !== 'none').map(x => { x.style.display = 'none'; return x; });
    try { return snap0(); } finally { hid.forEach(x => { x.style.display = ''; }); }
  }
  function snap0() {
    const refs = new Map(), d = topDialog(), v = document.querySelector('.view.on');
    const dEls = d ? controls(d, refs, 110) : []; const els = [...dEls, ...(v ? controls(v, refs, d ? 50 : 140) : [])];
    let focus = '';
    if (scope && scope.isConnected) { focus = clean(scope.innerText); if (scope.tagName === 'DETAILS' && !scope.open) focus = clean(scope.textContent); }
    const ae = document.activeElement; // campo in cui il coach sta scrivendo ora
    const focused = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && visible(ae) ? labelOf(ae) + ' = "' + String(ae.value || '').slice(0, 80) + '"' : '';
    let calendario = null; try { if (window.CALVIEW && CALVIEW.summary && document.querySelector('.cvW')) calendario = CALVIEW.summary(); } catch (e) {}
    const now = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' (Europe/Rome)';
    return { refs, d, screen: { section: sectionName(), now, hash: location.hash || '', focused, calendario, focus: focus.slice(0, 3000), dialog: d ? clean(d.innerText).slice(0, 5000) : '', dlgN: dEls.length, text: v ? clean(v.innerText).slice(0, 7000) : '', els } };
  }

  /* ---------------- dati modificabili (Supabase, con i permessi del coach) ---------------- */
  const C = { cl: null, at: 0, ex: null, exAt: 0 };
  // il coach stesso è in elenco (c0): può avere il suo programma; i clienti sono c1, c2, …
  // Clienti di Dave: unione profiles.pro_id + coach_clients + coach_links.
  // Prima solo profiles.pro_id: un cliente collegato via coach_links/coach_clients
  // (caso mappa Carlo) era invisibile a Dave e ogni azione su di lui si fermava.
  async function clients() { const { sb, me, prof } = dc(); if (C.cl && Date.now() - C.at < 300e3) return C.cl; try {
      const [r, cc, cl] = await Promise.all([
        sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'),
        sb.from('coach_clients').select('client_id').eq('pro_id', me.id).then(x => x, () => ({ data: [] })),
        sb.from('coach_links').select('client_id').eq('pro_id', me.id).then(x => x, () => ({ data: [] }))]);
      const ids = new Set((r.data || []).map(x => x.id));
      [...(cc.data || []), ...(cl.data || [])].forEach(x => x.client_id && ids.add(x.client_id));
      let extra = [];
      const missing = [...ids].filter(id => id !== me.id && !(r.data || []).some(x => x.id === id));
      if (missing.length) { const q = await sb.from('profiles').select('id,name').in('id', missing); extra = q.data || []; }
      const all = [...(r.data || []), ...extra].filter(x => x.name && x.id !== me.id);
      all.sort((a, b) => a.name.localeCompare(b.name));
      C.cl = [{ id: me.id, name: (prof && prof.name) || 'Io', self: true }, ...all]; C.at = Date.now();
    } catch (e) { C.cl = C.cl || [{ id: me.id, name: 'Io', self: true }]; } return C.cl; }
  async function exLib(force) { const { sb, me } = dc(); if (C.ex && !force && Date.now() - C.exAt < 120e3) return C.ex; try { const r = await sb.from('exercises').select('id,name,muscle,cat_id,video_url,video_path,videos').eq('pro_id', me.id); C.ex = r.data || []; C.exAt = Date.now(); } catch (e) { C.ex = C.ex || []; } return C.ex; }
  /* Bozze del cliente da inviare (Davide 16/12). Allenamento: schede nascoste (archived + cycle.st draft|ok) raggruppate per programma
     (stessa data di inizio, microcicli, macrociclo). Alimentazione e integrazione: righe di plan_drafts non ancora inviate.
     Per ognuna un riassunto che serve a Dave per scrivere il messaggio di accompagnamento. */
  async function draftsOf(cid, W, EX) {
    const P = window.PSTATE, map = new Map(), list = []; if (!P) return { map, list };
    const byL = b => (P.BY && P.BY[b]) || '';
    const H = (W || []).filter(x => P.hidden(x)), G = {};
    H.forEach(x => { const c = x.cycle || {}; const k = (x.start_date || '') + '|' + (x.weeks || 1) + '|' + ((c.macro && c.macro.id) || ''); (G[k] = G[k] || []).push(x); });
    Object.values(G).forEach(ws => {
      ws.sort((a, b) => +a.id - +b.id); const key = 'bw' + ws[0].id, s = P.wkState(ws), nm = window.PNAME ? PNAME.wk(ws) : ws[0].name;
      const entry = { kind: 'wk', cid, ws }; map.set(key, entry); ws.forEach(w => map.set('bw' + w.id, entry)); // chiave stabile: qualsiasi seduta del programma ritrova la bozza
      const it = i => { const o = (Array.isArray(i.weeks) && i.weeks[0]) || i; return (exName(EX, i.ex) || 'esercizio') + ' ' + (o.sets || i.sets || '') + 'x' + (o.reps || i.reps || '') + (i.rest ? ' rec ' + i.rest + 's' : ''); };
      const prog = i => { const L = Array.isArray(i.weeks) ? i.weeks : []; if (L.length < 2) return ''; const f = L[0] || {}, z = L[L.length - 1] || {}; return `${f.sets || ''}x${f.reps || ''}${f.rpe ? ' RPE ' + f.rpe : ''} → ${z.sets || ''}x${z.reps || ''}${z.rpe ? ' RPE ' + z.rpe : ''}`; };
      list.push({ key, tipo: 'allenamento', nome: nm, stato: s === 'ok' ? 'approvato, da inviare' : 'bozza', creata: byL(P.wkBy(ws)), settimane: ws[0].weeks || 1, inizio: ws[0].start_date || null,
        sedute: ws.map(x => ({ nome: window.PNAME ? PNAME.sess(x, ws) : x.name, note: String(x.note || '').slice(0, 200) || undefined, esercizi: (x.items || []).slice(0, 12).map(it), progressione_esempio: (x.items || []).map(prog).find(Boolean) || undefined })) });
    });
    let D = []; try { D = (await P.drafts(true)).filter(d => d.client_id === cid && !d.sent_at && (d.kind === 'meal' || d.kind === 'supp')); } catch (e) {}
    D.forEach(d => {
      const key = 'bd' + d.id, pl = d.plan || {}; map.set(key, { kind: d.kind, cid, d });
      const o = { key, tipo: d.kind === 'meal' ? 'alimentazione' : 'integrazione', nome: d.name || pl.name || (d.kind === 'meal' ? 'Piano alimentare' : 'Piano di integrazione'), stato: d.status === 'ok' ? 'approvato, da inviare' : 'bozza', creata: byL(d.made_by) };
      if (d.kind === 'meal') { Object.assign(o, { kcal: pl.kcal, proteine_g: pl.p, carboidrati_g: pl.c, grassi_g: pl.f, settimane: pl.nweeks || 1, pasti: (pl.meals || []).map(m => ({ nome: m.name || m.title, ora: m.time || m.ora || undefined, alimenti: (m.foods || m.items || []).slice(0, 8).map(f => (f.name || f.n || '') + (f.g ? ' ' + f.g + ' g' : '')).filter(Boolean) })).slice(0, 8), note: String(pl.note || pl.notes || '').slice(0, 600) || undefined });
        if (Array.isArray(pl.weeks) && pl.weeks.length > 1) o.calorie_per_settimana = pl.weeks.map(x => x && (x.kcal || x.k)).filter(Boolean); }
      else Object.assign(o, { settimane: pl.nweeks || 1, integratori: (pl.items || []).slice(0, 15).map(i => [i.name, i.brand, i.dose, i.timing].filter(Boolean).join(' · ')), note: String(pl.note || '').slice(0, 400) || undefined });
      list.push(o);
    });
    return { map, list };
  }
  // invio di una o più bozze con il messaggio di accompagnamento (come «Invia al cliente» in planmsg.js), archiviando i programmi precedenti
  async function sendPlan(t, a) {
    const { sb, me } = dc(); const cid = t.keys.get(a.client); if (!cid) throw new Error('cliente non trovato');
    const ks = (Array.isArray(a.bozze) ? a.bozze : [a.bozza]).filter(Boolean).map(String);
    if (ks.some(k => !(t.drafts && t.drafts.get(k)))) { // carta confermata dopo una ricarica: rileggo dal database, anche se già inviata
      const w = await sb.from('workouts').select('id,name,note,weeks,start_date,items,pos,archived,cycle,client_id').eq('client_id', cid).eq('pro_id', me.id).order('pos').order('created_at');
      const R = await draftsOf(cid, w.data || [], await exLib()); t.drafts = new Map([...(t.drafts || new Map()), ...R.map]);
      for (const k of ks) { const m = /^bw(\d+)$/.exec(k); if (m && !t.drafts.get(k)) { const w0 = (w.data || []).find(x => +x.id === +m[1]);
        if (w0 && !w0.archived && w0.cycle && w0.cycle.st === 'ok') { const ws = (w.data || []).filter(x => !x.archived && x.cycle && x.cycle.st === 'ok' && x.start_date === w0.start_date && (x.weeks || 1) === (w0.weeks || 1) && (((x.cycle.macro || {}).id) || '') === (((w0.cycle.macro || {}).id) || ''));
          t.drafts.set(k, { kind: 'wk', cid, ws, sent: true, already: true }); } } } }
    const B = ks.map(k => (t.drafts && t.drafts.get(k)) || null);
    if (!ks.length || B.some(x => !x)) throw new Error('bozza da inviare non trovata (' + (ks.join(', ') || 'nessuna') + '): riaprimi la richiesta');
    if (B.some(x => x.cid !== cid)) throw new Error('la bozza è di un altro cliente');
    const body = String(a.text || '').trim().slice(0, 4000); if (!body) throw new Error('manca il messaggio per il cliente');
    const L = [], wkIds = []; let na = 0;
    for (const x of B) {
      if (x.kind === 'wk') {
        const ids = x.ws.map(w => +w.id); wkIds.push(...ids); if (x.sent) { if (!L.includes('wk')) L.push('wk'); continue; }
        if (window.PLANMSG && PLANMSG.archivePrev && a.archivia !== false) na += await PLANMSG.archivePrev(cid, ids);
        await PSTATE.setWk(x.ws, 'ok', true); x.sent = true; if (!L.includes('wk')) L.push('wk');
      } else {
        const tb = x.kind === 'meal' ? 'meal_plans' : 'supp_plans';
        if (!x.sent) {
          const prev = await sb.from(tb).select('plan').eq('client_id', cid).maybeSingle();
          const r = await sb.from(tb).upsert({ client_id: cid, pro_id: me.id, plan: x.d.plan, updated_at: new Date().toISOString() }, { onConflict: 'client_id' }); if (r.error) throw new Error(r.error.message);
          try { if (window.GHIST) GHIST.recordPlan(sb, tb, cid, me.id, prev.data ? prev.data.plan : null, x.d.plan, (x.kind === 'meal' ? 'Piano alimentare' : 'Protocollo integrazione') + ' di ' + nameOfKey(t, a.client)); } catch (e) {}
          await PSTATE.markDraft(x.d.id, { status: 'ok', sent_at: new Date().toISOString() }); x.sent = true;
        }
        if (!L.includes(x.kind)) L.push(x.kind);
      }
    }
    if (wkIds.length) { const v = await sb.from('workouts').select('id,archived,cycle').in('id', wkIds).eq('client_id', cid).eq('pro_id', me.id);
      const bad = wkIds.filter(id => { const w = (v.data || []).find(x => +x.id === id); return !w || w.archived || !w.cycle || w.cycle.st !== 'ok' || !w.cycle.sentAt; });
      if (v.error || bad.length) throw new Error('attivazione non verificata per le schede ' + bad.join(', ') + ': il cliente non le vede ancora'); }
    const O = ['wk', 'meal', 'supp'].filter(k => L.includes(k));
    const N = window.PLANMSG && PLANMSG.names ? await PLANMSG.names(cid, O, O.includes('wk') ? wkIds : null) : {};
    let dupMsg = false;
    if (B.some(x => x.already)) { const old = await sb.from('messages').select('id,file_name,created_at').eq('client_id', cid).eq('pro_id', me.id).eq('file_type', 'plan/' + O.join(',')).order('created_at', { ascending: false }).limit(5);
      dupMsg = (old.data || []).some(m => { try { const ids = JSON.parse(m.file_name || '{}').ids || []; return wkIds.length && wkIds.every(id => ids.includes(id)); } catch (e) { return false; } }); }
    if (!dupMsg) { const r = await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body, file_type: 'plan/' + O.join(','), ...(Object.keys(N).length ? { file_name: JSON.stringify(N) } : {}) });
      if (r.error) throw new Error('piano inviato ma messaggio non partito: ' + r.error.message); }
    dispatchEvent(new CustomEvent('dc-drafts', { detail: { client_id: cid } }));
    const W = { wk: 'programma di allenamento', meal: 'piano alimentare', supp: 'integrazione' };
    return 'inviato a ' + nameOfKey(t, a.client) + ': ' + O.map(k => W[k]).join(' + ') + ' con il messaggio' + (na ? ` · ${na === 1 ? '1 allenamento precedente' : na + ' allenamenti precedenti'} in archivio` : '');
  }
  function pickClient(CL, snap) {
    const ids = new Map(CL.map((c, i) => [c.id, c]));
    const sels = [...document.querySelectorAll('select')].filter(s => visible(s) && ids.has(s.value));
    if (snap.d) { const s = sels.find(x => snap.d.contains(x)); if (s) return ids.get(s.value); }
    const byName = txt => { const t = String(txt || '').toLowerCase(); let b = null; CL.forEach(c => { const n = c.name.toLowerCase(); if (n.length > 3 && t.includes(n) && (!b || n.length > b.name.length)) b = c; }); return b; };
    return byName(snap.screen.focus) || (sels[0] && ids.get(sels[0].value)) || byName(snap.screen.dialog) || byName(snap.screen.section) || byName((document.querySelector('.view.on h2') || {}).innerText) || byName(snap.screen.text.slice(0, 600)) || null;
  }
  // Cliente nominato nella richiesta (Davide 14/12: "crea per Davide Spagnoli…" in una chat aperta su Alessandra): vince su chat e schermata.
  // Nomi scritti o trascritti male: ogni parola del nome deve combaciare con una parola del testo a meno di 1-2 lettere.
  const nrm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
  const near = (w, n) => n.length <= 2 ? w === n : lev(w, n) <= (n.length >= 7 ? 2 : n.length >= 4 ? 1 : 0);
  function namedClient(CL, text) {
    const W = nrm(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (!W.length) return null;
    const Cap = new Set((String(text || '').match(/(^|[^\p{L}])\p{Lu}\p{Ll}{3,}/gu) || []).map(x => nrm(x.replace(/^[^\p{L}]/u, ''))));
    const me = /\b(per me|a me|il mio|la mia|i miei|le mie|mio programma|mia scheda)\b/i.test(text);
    const firsts = new Map(); CL.forEach(c => { const f = nrm(c.name).split(/\s+/)[0]; firsts.set(f, (firsts.get(f) || 0) + 1); });
    let best = null;
    CL.forEach(c => {
      const T = nrm(c.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean); if (!T.length) return;
      const hit = T.filter(n => W.some(w => near(w, n))).length; let sc = 0;
      if (hit === T.length && (T.length > 1 ? T.join('').length >= 5 : T[0].length >= 6 && W.includes(T[0]))) sc = 10 + T.length * 3 - T.reduce((a, n) => a + Math.min(...W.map(w => lev(w, n))), 0);
      else if (T.length > 1 && T[0].length >= 4 && firsts.get(T[0]) === 1 && Cap.has(T[0])) sc = 5; // solo il nome, scritto con la maiuscola, se è l'unico con quel nome
      if (!sc) return;
      if (c.self) sc += me ? 2 : -1; // omonimo del professionista: senza "per me" è il suo account cliente
      if (!best || sc > best.sc) best = { c, sc };
    });
    return best ? best.c : null;
  }
  const exName = (EX, id) => (EX.find(e => +e.id === +id) || {}).name || '';
  async function gather(snap, t) {
    const { sb, me } = dc(); const CL = await clients(); const keyOf = id => 'c' + CL.findIndex(c => c.id === id);
    // Davide 13/12: il coach usa l'AI sui suoi clienti sempre, anche senza il consenso AI del cliente (l'elenco CL sono solo clienti suoi, pro_id = lui).
    // Niente più pseudonimi "Cliente N": con due persone omonime (es. il coach e il suo account cliente) i nomi finti confondevano l'AI.
    const ut = t.msgs.filter(m => m.r === 'u' && !m.card).slice(-3).reverse(); let named = null;
    for (const m of ut) { named = namedClient(CL, m.x); if (named) break; }
    const pc = named || pickClient(CL, snap) || (t.cid ? CL.find(c => c.id === t.cid) : null); const okPc = !!pc;
    if (pc && !pc.self && !t.cid) { t.cid = pc.id; t.cname = pc.name; }
    const map = [];
    const pairs = []; map.forEach(([c, a]) => { pairs.push([c.name, a]); const f = c.name.split(/\s+/)[0]; if (f.length >= 4 && CL.filter(x => x.name.split(/\s+/)[0] === f).length === 1) pairs.push([f, a]); });
    pairs.sort((a, b) => b[0].length - a[0].length);
    const rx = pairs.length ? new RegExp('(^|[^\\p{L}])(' + pairs.map(p => p[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?=$|[^\\p{L}])', 'giu') : null;
    const low = new Map(pairs.map(p => [p[0].toLowerCase(), p[1]]));
    const ps = s => rx ? String(s).replace(rx, (m, pre, n) => pre + (low.get(n.toLowerCase()) || n)) : String(s);
    const back = new Map(map.map(([c, a]) => [a, c.name])); const ba = [...back.keys()].sort((a, b) => b.length - a.length);
    const unps = s => { let x = String(s || ''); ba.forEach(a => { x = x.replace(new RegExp(a.replace(/ /g, '\\s') + '(?!\\d)', 'g'), back.get(a)); }); return x; };
    const deep = (o, f) => typeof o === 'string' ? f(o) : Array.isArray(o) ? o.map(x => deep(x, f)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, deep(v, f)])) : o;
    t.ps = ps; t.unps = unps; t.psd = o => deep(o, ps); t.unpsd = o => deep(o, unps); t.keys = new Map(CL.map((c, i) => ['c' + i, c.id]));
    const selfN = String(CL[0] && CL[0].name || '').trim().toLowerCase();
    const data = { clienti: CL.slice(0, 80).map((c, i) => ({ key: 'c' + i, nome: c.self ? c.name + ' (sei tu, il professionista)' : ps(c.name) + (selfN && String(c.name).trim().toLowerCase() === selfN ? ' (account cliente con lo stesso nome del professionista: chiamalo "il tuo account cliente")' : '') })) };
    t.drafts = new Map();
    const recs = new Map(); let size = 0; const fits = o => { const n = JSON.stringify(o).length; if (size + n > 24000) return false; size += n; return true; };
    if (pc) {
      data.cliente_in_vista = keyOf(pc.id) + ' · ' + pc.name + (pc.self ? ' (il programma del professionista stesso)' : '');
      if (named) data.cliente_della_richiesta = keyOf(named.id) + ' · ' + named.name + (named.self ? ' (il professionista stesso)' : '') + ': è il cliente nominato nella richiesta, agisci su di lui anche se la chat o la schermata sono su un altro';
      // dati base del profilo (se ci sono): così l'assistente non li chiede; quelli mancanti li decide il generatore
      if (!pc.self) { try { const r = await sb.from('profiles').select('info').eq('id', pc.id).maybeSingle(); const I = (r.data && r.data.info) || {}; const g = (...k) => { for (const x of k) if (I[x] != null && I[x] !== '') return I[x]; return undefined; };
        const sch = { sesso: g('cp_sesso', 'sesso', 'sex', 'gender'), eta: g('cp_eta', 'eta', 'age'), nascita: g('nascita', 'birth', 'data_nascita'), peso_kg: g('cp_peso', 'peso'), altezza_cm: g('cp_altezza', 'altezza'), obiettivo: g('cp_obiettivo', 'obiettivo', 'goal') };
        Object.keys(sch).forEach(k => sch[k] === undefined && delete sch[k]);
        data.scheda_cliente = Object.keys(sch).length ? sch : 'profilo senza dati anagrafici: generate usa valori ragionevoli, non chiederli'; } catch (e) {} }
      const sec = (document.querySelector('.view.on') || { id: '' }).id.slice(2);
      const safe = f => { try { return Promise.resolve(f()).catch(() => null); } catch (e) { return Promise.resolve(null); } };
      const fpx = !pc.self && window.FOODPROF && FOODPROF.aiSummary ? safe(() => FOODPROF.aiSummary(pc.id)) : null; // profilo alimentare, in parallelo
      const csx = !pc.self && window.CIRCSCR && CIRCSCR.aiSummary ? safe(() => CIRCSCR.aiSummary(pc.id)) : null; // screening circadiano (solo risposte, niente dati dei dispositivi)
      const ex = Promise.all([!pc.self && window.CIRC && CIRC.aiSummary ? safe(() => CIRC.aiSummary(pc.id)) : null, !pc.self && window.CALCLI && CALCLI.aiSummary ? safe(() => CALCLI.aiSummary(pc.id)) : null]);
      const [w, m, s] = await Promise.all([
        sb.from('workouts').select('id,name,note,weeks,start_date,items,pos,archived,cycle').eq('client_id', pc.id).eq('pro_id', me.id).order('pos').order('created_at'),
        sb.from('meal_plans').select('plan').eq('client_id', pc.id).maybeSingle(), sb.from('supp_plans').select('plan').eq('client_id', pc.id).maybeSingle()]).catch(() => [{}, {}, {}]);
      const EX = await exLib();
      const wk = (w.data || []).filter(x => !x.archived).map(x => ({ key: 'w' + x.id, client: keyOf(pc.id), name: x.name, note: x.note || '', weeks: x.weeks || 1, start_date: x.start_date, items: (x.items || []).map(i => { const o = { name: exName(EX, i.ex) || 'esercizio ' + i.ex, ex: i.ex }; if (window.BLK && BLK.has(x.items)) o.block = (i.blk && i.blk.n) || ''; if (i.exw && Object.keys(i.exw).length) o.diverso_nei_microcicli = Object.fromEntries(Object.entries(i.exw).map(([k, v]) => ['micro ' + (+k + 1), exName(EX, v) || 'esercizio ' + v])); ['sets', 'reps', 'rest', 'load', 'rpe', 'pct', 'note'].forEach(k => { if (i[k] !== '' && i[k] != null) o[k] = i[k]; }); if (Array.isArray(i.weeks)) o.weeks = i.weeks.map(z => { const y = {}; ['sets', 'reps', 'load', 'rpe', 'pct', 'rest', 'deload', 'note'].forEach(k => { if (z[k] !== '' && z[k] != null && z[k] !== false) y[k] = z[k]; }); return y; }); return o; }) }));
      // MAPPA (Davide 19/12, "Fermato: record c10 non trovato"): la mappa entrava in DATI solo con la schermata Mappe aperta,
      // così Dave inventava una key. Ora la carica anche quando la richiesta parla di mappa/roadmap/fasi, prima del resto.
      const lastAsk = String((t.msgs.filter(m => m.r === 'u').slice(-1)[0] || {}).x || '');
      if (sec === 'mappa' || MAPRX.test(lastAsk)) { try { const r = await sb.from('maps').select('data').eq('client_id', pc.id).maybeSingle(); const D = r.data && r.data.data;
        if (D && Array.isArray(D.phases)) { const key = 'map:' + keyOf(pc.id); const full = { key, data: D }; const sum = mapSummary(D); recs.set(key, { table: 'maps', client_id: pc.id, view: full });
          data.mappa = fits(full) ? Object.assign({}, full, { riassunto: sum }) : Object.assign({ key, nota: 'mappa grande: qui solo il riassunto. Per allungarla usa map_extend; per i testi di una fase patch con path /data/phases/N/...' }, sum); }
        else data.mappa = 'questo cliente non ha ancora una mappa strategica: per crearla apri la sezione mappa (go mappa) e usa Genera'; } catch (e) {} }
      // r304nd: commenti note esercizio scritti dal professionista a questo cliente, con ID: servono a Dave per
      // eliminare UN singolo commento proprio (note_delete). Solo sender = professionista: quelli del cliente non si toccano.
      if (/\b(nota|note|comment\w*|elimin\w*|cancell\w*|duplicat\w*)\b/i.test(lastAsk)) { try {
        const r = await sb.from('exercise_notes').select('id,exercise_id,body,file_name,created_at').eq('client_id', pc.id).eq('pro_id', me.id).eq('sender', me.id).order('created_at', { ascending: false }).limit(30);
        const list = (r.data || []).filter(n => !/^\[correzione archiviata\]/i.test(String(n.body || ''))).map(n => ({ id: n.id, esercizio: exName(EX, n.exercise_id) || ('esercizio ' + n.exercise_id), testo: String(n.body || '').slice(0, 160), allegato: n.file_name || undefined, quando: n.created_at }));
        if (list.length && fits(list)) data.note_esercizio = { nota: 'commenti tuoi (sender = tu) nelle note esercizio di questo cliente: per eliminarne UNO usa note_delete con il suo id, mai in blocco, mai quelli del cliente (qui non ci sono)', commenti: list };
      } catch (e) {} }
      const order = sec === 'nutrizione' || sec === 'integrazione' ? ['meal', 'supp', 'wk'] : ['wk', 'meal', 'supp'];
      for (const k of order) {
        if (k === 'wk' && wk.length) { const inc = []; wk.forEach(x => { if (fits(x)) { inc.push(x); recs.set(x.key, { table: 'workouts', id: +x.key.slice(1), view: x, orig: (w.data || []).find(y => 'w' + y.id === x.key) }); } }); data.workouts = inc; if (inc.length < wk.length) data.workouts_nota = `altri ${wk.length - inc.length} allenamenti non inclusi per spazio`; }
        if (k === 'meal' && m.data && m.data.plan) { const x = { key: 'meal:' + keyOf(pc.id), plan: m.data.plan }; recs.set(x.key, { table: 'meal_plans', client_id: pc.id, view: x });
          if (fits(x)) data.piano_alimentare = x; else { const P0 = m.data.plan, days0 = P0.days || [{ n: 'Giornata', meals: P0.meals || [] }];
            data.piano_alimentare = { key: x.key, nota: 'piano attivo grande: qui il riassunto completo per giornata/pasto (opzioni e alternative contate, mai troncate). Per modificarlo usa meal_bulk sul cliente (varianti colazione, alternative senza limite, nomi, note) o patch con questa key: MAI generate per modificare il piano attivo, MAI dire che non puoi modificarlo.', kcal: P0.kcal, giornate: days0.map((d, di) => ({ day: di, nome: d.n || '', pasti: (d.meals || []).map((mm, mi) => ({ meal: mi, nome: mm.n || mm.name || '', opzioni: (mm.opts || []).length, alimenti: (mm.foods || []).map(f => f.name || f.n || ''), alternative: (mm.foods || []).reduce((n, f) => n + (f.alts || []).length, 0) + (mm.opts || []).reduce((n, o) => n + (o.foods || []).reduce((n2, f) => n2 + (f.alts || []).length, 0), 0) })) })) }; } }
        if (k === 'supp' && s.data && s.data.plan) { const x = { key: 'supp:' + keyOf(pc.id), plan: s.data.plan }; if (fits(x)) { data.integrazione = x; recs.set(x.key, { table: 'supp_plans', client_id: pc.id, view: x }); } else data.integrazione = 'troppo grande: modificalo dalla schermata'; }
      }
      // Bozze e Approvati non ancora inviati (pstate.js): Dave li vede e li può inviare con send_plan, con il messaggio che li descrive
      // (Davide 16/12: "inviagli con un messaggio per il programma e uno per il piano" dopo averli creati in bozza)
      try { const B = await draftsOf(pc.id, w.data || [], EX); t.drafts = B.map; if (B.list.length) { const inc = B.list.filter(x => fits(x)); if (!inc.length) inc.push(...B.list.map(x => ({ key: x.key, tipo: x.tipo, nome: x.nome, stato: x.stato }))); data.bozze = inc; data.bozze_nota = 'Bozze e approvati di questo cliente non ancora inviati: il cliente non li vede. Per inviarli usa send_plan con la key della bozza, MAI generate.'; } } catch (e) { t.drafts = new Map(); }
      // ritmo circadiano (tipo, ritmo, indicazioni) e calendario condiviso con "AI": già partiti in parallelo con le schede (ex)
      { const [cx, kx] = await ex; if (cx && fits(cx)) data.ritmo_circadiano = cx; if (kx && fits(kx)) data.calendario_cliente = kx; }
      // profilo alimentare (screening): tipi, consistenze, cosa cerca nel cibo, strategie
      { const fx = await fpx; if (fx && fits(fx)) data.profilo_alimentare = fx; }
      { const sx = await csx; if (sx && fits(sx)) data.screening_circadiano = sx; }
      if (sec === 'mappa' && (okPc || pc.self) && !data.mappa) { try { const r = await sb.from('maps').select('data').eq('client_id', pc.id).maybeSingle(); if (r.data && r.data.data) { const x = { key: 'map:' + keyOf(pc.id), data: r.data.data }; if (fits(x)) { data.mappa = x; recs.set(x.key, { table: 'maps', client_id: pc.id, view: x }); } } } catch (e) {} }
    }
    const fe = window.FLOWS && FLOWS.editor && FLOWS.editor();
    if (fe) { const f = fe.get(); data.flusso_aperto = { key: 'flow', name: f.name, trigger: f.trigger, steps: f.steps, tipi_passo: FLOWS.kinds ? FLOWS.kinds() : undefined }; }
    t.recs = recs; t.pc = pc;
    return t.psd(data);
  }

  /* ---------------- richiesta all'AI (in parallelo, anche a pannello chiuso) ---------------- */
  // il server risponde entro ~60 s (se l'AI personale è lenta passa all'AI dell'app); se cade o va oltre, un nuovo tentativo automatico
  // Token sempre valido: rinfresca se scade entro 60 s o se il server ha rifiutato la sessione (force).
  async function tok(force) {
    const { sb } = dc(); let s = (await sb.auth.getSession().catch(() => null) || {}).data; s = s && s.session;
    const exp = s && s.expires_at ? s.expires_at * 1000 : 0;
    if (force || !s || (exp && exp - Date.now() < 60000)) { const r = await sb.auth.refreshSession().catch(() => null); s = (r && r.data && r.data.session) || (force ? null : s); }
    return (s && s.access_token) || '';
  }
  const DEAD = 'La sessione su questo dispositivo è stata chiusa (di solito dopo "Esci" da un altro telefono o tablet). Esci e rientra con email e password: la chat con Dave resta salvata.';
  async function call(t, body, ms) {
    let auth = 0, net = false;
    for (let k = 0; ; k++) {
      const tk = await tok(auth > 0);
      if (!tk) throw new Error(DEAD);
      const ctl = new AbortController(); const wd = setTimeout(() => ctl.abort(), ms || 75000); // mai bloccato in "Penso…"
      let err = null, again = false;
      try {
        const r = await fetch('/api/coach', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tk }, body: JSON.stringify({ mode: 'assist', name: who().nome, auto: AUTO(), ...body }) });
        const j = await r.json().catch(() => ({})); if (r.ok) return j;
        err = new Error(j.error || 'errore ' + r.status); again = r.status >= 500;
        // 401 = token rifiutato dal server: un solo tentativo con sessione rinfrescata, poi messaggio chiaro
        if (r.status === 401) { if (auth++ < 1) { k--; continue; } throw new Error(DEAD); }
      } catch (e) { if (e.message === DEAD) throw e; again = true; net = e.name !== 'AbortError'; err = e.name === 'AbortError' ? new Error('l\'AI non ha risposto in tempo') : new Error(NETERR); } finally { clearTimeout(wd); }
      // Davide 16/12: "Non riuscito: Failed to fetch" = connessione caduta (rete del tablet, app in sottofondo, pubblicazione di una
      // versione nuova in quel momento). Prima un solo tentativo immediato, che cadeva anche lui: ora fino a 3 tentativi con attesa
      // crescente, aspettando che la rete torni e che l'app sia di nuovo in primo piano.
      if (!again || k >= (net ? 3 : 1)) throw err;
      setBusy(t, t.busy || 1, net ? 'Connessione interrotta, riprovo…' : 'Riprovo…');
      if (net) await backOnline(k);
    }
  }
  const NETERR = 'la connessione con il server si è interrotta (rete instabile o app aggiornata in quel momento). Ho riprovato 3 volte: riscrivimi la richiesta tra poco';
  // attesa prima di un nuovo tentativo: 1,5 s, 4 s, 8 s; se la rete manca o l'app è in sottofondo aspetta che tornino (al massimo 60 s)
  function backOnline(k) {
    const ms = [1500, 4000, 8000][Math.min(k, 2)];
    return new Promise(ok => { const t0 = Date.now(); const tick = () => { if ((navigator.onLine !== false && document.visibilityState !== 'hidden' && Date.now() - t0 >= ms) || Date.now() - t0 > 60000) return ok(); setTimeout(tick, 300); }; tick(); });
  }
  function push(t, m) { t.msgs.push(m); t.up = Date.now(); save(); if (t.id === cur && open) paintMsgs(); }
  function setBusy(t, n, step) { t.busy = n; t.step = step || ''; paintFab(); if (open) { paintTabs(); paintHead(); if (t.id === cur) paintMsgs(); } }
  /* ---------------- allegati: foto e video da far analizzare ---------------- */
  // Foto: JPEG al massimo 1280 px. Video: 6 fotogrammi chiave (9 se dura più di 20 s) in un'unica griglia con il secondo scritto sopra.
  // Il video intero non lascia il dispositivo: al server arrivano solo le immagini, che il modello con visione descrive.
  const PEND = [], MAXA = 4, FI = pn.querySelector('input[type=file]'), AT = pn.querySelector('.asAt');
  const toJpeg = (cv, q) => cv.toDataURL('image/jpeg', q || 0.82);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function fit(w, h, max) { const k = Math.min(1, max / Math.max(w, h)); return [w * k, h * k]; }
  function thumbOf(src, w, h) { const [tw, th] = fit(w, h, 160); const c = canvas(tw, th); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return toJpeg(c, 0.7); }
  async function loadImg(file) {
    try { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }); return { src: b, w: b.width, h: b.height }; } catch (e) {}
    const u = URL.createObjectURL(file);
    try { const im = new Image(); im.src = u; await im.decode(); return { src: im, w: im.naturalWidth, h: im.naturalHeight }; }
    catch (e) { throw new Error('questo formato di foto non si apre nel browser (prova JPG o PNG)'); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); }
  }
  async function photoAtt(file) {
    const { src, w, h } = await loadImg(file); const [W, H] = fit(w, h, 1280); const c = canvas(W, H);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    return { kind: 'image', name: file.name || 'foto', mime: 'image/jpeg', data: toJpeg(c), th: thumbOf(src, w, h) };
  }
  function once(el, ev, ms) { return new Promise((ok, ko) => { const tm = setTimeout(() => { cl(); ko(new Error('tempo scaduto')); }, ms); const f = () => { cl(); ok(); }, er = () => { cl(); ko(new Error('errore')); }; const cl = () => { clearTimeout(tm); el.removeEventListener(ev, f); el.removeEventListener('error', er); }; el.addEventListener(ev, f); el.addEventListener('error', er); }); }
  async function videoAtt(file) {
    const u = URL.createObjectURL(file), v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.src = u;
    try {
      try { await once(v, 'loadeddata', 15000); } catch (e) { throw new Error('questo video non si legge nel browser (prova MP4)'); }
      let d = v.duration;
      if (!isFinite(d) || !d) { v.currentTime = 1e7; await once(v, 'seeked', 5000).catch(() => {}); d = isFinite(v.duration) ? v.duration : v.currentTime; }
      const w = v.videoWidth, h = v.videoHeight; if (!w || !h) throw new Error('il video non ha immagini leggibili');
      const n = d > 20 ? 9 : 6, cols = 3, rows = n / cols, [cw, ch] = fit(w, h, w >= h ? 440 : 400);
      const c = canvas(cw * cols, ch * rows), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      let th = '', got = 0; const fs = Math.max(14, Math.round(ch / 11));
      for (let i = 0; i < n; i++) {
        const tt = Math.min(Math.max(0, d * (i + 0.5) / n), Math.max(0, d - 0.05));
        try { v.currentTime = tt; await once(v, 'seeked', 6000); } catch (e) { continue; }
        const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
        g.drawImage(v, x, y, cw, ch); got++;
        if (!th) th = thumbOf(v, w, h);
        const lab = (tt < 10 ? tt.toFixed(1) : Math.round(tt)) + 's'; g.font = `700 ${fs}px system-ui,sans-serif`;
        const tw = g.measureText(lab).width; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x + 4, y + 4, tw + 12, fs + 10); g.fillStyle = '#fff'; g.fillText(lab, x + 10, y + fs + 6);
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
      }
      if (!got) throw new Error('non sono riuscito a estrarre i fotogrammi dal video');
      return { kind: 'video', name: file.name || 'video', mime: 'image/jpeg', data: toJpeg(c, 0.8), th, frames: got, dur: Math.round(d * 10) / 10 };
    } finally { v.removeAttribute('src'); try { v.load(); } catch (e) {} URL.revokeObjectURL(u); }
  }
  async function addFiles(files) {
    for (const f of [...(files || [])]) {
      const vid = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|3gp|mkv)$/i.test(f.name || ''), img = /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(f.name || '');
      if (!vid && !img) { toast('Puoi allegare solo foto o video'); continue; }
      if (PEND.length >= MAXA) { toast(`Al massimo ${MAXA} allegati per messaggio`); break; }
      const slot = { ld: true, kind: vid ? 'video' : 'image', name: f.name }; PEND.push(slot); paintAtt();
      try { Object.assign(slot, await (vid ? videoAtt(f) : photoAtt(f)), { ld: false }); }
      catch (e) { PEND.splice(PEND.indexOf(slot), 1); toast('Allegato non aggiunto: ' + (e.message || e)); }
      paintAtt();
    }
  }
  function paintAtt() {
    AT.hidden = !PEND.length;
    AT.innerHTML = PEND.map((p, i) => p.ld ? `<div class="it ld">${p.kind === 'video' ? 'Preparo il video…' : 'Preparo la foto…'}</div>`
      : `<div class="it"><img src="${esc(p.th)}" alt="${p.kind === 'video' ? 'Video' : 'Foto'} ${esc(p.name)}">${p.kind === 'video' ? `<span class="k">${p.frames} fot.</span>` : ''}<button type="button" data-a="unatt" data-i="${i}" aria-label="Togli allegato">✕</button></div>`).join('');
  }
  FI.onchange = () => { addFiles(FI.files); FI.value = ''; };
  TA.addEventListener('paste', e => { const fs = [...((e.clipboardData && e.clipboardData.files) || [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } });
  pn.addEventListener('dragover', e => { if ([...(e.dataTransfer.types || [])].includes('Files')) { e.preventDefault(); pn.classList.add('drop'); } });
  pn.addEventListener('dragleave', e => { if (!pn.contains(e.relatedTarget)) pn.classList.remove('drop'); });
  pn.addEventListener('drop', e => { pn.classList.remove('drop'); if (e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } });

  async function ask(text, opts = {}) {
    if (!booted) boot();
    let t = task(); if (!t) t = newTask();
    // report del giorno (report.js): "sì" lo applica, altro testo lo modifica; finito il report la chat torna a Dave
    if (!t.busy && window.DAYREP && DAYREP.owns(t) && !(opts.attach || []).length) { try { if (await DAYREP.intercept(t, text)) return; } catch (e) {} }
    if (t.busy) { t = newTask(); toast('Il compito precedente è ancora in corso: apro un nuovo compito'); }
    if (t.title === 'Nuova chat' || t.title === 'Nuovo compito') t.title = text.replace(/\s+/g, ' ').slice(0, 34);
    const at = (opts.attach || []).filter(a => a && a.data);
    const um = { r: 'u', x: text, ...(at.length ? { att: at.map(a => ({ k: a.kind, th: a.th })) } : {}) };
    push(t, um); if (open) paintTabs();
    await run(t, { voice: !!opts.voice || V.on, attach: at.length ? at.map(({ kind, name, mime, data, frames, dur }) => ({ kind, name, mime, data, frames, dur })) : null, um });
  }
  async function run(t, { voice, done, step = 0, attach, um }) {
    if (!step) { t.fixTry = 0; t.readySaid = 0; }
    setBusy(t, 1, step ? 'Continuo il compito…' : 'Sto guardando la schermata…');
    try {
      const snap = snapshot(); t.refs = snap.refs;
      const data = await gather(snap, t);
      const screen = t.psd(snap.screen);
      const messages = t.msgs.filter(m => !m.card && m.r !== 's').slice(-16).map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: t.ps(m.x + (m.vis ? '\n[Allegati che avevo caricato, come li hai visti: ' + m.vis + ']' : '')) }));
      setBusy(t, 1, attach ? (attach.length > 1 ? 'Guardo gli allegati…' : attach[0].kind === 'video' ? 'Guardo il video…' : 'Guardo la foto…') : 'Sto pensando…');
      const fillT = voice && V.on ? setTimeout(() => { if (t.busy && !V.speaking) { V.filler = true; V.speaking = true; V.spoken = 'Un attimo, sto guardando.'; const fid = ++V.sayId; vState('s', who().nome + ' parla', 'Un attimo, sto guardando…'); speak('Un attimo, sto guardando.', () => { if (fid === V.sayId) { V.speaking = false; bargeOff(); if (V.on && !t.busy) listen(); } }); bargeOn(); } }, 2600) : null;
      let j; try { j = await call(t, { screen, data, messages, voice, done: done ? t.ps(done) : undefined, ...(attach ? { attach } : {}) }, attach ? 100000 : 0); } finally { clearTimeout(fillT); }
      if (um && Array.isArray(j.seen) && j.seen.length) { um.vis = j.seen.map((x, i) => `${i + 1}) ${x.kind === 'video' ? 'video' : 'foto'}: ${x.text}`).join(' | ').slice(0, 3000); save(); }
      const reply = keysOut(t, t.unps(j.reply || ''));
      const acts = (j.actions || []).map(a => t.unpsd(a));
      if (!t.cid) { const a0 = acts.find(a => a.client && t.keys && t.keys.get(a.client)); const id0 = a0 && t.keys.get(a0.client); const c0 = id0 && (C.cl || []).find(c => c.id === id0); if (c0 && !c0.self) { t.cid = c0.id; t.cname = c0.name; } }
      setBusy(t, 0);
      if (reply) push(t, { r: 'a', x: reply });
      let spoken = reply;
      if (acts.length) {
        const need = acts.some(a => needsOk(t, a));
        if (need) { const c = { card: true, acts, more: j.more, step, voice, st: 'wait' }; c.desc = acts.map(a => describe(t, a)); t.msgs.push(c); save(); if (t.id === cur && open) paintMsgs(); notify(t, reply || 'Ho preparato delle modifiche da confermare'); if (V.on && t.id === cur) V.pending = c; }
        else { const res = await execAll(t, acts); t.doneAll = (step && t.doneAll ? t.doneAll + ' · ' : '') + (res.txt || ''); if (j.more && step < MAXSTEP && res.ok) return run(t, { voice, done: res.txt, step: step + 1 });
          // un'azione non riuscita non chiude la richiesta: Dave riceve il motivo e riprova con azioni valide (una volta)
          if (!res.ok && step < MAXSTEP && !t.fixTry) { t.fixTry = 1; t.doneAll = ''; return run(t, { voice, done: res.txt + ' → ERRORE: correggi e porta a termine la richiesta originale con azioni valide (key presenti in DATI, map_extend per allungare una mappa, generate per creare piani). Non ripetere le azioni già fatte.', step: step + 1 }); } if (AUTO() && res.ok && !t.readySaid && /aggiornat|allungat|aggiunt|archiviat|inviato|riscritto|creato per| = /i.test(t.doneAll)) push(t, { r: 's', x: 'Fatto: ' + t.doneAll.slice(0, 600) }); if (!res.ok) push(t, { r: 's', x: res.txt }); notify(t, reply);
          // conferma vocale di dove siamo arrivati, verificata sulla schermata vera dopo le azioni
          if (voice && res.ok && acts.some(a => ['go', 'open_client', 'cal_go', 'cal_new', 'scroll'].includes(a.t) || (a.t === 'ui' && a.do === 'click'))) { const here = sectionName(); const head = here.split('›')[0].trim().toLowerCase(); if (here && !reply.toLowerCase().includes(head)) spoken = (reply ? reply + ' ' : '') + 'Ora sei in ' + here + '.'; } }
      } else notify(t, reply || '');
      if (V.on && t.id === cur && spoken) sayThenListen(spoken); else if (V.on && t.id === cur) listen();
    } catch (e) {
      setBusy(t, 0); push(t, { r: 's', x: 'Non riuscito: ' + (e.message || e) });
      if (V.on && t.id === cur) sayThenListen('Non ci sono riuscito, riprova.');
    }
  }
  // lavoro lungo finito (Davide 20/12: "avvertimi appena è pronto"): messaggio nella chat di Dave, avviso a schermo
  // e notifica del telefono/computer se l'app è in secondo piano
  function ready(t, txt, loud) {
    push(t, { r: 's', x: txt, ready: 1 }); t.readySaid = 1;
    if (!open || t.id !== cur || loud) { t.unread = t.id !== cur || !open; paintFab(); if (open) paintTabs(); toast(who().nome + ': ' + txt.replace(/\s+/g, ' ').slice(0, 140)); }
    try { if (navigator.vibrate) navigator.vibrate(loud ? [120, 80, 120] : 80); } catch (e) {}
    try { if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification(who().nome, { body: txt.slice(0, 200), tag: 'dave-' + t.id, data: { url: '/#dashboard' } })).catch(() => {}); } catch (e) {}
  }
  function notify(t, txt) { if (!open || t.id !== cur) { t.unread = true; paintFab(); if (open) paintTabs(); if (txt) toast(who().nome + ': ' + txt.replace(/\s+/g, ' ').slice(0, 110)); } }

  /* ---------------- conferma e applicazione ---------------- */
  const HARD = /salv|elimin|cancell|rimuov|togli|archiv|invi|pubblic|assegn|paga|esci|logout|svuota|applic|conferm|sostitu|importa|ripristin|disattiv|attiv|crea|aggiungi|nuov/i;
  const NAVL = /apri|vai|vedi|mostra|scheda|dettagli|torna|indietro|precedente|successivo|oggi|giorno|settimana|mese|menu|sezione|elenco|lista/i;
  function needsOk(t, a) {
    if (a.t === 'send_plan') return true; // arriva al cliente: il professionista rilegge il messaggio e conferma, sempre
    if (a.t === 'note_delete') return true; // r304nd: eliminazione definitiva di un commento, conferma sempre anche in autonomia
    if (AUTO()) return a.t === 'msg';
    if (a.t === 'go' || a.t === 'scroll' || a.t === 'open_client' || a.t === 'cal_go' || a.t === 'cal_new') return false; // navigazione pura: subito, senza conferme
    if (a.t === 'ui' && a.do === 'click') { const el = t.refs && t.refs.get(+a.ref); if (!el) return true; const l = labelOf(el) + ' ' + (el.type || '');
      if (HARD.test(l) || el.type === 'submit' || /^(checkbox|radio)$/.test(el.type)) return true;
      if (el.tagName === 'A' || NAVL.test(l) || el.closest('[data-nav],[data-mode],[data-t],[data-k],[data-ev],[data-day],[data-col]')) return false;
      return SENS.test(l); }
    return true;
  }
  const show = v => { const s = typeof v === 'string' ? v : v && typeof v === 'object' && v.name ? v.name : JSON.stringify(v); return s == null ? '–' : s.length > 60 ? s.slice(0, 57) + '…' : s; };
  function getPath(o, p) { return p.split('/').slice(1).reduce((x, k) => x == null ? undefined : x[k.replace(/~1/g, '/').replace(/~0/g, '~')], o); }
  function describe(t, a) {
    const L = esc(a.label || '');
    if (a.t === 'ui') { const el = t.refs && t.refs.get(+a.ref); const n = el ? esc(labelOf(el)) : 'elemento non più visibile'; return a.do === 'set' ? `${L || 'Scrivo'} <span class="d">«${n}» → <ins>${esc(show(a.value))}</ins></span>` : `${L || 'Tocco'} <span class="d">tocco «${n}»</span>`; }
    if (a.t === 'patch') { const R = t.recs && t.recs.get(a.key); const ops = Array.isArray(a.ops) ? a.ops : [];
      return `${L || 'Modifico ' + esc(a.key)}${ops.slice(0, 8).map(o => { const old = R ? getPath(R.view, String(o.path || '')) : undefined; const nm = R && R.view && /^\/items\/\d+/.test(o.path || '') ? (getPath(R.view, String(o.path).split('/').slice(0, 3).join('/')) || {}).name : ''; return `<span class="d">${esc(nm ? nm + ' · ' : '')}${esc(String(o.path || '').replace(/^\//, ''))}: ${o.op === 'remove' ? `<del>${esc(show(old))}</del> tolto` : o.op === 'add' ? `<ins>+ ${esc(show(o.value && o.value.name ? o.value.name : o.value))}</ins>` : `<del>${esc(show(old))}</del> → <ins>${esc(show(o.value))}</ins>`}</span>`; }).join('')}${ops.length > 8 ? `<span class="d">e altre ${ops.length - 8} modifiche</span>` : ''}`; }
    if (a.t === 'meal_bulk') { const ds = Array.isArray(a.days) ? a.days : []; const opts = ds.reduce((n, d) => n + (d.meals || []).reduce((n2, m) => n2 + (m.opts || []).length, 0), 0); const alts = JSON.stringify(ds).split('"alts"').length - 1;
      return `${L || 'Aggiorno il piano alimentare attivo'} <span class="d">di ${esc(nameOfKey(t, a.client))}: ${ds.length} giornate, ${opts} opzioni pasto, alternative incluse senza troncamento (backup prima, verifica conteggi dopo)</span>`; }
    if (a.t === 'new_workout') return `${L || 'Nuovo allenamento'} <span class="d"><ins>+ ${esc(a.name || 'Allenamento')}</ins>${a.copy_of ? ' (copia di ' + esc(((t.recs.get(a.copy_of) || {}).view || {}).name || a.copy_of) + ')' : ''}</span>`;
    if (a.t === 'map_extend') return `${L || 'Allungo la mappa strategica'} <span class="d">fino al <ins>${esc(a.until || '?')}</ins>${Array.isArray(a.phases) && a.phases.length ? ': ' + esc(a.phases.map(p => (p.name || p.nome) + ' ' + (p.weeks || p.settimane || '') + ' sett.').join(', ')) : ''}</span>`;
    if (a.t === 'client_cal_add') return `${L || 'Metto nel calendario del cliente'} <span class="d">${(Array.isArray(a.events) ? a.events : []).slice(0, 8).map(e => '<ins>+ ' + esc(String(e.start || '').replace('T', ' ').slice(5, 16)) + ' ' + esc(e.title || 'Impegno') + '</ins>').join(', ')}</span>`;
    if (a.t === 'archive_workout') return `${L || 'Tolgo un allenamento'} <span class="d"><del>${esc(((t.recs.get(a.key) || {}).view || {}).name || a.key)}</del> (resta nello storico)</span>`;
    if (a.t === 'note_delete') return `${L || 'Elimino un tuo commento'} <span class="d">nota esercizio id ${esc(a.id)}: eliminazione definitiva, solo se il mittente sei tu</span>`;
    if (a.t === 'generate') return `${L || 'Creo ' + ({ meal: 'il piano alimentare', workout: 'il programma di allenamento', supp: 'il protocollo di integrazione' }[a.kind] || 'il piano')} <span class="d">per ${esc(nameOfKey(t, a.client))}: «${esc(String(a.request || '').slice(0, 160))}»</span>`;
    if (a.t === 'send_plan') { const ks = (Array.isArray(a.bozze) ? a.bozze : [a.bozza]).filter(Boolean); const nm = ks.map(k => { const x = t.drafts && t.drafts.get(String(k)); return !x ? 'bozza non trovata' : x.kind === 'wk' ? '🏋️ ' + (window.PNAME ? PNAME.wk(x.ws) : 'programma di allenamento') : (x.kind === 'meal' ? '🍽️ ' : '💊 ') + (x.d.name || (x.d.plan || {}).name || (x.kind === 'meal' ? 'Piano alimentare' : 'Integrazione')); }).join(' + ');
      return `${L || 'Invio al cliente'} <span class="d">a ${esc(nameOfKey(t, a.client))}: ${esc(nm)}${ks.some(k => ((t.drafts && t.drafts.get(String(k))) || {}).kind === 'wk') && a.archivia !== false ? ' · i programmi precedenti vanno in archivio' : ''}</span><span class="d spT">«${esc(String(a.text || '').slice(0, 1500))}»</span>`; }
    if (a.t === 'msg') return `${L || 'Messaggio in chat'} <span class="d">a ${esc(nameOfKey(t, a.client))}: «${esc(String(a.text || '').slice(0, 160))}»</span>`;
    if (a.t === 'flow') return `${L || 'Riscrivo il flusso aperto'} <span class="d">${(a.steps || []).length} passi: poi premi Salva nell'editor</span>`;
    if (a.t === 'go') return `${L || 'Apro'} <span class="d">${esc(SECT[a.section] || a.section)}</span>`;
    if (a.t === 'scroll') { const el = t.refs && t.refs.get(+a.ref); return `${L || 'Ti mostro'} <span class="d">«${esc(el ? labelOf(el) : 'elemento')}»</span>`; }
    if (a.t === 'open_client') return `${L || 'Apro la scheda di'} <span class="d">${esc(nameOfKey(t, a.client))}</span>`;
    if (a.t === 'cal_go') return `${L || 'Calendario'} <span class="d">${esc(a.date || 'oggi')}${a.mode ? ' · ' + esc(a.mode) : ''}</span>`;
    if (a.t === 'cal_new') return `${L || 'Nuovo evento'} <span class="d">apro l'editor${a.at ? ' per ' + esc(a.at) : ''}: salvi tu</span>`;
    return esc(a.label || a.t);
  }
  // nel testo per il professionista niente chiavi interne (c0, c12) né soprannomi: solo i nomi veri
  const keysOut = (t, x) => String(x || '').replace(/(il tuo |la tua )?clon[ei]\s*\((c\d+)\)/gi, (m, p, k) => nameOfKey(t, k)).replace(/\s*\((c\d+)\)/g, (m, k) => t.keys && t.keys.has(k) ? '' : m).replace(/\b(c\d{1,3})\b/g, (m, k) => t.keys && t.keys.has(k) ? nameOfKey(t, k) : m);
  const nameOfKey = (t, k) => { const id = t.keys && t.keys.get(k); return ((C.cl || []).find(c => c.id === id) || {}).name || k; };
  function cardEl(t, c) {
    const d = document.createElement('div'); d.className = 'asCard' + (c.st !== 'wait' ? ' done' : '');
    d.innerHTML = `<b>${c.st === 'wait' ? 'Confermi queste modifiche?' : c.st === 'ok' ? 'Applicate' : c.st === 'no' ? 'Annullate' : 'Modifiche'}</b>${c.acts ? `<ol>${(c.desc || c.acts.map(a => describe(t, a))).map(h => `<li>${h}</li>`).join('')}</ol>` : ''}${c.st === 'wait' ? '<div class="r"><button type="button" class="no">Annulla</button><button type="button" class="ok">Applica</button></div>' : ''}${c.res ? `<div class="res${c.err ? ' err' : ''}">${esc(c.res)}</div>` : ''}`;
    if (c.st === 'wait' && c.acts) { const li = d.querySelectorAll('ol>li'); c.acts.forEach((a, i) => { if (a.t !== 'send_plan' || !li[i]) return; const q = li[i].querySelector('.spT'); if (q) q.remove();
      const ta = document.createElement('textarea'); ta.className = 'asSp'; ta.value = String(a.text || ''); ta.setAttribute('aria-label', 'Messaggio per il cliente (puoi modificarlo)'); ta.oninput = () => { a.text = ta.value; save(); }; li[i].appendChild(ta); }); }
    if (c.st === 'wait') { d.querySelector('.ok').onclick = () => decide(t, c, true); d.querySelector('.no').onclick = () => decide(t, c, false); }
    return d;
  }
  async function decide(t, c, yes) {
    if (c.st !== 'wait') return; V.pending = null;
    if (!yes) { c.st = 'no'; save(); paintMsgs(); if (V.on) sayThenListen('Va bene, lascio tutto com\'era.'); return; }
    if (c.acts && c.acts.some(a => a.t === 'send_plan')) c.desc = c.acts.map(a => describe(t, a)); // il messaggio come l'ha lasciato il professionista
    c.st = 'run'; c.res = 'Applico…'; paintMsgs();
    const r = await execAll(t, c.acts); c.st = r.ok ? 'ok' : 'err'; c.res = r.txt; c.err = !r.ok; delete c.acts_live; save(); if (t.id === cur && open) paintMsgs();
    if (r.ok && c.more && (c.step || 0) < MAXSTEP) return run(t, { voice: c.voice, done: r.txt, step: (c.step || 0) + 1 });
    if (V.on) sayThenListen(r.ok ? 'Fatto.' : 'Qualcosa non è andato: ' + r.txt);
    if (!r.ok && /schermata è cambiata/.test(r.txt)) push(t, { r: 's', x: 'Riscrivimi la richiesta e la rifaccio sulla schermata attuale.' });
  }
  function setVal(el, v) {
    if (el.tagName === 'SELECT') { const s = String(v).toLowerCase().trim(); const o = [...el.options].find(o => o.value === String(v)) || [...el.options].find(o => o.text.trim().toLowerCase() === s) || [...el.options].find(o => o.text.toLowerCase().includes(s)); if (!o) throw new Error(`opzione «${v}» non trovata`); el.value = o.value; }
    else if (el.type === 'checkbox' || el.type === 'radio') { const want = v === true || /^(1|true|sì|si|on|spunta)/i.test(String(v)); if (el.checked !== want) el.click(); return; }
    else if (el.isContentEditable) el.textContent = String(v);
    else { const P = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(P, 'value').set.call(el, String(v)); }
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function applyOps(obj, ops) {
    const o = JSON.parse(JSON.stringify(obj));
    for (const op of ops || []) {
      const parts = String(op.path || '').split('/').slice(1).map(k => k.replace(/~1/g, '/').replace(/~0/g, '~')); if (!parts.length) throw new Error('percorso vuoto');
      const last = parts.pop(); let x = o; for (const k of parts) { if (x[k] == null) x[k] = /^\d+$/.test(last) ? [] : {}; x = x[k]; }
      if (Array.isArray(x)) { const i = last === '-' ? x.length : +last; if (isNaN(i)) throw new Error('indice non valido ' + op.path);
        if (op.op === 'remove') { if (i >= x.length) throw new Error('elemento inesistente ' + op.path); x.splice(i, 1); } else if (op.op === 'add') x.splice(Math.min(i, x.length), 0, op.value); else { if (i >= x.length) throw new Error('elemento inesistente ' + op.path); x[i] = op.value; } }
      else { if (op.op === 'remove') delete x[last]; else x[last] = op.value; }
    }
    return o;
  }
  async function exId(name) {
    const { sb, me } = dc(); const EX = await exLib(); const n = String(name || '').trim(); if (!n) return null; const l = n.toLowerCase();
    const f = EX.find(e => e.name.toLowerCase() === l) || EX.find(e => e.name.toLowerCase().startsWith(l)) || EX.find(e => l.length > 4 && e.name.toLowerCase().includes(l));
    // profilo "solo esercizi con video": la variante con video al posto di quello senza, e nessun doppione nuovo se ce n'è già una simile
    const V = window.EXVID && EXVID.on() ? EXVID : null;
    if (V && !V.keep({ name: n }) && !(f && V.has(f))) { const a = (f && V.alt(f, EX)) || V.byName(n, EX); if (a) return +a.id; }
    if (f) return +f.id;
    const r = await sb.from('exercises').insert({ pro_id: me.id, name: n.slice(0, 120) }).select('id,name').single(); if (r.error) throw new Error('esercizio «' + n + '» non creato: ' + r.error.message);
    EX.push(r.data); return +r.data.id;
  }
  async function toItems(list, weeks, origItems) {
    const out = [];
    for (const v of list || []) {
      const base = (origItems || []).find(i => v.ex != null && +i.ex === +v.ex && (!v.name || true)) || {};
      let ex = v.ex != null ? +v.ex : null; const EX = await exLib();
      if (v.name && (!ex || exName(EX, ex).toLowerCase() !== String(v.name).toLowerCase())) ex = await exId(v.name);
      const it = { ...base, ex, sets: +v.sets || +base.sets || 3, reps: String(v.reps ?? base.reps ?? '10'), rest: v.rest != null ? +v.rest || 0 : (base.rest ?? 90), load: v.load ?? base.load ?? '', rpe: v.rpe ?? base.rpe ?? '', note: v.note ?? base.note ?? '' };
      if (v.pct != null) it.pct = v.pct;
      const W = Math.max(1, +weeks || 1);
      if (W > 1) { // microcicli: tengo i valori originali e segno "a mano" solo quelli cambiati dall'AI
        const BW = Array.isArray(base.weeks) ? base.weeks : [], VW = Array.isArray(v.weeks) ? v.weeks : [], F = ['sets', 'reps', 'load', 'rpe', 'pct', 'rest', 'deload', 'note'];
        const wk = [];
        for (let k = 0; k < W; k++) { const b0 = BW[k], z = VW[k] || (VW.length ? null : null);
          if (b0 && !z) { wk.push({ ...b0 }); continue; }
          const src = z || VW[VW.length - 1] || wk[k - 1] || { sets: it.sets, reps: it.reps, load: it.load, rpe: it.rpe };
          const o = { ...(b0 || { sets: it.sets, reps: it.reps, load: '', rpe: '', rest: '', deload: false }) }; let ch = !b0;
          F.forEach(f => { if (src[f] !== undefined && String(src[f]) !== String(o[f] ?? '')) { o[f] = f === 'sets' ? +src[f] || 1 : f === 'deload' ? !!src[f] : f === 'reps' || f === 'note' ? String(src[f]) : src[f] === '' ? '' : +src[f]; ch = true; } });
          if (ch) o.man = true; wk.push(o); }
        it.weeks = wk; } else it.weeks = null;
      out.push(it);
    }
    if (window.BLK && (list || []).some(v => v && 'block' in v)) BLK.named(out, list.map(v => String(v.block || '')));
    return out;
  }
  /* ---- record tolleranti e mappe (19/12): una key sbagliata non deve fermare Dave ---- */
  const MAPRX = /\bmapp\w*|\broad\s?map|\bstrateg\w*|\bfas[ei]\b|\bmacrocicl\w*/i;
  const DAY = 864e5, iso = d => new Date(d).toISOString().slice(0, 10);
  const TRS0 = ['ana', 'hyp', 'man', 'acc', 'int', 'real', 'test', 'base'];
  function mapSummary(D) { const st = D.start || (D.I && D.I.start); const P = D.phases || []; const at = w => st ? iso(Date.parse(st) + w * 7 * DAY) : undefined;
    return { inizio: st, fine: D.end || at(D.weeks || (P.length ? P[P.length - 1].w1 : 0)), settimane: D.weeks || (P.length ? P[P.length - 1].w1 : 0), fasi: P.map((p, i) => ({ i, nome: p.name, sett: (p.w1 || 0) - (p.w0 || 0), dal: at(p.w0 || 0), al: at(p.w1 || 0) })) }; }
  // trova il record di una patch anche se il modello usa la key del cliente (c10), "mappa:c10" o un record non caricato: lo legge dal database
  async function recFor(t, a) {
    const key = String(a.key || '').trim(); let R = t.recs && t.recs.get(key); if (R) return R;
    const { sb, me } = dc(); const paths = (a.ops || []).map(o => String(o.path || '')).join(' ');
    const mw = key.match(/^w(\d+)$/); if (mw) { const r = await sb.from('workouts').select('id,name,note,weeks,start_date,items,pos,archived,cycle').eq('id', +mw[1]).eq('pro_id', me.id).maybeSingle(); if (r.data) { R = { table: 'workouts', id: r.data.id, view: { key, name: r.data.name, note: r.data.note || '', weeks: r.data.weeks || 1, start_date: r.data.start_date, items: r.data.items || [] }, orig: r.data }; t.recs.set(key, R); return R; } return null; }
    const m = key.match(/^(?:([a-zà-ù_]+)\s*[:_\-]\s*)?(c\d+)$/i); const cid = m ? t.keys.get(m[2]) : /map|strateg|meal|pian|alim|nutri|supp|integr/i.test(key) ? (t.pc && t.pc.id) : null; if (!cid) return null;
    const pre = (m && m[1] || key).toLowerCase(), ask = String((t.msgs.filter(x => x.r === 'u').slice(-1)[0] || {}).x || '');
    const kind = /map|strateg/.test(pre) || /^\/(data|phases)\b/.test(paths) ? 'map' : /supp|integr/.test(pre) ? 'supp' : /meal|pian|alim|nutri/.test(pre) ? 'meal' : /\/plan\b/.test(paths) ? (/integr|supplem/i.test(ask) ? 'supp' : 'meal') : MAPRX.test(ask) ? 'map' : /integr|supplem/i.test(ask) ? 'supp' : /aliment|dieta|pasti|calori|macro/i.test(ask) ? 'meal' : '';
    const TB = { map: ['maps', 'data'], meal: ['meal_plans', 'plan'], supp: ['supp_plans', 'plan'] }[kind]; if (!TB) return null;
    R = [...t.recs.values()].find(x => x.table === TB[0] && x.client_id === cid);
    if (!R) { const r = await sb.from(TB[0]).select(TB[1]).eq('client_id', cid).maybeSingle(); if (!r.data || r.data[TB[1]] == null) return null; R = { table: TB[0], client_id: cid, view: { key, [TB[1]]: r.data[TB[1]] } }; }
    t.recs.set(key, R); return R;
  }
  // il path parte dai campi del record: "/phases/3/name" su una mappa diventa "/data/phases/3/name"
  function fixOps(R, ops) { const col = R.table === 'maps' ? 'data' : R.table === 'workouts' ? '' : 'plan'; if (!col) return ops || [];
    return (ops || []).map(o => { const p = String(o.path || ''); return p === '/' + col || p.startsWith('/' + col + '/') ? o : Object.assign({}, o, { path: '/' + col + (p.startsWith('/') ? p : '/' + p) }); }); }
  function parseDay(v) { const s = String(v || '').trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return Date.UTC(+m[1], m[2] - 1, +m[3]);
    m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/); if (m) return Date.UTC(+m[3], m[2] - 1, +m[1]);
    const MS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']; m = s.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/); if (m) { const k = MS.findIndex(x => m[2].startsWith(x)); if (k >= 0) return Date.UTC(+m[3], k, +m[1]); } return NaN; }
  const TRN = { acc: 'Accumulo', int: 'Intensificazione', real: 'Realizzazione', test: 'Scarico e verifica' };
  const TROB = { acc: 'Costruire volume di lavoro: più serie allenanti sui gruppi prioritari, carichi moderati.', int: 'Alzare l\'intensità: carichi più alti, volume che scende, tecnica sotto controllo.', real: 'Esprimere quanto costruito: carichi vicini al massimo, pochi esercizi chiave.', test: 'Scaricare e verificare: misure, test e check-in per decidere la fase successiva.', base: 'Consolidare tecnica e abitudini.', hyp: 'Crescita muscolare: volume alto e progressione dei carichi.', man: 'Mantenere i risultati con un carico di lavoro sostenibile.', ana: 'Raccolta dati e valutazione.' };
  // nucleo puro (testabile): aggiunge in coda le fasi indicate o un ciclo accumulo → intensificazione → realizzazione → scarico fino alla data;
  // non tocca le fasi esistenti né i testi scritti a mano (data.ed)
  function mapExtendData(D0, until0, phases) {
    const D = JSON.parse(JSON.stringify(D0)); if (!D || !Array.isArray(D.phases) || !D.phases.length) throw new Error('questo cliente non ha ancora una mappa: creala da Mappe strategiche');
    const st = Date.parse(D.start || (D.I && D.I.start) || ''); if (isNaN(st)) throw new Error('la mappa non ha una data di inizio');
    const until = parseDay(until0); if (isNaN(until)) throw new Error('data finale non valida (' + until0 + ')');
    const P = D.phases, cur = Math.max(+D.weeks || 0, ...P.map(p => +p.w1 || 0)), tot = Math.round((until - st) / (7 * DAY));
    if (tot <= cur) return { D: null, end: iso(st + cur * 7 * DAY), plan: [], add: 0 };
    const add = tot - cur; const plan = (Array.isArray(phases) ? phases : []).map(p => ({ name: String(p.name || p.nome || '').trim().slice(0, 80), weeks: Math.max(1, Math.round(+p.weeks || +p.settimane || 4)), tr: TRS0.includes(p.tr) ? p.tr : '', ob: String(p.obiettivo || p.ob || p.notes || '').slice(0, 400) })).filter(p => p.name);
    // fasi indicate più corte della data (es. 26 settimane su 52): il resto prosegue col ciclo standard dopo l'ultima indicata, mai una fase allungata a dismisura
    const cyc = [['acc', 4], ['int', 4], ['real', 3], ['test', 1]], trOf = p => p.tr || (/accum/i.test(p.name) ? 'acc' : /intens/i.test(p.name) ? 'int' : /realiz|picco/i.test(p.name) ? 'real' : /scaric|verific|test/i.test(p.name) ? 'test' : '');
    { let left = add - plan.reduce((x, p) => x + p.weeks, 0), i = Math.max(0, cyc.findIndex(c => c[0] === (plan.length ? trOf(plan[plan.length - 1]) : (D.phases[D.phases.length - 1] || {}).tr)) + 1); while (left > 0) { const [tr, w] = cyc[i % 4]; plan.push({ name: TRN[tr], weeks: Math.min(w, left), tr, ob: '' }); left -= w; i++; } }
    let sum = plan.reduce((x, p) => x + p.weeks, 0); while (sum > add && plan.length) { const l = plan[plan.length - 1]; const cut = Math.min(l.weeks - 1, sum - add); if (cut > 0) { l.weeks -= cut; sum -= cut; } else { plan.pop(); sum -= l.weeks; } }
    if (sum < add) plan[plan.length - 1].weeks += add - sum;
    const last = P[P.length - 1]; let w0 = cur;
    plan.forEach(p => { const tr = p.tr || (/accum/i.test(p.name) ? 'acc' : /intens/i.test(p.name) ? 'int' : /realiz|picco/i.test(p.name) ? 'real' : /scaric|verific|test/i.test(p.name) ? 'test' : /ipertrof|massa/i.test(p.name) ? 'hyp' : /manten/i.test(p.name) ? 'man' : 'acc'); p.tr = tr;
      const N = JSON.parse(JSON.stringify(last)); delete N.coachNotes; delete N.cp; delete N.prog; N.n = P.length + 1; N.name = p.name; N.w0 = w0; N.w1 = w0 + p.weeks; N.tr = tr; N.fut = true;
      N.lab = Object.assign({}, N.lab, { all: p.name }); N.fr = N.fr || {}; N.fr.all = Object.assign({}, N.fr.all, { ob: p.ob || TROB[tr] || TROB.acc, st: 'Struttura prevista: la scheda definitiva la imposto a ridosso della fase, sui dati reali.', pr: 'Previsione: si conferma o si modifica alla verifica del blocco precedente.' });
      P.push(N); w0 = N.w1; });
    D.weeks = w0; D.end = iso(st + w0 * 7 * DAY);
    return { D, end: D.end, plan, add };
  }
  async function mapExtend(t, a) {
    const { sb, me } = dc(); const cid = t.keys.get(a.client) || (t.pc && t.pc.id); if (!cid) throw new Error('cliente non indicato');
    const r = await sb.from('maps').select('data').eq('client_id', cid).maybeSingle(); if (r.error) throw new Error(r.error.message);
    const before = r.data && r.data.data; const x = mapExtendData(before, a.until, a.phases);
    const nm = nameOfKey(t, a.client) || ((C.cl || []).find(c => c.id === cid) || {}).name || 'il cliente';
    if (!x.D) return 'la mappa di ' + nm + ' arriva già al ' + x.end.split('-').reverse().join('/') + ': nessuna fase aggiunta';
    const ver = (m, reason) => sb.from('map_versions').insert({ client_id: cid, pro_id: me.id, by_kind: 'ai', reason, sources: [], data: m }).then(() => {}, () => {});
    await ver(before, 'Prima di: mappa allungata da Dave');
    const u = await sb.from('maps').update({ data: x.D, updated_at: new Date().toISOString() }).eq('client_id', cid).select('client_id').single(); if (u.error) throw new Error(u.error.message);
    await ver(x.D, 'Mappa allungata fino al ' + x.end);
    sb.from('map_ai_log').insert({ client_id: cid, pro_id: me.id, kind: 'modifica', summary: 'Dave ha aggiunto ' + x.plan.length + ' fasi (' + x.add + ' settimane) fino al ' + x.end + ': ' + x.plan.map(p => p.name + ' ' + p.weeks + ' sett.').join(', '), sources: [], provider: 'dave', model: '' }).then(() => {}, () => {});
    try { if (window.MAPAPI && MAPAPI.get && MAPAPI.set) { const g = MAPAPI.get(); if (g && g.start === x.D.start && (g.phases || []).length === before.phases.length) { MAPAPI.set(x.D, true); dispatchEvent(new Event('dc-map')); } } } catch (e) {}
    return 'mappa di ' + nm + ' allungata fino al ' + x.end.split('-').reverse().join('/') + ': ' + x.plan.map(p => p.name + ' (' + p.weeks + ' sett.)').join(', ') + ' (la versione precedente è nello storico della mappa)';
  }

  /* ---- meal_bulk (23/12, caso Mirko): modifica REALE del piano alimentare ATTIVO esistente ----
     Varianti colazione (opts), alternative per alimento (alts, nessun limite 8), nomi e note, in blocco.
     Backup bozza prima, validazione conteggi attesi, rilettura DB: successo solo se i conteggi tornano. */
  function mealCounts(P) { const days = (P && P.days) || [{ meals: (P && P.meals) || [] }];
    const altN = f => (f.alts || []).reduce((n, x) => n + 1 + altN(x), 0);
    return days.map(d => ({ pasti: (d.meals || []).length,
      opzioni: (d.meals || []).reduce((n, m) => n + (m.opts || []).length, 0),
      alimenti: (d.meals || []).reduce((n, m) => n + (m.foods || []).length, 0),
      alternative: (d.meals || []).reduce((n, m) => n + (m.foods || []).reduce((n2, f) => n2 + altN(f), 0) + (m.opts || []).reduce((n2, o) => n2 + (o.foods || []).reduce((n3, f) => n3 + altN(f), 0), 0), 0) })); }
  function normFood(f) { if (typeof f === 'string') f = { name: f };
    if (!f || !(f.name || f.n)) throw new Error('alimento senza nome in meal_bulk');
    const o = Object.assign({}, f); o.name = String(f.name || f.n).trim(); delete o.n; delete o.opts;
    if (f.g != null) o.g = +f.g; if (!(o.g > 0) && !(+o.q > 0)) throw new Error('grammi mancanti per ' + o.name);
    const alts = [].concat(f.alts || [], f.alternative || [], f.alternatives || []);
    if (alts.length) o.alts = alts.map(normFood); else delete o.alts; delete o.alternative; delete o.alternatives; return o; }
  function flatOpts(list, out) { out = out || [];
    for (const o of (list || [])) { if (!o) continue;
      const foods = [].concat(o.foods || [], o.alimenti || []);
      if (foods.length) out.push({ n: String(o.n || o.nome || o.name || 'Opzione'), foods: foods.map(normFood) });
      flatOpts(o.opts || o.opzioni || o.varianti, out);
      for (const f of foods) flatOpts(f.opts || f.opzioni, out); }
    return out; }
  async function mealBulk(t, a) {
    const { sb, me } = dc(); const cid = t.keys.get(a.client) || (t.pc && t.pc.id); if (!cid) throw new Error('cliente non indicato');
    const daysIn = Array.isArray(a.days) ? a.days : []; if (!daysIn.length) throw new Error('meal_bulk senza giornate: nessuna modifica');
    const expIn = a.expect || a.attesi || null;
    if (!expIn || !(+expIn.days > 0)) throw new Error('meal_bulk senza expect.days: rifiuto, conteggi attesi obbligatori (days, opzioniPerGiorno, alternativeGiorno1)');
    const r = await sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle();
    if (r.error) throw new Error(r.error.message); if (!r.data || !r.data.plan) throw new Error('questo cliente non ha un piano alimentare attivo da modificare');
    const before = JSON.parse(JSON.stringify(r.data.plan)), P = JSON.parse(JSON.stringify(r.data.plan));
    if (!Array.isArray(P.days) || !P.days.length) P.days = [{ n: 'Giornata tipo', meals: P.meals || [] }];
    if (P.days.length !== +expIn.days) throw new Error('giornate piano ' + P.days.length + ' diverse da expect.days ' + expIn.days + ': nessuna modifica');
    const seenDay = new Set();
    for (const dIn of daysIn) {
      const di = dIn.day != null ? +dIn.day : P.days.findIndex(d => String(d.n || '').toLowerCase() === String(dIn.nome || dIn.name || '').toLowerCase());
      if (!(di >= 0 && P.days[di])) throw new Error('giornata non trovata in meal_bulk: ' + (dIn.day != null ? dIn.day : dIn.nome));
      if (seenDay.has(di)) throw new Error('giornata duplicata nel payload meal_bulk: ' + di + ' (sovrascriverebbe la precedente): nessuna modifica');
      seenDay.add(di);
      const day = P.days[di]; if (dIn.nome || dIn.name) day.n = String(dIn.nome || dIn.name);
      const seenMeal = new Set();
      for (const mIn of (dIn.meals || [])) {
        const mi = mIn.meal != null ? +mIn.meal : (day.meals || []).findIndex(m => String(m.n || m.name || '').toLowerCase() === String(mIn.nome || mIn.name || '').toLowerCase());
        if (!(mi >= 0 && day.meals[mi])) throw new Error('pasto non trovato in meal_bulk (giornata ' + di + '): ' + (mIn.meal != null ? mIn.meal : mIn.nome));
        if (seenMeal.has(mi)) throw new Error('pasto duplicato nel payload meal_bulk giornata ' + di + ' pasto ' + mi + ': nessuna modifica');
        seenMeal.add(mi);
        const meal = day.meals[mi];
        if (mIn.nome || mIn.name) meal.n = String(mIn.nome || mIn.name);
        if (mIn.note != null) meal.note = String(mIn.note);
        if (Array.isArray(mIn.foods)) meal.foods = mIn.foods.map(normFood);
        const rawOpts = mIn.opts || mIn.opzioni || mIn.varianti;
        if (Array.isArray(rawOpts)) { meal.opts = flatOpts(rawOpts);
          const names = meal.opts.map(o => o.n.toLowerCase());
          if (new Set(names).size !== names.length) throw new Error('opzioni duplicate giornata ' + di + ' pasto ' + mi + ': ' + meal.opts.map(o => o.n).join(', '));
          for (const o of meal.opts) if (!o.foods.length) throw new Error('opzione senza alimenti: ' + o.n); }
      }
    }
    if (seenDay.size !== +expIn.days) throw new Error('payload copre ' + seenDay.size + ' giornate su ' + expIn.days + ' attese: nessuna modifica');
    const counts = mealCounts(P);
    const totOpts = counts.reduce((n, d) => n + d.opzioni, 0);
    if (expIn.opzioniTotale != null && totOpts !== +expIn.opzioniTotale) throw new Error('opzioni totali ' + totOpts + ' diverse da attese ' + expIn.opzioniTotale + ': nessuna modifica');
    if (expIn.opzioniPerGiorno != null) counts.forEach((d, i) => { if (d.opzioni !== +expIn.opzioniPerGiorno) throw new Error('opzioni giornata ' + i + ': ' + d.opzioni + ' diverse da attese ' + expIn.opzioniPerGiorno + ': nessuna modifica'); });
    if (expIn.alternativeGiorno1 != null && counts[0].alternative !== +expIn.alternativeGiorno1) throw new Error('alternative giorno 1: ' + counts[0].alternative + ' diverse da attese ' + expIn.alternativeGiorno1 + ': nessuna modifica');
    if (Array.isArray(expIn.nomiOpzioni)) { const got = P.days.map(d => (d.meals || []).flatMap(m => (m.opts || []).map(o => o.n)));
      got.forEach((names, i) => { if (JSON.stringify(names) !== JSON.stringify(expIn.nomiOpzioni)) throw new Error('nomi opzioni giornata ' + i + ' diversi dagli attesi: ' + names.join(' | ')); }); }
    if (window.PSTATE && PSTATE.saveDraft) await PSTATE.saveDraft('meal', cid, Object.assign({}, before, { name: 'Backup prima di meal_bulk ' + new Date().toISOString().slice(0, 16).replace('T', ' ') }), { by: 'ai' });
    try { if (window.GHIST) GHIST.recordPlan(sb, 'meal_plans', cid, me.id, before, before, 'Backup prima di modifica piano attivo (Dave)'); } catch (e) {}
    const u = await sb.from('meal_plans').update({ plan: P, updated_at: new Date().toISOString() }).eq('client_id', cid).select('client_id').single();
    if (u.error) throw new Error(u.error.message);
    const back = await sb.from('meal_plans').select('plan').eq('client_id', cid).maybeSingle();
    const got = back && back.data ? mealCounts(back.data.plan) : null;
    if (!got || JSON.stringify(got) !== JSON.stringify(counts)) {
      await sb.from('meal_plans').update({ plan: before, updated_at: new Date().toISOString() }).eq('client_id', cid);
      throw new Error('conteggi dopo salvataggio diversi dagli attesi, piano originale ripristinato: attesi ' + JSON.stringify(counts) + ' letti ' + JSON.stringify(got)); }
    const tot = k => got.reduce((n, d) => n + d[k], 0);
    return 'piano alimentare attivo di ' + nameOfKey(t, a.client) + ' aggiornato e verificato nel database: ' + got.length + ' giornate, ' + tot('pasti') + ' pasti, ' + tot('opzioni') + ' opzioni pasto, ' + tot('alimenti') + ' alimenti principali, ' + tot('alternative') + ' alternative (backup bozza salvato prima)';
  }

  /* ---- note_delete (r304nd): elimina UN singolo commento proprio nelle note esercizio, mirato per ID.
     Verifica sender prima (rifiuta i commenti del cliente), delete per id+sender (policy RLS sender=auth.uid()),
     rilettura dopo: dichiara fatto solo se la riga non c'è più. ---- */
  async function noteDelete(t, a) {
    const { sb, me } = dc(); const id = +a.id;
    if (!Number.isInteger(id) || id <= 0) throw new Error('note_delete senza id valido: nessuna eliminazione');
    const r0 = await sb.from('exercise_notes').select('id,client_id,pro_id,exercise_id,sender,body,file_name,created_at').eq('id', id).maybeSingle();
    if (r0.error) throw new Error(r0.error.message);
    if (!r0.data) throw new Error('commento id ' + id + ' non trovato (già eliminato?): nessuna eliminazione');
    if (r0.data.sender !== me.id) throw new Error('commento id ' + id + ' non è tuo (mittente diverso): non lo elimino');
    const del = await sb.from('exercise_notes').delete().eq('id', id).eq('sender', me.id).select('id');
    if (del.error) throw new Error(del.error.message);
    if (!Array.isArray(del.data) || !del.data.length) throw new Error('commento id ' + id + ' non eliminato dal database: nessuna riga rimossa');
    const back = await sb.from('exercise_notes').select('id').eq('id', id).maybeSingle();
    if (back.error) throw new Error(back.error.message);
    if (back.data) throw new Error('commento id ' + id + ' risulta ancora presente dopo la delete: non dichiaro fatto');
    try { dispatchEvent(new CustomEvent('dc-note-delete', { detail: { id } })); } catch (e) {}
    const txt = String(r0.data.body || r0.data.file_name || '').slice(0, 80);
    return 'eliminato il tuo commento id ' + id + (txt ? ' «' + txt + '»' : '') + ' dalle note esercizio, verificato nel database (riga assente alla rilettura)';
  }

  async function execAll(t, acts) {
    const { sb, me } = dc(); const done = []; let db = false;
    // piani da generare: partono tutti insieme (piano alimentare, allenamento e integrazione in parallelo), poi si raccolgono in ordine
    const KN0 = { meal: 'il piano alimentare', workout: 'il programma di allenamento', supp: 'il protocollo di integrazione' };
    const gens = acts.filter(a => a.t === 'generate' && t.keys && t.keys.get(a.client) && window.COACHGEN && COACHGEN.make);
    // "invia tutto a Mario": il piano va al cliente con l'avviso dell'app (anche se il modello dimentica send)
    // "invia": vale il messaggio che lo dice. Detto prima (es. "crea tutto per Luca e inviaglielo" poi "fai tutto") vale solo per il cliente nominato in quel messaggio
    const SRX = /\b(invia\w*|mand[ai]\w*|assegna\w*|avvis\w*|condividi\w*)\b/i;
    // "avvisami/avvertimi quando è pronto" è per il professionista, non un invio al cliente (20/12)
    const SELF = /\b(avvis(ami|armi)|avverti(mi|rmi)|fammi sapere|dimmi quando|notificami)\b/gi;
    const recentU = t.msgs.filter(m => m.r === 'u').slice(-3).map(m => String(m.x || '').toLowerCase().replace(SELF, ' ')), lastU = recentU[recentU.length - 1] || '';
    // BOZZA (incidente 17/12): se il professionista chiede una bozza o dice senza/non inviare-assegnare-avvisare,
    // mai invio: le parole invio/avviso dentro una negazione non sono un ordine di invio. Nel dubbio: bozza.
    const NOSEND = /\bbozz\w*\b|\bsenza\b[^.]{0,40}\b(invi\w*|assegn\w*|avvis\w*|messagg\w*)|\bnon\b[^.]{0,30}\b(invi\w*|assegn\w*|avvis\w*|mand\w*)|\bniente\b[^.]{0,30}\b(invi\w*|assegn\w*|avvis\w*)/i;
    const noSend = NOSEND.test(lastU) || gens.some(a => NOSEND.test(String(a.request || '') + ' ' + String(a.label || '')));
    // «bozza» nella richiesta NON annulla un send_plan esplicito confermato nella carta: noSend vale solo per generate/new_workout
    gens.forEach(a => { const kk = KN0[a.kind] ? a.kind : 'meal'; const fn = String(nameOfKey(t, a.client) || '').split(/\s+/)[0].toLowerCase(); a.__send = !noSend && !!((fn.length > 2 && recentU.some(m => SRX.test(m) && !NOSEND.test(m) && m.includes(fn))) || (SRX.test(lastU) && (a.send || /client[ei]|a lui|a lei/i.test(lastU)))); a.__blocks = kk === 'workout' && Array.isArray(a.blocks) ? a.blocks : null; }); // sequenziale
    if (gens.length) setBusy(t, 1, gens.length > 1 ? `Preparo ${gens.length} piani in sequenza…` : 'Preparo ' + (KN0[gens[0].kind] || 'il piano') + '…');
    try {
      for (const a of acts) {
        if (a.t === 'go') { const k = String(a.section || '').replace(/^#/, ''); if (k) { location.hash = k; await sleep(700);
          const v = document.querySelector('.view.on'); if (!v || v.id !== 'v-' + k) { location.hash = k; await sleep(700); } } // verifica visiva: riprovo una volta se non siamo arrivati
          done.push('aperta ' + (SECT[k] || k)); continue; }
        if (a.t === 'scroll') { const el = t.refs && t.refs.get(+a.ref); if (!el || !el.isConnected) throw new Error('la schermata è cambiata: elemento non più visibile');
          el.scrollIntoView({ block: 'center', behavior: 'smooth' }); const old = el.style.outline; el.style.outline = '3px solid var(--blu,#1572e8)'; el.style.outlineOffset = '2px'; setTimeout(() => { el.style.outline = old; el.style.outlineOffset = ''; }, 1800);
          done.push('mostrato «' + labelOf(el) + '»'); await sleep(400); continue; }
        if (a.t === 'open_client') { const nm = nameOfKey(t, a.client); location.hash = 'clienti'; await sleep(900);
          let hit = null; // l'elenco clienti arriva dal database: aspetto fino a 5 secondi che compaia il nome
          for (let i = 0; i < 10 && !hit; i++) { const v = document.querySelector('.view.on');
            if (v) { const cands = [...v.querySelectorAll('button,a,[role=button],[data-k],li,tr')].filter(x => visible(x) && x.innerText && x.innerText.toLowerCase().includes(nm.toLowerCase())); cands.sort((x, y) => x.innerText.length - y.innerText.length); hit = cands[0]; }
            if (!hit) await sleep(500); }
          if (!hit) throw new Error('non trovo «' + nm + '» nell\'elenco clienti');
          hit.scrollIntoView({ block: 'center' }); hit.click(); await sleep(700); done.push('scheda di ' + nm); continue; }
        if (a.t === 'cal_go') { location.hash = 'agenda'; await sleep(800); if (!window.CALVIEW) throw new Error('calendario non disponibile');
          const ttl = CALVIEW.goto(a.date, a.mode); await sleep(300); done.push('calendario: ' + ttl); continue; }
        if (a.t === 'cal_new') { location.hash = 'agenda'; await sleep(800); if (!window.CALVIEW) throw new Error('calendario non disponibile');
          CALVIEW.openNew(a.at); await sleep(300); done.push('editor nuovo evento aperto: controlla e salva'); continue; }
        if (a.t === 'ui') {
          const el = t.refs && t.refs.get(+a.ref); if (!el || !el.isConnected) throw new Error('la schermata è cambiata: «' + (a.label || 'elemento ' + a.ref) + '» non c\'è più');
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          if (a.do === 'set') { setVal(el, a.value); done.push(`«${labelOf(el)}» = ${show(a.value)}`); } else { el.click(); done.push('toccato «' + labelOf(el) + '»'); }
          await sleep(450); continue;
        }
        if (a.t === 'patch') {
          const R = await recFor(t, a); if (!R) throw new Error('non trovo i dati da modificare (' + a.key + ')');
          const nv = applyOps(R.view, fixOps(R, a.ops)); db = true;
          if (R.table === 'workouts') {
            const weeks = Math.max(1, Math.min(52, +nv.weeks || 1));
            const row = { name: String(nv.name || R.orig.name).slice(0, 200), note: nv.note ?? R.orig.note, weeks, items: await toItems(nv.items, weeks, R.orig.items), updated_at: new Date().toISOString() };
            if (nv.start_date) row.start_date = nv.start_date;
            const r = await sb.from('workouts').update(row).eq('id', R.id).eq('pro_id', me.id).select('id').single(); if (r.error) throw new Error(r.error.message);
            done.push('allenamento «' + row.name + '» aggiornato');
          } else {
            const col = R.table === 'maps' ? 'data' : 'plan'; const val = nv[col]; if (val == null) throw new Error('dati mancanti');
            const r = await sb.from(R.table).update({ [col]: val, updated_at: new Date().toISOString() }).eq('client_id', R.client_id).select('client_id').single(); if (r.error) throw new Error(r.error.message);
            done.push({ meal_plans: 'piano alimentare', supp_plans: 'integrazione', maps: 'mappa' }[R.table] + ' aggiornato');
          }
          R.view = nv; continue;
        }
        if (a.t === 'new_workout') {
          const cid = t.keys.get(a.client) || (t.pc && t.pc.id); if (!cid) throw new Error('cliente non indicato');
          const src = a.copy_of && t.recs.get(a.copy_of); const o = src ? src.orig : null;
          const peers = [...t.recs.values()].filter(r => r.table === 'workouts');
          const weeks = o ? o.weeks || 1 : (peers[0] && peers[0].orig.weeks) || 1;
          const items = a.items && a.items.length ? await toItems(a.items, weeks, o && o.items) : o ? o.items : [];
          const row = { pro_id: me.id, client_id: cid, name: String(a.name || (o ? o.name + ' (copia)' : 'Allenamento')).slice(0, 200), note: o ? o.note || '' : '', items, weeks, pos: 100 + Date.now() % 1000 };
          const wkSend = !noSend && SRX.test(lastU) && /client[ei]|a lui|a lei/i.test(lastU);
          if (!wkSend) { row.archived = true; row.cycle = { ...((o && o.cycle) || {}), st: 'draft', by: 'ai', stAt: new Date().toISOString() }; delete row.cycle.sentAt; }
          const sd = o ? o.start_date : peers[0] && peers[0].orig.start_date; if (sd) row.start_date = sd;
          const r = await sb.from('workouts').insert(row).select('id').single(); if (r.error) throw new Error(r.error.message); db = true; done.push('aggiunto l\'allenamento «' + row.name + '»' + (row.archived ? ' in Bozza: il cliente non lo vede finché non lo approvi e lo invii' : '')); continue;
        }
        if (a.t === 'map_extend') { done.push(await mapExtend(t, a)); db = true; continue; }
        if (a.t === 'meal_bulk') { done.push(await mealBulk(t, a)); db = true; continue; }
        if (a.t === 'client_cal_add') { const cid = t.keys.get(a.client) || (t.pc && t.pc.id); if (!cid) throw new Error('cliente non indicato'); if (!window.CALCLI || !CALCLI.addFor) throw new Error('calendario non disponibile');
          const L = (Array.isArray(a.events) ? a.events : []).map(e => ({ title: e.title || 'Impegno', s: new Date(e.start).toISOString(), e: new Date(e.end || e.start).toISOString(), note: e.note || '', k: e.kind || 'other' })).filter(e => Date.parse(e.e) > Date.parse(e.s)).slice(0, 12);
          const n = await CALCLI.addFor(cid, L, 'ai'); done.push('messi ' + n + ' impegni nel calendario di ' + nameOfKey(t, a.client)); continue; }
        if (a.t === 'note_delete') { done.push(await noteDelete(t, a)); db = true; continue; }
        if (a.t === 'archive_workout') { const R = await recFor(t, a); if (!R) throw new Error('allenamento ' + a.key + ' non trovato'); const r = await sb.from('workouts').update({ archived: true }).eq('id', R.id).eq('pro_id', me.id); if (r.error) throw new Error(r.error.message); db = true; done.push('archiviato «' + R.view.name + '»'); continue; }
        if (a.t === 'generate') { const cid = t.keys.get(a.client); if (!cid) throw new Error('cliente non trovato (' + a.client + ')'); if (!window.COACHGEN || !COACHGEN.make) throw new Error('generatore non disponibile');
          const KN = { meal: 'il piano alimentare', workout: 'il programma di allenamento', supp: 'il protocollo di integrazione' }; const kk = KN[a.kind] ? a.kind : 'meal';
          try { const w = await COACHGEN.make(kk, cid, String(a.request || a.label || '').slice(0, 4000), { send: !!a.__send, blocks: a.__blocks, onStep: m => setBusy(t, 1, m) }); db = true; done.push('creato per ' + nameOfKey(t, a.client) + ': ' + w); ready(t, '✅ Pronto: ' + KN[kk] + ' di ' + nameOfKey(t, a.client) + ' · ' + w, a.notify); }
          catch (x) { done.push(KN[kk] + ' NON creato (' + String(x.message || x).slice(0, 140) + ')'); ready(t, '⚠️ Non riuscito: ' + KN[kk] + ' di ' + nameOfKey(t, a.client) + ' non creato (' + String(x.message || x).slice(0, 140) + '). Riprova o dimmi cosa cambiare.', true); } // un piano che non riesce non ferma gli altri
          finally { if (!acts.some(b => b.t === 'generate' && b.__p && !b.__done && b !== a)) setBusy(t, 0); a.__done = 1; } continue; }
        if (a.t === 'send_plan') { done.push(await sendPlan(t, a)); db = true; continue; }
        if (a.t === 'msg') { const cid = t.keys.get(a.client); if (!cid) throw new Error('cliente non trovato'); const body = String(a.text || '').trim().slice(0, 4000); if (!body) throw new Error('messaggio vuoto'); const r = await sb.from('messages').insert({ client_id: cid, pro_id: me.id, sender: me.id, body }); if (r.error) throw new Error(r.error.message); done.push('messaggio inviato a ' + nameOfKey(t, a.client)); continue; }
        if (a.t === 'flow') { const fe = window.FLOWS && FLOWS.editor && FLOWS.editor(); if (!fe) throw new Error('l\'editor automazioni non è aperto'); fe.set({ name: a.name, trigger: a.trigger, steps: a.steps }); done.push('flusso riscritto nell\'editor: controlla e premi Salva'); continue; }
        done.push('azione sconosciuta ' + a.t);
      }
      if (db) refresh(t);
      if (!done.length) return { ok: false, txt: 'Fermato: nessuna azione applicata' };
      return { ok: true, txt: done.join('; ') };
    } catch (e) { if (gens.length) setBusy(t, 0); if (db) refresh(t); return { ok: false, txt: (done.length ? 'Fatto: ' + done.join('; ') + '. ' : '') + 'Fermato: ' + (e.message || e) }; }
  }
  function refresh(t) {
    const cid = t && t.pc;
    dispatchEvent(new CustomEvent('dc-plan', { detail: cid ? { client_id: cid.id } : {} }));
    const s = $('trC'); if (s && s.isConnected) s.dispatchEvent(new Event('change'));
    dispatchEvent(new CustomEvent('dc-assist', { detail: { changed: true } }));
  }

  /* ---------------- voce: messaggio vocale ---------------- */
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  let RM = null;
  async function voiceMsg(btn) {
    if (!canRec) return toast('Il microfono non è disponibile su questo dispositivo');
    if (RM) { RM.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = []; const mr = new MediaRecorder(stream); RM = mr; const t0 = Date.now();
      btn.classList.add('rec'); btn.title = 'Tocca per inviare il vocale'; TA.placeholder = 'Registro… tocca di nuovo il microfono per inviare';
      const tick = setInterval(() => { TA.placeholder = 'Registro ' + Math.round((Date.now() - t0) / 1000) + ' s… tocca il microfono per inviare'; if (Date.now() - t0 > 120e3) mr.stop(); }, 500);
      mr.ondataavailable = e => e.data.size && chunks.push(e.data);
      mr.onstop = async () => { clearInterval(tick); RM = null; stream.getTracks().forEach(x => x.stop()); btn.classList.remove('rec'); btn.title = 'Messaggio vocale'; TA.placeholder = 'Trascrivo il vocale…';
        try { const txt = await transcribe(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); TA.placeholder = 'Chiedi o ordina qualcosa…'; if (txt && !/^\[audio non comprensibile\]$/.test(txt)) ask('🎤 ' + txt); else toast('Non ho capito il vocale, riprova'); }
        catch (e) { TA.placeholder = 'Chiedi o ordina qualcosa…'; toast('Vocale non trascritto: ' + (e.message || e)); } };
      mr.start();
    } catch (e) { toast('Microfono non disponibile: ' + (e.message || e)); }
  }
  async function transcribe(blob) {
    const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
    const { sb } = dc(); const { data } = await sb.auth.getSession();
    const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ audio: b64, mime: blob.type }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return String(j.text || '').trim();
  }

  /* ---------------- voce: chat vocale sempre in ascolto ---------------- */
  // Modi, dal migliore: app Android build 15+ ('nat': servizio nativo, ascolta anche con l'app in background o lo schermo
  // spento, voce del telefono, interruzione appena parli); app Android build 14 ('stt': riconoscimento del telefono);
  // browser col riconoscimento vocale ('sr', Chrome/Edge/Safari); altrimenti registrazione con rilevamento della pausa
  // + trascrizione ('vad'). Mentre l'assistente parla, nei modi 'sr' e 'vad' un secondo ascolto lo zittisce appena parli.
  // Mentre pensa continua ad ascoltare: quello che dici nel frattempo viene messo in coda.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const NA = () => window.__NATIVE_APP || {};
  const natVoice = () => !!(NA().voice && window.ReactNativeWebView);
  const natStt = () => !!(NA().stt && window.ReactNativeWebView);
  const natPost = m => { try { window.ReactNativeWebView.postMessage(JSON.stringify(m)); } catch (e) {} };
  const V = { on: false, rec: null, speaking: false, pending: null, stream: null, mode: '', q: [], sayId: 0, barge: null, spoken: '', cont: '', contT: null, filler: false };
  const INCOMP = /(^|\s)(e|ma|perché|perche|che|di|a|da|con|per|il|lo|la|i|gli|le|un|una|uno|poi|allora|quindi|cioè|cioe|anche|o|oppure|se|quando|mentre|nel|nella|sul|sulla|del|della|al|alla|in|su|tra|fra|dopo|prima|senza|verso)\s*$/i;
  const incomplete = s => { const x = String(s || '').trim(); return x.length > 2 && (INCOMP.test(x) || /[,;:]$/.test(x)); };
  const CORR = /^(no|aspetta|ferma|scusa|anzi)[, ]+(intendevo|volevo dire|dicevo|non)/i;
  const vEl = () => pn.querySelector('.asV');
  const vState = (k, txt, live) => { const e = vEl(); e.classList.remove('l', 's', 't'); if (k) e.classList.add(k); e.querySelector('.stt').textContent = txt || ''; if (live != null) e.querySelector('.lv').textContent = live; fab.classList.toggle('vox', V.on); fab.classList.toggle('voxS', V.on && k === 's'); if (V.mode === 'nat' && V.on) natPost({ t: 'vx-status', text: txt || '' }); };
  const live = x => { vEl().querySelector('.lv').textContent = x; };
  function voiceStart() {
    const mode = natVoice() ? 'nat' : natStt() ? 'stt' : (SR && !V.noSR) ? 'sr' : canRec ? 'vad' : '';
    if (!mode) return toast('Il microfono non è disponibile su questo dispositivo');
    if (!task()) newTask(); V.on = true; V.mode = mode; V.q = []; vEl().hidden = false; pn.querySelector('[data-a=voice]').classList.add('on'); paintHead();
    const mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    vEl().querySelector('.vh').textContent = mode === 'nat' ? 'Puoi uscire dall\'app o spegnere lo schermo: continuo ad ascoltarti. Per fermarmi usa Stop nella notifica.' : mode === 'stt' ? 'Aggiorna l\'app Android per farmi ascoltare anche quando sei in altre app.' : mob ? 'Nel browser del telefono ti sento solo con questa pagina aperta: per usarmi da altre app serve l\'app Android.' : 'Puoi cambiare scheda o programma: ti sento finché questa pagina resta aperta. Parla pure sopra di me per interrompermi.';
    if (mode === 'nat') { vState('t', 'Accendo il microfono…', ''); natPost({ t: 'vx-start', name: who().nome }); return; }
    try { speechSynthesis.getVoices(); } catch (e) {}
    listen();
  }
  function voiceStop(fromNative) {
    if (!V.on && !fromNative) return; V.on = false; V.pending = null; V.q = []; V.sayId++;
    if (V.mode === 'nat' && !fromNative) natPost({ t: 'vx-stop' });
    if (V.mode === 'stt') { clearTimeout(V.sttIdle); natPost({ t: 'stt-abort' }); }
    stopRec(); bargeOff(); try { speechSynthesis.cancel(); } catch (e) {} V.speaking = false;
    if (V.stream) { V.stream.getTracks().forEach(x => x.stop()); V.stream = null; }
    vEl().hidden = true; pn.querySelector('[data-a=voice]').classList.remove('on'); fab.classList.remove('vox', 'voxS');
  }
  function stopRec() { const r = V.rec; V.rec = null; if (!r) return; try { r.onend = null; r.onstop = null; } catch (e) {} try { r.abort ? r.abort() : r.stop(); } catch (e) {} if (r._kill) r._kill(); }
  const YES = /^(sì|si|conferma|confermo|vai|ok|okay|procedi|applica|certo|fallo|esatto)(?=$|[\s,.!;:])/i, NO = /^(no|annulla|lascia|aspetta|non farlo)(?=$|[\s,.!;:])/i;
  const HUSH = /^(stop|basta|zitto|zitta|fermati|silenzio|ok basta|aspetta|un attimo|pausa|ferma)(?=$|[\s,.!;:])/i;
  function heard(txt, force) {
    txt = String(txt || '').trim(); if (!V.on) return; if (!txt) return listen();
    if (HUSH.test(txt) && txt.split(/\s+/).length <= 3 && !CORR.test(txt)) { hush(); V.cont = ''; vState('l', 'Ti ascolto', ''); return listen(); }
    if (V.cont) { txt = V.cont + ' ' + txt; V.cont = ''; clearTimeout(V.contT); } // frase continuata dopo una pausa: la ricucio
    const t = task();
    if (CORR.test(txt) && t && t.busy) { V.q = ['Correzione alla richiesta precedente: ' + txt]; vState('t', 'Penso…', 'Correggo: ' + txt); return listen(); }
    if (t && t.busy) { V.q.push(txt); vState('t', 'Penso…', 'Me lo segno: ' + txt); return listen(); } // continua ad ascoltare mentre lavora
    const pend = V.pending || (t && [...t.msgs].reverse().find(m => m.card && m.st === 'wait'));
    if (pend && YES.test(txt)) { vState('t', 'Applico…', txt); return decide(t, pend, true); }
    if (pend && NO.test(txt) && !CORR.test(txt)) { vState('t', '', txt); return decide(t, pend, false); }
    if (!force && !pend && incomplete(txt)) { // frase che sembra incompleta: aspetto la continuazione senza tagliarla
      V.cont = txt; vState('l', 'Ti ascolto… continua pure', txt);
      clearTimeout(V.contT); V.contT = setTimeout(() => { if (V.cont) { const c = V.cont; V.cont = ''; heard(c, true); } }, 7000);
      return listen();
    }
    vState('t', 'Penso…', txt); ask(txt, { voice: true });
    listen();
  }
  function flushQ() { if (!V.q.length) return false; const t = task(); if (t && t.busy) return false; const x = V.q.splice(0).join('. '); heard(x); return true; }
  function listen() {
    if (!V.on || V.speaking) return;
    if (flushQ()) return;
    const t = task(); if (!(t && t.busy)) vState('l', 'Ti ascolto', null);
    if (V.mode === 'nat') return; // il telefono ascolta da solo, sempre
    if (V.rec) return;
    if (V.mode === 'stt') return sttListen();
    if (V.mode === 'sr' && SR && !V.noSR) return srListen();
    vadListen();
  }
  function srListen() {
    // continuo con endpointing nostro: una pausa breve non taglia la frase; se sembra incompleta aspetto di più
    const r = new SR(); V.rec = r; r.lang = 'it-IT'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    let fin = '', it = '', started = false, done = false, idle = null; const t0 = Date.now();
    const full = () => (fin + ' ' + it).trim().replace(/\s+/g, ' ');
    const finish = () => { if (done) return; done = true; clearTimeout(idle); if (V.rec === r) V.rec = null; try { r.onend = null; r.stop(); } catch (e) {} if (!V.on) return; const x = full(); if (x) heard(x); else setTimeout(listen, 120); };
    const arm = () => { clearTimeout(idle); const x = full(); idle = setTimeout(finish, incomplete(x) ? 1800 : 950); };
    r.onstart = () => { started = true; };
    r.onresult = e => { it = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin += ' ' + e.results[i][0].transcript; else it += e.results[i][0].transcript; } if (!V.speaking) live(full()); arm(); if (Date.now() - t0 > 60000) finish(); };
    r.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { done = true; V.rec = null; if (canRec) { V.noSR = true; V.mode = 'vad'; return vadListen(); } return vState('', 'Microfono non consentito', 'Consenti il microfono per usare la chat vocale.'); }
      if (full()) return finish(); done = true; V.rec = null; V.noSR = true; V.mode = canRec ? 'vad' : ''; if (canRec) vadListen(); };
    r.onend = () => { if (done || V.rec !== r) return; finish(); };
    setTimeout(() => { if (!started && V.rec === r) { done = true; V.rec = null; V.noSR = true; V.mode = 'vad'; try { r.abort(); } catch (e) {} if (canRec) vadListen(); } }, 2500); // riconoscimento che non parte: registrazione
    try { r.start(); } catch (e) { done = true; V.rec = null; V.noSR = true; V.mode = 'vad'; if (canRec) vadListen(); }
  }
  // app Android build 14: riconoscimento vocale del telefono attraverso il ponte della dettatura
  function sttListen() { V.rec = { stt: true, acc: '', part: '', abort: () => natPost({ t: 'stt-abort' }) }; natPost({ t: 'stt-start', lang: 'it-IT' }); }
  const prevStt = window.__nativeStt;
  window.__nativeStt = m => {
    // barge-in anche in modo stt: mentre parlo ascolto lo stesso; appena parli tu mi fermo e tengo le tue parole
    if (V.on && V.mode === 'stt' && V.speaking && V.barge && V.barge.stt) {
      if (m.ev === 'result') { const x = String(m.text || '').trim(); if (!x) return;
        if (HUSH.test(x) && words(x).length <= 3) { hush(); bargeOff(); vState('l', 'Ti ascolto', ''); return listen(); }
        if (!isEcho(x) && (words(x).length >= 2 || (words(x)[0] || '').length >= 3)) { hush(); V.barge = null; V.rec = { stt: true, acc: m.final ? ' ' + x : '', part: m.final ? '' : x, abort: () => natPost({ t: 'stt-abort' }) }; vState('l', 'Ti ascolto', x); clearTimeout(V.sttIdle); V.sttIdle = setTimeout(() => { const r2 = V.rec; if (r2 && r2.stt) { V.rec = null; natPost({ t: 'stt-stop' }); const y = (r2.acc + ' ' + r2.part).trim(); if (y) heard(y); else listen(); } }, 1600); }
        return; }
      if (m.ev === 'end') { try { natPost({ t: 'stt-start', lang: 'it-IT' }); } catch (e) {} }
      return;
    }
    const r = V.rec; if (!(V.on && V.mode === 'stt' && r && r.stt)) return prevStt && prevStt(m);
    const endTurn = () => { clearTimeout(V.sttIdle); V.rec = null; natPost({ t: 'stt-stop' }); const x = (r.acc + ' ' + r.part).trim(); if (x) heard(x); else setTimeout(listen, 150); };
    if (m.ev === 'result') { if (m.final) { r.acc += ' ' + m.text; r.part = ''; } else r.part = m.text; live((r.acc + ' ' + r.part).trim()); clearTimeout(V.sttIdle); const x = (r.acc + ' ' + r.part).trim(); V.sttIdle = setTimeout(endTurn, incomplete(x) ? 1900 : m.final ? 900 : 1700); }
    else if (m.ev === 'end') { if (V.rec === r) endTurn(); }
    else if (m.ev === 'error') { if (V.rec !== r) return; if (/no-speech|speech-timeout|aborted/.test(m.error || '')) return endTurn(); V.rec = null; vState('', 'Microfono non disponibile', m.message || m.error); }
  };
  // misura del volume del microfono con callback audio (non rallentata quando la scheda è in secondo piano)
  async function meter(onLevel) {
    if (!V.stream) V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => {});
    const src = ac.createMediaStreamSource(V.stream); const sp = ac.createScriptProcessor(2048, 1, 1); const g = ac.createGain(); g.gain.value = 0;
    sp.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; onLevel(Math.sqrt(s / d.length), d.length / ac.sampleRate * 1000); };
    src.connect(sp); sp.connect(g); g.connect(ac.destination);
    return () => { try { sp.onaudioprocess = null; src.disconnect(); sp.disconnect(); } catch (e) {} ac.close().catch(() => {}); };
  }
  async function vadListen(pre) { // pre: registrazione già partita durante l'interruzione (pre-roll: non perdi le prime parole)
    try {
      const mr = (pre && pre.mr) || new MediaRecorder(V.stream || (V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })));
      const ch = (pre && pre.ch) || []; V.rec = mr; let spoke = !!(pre && ch.length), quiet = 0, el = 0, speechMs = spoke ? 400 : 0, base = 0.012, done = false;
      const fin = () => { if (done) return; done = true; try { mr.stop(); } catch (e) {} };
      const kill = await meter((rms, ms) => { el += ms; if (el < 400) { base = Math.max(base, rms * 1.8); return; }
        if (rms > Math.max(0.02, base)) { spoke = true; speechMs += ms; quiet = 0; live('…'); } else quiet += ms;
        const need = speechMs > 3500 ? 950 : 1450; // frasi lunghe: chiudo prima; frasi brevi: aspetto che tu finisca
        if ((spoke && quiet > need) || el > (window.__asVadMax || 60000) || !V.on || V.speaking) fin(); });
      mr._kill = kill;
      mr.ondataavailable = e => e.data.size && ch.push(e.data);
      mr.onstop = async () => { kill(); if (V.rec === mr) V.rec = null; if (!V.on) return; if (!spoke) return setTimeout(listen, 60);
        const t = task(); if (!(t && t.busy)) vState('t', 'Trascrivo…');
        try { heard(await transcribe(new Blob(ch, { type: mr.mimeType || 'audio/webm' }))); } catch (e) { vState('', 'Non ho capito', String(e.message || e)); setTimeout(listen, 1200); } };
      if (!pre) mr.start(250);
    } catch (e) { V.rec = null; vState('', 'Microfono non disponibile', String(e.message || e)); setTimeout(() => { if (V.on && !V.speaking) listen(); }, 2500); }
  }
  /* --- interruzione mentre l'assistente parla (browser) --- */
  const words = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 1);
  function isEcho(txt) { const w = words(txt); if (!w.length) return true; const said = new Set(words(V.spoken)); const hit = w.filter(x => said.has(x)).length; return hit / w.length >= 0.6 || (w.length <= 2 && hit === w.length); }
  function bargeOff() { const b = V.barge; V.barge = null; if (!b) return; try { b.r && (b.r.onend = null, b.r.onresult = null, b.r.abort()); } catch (e) {} if (b.stt) natPost({ t: 'stt-abort' }); if (b.mr) { try { b.mr.onstop = null; b.mr.stop(); } catch (e) {} } b.kill && b.kill(); clearTimeout(b.idle); }
  async function bargeOn() {
    bargeOff(); if (!V.on || V.mode === 'nat') return; // nat: il servizio Android interrompe da solo (vedi __nativeVoice)
    if (V.mode === 'stt') { V.barge = { stt: true, id: V.sayId }; natPost({ t: 'stt-start', lang: 'it-IT' }); return; }
    const b = V.barge = { id: V.sayId };
    if (V.mode === 'sr' && SR && !V.noSR) { // ascolto parallelo: scarto quello che coincide con le parole dell'assistente (eco)
      const r = b.r = new SR(); r.lang = 'it-IT'; r.interimResults = true; r.continuous = true;
      let got = '';
      r.onresult = e => { if (V.barge !== b) return; let all = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i][0].transcript; if (!isEcho(x)) all += ' ' + x; } all = all.trim();
        if (!all) return; if (HUSH.test(all) && words(all).length <= 3) { if (V.speaking) hush(); got = ''; bargeOff(); vState('l', 'Ti ascolto', ''); return listen(); }
        const w = words(all);
        if (V.speaking && w.length && (w.length >= 2 || w[0].length >= 3)) { hush(); vState('l', 'Ti ascolto', all); } // anche una sola parola vera mi ferma
        if (!V.speaking) { got = all; live(all); clearTimeout(b.idle); b.idle = setTimeout(() => { if (V.barge === b) { bargeOff(); heard(got); } }, incomplete(got) ? 1800 : 1000); } };
      r.onend = () => { if (V.barge !== b) return; if (V.speaking) { try { r.start(); } catch (e) {} return; } V.barge = null; clearTimeout(b.idle); if (got) heard(got); else listen(); };
      try { r.start(); } catch (e) { V.barge = null; }
      return;
    }
    if (!canRec) return;
    try { // senza riconoscimento: registro già mentre parlo (pre-roll) e misuro il volume sopra la mia voce
      const mr = new MediaRecorder(V.stream || (V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })));
      const ch = []; b.mr = mr; b.ch = ch; mr.ondataavailable = e => e.data.size && ch.push(e.data); mr.start(250);
      let el = 0, floor = 0, hot = 0;
      b.kill = await meter((rms, ms) => { if (V.barge !== b || !V.speaking) return; el += ms; if (el < 500) { floor = Math.max(floor, rms); return; }
        const thr = Math.max(0.035, floor * 2.0); if (rms > thr) hot += ms; else { hot = Math.max(0, hot - ms); floor = Math.max(floor * 0.995, rms * 0.9); }
        if (hot >= 160) { const pre = { mr, ch }; b.mr = null; b.kill && b.kill(); V.barge = null; hush(); vState('l', 'Ti ascolto', ''); vadListen(pre); } }); // continuo la stessa registrazione: le prime parole non si perdono
      if (V.barge !== b) { b.kill && b.kill(); try { mr.stop(); } catch (e) {} }
    } catch (e) {}
  }
  function hush() {
    if (!V.speaking) return; V.speaking = false; V.sayId++;
    if (V.mode === 'nat') natPost({ t: 'vx-hush' }); else try { speechSynthesis.cancel(); } catch (e) {}
  }
  function itVoice() { const vs = speechSynthesis.getVoices(); return vs.find(v => /^it/i.test(v.lang) && /google|natural|neural|premium|enhanced|online/i.test(v.name)) || vs.find(v => /^it/i.test(v.lang)); }
  function speak(text, done) {
    if (natVoice() && !V.on) { natPost({ t: 'vx-say', text }); done && done(); return; } // voce del telefono anche per "Ascolta"
    if (!('speechSynthesis' in window) || !text) { done && done(); return; }
    speechSynthesis.cancel(); const clean = String(text).replace(/[*#_`>•]/g, '').replace(/\s+/g, ' ').trim();
    const parts = clean.match(/[^.!?;]+[.!?;]*/g) || [clean]; const v = itVoice(); let n = parts.length;
    if (!v && !speechSynthesis.getVoices().length && window.ReactNativeWebView) { done && done(); return; } // WebView senza voci: non aspetto
    let fin = false; const end = () => { if (fin) return; fin = true; clearTimeout(wd); done && done(); };
    const wd = setTimeout(end, 4000 + clean.split(/\s+/).length * 550); // alcuni dispositivi non segnalano la fine della lettura
    parts.forEach(p => { const u = new SpeechSynthesisUtterance(p.trim()); u.lang = 'it-IT'; if (v) u.voice = v; u.rate = 1.07; u.onend = u.onerror = () => { if (--n === 0) end(); }; speechSynthesis.speak(u); });
  }
  function sayThenListen(text) {
    if (!V.on) return; stopRec(); V.speaking = true; V.spoken = text; const id = ++V.sayId;
    vState('s', who().nome + ' parla', text);
    if (V.mode === 'nat') { natPost({ t: 'vx-say', text }); return; } // fine lettura e interruzioni arrivano da __nativeVoice
    speak(text, () => { if (id !== V.sayId) return; V.speaking = false; bargeOffIfIdle(); if (V.on) setTimeout(() => { if (!V.barge) listen(); }, 200); });
    if (!('speechSynthesis' in window)) { V.speaking = false; return listen(); }
    bargeOn();
  }
  function bargeOffIfIdle() { const b = V.barge; if (b && b.r) return; bargeOff(); } // l'ascolto parallelo con testo resta vivo fino alla fine della frase
  // eventi del servizio vocale dell'app Android
  window.__nativeVoice = m => {
    if (!m) return;
    if (!V.on || V.mode !== 'nat') { if (m.ev === 'final' || m.ev === 'started') natPost({ t: 'vx-stop' }); return; } // servizio rimasto acceso dopo un ricaricamento
    if (m.ev === 'started' || m.ev === 'ready') { if (!V.speaking && !(task() || {}).busy) vState('l', 'Ti ascolto', null); }
    else if (m.ev === 'partial') { const x = String(m.text || '').trim();
      if (V.speaking) { if (x && !isEcho(x) && (HUSH.test(x) || words(x).length >= 2 || (words(x)[0] || '').length >= 3)) { hush(); vState('l', 'Ti ascolto', x); } } // parli sopra di me: mi fermo subito, anche dal testo parziale
      else live(x); }
    else if (m.ev === 'final') { if (V.speaking) hush(); heard(m.text); }
    else if (m.ev === 'bargein') { V.speaking = false; V.sayId++; vState('l', 'Ti ascolto', ''); flushQ(); }
    else if (m.ev === 'spoken') { if (!V.speaking) return; V.speaking = false; listen(); }
    else if (m.ev === 'error') { vState('', 'Microfono', m.message || 'non disponibile'); toast(who().nome + ': ' + (m.message || 'microfono non disponibile')); }
    else if (m.ev === 'stopped') voiceStop(true);
  };
  // telefono senza app: tornando sulla pagina il microfono riparte (i browser lo spengono quando la pagina è nascosta)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && V.on && V.mode !== 'nat' && !V.rec && !V.speaking) listen(); });

  /* ---------------- nome e immagine dell'assistente ---------------- */
  function settings() {
    const s = pn.querySelector('.asS'), w = who(); let img = ((dc().prof || {}).ai || {}).asst ? w.img : '';
    s.hidden = false;
    s.innerHTML = `<b style="font-size:18px">Il tuo assistente</b><p class="note">Ogni professionista sceglie nome e immagine del suo assistente. I clienti non lo vedono: lavora solo per te.</p>
      <label>Nome<input type="text" maxlength="40" value="${esc(w.nome === 'Assistente' && !img ? '' : w.nome)}" placeholder="es. Dave"></label>
      <div class="pv"><img alt="" src="${esc(img || DEF_IMG)}"><div style="display:flex;flex-direction:column;gap:8px"><label class="chip" style="cursor:pointer;font-weight:700">Scegli immagine<input type="file" accept="image/*" hidden></label><button type="button" class="chip" data-rm>Immagine predefinita</button></div></div>
      <label style="display:flex;gap:10px;align-items:flex-start;font-weight:600"><input type="checkbox" data-ask ${AUTO() ? '' : 'checked'} style="width:22px;height:22px;flex:none;margin-top:2px"><span>Chiedimi conferma prima di ogni modifica<br><small class="note" style="font-weight:400">Spento: porta a termine i compiti da solo e applica subito le modifiche. I messaggi ai clienti li conferma sempre.</small></span></label>
      <div class="r"><button type="button" data-x>Annulla</button><button type="button" class="ok" data-s>Salva</button></div>`;
    s.querySelector('input[type=file]').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { img = await squash(f); s.querySelector('.pv img').src = img; } catch (x) { toast('Immagine non letta'); } };
    s.querySelector('[data-rm]').onclick = () => { img = ''; s.querySelector('.pv img').src = DEF_IMG; };
    s.querySelector('[data-x]').onclick = () => { s.hidden = true; };
    s.querySelector('[data-s]').onclick = async () => {
      const { sb, me, prof } = dc(); const nome = s.querySelector('input[type=text]').value.trim();
      try { const r = await sb.from('profiles').select('ai').eq('id', me.id).single(); const ai = Object.assign({}, (r.data && r.data.ai) || {}); ai.asst = { ...(ai.asst || {}), nome, img, ask: !!s.querySelector('[data-ask]').checked }; const u = await sb.from('profiles').update({ ai }).eq('id', me.id); if (u.error) throw u.error; prof.ai = ai; s.hidden = true; toast('Assistente aggiornato'); paintAll(); paintFab(); }
      catch (x) { toast('Non salvato: ' + (x.message || x)); }
    };
  }
  function squash(file) { // quadrato 320 px, JPEG: resta nel profilo senza bucket
    return new Promise((ok, ko) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { const n = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 320; c.getContext('2d').drawImage(im, (im.width - n) / 2, Math.max(0, (im.height - n) * 0.2), n, n, 0, 0, 320, 320); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.85)); }; im.onerror = ko; im.src = u; });
  }

  /* ---------------- avvio ---------------- */
  function boot() { if (booted) return; booted = true; load(); if (T.length) cur = T.slice().sort((a, b) => (a.up || a.at) - (b.up || b.at))[T.length - 1].id; syncDown().catch(() => {}); clients().catch(() => {}); }
  addEventListener('dc-auth', () => { booted = false; T = []; cur = null; if (isPro()) { boot(); spots(); } else { document.querySelectorAll('.asI').forEach(b => b.remove()); closePanel(); } paintFab(); });
  if (window.DC && isPro()) { boot(); spots(); }
  paintFab();

  window.ASSIST = { open: openPanel, openClient, hist, ask, close: closePanel, snapshot, who, _applyOps: applyOps, _mapExtend: mapExtendData, _fixOps: fixOps, _parseDay: parseDay, _tasks: () => T,
    // per report.js (report del giorno nella chat): chat corrente, messaggi, selezione, rilettura dal database
    _cur: () => cur, _push: (id, m) => { const t = task(id); if (t) push(t, m); }, _busy: (id, n, step) => { const t = task(id); if (t) setBusy(t, n, step); },
    _select: id => { boot(); cur = id; if (open) paintAll(); }, _sync: () => { boot(); return syncDown(); }, _isOpen: () => open, _repaint: () => { if (open) paintAll(); } };
})();
