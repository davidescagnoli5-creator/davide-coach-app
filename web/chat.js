/* Chat cliente <-> professionista (Supabase: auth + Postgres + realtime) */
(() => {
const CFG = { url: 'https://cprxonxsgbtfdvszyais.supabase.co', key: 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ' }; // URL e chiave pubblica (publishable) del progetto Supabase
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const root = $('chat');
if (!root) return;
/* 17/12: rimuove alla radice eventuali anteprime pagina (iframe/object/embed) iniettate nelle bolle messaggio */
new MutationObserver(() => { root.querySelectorAll('.ch-m iframe,.ch-m object,.ch-m embed').forEach(el => el.remove()); }).observe(root, { childList: true, subtree: true });

const q = new URLSearchParams(location.search);
if (q.get('coach')) { try { localStorage.setItem('coachCode', q.get('coach').toUpperCase()); } catch (e) {} }
const coachCode = () => { try { return localStorage.getItem('coachCode') || ''; } catch (e) { return ''; } };

let seenTh = null, sb, me = null, prof = null, peers = [], cur = null, msgs = [], chan = null, mode = coachCode() && !(() => { try { return localStorage.getItem('dcSignedIn'); } catch (e) { return ''; } })() ? 'generic' : 'in', upRole = 'client', mobileList = true;
/* Atterraggio: i parametri coach/ruolo/primo preselezionano accesso/registrazione, ma non forzano
   più Messaggi a ogni apertura. Chi ha già una sessione atterra sulla Dashboard; chi non è
   collegato e arriva con quei parametri va al modulo di accesso in Messaggi, e dopo l'accesso
   viene portato sulla Dashboard. Un hash esplicito (#messaggi incluso) è sempre rispettato. */
let wantAuth = !!(q.get('coach') || q.get('ruolo') || q.has('primo') || q.get('accesso')), forcedMsg = false, authFlow = false, landed = false;
/* Atterraggio post-login: se l'utente è passato dal modulo di accesso (o da un link di accesso/registrazione)
   e si trova su #messaggi (che ospita il form) o senza hash, a login riuscito va sulla Dashboard.
   Un deep link esplicito diverso da #messaggi (#clienti, #piani, #oggi...) viene sempre rispettato. */
const landDash = () => { if (landed || !(authFlow || forcedMsg || wantAuth) || !prof) return; if (location.hash && location.hash !== '#messaggi') return; landed = true; authFlow = false; forcedMsg = false; const target = prof.role === 'pro' ? '#dashboard' : '#oggi'; if (location.hash !== target) location.hash = target; };
if (q.get('ruolo') === 'pro') { mode = 'up'; upRole = 'pro'; }
if (q.get('ruolo') === 'cliente') { mode = 'up'; upRole = 'client'; }
const firstTok = (q.get('primo') || '').trim(); let firstEmail = null;
if (q.has('primo')) { mode = 'first'; }
/* AM: link generico clienti gia creati (?coach=CODICE&accesso=1) e riconoscimento
   dal link personale (ac_personal_info: «Ciao Nome Cognome», primo/rigenera). */
/* 14/12: qualunque link del coach (?coach=CODICE, con o senza &accesso=1) apre «Prima volta qui»:
   i clienti importati non hanno ancora una password, quindi «Accedi» per loro fallisce sempre. */
let genCode = (q.get('coach') || coachCode() || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
let genCoach = null, persInfo = null, persTried = false, keepEmail = '';
if (q.get('accesso') && genCode) { mode = 'generic'; }

const st = document.createElement('style');
st.textContent = `
#chat{--r:16px}
.ch-auth{max-width:440px}
.ch-seg{display:flex;flex-wrap:wrap;gap:4px;background:var(--ice);border-radius:12px;padding:4px;margin-bottom:14px}
.ch-seg button{border:0;background:transparent;padding:9px 10px;border-radius:9px;font-weight:700;min-height:40px;cursor:pointer;color:inherit;flex:1 1 30%;min-width:0;white-space:normal;line-height:1.2;text-align:center}
.ch-seg button.on{background:var(--blu);color:var(--tx-onacc,#fff)}
.ch-role{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.ch-role button{border:1.5px solid var(--line);background:var(--bg);border-radius:14px;padding:14px 10px;text-align:left;cursor:pointer;color:inherit}
.ch-role button b{display:block;font-size:15px}.ch-role button span{font-size:13px;opacity:.7}
.ch-role button.on{border-color:var(--blu);box-shadow:0 0 0 3px color-mix(in srgb,var(--blu) 15%,transparent)}
.ch-f label{display:block;margin:0 0 10px;font-weight:600;font-size:14px}
.ch-f input{width:100%;margin-top:4px}
.ch-err{color:var(--tx-err,#c62828);font-size:14px;min-height:20px;margin:6px 0}
.ch-ok{color:var(--blu);font-size:14px}
.ch-top{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-bottom:8px}.ch-top>*{flex:none}.ch-top::-webkit-scrollbar{display:none}@media(max-width:900px){.ch-top .note{display:none}.ch-top b{font-size:13px}}
.ch-inv{background:var(--ice);border-radius:99px;padding:4px 6px 4px 10px;font-size:12.5px;display:flex;gap:6px;align-items:center;flex-wrap:nowrap;white-space:nowrap}
.ch-inv code{font-weight:800;font-size:16px;letter-spacing:.08em}
.ch-wrap{display:grid;grid-template-columns:280px 1fr;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;height:calc(100vh - 260px);min-height:440px;background:var(--bg)}
.ch-list{border-right:1px solid var(--line);overflow-y:auto}
.ch-list button{display:flex;width:100%;gap:10px;align-items:center;padding:12px 14px;border:0;border-bottom:1px solid var(--line);background:transparent;text-align:left;cursor:pointer;color:inherit;min-height:60px}
.ch-list button.on{background:var(--ice)}
.ch-av{width:38px;height:38px;border-radius:50%;background:var(--blu);color:var(--tx-onacc,#fff);display:grid;place-items:center;font-weight:800;flex:none}
.ch-list .nm{font-weight:700}.ch-list .lm{font-size:13px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;display:block}.ch-list button>span[style]{flex:1}
.ch-badge{margin-left:auto;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:99px;font-size:12px;font-weight:800;padding:2px 8px}
.ch-th{display:flex;flex-direction:column;min-width:0;min-height:0}
.ch-wrap{grid-template-rows:minmax(0,1fr)}.ch-ms{min-height:0}.ch-list{min-height:0}
.ch-mic#chMic{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#chS.hold textarea,#chS.hold #chClip,#chS.hold #chCam,#chS.hold #chSend{display:none}#chS:not(.hold) .ch-hold{display:none}
.ch-hold{flex:1;display:flex;align-items:center;gap:10px;font-weight:700;font-variant-numeric:tabular-nums;min-height:46px;overflow:hidden}
.ch-hold i{width:12px;height:12px;border-radius:50%;background:#e53935;animation:chp 1s infinite;flex:none}.ch-hold .hint{font-weight:500;font-size:13px;color:var(--mut);white-space:nowrap}
#chS.hold #chMic{background:#e53935;border-color:var(--tx-err,#e53935);color:var(--tx-onacc,#fff);transform:scale(1.25)}
.ch-lock{position:absolute;right:14px;bottom:70px;background:var(--bg);border:1.5px solid var(--line);border-radius:22px;padding:8px 10px;font-size:18px;box-shadow:0 6px 18px rgba(0,0,0,.15);display:none}
#chS.hold~.ch-lock{display:block}.ch-th{position:relative}
.ch-va{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 10px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}.ch-va.on{border-color:var(--blu);color:var(--blu)}
.ch-hd{padding:12px 14px;border-bottom:1px solid var(--line);display:flex;gap:10px;align-items:center;font-weight:700}
.ch-back{display:none;border:0;background:transparent;font-size:22px;cursor:pointer;color:inherit;padding:0 6px}
.ch-ms{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:6px;background:linear-gradient(var(--ice2),var(--bg))}
.ch-m{max-width:78%;padding:9px 12px;border-radius:16px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word;font-size:15px}
.ch-m small{display:block;font-size:11px;opacity:.65;margin-top:3px;text-align:right}
.ch-m.in{align-self:flex-start;background:var(--bg);border:1px solid var(--line);border-bottom-left-radius:4px}
.ch-m.out{align-self:flex-end;background:var(--blu);color:var(--tx-onacc,#fff);border-bottom-right-radius:4px}
.ch-day{align-self:center;font-size:12px;opacity:.6;margin:8px 0}
.ch-id{display:flex;align-items:center;gap:7px;align-self:flex-start;margin:8px 0 1px 2px;font-size:12.5px;font-weight:700}
.ch-id .ch-av{width:24px;height:24px;font-size:11px;position:relative;overflow:visible}
.ch-id .ch-av img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.ch-av .aib{position:absolute;right:-5px;bottom:-4px;background:var(--blu);color:var(--tx-onacc,#fff);font-size:8.5px;font-weight:800;border-radius:99px;padding:1px 4px;border:1.5px solid var(--bg)}
.ch-id .who-ai{color:var(--blu)}
.ch-m.ai{border-color:color-mix(in srgb,var(--blu) 45%,var(--line))}
.ch-tag{display:inline-block;background:color-mix(in srgb,var(--blu) 16%,transparent);color:var(--blu);font-size:10.5px;font-weight:800;border-radius:99px;padding:1px 7px;margin-right:6px;vertical-align:1px}
.ch-m.out .ch-tag{background:rgba(255,255,255,.25);color:inherit}
.ch-av img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}
.ch-book{padding:8px 14px;border-bottom:1px solid var(--line)}.ch-book .btn{display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:44px;margin:0;text-decoration:none}@media(min-width:700px){.ch-book .btn{width:fit-content;padding-inline:20px}}.ch-legend{padding:7px 14px;font-size:12px;color:var(--mut);border-bottom:1px solid var(--line);background:var(--ice2)}
.ch-in{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}
.ch-up{padding:8px 12px;font-size:13px;font-weight:600;color:var(--blu);background:var(--ice);border-top:1px solid var(--line)}
.ch-in textarea{flex:1;resize:none;border:1.5px solid var(--line);border-radius:12px;padding:10px;font:inherit;min-height:44px;max-height:140px}
.ch-mic{width:46px;min-width:46px;height:46px;border-radius:50%;border:1.5px solid var(--line);background:var(--bg);cursor:pointer;display:grid;place-items:center;color:var(--blu)}
.ch-mic svg{width:22px;height:22px}
.ch-fimg{display:block;max-width:220px;max-height:260px;border-radius:10px;margin-bottom:4px;cursor:zoom-in}
.ch-file{display:inline-flex;gap:8px;align-items:center;color:inherit;font-weight:600;text-decoration:underline;word-break:break-all}
.ch-cap{margin-top:4px}
.ch-rec{flex:1;display:flex;align-items:center;gap:10px;font-weight:700;font-variant-numeric:tabular-nums}
.ch-rec i{width:12px;height:12px;border-radius:50%;background:#e53935;animation:chp 1s infinite}
@keyframes chp{50%{opacity:.3}}
.ch-m.au{padding:8px 10px;min-width:240px}
.ch-au{display:flex;align-items:center;gap:8px}
/* 17/12: nessuna anteprima pagina dentro le bolle (riquadro 404 Vercel nei vocali): iframe/object/embed mai visibili in chat */
.ch-m iframe,.ch-m object,.ch-m embed{display:none!important}
.ch-pl{width:36px;height:36px;border-radius:50%;border:0;display:grid;place-items:center;cursor:pointer;flex:none;background:var(--blu);color:var(--tx-onacc,#fff)}
.ch-m.out .ch-pl{background:var(--bg);color:var(--blu)}
.ch-pl svg{width:16px;height:16px}
.ch-stop{flex:none;width:38px;height:38px;border-radius:50%;border:0;background:#c0392b;color:#fff;display:grid;place-items:center;cursor:pointer}.ch-stop svg{width:18px;height:18px}.ch-stop[hidden]{display:none}
.ch-bar{flex:1;height:6px;border-radius:3px;background:color-mix(in srgb,var(--blu) 18%,transparent);position:relative;cursor:pointer;min-width:90px}
.ch-bar::before{content:'';position:absolute;inset:-14px 0}
.ch-m.out .ch-bar{background:rgba(255,255,255,.35)}
.ch-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:var(--blu);width:0}
.ch-m.out .ch-bar i{background:var(--bg)}
.ch-t{font-size:12px;font-variant-numeric:tabular-nums;min-width:34px;text-align:right}
.ch-sp{border:1px solid currentColor;background:transparent;color:inherit;border-radius:99px;font-size:11px;font-weight:800;padding:2px 7px;cursor:pointer;opacity:.85;min-width:38px}
.ch-tx{font-size:13px;margin-top:6px;opacity:.9;font-style:italic;white-space:pre-wrap}
.ch-tb{border:0;background:transparent;color:inherit;font-size:12px;text-decoration:underline;cursor:pointer;padding:4px 0 0;opacity:.8}
.ch-del{border:0;background:transparent;color:inherit;opacity:.55;cursor:pointer;font-size:11px;padding:0 0 0 6px;text-decoration:underline}
.ch-del:hover{opacity:1}
.ch-del.g{opacity:.85;font-size:12px;padding:8px 4px 8px 10px;margin:-8px 0}
.ch-ai{border:1.5px solid var(--blu);color:var(--blu);background:var(--bg);border-radius:99px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer;margin-left:auto}
.ch-hd{flex-wrap:wrap}
/* gruppi su telefono (Mirko e Tiziano 28/12): il nome andava a capo lettera per lettera e l'intestazione copriva i messaggi */
.ch-th:has(>.gHd){container-type:inline-size}.gNm{flex:1;min-width:0}.gNm b,.gNm small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gNm small{font-weight:500;color:var(--mut)}
@container (max-width:430px){.gHd{display:grid!important;grid-template-columns:auto auto minmax(0,1fr);gap:2px 10px!important}.gHd .ch-back,.gHd .ch-av{grid-row:1/3}.gNm{grid-column:3}.gNm small{display:none}.gHd>.chip{grid-column:3;justify-self:start;padding:4px 10px!important;min-height:34px}
.gIn{flex-wrap:wrap}.gIn textarea{flex:1 0 100%!important}.gIn .btn{margin-left:auto}}
#gMs>.fdBox.in{top:-14px;margin:-14px -14px 0;flex:none}
/* chat col coach nella colonna stretta (iPhone con la barra a sinistra): tasto e campo per scrivere interi */
.ch-th:has(>#chS){container-type:inline-size}@container (max-width:310px){body.mobCli .ch-hd:has(>#chUn),.ch-hd:has(>#chUn){flex-wrap:wrap!important}.ch-hd>#chUn{margin-left:auto}#chS:not(.hold){flex-wrap:wrap}#chS:not(.hold) textarea{flex:1 0 100%}#chS:not(.hold) .btn{margin-left:auto}}
.ch-hd .ch-nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-tl{flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 10px 6px 11px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;min-height:38px}
.ch-tl svg{width:18px;height:18px;flex:none}.ch-tl i{display:inline-grid;transition:transform .2s}.ch-tl i svg{width:14px;height:14px}
.ch-tl.on{border-color:var(--blu);color:var(--blu);background:color-mix(in srgb,var(--blu) 8%,var(--bg))}.ch-tl.on i{transform:rotate(180deg)}
.ch-tools{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line);background:var(--ice2,var(--bg));animation:chTlIn .16s ease-out}
.ch-tools[hidden]{display:none}.ch-tools .ch-ai{margin-left:0}.ch-tools .chip.on{border-color:var(--blu);color:var(--blu)}
@keyframes chTlIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
#chW:not(.srch) #chMs>.fdBox,#chW:not(.srch) #chMs>.fdN,#chW:not(.srch) .ch-th>.fdBox,#chW:not(.srch) .ch-th>.fdN{display:none!important}
.ch-th>.fdBox{flex:none;margin:0;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--bg)}.ch-th>.fdN{flex:none;margin:0;padding:4px 14px}
@media(max-width:480px){.ch-hd{gap:8px;padding:10px 10px;flex-wrap:nowrap}.ch-tl{padding:6px 9px}.ch-tools{padding:8px 10px;gap:6px}.ch-tools>button{flex:1 1 calc(50% - 6px);justify-content:center;text-align:center;min-height:38px}
 .ch-tools>button{white-space:nowrap;font-size:13px;padding-left:8px;padding-right:8px}
 .ch-in{gap:6px;padding:8px}.ch-in .ch-mic{width:40px;min-width:40px;height:40px}.ch-in textarea{min-width:0}#chSend,#gSend{font-size:0!important;gap:0;padding:0 13px;min-width:48px}#chSend svg,#gSend svg{width:20px!important;height:20px!important;margin:0!important}.ch-in textarea::placeholder{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.pl-ov{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:80;display:flex;align-items:center;justify-content:center;padding:12px}
.pl-bx{background:var(--bg);border-radius:20px;max-width:760px;width:100%;max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.pl-bx h2{margin:0 0 4px}
.pl-g{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}
.pl-g label,.pl-m label{font-size:12px;font-weight:700;display:block}
.pl-g input,.pl-m input,.pl-m textarea{width:100%;margin-top:3px;padding:8px;border:1.5px solid var(--line);border-radius:10px;font:inherit;font-size:14px}
.pl-m{border:1px solid var(--line);border-radius:14px;padding:10px;margin-bottom:8px;display:grid;grid-template-columns:1.4fr .8fr repeat(4,.8fr) 32px;gap:6px;align-items:end}
.pl-m textarea{grid-column:1/-1;min-height:38px;resize:vertical}
.pl-x{border:0;background:transparent;font-size:20px;cursor:pointer;color:var(--tx-err,#c62828);padding-bottom:6px}
.pl-sum{font-size:13px;padding:8px 10px;border-radius:10px;background:var(--ice);margin:6px 0 12px}
.pl-sum.bad{background:#fdecea;color:var(--tx-err,#8a1c1c)}
@media(max-width:640px){.pl-g{grid-template-columns:1fr 1fr}.pl-m{grid-template-columns:1fr 1fr 1fr}.pl-m .pl-x{grid-column:3}}
.ch-list .r1,.ch-list .r2{display:flex;align-items:center;gap:8px;min-width:0}.ch-list .r1 .nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ch-list .r2 .lm{flex:1;min-width:0}.ch-list .tt{font-size:12px;opacity:.6;flex:none;font-variant-numeric:tabular-nums}
.ch-list button.un{background:color-mix(in srgb,var(--blu) 10%,var(--bg));box-shadow:inset 4px 0 0 var(--blu)}.ch-list button.un .nm{font-weight:900}.ch-list button.un .tt{color:var(--blu);opacity:1;font-weight:800}.ch-list button.un .lm{opacity:1;font-weight:750}.ch-list button.un .ch-av{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--blu)}
.ch-list .ch-av{width:46px;height:46px}.ch-list button{min-height:68px}
.ch-list .ch-badge{margin-left:0;flex:none}
.ch-none{padding:24px 16px;text-align:center;opacity:.65;font-size:14px}
/* foto sempre tonde: paint() di clienti.js mette uno style sullo span e la regola "button>span[style]{flex:1}" lo allargava a ovale */
.ch-list button>.ch-av,.ch-hd>.ch-av,.ch-pv .ch-av{flex:none!important;aspect-ratio:1/1;border-radius:50%;overflow:hidden;background-size:cover;background-position:center}
.ch-list button>.ch-av{width:48px!important;height:48px!important;min-width:48px}
.ch-list button>span.ch-txt{flex:1;min-width:0}
/* Da leggere / Tutti */
.ch-flt{display:flex;gap:6px;padding:6px 8px;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:2;background:var(--bg);flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;align-items:center}.ch-flt::-webkit-scrollbar{display:none}
.ch-list .ch-flt button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;padding:6px 13px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;min-height:34px;display:inline-flex;gap:6px;align-items:center;width:auto;flex:none}
.ch-list .ch-flt button.on{background:var(--blu);border-color:var(--blu);color:var(--tx-onacc,#fff)}
.ch-list .ch-flt button i{font-style:normal;background:var(--blu);color:var(--tx-onacc,#fff);border-radius:99px;padding:0 7px;font-size:12px;line-height:18px}
.ch-list .ch-flt button.on i{background:var(--bg);color:var(--blu)}
.ch-list .ch-flt .ch-rr{margin-left:auto;border-style:dashed;font-weight:600;font-size:12.5px}
/* anteprima lunga: fino a 3 righe di messaggio nella lista */
.ch-list .r2{align-items:flex-start}
.ch-list .r2 .lm{white-space:normal!important;display:-webkit-box!important;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;line-height:1.35;word-break:break-word}
.ch-list button{align-items:flex-start;padding-top:12px;padding-bottom:12px;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.ch-list button>.ch-av{margin-top:2px}
.ch-list .r2 .ch-badge{margin-top:2px;min-width:26px;height:26px;display:inline-grid;place-items:center;padding:0 8px;font-size:13px;line-height:1;box-shadow:0 2px 8px color-mix(in srgb,var(--blu) 35%,transparent)}
.ch-list button.un{background:color-mix(in srgb,var(--blu) 12%,var(--bg));border-left:5px solid var(--blu)}
.ch-list button.un .nm,.ch-list button.un .lm{font-weight:900;color:var(--ink)}
.ch-list button:not(.un) .lm{opacity:.72}
.ch-list .lm .ch-tk{vertical-align:-3px;margin-right:3px}
/* spunte */
.ch-tk{display:inline-block;width:18px;height:12px;vertical-align:-2px;margin-left:3px;color:#8a94a3}
.ch-tk.d{color:#8a94a3}.ch-tk.r{color:#1a9cf0}
.ch-m.out .ch-tk{color:rgba(255,255,255,.72)}.ch-m.out .ch-tk.r{color:#7df3ff;filter:drop-shadow(0 0 1px rgba(0,0,0,.35))}
.ch-tk svg{width:100%;height:100%;display:block}
/* anteprima tenendo premuto */
.ch-pvO{position:fixed;inset:0;background:rgba(11,13,18,.45);z-index:2147471000;display:flex;align-items:flex-end;justify-content:center;padding:10px;padding-bottom:calc(10px + var(--sab,0px));animation:chpvIn .14s ease-out}
@media(min-width:700px){.ch-pvO{align-items:center}}
@keyframes chpvIn{from{opacity:0}to{opacity:1}}
.ch-pv{background:var(--bg);border-radius:20px;width:100%;max-width:480px;max-height:72vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.ch-pvH{display:flex;gap:10px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line);font-weight:800}
.ch-pvH .ch-av{width:40px;height:40px}
.ch-pvH small{display:block;font-weight:500;font-size:12px;color:var(--mut)}
.ch-pvB{overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:6px;background:linear-gradient(var(--ice2),var(--bg));min-height:90px}
.ch-pvB .ch-m{max-width:88%}
.ch-pvF{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--line);flex-wrap:wrap}
.ch-pvF .btn{flex:1}
.ch-pvN{font-size:12px;color:var(--mut);padding:0 14px 8px}
/* conferme di lettura (impostazione del coach) */
.ch-rrB{position:fixed;inset:0;background:rgba(11,13,18,.45);z-index:2147471000;display:flex;align-items:center;justify-content:center;padding:14px}
.ch-rrB>div{background:var(--bg);border-radius:18px;padding:18px;max-width:440px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.ch-rrB label{display:flex;gap:10px;align-items:flex-start;font-weight:600;margin:12px 0;cursor:pointer}
.ch-rrB input{width:20px;height:20px;margin-top:2px;flex:none}

.ch-empty{margin:auto;text-align:center;opacity:.65;padding:20px;max-width:320px}
@media(max-width:900px){.ch-wrap{grid-template-columns:1fr;height:calc(100vh - 250px);height:calc(100dvh - 118px - var(--sab));min-height:380px;scroll-margin-top:8px}body.nv-h .ch-wrap,body:not(.nv-b) .ch-wrap{height:calc(100dvh - 40px)}
/* segnalazione #12: in alto a destra ci sono Cerca e il profilo (fissi): la chat aperta parte sotto di loro, così il nome e il primo messaggio non finiscono coperti */
.ch-wrap{scroll-margin-top:calc(env(safe-area-inset-top,0px) + 62px);height:calc(100dvh - 172px - var(--sab))}body.nv-h .ch-wrap,body:not(.nv-b) .ch-wrap{height:calc(100dvh - 94px)}.ch-ft{display:none}.ch-wrap.th .ch-list{display:none}.ch-wrap:not(.th) .ch-th{display:none}.ch-back{display:block}}
`;
document.head.appendChild(st);

const ini = n => (String(n || '?').trim()[0] || '?').toUpperCase();
const tm = d => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const dy = d => new Date(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
const itErr = m => (window.ACCORE ? window.ACCORE.errIt(m) : m);

async function init() {
  /* r209: mai pagina bianca su Messaggi all'avvio: struttura subito, la lista arriva appena c'è la sessione */
  if (root && !root.innerHTML.trim()) root.innerHTML = '<div class="c"><h2 style="margin:0 0 6px">Messaggi</h2><p class="note">Apro le tue chat…</p></div>';
  if (!CFG.url) { try { const r = await fetch('/api/config'); if (r.ok) Object.assign(CFG, await r.json()); } catch (e) {} }
  // r177 (Mirko 18/12 «messaggi non attivati»): se supabase.js non è arrivato (rete/cache mista
  // dopo una release) la chat restava morta con «si sta attivando». Ora ricarica la libreria
  // con cache-bust e riprova, invece di fermarsi.
  for (let i = 0; i < 3 && !window.supabase; i++) {
    root.innerHTML = '<div class="c"><p>Collego i messaggi…</p></div>';
    await new Promise(res => { const sc = document.createElement('script'); sc.src = '/supabase.js?retry=' + Date.now(); sc.onload = res; sc.onerror = res; document.head.appendChild(sc); setTimeout(res, 8000); });
  }
  if (!CFG.url || !CFG.key || !window.supabase) { root.innerHTML = '<div class="c"><p>Messaggi non collegati: controlla la connessione.</p><button class="btn" id="chRetry">Riprova</button></div>'; const rb = $('chRetry'); if (rb) rb.onclick = () => init(); return; }
  const VA = window.VIEWAS && window.VIEWAS.frame; // vista «come il cliente»: chiave di sessione a parte, così la sessione del coach (stessa origine) non sente nulla
  sb = window.supabase.createClient(CFG.url, CFG.key, { auth: Object.assign({ persistSession: true, autoRefreshToken: true, detectSessionInUrl: !VA }, VA ? { storageKey: 'dc-viewas-auth' } : {}) });
  // Esci chiude solo questo dispositivo: con lo scope predefinito (global) uscire dal telefono revocava anche
  // la sessione del tablet, che restava aperta a vista ma ogni chiamata al server falliva (session_not_found).
  { const so = sb.auth.signOut.bind(sb.auth); sb.auth.signOut = (o) => { if (window.AUTHGUARD) AUTHGUARD.markManualLogout('sb-signout'); return so(Object.assign({ scope: 'local' }, o || {})); }; }
  // «Vedi come il cliente» (viewas.js): dentro il riquadro si entra con la sessione in sola lettura del cliente
  if (window.VIEWAS && window.VIEWAS.frame) {
    if (window.VIEWAS.expired) { root.innerHTML = '<div class="c"><h2>Vista scaduta</h2><p>Chiudi questa vista e riaprila dalla scheda del cliente.</p></div>'; return; }
    try { await sb.auth.setSession({ access_token: window.VIEWAS.at, refresh_token: window.VIEWAS.rt }); } catch (e) {}
  }
  if (window.VIDSHRINK && VIDSHRINK.wrap) VIDSHRINK.wrap(sb); // ogni video si comprime prima di partire, da qualunque sezione (vidshrink.js)
  if (window.SIGCACHE) window.SIGCACHE(sb); // indirizzi firmati delle foto riusati finché valgono (swr.js)
  sb.auth.onAuthStateChange((ev, s) => {
    const u = s && s.user;
    if (window.AUTHGUARD) AUTHGUARD.log('auth-event:' + ev, { hasUser: !!u });
    if (VA) { if ((u && u.id) !== (me && me.id)) { me = u || null; boot(); } return; }
    // P0.A: mai logout spontaneo su errori transitori di rete/refresh; mai cambio ruolo silenzioso da altra scheda
    if (!u && me && window.AUTHGUARD && !AUTHGUARD.isManualLogout()) {
      AUTHGUARD.verifyBeforeSignOut(sb, recU => { me = recU; }, () => { me = null; boot(); });
      return;
    }
    if (u && me && u.id !== me.id && window.AUTHGUARD && AUTHGUARD.checkCrossTabSwitch(u, () => { me = u; boot(); })) return;
    if ((u && u.id) !== (me && me.id)) { me = u || null; boot(); }
  });
  /* r201: su alcuni telefoni (app Android, WebView) getSession può restare appeso per sempre (blocco di sessione mai
     rilasciato): la pagina restava vuota, "Non sei collegato" e Accedi non portava a niente. Dopo 5 s si usa la sessione
     salvata sul dispositivo se ancora valida, altrimenti si mostra il modulo di accesso. */
  const stored = () => { try { const k = Object.keys(localStorage).find(x => /^sb-.*-auth-token$/.test(x) && !/viewas/.test(x)); const o = k && JSON.parse(localStorage.getItem(k) || 'null'); const ss = o && (o.currentSession || o); return ss && ss.user && ss.expires_at && ss.expires_at * 1000 > Date.now() ? ss.user : null; } catch (e) { return null; } };
  const res = await Promise.race([sb.auth.getSession().then(r => ({ ok: true, r })).catch(() => ({ ok: false })), new Promise(r => setTimeout(() => r({ ok: false, slow: true }), 5000))]);
  if (res.ok) me = res.r.data && res.r.data.session ? res.r.data.session.user : null;
  else { me = VA ? null : stored(); if (window.PERF && PERF.log) try { PERF.log('getSession-' + (res.slow ? 'lento' : 'errore')); } catch (e) {} }
  boot();
}

async function boot() {
  if (chan) { sb.removeChannel(chan); chan = null; }
  /* r341: all'avvio boot() può girare due volte per la stessa persona (sessione + evento di accesso): la seconda non chiude la chat
     che una notifica ha già aperto */
  const again = !!me && bootFor === me.id; bootFor = me ? me.id : null;
  prof = null; if (!again) { peers = []; cur = null; msgs = []; TH.clear(); }
  if (!me) { authFlow = true; landed = false; window.DC = { sb, me: null, prof: null };
    document.querySelectorAll('.dcSnap').forEach(x => x.remove()); document.querySelectorAll('.view[data-snap]').forEach(x => x.removeAttribute('data-snap')); delete document.body.dataset.snapRoute;
    dispatchEvent(new Event('dc-auth'));
    if (location.hash !== '#messaggi') { forcedMsg = true; location.hash = '#messaggi'; }
    return authView(); }
  try { localStorage.setItem('dcSignedIn', '1'); } catch (e) {} // chi è già entrato una volta riparte da «Ho già la password»
  let p = null; const who = me.id;
  // profilo dell'ultima visita: l'app parte subito con quello, il profilo aggiornato arriva in sottofondo
  const cached = window.SWR ? await window.SWR.get('prof:' + who) : null;
  if (cached && me && me.id === who) { prof = cached; window.DC = { sb, me, prof }; if (!peers.length) restorePeers(); /* r341: contatti già noti, la chat di una notifica si apre senza aspettare l'elenco */ dispatchEvent(new Event('dc-auth')); landDash(); }
  for (let i = 0; i < 4 && !p; i++) { const r = await sb.from('profiles').select('*').eq('id', who).maybeSingle(); p = r.data; if (!p && i === 1) { try { await sb.rpc('ensure_my_profile'); } catch (e) {} } if (!p) await new Promise(r => setTimeout(r, 600)); }
  if (!me || me.id !== who) return; // nel frattempo è cambiato utente: ci pensa l'altro boot
  if (!p) { if (cached) return; root.innerHTML = '<div class="c"><p>Profilo non trovato.</p><button class="btn" id="chOut">Esci</button></div>'; $('chOut').onclick = () => sb.auth.signOut(); return; }
  if (p.deleted_at) { // AW: account eliminato dal professionista: nessun accesso, messaggio chiaro
    if (window.SWR) window.SWR.set('prof:' + who, p);
    root.innerHTML = '<div class="c"><h2>Account eliminato</h2><p>Il tuo account è stato eliminato dal tuo professionista. I tuoi dati restano conservati in archivio per 30 giorni: se si tratta di un errore, contatta il tuo professionista e chiedi il ripristino entro quel termine.</p><button class="btn" id="chOut">Esci</button></div>';
    $('chOut').onclick = () => sb.auth.signOut(); return;
  }
  if (window.SWR) window.SWR.set('prof:' + who, p);
  if (window.AUTHGUARD && !(window.VIEWAS && window.VIEWAS.frame)) AUTHGUARD.lockIdentity(who, p.role);
  if (cached && cached.role === p.role && cached.pro_id === p.pro_id) { prof = Object.assign(window.DC.prof, p); for (const k in prof) if (!(k in p)) delete prof[k]; dispatchEvent(new Event('dc-prof')); }
  else { prof = p; window.DC = { sb, me, prof }; dispatchEvent(new Event('dc-auth')); }
  landDash(); // login appena completato dal form in Messaggi (o link di accesso): Dashboard, mai restare su Messaggi
  // r175 istantaneo: ultimo elenco chat subito da cache per utente, aggiornamento in sottofondo senza svuotare
  if (!peers.length || !cur) restorePeers();
  render(!!(cur && $('chMs')));
  subscribe();
  markDelivered();
  loadPeers().then(() => { if (me && me.id === who) render(true); });
}

function authView() {
  const cc = coachCode();
  root.innerHTML = `<div class="c ch-auth">
    <div class="ch-seg"><button type="button" data-m="in" class="${mode === 'in' ? 'on' : ''}">Ho già la password</button><button type="button" data-m="generic" class="${mode === 'generic' ? 'on' : ''}">Prima volta qui</button>${mode === 'first' ? '<button type="button" data-m="first" class="on">Link personale</button>' : `<button type="button" data-m="up" class="${mode === 'up' ? 'on' : ''}">Nuovo account</button>`}</div>
    ${mode === 'generic' ? `<h2 style="margin:0 0 4px">Prima volta nell'app</h2><p class="note" style="margin:0 0 8px">${genCoach ? 'Il tuo coach è <b>' + esc(genCoach) + '</b>. ' : ''}Scrivi nome e cognome e l'email che hai dato al tuo coach, poi <b>scegli tu una password</b> (almeno 8 caratteri): da ora in poi entrerai con quella. Se il coach ti ha già iscritto, la prima volta si entra dal <b>link personale</b> che ti manda lui.</p>` : ''}
    ${mode === 'in' ? '<p class="note" style="margin:0 0 8px">Non hai ancora scelto una password? Tocca <b>Prima volta qui</b>.</p>' : ''}
    ${mode === 'first' ? (persInfo && persInfo.ok ? `<h2 style="margin:0 0 4px">Ciao ${esc(persInfo.name || '')}</h2><p class="note" style="margin:0 0 8px">${persInfo.mode === 'rigenera' ? 'Imposta una nuova password per entrare nel tuo profilo: non serve ricordare la vecchia.' : 'Il tuo coach ' + esc(persInfo.coach_name || '') + ' ti ha già iscritto: imposta la tua password ed entri subito nel tuo profilo.'}</p>` : firstTok && firstEmail ? '<p class="note" style="margin:8px 0 0">Il tuo coach ti ha già iscritto. Scegli la password che userai da ora in poi.</p>' : firstTok && firstEmail === '' ? '<p class="note" style="margin:8px 0 0">Questo link non è più valido: forse la password è già stata scelta (usa Accedi) oppure il coach ha creato un link nuovo. Se non riesci a entrare scrivi al tuo coach.</p>' : '<p class="note" style="margin:8px 0 0">Primo accesso con link personale: se il tuo coach ti ha già iscritto lui, apri il link personale che ti ha mandato e lì scegli la password. Senza quel link il primo accesso non si può fare, per proteggere il tuo account. Se invece nessuno ti ha iscritto, usa «Registrati con il codice del tuo coach».</p>') : ''}
    ${mode === 'first' && !(firstTok && (firstEmail || (persInfo && persInfo.ok))) ? '' : `<form class="ch-f" id="chF" autocomplete="on">
    ${mode === 'up' ? `<div class="ch-role"><button type="button" data-r="client" class="${upRole === 'client' ? 'on' : ''}"><b>Sono un cliente</b><span>Seguo un percorso con un coach</span></button><button type="button" data-r="pro" class="${upRole === 'pro' ? 'on' : ''}"><b>Sono un professionista</b><span>Coach, nutrizionista, trainer · 30 giorni gratis</span></button></div>
    <label>Nome e cognome<input id="chN" required autocomplete="name"></label>` : ''}
    ${mode === 'generic' ? '<label>Nome e cognome<input id="chN" required autocomplete="name"></label>' + (genCode ? '' : '<label>Codice del tuo coach<input id="chGC" required placeholder="es. 4F9A2C" style="text-transform:uppercase" autocomplete="off"></label>') : ''}
    <label>Email<input id="chE" type="email" required autocomplete="email"></label>
    <label>${mode === 'first' ? (persInfo && persInfo.mode === 'rigenera' ? 'Nuova password (almeno 8 caratteri)' : 'Imposta la tua password (almeno 8 caratteri)') : mode === 'generic' ? 'Scegli una password (almeno 8 caratteri)' : 'Password'}<input id="chP" type="password" required minlength="${mode === 'in' ? 6 : 8}" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}"></label>
    ${mode === 'first' ? '<label>Ripeti la password<input id="chP2" type="password" required minlength="8" autocomplete="new-password"></label>' : ''}
    ${mode === 'up' && upRole === 'client' ? `<label>Codice del tuo coach (già inserito se arrivi dal suo link)<input id="chC" value="${esc(cc)}" placeholder="es. 4F9A2C" style="text-transform:uppercase"></label><p class="note" style="margin:4px 0 0">Con il codice valido il tuo account nasce già collegato al coach, senza altri passaggi. Senza codice entri in modalità autonoma: usi l'app da solo, con prova gratuita dei piani clienti. Potrai collegarti a un coach quando vuoi.</p><div class="ch-ok" id="chCoachOk"></div>` : ''}
    ${mode === 'up' && upRole === 'pro' ? '<p class="note" style="margin:4px 0 0">Registrazione professionista: crei il tuo studio e ricevi il tuo codice coach da dare ai clienti.</p>' : ''}
    <div class="ch-err" id="chErr" role="alert"></div>
    <button class="btn" style="width:100%" id="chGo">${mode === 'up' ? 'Crea account' : mode === 'first' ? (persInfo && persInfo.mode === 'rigenera' ? 'Rigenera la password e entra' : 'Imposta la password e entra') : mode === 'generic' ? 'Entra' : 'Entra'}</button>
    ${mode === 'in' && window.RECUPERA ? '<button type="button" class="btn ghost" style="width:100%;margin-top:8px" id="chLost">Password dimenticata?</button>' : ''}
    <p class="note" style="margin:8px 0 0;font-size:12.5px">${mode === 'in' ? '' : 'Serve avere almeno 18 anni. Al primo accesso ti chiediamo i consensi. '}<a href="/privacy.html" target="_blank" rel="noopener">Informativa privacy e termini</a></p>
    </form>`}</div>`;
  if (mode === 'first' && firstTok && !persTried) {
    persTried = true;
    sb.rpc('ac_personal_info', { p_token: firstTok }).then(r => {
      if (r && !r.error && r.data && r.data.ok) { persInfo = r.data; firstEmail = r.data.email || ''; if (mode === 'first') authView(); return; }
      /* AM non ancora attivo o token legacy: percorso AC esistente */
      sb.rpc(firstTok.startsWith('ac1.') ? 'ac_first_info' : 'first_access_info', { p_token: firstTok }).then(r2 => { firstEmail = (r2 && r2.data) || ''; if (mode === 'first') authView(); });
    });
  }
  if (mode === 'generic' && genCode && genCoach === null) {
    genCoach = '';
    sb.rpc('ac_generic_info', { p_coach_code: genCode }).then(r => {
      if (r && !r.error && r.data && r.data.ok) { genCoach = r.data.coach_name || ''; if (mode === 'generic') authView(); return; }
      sb.rpc('coach_code_check', { p_code: genCode }).then(r2 => { if (r2 && r2.data && r2.data.ok) { genCoach = r2.data.name || ''; if (mode === 'generic') authView(); } });
    });
  }
  if ($('chE') && keepEmail && !$('chE').value) $('chE').value = keepEmail;
  if ($('chE') && mode === 'first' && firstEmail) { $('chE').value = firstEmail; $('chE').readOnly = true; }
  root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { if ($('chE')) keepEmail = $('chE').value.trim() || keepEmail; mode = b.dataset.m; authView(); });
  root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { upRole = b.dataset.r; authView(); });
  if (!$('chF')) return;
  if ($('chLost')) $('chLost').onclick = () => window.RECUPERA.ask($('chE').value.trim()); // recupero via email o telefono (recupera.js, Davide 30/12)
  $('chF').onsubmit = async e => {
    e.preventDefault(); const err = $('chErr'); err.textContent = ''; $('chGo').disabled = true;
    const email = $('chE').value.trim(), password = $('chP').value;
    try {
      if (mode === 'generic') {
        const name = $('chN').value.trim();
        if (!genCode && $('chGC')) { genCode = (window.ACCORE ? window.ACCORE.normCode($('chGC').value) : $('chGC').value.trim().toUpperCase()); if (!genCode) throw new Error('Scrivi il codice del tuo coach.'); try { localStorage.setItem('coachCode', genCode); } catch (e) {} }
        const vErr = window.ACCORE ? window.ACCORE.validateGeneric({ name, email, password }) : '';
        if (vErr) throw new Error(vErr);
        const r = await sb.rpc('ac_generic_claim', { p_coach_code: genCode, p_name: name, p_email: email, p_password: password });
        if (r.error) throw r.error;
        const d = r.data || {};
        if (d.error) throw new Error(d.error);
        if (d.mode === 'personal') { // già iscritto dal coach e mai entrato: la password si sceglie solo dal link personale
          const s = await sb.auth.signInWithPassword({ email, password });
          if (!s.error) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} return; }
          const cn = d.coach_name || 'il tuo coach';
          throw new Error(`Il tuo profilo è già pronto. Per proteggerlo, la prima volta si entra dal link personale: chiedilo a ${cn}, aprilo e scegli lì la password. Se nome ed email sono quelli registrati, ${cn} riceve adesso un avviso per mandartelo.`);
        }
        if (!d.mode) throw new Error('Dati non riconosciuti: controlla nome, email e coach.');
        try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
        const { error } = await sb.auth.signInWithPassword({ email: d.email || email, password });
        if (error) { const x = new Error(d.mode === 'signin' ? 'Con questa email hai già scelto una password: usa «Ho già la password».' : 'Email o password sbagliate.'); x.hint = d.mode !== 'signin'; throw x; }
      } else if (mode === 'first') {
        if (password !== $('chP2').value) throw new Error('Le due password non coincidono');
        let claimEmail = null;
        if (persInfo && persInfo.ok) {
          const r = await sb.rpc('ac_personal_claim', { p_token: firstTok, p_password: password, p_email: persInfo.needs_email ? email : null });
          if (r.error) throw r.error;
          if (!r.data || !r.data.ok) throw new Error('Questo link non è più valido: usa Accedi. Se non ricordi la password scrivi al tuo coach.');
          claimEmail = r.data.email;
        } else {
          const r = await sb.rpc(firstTok.startsWith('ac1.') ? 'ac_first_claim' : 'first_access_claim', { p_token: firstTok, p_pwd: password }); if (r.error) throw r.error;
          if (!r.data) throw new Error('Questo link non è più valido: usa Accedi. Se non ricordi la password scrivi al tuo coach.');
          claimEmail = r.data;
        }
        try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
        const { error } = await sb.auth.signInWithPassword({ email: claimEmail, password }); if (error) throw error;
      } else if (mode === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) { const x = new Error(error.message); x.hint = true; x.toGeneric = /Invalid login|sbagliat/i.test(error.message || ''); throw x; }
      } else {
        const coach = upRole === 'client' ? (window.ACCORE ? window.ACCORE.normCode($('chC').value) : ($('chC').value || '').trim().toUpperCase()) : '';
        let coachCheck = null;
        if (coach) { try { const cr = await sb.rpc('coach_code_check', { p_code: coach }); if (!cr.error) coachCheck = cr.data; } catch (e) {} }
        const vErr = window.ACCORE ? window.ACCORE.validateSignup({ role: upRole, name: $('chN').value, email, password, coach, coachCheck }) : '';
        if (vErr) throw new Error(vErr);
        if (coach && coachCheck && coachCheck.ok && $('chCoachOk')) $('chCoachOk').textContent = 'Codice valido: ti colleghi a ' + (coachCheck.name || 'il tuo coach') + '.';
        if (coach) try { localStorage.setItem('coachCode', coach); } catch (e) {}
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { role: upRole, name: $('chN').value.trim(), coach }, emailRedirectTo: location.origin + '/#oggi' } });
        if (error) throw error;
        if (!data.session) { const r2 = await sb.auth.signInWithPassword({ email, password }); if (!r2.error) return; }
        if (!data.session) { err.className = 'ch-ok'; err.textContent = 'Account creato. Ti ho mandato una mail: apri il link per confermarla, poi torna qui e accedi.'; mode = 'in'; }
      }
    } catch (x) {
      if (mode === 'generic' && $('chGC') && /Link non valido/.test(x.message || '')) { genCode = ''; x = new Error('Codice del coach non trovato: controllalo.'); }
      err.className = 'ch-err';
      if (x.toGeneric) { err.innerHTML = esc(itErr(x.message || String(x))) + '<br><b>È la prima volta che entri?</b> Non hai ancora una password: <button type="button" class="chip" id="chToGen" style="margin-top:6px">Scegli la tua password</button>'; $('chToGen').onclick = () => { keepEmail = email; mode = 'generic'; authView(); }; }
      else err.textContent = itErr(x.message || String(x)) + (x.hint ? (mode === 'generic' ? ' Se non ricordi la password, chiedi al tuo coach il tuo link personale: da lì la rigeneri subito.' : '') : '');
    }
    $('chGo') && ($('chGo').disabled = false);
  };
}

/* ultimi messaggi per la lista: con id, trascrizione e consegna (spunte); senza la colonna delivered_at (SQL step 56 non ancora eseguito) riprova senza */
let hasDeliv = true;
async function lastMsgs(f, col, n) {
  const base = col + ',id,sender,body,kind,file_name,duration,created_at,read_at'; // r175 leggera: niente transcript nell'elenco
  let r = hasDeliv ? await f(sb.from('messages').select(base + ',delivered_at')).order('created_at', { ascending: false }).limit(n) : { error: 1 };
  if (r.error) { if (hasDeliv && /delivered_at/.test((r.error && r.error.message) || '')) hasDeliv = false; r = await f(sb.from('messages').select(base)).order('created_at', { ascending: false }).limit(n); }
  return r.data || [];
}
/* consegnato: appena l'app di chi riceve li ha caricati (qualunque sezione), i messaggi a lui diretti passano a due spunte */
async function markDelivered(ids) {
  if (!hasDeliv || !me || !prof) return;
  // funzione sul database (SQL step 56b): segna solo i messaggi ricevuti da me, mai i miei
  try { const r = await sb.rpc('mark_delivered', { p_ids: ids || null }); if (r && r.error && /mark_delivered|function|delivered_at/i.test(r.error.message || '')) console.warn('[chat] consegna non segnata', r.error.message); } catch (e) {}
}
let peersState = 'idle', peersAt = 0; // r161: idle|loading|ok|error — lista vuota solo dopo carico riuscito con zero contatti
/* r175 cache elenco per utente: clic Messaggi mostra subito l'ultimo stato */
const peersKey = () => 'dc-peers:' + (me && me.id);
function savePeers() { try { if (!me) return; localStorage.setItem(peersKey(), JSON.stringify({ t: Date.now(), peers: peers.slice(0, 200).map(p => ({ id: p.id, name: p.name, created_at: p.created_at, avatar_url: p.avatar_url, avatar_path: p.avatar_path, unread: p.unread || 0, last: p.last ? { id: p.last.id, sender: p.last.sender, body: String(p.last.body || '').slice(0, 240), kind: p.last.kind, file_name: p.last.file_name, duration: p.last.duration, created_at: p.last.created_at, read_at: p.last.read_at, delivered_at: p.last.delivered_at } : null })) })); } catch (e) {} }
const peerTime = p => String((p.last && p.last.created_at) || p.created_at || '');
function sortPeers() { peers.sort((a, b) => (!!b.unread - !!a.unread) || (!!b.last - !!a.last) || peerTime(b).localeCompare(peerTime(a))); } // r185: da leggere recenti in cima, senza messaggi in fondo
function seedClientPeer() { if (prof && prof.role !== 'pro' && prof.pro_id && !peers.find(x => x.id === prof.pro_id)) peers = [{ id: prof.pro_id, name: 'Il tuo coach', unread: 0, last: null }]; }
function restorePeers() { try { const o = JSON.parse(localStorage.getItem(peersKey()) || 'null'); if (o && Array.isArray(o.peers) && o.peers.length) { peers = o.peers; sortPeers(); peersState = 'ok'; peersAt = o.t || 0; } } catch (e) {} seedClientPeer(); }
let peersPending=false;
addEventListener('dc-rest-revalidated', e => { const t = e.detail && e.detail.table; if (t !== 'messages' || !prof) return; if (peersState === 'loading') { peersPending = true; return; } loadPeers().then(() => { if (location.hash === '#messaggi') { render(true); syncOpen(); } badge(); }); });
async function loadPeers() {
  if (peersState === 'loading') return;
  peersState = 'loading';
  for (let i = 0; ; i++) {
    try { await Promise.race([loadPeersOnce(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout chat')), 8000))]); peersState = 'ok'; peersAt = Date.now(); savePeers(); badge(); if(location.hash==='#messaggi')loadGroups();else setTimeout(loadGroups,1800); /* r213 gruppi non competono con prima apertura altre sezioni */ if (peersPending) { peersPending = false; peersState = 'idle'; return loadPeers(); } return; }
    catch (e) {
      seedClientPeer(); if (i >= 2) { peersState = peers.length ? 'ok' : 'error'; return; }
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}
async function loadPeersOnce() {
  // r175: query in parallelo e leggere — profili minimi, ultimi 250 messaggi per anteprima,
  // non letti separati (solo id mittente) così il conteggio resta esatto anche con storico lungo
  if (prof.role === 'pro') {
    const [pr, m, un] = await Promise.all([
      sb.from('profiles').select('id,name,created_at,deleted_at,avatar_url,avatar_path').eq('pro_id', me.id).order('created_at'),
      lastMsgs(c => c.eq('pro_id', me.id), 'client_id', 250),
      sb.from('messages').select('client_id,sender,created_at').eq('pro_id', me.id).neq('sender', me.id).is('read_at', null).order('created_at',{ascending:false}).limit(1000)
    ]);
    let _pr = pr;
    if (_pr.error) _pr = await sb.from('profiles').select('id,name,created_at').eq('pro_id', me.id).order('created_at');
    if (_pr.error) throw _pr.error;
    const data = (_pr.data || []).filter(x => !x.deleted_at);
    const lastBy = {}, unBy = {};
    (m || []).forEach(x => { if (!lastBy[x.client_id]) lastBy[x.client_id] = x; });
    ((un && un.data) || []).forEach(x => { unBy[x.client_id] = (unBy[x.client_id] || 0) + 1; });
    peers = data.map(p => Object.assign(p, { last: lastBy[p.id] || (peers.find(o => o.id === p.id) || {}).last || null, unread: un && !un.error ? (unBy[p.id] || 0) : ((peers.find(o => o.id === p.id) || {}).unread || 0) }));
    sortPeers();
  } else if (prof.pro_id) {
    seedClientPeer(); const prev = peers[0] || {};
    const [prR, mR, unR] = await Promise.allSettled([
      /* r207: la colonna profiles.showcase non esiste: la richiesta tornava 400 e il cliente vedeva «il database sta rispondendo lentamente» */
      sb.from('profiles').select('id,name,created_at,avatar_url,avatar_path,avatar_ai_url,prefs,ai,read_receipts').eq('id', prof.pro_id).maybeSingle(),
      lastMsgs(c => c.eq('client_id', me.id).eq('pro_id', prof.pro_id), 'pro_id', 30),
      sb.from('messages').select('id').eq('client_id', me.id).eq('pro_id', prof.pro_id).neq('sender', me.id).is('read_at', null).limit(200)
    ]);
    let _p = prR.status === 'fulfilled' ? prR.value : null;
    const m = mR.status === 'fulfilled' ? mR.value : null;
    const un = unR.status === 'fulfilled' ? unR.value : null;
    if (!_p || _p.error) _p = await sb.from('profiles').select('id,name').eq('id', prof.pro_id).maybeSingle().catch(() => null);
    peers = [Object.assign({}, prev, (_p && !_p.error && _p.data) || {}, { id: prof.pro_id })];
    if (!peers[0].name) peers[0].name = 'Il tuo coach';
    peers[0].last = (m || [])[0] || prev.last || null;
    peers[0].unread = un && !un.error ? (un.data || []).length : (prev.unread || 0);
    if ((!_p || _p.error) && !m) throw (_p && _p.error) || new Error('chat non caricata');
  } else peers = [];
}

// Trasparenza AI: ogni messaggio del coach porta sender_type ('coach' = scritto dal coach, 'ai' = Coach AI/automazioni/benvenuto)
const senderKind = m => m.sender === m.client_id ? 'client' : (m.sender_type === 'ai' || m.kind === 'welcome' ? 'ai' : 'coach');
const avUrl = (p, ai) => { if (!p) return ''; const pf = p.prefs || {}; return (ai ? (p.avatar_ai_url || pf.avatar_ai_url) : '') || p.avatar_url || pf.avatar_url || p.avatar_path || (p.showcase && p.showcase.photo) || ''; };
/* Le immagini profilo possono essere URL pubblici o percorsi nello storage privato (bucket media):
   i percorsi vengono risolti con URL firmati dopo il render, con cache. */
const avCache = {};
const avIsUrl = u => /^(https?:|data:|blob:)/.test(String(u || ''));
async function resolveAvatars(scope) { const els = (scope || document).querySelectorAll('[data-avpath]'); for (const el of els) { const path = el.dataset.avpath; if (!path) continue; try { let u = avCache[path]; if (!u) { let r = await sb.storage.from('media').createSignedUrl(path, 3600); u = (r.data && r.data.signedUrl) || ''; if (!u) { r = await sb.storage.from('files').createSignedUrl(path, 3600); u = (r.data && r.data.signedUrl) || ''; } if (u) avCache[path] = u; } if (u) { el.src = u; el.removeAttribute('data-avpath'); } } catch (e) { console.warn('[chat] avatar non risolto', e); } } }
const avHtml = (p, ai) => { const u = avUrl(p, ai); const img = u ? (avIsUrl(u) ? `<img src="${esc(u)}" alt="">` : `<img data-avpath="${esc(u)}" alt="">`) : esc(ini(p && p.name)); return `<span class="ch-av">${img}${ai ? '<span class="aib">AI</span>' : ''}</span>`; };
const proProf = () => prof.role === 'pro' ? prof : (peers.find(x => x.id === cur) || peers[0] || null);
const aiName = pp => { const n = pp && pp.ai && String(pp.ai.nome || '').trim(); return n ? (/\bAI\b/i.test(n) ? n : n + ' · Coach AI') : 'Coach AI'; };
function idRow(m) { const k = senderKind(m); if (k === 'client') return ''; const pp = proProf(); return k === 'ai' ? `<div class="ch-id">${avHtml(pp, true)}<span class="who-ai">${esc(aiName(pp))}</span></div>` : `<div class="ch-id">${avHtml(pp, false)}<span>${esc((pp && pp.name) || 'Il tuo coach')}</span></div>`; }
async function insMsg(row) { const st = row.sender === row.pro_id ? 'coach' : 'client'; const r = await sb.from('messages').insert({ ...row, sender_type: st }).select().single(); if (!r.error) return r; if (/sender_type/.test(r.error.message || '')) return sb.from('messages').insert(row).select().single(); return r; }

/* Spunte come WhatsApp: una = inviato (salvato), due grigie = consegnato sul dispositivo di chi riceve, due azzurre = letto.
   Il professionista vede sempre le conferme dei clienti (il cliente non può toglierle); i clienti vedono quelle del coach
   solo se il coach le lascia attive (profiles.read_receipts, predefinito sì). */
const TK1 = '<svg viewBox="0 0 16 11" aria-hidden="true"><path d="M1.5 6.2l3 3 7-8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TK2 = '<svg viewBox="0 0 20 11" aria-hidden="true"><path d="M1 6.2l3 3 7-8M8.6 8.4l.8.8 7-8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const seeRead = () => !prof || prof.role === 'pro' || !peers[0] || peers[0].read_receipts !== false;
function tickHtml(m, see) {
  if (!m || m.pending || String(m.id || '').startsWith('tmp')) return '';
  const rd = !!m.read_at && (see != null ? see : seeRead()), dl = !!(m.delivered_at || m.read_at);
  if (rd) return `<span class="ch-tk r" title="Letto${m.read_at ? ' alle ' + tm(m.read_at) : ''}" aria-label="Letto">${TK2}</span>`;
  if (dl) return `<span class="ch-tk d" title="Consegnato" aria-label="Consegnato">${TK2}</span>`;
  return `<span class="ch-tk s" title="Inviato" aria-label="Inviato">${TK1}</span>`;
}
window.CHTICK = tickHtml;
const pair = () => prof.role === 'pro' ? { client_id: cur, pro_id: me.id } : { client_id: me.id, pro_id: cur };

const MSG_PAGE = 150; // AK perf: ultimi messaggi subito, storico a richiesta
let msgOlderDone = false;
/* r341 (Davide 27/12, «clicco la notifica e il messaggio non c'è»): perf.js rispondeva con la copia salvata della conversazione e,
   quando arrivava quella vera, si ridisegnava solo l'elenco. Ora la chat aperta mostra subito gli ultimi messaggi visti (TH in memoria,
   SWR sul dispositivo) e chiede SEMPRE al server quelli nuovi (id > -1 salta la cache di perf.js), aggiungendoli sotto gli occhi. */
const TH = new Map(), TH_KEEP = 60;
let thWait = null, thSlow = false, thErr = null, thRun = null, thOld = new Set(), bootFor = null;
const thKey = id => 'chmsg:' + (me && me.id) + ':' + id;
function thSave(id, L) { const k = L.filter(m => !m.pending && !String(m.id).startsWith('tmp')).slice(-TH_KEEP); TH.set(id, k); if (window.SWR && me) SWR.set(thKey(id), k); }
/* messaggi della chat aperta, freschi dal server. Due richieste insieme per la stessa chat diventano una */
function loadMsgs() {
  if (!cur || !prof) return Promise.resolve();
  if (thRun && thWait === cur) return thRun;
  const p = loadMsgsNow(cur).finally(() => { if (thRun === p) thRun = null; });
  return thRun = p;
}
async function loadMsgsNow(who) {
  const p = pair();
  thWait = who; thSlow = false; thErr = null; thOld = new Set(msgs.map(m => m.id));
  const slow = setTimeout(() => { if (thWait === who && cur === who) { thSlow = true; render(true); } }, 500);
  const ask = async ms => {
    let q = sb.from('messages').select('*').eq('client_id', p.client_id).eq('pro_id', p.pro_id).gt('id', -1).order('created_at', { ascending: false }).limit(MSG_PAGE);
    if (q.retry) q = q.retry(false); // le riprove le decide il ciclo qui sotto, senza le attese lunghe della libreria
    if (q.abortSignal && window.AbortSignal && AbortSignal.timeout) q = q.abortSignal(AbortSignal.timeout(ms)); // tornando in primo piano la connessione vecchia può essere morta: si riprova presto
    try { const r = await q; return r.error ? null : r.data; } catch (e) { return null; }
  };
  let data = null;
  for (const ms of [6000, 20000]) { data = await ask(ms); if (data || cur !== who) break; if (navigator.onLine === false) break; await new Promise(r => setTimeout(r, 400)); }
  if (data && !data.length && thOld.size && cur === who) data = await ask(20000); // un vuoto su una chat piena va confermato
  clearTimeout(slow);
  if (thWait === who) { thWait = null; thSlow = false; }
  if (cur !== who) return; // nel frattempo si è aperta un'altra chat
  if (!data) { thErr = who; return; } // niente rete: restano gli ultimi messaggi salvati, con «Riprova»
  data.reverse();
  const ids = new Set(data.map(m => m.id)), mine = m => m.client_id === p.client_id && m.pro_id === p.pro_id;
  const keep = msgs.filter(m => mine(m) && !ids.has(m.id) && (m.pending || !thOld.has(m.id))); // in invio, o arrivati mentre si chiedeva
  const older = data.length >= MSG_PAGE && msgs.some(m => ids.has(m.id)) ? msgs.filter(m => mine(m) && !m.pending && !ids.has(m.id) && m.created_at < data[0].created_at) : []; // storico già caricato: resta
  if (!older.length) msgOlderDone = false;
  msgs = older.concat(data, keep);
  thSave(who, msgs);
  const pe = peers.find(x => x.id === cur); if (pe) { pe.unread = msgs.filter(m => m.sender !== me.id && !m.read_at && !m.pending).length; const l = data[data.length - 1]; if (l && (!pe.last || String(pe.last.created_at || '') < l.created_at)) pe.last = l; }
  sortPeers(); badge();
  markRead();
}
/* apre una conversazione: subito con quello che c'è già, poi i messaggi nuovi appena arrivano */
async function openThread(id) {
  if (cur === id && !gCur && $('chMs')) { toEnd(); await loadMsgs(); if (cur === id) { render(true); toEnd(); } return; } // già aperta: niente ridisegno, il testo a metà resta
  cur = id; gCur = null; gMsgs = []; keepU.delete(id); mobileList = false; msgOlderDone = false;
  msgs = (TH.get(id) || []).slice(); render();
  const load = loadMsgs();
  if (!msgs.length && window.SWR) SWR.get(thKey(id)).then(L => { if (cur !== id || thWait !== id || msgs.some(m => !m.pending) || !Array.isArray(L) || !L.length) return; L.forEach(m => thOld.add(m.id)); msgs = L.concat(msgs); render(true); toEnd(); });
  await load; if (cur === id) { render(true); toEnd(); }
}
const toEnd = () => { const go = () => { const m = $('chMs'); if (m && !rec) m.scrollTop = 1e9; }; go(); requestAnimationFrame(go); const m0 = $('chMs'); setTimeout(() => { const m = $('chMs'); if (m && m === m0 && m.scrollHeight - m.scrollTop - m.clientHeight < 400) go(); }, 400); };
/* tornando nell'app (sblocco, notifica, rete di nuovo presente) il collegamento in tempo reale può aver perso dei messaggi */
let wokeAt = 0;
async function threadFresh() { const id = cur, sig = () => JSON.stringify(msgs) + thErr, a = sig(); await loadMsgs(); if (cur === id && (sig() !== a || document.querySelector('#chMs .ch-upd'))) render(true); }
function wake() {
  if (!prof || !me || document.hidden || Date.now() - wokeAt < 1500) return; wokeAt = Date.now();
  if (visible() && cur) threadFresh();
  else if (visible() && gCur) groupFresh();
  if (Date.now() - peersAt > 15000) loadPeers().then(() => render(true));
}
document.addEventListener('visibilitychange', wake); addEventListener('online', () => { wokeAt = 0; wake(); }); addEventListener('focus', wake); addEventListener('pageshow', wake);
/* se l'elenco conosce un messaggio più nuovo di quelli a schermo, la conversazione aperta si aggiorna */
function syncOpen() {
  const pe = visible() && cur && thWait !== cur && peers.find(x => x.id === cur), l = pe && pe.last; if (!l || !l.id || String(l.id).startsWith('tmp') || msgById(l.id)) return;
  const end = msgs.filter(m => !m.pending).pop(); if (end && end.created_at >= l.created_at) return;
  threadFresh();
}
async function groupFresh() {
  const g = gCur, sig = () => JSON.stringify([gMsgs, gReacts]), a = sig(); await loadGroupMsgs();
  if (gCur === g && sig() !== a && !($('gMic') && $('gMic')._mr)) renderGroup();
}
addEventListener('dc-rest-revalidated', e => { if (prof && gCur && location.hash === '#messaggi' && e.detail && e.detail.table === 'com_posts') groupFresh(); });
/* AK perf: carica i messaggi più vecchi della finestra corrente (paginazione) */
async function loadOlderMsgs() {
  if (msgOlderDone || !msgs.length) return 0;
  const p = pair();
  const first = msgs.find(m => !m.pending);
  if (!first) return 0;
  const { data } = await sb.from('messages').select('*').eq('client_id', p.client_id).eq('pro_id', p.pro_id).lt('created_at', first.created_at).order('created_at', { ascending: false }).limit(MSG_PAGE);
  const older = (data || []).reverse();
  if (older.length < MSG_PAGE) msgOlderDone = true;
  if (older.length) { msgs = older.concat(msgs); }
  return older.length;
}
window.loadOlderMsgs = loadOlderMsgs;

// conversazioni segnate "non lette": restano col numero finché non le riapri
const keepU = new Set();
async function markRead() {
  if (!visible() || !cur || keepU.has(cur)) return;
  const ids = msgs.filter(m => m.sender !== me.id && !m.read_at).map(m => m.id);
  if (!ids.length) return;
  const now = new Date().toISOString();
  msgs.forEach(m => { if (ids.includes(m.id)) m.read_at = now; });
  const pe = peers.find(x => x.id === cur); if (pe) pe.unread = 0; sortPeers(); savePeers(); badge(); if ($('chLi')) refreshList();
  const who = cur; thSave(who, msgs);
  await sb.from('messages').update({ read_at: now }).in('id', ids);
  badge();
  dispatchEvent(new CustomEvent('dc-chat-read', { detail: { cid: who, at: now } })); // finestre flottanti (fchat.js)
}
// letti da una finestra flottante (fchat.js): numeri e "letto" allineati anche qui
addEventListener('dc-fchat-read', e => { const d = e.detail || {}; if (!prof || prof.role !== 'pro' || !d.cid) return; const ids = new Set(d.ids || []); msgs.forEach(m => { if (ids.has(m.id) && !m.read_at) m.read_at = d.at; }); const pe = peers.find(x => x.id === d.cid); if (pe && pe.unread) { pe.unread = Math.max(0, pe.unread - ids.size); sortPeers(); savePeers(); badge(); if ($('chLi')) refreshList(); } });

let subOnce = null;
function subscribe() {
  const col = prof.role === 'pro' ? 'pro_id' : 'client_id';
  /* r200: boot() può girare due volte di fila (sessione + evento di accesso): un secondo .on() sullo stesso canale già
     sottoscritto mandava in errore la pagina. Si chiude il canale precedente con lo stesso nome prima di riaprirlo. */
  try { if (chan) { sb.removeChannel(chan); chan = null; } (sb.getChannels ? sb.getChannels() : []).filter(c => c.topic === 'realtime:msg-' + me.id).forEach(c => sb.removeChannel(c)); } catch (e) {}
  chan = sb.channel('msg-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `${col}=eq.${me.id}` }, async ({ new: m }) => {
    const other = prof.role === 'pro' ? m.client_id : m.pro_id;
    if (prof.role === 'pro' && !peers.find(p => p.id === other)) await loadPeers();
    const pe = peers.find(p => p.id === other);
    { const c = TH.get(other); if (c && !c.find(x => x.id === m.id)) thSave(other, c.concat(m)); }
    if (pe) { pe.last = m; if (m.sender !== me.id && !(other === cur && visible() && !keepU.has(other))) pe.unread = (pe.unread || 0) + 1; }
    if (m.sender !== me.id) try { dispatchEvent(new CustomEvent('dc-msg-in', { detail: { id: m.id } })); } catch (e) {} // pop-up del cliente (coachpop.js)
    if (m.sender !== me.id && !m.delivered_at) { m.delivered_at = new Date().toISOString(); markDelivered([m.id]); }
    const tmp = m.sender === me.id && msgs.find(x => x.pending && x.body === m.body && !x.kind);
    if (tmp) msgs[msgs.indexOf(tmp)] = m; // il mio messaggio appena inviato: sostituisce quello provvisorio
    else if (other === cur && !msgs.find(x => x.id === m.id)) { msgs.push(m); if (visible()) markRead(); }
    sortPeers(); savePeers(); badge();
    render(true);
  }).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `${col}=eq.${me.id}` }, ({ new: m }) => {
    let lc = false; peers.forEach(p => { if (p.last && String(p.last.id) === String(m.id)) { lc = lc || p.last.read_at !== m.read_at || p.last.delivered_at !== m.delivered_at || p.last.transcript !== m.transcript; Object.assign(p.last, m); } });
    const x = msgById(m.id); if (!x) { if (lc && $('chLi')) refreshList(); return; }
    const changed = lc || x.body !== m.body || x.transcript !== m.transcript || x.read_at !== m.read_at || x.delivered_at !== m.delivered_at; Object.assign(x, m); if (changed) render(true);
  }).on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'com_posts' }, ({ old: o }) => { if (o && o.id) gDrop(o.id); // eliminato da un altro: sparisce anche qui
  }).on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, ({ old: o }) => {
    if (o && o.id && msgById(o.id)) dropMsg(o.id);
  }).subscribe(st => { if (st !== 'SUBSCRIBED') return; if (subOnce === me.id) { wokeAt = 0; wake(); } subOnce = me.id; }); // tempo reale ricollegato: recupero quello che è arrivato nel mezzo
}

const visible = () => location.hash === '#messaggi' && !document.hidden;
document.addEventListener('visibilitychange', () => { if (!document.hidden && prof) markDelivered(); if (visible() && cur) markRead(); });
/* Strumenti della chat (lato professionista): In finestra, Segna non letto, Piano alimentare, Integrazione,
   Bozza risposta AI e Cerca nei messaggi stanno in un pannello chiuso di default, aperto dal pulsante «Strumenti»,
   così su telefono la testata è una riga sola e i messaggi restano visibili. */
let toolsOpen = false, srchOn = false, toolsFor = null;
const TL_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>';
const TL_AR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>';
function setSearch(on) {
  srchOn = on; const w = $('chW'), b = $('chSr'); if (w) w.classList.toggle('srch', on); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  const ms = $('chMs'); if (!ms) return;
  const boxOf = () => ms.querySelector(':scope>.fdBox') || (ms.parentElement && ms.parentElement.querySelector(':scope>.fdBox')); // dentro l'elenco se scorre, altrimenti subito sopra
  let box = boxOf();
  if (on && !box && window.FINDALL) { FINDALL.scan(); box = boxOf(); }
  const inp = box && box.querySelector('input');
  if (on) { if (inp) { ms.scrollTop = 0; inp.focus(); } else if (b) { b.textContent = 'Pochi messaggi: niente da cercare'; setTimeout(() => { if ($('chSr')) $('chSr').textContent = 'Cerca nei messaggi'; setSearch(false); }, 2200); } }
  else if (inp && inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input')); } // chiudendo la ricerca tornano visibili tutti i messaggi
}
// conversazione chiesta da una notifica appena toccata (theme.js la lascia in nlGo, notiflink.js conclude)
const nlChat = () => { try { const o = JSON.parse(sessionStorage.getItem('nlGo') || 'null'), m = o && Date.now() - (o.t || 0) < 10000 && /^chat-([0-9a-f-]{36})$/i.exec(o.n || ''); return m ? m[1] : ''; } catch (e) { return ''; } };
let keepCur = false; // true solo quando la chat viene aperta da un altro punto dell'app (chatOpen)
addEventListener('dc-chat-list',()=>{cur=null;msgs=[];gCur=null;gMsgs=[];mobileList=true;render();});
addEventListener('hashchange', () => { if (location.hash === '#messaggi') { const to = nlChat(); if (to && prof && !keepCur) window.chatOpen(to); /* r341: tocco su una notifica, dritti alla chat senza passare dall'elenco */ else if (keepCur) keepCur = false; else if ((cur || gCur) && prof) { cur = null; msgs = []; gCur = null; gMsgs = []; render(); }
  // r161: entrando in Messaggi, se i contatti non sono mai arrivati (o sono vecchi) ricaricali:
  // prima un primo carico fallito lasciava l'elenco vuoto per sempre. Non segna nulla come letto.
  if (prof && (peersState !== 'ok' || !peers.length || Date.now() - peersAt > 15000)) loadPeers().then(() => { if (location.hash === '#messaggi') render(true); });
} });
addEventListener('hashchange', () => { if (location.hash === '#messaggi') keepU.clear(); if (visible() && cur) { markRead(); render(true); } });

// "Segna come non letto": dall'ultimo messaggio ricevuto, o da quello scelto in poi
async function markUnread(fromId) {
  const IN = msgs.filter(m => m.sender !== me.id && !m.pending && !String(m.id).startsWith('tmp'));
  if (!IN.length) { toastOk('Nessun messaggio ricevuto da segnare'); return; }
  const from = fromId ? msgById(fromId) : IN[IN.length - 1]; if (!from) return;
  const L = IN.filter(m => m.created_at >= from.created_at), ids = L.map(m => m.id), old = L.map(m => m.read_at);
  const who = cur; keepU.add(who); L.forEach(m => { m.read_at = null; });
  const pe = peers.find(x => x.id === who); if (pe) pe.unread = IN.filter(m => !m.read_at).length;
  cur = null; mobileList = true; sortPeers(); savePeers(); badge();
  render(); toastOk(ids.length === 1 ? 'Segnato come non letto' : ids.length + ' messaggi segnati come non letti');
  const { error } = await sb.from('messages').update({ read_at: null }).in('id', ids);
  if (error) { L.forEach((m, i) => { m.read_at = old[i]; }); if (pe) pe.unread = IN.filter(m => !m.read_at).length; keepU.delete(who); render(true); alertBox(error.message); }
}

function badge() {
  // Davide 2026-12-17: grande = persone con messaggi da leggere, piccolo = totale messaggi
  const n = peers.reduce((s, p) => s + (p.unread || 0), 0);
  const people = peers.filter(p => p.unread).length;
  if (window.NB) NB.msgPair = { people, total: n };
  try { dispatchEvent(new CustomEvent('dc-msg-badge',{detail:{people,total:n}})); } catch(e) {}
  document.querySelectorAll('[data-k="messaggi"]').forEach(a => {
    let b = a.querySelector('.ch-nb'), s = a.querySelector('.nbSm');
    if (!n) { b && b.remove(); s && s.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'ch-badge ch-nb'; a.appendChild(b); }
    const pT = people > 99 ? '99+' : String(people); if (b.textContent !== pT) b.textContent = pT;
    if (!s) { s = document.createElement('span'); s.className = 'ch-badge nbSm'; a.appendChild(s); }
    const nT = n > 99 ? '99+' : String(n); if (s.textContent !== nT) s.textContent = nT;
  });
}

// grassetto **parole** dei messaggi del coach (planmsg.js): in chat si vede in grassetto, nell'elenco senza asterischi
const bmd = s => (window.PLANMSG && PLANMSG.fmt) ? PLANMSG.fmt(s) : esc(s);
const unb = s => (window.PLANMSG && PLANMSG.plain) ? PLANMSG.plain(s) : s;
const camKey = id => 'm:' + (id || cur);
// video in viaggio: si vedono subito in fondo alla chat, con la percentuale (vidcam.js)
const camBub = key => window.VIDCAM ? VIDCAM.bubbles(key, (h, j) => `<div class="ch-m out">${h}<small>${tm(j.at)}</small></div>`) : '';
function msgsHtml() {
  const going = camBub(camKey());
  const note = thErr === cur && cur ? '<div class="ch-empty ch-upd" role="status">Non riesco a scaricare i messaggi nuovi. <button type="button" class="chip" data-thretry="1">Riprova</button></div>' : thSlow && thWait === cur && msgs.length ? '<div class="ch-empty ch-upd" role="status">Cerco messaggi nuovi…</div>' : '';
  if (!msgs.length && !going) { if (note) return note; if (thWait === cur && cur) return '<div class="ch-empty">Carico i messaggi…</div>'; const p=peers.find(x=>x.id===cur); if(cur&&p&&(p.last||p.preview||p.unread)) return '<div class="ch-empty">Carico i messaggi…</div>'; return `<div class="ch-empty">${prof.role === 'pro' ? 'Nessun messaggio ancora. Scrivi tu per primo.' : 'Scrivi al tuo coach: domande sul piano, dubbi, come ti senti. Ti risponde qui.'}</div>`; }
  let last = '', h = '', lastK = '';
  msgs.forEach(m => { const d = dy(m.created_at); if (d !== last) { h += `<div class="ch-day">${d}</div>`; last = d; lastK = ''; }
    const out = m.sender === me.id, k = senderKind(m);
    if (!out && k !== 'client' && k !== lastK) h += idRow(m); // chi sta scrivendo: Coach AI o coach vero, a ogni cambio di mittente
    lastK = out ? '' : k;
    const txOpen = OPEN[m.id] != null ? OPEN[m.id] : (m.sender !== m.client_id); // il testo di accompagnamento dei vocali del coach si vede subito
    const au = m.kind === 'audio' ? `<div class="ch-au" data-id="${m.id}"><button type="button" class="ch-pl" data-play="${m.id}" aria-label="Ascolta">${PLAY.id === m.id && PLAY.on ? IC.pause : IC.play}</button><div class="ch-bar" data-seek="${m.id}"><i style="width:${barW(m)}%"></i></div><span class="ch-t">${fmt(PLAY.id === m.id ? durOf(m) - PLAY.pos : m.duration)}</span><button type="button" class="ch-stop" data-stop="${m.id}" aria-label="Ferma l'ascolto" title="Ferma" ${PLAY.id === m.id && (PLAY.on || PLAY.pos) ? '' : 'hidden'}>${IC.stop}</button><button type="button" class="ch-sp" data-speed="1">${String(SPEED).replace('.', ',')}x</button></div>${m.transcript ? (txOpen ? `<div class="ch-tx">${esc(m.transcript)}</div><button type="button" class="ch-tb" data-tx="${m.id}">Nascondi testo</button>` : `<button type="button" class="ch-tb" data-tx="${m.id}">Mostra testo</button>`) : `<button type="button" class="ch-tb" data-tx="${m.id}">${TXW[m.id] ? 'Trascrivo…' : 'Trascrivi'}</button>`}` : m.kind === 'file' ? fileHtml(m) : (window.MSGLINK && MSGLINK.quote ? MSGLINK.quote(m) : '') + bmd(m.body) + (window.MSGLINK ? MSGLINK.html(m) : ''); // r223: tasto «Apri» su ciò che il messaggio annuncia (msglink.js)
    const canEdit = out && !m.pending && (!m.kind || m.kind === 'text');
    h += `<div class="ch-m ${out ? 'out' : 'in'}${k === 'ai' ? ' ai' : ''}${m.kind === 'audio' ? ' au' : ''}">${au}<small>${k === 'ai' ? '<span class="ch-tag">Coach AI</span>' : ''}${tm(m.created_at)}${m.pending ? ' · invio…' : out ? tickHtml(m) : ''}${canEdit ? `<button type="button" class="ch-del" data-edit="${m.id}" aria-label="Modifica questo messaggio">modifica</button>` : ''}${canDelMsg(m) ? `<button type="button" class="ch-del" data-del="${m.id}" aria-label="${out ? 'Elimina questo messaggio' : 'Elimina per tutti il messaggio del cliente'}">elimina</button>` : ''}${!out && !m.pending && m.read_at ? `<button type="button" class="ch-del" data-unr="${m.id}" title="Questo messaggio e i successivi tornano da leggere">non letto da qui</button>` : ''}</small></div>`; });
  return h + going + note;
}

const gCtx=g=>g.kind==='client'?{group:g.id}:{space:g.id};
const gIns=(row,g)=>window.MENTION?MENTION.insert(sb,'com_posts',row,gCtx(g)):sb.from('com_posts').insert(row).select('*').single();
const GU={}; // indirizzi dei media di gruppo già pronti
async function renderGroup(){ const box=root; if(!box||!gCur)return; const g=gCur;
 const ms0=$('gMs'),same=!!ms0&&ms0.dataset.k===g.key; if(same&&window.VIDCAM&&VIDCAM.busy(ms0,()=>renderGroup()))return; // video a schermo intero
 const vk=same&&window.VIDCAM&&VIDCAM.keep(ms0),top0=same?ms0.scrollTop:0,txt0=same&&$('gT')?$('gT').value:'',foc0=same&&document.activeElement===$('gT'); // testo a metà e video in riproduzione restano al loro posto
 // r215: dentro #chat, non al posto della sezione (prima #chat spariva e la lista non tornava più)
 box.innerHTML=`<div class="ch-wrap th" id="chW"><div class="ch-list" id="chL">${listHtml()}</div><div class="ch-th"><div class="ch-hd gHd"><button type="button" class="ch-back" id="gBk" aria-label="Indietro">‹</button><span class="ch-av">👥</span><span class="gNm"><b>${esc(g.name)}</b><small>Gruppo · stessa conversazione della Community</small></span><a class="chip" href="#community" title="Apri la Community">Community</a></div>
 <div class="ch-ms" id="gMs" data-k="${esc(g.key)}">${(()=>{const pins=gMsgs.filter(m=>m.pinned&&(!m.pin_until||new Date(m.pin_until)>new Date()));const seen=JSON.parse(localStorage.getItem('dcPinSeen:'+me.id)||'{}');const show=pins.filter(m=>!seen[m.id]);return show.length?`<div class="c" data-pin-banner style="margin:8px"><b>📌 Messaggi fissati</b>${show.map(m=>`<div>${esc(m.author_name||'')}: ${esc((m.body||'').slice(0,160))} <button type="button" class="chip" data-pin-seen="${m.id}">Visto</button></div>`).join('')}</div>`:'';})()}${gMsgs.map(m=>{const out=m.author===me.id;const med=m.media_path?(/^video\//.test(m.media_type||'')?`<video controls playsinline preload="metadata" data-gm="${esc(m.media_path)}" style="max-width:240px;border-radius:10px;display:block"></video>`: /^audio\//.test(m.media_type||'')?`<audio controls preload="metadata" data-gm="${esc(m.media_path)}" style="width:230px;display:block"></audio>`:`<img alt="" data-gm="${esc(m.media_path)}" style="max-width:240px;border-radius:10px;display:block">`):'';
 return `<div class="ch-m ${out?'out':'in'}" data-gmsg="${m.id}">${out?'':`<b style="display:block;font-size:12.5px">${esc(m.author_name||'')}</b>`}${m.pinned?'📌 ':''}${med}${m.body?(window.MENTION?MENTION.html(bmd(m.body),m.mentions):bmd(m.body)):''}<div>${['❤️','👍','😂','👏','🔥'].map(e=>{const n=gReacts.filter(r=>r.post_id===m.id&&r.emoji===e).length,mine=gReacts.some(r=>r.post_id===m.id&&r.emoji===e&&r.user_id===me.id);return `<button type="button" data-greact="${m.id}|${e}" aria-pressed="${mine}" style="border:0;background:${mine?'rgba(0,120,255,.18)':'transparent'};border-radius:99px;cursor:pointer;padding:2px 6px">${e}${n?' '+n:''}</button>`;}).join('')}${prof.role==='pro'?`<button type="button" data-gpin="${m.id}" title="${m.pinned?'Togli fissaggio':'Fissa messaggio'}" style="border:0;background:transparent;cursor:pointer">📌</button>`:''}</div>${window.MSGINFO?MSGINFO.btn(m):''}<small>${whenTxt(m.created_at)} ${tm(m.created_at)}${out&&m.body?`<button type="button" class="ch-del g" data-gedit="${m.id}" aria-label="Modifica questo messaggio">modifica</button>`:''}${gCanDel(m)?`<button type="button" class="ch-del g" data-gdel="${m.id}" aria-label="Elimina ${/^audio\//.test(m.media_type||'')?'il vocale':'il messaggio'}${m.author===me.id?'':' di '+esc(m.author_name||'un membro')}">elimina</button>`:''}</small></div>`;}).join('')+camBub('g:'+g.key)||'<div class="ch-empty">Nessun messaggio nel gruppo ancora.</div>'}</div>
 <form class="ch-in gIn" id="gS"><textarea id="gT" rows="1" placeholder="Scrivi al gruppo" aria-label="Messaggio al gruppo"></textarea><button type="button" class="ch-mic" id="gMic" aria-label="Registra un vocale">🎤</button><button type="button" class="ch-mic" id="gCam" data-noelcolor aria-label="Registra un video" title="Registra un video con la fotocamera e invialo">${window.VIDCAM ? VIDCAM.ICON : '🎥'}</button><button type="button" class="ch-mic" id="gClip" aria-label="Allega foto, video o audio">📎</button><input type="file" id="gF" accept="image/*,video/*,audio/*" hidden><button class="btn" id="gSend" aria-label="Invia al gruppo">Invia</button></form>
 <div class="ch-in" id="gR" hidden><div class="ch-rec"><i></i><span id="gRt">0:00</span><span class="note" style="font-weight:500">Sto registrando…</span></div><button type="button" class="chip" id="gRx">Annulla</button><button type="button" class="btn" id="gRs">Invia</button></div></div></div>`;
 const ms=$('gMs'); if(vk)vk(ms); if(txt0)$('gT').value=txt0; if(foc0)$('gT').focus({preventScroll:true}); if(ms)ms.scrollTop=vk&&vk.playing?top0:1e9; if(ms&&!(vk&&vk.playing))[150,600].forEach(t=>setTimeout(()=>{if(ms.isConnected&&ms.scrollHeight-ms.scrollTop-ms.clientHeight<60)ms.scrollTop=1e9;},t)); // copia, info e reazioni si aggiungono dopo: l'ultimo messaggio resta intero
 if(ms&&window.MSGINFO){MSGINFO.wire(ms,id=>gMsgs.find(m=>m.id===id));MSGINFO.watch([...ms.querySelectorAll('[data-gmsg]')].map(el=>[el,gMsgs.find(m=>m.id===+el.dataset.gmsg)]));MSGINFO.counts();} // info messaggio: chi l'ha letto e quando
 box.querySelectorAll('[data-gm]').forEach(async el=>{if(el.getAttribute('src'))return;const p=el.dataset.gm;try{let u=GU[p]&&GU[p].x>Date.now()&&GU[p].u;if(!u){const r=await sb.storage.from('community').createSignedUrl(p,3600);u=r.data&&r.data.signedUrl;if(u)GU[p]={u,x:Date.now()+3e6};}if(u)el.src=el.tagName==='VIDEO'&&window.VIDCAM?VIDCAM.frame(u):u;}catch(e){}});
 $('gBk').onclick=()=>{gCur=null;render();};
 const sendGV=(file,cap)=>VIDCAM.queue({key:'g:'+g.key,bucket:'community',dir:[gOwner(),me.id],file,caption:cap,insert:async r=>{ GU[r.path]={u:r.url,x:Infinity};
  const row={pro_id:gOwner(),author:me.id,author_name:prof.name||'',body:cap||'',media_path:r.path,media_type:r.type};if(g.kind==='client')row.group_id=g.id;else row.space_id=g.id;
  const q=await gIns(row,g); if(q.error)return {error:/row-level/.test(q.error.message)?new Error('in questo gruppo non puoi scrivere'):q.error};
  if(gCur&&gCur.key===g.key&&!gMsgs.find(m=>m.id===q.data.id))gMsgs.push(q.data);const gg=GROUPS.find(x=>x.key===g.key);if(gg)gg.last=q.data;return {};}});
 if($('gCam'))$('gCam').onclick=()=>window.VIDCAM&&VIDCAM.open({title:'Video per '+g.name,text:$('gT').value.trim(),onSend:(f,cap)=>{if(gCur&&gCur.key===g.key&&$('gT'))$('gT').value='';sendGV(f,cap);}});
 const sendG=async(body,file)=>{if(file&&window.VIDCAM&&window.VIDUP&&/^video\//.test(VIDUP.typeOf(file)))return sendGV(file,body);let media_path=null,media_type=null;if(file){if(file.size>50*1024*1024)return chToast('File oltre 50 MB');media_path=`${gOwner()}/${me.id}/${Date.now()}-${String(file.name||'file').replace(/[^\w.-]+/g,'_')}`;media_type=file.type||'application/octet-stream';const u=await sb.storage.from('community').upload(media_path,file,{contentType:media_type});if(u.error)return chToast('Non inviato: '+u.error.message);}
  const row={pro_id:gOwner(),author:me.id,author_name:prof.name||'',body:body||'',media_path,media_type};if(g.kind==='client')row.group_id=g.id;else row.space_id=g.id;const r=await gIns(row,g);
  if(r.error)return chToast('Non inviato: '+(/row-level/.test(r.error.message)?'in questo gruppo non puoi scrivere':r.error.message));
  gMsgs.push(r.data);const gg=GROUPS.find(x=>x.key===g.key);if(gg)gg.last=r.data;renderGroup();};
 $('gS').onsubmit=e=>{e.preventDefault();const t=$('gT'),v=t.value.trim();if(!v)return;t.value='';sendG(v,null);};
 if(window.MENTION)MENTION.wire($('gT'),()=>gCtx(g)); // @ per taggare
 $('gClip').onclick=()=>$('gF').click(); $('gF').onchange=()=>{const f=$('gF').files[0];$('gF').value='';if(f)sendG('',f);};
 $('gMic').onclick=async ()=>{
   if(!canRec())return chToast('Microfono non disponibile qui: apri Meridian nel browser aggiornato e consenti il microfono.');
   let st;
   const gum=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   try{st=await gum();}catch(e){if(await natMicPerm()){try{st=await gum();}catch(e2){st=null;}}if(!st)return chToast(e&&e.name==='NotAllowedError'?'Permesso microfono negato: abilitalo nelle impostazioni del browser e riprova.':'Microfono non disponibile');}
   const type=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
   let mr;try{mr=new MediaRecorder(st,type?{mimeType:type,audioBitsPerSecond:48000}:undefined);}catch(e){try{mr=new MediaRecorder(st);}catch(e2){st.getTracks().forEach(t=>t.stop());return chToast('Registrazione non supportata su questo dispositivo.');}}
   const ch=[],t0=Date.now();let sendIt=false;
   const tmI=setInterval(()=>{const s=(Date.now()-t0)/1000;if($('gRt'))$('gRt').textContent=fmt(s);if(s>=300)stopG(true);},250);
   const stopG=ok=>{sendIt=ok;clearInterval(tmI);try{if(mr.state!=='inactive')mr.stop();}catch(x){}st.getTracks().forEach(t=>t.stop());if($('gS'))$('gS').hidden=false;if($('gR'))$('gR').hidden=true;};
   if($('gS'))$('gS').hidden=true;if($('gR'))$('gR').hidden=false;if($('gRt'))$('gRt').textContent='0:00';
   if($('gRx'))$('gRx').onclick=()=>stopG(false);
   if($('gRs'))$('gRs').onclick=()=>stopG(true);
   mr.ondataavailable=x=>{if(x.data&&x.data.size)ch.push(x.data);};
   mr.onstop=async ()=>{const dur=(Date.now()-t0)/1000;if(!sendIt||dur<0.5||!ch.length)return;const rawMime=(mr.mimeType||ch[0].type||'audio/webm').split(';')[0];let blob=new Blob(ch,{type:rawMime}),mime=rawMime,ext=/mp4|aac|m4a/.test(mime)?'m4a':/ogg/.test(mime)?'ogg':'webm';if(window.toWavBlob&&!/mp4|aac|m4a/i.test(rawMime)){const c=await window.toWavBlob(blob,300,16000);blob=c.blob;mime=c.mime;ext=c.ext;}sendG('',new File([blob],`vocale-${Date.now()}.${ext}`,{type:mime}));};
   mr.start(250);
 };
 box.querySelectorAll('[data-pin-seen]').forEach(b=>b.onclick=()=>{const seen=JSON.parse(localStorage.getItem('dcPinSeen:'+me.id)||'{}');seen[b.dataset.pinSeen]=Date.now();localStorage.setItem('dcPinSeen:'+me.id,JSON.stringify(seen));renderGroup();});
 box.querySelectorAll('[data-greact]').forEach(b=>b.onclick=async()=>{const [pid,e]=b.dataset.greact.split('|');const had=gReacts.some(r=>r.post_id===+pid&&r.emoji===e&&r.user_id===me.id);
  const r=had?await sb.from('com_reactions').delete().eq('post_id',+pid).eq('user_id',me.id).eq('emoji',e):await sb.from('com_reactions').insert({post_id:+pid,user_id:me.id,emoji:e});
  if(r.error)return chToast(r.error.message); gReacts=had?gReacts.filter(r=>!(r.post_id===+pid&&r.emoji===e&&r.user_id===me.id)):gReacts.concat({post_id:+pid,user_id:me.id,emoji:e});renderGroup();});
 box.querySelectorAll('[data-gdel]').forEach(b=>b.onclick=()=>gDel(b.dataset.gdel));
 box.querySelectorAll('[data-gedit]').forEach(b=>b.onclick=()=>gEdit(b.dataset.gedit));
 box.querySelectorAll('[data-gpin]').forEach(b=>b.onclick=async()=>{const m=gMsgs.find(x=>x.id===+b.dataset.gpin);if(!m)return;
  if(m.pinned){const r=await sb.from('com_posts').update({pinned:false}).eq('id',m.id);if(r.error)return chToast(r.error.message);m.pinned=false;renderGroup();return;}
  const dur=prompt('Fissa per quante ore? 24 = 1 giorno, 72 = 3 giorni, 168 = 1 settimana, 0 = sempre','72');if(dur===null)return;
  const cad=prompt('Avvisa i membri: 0 = solo ora, 6 = ogni 6 ore, 24 = ogni giorno, finché non lo visualizzano','24');if(cad===null)return;
  const pin_until=+dur>0?new Date(Date.now()+ +dur*36e5).toISOString():null;
  let r=await sb.from('com_posts').update({pinned:true,pin_until,pin_notify_hours:+cad||0,pin_notified_at:new Date().toISOString()}).eq('id',m.id);
  if(r.error){r=await sb.from('com_posts').update({pinned:true}).eq('id',m.id);if(!r.error)chToast('Fissato. Durata/cadenza attive dopo SQL com_pin.');}
  if(r.error)return chToast(r.error.message);m.pinned=true;m.pin_until=pin_until;m.pin_notify_hours=+cad||0;renderGroup();chToast('Messaggio fissato e membri avvisati in gruppo');});
 wireListClicks();
}
/* r377 (punto 8): nel gruppo il coach può eliminare per tutti qualsiasi messaggio proprio o dei propri clienti;
   il cliente può eliminare solo i propri vocali, mai i messaggi di altri. */
const gCanDel=m=>(prof&&prof.role==='pro'&&m.pro_id===me.id)||(/^audio\//.test(m.media_type||'')&&m.author===me.id);
async function gDel(id){
  const m=gMsgs.find(x=>x.id===+id); if(!m||!gCanDel(m))return;
  const isAu=/^audio\//.test(m.media_type||'');
  const more=isAu&&((Array.isArray(m.media)&&m.media.length>1)||/[\p{L}\p{N}]/u.test(m.body||''));
  const ask=isAu
    ? (m.author===me.id?'Eliminare questo vocale per tutti?':`Eliminare per tutti il vocale di ${m.author_name||'questo membro'}?`)+(more?' Si eliminano anche il testo e gli altri allegati dello stesso messaggio.':'')
    : (m.author===me.id?'Eliminare questo messaggio per tutti?':`Eliminare per tutti questo messaggio di ${m.author_name||'questo membro'}?`);
  if(!await chConfirm(ask+' Sparisce anche dalla Community, con reazioni e commenti.'))return;
  const r=await sb.from('com_posts').delete().eq('id',m.id).select('id');
  if(r.error||!(r.data||[]).length)return chToast((isAu?'Vocale':'Messaggio')+' non eliminato: '+(r.error?r.error.message:'non hai il permesso, oppure è già stato tolto.'));
  gDrop(m.id); chToast(isAu?'Vocale eliminato':'Messaggio eliminato');
  // i file si tolgono solo se li ha caricati chi elimina e nessun altro messaggio li usa
  const own=[...new Set([m.media_path,...(Array.isArray(m.media)?m.media.map(x=>x&&x.path):[])])].filter(p=>p&&String(p).split('/')[1]===me.id);
  for(const p of own){ try{ const u=await sb.from('com_posts').select('id').eq('media_path',p).limit(1); if(!u.error&&!(u.data||[]).length)await sb.storage.from('community').remove([p]); }catch(e){} }
}
function gDrop(id){ // toglie solo quella bolla: testo a metà, registrazione in corso e posizione restano
  const had=gMsgs.some(x=>x.id===+id); gMsgs=gMsgs.filter(x=>x.id!==+id); gReacts=gReacts.filter(x=>x.post_id!==+id);
  if(had&&gCur&&$('gMs')){ const el=$('gMs').querySelector(`[data-gmsg="${+id}"]`),a=el&&el.querySelector('audio,video'); if(a)a.pause(); if(el)el.remove();
    const pin=$('gMs').querySelector(`[data-pin-seen="${+id}"]`); if(pin){ const bn=pin.closest('[data-pin-banner]'); pin.parentElement.remove(); if(bn&&!bn.querySelector('[data-pin-seen]'))bn.remove(); }
    if(!gMsgs.length&&!$('gMs').children.length)$('gMs').innerHTML='<div class="ch-empty">Nessun messaggio nel gruppo ancora.</div>'; }
  const g=GROUPS.find(x=>x.last&&x.last.id===+id); if(!g)return; // l'anteprima in elenco torna al messaggio prima
  if(gCur&&gCur.key===g.key){ g.last=gMsgs[gMsgs.length-1]||null; if($('chL'))refreshList(); } else loadGroups();
}
function wireListClicks(box){ const L=$('chL'); if(!L||L._gw)return; L._gw=1; L.addEventListener('click',async e=>{const gb=e.target.closest('[data-gp]');if(gb){gCur=GROUPS.find(x=>x.key===gb.dataset.gp)||null;gMarkSeen(gCur);cur=null;gMsgs=[];render();await loadGroupMsgs();render();return;}
 const b=e.target.closest('[data-p]');if(b){gCur=null;}}); }
let hdFor = null, hdNm = '';
function render(soft) {
  if (!prof) return;
  badge();
  const peer = peers.find(p => p.id === cur); if(gCur){renderGroup();return;}
  if (soft && !$('chMs') && $('chL') && !cur) { refreshList(); return; }
  const nmNow = peer ? (peer.name || '') + '|' + avUrl(peer, false) : '';
  if (soft && $('chMs') && $('chL') && peer && hdFor === cur && hdNm !== nmNow && !rec && !(window.VIDCAM && VIDCAM.busy($('chMs'), () => render(true)))) { // nome e foto arrivati dopo: si ridisegna la testata tenendo il testo scritto
    const t = $('chT'), v = t ? t.value : '', f = document.activeElement === t; render(); const t2 = $('chT'); if (t2 && v) { t2.value = v; t2.dispatchEvent(new Event('input')); } if (t2 && f) t2.focus({ preventScroll: true }); return;
  }
  if (soft && $('chMs') && $('chL')) {
    const ms = $('chMs'), atEnd = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 80;
    if (window.VIDCAM && VIDCAM.busy(ms, () => render(true))) return; // video a schermo intero: aspetto che si esca
    const vk = window.VIDCAM && VIDCAM.keep(ms);
    const keep = ms.scrollTop; ms.innerHTML = msgsHtml(); if (vk) vk(); ms.scrollTop = atEnd ? 1e9 : keep; hydrateFiles(); resolveAvatars(ms);
    refreshList();
    return;
  }
  hdFor = cur; hdNm = nmNow;
  const link = prof.code ? `${location.origin}/?coach=${prof.code}` : '';
  let body;
  if (prof.role === 'client' && !prof.pro_id) {
    body = `<div class="c ch-auth"><h2>Collegati al tuo coach</h2><p class="note">Inserisci il codice che ti ha dato il tuo coach. Oppure continua in <a href="#abbonamento">modalità autonoma</a>: schede tue, diario e progressi senza coach.</p>
      <form class="ch-f" id="chJ"><label>Codice<input id="chJC" value="${esc(coachCode())}" required style="text-transform:uppercase"></label><div class="ch-err" id="chJE"></div><button class="btn">Collega</button></form></div>`;
  } else {
    const solo = prof.role === 'client';
    if (toolsFor !== cur) { toolsFor = cur; toolsOpen = false; srchOn = false; } // ogni chat si apre con gli strumenti chiusi
    body = `<div class="ch-wrap ${cur ? 'th' : ''}${srchOn ? ' srch' : ''}" id="chW">
      <div class="ch-list" id="chL">${listHtml()}</div>
      <div class="ch-th">${peer ? `<div class="ch-hd"><button class="ch-back" id="chBk" aria-label="Indietro">‹</button>${avHtml(peer, false)}<span class="ch-nm">${esc(peer.name || 'Senza nome')}</span>${solo ? '<span class="note" style="margin-left:auto;font-weight:500">il tuo coach</span><button type="button" class="chip" id="chUn" title="La notifica torna finché non riapri la chat">Segna non letto</button></div>' : `<button type="button" class="ch-tl${toolsOpen ? ' on' : ''}" id="chTl" aria-expanded="${toolsOpen}" aria-controls="chTools" title="In finestra, Segna non letto, Piano alimentare, Integrazione, Bozza risposta AI, Cerca nei messaggi">${TL_IC}<span>Strumenti</span><i aria-hidden="true">${TL_AR}</i></button></div><div class="ch-tools" id="chTools"${toolsOpen ? '' : ' hidden'}><button type="button" class="chip" id="chFl" title="Apri questa chat in una finestra che resta aperta mentre usi il resto dell'app (piani, scheda cliente…)">⧉ In finestra</button><button type="button" class="chip" id="chUn" title="La notifica torna finché non riapri la chat">Segna non letto</button><button type="button" class="ch-ai" id="chPlan" title="Calorie e macro della giornata e dei pasti di questo cliente">Piano alimentare</button><button type="button" class="chip" id="chSupp" title="Protocollo di integrazione di questo cliente">Integrazione</button><button type="button" class="ch-ai" id="chAi" title="L'AI legge la chat, vocali compresi, e ti propone una risposta">Bozza risposta AI</button><button type="button" class="chip${srchOn ? ' on' : ''}" id="chSr" aria-pressed="${srchOn}" title="Mostra la casella per cercare tra i messaggi di questa chat">Cerca nei messaggi</button></div>`}
        ${solo ? '<div class="ch-legend">I messaggi con l\'etichetta <b>Coach AI</b> sono dell\'assistente automatico del tuo coach; quelli con il suo nome e la sua foto sono scritti personalmente da lui.</div><div class="ch-book" id="chBook" hidden></div>' : ''}<div class="ch-ms" id="chMs">${msgsHtml()}</div>
        <form class="ch-in" id="chS" data-live="chat:${cur}" data-livet="messages" data-livemute><textarea id="chT" rows="1" placeholder="Scrivi un messaggio" aria-label="Messaggio"></textarea><div class="ch-hold" aria-live="polite"><i></i><span id="chHt">0:00</span><span class="hint">‹ scorri per annullare · ⬆ su per bloccare</span></div><button type="button" class="ch-mic" id="chMic" aria-label="Registra un vocale" title="Messaggio vocale"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button><button type="button" class="ch-mic" id="chCam" data-noelcolor aria-label="Registra un video" title="Registra un video con la fotocamera e invialo">${window.VIDCAM ? VIDCAM.ICON : '🎥'}</button><button type="button" class="ch-mic" id="chClip" aria-label="Allega file" title="Allega foto, video o documento"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7"/></svg></button><input type="file" id="chF" hidden><button class="btn" id="chSend" aria-label="Invia">Invia</button></form><div class="ch-lock" aria-hidden="true">🔒<br>⬆</div>
        <div class="ch-in" id="chR" hidden><div class="ch-rec"><i></i><span id="chRt">0:00</span><span class="note" style="font-weight:500" id="chRn">Sto registrando…</span></div><button type="button" class="ch-va" id="chVa"></button><button type="button" class="chip" id="chRx">Annulla</button><button type="button" class="btn" id="chRs">Invia</button></div>`
        : `<div class="ch-empty">${peers.length ? 'Scegli una chat dalla lista.' : solo ? 'Nessun contatto ancora.' : 'Nessun cliente ancora. Manda il tuo link invito: chi si registra da lì finisce qui.'}</div>`}</div></div>`;
  }
  root.innerHTML = `<div class="ch-top"><div><b>${esc(prof.name || me.email)}</b> <span class="note">· ${prof.role === 'pro' ? 'professionista' : 'cliente'}</span></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${prof.role === 'pro' ? `<div class="ch-inv">Codice invito <code>${esc(prof.code)}</code><button class="chip" id="chCp">Copia link</button></div>` : ''}<button class="chip" id="chOut">Esci</button></div></div>${body}`;
  $('chOut').onclick = () => sb.auth.signOut();
  resolveAvatars(root);
  if ($('chCp')) $('chCp').onclick = async () => { try { await navigator.clipboard.writeText(link); $('chCp').textContent = 'Copiato'; } catch (e) { prompt('Link invito', link); } };
  if ($('chL')) { wireLP($('chL')); $('chL').onclick = async e => {
    if (e.target.closest('[data-retry-peers]')) { loadPeers().then(() => render(true)); return; }
    const f = e.target.closest('[data-flt]'); if (f) { FLT = f.dataset.flt; try { localStorage.setItem('chFlt', FLT); } catch (x) {} refreshList(); return; }
    if (e.target.closest('[data-rr]')) { rrDialog(); return; }
    const b = e.target.closest('[data-p]'); if (!b) return; if (LP.fired) { LP.fired = false; return; } cur = b.dataset.p; keepU.delete(cur); const _pe = peers.find(x => x.id === cur); if (_pe) _pe.unread = 0; sortPeers(); savePeers(); badge(); const id = cur; cur = null; await openThread(id); }; }
  wireListClicks(); if ($('chBk')) $('chBk').onclick = () => { cur = null; render(); };
  if ($('chW') && $('chMs') && matchMedia('(max-width:900px)').matches && location.hash === '#messaggi' && cur && seenTh !== cur) { seenTh = cur; requestAnimationFrame(() => { const w = $('chW'); if (!w) return; const r = w.getBoundingClientRect(); const top = 62 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0); if (r.bottom > innerHeight || r.top < top - 8) scrollBy(0, r.top - top); }); } // #12: sotto Cerca e profilo fissi in alto a destra
  if ($('chMs')) { $('chMs').scrollTop = 1e9; requestAnimationFrame(() => { const m = $('chMs'); if (m) m.scrollTop = 1e9; }); setTimeout(() => { const m = $('chMs'); if (m && !rec) m.scrollTop = 1e9; }, 400); requestAnimationFrame(() => { const m = $('chMs'); if (m) m.scrollTop = 1e9; }); setTimeout(() => { const m = $('chMs'); if (m) m.scrollTop = 1e9; }, 400); $('chMs').onclick = msClick; hydrateFiles(); }
  if ($('chTl')) $('chTl').onclick = () => { toolsOpen = !toolsOpen; const t = $('chTools'), b = $('chTl'); if (t) t.hidden = !toolsOpen; b.classList.toggle('on', toolsOpen); b.setAttribute('aria-expanded', toolsOpen); if (!toolsOpen && srchOn) setSearch(false); };
  if ($('chSr')) $('chSr').onclick = () => setSearch(!srchOn);
  if (srchOn) setSearch(true);
  if ($('chAi')) $('chAi').onclick = aiDraft;
  if ($('chBook') && window.BOOKCALL) BOOKCALL.slot($('chBook'));
  if ($('chUn')) $('chUn').onclick = () => markUnread();
  if ($('chFl')) $('chFl').onclick = () => { if (!window.FCHAT || !cur) return; const p = peers.find(x => x.id === cur); FCHAT.open(cur, p && p.name); };
  if ($('chPlan')) $('chPlan').onclick = () => planEditor();
  if ($('chSupp')) $('chSupp').onclick = () => window.suppEditor && window.suppEditor(cur, (peers.find(p => p.id === cur) || {}).name);
  if ($('chJ')) $('chJ').onsubmit = async e => { e.preventDefault(); const { error } = await sb.rpc('join_coach', { code_in: $('chJC').value }); if (error) { $('chJE').textContent = /Codice/.test(error.message) ? 'Codice non valido.' : error.message; return; } try { localStorage.setItem('coachCode', $('chJC').value.toUpperCase()); } catch (x) {} bootFor = null; boot(); };
  if ($('chS')) {
    const t = $('chT');
    t.oninput = () => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; };
    t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('chS').requestSubmit(); } };
    $('chS').onsubmit = async e => {
      e.preventDefault(); const typed = t.value.trim(); if (!typed) return;
      t.value = ''; t.style.height = 'auto'; const lk = 'chat:' + cur; if (window.SAVE) SAVE.hold(lk, 1);
      // segnaposto ({nome}, {cognome}…) sostituiti con i dati del cliente prima dell'invio (web/msgvars.js)
      let body = typed; if (prof.role === 'pro' && window.MVARS && MVARS.has(typed)) { try { body = await MVARS.fillFor(typed, cur); } catch (x) {} }
      // il messaggio compare subito; il salvataggio va in sottofondo e, se fallisce, il testo torna nella casella
      const row = { ...pair(), sender: me.id, body }, tmp = { ...row, id: 'tmp' + Date.now() + Math.random(), created_at: new Date().toISOString(), pending: true };
      const pe = peers.find(p => p.id === cur); msgs.push(tmp); if (pe) pe.last = tmp; render(true); t.focus();
      const { data, error } = await insMsg(row);
      const i = msgs.indexOf(tmp);
      if (error) { if (i >= 0) msgs.splice(i, 1); if (window.SAVE) SAVE.hold(lk, 0); if (!t.value) t.value = typed; render(true); { const n = $('chT'); if (n && !n.value) n.value = typed; if (n && n.value === typed) n.dispatchEvent(new Event('input', { bubbles: true })); } alertBox('Messaggio non inviato: ' + error.message); return; }
      if (i >= 0) { if (msgs.find(x => x.id === data.id)) msgs.splice(i, 1); else msgs[i] = data; }
      else if (cur === (prof.role === 'pro' ? data.client_id : data.pro_id) && !msgs.find(x => x.id === data.id)) msgs.push(data);
      if (pe && pe.last === tmp) pe.last = data;
      render(true);
    };
    if ($('chMic')) micWire($('chMic'));
    if ($('chVa')) { paintVa(); $('chVa').onclick = () => { setVa(!vnAuto()); paintVa(); }; }
    if (rec) recUI();
    if ($('chCam')) $('chCam').onclick = () => camOpen();
    $('chClip').onclick = () => $('chF').click();
    $('chF').onchange = () => { const f = $('chF').files[0]; $('chF').value = ''; if (f) sendFile(f); };
    $('chRx').onclick = () => stopRec(false);
    $('chRs').onclick = () => stopRec(true);
  }
}

/* ---- vocali ---- */
const AU = {};
const fmt = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
let rec = null;
addEventListener('hashchange', () => { if (location.hash !== '#messaggi') seenTh = null; });
const IC = { play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>', pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>', stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>' };
const SPEEDS = [1, 1.25, 1.5, 1.75, 2];
let SPEED = +(localStorage.getItem('chSpeed') || 1) || 1; if (!SPEEDS.includes(SPEED)) SPEED = 1;
const PLAY = { id: null, on: false, pos: 0, a: new Audio() };
const OPEN = {}, TXW = {};
PLAY.a.preload = 'auto';
const msgById = id => msgs.find(m => String(m.id) === String(id));
function paintPlayer() {
  const m = msgById(PLAY.id); if (!m) return;
  const box = root.querySelector(`.ch-au[data-id="${m.id}"]`); if (!box) return;
  const pl = box.querySelector('.ch-pl'); if (pl && pl.dataset.on !== String(PLAY.on)) { pl.dataset.on = PLAY.on; pl.innerHTML = PLAY.on ? IC.pause : IC.play; pl.setAttribute('aria-label', PLAY.on ? 'Pausa' : 'Ascolta'); }
  const stp = box.querySelector('.ch-stop'); if (stp) stp.hidden = !(PLAY.on || PLAY.pos);
  box.querySelector('.ch-bar i').style.width = barW(m) + '%';
  box.querySelector('.ch-t').textContent = fmt(Math.max(0, durOf(m) - (PLAY.on || PLAY.pos ? PLAY.pos : 0)));
}
// Durata usata dalla barra: quella vera del file se il telefono la conosce, altrimenti quella misurata registrando
// (i webm registrati dal telefono non la contengono: il lettore risponde Infinity).
function durOf(m) {
  const d = +(m && m.duration) || 0; if (!m || PLAY.ready !== m.id) return d;
  const r = PLAY.a.duration, real = isFinite(r) && r > 0 ? r : 0;
  return Math.max(real && (!d || Math.abs(real - d) < d * .25) ? real : d, PLAY.pos);
}
const barW = m => { const d = durOf(m); return PLAY.id === m.id && d ? Math.min(100, PLAY.pos / d * 100) : 0; };
// La barra segue la voce a ogni fotogramma: timeupdate arriva solo 4 volte al secondo e su un vocale breve va a scatti.
let barRaf = 0;
function runBar() { cancelAnimationFrame(barRaf); const step = () => { if (!PLAY.on) return; PLAY.pos = PLAY.a.currentTime; paintPlayer(); barRaf = requestAnimationFrame(step); }; barRaf = requestAnimationFrame(step); }
PLAY.a.addEventListener('timeupdate', () => { if (PLAY.ready !== PLAY.id) return; PLAY.pos = PLAY.a.currentTime; paintPlayer(); });
PLAY.a.addEventListener('ended', () => { PLAY.on = false; PLAY.pos = 0; paintPlayer(); });
PLAY.a.addEventListener('pause', () => { if (!PLAY.a.paused) return; /* avviso in ritardo del vocale di prima */ PLAY.on = false; paintPlayer(); });
PLAY.a.addEventListener('play', () => { if (PLAY.ready !== PLAY.id) return; PLAY.on = true; document.querySelectorAll('audio').forEach(x => { if (!x.paused) x.pause(); }); paintPlayer(); runBar(); });
// Un vocale alla volta: se parte un altro lettore audio della pagina (chat in finestra, gruppi, note) questo va in pausa.
document.addEventListener('play', e => { if (e.target.tagName === 'AUDIO' && !e.target.muted) PLAY.a.pause(); }, true);
// Lettori audio semplici (chat in finestra, gruppi, Community): se il file non dice quanto dura la barra resta ferma.
// Si salta un attimo alla fine, il telefono calcola la durata, poi si riparte dall'inizio. Note esercizio e pasti lo fanno già da soli.
document.addEventListener('loadedmetadata', e => {
  const a = e.target; if (a.tagName !== 'AUDIO' || a.duration !== Infinity || a.dataset.durfix || a.closest('.tr-vp,.pfvL')) return;
  a.dataset.durfix = '1'; let go = !a.paused, done = false; a.pause();
  const fin = () => { if (done || !isFinite(a.duration)) return; done = true; a.removeEventListener('durationchange', fin); try { a.currentTime = 0; } catch (x) {} if (go) a.play().catch(() => {}); };
  a.addEventListener('durationchange', fin); setTimeout(() => { if (done) return; done = true; a.removeEventListener('durationchange', fin); try { a.currentTime = 0; } catch (x) {} if (go) a.play().catch(() => {}); }, 2500);
  try { a.currentTime = 1e7; } catch (x) {}
}, true);
// iPhone: l'audio parte solo dentro il tocco. Se il vocale va ancora scaricato, un attimo di silenzio avviato subito sblocca il lettore.
const HUSH = 'data:audio/wav;base64,' + btoa('RIFF\x44\x03\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x20\x03\0\0' + '\x80'.repeat(800)); // 0,1 s di silenzio
function unlockPlayer() { if (PLAY.unl || !/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) return; PLAY.unl = true; try { PLAY.a.src = HUSH; PLAY.a.play().catch(() => {}); } catch (e) {} }
// Percorso storage del vocale: accetta percorso pulito, con prefisso bucket o URL completo
// (firmato/pubblico) e restituisce la chiave dell'oggetto nel bucket voice.
const normPath = p => { let s = String(p || '').trim(); try { s = decodeURIComponent(s); } catch (e) {} const u = s.match(/\/(?:object\/(?:sign|public|authenticated)\/)?voice\/(.+)$/); if (u) s = u[1].split('?')[0]; return s.replace(/^\/+/, '').replace(/^(voice\/)+/, ''); };
// Percorsi candidati per un messaggio vocale: quello registrato più le varianti di cartella
// cliente/coach (copre registrazioni storiche o copie con cartelle invertite). Le policy
// storage restano il cancello: un candidato non accessibile viene semplicemente scartato.
const audioCandidates = m => { const p = normPath(m && m.audio_path); if (!p) return []; const base = p.split('/').pop(); const out = [p]; if (m && m.client_id && m.pro_id && base) { out.push(`${m.client_id}/${m.pro_id}/${base}`); out.push(`${m.pro_id}/${m.client_id}/${base}`); } /* AX r43: varianti storiche (cartella mittente, cartella singola, radice bucket) */ if (m && base) { if (m.sender) out.push(`${m.sender}/${base}`); if (m.client_id) out.push(`${m.client_id}/${base}`); if (m.pro_id) out.push(`${m.pro_id}/${base}`); out.push(base); } return [...new Set(out)]; };
const chToast = t => { const x = $('toast'); if (x) { x.textContent = t; x.hidden = false; setTimeout(() => x.hidden = true, 4500); } };
// L'URL assegnato al player deve essere SEMPRE un blob: locale o l'URL firmato completo
// dello storage Supabase: un percorso grezzo o relativo finirebbe sul dominio dell'app (404).
const STORAGE_SIGN = CFG.url + '/storage/v1/object/sign/voice/';
const validAudioUrl = u => typeof u === 'string' && (u.startsWith('blob:') || u.startsWith(STORAGE_SIGN) || u.startsWith(CFG.url + '/storage/v1/object/public/voice/') || u.startsWith(CFG.url + '/storage/v1/object/authenticated/voice/'));
const fixSignedUrl = u => { // la libreria restituisce l'URL completo; se arrivasse solo il percorso, ricomponi l'host storage
  const s = String(u || '');
  if (s.startsWith(STORAGE_SIGN)) return s;
  if (s.startsWith('/object/sign/voice/')) return CFG.url + '/storage/v1' + s;
  if (s.startsWith('object/sign/voice/')) return CFG.url + '/storage/v1/' + s;
  return null;
};
function setAudioSrc(u) { // unico punto di assegnazione: mai un percorso grezzo in src
  if (!validAudioUrl(u)) throw new Error('URL vocale non valido');
  PLAY.a.src = u; return u;
}
async function signedOk(p) { // firma e verifica che l'oggetto esista davvero (un URL firmato può nascere anche per un oggetto assente: la GET risponde 404)
  const { data, error } = await sb.storage.from('voice').createSignedUrl(p, 60 * 60 * 6);
  if (error || !data || !data.signedUrl) return null;
  const u = fixSignedUrl(data.signedUrl); if (!u) return null;
  try { const r = await fetch(u, { headers: { Range: 'bytes=0-0' } }); if ((r.status === 200 || r.status === 206) && /\.supabase\.co$/.test(new URL(r.url).hostname)) return u; if (r.status === 404 || r.status === 400) return null; return u; /* AX r43: probe inconcludente (rete/416): lascia provare al player, l'handler error ritenta */ } catch (e) { return u; }
  return null;
}
async function blobOk(p) { // download autenticato: MIME dai byte reali (magic bytes), poi dal Content-Type, mai dedotto solo dall'estensione (r372: vocale Andrea non riproducibile)
  try { const dl = await sb.storage.from('voice').download(p); if (!dl.error && dl.data && dl.data.size > 0) { const head = new Uint8Array(await dl.data.slice(0, 16).arrayBuffer()); const ascii = String.fromCharCode(...head);
    let mime = '';
    if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) mime = 'audio/webm';
    else if (ascii.slice(4, 8) === 'ftyp') mime = 'audio/mp4';
    else if (ascii.slice(0, 4) === 'OggS') mime = 'audio/ogg';
    else if (ascii.slice(0, 4) === 'RIFF') mime = 'audio/wav';
    else if (ascii.slice(0, 3) === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) mime = 'audio/mpeg';
    if (!mime && dl.data.type && dl.data.type.startsWith('audio/')) mime = dl.data.type.split(';')[0];
    if (!mime) { const ext = (p.split('.').pop() || '').toLowerCase(); mime = ext === 'm4a' || ext === 'mp4' || ext === 'aac' ? 'audio/mp4' : ext === 'ogg' ? 'audio/ogg' : ext === 'wav' ? 'audio/wav' : ext === 'mp3' ? 'audio/mpeg' : 'audio/webm'; }
    return URL.createObjectURL(new Blob([dl.data], { type: mime })); } } catch (e) {}
  return null;
}
async function resolveAudio(m, force) {
  const key = normPath(m && m.audio_path); if (!key) throw new Error('percorso mancante');
  if (!force && AU[key] && validAudioUrl(AU[key])) return AU[key];
  const cands = audioCandidates(m);
  for (const p of cands) { const u = await blobOk(p); if (u) return (AU[key] = u); } // prima il download: blob sempre valido
  for (const p of cands) { const u = await signedOk(p); if (u) return (AU[key] = u); }
  // ultimo ripiego: elenco della cartella della conversazione, match sul nome file
  if (m && m.client_id && m.pro_id) {
    const base = key.split('/').pop();
    for (const dir of [`${m.client_id}/${m.pro_id}`, `${m.pro_id}/${m.client_id}`]) {
      const ls = await sb.storage.from('voice').list(dir, { limit: 200 }).catch(() => null);
      const hit = ls && !ls.error && (ls.data || []).find(f => f.name === base);
      if (hit) { const u = (await blobOk(`${dir}/${hit.name}`)) || (await signedOk(`${dir}/${hit.name}`)); if (u) return (AU[key] = u); }
    }
  }
  throw new Error('vocale non disponibile');
}
async function urlFor(path, m) { return resolveAudio(m || { audio_path: path }, false); }
async function wavFallback(m) { // ripiego universale: scarica il vocale e lo converte in WAV (riproducibile ovunque, anche con codec non supportato)
  if (typeof window.toWav !== 'function') return null;
  const blob = await (await fetch(await resolveAudio(m, true))).blob();
  const wv = await window.toWav(blob, 600, 16000);
  const bin = atob(wv.b64); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
PLAY.a.addEventListener('error', async () => { // 1) URL scaduto/spostato: rigenera; 2) codec non supportato: WAV
  if (PLAY.ready !== PLAY.id) return; // errore del vocale lasciato, non di quello scelto adesso
  const m = msgById(PLAY.id); if (!m) return;
  if (PLAY.retried !== m.id) { PLAY.retried = m.id; delete AU[normPath(m.audio_path)]; try { PLAY.a.removeAttribute('src'); PLAY.a.load(); } catch (e) {}
    try { setAudioSrc(await resolveAudio(m, true)); await PLAY.a.play(); return; } catch (e) {} }
  if (PLAY.wavried !== m.id) { PLAY.wavried = m.id;
    try { const u = await wavFallback(m); if (u) { PLAY.a.src = u; await PLAY.a.play(); return; } } catch (e) {} }
  PLAY.failed = m.id; paintPlayer(); chToast('Vocale non riproducibile su questo dispositivo: prova a ricaricare o usa Trascrivi.');
});
async function playMsg(id, at) {
  const m = msgById(id); if (!m) return;
  if (PLAY.id !== m.id || PLAY.ready !== m.id || !PLAY.a.src || PLAY.failed === m.id) { // nuovo vocale, oppure stesso vocale senza sorgente valida: risolvi di nuovo
    const old = PLAY.id, turn = PLAY.turn = (PLAY.turn || 0) + 1; PLAY.a.pause(); PLAY.on = false; PLAY.ready = null; PLAY.id = m.id; PLAY.pos = 0; PLAY.failed = null; PLAY.retried = null; PLAY.wavried = null;
    if (old && old !== m.id) { const ob = root.querySelector(`.ch-au[data-id="${old}"]`); if (ob) { const op = ob.querySelector('.ch-pl'); if (op) { op.dataset.on = 'false'; op.innerHTML = IC.play; op.setAttribute('aria-label', 'Ascolta'); } const os = ob.querySelector('.ch-stop'); if (os) os.hidden = true; ob.querySelector('.ch-bar i').style.width = '0'; const om = msgById(old); ob.querySelector('.ch-t').textContent = fmt(om && om.duration); } }
    paintPlayer(); if (!AU[normPath(m.audio_path)]) unlockPlayer();
    try { const u = await urlFor(m.audio_path, m); if (PLAY.turn !== turn) return; /* intanto è stato scelto un altro vocale */ setAudioSrc(u); PLAY.ready = m.id; } catch (e) { if (PLAY.turn !== turn) return; PLAY.failed = m.id; chToast('Vocale non disponibile: il file non è più presente.'); return; }
    try { PLAY.a.load(); } catch (e) {} /* AX r43: dopo un errore precedente alcuni browser non ripartono senza load() */
  } else if (at == null && PLAY.on) { PLAY.a.pause(); return; }
  PLAY.a.playbackRate = SPEED; PLAY.a.defaultPlaybackRate = SPEED;
  if (at != null) { const t = at * durOf(m); try { PLAY.a.currentTime = t; } catch (e) {} PLAY.pos = t; }
  try { await PLAY.a.play(); } catch (e) { if (e && e.name === 'NotSupportedError') PLAY.a.dispatchEvent(new Event('error')); else if (e && e.name === 'NotAllowedError') chToast('Vocale pronto: tocca di nuovo ▶ per ascoltarlo.'); }
}
async function msClick(e) {
  if (e.target.closest('[data-thretry]')) { const id = cur; thErr = null; render(true); loadMsgs().then(() => { if (cur === id) render(true); }); return; }
  const b = e.target.closest('[data-play],[data-stop],[data-seek],[data-speed],[data-tx],[data-del],[data-edit],[data-unr]'); if (!b) return;
  if (b.dataset.stop) { PLAY.a.pause(); try { PLAY.a.currentTime = 0; } catch (x) {} PLAY.pos = 0; PLAY.on = false; paintPlayer(); return; }
  if (b.dataset.unr) { if (msgById(b.dataset.unr) && msgById(b.dataset.unr).read_at) markUnread(b.dataset.unr); return; }
  if (b.dataset.play) return playMsg(b.dataset.play);
  if (b.dataset.seek) { const r = b.getBoundingClientRect(); return playMsg(b.dataset.seek, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); }
  if (b.dataset.speed) { SPEED = SPEEDS[(SPEEDS.indexOf(SPEED) + 1) % SPEEDS.length]; try { localStorage.setItem('chSpeed', SPEED); } catch (x) {} PLAY.a.playbackRate = SPEED; root.querySelectorAll('.ch-sp').forEach(x => x.textContent = String(SPEED).replace('.', ',') + 'x'); return; }
  if (b.dataset.tx) { const m = msgById(b.dataset.tx); if (!m) return; if (m.transcript) { OPEN[m.id] = !(OPEN[m.id] != null ? OPEN[m.id] : (m.sender !== m.client_id)); return render(true); } OPEN[m.id] = true; await transcribe(m); return; }
  if (b.dataset.del) return delMsg(b.dataset.del);
  if (b.dataset.edit) return editMsg(b.dataset.edit);
}
async function transcribe(m) {
  if (TXW[m.id] || m.transcript) return m.transcript;
  TXW[m.id] = true; render(true);
  try {
    const { data } = await sb.auth.getSession();
    let payload = { id: m.id };
    try { // il vocale si converte qui in WAV, che Gemini legge sempre
      const blob = await (await fetch(await urlFor(m.audio_path, m))).blob();
      const wv = await window.toWav(blob, 180, 8000); payload = { id: m.id, audio: wv.b64, mime: wv.mime };
    } catch (x) {}
    const r = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'errore ' + r.status);
    m.transcript = j.text;
  } catch (e) { const t = $('toast'); if (t) { t.textContent = 'Trascrizione non riuscita: ' + e.message; t.hidden = false; setTimeout(() => t.hidden = true, 5000); } }
  TXW[m.id] = false; render(true); return m.transcript;
}
function chEditDialog(initial) {
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'plO'; o.setAttribute('data-keep-open', '');
    o.innerHTML = `<div class="plB"><h2>Modifica messaggio</h2><textarea id="chEdTx" rows="4" style="width:100%;box-sizing:border-box;font:inherit;padding:10px;border-radius:12px;border:1.5px solid var(--line)">${esc(initial || '')}</textarea><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:10px"><button type="button" class="btn ghost" data-ed="no">Annulla</button><button type="button" class="btn" data-ed="ok">Salva modifica</button></div></div>`;
    document.body.appendChild(o);
    const tx = o.querySelector('#chEdTx'); if (tx) { tx.focus(); tx.setSelectionRange(tx.value.length, tx.value.length); }
    o.addEventListener('click', e => {
      if (e.target === o) { o.remove(); return res(null); }
      const b = e.target.closest('[data-ed]'); if (!b) return;
      const val = tx ? tx.value.trim() : '';
      o.remove();
      res(b.dataset.ed === 'ok' ? val : null);
    });
  });
}
async function editMsg(id) {
  const m = msgById(id); if (!m || m.sender !== me.id || m.pending || (m.kind && m.kind !== 'text')) return;
  const next = await chEditDialog(m.body || '');
  if (!next || next === String(m.body || '').trim()) return;
  const r = await sb.from('messages').update({ body: next }).eq('id', m.id).eq('sender', me.id).select('id,body');
  if (r.error || (Array.isArray(r.data) && !r.data.length)) {
    return chToast('Messaggio non modificato: ' + (r.error ? r.error.message : 'manca il permesso sul database (applica SQL step 81).'));
  }
  m.body = next;
  peers.forEach(p => { if (p.last && String(p.last.id) === String(m.id)) p.last.body = next; });
  if (cur) thSave(cur, msgs);
  render(true);
  chToast('Messaggio modificato');
}
async function gEdit(id) {
  const m = gMsgs.find(x => x.id === +id); if (!m || m.author !== me.id || !m.body) return;
  const next = await chEditDialog(m.body || '');
  if (!next || next === String(m.body || '').trim()) return;
  const r = await sb.from('com_posts').update({ body: next }).eq('id', m.id).eq('author', me.id).select('id,body');
  if (r.error || (Array.isArray(r.data) && !r.data.length)) {
    return chToast('Messaggio non modificato: ' + (r.error ? r.error.message : 'manca il permesso sul database (applica SQL step 81).'));
  }
  m.body = next;
  const g = GROUPS.find(x => x.last && x.last.id === m.id); if (g) g.last.body = next;
  renderGroup();
  chToast('Messaggio modificato');
}
/* r377 (punto 8): in chat diretta il coach può eliminare per tutti anche i messaggi dei propri clienti;
   il cliente può eliminare solo i propri messaggi, mai quelli del coach o di altri. */
const canDelMsg = m => !!m && !m.pending && (m.sender === me.id || (prof && prof.role === 'pro' && m.pro_id === me.id && m.sender === m.client_id));
async function delMsg(id) {
  const m = msgById(id); if (!m || !canDelMsg(m)) return;
  const mine = m.sender === me.id;
  const p = peers.find(x => x.id === cur);
  const who = (p && p.name) || 'questo cliente';
  const ask = mine
    ? (m.kind === 'audio' ? 'Eliminare questo vocale?' : m.kind === 'file' ? 'Eliminare questo allegato?' : 'Eliminare questo messaggio?')
    : (m.kind === 'audio' ? `Eliminare per tutti il vocale di ${who}?` : m.kind === 'file' ? `Eliminare per tutti l'allegato di ${who}?` : `Eliminare per tutti questo messaggio di ${who}?`);
  if (!await chConfirm(ask)) return;
  const r = await sb.from('messages').delete().eq('id', m.id).select('id');
  if (r.error || (Array.isArray(r.data) && !r.data.length)) {
    chToast('Messaggio non eliminato: ' + (r.error ? r.error.message : 'manca il permesso sul database (applica SQL step 81) oppure è già stato eliminato.'));
    return;
  }
  if (mine && m.kind === 'audio' && m.audio_path) sb.storage.from('voice').remove([normPath(m.audio_path)]).catch(() => {});
  if (mine && m.kind === 'file' && m.file_path) sb.storage.from('files').remove([m.file_path]).catch(() => {});
  if (PLAY.id === m.id) { PLAY.a.pause(); PLAY.id = null; PLAY.ready = null; }
  dropMsg(m.id);
}
function dropMsg(id) {
  msgs = msgs.filter(x => String(x.id) !== String(id));
  peers.forEach(p => { if (p.last && String(p.last.id) === String(id)) p.last = p.id === cur ? msgs[msgs.length - 1] : null; });
  if (cur) thSave(cur, msgs);
  render(true);
}
async function aiDraft() {
  const b = $('chAi'); if (!b || b.disabled) return; b.disabled = true; const lab = b.textContent; b.textContent = 'L\'AI ascolta…';
  try {
    const last = msgs.slice(-30);
    for (const m of last) if (m.kind === 'audio' && !m.transcript) await transcribe(m);
    const peer = peers.find(p => p.id === cur) || {};
    const conv = last.map(m => ({ from: m.sender === me.id ? 'coach' : 'cliente', text: m.kind === 'audio' ? `[vocale] ${m.transcript || '(non trascritto)'}` : m.kind === 'file' ? `[allegato: ${m.file_name || 'file'}] ${m.body || ''}` : m.body, at: m.created_at }));
    const { data } = await sb.auth.getSession();
    const r = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session && data.session.access_token) }, body: JSON.stringify({ mode: 'reply', client_id: cur, coach: prof.name || '', conv }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'errore ' + r.status);
    const t = $('chT'); if (t) { t.value = String(j.text || '').replace(/\{NOME\}/g, String(peer.name || '').split(' ')[0]); t.dispatchEvent(new Event('input')); t.focus(); }
  } catch (e) { alertBox('bozza AI non riuscita: ' + e.message); }
  if ($('chAi')) { $('chAi').disabled = false; $('chAi').textContent = lab; }
}
// Vocale come WhatsApp: tieni premuto e parla, rilascia per inviare; scorri a sinistra per annullare;
// scorri in su per bloccare e continuare a mani libere (poi Invia o Annulla). Invio automatico dopo una pausa: scelta dell'utente.
const vnAuto = () => { const p = prof && prof.prefs && prof.prefs.vn_auto; return p != null ? !!p : localStorage.getItem('vnAuto') === '1'; };
function setVa(v) { localStorage.setItem('vnAuto', v ? '1' : '0'); if (prof && sb && me) { prof.prefs = Object.assign({}, prof.prefs || {}, { vn_auto: v }); sb.from('profiles').update({ prefs: prof.prefs }).eq('id', me.id).then(() => {}, () => {}); } }
function paintVa() { const b = $('chVa'); if (!b) return; const v = vnAuto(); b.classList.toggle('on', v); b.textContent = 'Invio dopo una pausa: ' + (v ? 'sì' : 'no'); b.title = v ? 'Il vocale parte da solo dopo 3 secondi di silenzio' : 'Il vocale parte solo quando premi Invia'; }
let hold = null;
function recUI() { // ridisegna lo stato di registrazione dopo un render
  if (!rec || !$('chS')) return;
  if (rec.locked) { $('chS').hidden = true; $('chS').classList.remove('hold'); $('chR').hidden = false; paintVa(); }
  else { $('chS').hidden = false; $('chR').hidden = true; $('chS').classList.add('hold'); }
}
function micWire(b) {
  b.setAttribute('data-noelcolor', ''); // tenere premuto = vocale: mai il menu colore (segnalato da Tiziano 16/12)
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('pointerdown', e => {
    if (rec || hold || (e.button != null && e.button > 0)) return; e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch (x) {}
    hold = { x: e.clientX, y: e.clientY, id: e.pointerId, up: false };
    $('chS').classList.add('hold'); $('chHt').textContent = '0:00';
    // r149 (Mirko, app Android): se il dito si alza prima che la registrazione parta (tocco breve o finestra del permesso)
    // la registrazione resta accesa a mani libere invece di sparire; se qualcosa si blocca il microfono torna sempre usabile.
    const h0 = hold;
    startRec().then(ok => { if (!ok) { if (hold === h0) hold = null; $('chS') && $('chS').classList.remove('hold'); return; }
      if (hold && hold.up) { if (hold.cancel) endHold(false); else { hold = null; $('chS') && $('chS').classList.remove('hold'); lockRec(); handsFreeTip(); } } },
      () => { if (hold === h0) hold = null; $('chS') && $('chS').classList.remove('hold'); alertBox('il microfono non è partito. Riprova: se succede ancora chiudi e riapri l\'app.'); });
  });
}
function handsFreeTip() { alertTip('Sto registrando a mani libere: parla e tocca Invia quando hai finito (oppure Annulla).'); }
addEventListener('pointermove', e => {
    if (!hold || e.pointerId !== hold.id) return;
    const dy = hold.y - e.clientY, dx = hold.x - e.clientX;
    if (dy > 60 && rec) { hold = null; lockRec(); return; }
    if (dx > 110) { hold.cancel = true; if (rec) endHold(false); else hold.up = true; }
});
const holdUp = e => { if (!hold || e.pointerId !== hold.id) return; if (!rec) { hold.up = true; return; } endHold(!hold.cancel); };
// pointercancel = il sistema si prende il dito (finestra del permesso, gesto di Android): non è un "annulla" dell'utente
addEventListener('pointerup', holdUp); addEventListener('pointercancel', e => { if (!hold || e.pointerId !== hold.id) return; if (!rec) { hold.up = true; return; } hold = null; if ($('chS')) $('chS').classList.remove('hold'); lockRec(); handsFreeTip(); });
function endHold(send) {
  hold = null; if ($('chS')) $('chS').classList.remove('hold');
  if (!rec) return;
  const dur = (Date.now() - rec.t0) / 1000;
  if (send && dur < 0.8) { lockRec(); alertTip('Registrazione a mani libere: parla, poi premi Invia. Oppure tieni premuto e rilascia per inviare subito.'); return; }
  stopRec(send);
}
function lockRec() { if (!rec) return; rec.locked = true; rec.voiced = false; rec.quiet = 0; recUI(); }
function alertTip(t) { const n = $('chRn'); const el = document.createElement('div'); el.className = 'note'; el.style.cssText = 'padding:6px 14px;font-size:13px'; el.textContent = t; const f = $('chS'); if (f) { f.after(el); setTimeout(() => el.remove(), 4500); } }
function vad(stream) { // misura il volume per l'invio automatico dopo una pausa
  try {
    const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); const src = ac.createMediaStreamSource(stream); const an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    return { ac, level() { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) { const d = (v - 128) / 128; s += d * d; } return Math.sqrt(s / buf.length); } };
  } catch (e) { return null; }
}
async function startRec() {
  if (rec) return false;
  if (!canRec()) { alertBox('Microfono non disponibile qui: apri Meridian nel browser del telefono (Chrome/Safari aggiornato) e consenti il microfono.'); return false; }
  let stream;
  const gum = () => Promise.race([navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }),
    new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 30000))]);
  try { stream = await gum(); }
  catch (e) {
    if (await natMicPerm()) { try { stream = await gum(); } catch (e2) { stream = null; } }
    if (!stream) { alertBox(window.ReactNativeWebView ? 'Per i vocali serve il permesso del microfono: Impostazioni del telefono › App › Meridian › Autorizzazioni › Microfono › Consenti, poi riprova.' : e && e.name === 'NotAllowedError' ? 'Permesso microfono negato: nelle impostazioni del sito nel browser consenti il microfono per Meridian e riprova.' : e && e.name === 'NotFoundError' ? 'Nessun microfono trovato su questo dispositivo.' : 'Microfono non avviato: chiudi altre app che lo usano e riprova.'); return false; }
  }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  let mr; try { mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined); } catch (e) { try { mr = new MediaRecorder(stream); } catch (e2) { stream.getTracks().forEach(t => t.stop()); alertBox('Registrazione non supportata su questo dispositivo/browser.'); return false; } }
  const chunks = []; const t0 = Date.now();
  const v = vad(stream);
  rec = { mr, stream, chunks, t0, v, send: false, locked: false, voiced: false, quiet: 0, timer: setInterval(() => {
    const s = (Date.now() - t0) / 1000; const tx = fmt(s); $('chRt') && ($('chRt').textContent = tx); $('chHt') && ($('chHt').textContent = tx); if (s >= 300) stopRec(true);
    if (rec && rec.locked && rec.v && vnAuto()) { const l = rec.v.level(); if (l > 0.035) { rec.voiced = true; rec.quiet = 0; } else if (rec.voiced) { rec.quiet += 250; if (rec.quiet >= 3000) stopRec(true); } }
  }, 250) };
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.onstop = () => finishRec();
  mr.start(250);
  $('chRt') && ($('chRt').textContent = '0:00');
  if (!hold) lockRec(); else recUI();
  return true;
}
function natMicPerm() {
  const NA = window.__NATIVE_APP || {}; if (!window.ReactNativeWebView || !NA.stt) return Promise.resolve(false);
  return new Promise(res => {
    const prev = window.__nativeStt; let done = false;
    const post = m => { try { window.ReactNativeWebView.postMessage(JSON.stringify(m)); } catch (e) {} };
    const fin = ok => { if (done) return; done = true; window.__nativeStt = prev; post({ t: 'stt-abort' }); setTimeout(() => res(ok), 600); };
    window.__nativeStt = m => { m = m || {}; if (m.ev === 'error') fin(!/not-allowed|negato/i.test(String(m.error || '') + ' ' + String(m.message || ''))); else fin(true); };
    post({ t: 'stt-start', lang: 'it-IT' }); setTimeout(() => fin(false), 20000);
  });
}
function stopRec(send) { if (!rec) return; rec.send = send; clearInterval(rec.timer); try { rec.v && rec.v.ac.close(); } catch (e) {} try { rec.mr.stop(); } catch (e) { finishRec(); } rec.stream.getTracks().forEach(t => t.stop()); }
async function finishRec() {
  const r = rec; rec = null; if (!r) return;
  if ($('chS')) { $('chS').hidden = false; $('chR').hidden = true; $('chS').classList.remove('hold'); }
  const dur = (Date.now() - r.t0) / 1000;
  if (!r.send || dur < 0.8 || !r.chunks.length) return;
  const rawMime = (r.mr.mimeType || r.chunks[0].type || 'audio/webm').split(';')[0];
  let blob = new Blob(r.chunks, { type: rawMime });
  let mime = rawMime, ext = /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm';
  if (window.toWavBlob && !/mp4|aac|m4a/i.test(rawMime)) {
    const conv = await window.toWavBlob(blob, 300, 16000);
    blob = conv.blob; mime = conv.mime; ext = conv.ext;
  }
  const p = pair(); const path = `${p.client_id}/${p.pro_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  $('chMic') && ($('chMic').disabled = true);
  const upEl = document.createElement('div'); upEl.className = 'ch-up'; upEl.setAttribute('role', 'status');
  upEl.textContent = `Invio vocale (${fmt(dur)})…`;
  const form = $('chS'); if (form && form.parentNode) form.parentNode.insertBefore(upEl, form);
  const ct = mime === 'audio/m4a' ? 'audio/mp4' : mime;
  let up = await sb.storage.from('voice').upload(path, blob, { contentType: ct, upsert: false }).catch(e => ({ error: e }));
  if (up && up.error) { // r377: un tentativo automatico dopo 800 ms su rete mobile ballerina
    await new Promise(ok => setTimeout(ok, 800));
    up = await sb.storage.from('voice').upload(path, blob, { contentType: ct, upsert: false }).catch(e => ({ error: e }));
  }
  upEl.remove();
  if (up.error) { $('chMic') && ($('chMic').disabled = false); alertBox(up.error.message || String(up.error)); return; }
  AU[path] = URL.createObjectURL(blob);
  const { data, error } = await insMsg({ ...p, sender: me.id, kind: 'audio', audio_path: path, duration: Math.round(dur * 10) / 10, body: '' });
  $('chMic') && ($('chMic').disabled = false);
  if (error) { alertBox(error.message); return; }
  if (!msgs.find(x => x.id === data.id)) msgs.push(data);
  const pe = peers.find(x => x.id === cur); if (pe) pe.last = data;
  render(true);
  transcribe(data);
}

/* ---- piano alimentare (lato professionista) ---- */
const PL_DEF = () => ({ kcal: 2200, p: 160, c: 240, f: 65, meals: [
  { n: 'Colazione', t: '07:30', kcal: 480, note: '' }, { n: 'Spuntino', t: '10:30', kcal: 220, note: '' },
  { n: 'Pranzo', t: '13:00', kcal: 650, note: '' }, { n: 'Spuntino', t: '17:00', kcal: 250, note: '' }, { n: 'Cena', t: '20:30', kcal: 600, note: '' }] });
function plSplit(P) { // macro dei pasti in proporzione alle kcal del pasto sul totale
  const tot = P.meals.reduce((a, m) => a + (+m.kcal || 0), 0) || 1;
  P.meals.forEach(m => { const r = (+m.kcal || 0) / tot; m.p = Math.round(P.p * r); m.c = Math.round(P.c * r); m.f = Math.round(P.f * r); });
}
window.mealEditor = (id, name) => planEditor(id, name);
// apre la conversazione con un cliente da altre sezioni del coach
window.chatIsOpen = () => visible() && !!cur;
/* r325: anche il cliente entra direttamente nella conversazione col suo coach (pop-up del messaggio, notifica), non nella lista */
window.chatCached = id => (TH.get(id) || []).slice();
window.chatOpen = async id => {
  if (location.hash !== '#messaggi') { keepCur = true; location.hash = '#messaggi'; }
  if (!id) return;
  for (const t0 = Date.now(); (!prof || !me) && Date.now() - t0 < 12000;) await new Promise(r => setTimeout(r, 40));
  if (!prof || (prof.role === 'client' ? id !== prof.pro_id : prof.role !== 'pro')) return;
  if (prof.role === 'client') seedClientPeer();
  else if (!peers.find(p => p.id === id)) { // contatto non ancora in elenco (cliente nuovo, prima apertura): la chat si apre lo stesso, nome e foto arrivano dopo
    if (!peers.length) restorePeers();
    if (!peers.find(p => p.id === id)) { peers.push({ id, name: '…', unread: 0, last: null }); loadPeers().then(() => { if (cur === id) render(!!peers.find(p => p.id === id)); }); }
  }
  await openThread(id);
};
async function planEditor(cid, cname) {
  cid = cid || cur; const peer = peers.find(p => p.id === cid) || (cid && { id: cid, name: cname }); if (!peer) return;
  if (window.PLANS && PLANS.mealEditor) return PLANS.mealEditor(cid, peer.name || cname); // editor unico dei piani (plans.js)
  const { data, error } = await sb.from('meal_plans').select('plan,updated_at').eq('client_id', cid).maybeSingle();
  if (error) { alertBox(/meal_plans/.test(error.message) ? 'la tabella dei piani non è ancora attiva sul database.' : error.message); return; }
  let P = data ? JSON.parse(JSON.stringify(data.plan)) : PL_DEF();
  if (!data) plSplit(P);
  if (window.PROG) { try { await PROG.load(); } catch (x) {} }
  P.nweeks = Math.max(1, +P.nweeks || 1); if (!P.start) P.start = window.PROG ? PROG.nextMonday() : '';
  const recalc = keep => { if (!window.PROG) return; const pr = P.prog ? PROG.byId(P.prog) : null; if (P.prog && !pr) return; const fr = PROG.applyMeal(P, pr ? pr.rule || {} : {}, P.nweeks); P.weeks = keep && Array.isArray(P.weeks) ? fr.map((x, k) => P.weeks[k] && P.weeks[k].man ? P.weeks[k] : x) : fr; };
  recalc(true); // le settimane si ricalcolano sempre dalla progressione (quelle ritoccate a mano restano)
  const wkHtml = () => !window.PROG ? '' : `<div style="border-top:1px solid var(--line);margin:12px 0;padding-top:12px"><b>Programma a settimane</b>
      <div class="pl-g" style="margin-top:8px"><label>Durata (settimane)<input data-w="n" value="${P.nweeks}" inputmode="numeric"></label><label>Inizio<input type="date" data-w="start" value="${esc(P.start || '')}"></label><label style="grid-column:span 2">Progressione<select data-w="prog"><option value="">Nessuna: stesse calorie ogni settimana</option>${PROG.list().filter(x => x.kind === 'meal').map(x => `<option value="${x.id}" ${+P.prog === +x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="new">+ Nuova progressione…</option></select></label></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"><button type="button" class="chip" data-a="wm">− settimana</button><button type="button" class="chip" data-a="wp">+ settimana</button>${[4, 6, 8, 12].map(n => `<button type="button" class="chip" data-a="wn" data-n="${n}">${n} settimane</button>`).join('')}${P.nweeks > 1 ? '<button type="button" class="chip" data-a="wr">Ricalcola</button>' : ''}${P.prog ? '<button type="button" class="chip" data-a="pged" title="Vedi e modifica i campi di questa progressione">Modifica progressione</button>' : ''}</div>
      ${P.nweeks > 1 ? `<div style="overflow:auto"><table class="pl-wk" style="border-collapse:collapse;font-size:13px;width:100%"><tr><th style="text-align:left">Sett.</th><th>Kcal</th><th>P</th><th>C</th><th>F</th></tr>${P.weeks.map((x, k) => `<tr style="${x.brk ? 'background:#fff7e8' : ''}"><td>${k + 1}${x.brk ? ' · pausa' : ''}</td><td>${x.kcal}</td>${['p', 'c', 'f'].map(m => `<td><input data-wc="${k}:${m}" value="${x[m]}" inputmode="numeric" style="width:70px;min-height:34px;padding:4px 6px"></td>`).join('')}</tr>`).join('')}</table></div>${P.prog && Math.max(...P.weeks.filter(w => !w.brk).map(w => w.kcal)) - Math.min(...P.weeks.filter(w => !w.brk).map(w => w.kcal)) <= 5 ? '<p class="note" style="color:var(--tx-err,#c62828)"><b>Attenzione:</b> con questa progressione le settimane restano piatte (stesse kcal). Apri «Modifica progressione» e controlla gli incrementi settimanali.</p>' : ''}<p class="note">I pasti di ogni settimana si adattano in proporzione. Il cliente vede in automatico la settimana in corso.</p>` : ''}</div>`;
  const ov = document.createElement('div'); ov.className = 'pl-ov'; document.body.appendChild(ov);
  const num = v => Math.max(0, Math.round(+v || 0));
  const draw = () => {
    P.kcal = P.p * 4 + P.c * 4 + P.f * 9;
    const S = P.meals.reduce((a, m) => ({ k: a.k + (+m.kcal || 0), p: a.p + (+m.p || 0), c: a.c + (+m.c || 0), f: a.f + (+m.f || 0) }), { k: 0, p: 0, c: 0, f: 0 });
    const off = Math.abs(S.k - P.kcal) > 40 || Math.abs(S.p - P.p) > 5 || Math.abs(S.c - P.c) > 8 || Math.abs(S.f - P.f) > 4;
    ov.innerHTML = `<div class="pl-bx" role="dialog" aria-label="Piano alimentare">
      <h2>Piano alimentare di ${esc(peer.name || 'cliente')}</h2>
      <p class="note">${data ? 'Ultimo aggiornamento ' + new Date(data.updated_at).toLocaleString('it-IT') + '. ' : ''}Il cliente lo collega al ricettario con un tasto: ogni ricetta si adatta ai macro del pasto.</p>
      <div class="pl-g"><label>Proteine (g)<input data-k="p" value="${P.p}" inputmode="numeric"></label><label>Carboidrati (g)<input data-k="c" value="${P.c}" inputmode="numeric"></label><label>Grassi (g)<input data-k="f" value="${P.f}" inputmode="numeric"></label><label>Kcal giornata<input value="${P.kcal}" disabled></label></div>
      <div class="pl-opt" style="border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:12px"><b>Cosa riceve il cliente</b>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button type="button" class="chip" data-a="mode" data-m="meals" style="${P.mode !== 'macros' ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">Piano con i pasti</button><button type="button" class="chip" data-a="mode" data-m="macros" style="${P.mode === 'macros' ? 'background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)' : ''}">Solo i macro del giorno</button></div>
        <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" data-o="show_kcal" ${P.show_kcal !== false ? 'checked' : ''} style="width:auto"> Il cliente vede le calorie</label>
        <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:4px"><input type="checkbox" data-o="show_macros" ${P.show_macros !== false ? 'checked' : ''} style="width:auto"> Il cliente vede i grammi di proteine, carboidrati e grassi</label></div>
      ${P.mode === 'macros' ? '<p class="note">Il cliente vede solo i totali del giorno e compone i pasti da solo: nel Diario registra cosa mangia e tu lo vedi.</p>' : `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><b>Pasti</b><span style="display:flex;gap:8px"><button type="button" class="chip" data-a="split">Ripartisci macro sui pasti</button><button type="button" class="chip" data-a="add">+ Pasto</button></span></div>
      ${P.meals.map((m, i) => `<div class="pl-m"><label>Pasto<input data-i="${i}" data-f="n" value="${esc(m.n)}"></label><label>Ora<input data-i="${i}" data-f="t" value="${esc(m.t || '')}"></label><label>Kcal<input data-i="${i}" data-f="kcal" value="${m.kcal || 0}" inputmode="numeric"></label><label>P<input data-i="${i}" data-f="p" value="${m.p || 0}" inputmode="numeric"></label><label>C<input data-i="${i}" data-f="c" value="${m.c || 0}" inputmode="numeric"></label><label>F<input data-i="${i}" data-f="f" value="${m.f || 0}" inputmode="numeric"></label><button type="button" class="pl-x" data-a="del" data-i="${i}" aria-label="Togli pasto">×</button><textarea data-i="${i}" data-f="note" placeholder="Alimenti o indicazioni (facoltativo), es. yogurt greco 250 g, avena 60 g, frutti di bosco">${esc(m.note || '')}</textarea></div>`).join('')}
      <div class="pl-sum ${off ? 'bad' : ''}">Somma pasti: ${S.k} kcal · ${S.p} P · ${S.c} C · ${S.f} F ${off ? '(diversa dal totale della giornata: usa "Ripartisci macro sui pasti" o correggi a mano)' : '(torna con la giornata)'}</div>`}
      ${wkHtml()}
      <label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-bottom:12px"><input type="checkbox" id="plN" checked> Avvisa il cliente in chat</label>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="chip" data-a="close">Annulla</button><button type="button" class="btn" data-a="save">Salva piano</button></div></div>`;
  };
  draw();
  ov.addEventListener('change', async e => { const t = e.target;
    if (t.dataset.w) { if (t.dataset.w === 'n') { P.nweeks = Math.max(1, Math.min(52, num(t.value) || 1)); recalc(true); } else if (t.dataset.w === 'start') P.start = t.value; else { if (t.value === 'new') { const d = await PROG.editor('meal', null); P.prog = d && d.id ? d.id : ''; } else P.prog = t.value; recalc(); } return draw(); }
    if (t.dataset.wc) { const [k, m] = t.dataset.wc.split(':'); const x = P.weeks[+k]; x[m] = num(t.value); x.kcal = x.p * 4 + x.c * 4 + x.f * 9; x.man = true; return draw(); }
    if (t.dataset.o) { P[t.dataset.o] = t.checked; return; }
    if (t.dataset.k) { P[t.dataset.k] = num(t.value); recalc(true); draw(); } else if (t.dataset.f) { const m = P.meals[+t.dataset.i]; m[t.dataset.f] = ['n', 't', 'note'].includes(t.dataset.f) ? t.value : num(t.value); if (t.dataset.f !== 'note' && t.dataset.f !== 'n' && t.dataset.f !== 't') draw(); } });
  ov.addEventListener('click', async e => {
    if (e.target === ov) return ov.remove();
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'close') return ov.remove();
    if (a === 'split') { plSplit(P); return draw(); }
    if (a === 'mode') { if (b.dataset.m === 'macros') P.mode = 'macros'; else delete P.mode; return draw(); }
    if (a === 'wp' || a === 'wm' || a === 'wn') { P.nweeks = Math.max(1, Math.min(52, a === 'wn' ? +b.dataset.n : P.nweeks + (a === 'wp' ? 1 : -1))); recalc(true); return draw(); }
    if (a === 'wr') { recalc(); return draw(); }
    if (a === 'pged') { const cur = P.prog && PROG.byId(P.prog); if (!cur) return; const d = await PROG.editor('meal', cur); if (d && d.deleted) { P.prog = ''; recalc(); } else if (d && d.id) { P.prog = d.id; recalc(true); } return draw(); }
    if (a === 'add') { P.meals.push({ n: 'Pasto', t: '', kcal: 0, p: 0, c: 0, f: 0, note: '' }); return draw(); }
    if (a === 'del') { P.meals.splice(+b.dataset.i, 1); return draw(); }
    if (a === 'save') {
      ov.querySelectorAll('[data-f]').forEach(t => { const m = P.meals[+t.dataset.i]; if (m) m[t.dataset.f] = ['n', 't', 'note'].includes(t.dataset.f) ? t.value.trim() : num(t.value); });
      P.meals.forEach(m => { if (!m.kcal) m.kcal = m.p * 4 + m.c * 4 + m.f * 9; });
      P.kcal = P.p * 4 + P.c * 4 + P.f * 9;
      if (P.nweeks > 1) recalc(true); else { delete P.weeks; delete P.prog; }
      b.disabled = true;
      const { error: er } = await sb.from('meal_plans').upsert({ client_id: cid, pro_id: me.id, plan: P, updated_at: new Date().toISOString() });
      if (er) { b.disabled = false; alertBox(er.message); return; }
      if ($('plN') && $('plN').checked) {
        const body = `Ho aggiornato il tuo piano alimentare${P.nweeks > 1 ? ' (programma di ' + P.nweeks + ' settimane, le calorie cambiano in automatico ogni settimana)' : ''}: ${P.kcal} kcal, ${P.p} g proteine, ${P.c} g carboidrati, ${P.f} g grassi. In Nutrizione → Ricettario premi "Connetti al tuo Piano Alimentare" e le ricette si adattano a ogni pasto.`;
        const { data: d2 } = await insMsg({ client_id: cid, pro_id: me.id, sender: me.id, body });
        if (d2 && cid === cur && !msgs.find(x => x.id === d2.id)) { msgs.push(d2); const pe = peers.find(x => x.id === cur); if (pe) pe.last = d2; render(true); }
      }
      ov.remove(); toastOk('Piano salvato'); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid } }));
    }
  });
}
function toastOk(m) { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; setTimeout(() => t.hidden = true, 2500); } }

const lastTxt = l => l ? (l.kind === 'audio' ? '🎤 Messaggio vocale' + (l.duration ? ' (' + fmt(l.duration) + ')' : '') + (l.transcript ? ': ' + l.transcript : '') : l.kind === 'file' ? (/^video\//.test(l.file_type || '') ? '🎬 Video' : '📎 ' + (l.file_name || 'Allegato')) + (l.body ? ' · ' + l.body : '') : unb(l.body || '')) : '';
const whenTxt = d => { if (!d) return ''; const t = new Date(d), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(n) - day(t)) / 864e5); if (diff <= 0) return tm(d); if (diff === 1) return 'ieri'; if (diff < 7) return t.toLocaleDateString('it-IT', { weekday: 'long' }); return t.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' }); };
/* filtro della lista: "Tutti" o "Da leggere", ricordato sul dispositivo */
let FLT = (() => { try { return localStorage.getItem('chFlt') === 'un' ? 'un' : 'all'; } catch (e) { return 'all'; } })();
if(!window.__chFltWire){window.__chFltWire=1;document.addEventListener('click',e=>{const f=e.target.closest&&e.target.closest('#v-messaggi [data-flt]');if(!f)return;FLT=f.dataset.flt;try{localStorage.setItem('chFlt',FLT)}catch(x){}refreshList();},true);}
function fltHtml() {
  const nU = peers.filter(p => p.unread).length + GROUPS.filter(g => g.unread).length, pro = prof.role === 'pro';
  if (!pro && peers.length < 2) return ''; // il cliente ha una sola chat (il coach): il filtro non serve
  return `<div class="ch-flt" role="tablist" aria-label="Filtro chat" data-nocn data-noreorder data-noic><button type="button" role="tab" data-flt="all" class="${FLT === 'all' ? 'on' : ''}" aria-selected="${FLT === 'all'}">Tutti</button><button type="button" role="tab" data-flt="un" class="${FLT === 'un' ? 'on' : ''}" aria-selected="${FLT === 'un'}">Da leggere${nU ? ` <i>${nU}</i>` : ''}</button>${pro ? `<button type="button" class="ch-rr" data-rr="1" title="Decidi se i clienti vedono quando hai letto i loro messaggi">Conferme di lettura: ${prof.read_receipts === false ? 'nascoste' : 'visibili'}</button>` : ''}</div>`;
}
let GROUPS=[],gCur=null,gMsgs=[],gLoaded=false,gReacts=[];
/* r215: apre una chat di gruppo da un altro punto dell'app (ricerca universale): key 's:ID' spazio community, 'g:ID' gruppo clienti */
window.chatOpenGroup=async key=>{ if(location.hash!=='#messaggi'){keepCur=true;location.hash='#messaggi';}
 const t0=Date.now(); while((!prof||!me)&&Date.now()-t0<12000)await new Promise(r=>setTimeout(r,150)); if(!prof)return false;
 if(!GROUPS.some(x=>x.key===key))await loadGroups(); const g=GROUPS.find(x=>x.key===key); if(!g)return false;
 gCur=g;gMarkSeen(g);cur=null;gMsgs=[];render();await loadGroupMsgs();render();return true; };
const gOwner=()=>prof&&prof.role==='pro'?me.id:(prof&&prof.pro_id);
/* Gruppi da leggere: com_posts non ha read_at per utente; ultima apertura salvata sul dispositivo.
   Prima vista di un gruppo = base all'ultimo messaggio (niente vecchi messaggi segnati da leggere in massa). */
const gSeenKey=()=>'chGroupSeen:'+(me&&me.id||'');
const gSeen=()=>{try{return JSON.parse(localStorage.getItem(gSeenKey())||'{}')}catch(e){return{}}};
function gMarkSeen(g){ if(!g)return; const s=gSeen(); s[g.key]=new Date().toISOString(); try{localStorage.setItem(gSeenKey(),JSON.stringify(s))}catch(e){} g.unread=0; }
async function loadGroups(){ if(!prof||!me)return; try{const o=gOwner();let spaces=[],cgroups=[];
 if(prof.role==='pro'){const [sp,cg]=await Promise.all([sb.from('com_spaces').select('*').eq('pro_id',o).order('sort').order('id'),sb.from('client_groups').select('*').eq('pro_id',o).order('name')]);
  spaces=(sp.data||[]).filter(x=>x.visible!==false);cgroups=(cg.data||[]).filter(x=>x.visible===true);}
 else{let r=await sb.rpc('my_spaces2');if(r.error||!Array.isArray(r.data))r=await sb.rpc('my_spaces');spaces=(Array.isArray(r.data)?r.data:[]).filter(x=>!x.locked);
  const g=await sb.rpc('my_groups');cgroups=Array.isArray(g.data)?g.data:[];}
 const lp=await sb.from('com_posts').select('id,space_id,group_id,body,author,author_name,media_type,created_at').eq('pro_id',o).order('created_at',{ascending:false}).limit(200);
 const posts=lp.data||[]; if(window.MSGINFO)MSGINFO.delivered(posts);
 const seen=gSeen(); let seenDirty=false;
 const mkG=(x,kind,match)=>{ const mine=posts.filter(match), last=mine[0]||null, key=(kind==='space'?'s:':'g:')+x.id;
   if(!seen[key]){ seen[key]=last?last.created_at:new Date().toISOString(); seenDirty=true; }
   const unread=(gCur&&gCur.key===key)?0:mine.filter(m=>m.author!==me.id&&m.created_at>seen[key]).length;
   return {...x,kind,key,icon:kind==='client'?'👥':x.icon,last,unread}; };
 GROUPS=spaces.map(x=>mkG(x,'space',m=>m.space_id===x.id))
  .concat(cgroups.map(x=>mkG(x,'client',m=>m.space_id==null&&m.group_id===x.id)));
 if(seenDirty){ try{localStorage.setItem(gSeenKey(),JSON.stringify(seen))}catch(e){} }
 gLoaded=true;if(location.hash==='#messaggi'&&!gCur)refreshList();}catch(e){} }
async function loadGroupMsgs(){ if(!gCur)return; let q=sb.from('com_posts').select('*').order('created_at',{ascending:true}).limit(200);
 q=gCur.kind==='client'?q.eq('group_id',gCur.id).is('space_id',null):q.eq('space_id',gCur.id);
 const r=await q; gMsgs=r.data||[]; const ids=gMsgs.map(m=>m.id); gReacts=ids.length?((await sb.from('com_reactions').select('*').in('post_id',ids)).data||[]):[]; }
function groupRow(g){const l=g.last,sub=l?((l.author_name?l.author_name+': ':'')+(/audio/.test(l.media_type||'')?'🎤 Vocale':/video/.test(l.media_type||'')?'🎬 Video':/image/.test(l.media_type||'')?'📷 Foto':(l.body||''))):'Gruppo · scrivi il primo messaggio';
 return `<button type="button" data-gp="${g.key}" class="${gCur&&gCur.key===g.key?'on':''}${g.unread?' un':''}"><span class="ch-av" aria-hidden="true">👥</span><span class="ch-txt"><span class="r1"><span class="nm">${esc(g.icon&&g.icon!=='💬'?g.icon+' ':'')}${esc(g.name)}</span><span class="tt">${esc(whenTxt(l&&l.created_at))}</span></span><span class="r2"><span class="lm">Gruppo · ${esc(sub)}</span>${g.unread?`<span class="ch-badge" aria-label="${g.unread} messaggi da leggere">${g.unread>99?'99+':g.unread} da leggere</span>`:''}</span></span></button>`; }
function groupRows(){ return GROUPS.filter(g=>FLT!=='un'||g.unread).map(groupRow).join(''); }
function listRows() {
  const pro = prof.role === 'pro';
  if (!peers.length && peersState !== 'ok') return peersState === 'error'
    ? `<div class="ch-none">Le chat non sono ancora arrivate: il database sta rispondendo lentamente. <button type="button" class="chip" data-retry-peers="1">Riprova</button></div>`
    : `<div class="ch-none">Carico le chat…</div>`;
  if (!peers.length && !GROUPS.length) return `<div class="ch-none">${pro ? 'Nessun cliente ancora.' : 'Nessun contatto ancora.'}</div>`;
  const L = FLT === 'un' ? peers.filter(p => p.unread || p.id === cur) : peers;
  if (!L.length && !GROUPS.length) return `<div class="ch-none">Nessuna chat da leggere. <button type="button" class="chip" data-flt="all">Mostra tutti</button></div>`;
  if (FLT === 'un' && !L.length && !GROUPS.some(g => g.unread)) return `<div class="ch-none">Nessuna chat da leggere. <button type="button" class="chip" data-flt="all">Mostra tutti</button></div>`;
  const peerRow = p => { const av = pro ? `<span class="ch-av" data-cid="${esc(p.id)}">${esc(ini(p.name))}</span>` : avHtml(p, false); const sub = lastTxt(p.last) || (pro ? 'Nuovo cliente · nessun messaggio ancora' : 'Il tuo coach · scrivi il primo messaggio');
    const mine = p.last && p.last.sender === me.id;
    return `<button type="button" data-p="${p.id}" data-lp="anteprima" title="Tieni premuto per leggere senza aprire la chat" class="${p.id === cur ? 'on' : ''}${p.unread ? ' un' : ''}">${av}<span class="ch-txt"><span class="r1"><span class="nm">${esc(p.name || 'Senza nome')}</span><span class="tt">${esc(whenTxt(p.last && p.last.created_at))}</span></span><span class="r2"><span class="lm">${mine ? tickHtml(p.last) + 'Tu: ' : ''}${esc(sub)}</span>${p.unread ? `<span class="ch-badge" aria-label="${p.unread} messaggi da leggere">${p.unread > 99 ? '99+' : p.unread} da leggere</span>` : ''}</span></span></button>`; };
  /* r219 (Davide 19/12, come WhatsApp): chat con messaggi non letti in alto, gruppi compresi nell'ordine;
     prima i gruppi stavano sempre sopra e la chat del coach con 3 non letti finiva in basso. Poi attività recente. */
  const rows = L.map(p => ({ un: p.unread ? 1 : 0, at: String((p.last && p.last.created_at) || p.created_at || ''), html: peerRow(p) }));
  GROUPS.filter(g => FLT !== 'un' || g.unread).forEach(g => rows.push({ un: g.unread ? 1 : 0, at: String((g.last && g.last.created_at) || ''), html: groupRow(g) }));
  rows.sort((a, b) => (b.un - a.un) || b.at.localeCompare(a.at));
  return rows.map(r => r.html).join('');
}
function refreshList() { const L = $('chLi'); if (L) { L.innerHTML = listRows(); const F = $('chL') && $('chL').querySelector('.ch-flt'), h = fltHtml(); if (F) { if (h) F.outerHTML = h; else F.remove(); } } else if ($('chL')) $('chL').innerHTML = listHtml(); const X = $('chL'); if (X) resolveAvatars(X); }
function listHtml() { return `${fltHtml()}<div id="chLi">${listRows()}</div>`; } // la casella Cerca la aggiunge findall.js

/* ---- anteprima tenendo premuto (o tasto destro) su una chat della lista: si legge senza aprirla e senza segnarla come letta ---- */
const LP = { t: null, x: 0, y: 0, fired: false, el: null };
function wireLP(box) {
  if (box._lp) return; box._lp = 1;
  box.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-p]'); if (!b || (e.pointerType === 'mouse' && e.button !== 0)) return;
    LP.fired = false; LP.x = e.clientX; LP.y = e.clientY; LP.el = b; clearTimeout(LP.t);
    LP.t = setTimeout(() => { LP.fired = true; if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) {} peek(b.dataset.p); }, 450);
  });
  const stop = () => clearTimeout(LP.t);
  box.addEventListener('pointermove', e => { if (Math.abs(e.clientX - LP.x) > 10 || Math.abs(e.clientY - LP.y) > 10) stop(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => box.addEventListener(t, stop));
  box.addEventListener('scroll', stop, true);
  // tasto destro sul computer, e il "menu" del sistema che Android lancia dopo la pressione lunga: anteprima, mai il menu colore
  box.addEventListener('contextmenu', e => { const b = e.target.closest('[data-p]'); if (!b) return; e.preventDefault(); if (LP.fired) return; clearTimeout(LP.t); LP.fired = e.pointerType === 'touch' || !!(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents); peek(b.dataset.p); });
}
// un'altra parte dell'app (menu colore, trascinamento) chiede se questo elemento ha già un suo gesto: la riga della chat sì
addEventListener('dc-longpress', e => { const t = e.target; if (t && t.closest && t.closest('#chL [data-p]')) e.preventDefault(); });
async function peek(pid) {
  const p = peers.find(x => x.id === pid); if (!p) return;
  document.querySelectorAll('.ch-pvO').forEach(o => o.remove());
  const o = document.createElement('div'); o.className = 'ch-pvO'; o.setAttribute('data-keep-open', ''); o.setAttribute('data-nocn', '');
  const av = prof.role === 'pro' ? `<span class="ch-av" data-cid="${esc(p.id)}">${esc(ini(p.name))}</span>` : avHtml(p, false);
  o.innerHTML = `<div class="ch-pv" role="dialog" aria-label="Anteprima chat con ${esc(p.name || '')}"><div class="ch-pvH">${av}<span style="min-width:0;flex:1">${esc(p.name || 'Senza nome')}<small>${p.unread ? p.unread + (p.unread === 1 ? ' messaggio da leggere' : ' messaggi da leggere') + ' · restano da leggere' : 'Anteprima'}</small></span></div><div class="ch-pvB"><div class="ch-empty">Carico…</div></div><div class="ch-pvF"><button type="button" class="btn ghost" data-pv="x">Chiudi</button><button type="button" class="btn" data-pv="open">Apri la chat</button></div></div>`;
  document.body.appendChild(o);
  resolveAvatars(o);
  const close = () => { o.remove(); removeEventListener('keydown', onK, true); };
  const onK = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  addEventListener('keydown', onK, true);
  // il rilascio del dito che ha aperto l'anteprima non deve chiuderla né premere un pulsante
  let armed = false; o.addEventListener('pointerdown', () => { armed = true; });
  o.addEventListener('click', e => { if (!armed) return; const b = e.target.closest('[data-pv]'); if (e.target === o || (b && b.dataset.pv === 'x')) return close();
    if (b && b.dataset.pv === 'open') { close(); cur = null; openThread(pid); } });
  const c = prof.role === 'pro' ? { client_id: pid, pro_id: me.id } : { client_id: me.id, pro_id: pid };
  const { data, error } = await sb.from('messages').select('*').eq('client_id', c.client_id).eq('pro_id', c.pro_id).order('created_at', { ascending: false }).limit(12);
  const B = o.querySelector('.ch-pvB'); if (!B) return;
  if (error) { B.innerHTML = '<div class="ch-empty">Anteprima non disponibile.</div>'; return; }
  const L = (data || []).reverse();
  if (!L.length) { B.innerHTML = '<div class="ch-empty">Nessun messaggio ancora.</div>'; return; }
  const firstU = L.findIndex(m => m.sender !== me.id && !m.read_at);
  B.innerHTML = L.map((m, i) => { const out = m.sender === me.id, k = senderKind(m);
    const body = m.kind === 'audio' ? '🎤 Messaggio vocale' + (m.duration ? ' (' + fmt(m.duration) + ')' : '') + (m.transcript ? '\n' + esc(m.transcript) : '') : m.kind === 'file' ? '📎 ' + esc(m.file_name || 'Allegato') + (m.body ? '\n' + esc(m.body) : '') : bmd(m.body);
    return (i === firstU ? '<div class="ch-day" style="font-weight:700;opacity:.85">Da leggere</div>' : '') + `<div class="ch-m ${out ? 'out' : 'in'}${k === 'ai' ? ' ai' : ''}">${body}<small>${k === 'ai' ? '<span class="ch-tag">Coach AI</span>' : ''}${whenTxt(m.created_at)}${out ? tickHtml(m) : ''}</small></div>`; }).join('');
  B.scrollTop = 1e9;
}
/* conferme di lettura: scelta del professionista, vale per tutti i suoi clienti */
function rrDialog() {
  if (prof.role !== 'pro') return;
  const o = document.createElement('div'); o.className = 'ch-rrB'; o.setAttribute('data-keep-open', '');
  const on = prof.read_receipts !== false;
  o.innerHTML = `<div role="dialog" aria-label="Conferme di lettura"><h2 style="margin:0 0 6px">Conferme di lettura</h2><p class="note" style="margin:0">Tu vedi sempre le spunte dei clienti: una = inviato, due grigie = consegnato, due azzurre = letto. I clienti non possono nasconderle.</p>
    <label><input type="checkbox" id="chRrOn" ${on ? 'checked' : ''}><span>I miei clienti vedono quando ho letto i loro messaggi (spunte azzurre)<br><small class="note" style="font-weight:500">Se lo togli, ai clienti arrivano al massimo due spunte grigie (consegnato).</small></span></label>
    <div class="ch-err" id="chRrE"></div><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn ghost" data-rx="1">Chiudi</button><button type="button" class="btn" data-rs="1">Salva</button></div></div>`;
  document.body.appendChild(o);
  o.addEventListener('click', async e => {
    if (e.target === o || e.target.closest('[data-rx]')) return o.remove();
    if (!e.target.closest('[data-rs]')) return;
    const v = o.querySelector('#chRrOn').checked;
    const r = await sb.from('profiles').update({ read_receipts: v }).eq('id', me.id);
    if (r.error) { o.querySelector('#chRrE').textContent = /read_receipts/.test(r.error.message || '') ? 'Manca un passaggio sul database (SQL step 56): la scelta si potrà salvare dopo.' : r.error.message; return; }
    prof.read_receipts = v; if (window.SWR) window.SWR.set('prof:' + me.id, prof); o.remove(); refreshList(); toastOk(v ? 'I clienti vedono quando leggi' : 'I clienti non vedono più quando leggi');
  });
}

window.chConfirm = chConfirm;
function chConfirm(msg) { // conferma in-app: il confirm() nativo in alcune sessioni viene annullato in automatico
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'plO'; o.innerHTML = `<div class="plB"><h2>Confermi?</h2><p>${esc(msg)}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn ghost" data-c="no">Annulla</button><button type="button" class="btn" data-c="ok" style="background:#c62828;border-color:#c62828">Elimina</button></div></div>`; document.body.appendChild(o);
    o.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (e.target === o) { o.remove(); return res(false); } if (!b) return; o.remove(); res(b.dataset.c === 'ok'); });
  });
}
function alertBox(m) { const t = $('toast'); if (t) { t.textContent = 'Messaggio non inviato: ' + m; t.hidden = false; setTimeout(() => t.hidden = true, 4000); } }

init();
/* ---- allegati ---- */
const FU = {};
function fileHtml(m) {
  const img = /^image\//.test(m.file_type || ''), vid = /^video\//.test(m.file_type || '');
  const media = img ? `<img class="ch-fimg" data-fp="${esc(m.file_path)}" alt="${esc(m.file_name || 'immagine')}">` : vid ? `<video class="ch-fimg" data-fp="${esc(m.file_path)}" controls playsinline preload="metadata"></video>` : `<a class="ch-file" data-fp="${esc(m.file_path)}" target="_blank" rel="noopener">📎 ${esc(m.file_name || 'Allegato')}</a>`;
  return media + (m.body ? `<div class="ch-cap">${esc(m.body)}</div>` : '');
}
async function fileUrl(path) {
  if (FU[path]) return FU[path];
  const { data, error } = await sb.storage.from('files').createSignedUrl(path, 60 * 60 * 6);
  if (error) throw error; return (FU[path] = data.signedUrl);
}
function hydrateFiles() {
  root.querySelectorAll('[data-fp]').forEach(async el => {
    if (el.dataset.ok) return; el.dataset.ok = 1;
    try { const u = await fileUrl(el.dataset.fp); if (el.tagName === 'A') el.href = u; else { el.src = el.tagName === 'VIDEO' && window.VIDCAM ? VIDCAM.frame(u) : u; if (el.tagName === 'IMG') el.onclick = () => window.open(u, '_blank'); } } catch (e) { el.replaceWith(Object.assign(document.createElement('span'), { textContent: 'Allegato non disponibile' })); }
  });
}
/* video (fotocamera o graffetta): la bolla compare subito con l'anteprima e la percentuale, il caricamento va in sottofondo
   anche cambiando chat, riprova se cade la rete e oltre 50 MB riduce il video da solo (vidup.js, vidcam.js) */
const takeText = () => { const t = $('chT'); const v = t ? t.value.trim() : ''; if (t) { t.value = ''; t.style.height = 'auto'; } return v; };
function camOpen() {
  if (!window.VIDCAM) return; const id = cur, p = peers.find(x => x.id === id), t = $('chT');
  VIDCAM.open({ title: 'Video per ' + (p && p.name || 'la chat'), text: t ? t.value.trim() : '', onSend: (f, cap) => { if (cur === id) takeText(); sendVideo(f, cap, id); } });
}
async function sendVideo(f, cap, id) {
  const p = prof.role === 'pro' ? { client_id: id, pro_id: me.id } : { client_id: me.id, pro_id: id };
  if (cap && prof.role === 'pro' && window.MVARS && MVARS.has(cap)) { try { cap = await MVARS.fillFor(cap, p.client_id); } catch (x) {} }
  VIDCAM.queue({ key: camKey(id), bucket: 'files', dir: [p.client_id, p.pro_id], file: f, caption: cap, insert: async r => {
    FU[r.path] = r.url;
    const { data, error } = await insMsg({ ...p, sender: me.id, kind: 'file', file_path: r.path, file_name: r.name, file_type: r.type, body: cap || '' }); if (error) return { error };
    if (cur === id && !msgs.find(x => x.id === data.id)) msgs.push(data);
    const pe = peers.find(x => x.id === id); if (pe) pe.last = data; return {};
  } });
}
addEventListener('dc-vidcam', e => {
  const k = e.detail.key; if (!prof) return;
  if (gCur) { if (k === 'g:' + gCur.key) renderGroup(); return; }
  if (cur && k === camKey()) { const ms = $('chMs'), end = !ms || ms.scrollHeight - ms.scrollTop - ms.clientHeight < 160; render(true); if (e.detail.add || end) { const m = $('chMs'); if (m) m.scrollTop = 1e9; } }
  else if ($('chL')) refreshList();
});
async function sendFile(f) {
  if (window.VIDCAM && window.VIDUP && /^video\//.test(VIDUP.typeOf(f))) return sendVideo(f, takeText(), cur);
  if (f.size > 25 * 1024 * 1024) { alertBox(/^video\//.test(f.type || '') ? 'Video troppo grande: massimo 25 MB. Taglialo o registralo più corto (circa 1 minuto) e riprova.' : 'File troppo grande: massimo 25 MB.'); return; }
  const p = pair(), safe = f.name.replace(/[^\w.\-]+/g, '_').slice(-80);
  const path = `${p.client_id}/${p.pro_id}/${Date.now()}-${safe}`;
  let cap = $('chT') ? $('chT').value.trim() : '';
  if (cap && prof.role === 'pro' && window.MVARS && MVARS.has(cap)) { try { cap = await MVARS.fillFor(cap, p.client_id); } catch (x) {} }
  $('chClip').disabled = true;
  /* r145 (Mirko, 15/12: video scelto ma «nessun pulsante di invio»): il file parte da solo appena scelto; durante il caricamento
     (un video può metterci decine di secondi) ora si vede una riga «Invio di … in corso» sopra la casella, finché non arriva in chat */
  const upEl = document.createElement('div'); upEl.className = 'ch-up'; upEl.setAttribute('role', 'status');
  upEl.textContent = `Invio di ${f.name} (${(f.size / 1048576).toFixed(f.size < 10485760 ? 1 : 0).replace('.', ',')} MB) in corso…`;
  const form = $('chS'); if (form && form.parentNode) form.parentNode.insertBefore(upEl, form);
  let up; try { up = await sb.storage.from('files').upload(path, f, { contentType: f.type || 'application/octet-stream', upsert: false }); } catch (x) { up = { error: x }; } finally { upEl.remove(); }
  if (up.error) { $('chClip') && ($('chClip').disabled = false); alertBox(up.error.message || String(up.error)); return; }
  FU[path] = URL.createObjectURL(f);
  const { data, error } = await insMsg({ ...p, sender: me.id, kind: 'file', file_path: path, file_name: f.name, file_type: f.type || '', body: cap });
  $('chClip') && ($('chClip').disabled = false);
  if (error) { alertBox(error.message); return; }
  if (cap) { $('chT').value = ''; }
  if (!msgs.find(x => x.id === data.id)) msgs.push(data);
  const pe = peers.find(x => x.id === cur); if (pe) pe.last = data;
  render(true);
}
})();
