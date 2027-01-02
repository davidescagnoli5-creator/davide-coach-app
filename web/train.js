/* Allenamento stile Coach Plus: libreria esercizi, schede, progressioni, allenamenti completati, note per esercizio, allegati, gruppi. */
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* r259 (Davide 21/12): gli allegati caricati dal cliente non portano didascalie automatiche con programma/sessione;
   il file sta nel suo esercizio e resta riconoscibile. Nascondo anche le vecchie didascalie «Esecuzione · …»,
   senza toccare i testi scritti davvero dal cliente o dal coach. */
const noteBody = n => (n && (n.file_path || n.file_name) && /^Esecuzione\s*·/i.test(String(n.body || '').trim())) ? '' : String((n && n.body) || '');
const host = $('v-allenamento'); if (!host) return;

/* la demo resta per chi non ha fatto l'accesso */
const demo = document.createElement('div'); demo.id = 'trDemo';
[...host.childNodes].forEach(n => { if (!(n.nodeType === 1 && n.classList.contains('dcSnap'))) demo.appendChild(n); }); // r193: snapshot overlay resta in host, mai dentro demo
host.appendChild(demo);
const box = document.createElement('div'); box.id = 'tr'; box.hidden = true; host.appendChild(box);
demo.insertAdjacentHTML('afterbegin', '<div class="c ice" style="margin-bottom:14px;padding:12px 14px">Questa è una scheda di esempio. <a href="#messaggi">Entra con il tuo account</a> per vedere le schede del tuo coach o, se sei un professionista, per crearle.</div>');

const st = document.createElement('style');
st.textContent = `
#tr .tr-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px}
#tr .tr-tabs button{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:8px 14px;font-weight:700;cursor:pointer;color:inherit;min-height:40px}
#tr .tr-tabs button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
#tr .tr-b{background:#e53935;color:var(--tx-onacc,#fff);border-radius:99px;font-size:11px;padding:1px 7px;margin-left:6px}
#tr .tr-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
#tr .tr-top .grow{flex:1}
#tr .tr-list{display:grid;gap:10px}
#tr .tr-it{display:flex;gap:12px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--bg);cursor:pointer;text-align:left;color:inherit;width:100%}
#tr .tr-it:hover{border-color:var(--blu)}
#tr .tr-it .grow{flex:1;min-width:0}
#tr .tr-it small{display:block;color:var(--mut);font-size:13px}
#tr .tr-ic{width:42px;height:42px;border-radius:12px;background:var(--ice);display:grid;place-items:center;flex:none;font-size:20px}
#tr .tr-new{border-left:4px solid var(--blu)}
#tr .tr-ex{border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:12px;background:var(--bg);max-width:100%;box-sizing:border-box;overflow:hidden}
#tr .tr-tech{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}
#tr .tr-novid{aspect-ratio:16/9;display:grid;place-items:center;background:var(--ice);border-radius:12px;color:var(--mut);font-weight:700;text-align:center;padding:16px;margin:8px 0;box-sizing:border-box}
@media(max-width:700px){#tr .tr-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}#tr .tr-ex{padding:12px}}
#tr .tr-ex h3{margin:0 0 2px;font-size:18px}
#tr .tr-tile.sk{border-style:dashed}
.trSkT{border-style:dashed!important}
#tr .trSkB{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:1px dashed var(--line);border-radius:12px;padding:10px 12px;margin:8px 0}
#tr .trSkB .grow{flex:1 1 180px}
#tr .tr-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:12px 0 16px}
#tr .tr-tile{position:relative;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:var(--bg);cursor:pointer;text-align:left;color:inherit;padding:0;font:inherit;min-width:0}
#tr .tr-tile:hover{border-color:var(--blu)}
#tr .tr-tile .tim{position:relative;aspect-ratio:16/10;background:var(--ice);display:grid;place-items:center;font-size:30px;overflow:hidden}
#tr .tr-tile .tim img,#tr .tr-tile .tim .xvV,#tr .tr-tile .tim .xvY,#tr .tr-tile .tim .xvD,#tr .tr-tile .tim .xvD video,#tr .tr-tile .tim .xvY iframe{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border:0}
#tr .tr-tile .tim .xvY iframe{pointer-events:none}
#tr .tr-tile .tim i{position:absolute;right:6px;bottom:6px;width:28px;height:28px;border-radius:50%;background:rgba(11,13,18,.7);color:var(--tx-onacc,#fff);font-style:normal;font-size:12px;display:grid;place-items:center}
#tr .tr-tile .tn{position:absolute;left:6px;top:6px;min-width:26px;height:26px;padding:0 6px;border-radius:13px;background:var(--blk,#0b0d12);color:var(--tx-onacc,#fff);font-size:13px;font-weight:800;display:grid;place-items:center}
#tr .tr-tile .ttx{padding:8px 10px 10px;display:flex;flex-direction:column;gap:2px;min-width:0}
#tr .tr-tile b{font-size:14px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#tr .tr-tile small{color:var(--mut);font-size:12px}
#tr .tr-tile .tbar{height:4px;border-radius:2px;background:var(--line);margin-top:6px;overflow:hidden}
#tr .tr-tile .tbar span{display:block;height:100%;background:var(--blu)}
#tr .tr-tile.ok{border-color:var(--tx-ok,#2e7d32)}
#tr .tr-tile.ok .tbar span{background:#2e7d32}
#tr .tr-nav{display:flex;gap:8px;align-items:center;margin:12px 0}
#tr .tr-nav .grow{flex:1;text-align:center;color:var(--mut);font-size:14px;font-weight:700}
body>.tr-rest{white-space:nowrap;position:fixed;left:50%;bottom:calc(84px + var(--sab));transform:translateX(-50%);z-index:60;background:var(--blk,#0b0d12);color:var(--tx-onacc,#fff);border-radius:24px;padding:10px 16px;display:flex;gap:12px;align-items:center;font-weight:800;box-shadow:0 6px 20px rgba(0,0,0,.25)}
body>.tr-rest button{background:none;border:1px solid rgba(255,255,255,.4);color:var(--tx-onacc,#fff);border-radius:14px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer}
@media(min-width:900px){#tr .tr-tiles{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}}
#tr .tr-pres{color:var(--mut);font-size:14px;margin-bottom:8px}
#tr .tr-specs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 12px}
#tr .tr-spec{display:inline-flex;flex-direction:column;gap:1px;min-width:86px;padding:9px 12px;border:2px solid var(--line);border-radius:14px;background:var(--ice);color:inherit;cursor:default;user-select:none}
#tr .tr-spec small{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mut)}
#tr .tr-spec b{font-size:20px;line-height:1.15;white-space:nowrap}
#tr .tr-spec.wide{min-width:min(100%,220px)}#tr .tr-spec.wide b{white-space:normal;font-size:17px}
#tr .tr-hist{padding:11px 12px}#tr .tr-hist-h{display:flex;justify-content:space-between;gap:10px;align-items:center}#tr .tr-hist-h small{color:var(--mut);font-weight:700}
#tr .tr-hist-track{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;touch-action:pan-x pan-y;overscroll-behavior-x:contain;padding:9px 2px 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
#tr .tr-hist-track::-webkit-scrollbar{display:none}
#tr .tr-hist-card{scroll-snap-align:start;flex:0 0 min(86%,340px);background:var(--bg);border:1.5px solid var(--line);border-radius:14px;padding:11px 12px;box-sizing:border-box}
#tr .tr-hist-card b{font-size:16px}#tr .tr-hist-track::after{content:'';flex:0 0 calc(100% - min(86%,340px) - 14px)}#tr .tr-hist-h{flex-wrap:wrap}#tr .tr-hist-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}#tr .tr-hist-nav span{font-weight:700;white-space:nowrap}#tr .tr-hist-nav .chip{min-height:44px;margin:0}#tr .tr-hist-nav .chip:disabled{opacity:.4}#tr .tr-hist-n{margin-top:8px;padding-top:8px;border-top:1px solid var(--line);white-space:pre-wrap;overflow-wrap:anywhere}#tr .tr-hist-n b{font-size:14px}#tr .tr-lastn{border:1.5px solid var(--line);border-left:4px solid var(--blu);border-radius:12px;padding:10px 12px;margin:8px 0;font-size:15px;line-height:1.45}#tr .tr-lastn div{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:3px}#tr .tr-lastn small{color:var(--mut)}#tr .tr-wkoff{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;border:1.5px solid #c28a12;border-radius:12px;padding:10px 12px;margin:10px 0;font-size:15px;font-weight:600}#tr .tr-wkoff .grow{flex:1 1 200px}#tr .tr-today{font-size:14px;line-height:1.45;margin:12px 0 6px}#tr .tr-hist-sets{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#tr .tr-hist-set{background:var(--ice);border-radius:10px;padding:6px 9px;font-size:16px;font-weight:800}
#tr .tr-tech{font-size:16px;padding:12px 14px}
#tr .tr-sug{display:inline-block;background:#e8f5e9;color:var(--tx-ok,#1b5e20);border-radius:8px;padding:3px 8px;font-size:13px;font-weight:700;margin:4px 0 8px}
#tr .tr-vid,.tr-vid{position:relative;width:100%;max-width:min(520px,100%);aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000;margin:8px 0;box-sizing:border-box}
.tr-vid iframe,.tr-vid video{position:absolute;inset:0;width:100%;height:100%;border:0}
#tr .tr-vid iframe,#tr .tr-vid video{position:absolute;inset:0;width:100%;height:100%;border:0}
#tr .tr-fs{position:absolute;top:8px;right:8px;z-index:3;width:44px;height:44px;border-radius:10px;border:0;background:rgba(11,13,18,.6);color:var(--tx-onacc,#fff);font-size:22px;cursor:pointer;display:grid;place-items:center}
.tr-vid.fsx{position:fixed!important;inset:0!important;max-width:none!important;width:100vw!important;height:100vh!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;z-index:2000!important}
.tr-vid.fsx video{object-fit:contain}
body.tr-fsx{overflow:hidden}
body.tr-fsx .tabs{display:none!important}
#tr .tr-fbt{display:inline-flex;align-items:center;gap:4px;border:0;background:none;color:var(--blu);font:inherit;font-size:14px;font-weight:700;padding:6px 0;cursor:pointer;min-height:36px}
#tr .tr-pm{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#tr .tr-pm .chip{min-height:32px;padding:4px 10px;font-size:13px}
#tr .tr-pm .chip.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
#tr .tr-pl,.tr-bx .tr-pl{position:absolute;inset:0;width:100%;height:100%;border:0;padding:0;margin:0;background:#000;cursor:pointer;display:block}
.tr-pl img{width:100%;height:100%;object-fit:contain;display:block}
.tr-pl span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:68px;height:68px;border-radius:50%;background:rgba(11,13,18,.72);color:var(--tx-onacc,#fff);font-size:28px;display:grid;place-items:center;padding-left:5px}
#tr table.tr-sets{border-collapse:collapse;width:100%;max-width:520px;font-size:15px}
#tr table.tr-sets td,#tr table.tr-sets th{padding:5px 6px;text-align:left;border-bottom:1px solid var(--line)}
#tr table.tr-sets input,.trLg table.tr-sets input{min-height:40px;padding:6px 28px 6px 8px;font-size:16px;width:104px;box-sizing:border-box;-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
.tr-inpW{position:relative;display:inline-flex;align-items:center;max-width:100%}
@media(max-width:700px){.tr-inpW{width:100%}}
.tr-cp1{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:24px;height:24px;border:0;background:transparent;color:var(--mut,#64748b);cursor:pointer;display:grid;place-items:center;padding:0;border-radius:6px;opacity:.75}
.tr-cp1:hover,.tr-cp1:active{opacity:1;background:var(--ice,#eef5ff);color:var(--blu,#1572e8)}
.tr-cp1 svg{width:15px;height:15px;display:block;pointer-events:none}
.tr-pvf{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:10px 0 8px;background:var(--ice);font-size:14px;line-height:1.45}
.tr-pvf-row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;margin:2px 0}
.tr-pvf-tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:2px 7px;border-radius:99px;background:var(--bg);border:1px solid var(--line);margin-right:4px}
.tr-pvf-tag.ok{border-color:#2e7d32;color:#2e7d32}.tr-pvf-tag.warn{border-color:#c28a12;color:#9a6b00}
#tr .tr-hist-wk{display:inline-block;font-size:12px;font-weight:700;color:var(--blu);background:var(--ice);border-radius:99px;padding:2px 8px;margin-left:6px}
#tr .tr-hist-coach{margin-top:10px;padding-top:10px;border-top:1px solid var(--line);display:grid;gap:8px}
#tr .tr-hist-cn{background:var(--bg);border:1px solid var(--line);border-left:3px solid var(--blu);border-radius:10px;padding:8px 10px;font-size:14px}
#tr .tr-hist-cn.me{border-left-color:var(--mut)}
#tr .tr-hist-cn small{display:block;color:var(--mut);font-size:12px;margin-bottom:3px}
/* r367 (Tiziano 30/12): sul telefono la tabella sta tutta nello schermo, «Fatta» compresa, anche con i caratteri ingranditi */
.tr-sets .chk{position:relative}.tr-sets .chk::before{content:"";position:absolute;inset:-11px -10px}
@media(max-width:700px){#tr table.tr-sets td,#tr table.tr-sets th,.trLg table.tr-sets td,.trLg table.tr-sets th{padding:6px 4px}#tr table.tr-sets th:nth-child(2),#tr table.tr-sets th:nth-child(3),.trLg table.tr-sets th:nth-child(2),.trLg table.tr-sets th:nth-child(3){width:36%;overflow-wrap:anywhere}#tr table.tr-sets input,.trLg table.tr-sets input{width:100%!important;max-width:100%;min-width:0;box-sizing:border-box}.tr-sets .chk{width:32px;height:32px}}
#tr .trRc{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin:10px 0 0;padding:9px 12px;border-radius:12px;background:var(--ice);max-width:520px;box-sizing:border-box}#tr .trRc span{flex:1 1 150px;min-width:0}#tr .trRc.go{outline:2px solid var(--blu)}#tr .trRc.go b{font-variant-numeric:tabular-nums}
#tr .tr-note{background:var(--ice);border-radius:10px;padding:8px 10px;font-size:14px;margin:6px 0;white-space:pre-wrap}
#tr .tr-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
#tr .tr-guided{position:relative;display:flex;gap:12px 16px;align-items:center;flex-wrap:wrap;background:var(--bg);border:2px solid var(--blu);border-radius:16px;padding:14px;margin:12px 0;box-shadow:0 8px 24px rgba(0,0,0,.14)}
#tr .tr-nb{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:99px;background:var(--blu);color:#fff;font-size:12px;font-weight:900;vertical-align:middle;margin-left:6px}#tr .tr-tile{position:relative}#tr .tr-tile .tr-nb{position:absolute;top:8px;right:8px;margin:0;box-shadow:0 2px 8px rgba(0,0,0,.25)}#tr .tr-guided .trTimer{display:block;font-size:26px;line-height:1;font-weight:900;font-variant-numeric:tabular-nums;margin:0 0 12px}#tr .tr-guided .grow{flex:1;min-width:min(230px,100%)}#tr .tr-guided .grow>b{display:block;line-height:1.25}#tr .tr-guided.fold{flex-wrap:nowrap}#tr .tr-guided.fold .grow{min-width:0}#tr .tr-guided.fold .chip{flex:none}#tr .tr-guided small{display:block;color:var(--mut);margin-top:3px;line-height:1.4}
#tr .tr-corr{border:2px solid #f2a900;background:#fff8e6;color:#4a3200;border-radius:14px;padding:11px 12px;margin:10px 0;white-space:pre-wrap;line-height:1.45}
#tr .tr-corr small{display:block;opacity:.75;margin-top:5px}#tr .tr-hist{background:var(--ice);border-radius:12px;padding:9px 11px;margin:8px 0;font-size:14px;line-height:1.45}
#tr tr.tr-cur td{background:var(--ice)}#tr .tr-report{background:var(--ice);border:2px solid var(--blu);border-radius:16px;padding:14px;margin:12px 0;line-height:1.55}
#tr .tr-th{border-top:1px solid var(--line);margin-top:10px;padding-top:10px}
#tr .tr-msg{padding:7px 10px;border-radius:12px;margin:4px 0;max-width:85%;font-size:14px;white-space:pre-wrap}
#tr .tr-msg.me{background:var(--blu);color:var(--tx-onacc,#fff);margin-left:auto}
#tr .tr-msg.ot{background:var(--ice)}
#tr .tr-msg small{display:block;font-size:11px;opacity:.7}
#tr .tr-msg .tr-ndel{display:block;margin-top:4px;background:none;border:0;padding:2px 0;color:inherit;opacity:.85;font:inherit;font-size:11px;font-weight:700;cursor:pointer;text-decoration:underline}
#tr .tr-msg audio{display:none}
#tr .tr-vp{display:flex;align-items:center;gap:8px;width:min(320px,100%);max-width:100%;margin:4px 0;padding:6px 8px;border-radius:12px;background:rgba(255,255,255,.16);box-sizing:border-box}
#tr .tr-msg.ot .tr-vp{background:var(--bg)}
#tr .tr-vp button{flex:none;border:0;cursor:pointer;font:inherit;font-weight:800}
#tr .tr-vp .vpP{width:38px;height:38px;border-radius:50%;background:var(--blu);color:#fff;font-size:15px}
#tr .tr-msg.me .tr-vp .vpP{background:#fff;color:var(--blu)}
#tr .tr-vp input[type=range]{flex:1;min-width:60px;accent-color:var(--blu);height:28px;margin:0}
#tr .tr-vp .vpT{flex:none;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
#tr .tr-vp .vpS{flex:none;border-radius:99px;padding:6px 8px;background:rgba(127,127,127,.18);color:inherit;font-size:12px;min-width:48px}
#tr .trLogR{display:flex;gap:6px;align-items:stretch}
#tr .trLogR>.tr-it{flex:1;min-width:0}
#tr .trLogR>.trSeen{flex:0 0 auto;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:14px;padding:6px 10px;font-size:12px;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:78px;line-height:1.15;text-align:center}
#tr .trLogR>.trSeen:hover{border-color:var(--blu)}
#tr .trLogR>.trSeen i{font-style:normal;font-size:17px}
/* r208 telefono: Visto/Non visto sotto la riga (prima una colonna alta accanto), testo introduttivo non coperto dai pulsanti flottanti */
@media(max-width:600px){#tr .trLogR{flex-wrap:wrap}#tr .trLogR>.trSeen{flex:1 0 100%;flex-direction:row;justify-content:center;gap:6px;padding:6px 10px;min-height:36px}
#tr .tr-top{padding-right:52px}#tr .tr-it{padding:10px 12px;gap:10px}#tr .tr-it .tr-ic{flex:0 0 auto}}
.tr-ov .trBack{margin:0 0 8px;font-weight:700}
.trLx{border-top:1px solid var(--line);padding:14px 0}.trLx h3{margin:0 0 6px;font-size:16px}
.trLg table.tr-sets{border-collapse:collapse;width:100%;max-width:520px;font-size:15px}.trLg table.tr-sets td,.trLg table.tr-sets th{padding:5px 6px;text-align:left;border-bottom:1px solid var(--line)}
.trLg table.tr-sets input{min-height:40px;padding:6px 8px;font-size:16px;width:84px;max-width:100%}.trLg textarea{width:100%;margin-top:8px;font-size:16px}
.trLg .trLf{position:sticky;bottom:-20px;background:var(--bg);padding:10px 0 14px;margin-bottom:-20px;align-items:center;border-top:1px solid var(--line)}
.tr-bx:has(.trLg){scroll-padding-bottom:120px}
.trPrev{margin-top:8px;font-size:13px}.trPrev summary{cursor:pointer;color:var(--mut)}
#tr .trDoneB{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:10px 0}#tr .trDoneB .grow{flex:1 1 180px;min-width:0}
#tr .trMic.rec{background:#c62828;border-color:#c62828;color:#fff}
#tr .trRec{color:#c62828;font-weight:700}
#tr .tr-file{display:inline-flex;gap:6px;align-items:center;text-decoration:underline;cursor:pointer;color:inherit;background:none;border:0;padding:0;font:inherit}
#tr .tr-up{display:inline-flex;align-items:center;gap:6px;cursor:pointer;background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.tr-med{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin-top:8px}
.tr-med .trm{position:relative;border-radius:10px;overflow:hidden;background:var(--blk);aspect-ratio:1}
.tr-med .trm img,.tr-med .trm video{width:100%;height:100%;object-fit:cover;display:block;cursor:pointer}
/* r252 (segnalazione Carlo 21/12): il video caricato sta a tutta larghezza, non nel riquadro piccolo: il menu dei 3 puntini del player è più largo del riquadro e si apriva tagliato fuori dal bordo del telefono */
.tr-med .trm-v{grid-column:1/-1;width:min(520px,100%);aspect-ratio:16/9}
.tr-med .trm-v video{object-fit:contain;background:#000}
.tr-med .trm .rm{position:absolute;top:4px;right:4px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:var(--tx-onacc,#fff);font-size:16px;cursor:pointer}
.tr-med .trm-u{grid-column:1/-1;aspect-ratio:auto;width:min(520px,100%);background:none;border:1px solid var(--line);color:inherit;padding:10px 12px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:14px}
.tr-med .trm-u .g{flex:1 1 160px;min-width:0}
.tr-med .trm-u .g b,.tr-med .trm-u .g small{display:block;overflow-wrap:anywhere}
.tr-med .trm-u.er{border-color:#c62828}
.tr-med .trm .ld{position:absolute;inset:0;display:grid;place-items:center;color:var(--tx-onacc,#fff);font-size:12px;font-weight:700;background:rgba(11,13,18,.7)}
#tr img.tr-img{max-width:220px;max-height:220px;border-radius:10px;display:block;margin-top:4px;cursor:pointer}
#tr video.tr-img{width:min(360px,100%);max-width:100%;max-height:320px;border-radius:10px;display:block;margin-top:4px;background:#000}
#tr .tr-tree{padding-left:18px;border-left:2px solid var(--line);margin-left:8px}
#tr .tr-feel{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:9px 0 12px}
#tr .tr-feel button{position:relative;width:50px;height:50px;display:grid;place-items:center;font-size:27px;border:2px solid transparent;border-radius:15px;background:var(--ice);cursor:pointer;opacity:.48;padding:0;transition:opacity .15s,border-color .15s,background .15s,transform .15s}
#tr .tr-feel button:hover{opacity:.85}
#tr .tr-feel button.on{opacity:1;border-color:var(--blu);background:var(--bg);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu) 28%,transparent);transform:translateY(-1px)}
#tr .tr-feel button.on::after{content:'✓';position:absolute;right:-5px;top:-7px;width:19px;height:19px;display:grid;place-items:center;border-radius:50%;background:var(--blu);color:#fff;font-size:12px;font-weight:900;line-height:1}
#tr .tr-feel button.tr-feelMore{opacity:1;border-style:dashed;border-color:var(--line);background:var(--bg);color:var(--blu);font-size:31px;font-weight:700}
#tr .tr-feelSel{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:-4px 0 12px;color:var(--mut);font-size:13px;font-weight:700}
#tr .tr-feelSel button{position:relative;width:42px;height:42px;display:grid;place-items:center;font-size:23px;border:2px solid var(--blu);border-radius:13px;background:var(--bg);cursor:pointer;padding:0}
.trEmojiHead{display:flex;align-items:flex-start;gap:12px}.trEmojiHead h2{flex:1;margin:0}.trEmojiHead p{margin:4px 0 0;color:var(--mut)}
.trEmojiX{flex:none;width:42px;height:42px;border:1px solid var(--line);border-radius:50%;background:var(--bg);color:inherit;font-size:22px;cursor:pointer}
.trEmojiSearch{width:100%;box-sizing:border-box;min-height:48px;margin:16px 0 4px;padding:10px 13px;border:1.5px solid var(--line);border-radius:13px;background:var(--bg);color:inherit;font:inherit;font-size:16px}
.trEmojiCat h3{margin:18px 0 8px;font-size:14px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut)}
.trEmojiGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(52px,1fr));gap:7px}
.trEmojiGrid button{position:relative;min-height:52px;display:grid;place-items:center;font-size:29px;border:2px solid transparent;border-radius:14px;background:var(--ice);cursor:pointer;padding:0}
.trEmojiGrid button.on{border-color:var(--blu);background:var(--bg);box-shadow:0 0 0 2px color-mix(in srgb,var(--blu) 28%,transparent)}
.trEmojiGrid button.on::after{content:'✓';position:absolute;right:-4px;top:-6px;width:19px;height:19px;display:grid;place-items:center;border-radius:50%;background:var(--blu);color:#fff;font-size:12px;font-weight:900;line-height:1}
.trEmojiFoot{position:sticky;bottom:-20px;display:flex;align-items:center;gap:10px;margin:20px -20px -20px;padding:13px 20px;background:var(--bg);border-top:1px solid var(--line)}
.trEmojiFoot .grow{flex:1;font-weight:800}.trEmojiEmpty{color:var(--mut);padding:18px 0 4px}
@media(max-width:600px){#tr .tr-guided{padding:14px 13px}#tr .tr-guided .trTimer{margin-bottom:13px}#tr .tr-feel{gap:5px}#tr .tr-feel button{width:47px;height:47px;font-size:25px}.trEmojiGrid{grid-template-columns:repeat(auto-fill,minmax(50px,1fr))}}
.tr-ov{position:fixed;inset:0;background:rgba(11,13,18,.55);z-index:80;display:flex;align-items:center;justify-content:center;padding:12px}
.tr-bx{background:var(--bg);border-radius:20px;max-width:760px;width:100%;max-height:92vh;overflow:auto;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.3)}
.tr-bx h2{margin:0 0 10px}
.tr-bx label{display:block;font-size:13px;font-weight:700;margin:10px 0 4px}
.tr-bx .tr-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tr-bx .tr-it2{border:1px solid var(--line);border-radius:14px;padding:10px;margin:8px 0;display:grid;grid-template-columns:repeat(6,1fr);gap:6px;align-items:end}
.tr-bx .tr-it2 .w{grid-column:1/-1;display:flex;gap:6px;align-items:center;font-weight:700}
.tr-bx .tr-it2 label{margin:0;font-size:11px}
.tr-bx .tr-it2 input{min-height:38px;padding:6px 8px;font-size:15px}
.tr-bx .tr-it2 .full{grid-column:1/-1}
.tr-bx .tr-alt{display:flex;flex-wrap:wrap;gap:6px}
.tr-bx .tr-alt button{border:1.5px solid var(--line);background:var(--bg);border-radius:99px;padding:5px 10px;cursor:pointer;font-size:13px;color:inherit}
.tr-bx .tr-alt button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.tr-bx .tr-pr{background:var(--ice);border-radius:12px;padding:10px;font-size:14px;white-space:pre-wrap}
.tr-bx .tr-ft{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}
.tr-x{border:0;background:transparent;color:var(--tx-err,#c62828);font-size:20px;cursor:pointer}
.tr-bx .tr-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px;align-items:end}
.tr-bx .tr-row label{margin:0}
.tr-bx label>input,.tr-bx label>select{display:block;width:100%;box-sizing:border-box;margin-top:4px}
:where(.tr-bx label)>:where(input:not([type=checkbox]):not([type=radio]),select,textarea){min-height:44px;border:1.5px solid var(--line);border-radius:10px;padding:8px 11px;font-size:16px;background:var(--bg);color:inherit;font-family:inherit}
.tr-wk input{display:inline-block!important}
.tr-wk{overflow:auto;margin:8px 0;border:1px solid var(--line);border-radius:12px}
.tr-wk table{border-collapse:collapse;font-size:12px;min-width:100%}
.tr-wk th,.tr-wk td{padding:4px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
.tr-wk th.de{color:var(--tx-warn,#b26a00)}
.tr-wk input{min-height:32px!important;padding:4px 6px!important;font-size:12px!important;width:112px}
.tr-wk td.de input{background:#fff7e8}
#tr .tr-wkb{display:inline-block;background:var(--ice);color:var(--blu);border-radius:8px;padding:2px 8px;font-size:12px;font-weight:700;margin-left:6px}
.trNm{display:block;max-width:100%;border:0;background:none;padding:0;margin:0;font:inherit;font-weight:800;font-size:15px;color:inherit;text-align:left;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trNm i{font-style:normal;color:var(--blu);font-size:13px;margin-left:2px}.trNm:hover{color:var(--blu)}
.trPgB{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:640px){.tr-bx .tr-it2{grid-template-columns:repeat(3,1fr)}.tr-bx .tr-2{grid-template-columns:1fr}}
`;
// le finestre (.tr-ov) stanno fuori da #tr: stessi stili, così elenchi e voci non si accavallano
st.textContent = st.textContent.replace(/([^{}]+)\{/g, (m, sel) => sel.includes('#tr ') && !sel.trim().startsWith('@') ? sel.split(',').flatMap(x => { const t = x.trim(); return t.startsWith('#tr ') ? [t, '.tr-ov ' + t.slice(4)] : [t]; }).join(',') + '{' : m);
document.head.appendChild(st);

let D = null, me = null, prof = null, sb = null;
let ARCH = []; // cliente: programmi precedenti in archivio (planmsg.js li archivia all'invio di un programma nuovo)
let tab = 'done', EX = [], CL = [], GR = [], GM = [], WK = [], LOGS = [], NOTES = [], selClient = '', openW = null, exK = null, chan = null;
const byDone = (a, b) => new Date(b.done_at || 0) - new Date(a.done_at || 0); /* r213 Completati: l'ultimo completato sempre in alto */
const toast = m => { const t = $('toast'); if (t) { t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 4000); } };
const fmtD = d => new Date(d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const exById = id => EX.find(e => +e.id === +id);
/* r320: libreria esercizi del coach sempre completa. Prima una sola lettura con limite di 7 secondi: se saltava, i programmi mostravano «1. ?» e «Prima crea o importa qualche esercizio». */
let exFull = false, exP = null, exNP = null;
const EXCOLS = 'id,name,muscle,equipment,notes,pro_id,video_url,video_path,videos,links,alts,kind,muscles';
const exNm = id => (exById(id) || {}).name || (exFull ? 'Esercizio non più in libreria' : 'Carico l\'esercizio…');
const exOr = id => exById(id) || { name: exNm(id) };
const exTell = () => dispatchEvent(new CustomEvent('dc-exlib'));
const exTry = async f => { for (let n = 0; ; n++) { try { return await f(); } catch (e) { if (n >= 4) throw e; await new Promise(z => setTimeout(z, 1000 * (n + 1))); } } };
const exAll = () => exP || (exP = exTry(() => allRows(() => sb.from('exercises').select(EXCOLS).eq('pro_id', me.id).order('name').order('id'), 20000)).then(d => { EX = d; exFull = true; trCacheSoon(); exTell(); return true; }).finally(() => { exP = null; }));
// i soli esercizi delle schede aperte, letti per primi: i nomi compaiono anche mentre arriva il resto della libreria
const exNeed = ws => { const ids = new Set(); (ws || []).forEach(w => { (w.items || []).forEach(i => [i.ex, ...Object.values(i.exw || {})].forEach(v => +v && ids.add(+v))); const wm = w.cycle && w.cycle.warm; if (wm) [wm, ...Object.values(wm.micro || {})].forEach(x => ((x && x.items) || []).forEach(i => +i.ex && ids.add(+i.ex))); });
  if (exFull || exNP || !(prof && prof.role === 'pro')) return; const miss = [...ids].filter(id => !exById(id)).slice(0, 300); if (!miss.length) return;
  exNP = exTry(() => q(sb.from('exercises').select(EXCOLS).in('id', miss), 20000)).then(d => { if (exFull) return; EX = EX.concat(d.filter(x => !exById(x.id))).sort((a, b) => String(a.name).localeCompare(String(b.name))); exTell(); }).catch(() => {}).finally(() => { exNP = null; });
  if (!exP) exAll().catch(() => {}); };
const clName = id => (CL.find(c => c.id === id) || {}).name || 'Cliente';
/* r219 (Davide 19/12): nello storico si legge il nome del singolo allenamento/seduta (Upper, Lower, Total Body),
   non il nome intero della scheda/programma. Convenzione nomi: «Programma · Seduta» (+ «· sett. N» nel log).
   Il programma resta solo come contesto secondario. */
const sessName = raw => { let n = String(raw || '').trim(); n = n.replace(/\s*·\s*sett\.\s*\d+\s*$/i, '');
  const parts = n.split(/\s*·\s*/).filter(Boolean); return parts.length > 1 ? parts[parts.length - 1] : n; };
const progName = raw => { let n = String(raw || '').trim(); n = n.replace(/\s*·\s*sett\.\s*\d+\s*$/i, '');
  const parts = n.split(/\s*·\s*/).filter(Boolean); return parts.length > 1 ? parts.slice(0, -1).join(' · ') : ''; };
const logSess = l => { const w = WK.concat(typeof ARCH !== 'undefined' ? ARCH : []).find(x => x.id === l.workout_id); return sessName(l.name || (w && w.name)) || 'Allenamento'; };
const logProg = l => { const w = WK.concat(typeof ARCH !== 'undefined' ? ARCH : []).find(x => x.id === l.workout_id); const p = progName(l.name || (w && w.name)); return p && p !== logSess(l) ? p : ''; };
/* Faccine fine allenamento (Davide 19/12): principali sempre in evidenza, selezione multipla e picker completo.
   La prima principale scelta resta in feeling 1-5 per storico/statistiche; tutte le scelte vanno nel report testuale. */
const FEEL_MAIN = ['😫', '😕', '🙂', '💪', '🔥'];
const FEEL_CATS = [
  ['Facce e sensazioni', 'felice triste stanco dolore energia bene male sorriso pianto rabbia sonno fame nausea caldo freddo', '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😶‍🌫️ 😏 😒 🙄 😬 😮‍💨 🤥 🫨 🙂‍↔️ 🙂‍↕️ 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 🐱 🐶 🐵 🙈 🙉 🙊'],
  ['Corpo e gesti', 'muscolo forza braccio gamba mano pollice applauso preghiera ok cuore cervello occhi', '💪 🦵 🦶 👍 👎 👏 🙌 👐 🤲 🤝 🙏 ✌️ 🤞 🫰 🤟 🤘 👌 🤌 🤏 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤙 🫶 🧠 🫀 🫁 🦴 👀 👁️ 👂 👃 👄 🦷'],
  ['Energia e risultato', 'fuoco energia batteria scarica obiettivo coppa medaglia razzo stella fulmine successo errore attenzione', '🔥 ⚡ 💥 💯 ✨ 🌟 ⭐ 🌈 ☀️ 🌙 ❄️ 💦 💨 🫧 🎯 🏆 🥇 🥈 🥉 🚀 ✅ ❌ ⚠️ 🆘 💤 🔋 🪫 📈 📉 ⏱️'],
  ['Allenamento e sport', 'pesi corsa bici nuoto yoga boxe calcio basket tennis scarpe', '🏋️ 🏃 🚴 🏊 🧘 🤸 ⛹️ 🤾 🚣 🧗 🥊 🥋 ⚽ 🏀 🎾 🏐 🏈 ⚾ 🥎 🏓 🏸 🥅 ⛳ 🎣 🤿 🛹 🛼 🩰 🎽 👟 🧢'],
  ['Cuori, cibo e altro', 'cuore amore cibo pizza birra vino caffe acqua musica festa', '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 💖 💗 💓 💞 💕 💟 🍎 🍌 🥑 🍕 🍔 🍟 🍩 🍺 🍷 ☕ 🥤 🎵 🎉 🎁 🌿 🌊 🏔️']
];
const FEEL_ALL = [...new Set(FEEL_CATS.flatMap(c => c[2].split(' ')))];
const feelList = S => {
  if (!S) return [];
  if (!Array.isArray(S.feelings)) S.feelings = S.feeling && FEEL_MAIN[S.feeling - 1] ? [FEEL_MAIN[S.feeling - 1]] : [];
  S.feelings = [...new Set(S.feelings.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()))];
  const main = FEEL_MAIN[S.feeling - 1];
  if (!main || !S.feelings.includes(main)) { const first = S.feelings.find(x => FEEL_MAIN.includes(x)); S.feeling = first ? FEEL_MAIN.indexOf(first) + 1 : 0; }
  return S.feelings;
};
const toggleFeel = (S, emoji) => {
  const list = feelList(S), i = list.indexOf(emoji);
  if (i >= 0) { list.splice(i, 1); if (FEEL_MAIN[S.feeling - 1] === emoji) { const first = list.find(x => FEEL_MAIN.includes(x)); S.feeling = first ? FEEL_MAIN.indexOf(first) + 1 : 0; } }
  else { list.push(emoji); if (FEEL_MAIN.includes(emoji)) S.feeling = FEEL_MAIN.indexOf(emoji) + 1; }
  return list;
};
const logFeel = l => { const m = String((l && l.note) || '').match(/(?:^|·\s*)Faccine:\s*([^·]+)/); const list = m ? m[1].trim().split(/\s+/).filter(Boolean) : []; return list.length ? list : (l && l.feeling && FEEL_MAIN[l.feeling - 1] ? [FEEL_MAIN[l.feeling - 1]] : []); };
const feelHtml = S => { const list = feelList(S), extra = list.filter(x => !FEEL_MAIN.includes(x)); return `<div class="tr-feel" role="group" aria-label="Come è andata: puoi scegliere più faccine">${FEEL_MAIN.map(f => `<button type="button" data-feel="${f}" class="${list.includes(f) ? 'on' : ''}" aria-pressed="${list.includes(f)}" aria-label="Faccina ${f}">${f}</button>`).join('')}<button type="button" class="tr-feelMore" data-feel-more aria-label="Apri tutte le faccine" title="Tutte le faccine">+</button></div>${extra.length ? `<div class="tr-feelSel"><span>Scelte:</span>${extra.map(f => `<button type="button" data-feel="${f}" aria-pressed="true" aria-label="Togli faccina ${f}">${f}</button>`).join('')}</div>` : ''}`; };
function openFeelPicker(S, saveS) {
  const list = feelList(S);
  const cats = FEEL_CATS.map(([title, keys, emojis]) => `<section class="trEmojiCat" data-emoji-cat><h3>${esc(title)}</h3><div class="trEmojiGrid">${[...new Set(emojis.split(' '))].map(f => `<button type="button" data-emoji="${f}" data-search="${esc((title + ' ' + keys + ' ' + f).toLowerCase())}" class="${list.includes(f) ? 'on' : ''}" aria-pressed="${list.includes(f)}" aria-label="Faccina ${f}">${f}</button>`).join('')}</div></section>`).join('');
  const o = overlay(`<div class="trEmojiHead"><div class="grow"><h2>Tutte le faccine</h2><p>Puoi sceglierne una o più. Tocca di nuovo per toglierla.</p></div><button type="button" class="trEmojiX" data-emoji-close aria-label="Chiudi">×</button></div><input class="trEmojiSearch" type="search" placeholder="Cerca: stanco, energia, muscolo…" aria-label="Cerca faccina"><div data-emoji-list>${cats}<p class="trEmojiEmpty" data-emoji-empty hidden>Nessuna faccina trovata.</p></div><div class="trEmojiFoot"><span class="grow" data-emoji-count>${list.length ? list.join(' ') + ' · ' + list.length + (list.length === 1 ? ' scelta' : ' scelte') : 'Nessuna scelta'}</span><button type="button" class="btn" data-emoji-done>Fatto</button></div>`);
  const refresh = () => { const now = feelList(S); o.querySelectorAll('[data-emoji]').forEach(b => { const on = now.includes(b.dataset.emoji); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); o.querySelector('[data-emoji-count]').textContent = now.length ? now.join(' ') + ' · ' + now.length + (now.length === 1 ? ' scelta' : ' scelte') : 'Nessuna scelta'; };
  o.addEventListener('click', e => {
    const b = e.target.closest('[data-emoji]');
    if (b) { toggleFeel(S, b.dataset.emoji); saveS(); refresh(); drawSession(); return; }
    if (e.target.closest('[data-emoji-close],[data-emoji-done]')) { o.remove(); drawSession(); }
  });
  o.querySelector('.trEmojiSearch').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase(); let shown = 0;
    o.querySelectorAll('[data-emoji-cat]').forEach(cat => { let any = false; cat.querySelectorAll('[data-emoji]').forEach(b => { const ok = !q || b.dataset.search.includes(q); b.hidden = !ok; if (ok) { any = true; shown++; } }); cat.hidden = !any; });
    o.querySelector('[data-emoji-empty]').hidden = shown > 0;
  });
  setTimeout(() => o.querySelector('.trEmojiSearch')?.focus({ preventScroll: true }), 60);
  return o;
}
/* r219 Archivio cliente consolidato (Davide 19/12): i frammenti importati da CoachPlus dello stesso programma reale
   si mostrano sotto un solo programma con date intere. Solo visualizzazione: nessuna scheda cancellata o modificata,
   ogni frammento/seduta resta apribile dentro il programma. Stesso titolo ma periodo lontano = programma distinto. */
const archProgTitle = w => { const c = w && w.cycle && typeof w.cycle === 'object' ? w.cycle : null;
  return String((c && c.prog) || progName(w && w.name) || (w && w.name) || 'Programma').trim(); };
const archNorm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const archEnd = w => { if (!w.start_date) return ''; const d = new Date(w.start_date + 'T12:00:00'); d.setDate(d.getDate() + Math.max(1, w.weeks || 1) * 7 - 1); return d.toISOString().slice(0, 10); };
function archiveClusters(rows) {
  const L = [...(rows || [])].sort((a, b) => String(a.start_date || '').localeCompare(String(b.start_date || '')) || (a.pos ?? 0) - (b.pos ?? 0));
  const out = [];
  L.forEach(w => { const title = archProgTitle(w), key = archNorm(title), start = w.start_date || '', end = archEnd(w);
    let g = [...out].reverse().find(x => x.key === key && key && key !== 'programma di allenamento' && (!start || !x.end || (new Date(start) - new Date(x.end)) <= 56 * 864e5));
    if (!g) { g = { key, title, start, end, W: [] }; out.push(g); }
    g.W.push(w); if (start && (!g.start || start < g.start)) g.start = start; if (end && end > g.end) g.end = end; });
  return out.sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
}
function archiveHtml(rows) {
  const G = archiveClusters(rows);
  return G.map(g => `<details class="cyM" data-arch-prog="${esc(g.key)}"><summary data-noic><span class="cyDot" style="background:#8a94a6"></span><span class="g"><b>${esc(g.title)}</b><small>${g.W.length} ${g.W.length === 1 ? 'seduta' : 'sedute'}${g.start ? ' · ' + fmtD(g.start) + (g.end && g.end !== g.start ? ' → ' + fmtD(g.end) : '') : ''}</small></span><span class="ch">▾</span></summary><div class="in">${g.W.map(w => `<button type="button" class="cyS" data-ow="${w.id}" data-ok="0"><span class="g"><b>${esc(sessName(w.name))}</b><small>${w.start_date ? fmtD(w.start_date) + (archEnd(w) !== w.start_date ? ' → ' + fmtD(archEnd(w)) : '') + ' · ' : ''}${Math.max(1, w.weeks || 1)} ${Math.max(1, w.weeks || 1) === 1 ? 'settimana' : 'settimane'} · ${(w.items || []).length} esercizi</small></span><span class="cyGo">Apri ›</span></button>`).join('')}</div></details>`).join('');
}
window.TRAIN_ARCHIVE = { clusters: archiveClusters };
const URLS = {};
async function signed(bucket, path) { const k = bucket + ':' + path; if (URLS[k]) return URLS[k]; const { data } = await sb.storage.from(bucket).createSignedUrl(path, 60 * 60 * 6); return (URLS[k] = data && data.signedUrl); }
const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m && m[1]; };
const safe = n => String(n || 'file').normalize('NFD').replace(/[^\w.\-]+/g, '_').slice(-80);
function overlay(html, guard) { const o = document.createElement('div'); o.className = 'tr-ov'; if (guard) o.__ocGuard = guard; o.innerHTML = `<div class="tr-bx">${html}</div>`; document.body.appendChild(o); o.addEventListener('click', async e => { if (e.target !== o) return; const g = typeof guard === 'function' ? guard() : guard; if (!g || (window.PLANHIST && await PLANHIST.confirmClose())) o.remove(); }); return o; }

addEventListener('dc-trfocus', () => { if (prof && prof.role === 'client' && box && !box.hidden) drawClient(); });
addEventListener('dc-auth', () => { D = window.DC; sb = D && D.sb; me = D && D.me; prof = D && D.prof; start(); });

/* r161: «step4» solo se manca davvero lo schema; abort/timeout/rete lenta = riprova automatica,
   mai pannello vuoto con falso errore di database non attivo. */
const isSchemaErr = e => /42P01|PGRST205|relation .* does not exist|could not find the table|schema cache|column .* does not exist/i.test(String((e && (e.code || '') + ' ' + (e.message || '')) || e || ''));
let startSeq = 0;
async function start() {
  const seq = ++startSeq;
  if (chan && sb) { sb.removeChannel(chan); chan = null; }
  if (!me || !prof) { box.hidden = true; demo.hidden = !!host.querySelector('.dcSnap'); return; }
  if (!host.querySelector('.dcSnap')) { demo.hidden = true; box.hidden = false; }
  if (prof.role==='pro' && trCacheLoad()) { try{draw()}catch(e){} }
  if (!box.querySelector('.tr-tabs,.c,table,.tr-list')) box.innerHTML = '<p class="note">Carico…</p>';
  for (let i = 0; ; i++) {
    try { if (prof.role === 'pro') await loadPro(); else await loadClient(); break; }
    catch (e) {
      if (seq !== startSeq) return;
      if (isSchemaErr(e)) { box.innerHTML = `<div class="c"><h1>Allenamento</h1><p>La sezione allenamento non è ancora attiva sul database (${esc(e.message || e)}). Va eseguito lo SQL "step4".</p></div>`; return; }
      if (i >= 2) {
        if (box.querySelector('.tr-tabs,.tr-list')) { /* snapshot/cache restano, retry background */ setTimeout(()=>{if(seq===startSeq)start()},8000); return; } box.innerHTML = `<div class="c"><h1>Allenamento</h1><p>Il database sta rispondendo lentamente e i programmi non sono ancora arrivati. Riprova tra qualche secondo.</p><button type="button" class="btn" id="trRetry">Riprova</button></div>`;
        const b = $('trRetry'); if (b) b.onclick = () => start();
        return;
      }
      if (!box.querySelector('.tr-tabs,.tr-list,.c')) box.innerHTML = '<p class="note">Carico i programmi… riprovo</p>';
      await new Promise(r => setTimeout(r, 1200 * (i + 1)));
      if (seq !== startSeq) return;
    }
  }
  if (seq !== startSeq) return;
  subscribe();
  if (prof.role === 'pro' && proDrawn) proDrawn = false; else draw();
}
async function allRows(mk, ms) { let out = [], k = 0; for (;;) { const d = await q(mk().range(k, k + 999), ms); out = out.concat(d); if (d.length < 1000) return out; k += 1000; } }
async function q(p, ms) { const r = await Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('timeout')), ms || 7000))]); if (r.error) throw r.error; return r.data; }
const trCacheSave=()=>{try{localStorage.setItem('dc-train:'+me.id,JSON.stringify({t:Date.now(),CL,LOGS:LOGS.slice(0,30),NOTES:NOTES.slice(0,100),EX:EX.slice(0,900)}))}catch(e){}};
let trCT=0,proDrawn=false;const trCacheSoon=()=>{clearTimeout(trCT);trCT=setTimeout(()=>{if(me)(window.requestIdleCallback||setTimeout)(()=>{if(me)trCacheSave()})},1500)}; // scrittura fuori dai momenti di apertura
let wkBusy='',wkErr=''; // cliente di cui si stanno leggendo le schede / la cui lettura è fallita: mai «Nessuna scheda» quando non si sa ancora
const proSig=()=>[tab,selClient,wkBusy,wkErr,GR.map(g=>g.id+g.name+(g.parent_id||'')).join(),GM.length,EX.map(e=>e.id+(e.name||'')+(e.video_url||e.video_path||'')).join(),WK.map(w=>w.id+(w.updated_at||'')).join()].join('|');
const trCacheLoad=()=>{try{const o=JSON.parse(localStorage.getItem('dc-train:'+me.id)||'null');if(!o)return false;CL=o.CL||[];LOGS=o.LOGS||[];NOTES=o.NOTES||[];EX=o.EX||[];return !!(CL.length||LOGS.length)}catch(e){return false}};

/* ===================== PROFESSIONISTA ===================== */
async function loadPro() {
  exFull = false;
  const essential = await Promise.allSettled([
    q(sb.from('profiles').select('id,name').eq('pro_id', me.id).order('name'),7000),
    q(sb.from('workout_logs').select('id,client_id,pro_id,workout_id,name,done_at,seen_at,feeling,note,data').eq('pro_id', me.id).order('done_at', { ascending: false }).limit(30),7000),
    q(sb.from('exercise_notes').select('id,client_id,pro_id,exercise_id,sender,body,file_name,read_at,created_at').eq('pro_id', me.id).order('created_at', { ascending: false }).limit(100),7000)
  ]);
  if (essential[0].status==='fulfilled') CL=essential[0].value;
  if (essential[1].status==='fulfilled') LOGS=(essential[1].value||[]).slice().sort(byDone);
  if (essential[2].status==='fulfilled') NOTES=essential[2].value;
  if (!CL.length && !LOGS.length && essential.every(x=>x.status==='rejected')) throw essential[0].reason;
  if (!selClient && CL[0]) selClient = CL[0].id;
  const c0 = selClient, one0 = !!c0 && c0 !== '*' && !c0.startsWith('g:'); if (one0 && !WK.length && !wkBusy) wkBusy = c0;
  trCacheSoon(); proDrawn=false; try{draw();proDrawn=true}catch(e){}
  const sig0=proSig();
  Promise.allSettled([
    Promise.race([exAll(), new Promise(z => setTimeout(z, 7000))]), // oltre i 7 secondi il resto non aspetta: la libreria continua da sola e poi ridisegna
    q(sb.from('client_groups').select('*').eq('pro_id', me.id).order('name')),
    q(sb.from('group_members').select('*')),
    one0 ? q(sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle,src').eq('client_id', c0).eq('pro_id', me.id).order('pos').order('created_at')) : Promise.resolve([])
  ]).then(async r=>{ if(!exFull&&exP)exP.then(()=>{if(location.hash==='#allenamento'&&!document.querySelector('.tr-ov'))draw()},()=>toast('Libreria esercizi non caricata: controlla la connessione, riprovo quando riapri il programma')); if(r[1].status==='fulfilled')GR=r[1].value; if(r[2].status==='fulfilled')GM=r[2].value; if(selClient===c0&&!trOnlyIds){if(r[3].status==='fulfilled'){WK=r[3].value;wkErr=''}else if(one0&&!WK.length)wkErr=c0;if(wkBusy===c0)wkBusy=''} /* r321: se intanto si è aperto un altro cliente (link, notifica) le sue schede non si toccano */
    try{await PROG.load(true)}catch(x){} trCacheSoon(); if(location.hash==='#allenamento'&&(proSig()!==sig0||tab==='prog'))draw(); }); /* r297al: si ridisegna solo se è arrivato qualcosa di diverso */
}
// apertura dalle altre sezioni del coach: schede di un cliente, o un allenamento completato
const trWaitReady = async ms => { const t0 = Date.now(); while ((!prof || !me || !sb) && Date.now() - t0 < (ms || 12000)) await new Promise(r => setTimeout(r, 150)); return !!(prof && me && sb); };
window.trainOpen = async (clientId, logId) => {
  if (location.hash !== '#allenamento') location.hash = '#allenamento';
  if (!(await trWaitReady())) return; /* r213: aperto da notifica a freddo, aspetta l'accesso invece di non fare nulla */
  if (prof.role !== 'pro') return;
  if (logId && !LOGS.some(x => x.id === +logId)) { /* r213: allenamento più vecchio degli ultimi 30 → si legge quello preciso */
    try { const r = await sb.from('workout_logs').select('id,client_id,pro_id,workout_id,name,done_at,seen_at,feeling,note,data').eq('id', +logId).maybeSingle(); if (r.data) { LOGS.push(r.data); LOGS.sort(byDone); if (!clientId) clientId = r.data.client_id; } } catch (e) {} }
  if (clientId) { selClient = clientId; trOnlyIds = null; /* tutte le schede: il filtro del programma aperto prima svuotava l'elenco */ tab = 'plans'; WK = []; wkBusy = clientId; wkErr = ''; if (!logId) draw(); try { await reloadWK(null); } catch (e) { try { await reloadWK(null); } catch (x) { if (selClient === clientId) wkErr = clientId; } } if (wkBusy === clientId) wkBusy = ''; if (selClient !== clientId) return; }
  if (logId) tab = 'done';
  draw(); if (logId) logDetail(+logId);
};
// scheda cliente › «Assegna nuovo programma» (plans.js assignTo): apre un programma del cliente, anche in bozza, nella vista completa
window.progOpen = async (cid, ids) => {
  if (location.hash !== '#allenamento') location.hash = '#allenamento';
  if (!(await trWaitReady()) || prof.role !== 'pro' || !window.CYC) return; ids = (ids || []).map(Number);
  await cycDone(cid, ids); // r295pf: carica solo le schede di questo programma
  const g = CYC.groups(WK).flatMap(m => m.mesos).find(x => x.W.some(w => ids.includes(+w.id))); if (!g) return toast('Programma non trovato'); progView(g.key, 0);
};
// r213: nota di un esercizio aperta da notifica (coach: note del cliente su quell'esercizio; cliente: la scheda e la nota)
window.trainThread = async (clientId, exId) => { if (!(await trWaitReady())) return; if (location.hash !== '#allenamento') location.hash = '#allenamento'; await exOne(exId); return thread(prof.role === 'pro' ? clientId : me.id, +exId); };
// r375 (Davide 1/1): nota o video aperti da una notifica. Sotto alle note restano il programma del cliente, aperto su quell'allenamento, e
// l'allenamento svolto se è già stato chiuso: Indietro, Chiudi, Esc, tocco fuori e indietro di Android tornano lì, mai all'elenco dei blocchi.
let noteStk = [];
async function logOfNote(n) {
  const t = new Date(n.created_at).getTime(), D = 864e5; if (!t) return null; let L = [];
  try { L = await q(sb.from('workout_logs').select('id,client_id,pro_id,workout_id,name,done_at,seen_at,feeling,note,data').eq('client_id', n.client_id).eq('pro_id', me.id).gte('done_at', new Date(t - 14 * D).toISOString()).lte('done_at', new Date(t + 1.5 * D).toISOString()).order('done_at', { ascending: false }).limit(20)) || []; } catch (e) { return null; }
  const at = l => new Date(l.done_at).getTime(), hit = n.file_path && L.find(l => (l.data || []).some(x => (x.files || []).some(f => f && f.path === n.file_path))); if (hit) return hit;
  const ok = L.filter(l => (l.data || []).some(x => +x.ex === +n.exercise_id) && (!n.workout_id || +l.workout_id === +n.workout_id));
  const after = ok.filter(l => at(l) >= t - 3e5).pop(); // il primo allenamento chiuso dopo la nota: è quello in cui è stata scritta
  return n.workout_id ? after || null : ok.find(l => at(l) < t) || after || null; // senza scheda = aggiunta dopo, dallo Storico
}
function noteProg(n, log) {
  if (!window.CYC || !CYC.groups) return null;
  const has = w => (w.items || []).some(i => +i.ex === +n.exercise_id || (i.exw && Object.values(i.exw).some(x => +x === +n.exercise_id)));
  const wid = +(n.workout_id || (log && log.workout_id) || 0), w = WK.find(x => +x.id === wid) || (!wid && WK.filter(x => !x.archived && has(x)).sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')))[0]); if (!w) return null;
  const g = CYC.groups(WK).flatMap(m => m.mesos).find(x => x.W.some(y => y.id === w.id)); if (!g) return null;
  const sett = /\bsett\. (\d+)\s*$/.exec((log && log.name) || ''), st = g.start || w.start_date; // il microciclo dell'allenamento, altrimenti quello della data della nota
  let k = sett ? +sett[1] - 1 : st ? Math.floor((new Date(n.created_at) - new Date(st + 'T00:00:00')) / (7 * 864e5)) : 0; k = Math.max(0, Math.min(Math.max(1, +g.weeks || 1) - 1, k || 0));
  if (window.MCP && !MCP.on(w, k)) { const j = [...Array(+g.weeks || 1).keys()].find(x => MCP.on(w, x)); if (j != null) k = j; }
  return progView(g.key, k, { w: w.id, ex: +n.exercise_id }) || null;
}
window.trainNote = async n => {
  if (!(await trWaitReady()) || prof.role !== 'pro') return;
  // una seconda notifica toccata con la prima ancora aperta: si riparte da quella nuova, tranne se c'è qualcosa di scritto
  if (!noteStk.some(o => o.isConnected && (o.__ocDirty || (typeof o.__ocGuard === 'function' && o.__ocGuard())))) noteStk.forEach(o => o.remove()); noteStk = [];
  const [log] = await Promise.all([logOfNote(n), window.trainOpen(n.client_id)]); if (selClient !== n.client_id) return;
  await Promise.all([exOne(n.exercise_id), (async () => { if (CL.some(c => c.id === n.client_id)) return; // a freddo l'elenco clienti può arrivare dopo: il nome serve subito
    try { const r = await sb.from('profiles').select('id,name').eq('id', n.client_id).maybeSingle(); if (r.data && !CL.some(c => c.id === r.data.id)) CL.push(r.data); } catch (e) {} })()]);
  const pv = noteProg(n, log); let under = pv;
  if (log) { if (!LOGS.some(l => l.id === log.id)) { LOGS.push(log); LOGS.sort(byDone); } under = (await logDetail(log.id, { parent: pv, ex: +n.exercise_id })) || pv; }
  noteStk = [pv, log && under].filter(Boolean); const p = thread(n.client_id, +n.exercise_id, under); noteStk.push([...document.querySelectorAll('.tr-ov')].pop()); return p;
};
const exOne = async exId => { if (!EX.length || !exById(+exId)) { try { const r = await sb.from('exercises').select('id,name,muscle,equipment,notes,pro_id,video_url,video_path,videos,links,alts').eq('id', +exId).maybeSingle(); if (r.data && !exById(r.data.id)) EX.push(r.data); } catch (e) {} } };
// finestra sopra un'altra: quella sotto resta aperta ma nascosta, e torna com'era quando la prima si chiude
function overOn(parent, o, cb) { if (!parent || !parent.isConnected) return; parent.style.visibility = 'hidden';
  const mo = new MutationObserver(() => { if (o.isConnected) return; mo.disconnect(); if (!parent.isConnected) return; parent.style.visibility = ''; if (cb) cb(); if (parent._shown) parent._shown(); }); mo.observe(document.body, { childList: true }); }
window.trainOpenClient = async (workoutId, exId) => { if (location.hash !== '#allenamento') location.hash = '#allenamento'; if (!(await trWaitReady())) return; if (prof.role === 'pro') return; if (workoutId) { try { sessionStorage.removeItem('trFocusWk'); sessionStorage.setItem('trOpen', JSON.stringify({ w: +workoutId, y: 0 })); } catch (e) {} drawClient._r = 0; openW = null; const t0 = Date.now(); while (!WK.some(w => w.id === +workoutId) && Date.now() - t0 < 8000) await new Promise(r => setTimeout(r, 200)); try { drawClient(); } catch (e) {} } if (exId) setTimeout(() => window.trainThread(me.id, exId), 400); };
// apertura diretta dell'editor di una scheda (dalla scheda cliente: Piani e storico)
window.wkEdit = async (clientId, id, draft) => {
  if (!prof || prof.role !== 'pro') return;
  if (!EX.length || (draft && (draft.items || []).some(i => !EX.some(e => e.id === +i.ex)))) { try { await loadPro(); } catch (e) {} }
  selClient = clientId; try { WK = await q(sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle,src').eq('client_id' /* AS: colonne esplicite */, clientId).eq('pro_id', me.id).order('pos').order('created_at')); } catch (e) { WK = []; }
  const before = document.querySelectorAll('.tr-ov').length; wEditor(id ? WK.find(x => x.id === +id) || null : null, draft);
  const ov = [...document.querySelectorAll('.tr-ov')].slice(before)[0]; if (!ov) return;
  const mo = new MutationObserver(() => { if (!ov.isConnected) { mo.disconnect(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: clientId, kind: 'workout' } })); } });
  mo.observe(document.body, { childList: true });
};
const exThumb = ex => { const f = (window.EXLIB && EXLIB.thumb) || (window.PLANS && PLANS.exThumb); try { return f ? f(ex) : ''; } catch (e) { return ''; } };
// video dell'esercizio in una finestra: parte subito al tocco della miniatura
function exVideo(ex) { if (!ex) return; const m = window.EXLIB ? EXLIB.media(ex) : ''; const o = overlay(`<h2>${esc(ex.name)}</h2>${m || '<p class="note">Questo esercizio non ha ancora un video.</p>'}<div class="tr-note tr-tech"><b>Descrizione tecnica</b>\n${esc(ex.notes || 'Descrizione tecnica non ancora inserita per questo esercizio.')}</div><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Chiudi</button></div>`); hydrate(o); const b = o.querySelector('[data-play]'); if (b) b.click(); o.addEventListener('click', e => { if (e.target.closest('[data-x]')) o.remove(); }); }
const unseen = () => LOGS.filter(l => !l.seen_at).length + NOTES.filter(n => n.sender !== me.id && !n.read_at).length;
// numero sulla voce Allenamento: coach = allenamenti da vedere + note dei clienti; cliente = risposte del coach da leggere
function trBadge() {
  const n = !me ? 0 : prof.role === 'pro' ? unseen() : NOTES.filter(x => x.sender && x.sender !== me.id && !x.read_at).length;
  document.querySelectorAll('[data-k="allenamento"]').forEach(a => { let b = a.querySelector('.tr-nb'); if (!n) { b && b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'ch-badge tr-nb'; a.appendChild(b); } b.textContent = n; });
}

function draw() {
  demo.hidden = true; box.hidden = false;
  if (prof.role !== 'pro') return drawClient();
  try { const t = sessionStorage.getItem('trTab'); if (t) { sessionStorage.removeItem('trTab'); tab = t; } else if (!window.__trKeepUsed) { window.__trKeepUsed = 1; const k = sessionStorage.getItem('trTabKeep'); if (k && ['done','plans','ex','prog','cyc','groups','all'].includes(k)) tab = k; } } /* r202: la scheda ricordata vale solo alla riapertura, non a ogni ridisegno (apri programma → Schede) */ catch (e) {} // D5 alias + r201: ricarica resta sulla scheda scelta (es. Esercizi, non Completati)
  const n = unseen(); trBadge();
  box.innerHTML = `<h1>Allenamento</h1><p class="sub">Area coach: esercizi, schede dei clienti, allenamenti completati.</p>
  <div class="tr-tabs">${[['done', 'Completati', n], ['plans', 'Schede'], ['ex', 'Esercizi'], ['prog', 'Progressioni'], ['cyc', 'Periodizzazione'], ['groups', 'Gruppi']].concat(window.PCAT ? [['all', 'Tutti i programmi']] : []).map(t => `<button type="button" data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}${t[2] ? `<span class="tr-b">${t[2]}</span>` : ''}</button>`).join('')}</div><div id="trBody"></div>`;
  box.querySelector('.tr-tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; try { sessionStorage.setItem('trTabKeep', tab); } catch (x) {} draw(); } };
  ({ done: drawDone, plans: drawPlans, ex: drawEx, prog: drawProg, cyc: drawCyc, groups: drawGroups, all: drawAll })[tab]();
}

/* ---- completati + domande (D5: unificati qui filtri e record della vecchia Esecuzioni) ---- */
let doneF = 'all', doneC = '';
const e1rm = s => { const l = parseFloat(String((s || {}).load ?? '').replace(',', '.')), r = parseFloat(String((s || {}).reps ?? '').replace(',', '.')); return l > 0 && r > 0 ? l * (1 + r / 30) : 0; };
function doneRecords(logs) { const best = {}, pb = {}; [...logs].sort((a, b) => new Date(a.done_at) - new Date(b.done_at)).forEach(l => { (l.data || []).forEach(x => { if (x.swapped) return; const k = l.client_id + '|' + x.ex; const top = Math.max(0, ...(x.sets || []).filter(s => s.done !== false).map(e1rm)); if (top && best[k] && top > best[k] + .01) (pb[l.id] = pb[l.id] || []).push(x.ex); if (top) best[k] = Math.max(best[k] || 0, top); }); }); return pb; }
function drawDone() {
  const qs = NOTES.filter(x => x.sender !== me.id);
  const byEx = {}; qs.forEach(x => { const k = x.client_id + ':' + x.exercise_id; (byEx[k] = byEx[k] || []).push(x); });
  const notif = ('Notification' in window) && Notification.permission !== 'granted' ? `<button type="button" class="btn ghost" id="trNot">Attiva notifiche sul dispositivo</button>` : '';
  const PB = doneRecords(LOGS);
  const nNew = LOGS.filter(l => !l.seen_at).length;
  const L = LOGS.filter(l => (doneF === 'all' || !l.seen_at) && (!doneC || l.client_id === doneC)).sort(byDone);
  $('trBody').innerHTML = `<div class="tr-top"><span class="grow note">Gli allenamenti chiusi dai clienti arrivano qui in tempo reale. 🏆 indica un nuovo record personale (stima 1RM).</span>${notif}</div>
  <h2 style="font-size:18px">Allenamenti completati</h2>
  <div class="tr-tabs" style="margin-bottom:10px"><button type="button" data-df="new" class="${doneF === 'new' ? 'on' : ''}">Nuove ${nNew}</button><button type="button" data-df="all" class="${doneF === 'all' ? 'on' : ''}">Tutte</button><select id="trDoneC" aria-label="Cliente" style="min-height:40px;border:1.5px solid var(--line);border-radius:99px;padding:6px 12px;background:var(--bg);color:inherit"><option value="">Tutti i clienti</option>${CL.map(c => `<option value="${c.id}" ${doneC === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
  <div class="tr-list">${L.map(l => `<div class="trLogR"><button type="button" class="tr-it ${l.seen_at ? '' : 'tr-new'}" data-log="${l.id}"><span class="tr-ic">${logFeel(l)[0] || '🏋️'}</span><span class="grow"><b>${esc(clName(l.client_id))}</b> · ${esc(logSess(l))}${(PB[l.id] || []).length ? ' 🏆' : ''}<small>${logProg(l) ? esc(logProg(l)) + ' · ' : ''}${fmtD(l.done_at)} · ${(l.data || []).reduce((a, x) => a + (x.sets || []).filter(s => s.done).length, 0)} serie${logFeel(l).length ? ' · ' + esc(logFeel(l).join(' ')) : ''}${logFeel(l).length ? ' · ' + esc(logFeel(l).join(' ')) : ''}${l.note ? ' · “' + esc(l.note.slice(0, 60)) + '”' : ''}</small></span>${l.seen_at ? '' : `<span class="tag">${logEdited(l) ? 'modificato' : 'nuovo'}</span>`}</button><button type="button" class="trSeen" data-seen="${l.id}" title="${l.seen_at ? 'Torna tra gli allenamenti da vedere, con il numero sulla voce' : 'Segna come già visto senza aprirlo'}" aria-label="${l.seen_at ? 'Segna come non visualizzato' : 'Segna come visualizzato'}: ${esc(clName(l.client_id))}, ${esc(l.name)}"><i aria-hidden="true">${l.seen_at ? '◉' : '✓'}</i>${l.seen_at ? 'Non visto' : 'Visto'}</button></div>`).join('') || `<p class="note">${LOGS.length?'Nessun allenamento in questo filtro.':'Ancora nessun allenamento completato.'}</p>`}</div>
  <h2 style="font-size:18px;margin-top:22px">Note e domande sugli esercizi</h2>
  <div class="tr-list">${Object.values(byEx).map(L => { const x = L[0], ex = exById(x.exercise_id) || { name: 'Esercizio' }, nw = L.filter(n => !n.read_at).length; return `<button type="button" class="tr-it ${nw ? 'tr-new' : ''}" data-th="${x.client_id}|${x.exercise_id}"><span class="tr-ic">💬</span><span class="grow"><b>${esc(clName(x.client_id))}</b> · ${esc(ex.name)}<small>${esc((noteBody(x) || '📎 Allegato').slice(0, 80))} · ${fmtD(x.created_at)}</small></span>${nw ? `<span class="tag">${nw} nuove</span>` : ''}<span class="tr-nb" data-note-badge="${x.exercise_id}">${L.filter(n=>!/^\[correzione archiviata\]/i.test(String(n.body||''))).length}</span></button>`; }).join('') || '<p class="note">Nessuna domanda dai clienti.</p>'}</div>`;
  if ($('trNot')) $('trNot').onclick = async () => { await Notification.requestPermission(); draw(); };
  const dcSel = $('trDoneC'); if (dcSel) dcSel.onchange = () => { doneC = dcSel.value; drawDone(); };
  $('trBody').onclick = e => { const f = e.target.closest('[data-df]'); if (f) { doneF = f.dataset.df; drawDone(); return; } const sv = e.target.closest('[data-seen]'); if (sv) { const l = LOGS.find(x => x.id === +sv.dataset.seen); if (l) setSeen(l, !l.seen_at); return; } const b = e.target.closest('[data-log],[data-th]'); if (!b) return; if (b.dataset.log) logDetail(+b.dataset.log); else { const [c, x] = b.dataset.th.split('|'); thread(c, +x); } };
}
// visto / non visualizzato di un allenamento completato (Davide 16/12): dalla lista e dalla finestra, subito a schermo
async function setSeen(l, seen) {
  const was = l.seen_at; l.seen_at = seen ? new Date().toISOString() : null; draw(); toast(seen ? 'Segnato come visto' : 'Segnato come non visualizzato');
  const r = await sb.from('workout_logs').update({ seen_at: l.seen_at }).eq('id', l.id);
  if (r.error) { l.seen_at = was; draw(); toast('Non salvato: ' + r.error.message); return; }
  try { dispatchEvent(new CustomEvent('dc-logseen', { detail: { id: l.id, seen_at: l.seen_at } })); } catch (e) {}
}
/* r377: confronto chiaro prescritto vs fatto nella vista del professionista (serie, ripetizioni, peso, RIR/RPE, note) */
const wkCache = {};
function itemForWeek(it, wkIdx) {
  if (!it) return null;
  const x = it.weeks && it.weeks[wkIdx];
  if (!x) return it;
  return { ...it, sets: x.sets != null && x.sets !== '' ? x.sets : it.sets, reps: x.reps != null && x.reps !== '' ? x.reps : it.reps,
    load: x.load != null && x.load !== '' ? x.load : it.load, rpe: x.rpe != null && x.rpe !== '' ? x.rpe : it.rpe,
    rir: x.rir != null && x.rir !== '' ? x.rir : it.rir,
    rest: x.rest !== '' && x.rest != null ? x.rest : it.rest, pct: x.pct !== '' && x.pct != null ? x.pct : it.pct,
    note: x.note && x.note !== 'Scarico' ? (it.note ? it.note + ' · ' : '') + x.note : it.note };
}
function prescSummary(it) {
  if (!it) return '';
  const parts = [];
  if (it.sets || it.reps) parts.push(`${it.sets || '–'} × ${it.reps || '–'}`);
  if (it.load !== '' && it.load != null) parts.push(`${it.load} kg`);
  if (it.rir !== '' && it.rir != null) parts.push(`RIR ${it.rir}`);
  if (it.rpe !== '' && it.rpe != null) parts.push(`RPE ${it.rpe}`);
  if (it.pct !== '' && it.pct != null) parts.push(`${it.pct}%`);
  if (it.tut) parts.push(`TUT ${it.tut}`);
  if (it.rest) parts.push(`Rec ${it.rest}s`);
  return parts.join(' · ');
}
function renderLogExercises(l, wk) {
  const settM = /\bsett\. (\d+)\s*$/i.exec(String(l.name || ''));
  const wkIdx = settM ? Math.max(0, +settM[1] - 1) : 0;
  const wItems = wk && Array.isArray(wk.items) ? wk.items : [];
  const pbList = doneRecords(LOGS)[l.id] || [];
  return (l.data || []).map((x, idx) => {
    const rawIt = (wItems[idx] && (+wItems[idx].ex === +x.ex || x.swapped)) ? wItems[idx] : wItems.find(i => +i.ex === +x.ex) || null;
    const it = rawIt ? itemForWeek(rawIt, wkIdx) : null;
    const pTxt = prescSummary(it);
    const doneSets = (x.sets || []).filter(s => s.done);
    const pSets = it ? +it.sets || 0 : 0;
    const hasRir = !!(it && (it.rir !== '' && it.rir != null || it.rpe !== '' && it.rpe != null)) || (x.sets || []).some(s => s && (s.rir != null && s.rir !== '' || s.rpe != null && s.rpe !== ''));
    const pCell = it ? `${it.load !== '' && it.load != null ? it.load + ' kg × ' : ''}${it.reps || '–'}` : '–';
    const pRir = it ? (it.rir !== '' && it.rir != null ? 'RIR ' + it.rir : it.rpe !== '' && it.rpe != null ? 'RPE ' + it.rpe : '') : '';
    const doneSum = doneSets.length ? doneSets.map(s => `${s.load !== '' && s.load != null ? s.load + ' kg × ' : ''}${s.reps !== '' && s.reps != null ? s.reps : '–'}${s.rir != null && s.rir !== '' ? ' (RIR ' + s.rir + ')' : ''}`).join(', ') : 'nessuna serie completata';
    const stCls = x.skipped ? 'warn' : (pSets && doneSets.length >= pSets ? 'ok' : pSets && doneSets.length < pSets ? 'warn' : '');
    const stLbl = x.skipped ? 'Saltato' : pSets ? `${doneSets.length}/${pSets} serie` : `${doneSets.length} serie`;
    const pvf = `<div class="tr-pvf" data-pvf>
      <div class="tr-pvf-row"><span class="tr-pvf-tag">Prescritto</span><span>${pTxt ? esc(pTxt) : (wk === undefined ? 'Carico prescrizione…' : 'Non disponibile')}</span></div>
      ${it && it.note ? `<div class="tr-pvf-row"><small style="color:var(--mut)"><b>Nota prescritta:</b> ${esc(it.note)}</small></div>` : ''}
      <div class="tr-pvf-row"><span class="tr-pvf-tag ${stCls}">Fatto (${esc(stLbl)})</span><span>${esc(doneSum)}</span></div>
    </div>`;
    return `<div style="margin-top:14px"><b>${pbList.includes(x.ex) ? '🏆 ' : ''}${esc(x.name)}</b>${x.swapped ? ' <span class="tag">alternativa</span>' : ''}${skTag(x)}${pvf}<table class="dt"><tr><th>Serie</th>${it ? '<th>Prescritto</th>' : ''}<th>Kg</th><th>Rip.</th>${hasRir ? '<th>RIR/RPE</th>' : ''}<th></th></tr>${(x.sets || []).map((s, i) => `<tr><td>${i + 1}</td>${it ? `<td style="color:var(--mut)">${esc(pCell)}</td>` : ''}<td>${esc(s.load ?? '')}</td><td>${esc(s.reps ?? '')}</td>${hasRir ? `<td>${esc(s.rir != null && s.rir !== '' ? 'RIR ' + s.rir : s.rpe != null && s.rpe !== '' ? 'RPE ' + s.rpe : pRir)}</td>` : ''}<td>${s.done ? '✓' : '—'}</td></tr>`).join('')}</table>${x.note ? `<div class="tr-note"><b>Nota cliente:</b> ${esc(x.note)}</div>` : ''}${prevHtml(x)}${medHtml(x.files)}<button type="button" class="chip" data-th="${l.client_id}|${x.ex}" style="margin-top:6px">${'Note e risposte su questo esercizio'}${noteBadge(x.ex,l.client_id)}</button></div>`;
  }).join('');
}
async function logDetail(id, from) { // from: {parent, ex} quando si apre da una notifica, con il programma del cliente sotto (r375)
  const l = LOGS.find(x => x.id === id); if (!l) return;
  let wk = l.workout_id ? (WK.find(w => +w.id === +l.workout_id) || wkCache[l.workout_id]) : null;
  const needWk = !wk;
  const o = overlay(`${from && from.parent ? '<button type="button" class="chip trBack" data-x>‹ Programma completo</button>' : ''}<h2>${esc(clName(l.client_id))} · ${esc(l.name)}</h2><p class="note">${fmtD(l.done_at)}${logFeel(l).length ? ' · faccine ' + esc(logFeel(l).join(' ')) : ''}${l.feeling ? ' · sensazione ' + l.feeling + '/5' : ''}</p>${l.note ? `<div class="tr-pr">${esc(l.note)}</div>` : ''}
    <div data-log-ex>${renderLogExercises(l, needWk ? undefined : wk)}</div>
    <div class="tr-ft"><button type="button" class="chip" data-unseen title="Torna tra gli allenamenti da vedere, con il numero sulla voce">Segna come non visualizzato</button><span style="flex:1"></span><button type="button" class="chip" data-x>Chiudi</button></div>`);
  hydrate(o);
  if (needWk) {
    (async () => {
      let found = null;
      // 1) Ricerca diretta per workout_id (anche archiviata)
      if (l.workout_id) {
        try { found = await q(sb.from('workouts').select('id,name,items,weeks,start_date,note').eq('id', l.workout_id).maybeSingle(), 10000); } catch (e) {}
      }
      // 2) Fallback per nome seduta tra le schede del cliente (es. log vecchi senza workout_id)
      if (!found && l.client_id) {
        try {
          const baseName = String(l.name || '').replace(/\s*·\s*sett\.\s*\d+\s*$/i, '').trim().toLowerCase();
          const allW = await q(sb.from('workouts').select('id,name,items,weeks,start_date,note').eq('client_id', l.client_id).limit(120), 10000);
          if (Array.isArray(allW) && allW.length) {
            const logExIds = new Set((l.data || []).map(x => +x.ex).filter(Boolean));
            found = allW.find(w => String(w.name || '').trim().toLowerCase() === baseName)
              || allW.find(w => (w.items || []).some(i => logExIds.has(+i.ex)) && String(w.name || '').toLowerCase().includes(baseName.slice(0, 12)))
              || null;
          }
        } catch (e) {}
      }
      // 3) Fallback sullo storico versioni plan_history (schede eliminate/archiviate)
      if (!found && l.workout_id && l.client_id) {
        try {
          const ph = await q(sb.from('plan_history').select('plan').eq('client_id', l.client_id).eq('kind', 'workout').eq('ref_id', l.workout_id).order('created_at', { ascending: false }).limit(1), 8000);
          if (Array.isArray(ph) && ph[0] && ph[0].plan && Array.isArray(ph[0].plan.items)) found = ph[0].plan;
        } catch (e) {}
      }
      if (l.workout_id) wkCache[l.workout_id] = found || null;
      const hostEx = o.isConnected && o.querySelector('[data-log-ex]');
      if (hostEx) { hostEx.innerHTML = renderLogExercises(l, found || null); hydrate(hostEx); }
    })();
  }
  o.addEventListener('click', async e => {
    if (e.target.closest('[data-unseen]')) { o.remove(); setSeen(l, false); return; }
    if (e.target.closest('[data-x]')) o.remove(); const b = e.target.closest('[data-th]'); if (b) { const [c, x] = b.dataset.th.split('|'); thread(c, +x, o); } }); // r236: l'allenamento resta sotto, nascosto, e torna com'era chiudendo le note
  const see = async () => { if (l.seen_at) return; l.seen_at = new Date().toISOString(); await sb.from('workout_logs').update({ seen_at: l.seen_at }).eq('id', l.id); draw(); };
  if (!from) { await see(); return o; }
  overOn(from.parent, o); let first = true; // sta sotto alle note: diventa «visto» solo quando compare davvero, fermo sull'esercizio della notifica
  o._shown = () => { if (first) { first = false; const b = o.querySelector(`[data-th$="|${from.ex}"]`); if (b) b.parentElement.scrollIntoView({ block: 'center' }); } see(); };
  return o;
}

/* ---- note per esercizio (thread cliente-coach) con allegati ---- */
async function thread(clientId, exId, parent) {
  const ex = exById(exId) || { name: 'Esercizio' };
  // r236 (Davide 20/12): aperte dal dettaglio di un allenamento, le note lo nascondono senza chiuderlo; Indietro, Chiudi, Esc,
  // tocco fuori e indietro di Android riportano esattamente lì (stessa posizione di scorrimento, numeri delle note aggiornati)
  const proId = prof.role === 'pro' ? me.id : prof.pro_id, cId = prof.role === 'pro' ? clientId : me.id;
  const o = overlay(`<button type="button" class="chip trBack" data-back title="Torna alla schermata precedente (Esc)" aria-label="Indietro">‹ Indietro</button><h2>${esc(ex.name)}</h2><p class="note">${prof.role === 'pro' ? 'Note e domande di ' + esc(clName(cId)) : 'Scrivi al coach su questo esercizio: dubbi, sensazioni, un video della tua esecuzione.'}</p><div id="trTh"></div>
    <div class="tr-row"${prof.role === 'pro' ? '' : ` data-live="nota:${exId}" data-livet="exercise_notes" data-livemute`}><textarea id="trTx" rows="2" placeholder="Scrivi una nota"></textarea></div>
    <div class="tr-row"><label class="chip" style="cursor:pointer">📎 Allegato<input type="file" id="trFi" hidden accept="image/*,video/*,application/pdf,audio/*"></label>${vnOk() ? '<button type="button" class="chip trMic" id="trMic" title="Tieni premuto e parla, rilasci per inviare. Oppure tocca per iniziare e ritocca per inviare. Scorri a sinistra per annullare." aria-label="Messaggio vocale">🎤 Vocale</button>' : ''}<span id="trFn" class="note" data-upst role="status"></span><span style="flex:1"></span>${prof.role==='pro'?'<button type="button" class="chip" id="trCorrArch" title="La correzione fissata sparisce dalla scheda del cliente">Archivia correzione</button>':''}<button type="button" class="chip" id="trUn" title="L'ultima nota ricevuta torna da leggere">Segna non letta</button><button type="button" class="chip" data-x>Chiudi</button><button type="button" class="btn" id="trSe">Invia</button></div>`);
  if (parent) overOn(parent, o, () => {
      parent.querySelectorAll('[data-th]').forEach(b => { const [c, x] = b.dataset.th.split('|'); const old = b.querySelector('.tr-nb'); if (old) old.remove(); b.insertAdjacentHTML('beforeend', noteBadge(+x, c)); }); });
  let file = null, sent = null, lastIn = null;
  const load = async () => {
    const L = await q(sb.from('exercise_notes').select('*').eq('client_id', cId).eq('pro_id', proId).eq('exercise_id', exId).order('created_at'));
    // r304nd: ogni commento proprio si elimina da solo (con conferma); quelli dell'altro non hanno il tasto.
    // Il marcatore [correzione archiviata] resta senza tasto: cancellarlo farebbe ricomparire la correzione fissata.
    o.querySelector('#trTh').innerHTML = L.map(n => `<div class="tr-msg ${n.sender === me.id ? 'me' : 'ot'}">${esc(noteBody(n))}${n.file_path ? fileHtml(n.file_path, n.file_name, n.file_type) : ''}<small>${fmtD(n.created_at)}</small>${n.sender === me.id && !/^\[correzione archiviata\]/i.test(String(n.body || '')) ? `<button type="button" class="tr-ndel" data-ndel="${n.id}" title="Elimina questo tuo commento" aria-label="Elimina questo tuo commento">🗑 Elimina</button>` : ''}</div>`).join('') || '<p class="note">Nessuna nota ancora.</p>';
    hydrate(o);
    NOTES = NOTES.filter(n => !(+n.exercise_id===+exId && n.client_id===cId)).concat(L); // badge esterni sempre reali dopo invio/archiviazione
    const unread = L.filter(n => n.sender !== me.id && !n.read_at).map(n => n.id);
    lastIn = L.filter(n => n.sender !== me.id).pop() || null;
    if (unread.length) { const now = new Date().toISOString(); await sb.from('exercise_notes').update({ read_at: now }).in('id', unread); NOTES.forEach(n => { if (unread.includes(n.id)) n.read_at = now; }); if (prof.role === 'pro') draw(); else trBadge(); }
  };
  await load();
  // r304nd: eliminazione mirata di UN proprio commento: delete per id+sender (policy RLS sender=auth.uid()),
  // verifica sulle righe restituite, poi rilettura del thread e badge reali. L'allegato in storage non si tocca:
  // lo stesso file può stare anche nell'allenamento svolto, cancellarlo romperebbe quel video/foto.
  o.addEventListener('click', async e => { const b = e.target.closest('[data-ndel]'); if (!b || b.disabled) return; const id = +b.dataset.ndel; if (!id) return;
    if (!confirm('Eliminare questo tuo commento? Sparisce anche per ' + (prof.role === 'pro' ? clName(cId) : 'il coach') + ' e non si può annullare.')) return;
    b.disabled = true;
    try { const del = await q(sb.from('exercise_notes').delete().eq('id', id).eq('sender', me.id).select('id'));
      if (!Array.isArray(del) || !del.length) throw new Error('commento non eliminato: non risulta tuo o è già stato eliminato');
      NOTES = NOTES.filter(n => +n.id !== id); toast('Commento eliminato'); await load(); if (prof.role === 'pro') draw(); else trBadge();
    } catch (x) { b.disabled = false; toast('Non eliminato: ' + (window.ERRIT ? ERRIT(x) : (x.message || x))); } });
  o.querySelector('#trUn').onclick = async () => {
    if (!lastIn) return toast('Nessuna nota ricevuta da segnare');
    const n = lastIn; o.remove();
    let x = NOTES.find(y => y.id === n.id); if (!x) { x = { id: n.id, exercise_id: n.exercise_id, client_id: n.client_id, sender: n.sender, created_at: n.created_at, body: n.body }; NOTES.unshift(x); }
    x.read_at = null; if (prof.role === 'pro') draw(); else { trBadge(); if (!openW) drawClient(); } toast('Segnata come non letta');
    const r = await sb.from('exercise_notes').update({ read_at: null }).eq('id', n.id); if (r.error) toast('Non salvato: ' + r.error.message);
  };
  const ca=o.querySelector('#trCorrArch'); if(ca)ca.onclick=async()=>{ca.disabled=true;try{await q(sb.from('exercise_notes').insert({client_id:cId,pro_id:proId,exercise_id:exId,sender:me.id,body:'[correzione archiviata]',workout_id:openW&&openW.id||null}));toast('Correzione archiviata');await load()}catch(x){ca.disabled=false;toast('Non archiviata: '+(x.message||x))}};
  o.querySelector('#trFi').onchange = e => { file = e.target.files[0] || null; o.querySelector('#trFn').textContent = file ? file.name : ''; };
  // vocali di risposta nelle note esercizio (Davide 16/12): coach e cliente, come i vocali della chat
  const mic = o.querySelector('#trMic'); if (mic) vnWire(mic, o, async (rawBlob, dur) => {
    const conv = window.toWavBlob ? await window.toWavBlob(rawBlob) : null;
    const blob = (conv && conv.blob) || rawBlob;
    const mime = (conv && conv.mime) || (blob.type || rawBlob.type || 'audio/webm').split(';')[0];
    const ext = (conv && conv.ext) || (/wav/.test(mime) ? 'wav' : /mp4|aac|m4a/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm');
    const nm = 'Vocale ' + Math.floor(dur / 60) + ':' + String(Math.round(dur % 60)).padStart(2, '0');
    const f = new File([blob], `vocale-${Date.now()}.${ext}`, { type: mime });
    const fp = await upFile(cId, proId, f);
    await q(sb.from('exercise_notes').insert({ client_id: cId, pro_id: proId, exercise_id: exId, sender: me.id, body: '', file_path: fp, file_name: nm, file_type: mime, workout_id: openW && openW.id || null }));
    await load();
  });
  o.addEventListener('click', e => { if (e.target.closest('[data-x],[data-back]')) { o.remove(); if (prof.role==='pro') draw(); else if (openW) drawSession(); else drawClient(); } });
  // Invio manda la nota su PC se il coach l'ha scelto in Aspetto > Note degli esercizi (predefinito: Invio va a capo)
  o.querySelector('#trTx').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.keyCode === 229) return;
    if (prof.role !== 'pro' || !window.NOTEENTER || NOTEENTER.get() !== 'send') return;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return; // telefono/tablet: Invio va sempre a capo
    e.preventDefault(); const b = o.querySelector('#trSe'); if (b && !b.disabled) b.click();
  });
  o.querySelector('#trSe').onclick = async () => {
    const body = o.querySelector('#trTx').value.trim(); if (!body && !file) return;
    const b = o.querySelector('#trSe'); b.disabled = true;
    try {
      let fp = null, ft = null;
      if (file) { const fn = o.querySelector('#trFn'), nm = file.name; const r = sent && sent.src === file ? sent : Object.assign(await VIDUP.send(cId, proId, file, (s, l) => { fn.textContent = nm + ' · ' + l; }), { src: file }); sent = r; fp = r.path; ft = r; fn.textContent = nm + ' · invio…'; }
      await q(sb.from('exercise_notes').insert({ client_id: cId, pro_id: proId, exercise_id: exId, sender: me.id, body, file_path: fp, file_name: ft && ft.name, file_type: ft && ft.type, workout_id: openW && openW.id || null }), 20000);
      o.querySelector('#trTx').value = ''; file = sent = null; o.querySelector('#trFn').textContent = ''; await load();
    } catch (x) { const m = window.ERRIT ? ERRIT(x) : (x.message || x); toast('Non inviato: ' + m); if (file) o.querySelector('#trFn').textContent = file.name + ' · Non inviato: ' + m + '. Tocca Invia per riprovare'; }
    b.disabled = false;
  };
}
async function upFile(cId, proId, file, onState) { const r = await VIDUP.send(cId, proId, file, onState); return r.path; }
/* foto e video dell'allenamento: la coda (vidup.js) lavora anche se la schermata si ridisegna, si cambia esercizio o si chiude l'allenamento.
   Il file finito va nella bozza aperta, o nell'allenamento già inviato, e in una nota all'esercizio che il coach vede subito. */
let curS = null; const FLY = []; // FLY: caricamenti partiti, per collegarli all'allenamento quando viene chiuso
const upsOf = (key, k) => window.VIDUP ? VIDUP.list(key, k) : [];
function sendMedia(files, o) { FLY.push(o); VIDUP.add(files, { key: o.key, k: o.k, cId: me.id, proId: prof.pro_id || me.id, done: (path, r, job) => mediaDone(o, path, r, job) }); }
async function mediaDone(o, path, r, job) {
  const f = { path, name: r.name, type: r.type };
  if (prof.pro_id && !job.note) { const d = await q(sb.from('exercise_notes').insert({ client_id: me.id, pro_id: prof.pro_id, exercise_id: o.ex, sender: me.id, body: '', file_path: path, file_name: f.name, file_type: f.type, workout_id: o.workout_id || null }).select('id').single(), 20000); job.note = (d && d.id) || -1; if (d && d.id) NOTES.push({ id: d.id, exercise_id: o.ex, sender: me.id, client_id: me.id }); }
  if (job.note > 0) f.note = job.note;
  const put = S => { const it = S && S.items && S.items[o.k]; if (!it) return false; it.files = it.files || []; if (!it.files.some(x => x.path === path)) it.files.push(f); return true; };
  const log = o.log;
  if (log) await patchLog(log, D => { const it = D[o.k]; if (it && !(it.files || []).some(x => x.path === path)) it.files = (it.files || []).concat({ path, name: f.name, type: f.type }); });
  else if (curS && curS.key === o.key) { put(curS.S); curS.saveS(); } // la bozza viva: serie e note scritte intanto restano
  else { let S = null; try { S = JSON.parse(localStorage.getItem(o.key) || 'null'); } catch (e) {} if (put(S)) localStorage.setItem(o.key, JSON.stringify(S)); }
  toast(/^video\//.test(f.type) ? 'Video caricato: il coach lo vede' : 'Caricato: il coach lo vede');
}
function upBtn(t) {
  if (t.dataset.updrop) { VIDUP.drop(t.dataset.updrop); return true; }
  if (t.dataset.upre) { if (t.dataset.lost == null) VIDUP.retry(t.dataset.upre); else { const i = t.closest('[data-med]').parentElement.querySelector('input[data-upf]'); VIDUP.drop(t.dataset.upre); if (i) i.click(); } return true; }
  return false;
}
// ridisegna solo il riquadro dei file: chi sta scrivendo serie o note non perde il cursore
// r304nd: Dave ha eliminato un commento (strumento note_delete): via dalla memoria, dal thread aperto e dai badge
addEventListener('dc-note-delete', e => { const id = +(e.detail && e.detail.id); if (!id || !me) return;
  NOTES = NOTES.filter(n => +n.id !== id);
  document.querySelectorAll(`[data-ndel="${id}"]`).forEach(b => { const m = b.closest('.tr-msg'); if (m) m.remove(); });
  if (prof && prof.role === 'pro') { if (!box.hidden) draw(); } else trBadge(); });
addEventListener('dc-vidup', e => {
  const { key, k } = e.detail; if (!me) return;
  if (curS && curS.key === key && openW && box) { const el = box.querySelector(`[data-med="${k}"]`); if (el) { el.innerHTML = medHtml((curS.S.items[k] || {}).files, k, upsOf(key, k)); hydrate(el); } }
  document.querySelectorAll('.tr-ov [data-logmed]').forEach(el => { if (el.dataset.logmed === key && +el.dataset.med === k && el._paint) el._paint(); });
});
/* video aggiunti dopo aver chiuso l'allenamento (dallo Storico) */
function lateMedia(l) {
  const key = 'log:' + l.id, L = l.data || [];
  const o = overlay(`<h2>Foto e video · ${esc(logSess(l))}</h2><p class="note">${fmtD(l.done_at)}. Scegli l'esercizio e aggiungi i file: il coach li vede in questo allenamento.</p>${L.map((x, k) => `<div style="margin-top:14px"><b>${esc(x.name || (exById(x.ex) || {}).name || 'Esercizio')}</b><div class="tr-row"><label class="chip tr-up">📹 Carica video/foto<input type="file" data-upf="${k}" accept="video/*,image/*" multiple hidden></label></div><div data-med="${k}" data-logmed="${key}"></div></div>`).join('')}<div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Chiudi</button></div>`);
  o.querySelectorAll('[data-logmed]').forEach(el => { el._paint = () => { el.innerHTML = medHtml(((l.data || [])[+el.dataset.med] || {}).files, null, upsOf(key, +el.dataset.med)); hydrate(el); }; el._paint(); });
  o.addEventListener('click', e => { if (e.target.closest('[data-x]')) return o.remove(); const b = e.target.closest('button'); if (b) upBtn(b); });
  o.addEventListener('change', e => { const x = e.target; if (x.dataset.upf == null || !x.files.length) return; const k = +x.dataset.upf, fs = [...x.files]; x.value = ''; sendMedia(fs, { key, k, ex: L[k].ex, workout_id: l.workout_id, log: l }); });
}
/* Allenamento già svolto: il cliente ci rientra e completa (Davide 23/12: «rientrare negli allenamenti già svolti per inserire modifiche o cose non fatte»).
   Niente si cancella: ogni modifica mette in x.prev la versione precedente di serie e nota, le aggiunte alla nota generale vanno in coda. */
const LOGQ = {}; // una scrittura alla volta per allenamento: due video che finiscono insieme non si sovrascrivono
function patchLog(l, fn, more) {
  const run = async () => {
    const r = await q(sb.from('workout_logs').select('data,note').eq('id', l.id).maybeSingle(), 20000); // riparte da quello che c'è adesso sul server
    const D = JSON.parse(JSON.stringify((r && Array.isArray(r.data) ? r.data : l.data) || [])), note = r && r.note != null ? r.note : l.note;
    fn(D); const up = Object.assign({ data: D }, more ? more(note || '') : {});
    const w = await q(sb.from('workout_logs').update(up).eq('id', l.id).select('id'), 20000);
    if (Array.isArray(w) && !w.length) throw new Error('modifica non consentita da questo accesso');
    Object.assign(l, up);
  };
  return LOGQ[l.id] = (LOGQ[l.id] || Promise.resolve()).catch(() => {}).then(run);
}
const setTxt = L => (L || []).filter(s => s.done || s.reps).map(s => `${s.load === '' || s.load == null ? '' : s.load + ' kg × '}${s.reps === '' || s.reps == null ? '–' : s.reps}${s.done ? '' : ' (non fatta)'}`).join(', ') || 'nessuna serie';
const prevHtml = x => (x.prev || []).length ? `<details class="trPrev"><summary>✎ Modificato il ${fmtD(x.prev[x.prev.length - 1].at)}: vedi com'era prima</summary>${x.prev.map(v => `<p class="note">Fino al ${fmtD(v.at)}: ${esc(setTxt(v.sets))}${v.note ? ' · nota: ' + esc(v.note) : ''}</p>`).join('')}</details>` : '';
const logHit = e => { const b = e.target.closest('[data-logopen]'); if (b) return +b.dataset.logopen; if (e.target.closest('button,a,input')) return 0; const r = e.target.closest('[data-logrow]'); return r ? +r.dataset.logrow : 0; }; // tutta la riga dello Storico apre l'allenamento
const logEdited = l => (l.data || []).reduce((a, x) => a + ((x && x.prev) || []).length, 0);
const logBtn = l => (l.data || []).length ? `<button type="button" class="chip" data-logopen="${l.id}">✎ Rivedi e modifica</button>` : '';
async function openLogId(id) {
  let l = LOGS.find(x => x.id === +id);
  if (!l) { try { l = await q(sb.from('workout_logs').select('*').eq('id', +id).eq('client_id', me.id).maybeSingle()); } catch (e) {} }
  if (l) openLog(l); else toast('Non trovo questo allenamento');
}
/* r377: normalizzazione copia/incolla su peso e ripetizioni (funziona anche con "80 kg", "72,5", "12 rip" da telefono/PC) */
function cleanNumPaste(raw, field) {
  const s = String(raw || '').trim(); if (!s) return '';
  if (field === 'load') {
    const m = s.match(/-?\d+(?:[.,]\d+)?/);
    return m ? m[0] : s;
  }
  const m = s.match(/\d+(?:\s*[-–]\s*\d+)?/);
  return m ? m[0].replace(/\s+/g, '') : s;
}
function handleNumPaste(e, onVal) {
  const t = e.target; if (!t || (t.dataset.f !== 'load' && t.dataset.f !== 'reps')) return;
  const raw = (e.clipboardData || window.clipboardData) && (e.clipboardData || window.clipboardData).getData('text');
  if (raw == null) return;
  const cleaned = cleanNumPaste(raw, t.dataset.f);
  if (cleaned === raw.trim()) return; // valore già pulito: lascia il comportamento nativo (oninput salverà)
  e.preventDefault();
  const st = t.selectionStart != null ? t.selectionStart : t.value.length, en = t.selectionEnd != null ? t.selectionEnd : t.value.length;
  t.value = t.value.slice(0, st) + cleaned + t.value.slice(en);
  try { t.setSelectionRange(st + cleaned.length, st + cleaned.length); } catch (err) {}
  onVal(t);
}
function openLog(l) {
  const dk = 'trLogEd:' + l.id, key = 'log:' + l.id, str = v => v == null ? '' : String(v);
  const base = (l.data || []).map(x => ({ note: str(x.note), sets: (x.sets || []).map(s => ({ load: str(s.load), reps: str(s.reps), done: !!s.done })) }));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), copy = v => JSON.parse(JSON.stringify(v));
  let E = { items: copy(base), add: '' }; // le modifiche non ancora salvate restano sul telefono e si ritrovano riaprendo
  try { const d = JSON.parse(localStorage.getItem(dk) || 'null'); if (d && Array.isArray(d.items) && d.items.length === base.length && same(d.base, base)) E = { items: d.items, add: d.add || '' }; } catch (e) {}
  const dirty = () => !!E.add.trim() || !same(E.items, base);
  const keep = () => { try { if (dirty()) localStorage.setItem(dk, JSON.stringify({ ...E, base })); else localStorage.removeItem(dk); } catch (e) {} ui(); };
  const row = (s, k, j) => `<tr><td>${j + 1}</td><td><input data-k="${k}" data-j="${j}" data-f="load" value="${esc(s.load)}" inputmode="decimal" aria-label="Kg serie ${j + 1}"></td><td><input data-k="${k}" data-j="${j}" data-f="reps" value="${esc(s.reps)}" inputmode="numeric" aria-label="Ripetizioni serie ${j + 1}"></td><td><button type="button" class="chk ${s.done ? 'on' : ''}" data-k="${k}" data-j="${j}" data-ldone aria-label="Serie ${j + 1} fatta" aria-pressed="${s.done}"></button></td></tr>`;
  const rows = k => `<tr><th>Serie</th><th>Kg</th><th>Ripetizioni</th><th>Fatta</th></tr>${E.items[k].sets.map((s, j) => row(s, k, j)).join('')}`;
  const o = overlay(`<div class="trLg" data-nodirty><button type="button" class="chip trBack" data-x>‹ Indietro</button><h2>${esc(logSess(l))}</h2><p class="note">Svolto ${fmtD(l.done_at)}. Puoi aggiungere video e note, correggere le serie o segnare quelle che avevi lasciato indietro.</p>${l.note ? `<div class="tr-pr" data-lnote>${esc(l.note)}</div>` : ''}
    ${(l.data || []).map((x, k) => `<section class="trLx"><h3>${esc(x.name || (exById(x.ex) || {}).name || 'Esercizio')}${x.swapped ? ' <span class="tag">alternativa</span>' : ''}${skTag(x)}</h3><table class="tr-sets" data-lsets="${k}">${rows(k)}</table>
      <div class="tr-row"><button type="button" class="chip" data-ladd="${k}">+ Serie</button><label class="chip tr-up">📹 Carica video/foto<input type="file" data-upf="${k}" accept="video/*,image/*" multiple hidden></label>${prof.pro_id ? `<button type="button" class="chip" data-th="${me.id}|${x.ex}">💬 Note e risposte${noteBadge(x.ex, me.id)}</button>` : ''}</div>
      <div data-med="${k}" data-logmed="${key}"></div>
      <textarea rows="2" data-k="${k}" data-f="note" placeholder="Nota su questo esercizio" aria-label="Nota su questo esercizio">${esc(E.items[k].note)}</textarea>${prevHtml(x)}</section>`).join('')}
    <section class="trLx"><h3>Aggiungi qualcosa sull'intero allenamento</h3><textarea rows="2" data-ladd-note placeholder="Si aggiunge in fondo al report già inviato" aria-label="Aggiunta al report">${esc(E.add)}</textarea></section>
    <div class="tr-ft trLf"><span class="note" data-lst role="status"></span><span style="flex:1"></span>${window.SHARE ? '<button type="button" class="chip" data-lshare>📤 Condividi</button>' : ''}<button type="button" class="chip" data-x>Chiudi</button><button type="button" class="btn" data-lsave>Salva modifiche</button></div></div>`);
  const st = o.querySelector('[data-lst]'), sv = o.querySelector('[data-lsave]');
  const ui = () => { sv.disabled = !dirty(); st.textContent = dirty() ? 'Modifiche da salvare' : ''; };
  o.querySelectorAll('[data-logmed]').forEach(el => { el._paint = () => { el.innerHTML = medHtml(((l.data || [])[+el.dataset.med] || {}).files, null, upsOf(key, +el.dataset.med)); hydrate(el); }; el._paint(); });
  ui();
  let saved = false;
  const mo = new MutationObserver(() => { if (o.isConnected) return; mo.disconnect(); if (!saved && dirty()) toast('Modifiche non ancora inviate: le ritrovi riaprendo questo allenamento'); if (!openW && !box.hidden) { const y = scrollY; drawClient(); scrollTo(0, y); } });
  mo.observe(document.body, { childList: true });
  o.addEventListener('input', e => { const t = e.target; if (t.dataset.laddNote != null) E.add = t.value; else if (t.dataset.f === 'note') E.items[+t.dataset.k].note = t.value; else if (t.dataset.f) E.items[+t.dataset.k].sets[+t.dataset.j][t.dataset.f] = t.value; else return; keep(); });
  o.addEventListener('paste', e => handleNumPaste(e, t => { E.items[+t.dataset.k].sets[+t.dataset.j][t.dataset.f] = t.value; keep(); }));
  o.addEventListener('change', e => { const x = e.target; if (x.dataset.upf == null || !x.files.length) return; const k = +x.dataset.upf, fs = [...x.files]; x.value = ''; sendMedia(fs, { key, k, ex: l.data[k].ex, workout_id: l.workout_id, log: l }); });
  o.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) return o.remove();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lshare != null) { if (window.SHARE) window.SHARE.open(l, LOGS); return; }
    if (b.dataset.ldone != null) { const s = E.items[+b.dataset.k].sets[+b.dataset.j]; s.done = !s.done; b.classList.toggle('on', s.done); b.setAttribute('aria-pressed', s.done); return keep(); }
    if (b.dataset.ladd != null) { const k = +b.dataset.ladd, L = E.items[k].sets, p = L[L.length - 1] || {}; L.push({ load: p.load || '', reps: '', done: true }); o.querySelector(`[data-lsets="${k}"]`).innerHTML = rows(k); return keep(); }
    if (b.dataset.th) { const [c, x] = b.dataset.th.split('|'); return thread(c, +x, o); }
    if (b.dataset.lsave == null) { upBtn(b); return; }
    if (!dirty()) return;
    sv.disabled = true; st.textContent = 'Salvo…';
    const at = new Date().toISOString(), add = E.add.trim(), num = v => { const t = String(v).trim().replace(',', '.'); return t === '' ? '' : isFinite(+t) ? +t : String(v).trim(); };
    try {
      await patchLog(l, D => E.items.forEach((it, k) => { const x = D[k]; if (!x || same(it, base[k])) return;
        x.prev = (x.prev || []).concat({ at, sets: copy(x.sets || []), note: x.note || '' });
        x.sets = it.sets.map((s, j) => { const was = base[k].sets[j], old = (x.sets || [])[j] || {}; return Object.assign({}, old, { load: was && was.load === s.load && 'load' in old ? old.load : num(s.load), reps: was && was.reps === s.reps && 'reps' in old ? old.reps : num(s.reps), done: s.done }); });
        x.note = it.note; }),
        note => Object.assign({ seen_at: null }, add ? { note: (note ? note + ' · ' : '') + 'Aggiunto il ' + new Date(at).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }) + ': ' + add } : {}));
      saved = true; localStorage.removeItem(dk); if (!LOGS.includes(l)) { const i = LOGS.findIndex(x => x.id === l.id); if (i >= 0) LOGS[i] = l; }
      toast(prof.pro_id ? 'Modifiche salvate: il coach le vede' : 'Modifiche salvate'); o.remove();
    } catch (x) { st.textContent = 'Non salvato: ' + (window.ERRIT ? ERRIT(x) : (x.message || x)) + '. Le modifiche restano qui, riprova'; sv.disabled = false; }
  });
}
function fileHtml(path, name, type) {
  if (/^image\//.test(type || '')) return `<img class="tr-img" data-img="files:${esc(path)}" alt="${esc(name)}">`;
  if (/^video\//.test(type || '')) return `<video class="tr-img" controls playsinline preload="metadata" data-vid="files:${esc(path)}"></video>`;
  if (/^audio\//.test(type || '')) { const dm = String(name || '').match(/(\d+):(\d{2})/); const ds = dm ? (+dm[1] * 60 + +dm[2]) : 0;
    return `<span class="tr-vp" data-dur="${ds}"><button type="button" class="vpP" aria-label="Ascolta il vocale">▶</button><input type="range" class="vpR" min="0" max="1000" value="0" step="1" aria-label="Posizione del vocale"><span class="vpT">0:00 / ${ds ? Math.floor(ds/60) + ':' + String(ds%60).padStart(2,'0') : '0:00'}</span><button type="button" class="vpS" aria-label="Velocità del vocale">1x</button><audio preload="metadata" data-vid="files:${esc(path)}" aria-label="${esc(name || 'Vocale')}"></audio></span>`; }
  return `<button type="button" class="tr-file" data-open="files:${esc(path)}">📎 ${esc(name || 'allegato')}</button>`;
}
/* registratore dei vocali nelle note esercizio: tieni premuto (holdmic.js), tocco = inizia/ritocco = invia, sinistra = annulla */
const vnOk = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
function vnWire(btn, o, send) {
  let R = null; const fn = o.querySelector('#trFn'), lab = btn.innerHTML;
  const ui = () => { btn.classList.toggle('rec', !!R); btn.innerHTML = R ? '■ Invia vocale' : lab; if (!R) { fn.classList.remove('trRec'); if (fn.dataset.vn) { fn.textContent = ''; delete fn.dataset.vn; } } };
  const tick = () => { if (!R) return; const s = Math.floor((Date.now() - R.t0) / 1000); fn.dataset.vn = '1'; fn.classList.add('trRec'); fn.textContent = '● ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' registro… (sinistra annulla)'; if (s >= 300) stop(true); };
  const stop = sendIt => { const r = R; if (!r) return; r.send = sendIt; R = null; clearInterval(r.timer); ui(); if (r.mr && r.mr.state !== 'inactive') { try { r.mr.stop(); } catch (e) { done(r); } } else if (r.stream) done(r); if (r.stream) r.stream.getTracks().forEach(t => t.stop()); };
  const done = async r => {
    const dur = (Date.now() - r.t0) / 1000;
    if (!r.send || dur < 0.8 || !r.chunks.length) { if (r.send && dur < 0.8) toast('Vocale troppo corto: tieni premuto mentre parli'); return; }
    const blob = new Blob(r.chunks, { type: (r.mr.mimeType || r.chunks[0].type || 'audio/webm').split(';')[0] });
    btn.disabled = true; fn.textContent = 'Invio il vocale…';
    try { await send(blob, dur); fn.textContent = ''; } catch (x) { fn.textContent = ''; toast('Vocale non inviato: ' + (x.message || x)); }
    btn.disabled = false;
  };
  const start = async () => {
    if (R) return; const r = R = { t0: Date.now(), chunks: [], send: false }; ui();
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { if (R === r) { R = null; ui(); } toast('Serve il permesso del microfono: attivalo nelle impostazioni del browser o del telefono.'); return; }
    r.stream = stream; if (R !== r) { stream.getTracks().forEach(t => t.stop()); return; } // fermato prima che il microfono partisse
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const mr = r.mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined);
    mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data); }; mr.onstop = () => done(r);
    r.t0 = Date.now(); mr.start(250); r.timer = setInterval(tick, 250); tick();
  };
  if (window.HOLDMIC) HOLDMIC.wire(btn, { active: () => !!R, start, stop: () => stop(true), cancel: () => stop(false) });
  else btn.onclick = () => R ? stop(true) : start();
  // chiudendo la finestra il microfono si spegne e niente parte
  new MutationObserver((m, ob) => { if (!o.isConnected) { ob.disconnect(); stop(false); } }).observe(document.body, { childList: true });
}
function medHtml(files, rm, ups) { // anteprime di foto/video dell'esecuzione; ups = caricamenti in corso o falliti (vidup.js)
  files = files || []; ups = ups || [];
  if (!files.length && !ups.length) return '';
  const upH = ups.map(j => `<div class="trm trm-u${j.st === 'err' ? ' er' : ''}" data-upj="${j.id}"><span class="g"><b data-upl>${esc(VIDUP.label(j))}</b><small>${esc(j.name)}${j.st === 'err' ? ' · ' + esc(j.err || '') : ''}</small></span>${j.st === 'err' ? `<button type="button" class="chip" data-upre="${j.id}"${j.lost ? ' data-lost' : ''}>${j.lost ? 'Scegli di nuovo' : 'Riprova'}</button>` : ''}<button type="button" class="chip" data-updrop="${j.id}">${j.st === 'err' ? 'Togli' : 'Annulla'}</button></div>`).join('');
  return `<div class="tr-med">${upH}${files.map((f, n) => `<div class="trm${/^video\//.test(f.type || '') ? ' trm-v' : ''}">${f.up ? `<div class="ld">Carico…</div>` : /^video\//.test(f.type || '') ? `<video controls playsinline preload="metadata" data-vid="files:${esc(f.path)}"></video>` : /^image\//.test(f.type || '') ? `<img data-img="files:${esc(f.path)}" alt="${esc(f.name)}">` : `<button type="button" class="tr-file" data-open="files:${esc(f.path)}" style="color:var(--tx-onacc,#fff);padding:8px">📎 ${esc(f.name)}</button>`}${rm != null && !f.up ? `<button type="button" class="rm" data-rmf="${rm}|${n}" aria-label="Rimuovi">×</button>` : ''}</div>`).join('')}</div>`;
}
const VP_SPEEDS = [1, 1.25, 1.5, 1.75, 2];
function vpFmt(s) { s = Math.max(0, Math.floor(+s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function vpWire(el) {
  el.querySelectorAll('.tr-vp').forEach(w => {
    if (w._vp) return; w._vp = 1;
    const a = w.querySelector('audio'), p = w.querySelector('.vpP'), r = w.querySelector('.vpR'), t = w.querySelector('.vpT'), sp = w.querySelector('.vpS');
    let speed = +localStorage.getItem('trVpSpeed') || 1; if (!VP_SPEEDS.includes(speed)) speed = 1;
    let scrub = false;
    const dur = () => (isFinite(a.duration) && a.duration > 0) ? a.duration : (+w.dataset.dur || 0);
    const paint = () => { const d = dur(); if (!scrub) r.value = d ? Math.round(a.currentTime / d * 1000) : 0; t.textContent = vpFmt(a.currentTime) + ' / ' + vpFmt(d); sp.textContent = String(speed).replace('.', ',') + 'x'; p.textContent = a.paused ? '▶' : '❚❚'; p.setAttribute('aria-label', a.paused ? 'Ascolta il vocale' : 'Metti in pausa il vocale'); };
    a.playbackRate = speed; a.defaultPlaybackRate = speed;
    ['loadedmetadata','durationchange','timeupdate','play','pause','ended','seeked'].forEach(ev => a.addEventListener(ev, paint));
    a.addEventListener('loadedmetadata', () => { if (!isFinite(a.duration)) { const fix = () => { a.removeEventListener('durationchange', fix); try { a.currentTime = 0; } catch (e) {} paint(); }; a.addEventListener('durationchange', fix); try { a.currentTime = 1e7; } catch (e) {} } paint(); });
    p.onclick = () => { if (a.paused) { document.querySelectorAll('.tr-vp audio').forEach(x => { if (x !== a && !x.paused) x.pause(); }); a.playbackRate = speed; a.play().catch(() => toast('Vocale non avviato: riprova')); } else a.pause(); };
    r.addEventListener('pointerdown', () => { scrub = true; });
    r.addEventListener('input', () => { const d = dur(); if (d) t.textContent = vpFmt(r.value / 1000 * d) + ' / ' + vpFmt(d); });
    const seek = () => { const d = dur(); scrub = false; if (d) { try { a.currentTime = r.value / 1000 * d; } catch (e) {} } paint(); };
    r.addEventListener('change', seek); r.addEventListener('pointerup', seek);
    sp.onclick = () => { speed = VP_SPEEDS[(VP_SPEEDS.indexOf(speed) + 1) % VP_SPEEDS.length]; try { localStorage.setItem('trVpSpeed', speed); } catch (e) {} a.playbackRate = speed; a.defaultPlaybackRate = speed; paint(); };
    paint();
  });
}
function hydrate(el) {
  vpWire(el);
  el.querySelectorAll('[data-img],[data-vid]').forEach(async x => { const [b, ...p] = (x.dataset.img || x.dataset.vid).split(':'); const u = await signed(b, p.join(':')); if (u) x.src = u; });
  el.querySelectorAll('[data-open]').forEach(x => x.onclick = async () => { const [b, ...p] = x.dataset.open.split(':'); const u = await signed(b, p.join(':')); if (u) window.open(u, '_blank'); });
  // r267: foto allegati (thread esercizio, allenamento completato) nel viewer interno, mai nuova scheda;
  // window.open resta solo fallback se chatview.js non è caricato
  el.querySelectorAll('img[data-img]').forEach(x => x.onclick = () => { if (!x.src) return; if (window.DCPhotoView) DCPhotoView(x.currentSrc || x.src, x.alt); else window.open(x.src, '_blank'); });
}

/* ---- libreria esercizi ---- */
const BASE = [['Panca piana bilanciere', 'Petto', 'Bilanciere'], ['Spinte manubri panca inclinata', 'Petto', 'Manubri'], ['Croci ai cavi', 'Petto', 'Cavi'], ['Piegamenti a terra', 'Petto', 'Corpo libero'],
  ['Squat bilanciere', 'Gambe', 'Bilanciere'], ['Leg press', 'Gambe', 'Macchina'], ['Affondi con manubri', 'Gambe', 'Manubri'], ['Stacco rumeno', 'Femorali', 'Bilanciere'], ['Leg curl', 'Femorali', 'Macchina'], ['Hip thrust', 'Glutei', 'Bilanciere'], ['Calf in piedi', 'Polpacci', 'Macchina'],
  ['Trazioni alla sbarra', 'Dorso', 'Corpo libero'], ['Lat machine', 'Dorso', 'Cavi'], ['Rematore bilanciere', 'Dorso', 'Bilanciere'], ['Pulley basso', 'Dorso', 'Cavi'], ['Rematore manubrio', 'Dorso', 'Manubri'],
  ['Lento avanti manubri', 'Spalle', 'Manubri'], ['Alzate laterali', 'Spalle', 'Manubri'], ['Face pull', 'Spalle', 'Cavi'], ['Curl bilanciere', 'Bicipiti', 'Bilanciere'], ['Curl martello', 'Bicipiti', 'Manubri'],
  ['Push down ai cavi', 'Tricipiti', 'Cavi'], ['French press', 'Tricipiti', 'Bilanciere EZ'], ['Plank', 'Core', 'Corpo libero'], ['Crunch ai cavi', 'Core', 'Cavi']];
function drawEx() {
  if (!window.EXLIB) return;
  EXLIB.mount($('trBody'), { sb, me, overlay, hydrate, getEX: () => EX, setEX: v => { EX = v; },
    base: async () => { const rows = BASE.filter(b => !EX.some(e => e.name === b[0])).map(b => ({ pro_id: me.id, name: b[0], muscle: b[1], equipment: b[2] })); const d = await q(sb.from('exercises').insert(rows).select()); EX = EX.concat(d).sort((a, b) => a.name.localeCompare(b.name)); toast(d.length + ' esercizi aggiunti'); } });
}
/* ---- gruppi e sottogruppi ---- */
const kids = pid => GR.filter(g => (g.parent_id || null) === (pid || null));
const membersDeep = gid => { const ids = new Set(GM.filter(m => m.group_id === gid).map(m => m.client_id)); kids(gid).forEach(k => membersDeep(k.id).forEach(i => ids.add(i))); return [...ids]; };
function drawProg() {
  const L = PROG.list();
  if (window.COMBO && !drawProg._t) { drawProg._t = 1; COMBO.tpls().then(() => { if ($('trBody').querySelector('[data-cbn]')) drawProg(); }, () => {}); }
  const dupN = L.length - PROG.dedup(L).length;
  const sec = k => { const rows = PROG.grouped(L.filter(p => p.kind === k)); return `<h2 style="font-size:18px;margin:18px 0 8px">${PROG.KINDS[k]}</h2>` + (rows.length ? rows.map(([g, ps]) => `<div class="pgGrp" data-g="${esc(g.toLowerCase())}"><h3 style="font-size:15px;margin:12px 0 4px">${esc(g)} <span class="tag">${ps.length}</span></h3><div class="tr-list">${ps.map(p => `<button type="button" class="tr-it" data-pg="${p.id}" data-s="${esc((p.name + ' ' + g).toLowerCase())}"><span class="tr-ic">📈</span><span class="grow"><b>${esc(p.name)}</b><small>${esc(PROG.describe(k, p.rule))}${p._dup ? ` · ${p._dup} copie identiche` : ''}</small></span>${p.scope === 'base' ? '<span class="tag">di base</span>' : ''}</button>`).join('')}</div></div>`).join('') : '<p class="note">Nessuna progressione salvata.</p>') + `<div class="tr-row"><button type="button" class="btn" data-pn="${k}">+ Nuova</button><select data-pp="${k}" style="max-width:340px;min-height:44px"><option value="">Parti da un modello…</option>${PROG.PRESETS[k].map((x, i) => `<option value="${i}">${esc(x.name)}</option>`).join('')}</select></div>`; };
  const totN = PROG.dedup(L).length, perK = Object.keys(PROG.KINDS).map(k => PROG.KINDS[k] + ' ' + PROG.dedup(L.filter(p => p.kind === k)).length).join(' · ');
  $('trBody').innerHTML = `<p class="note" style="margin-top:0">Le progressioni salvate qui le scegli quando crei una scheda, un piano alimentare o un protocollo di integrazione: le settimane si calcolano da sole e poi le ritocchi. Nei piani c'è anche il tasto «Inserisci progressione».</p>
    <p class="note" style="margin:0 0 8px"><b style="font-size:16px">${totN}</b> progressioni in totale <span class="tag">${esc(perK)}</span></p>
    <div class="tr-row"><input id="pgQ" type="text" placeholder="Cerca una progressione, es. leg curl, reverse" style="flex:1;min-height:44px">${dupN ? `<button type="button" class="chip" data-pdup>Rimuovi ${dupN} doppion${dupN === 1 ? 'e' : 'i'}</button>` : ''}</div>` + (window.COMBO ? COMBO.section() : '') + Object.keys(PROG.KINDS).map(sec).join('');
  $('trBody').querySelector('#pgQ').oninput = e => { const q = e.target.value.trim().toLowerCase(); $('trBody').querySelectorAll('[data-pg]').forEach(b => { b.style.display = !q || (b.dataset.s || '').includes(q) ? '' : 'none'; }); $('trBody').querySelectorAll('.pgGrp').forEach(g => { g.style.display = [...g.querySelectorAll('[data-pg]')].some(b => b.style.display !== 'none') ? '' : 'none'; }); };
  $('trBody').onclick = async e => {
    if (window.COMBO && await COMBO.onClick(e, drawProg)) return;
    if (e.target.closest('[data-pdup]')) { const r = await PROG.cleanDupes(); toast(r.removed ? `Rimossi ${r.removed} doppioni${r.kept ? `, ${r.kept} tenuti perché usati in una scheda` : ''}` : 'Nessun doppione rimovibile'); drawProg(); return; }
    const b = e.target.closest('[data-pg],[data-pn]'); if (!b) return;
    if (b.dataset.pg) { const p = PROG.byId(b.dataset.pg); if (p) { await PROG.editor(p.kind, p); drawProg(); } return; }
    await PROG.editor(b.dataset.pn, null); drawProg();
  };
  $('trBody').onchange = async e => { const s = e.target.closest('[data-pp]'); if (!s || s.value === '') return; const k = s.dataset.pp, ps = PROG.PRESETS[k][+s.value]; s.value = ''; await PROG.editor(k, { kind: k, name: ps.name, rule: JSON.parse(JSON.stringify(ps.rule)) }); drawProg(); };
}
function drawGroups() {
  /* Due tipi di gruppo: "visibili ai clienti" (community, i membri vedono di farne parte) e "categorie organizzative" (solo il coach le vede). */
  const hasVis = GR.some(g => 'visible' in g), vis = g => !!g.visible;
  const item = g => `<div style="margin:6px 0"><button type="button" class="tr-it" data-g="${g.id}"><span class="tr-ic">${vis(g) ? '👥' : '🔒'}</span><span class="grow"><b>${esc(g.name)}</b><small>${membersDeep(g.id).length} clienti${kids(g.id).length ? ' · ' + kids(g.id).length + ' sottogruppi' : ''}${hasVis ? (vis(g) ? ' · visibile ai clienti' : ' · solo tu') : ''}</small></span></button>${kids(g.id).length ? `<div class="tr-tree">${tree(g.id)}</div>` : ''}</div>`;
  const tree = pid => kids(pid).map(item).join('');
  const top = kids(null), V = top.filter(vis), P = top.filter(g => !vis(g));
  const sec = (t, d, L) => `<h3 style="margin:18px 0 2px;font-size:16px">${t}</h3><p class="note" style="margin:0 0 6px">${d}</p>${L.map(item).join('') || '<p class="note">Nessuno.</p>'}`;
  $('trBody').innerHTML = `<div class="tr-top"><span class="grow note">Organizza i clienti in gruppi e sottogruppi. Una scheda assegnata a un gruppo arriva a tutti i suoi clienti, sottogruppi compresi.</span><button type="button" class="btn" id="trGN">+ Nuovo gruppo</button></div>${!top.length ? '<p class="note">Nessun gruppo.</p>' : hasVis ? sec('👥 Gruppi visibili ai clienti', 'I membri vedono di farne parte (per esempio nella community).', V) + sec('🔒 Categorie organizzative · solo tu', 'I clienti non le vedono mai e non sanno di farne parte. Servono a te per filtrare, assegnare schede e questionari.', P) : tree(null)}`;
  $('trGN').onclick = () => grEditor(null);
  $('trBody').onclick = e => { const b = e.target.closest('[data-g]'); if (b) grEditor(GR.find(g => g.id === +b.dataset.g)); };
}
function grEditor(g) {
  const mem = new Set(g ? GM.filter(m => m.group_id === g.id).map(m => m.client_id) : []);
  const desc = id => { const s = [id]; kids(id).forEach(k => s.push(...desc(k.id))); return s; };
  const ban = g ? desc(g.id) : [];
  const o = overlay(`<h2>${g ? 'Gruppo' : 'Nuovo gruppo'}</h2><label>Nome</label><input type="text" id="gN" value="${esc(g ? g.name : '')}">
    <label>Dentro al gruppo (per farlo diventare sottogruppo)</label><select id="gP"><option value="">Nessuno: gruppo principale</option>${GR.filter(x => !ban.includes(x.id)).map(x => `<option value="${x.id}" ${g && g.parent_id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
    ${GR.some(x => 'visible' in x) ? `<label class="ck" style="display:flex;gap:8px;align-items:flex-start;margin:12px 0 4px"><input type="checkbox" id="gV" ${g && g.visible ? 'checked' : ''} style="margin-top:3px"><span><b>Visibile ai clienti</b><br><small class="note">Spuntato: i membri vedono di far parte del gruppo (per esempio nella community). Non spuntato: è una tua categoria organizzativa, i clienti non la vedono mai.</small></span></label>` : ''}
    <label>Clienti</label><div class="tr-alt" id="gM">${CL.map(c => `<button type="button" data-c="${c.id}" class="${mem.has(c.id) ? 'on' : ''}">${esc(c.name || 'Senza nome')}</button>`).join('') || '<span class="note">Nessun cliente ancora.</span>'}</div>
    <div class="tr-ft">${g ? '<button type="button" class="chip" id="gD" style="color:var(--tx-err,#c62828)">Elimina gruppo</button><span style="flex:1"></span>' : ''}<button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="gS">Salva</button></div>`);
  o.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) return o.remove();
    const c = e.target.closest('[data-c]'); if (c) { mem.has(c.dataset.c) ? mem.delete(c.dataset.c) : mem.add(c.dataset.c); c.classList.toggle('on'); return; }
    if (e.target.id === 'gD') { if (!confirm('Eliminare il gruppo e i suoi sottogruppi? I clienti restano.')) return; await q(sb.from('client_groups').delete().eq('id', g.id)); await loadPro(); o.remove(); draw(); return; }
    if (e.target.id === 'gS') {
      const name = o.querySelector('#gN').value.trim(); if (!name) return toast('Serve il nome');
      const parent_id = +o.querySelector('#gP').value || null, vEl = o.querySelector('#gV');
      const row = Object.assign({ name, parent_id }, vEl ? { visible: vEl.checked } : {});
      try {
        const d = g ? await q(sb.from('client_groups').update(row).eq('id', g.id).select().single()) : await q(sb.from('client_groups').insert(Object.assign({ pro_id: me.id }, row)).select().single());
        await q(sb.from('group_members').delete().eq('group_id', d.id));
        if (mem.size) await q(sb.from('group_members').insert([...mem].map(client_id => ({ group_id: d.id, client_id }))));
        await loadPro(); o.remove(); toast('Gruppo salvato'); draw();
      } catch (x) { toast('Non salvato: ' + (x.message || x)); }
    }
  });
}

/* ---- schede ---- */
const gPath = g => { const n = [g.name]; let p = g.parent_id, k = 0; while (p && k++ < 9) { const x = GR.find(y => y.id === p); if (!x) break; n.unshift(x.name); p = x.parent_id; } return n.join(' › '); };
const reloadWK = async onlyIds => {
  const ids = onlyIds !== undefined ? onlyIds : trOnlyIds;
  if (!selClient || selClient === '*' || selClient.startsWith('g:')) { WK = []; return; }
  const sel = sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle,src').eq('client_id' /* AS: colonne esplicite */, selClient).eq('pro_id', me.id);
  const c = selClient, rows = await q((ids && ids.length ? sel.in('id', ids) : sel).order('pos').order('created_at'), 20000);
  if (selClient !== c) return; // risposta arrivata dopo aver cambiato cliente
  WK = rows; wkErr = ''; if (wkBusy === c) wkBusy = ''; exNeed(WK);
};
let trOnlyIds = null; /* r295pf: aprendo un programma da «Tutti i programmi» o Cerca si caricano solo le sue schede, senza bloccare su clienti con 100+ schede */
const cycDone = async (cid, ids) => {
  selClient = cid; tab = 'plans';
  trOnlyIds = ids && ids.length ? ids.map(Number).filter(Boolean) : null;
  try { await reloadWK(trOnlyIds); } catch (x) { toast('Non riuscito: ' + (x.message || x)); }
  draw(); if (trOnlyIds && trOnlyIds.length) trFocus(trOnlyIds);
};
// dall'elenco «Tutti i clienti»: apre e mostra proprio il programma toccato (anche se è una bozza o è già concluso)
function trFocus(ids) {
  if (!window.CYC || !CYC.groups) return; const g = CYC.groups(WK).flatMap(m => m.mesos).find(x => x.W.some(w => ids.includes(w.id))); if (!g) return;
  const st = CYC.tree.st || (CYC.tree.st = {}); st['m' + g.key] = true; drawPlans();
  const el = [...document.querySelectorAll('#trTree details.cyM')].find(d => d.dataset.st === 'm' + g.key); if (el) { el.open = true; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.add('psFlash'); setTimeout(() => el.classList.remove('psFlash'), 1600); }
}
// schede dell'intero programma (macrociclo con tutti i suoi mesocicli, o il mesociclo da solo) che contiene la scheda id:
// all'invio restano attive, gli altri programmi del cliente possono passare in archivio (planmsg.js)
function progIdsOf(id) {
  if (!window.CYC || !CYC.groups) return [id];
  for (const m of CYC.groups(WK)) for (const g of m.mesos) if (g.W.some(w => w.id === id)) return (m.id ? m.mesos : [g]).flatMap(x => x.W.map(w => w.id));
  return [id];
}
// invio dall'interno di una scheda o della vista completa: se il programma è in bozza/approvato lo rende visibile, poi messaggio unico
async function sendWkProg(id, saveFirst, onDone) {
  const cur = WK.find(x => x.id === id); if (!cur) return toast('Salva prima la scheda');
  const cid = cur.client_id, cname = (CL.find(c => c.id === cid) || {}).name || '', ids = progIdsOf(id), PS = window.PSTATE;
  const save = async () => { if (saveFirst) await saveFirst();
    if (PS) { const g = CYC.groups(WK).flatMap(m => m.mesos).filter(g => g.W.some(w => ids.includes(w.id))).flatMap(g => g.W.map(w => WK.find(x => x.id === w.id) || w));
      WK.filter(x => ids.includes(x.id) && !g.some(y => y.id === x.id)).forEach(x => g.push(x)); /* r200: tutte le schede del programma, anche se il salvataggio le ha separate nei gruppi */
      const H = g.filter(PS.hidden); if (H.length) await PS.setWk(H, 'ok', true); } };
  if (!window.PLANMSG || !PLANMSG.compose) { if (!confirm('Inviare il programma al cliente?')) return; await save(); toast('Inviato al cliente'); }
  else if (!(await PLANMSG.compose({ cid, cname, kinds: ['wk'], wkIds: ids, save }))) return;
  await reloadWK(); trPC = null; dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'workout' } })); if (onDone) onDone();
}
// Bozze e Approvati (pstate.js): approva, rimetti in bozza, invia al cliente con il messaggio unico (planmsg.js)
async function trPState(g, a, btn) {
  const PS = window.PSTATE; if (!PS) return; const cid = g.W[0] && g.W[0].client_id, cname = (CL.find(c => c.id === cid) || {}).name || '';
  const after = async () => { await reloadWK(); trPC = null; drawPlans(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: cid, kind: 'workout' } })); };
  try {
    if (a === 'sched') { // invio programmato (plansched.js): questo programma o mesociclo parte da solo alla data scelta
      const title = (g.cyc && g.cyc.macro && g.cyc.meso && g.cyc.meso.name) || (window.PNAME && PNAME.wk(g.W, { def: false })) || (trProg(g) || {}).name || 'Programma di allenamento';
      return void await PLANSCHED.dialog({ cid, cname, kind: 'wk', workout_ids: g.W.map(w => w.id), title, start: g.start, message: 'Ciao {nome}, ecco il nuovo programma di allenamento: lo trovi in Allenamento.' });
    }
    if (a === 'send') {
      const save = () => PS.setWk(g.W, 'ok', true);
      if (window.PLANMSG && PLANMSG.compose) { const okSent = await PLANMSG.compose({ cid, cname, kinds: ['wk'], wkIds: g.W[0] ? progIdsOf(g.W[0].id) : [], save }); if (okSent) { toast('Inviato: ' + (cname ? cname.split(' ')[0] + ' lo vede' : 'il cliente lo vede') + ' in Allenamento'); await after(); } return; }
      if (!confirm('Inviare il programma al cliente? Lo vede subito in Allenamento.')) return;
      await save(); toast('Inviato al cliente'); return after();
    }
    if (btn) btn.disabled = true;
    await PS.setWk(g.W, a === 'ok' ? 'ok' : 'draft', false);
    toast(a === 'ok' ? 'Approvato: il cliente lo vede quando lo invii' : 'Rimesso in bozza'); await after();
  } catch (x) { if (btn) btn.disabled = false; toast('Non salvato: ' + (x.message || x)); }
}
addEventListener('dc-plan-schedule', () => { const t = $('trTree'); if (t && tab === 'plans' && t.offsetParent) drawPlans(); });
function drawCyc() {
  if (!window.CYC) { $('trBody').innerHTML = '<p class="note">Periodizzazione non disponibile.</p>'; return; }
  CYC.lib($('trBody'), { CL, client: selClient && selClient !== '*' && !selClient.startsWith('g:') ? selClient : '', done: cycDone });
}
// tutti i programmi di tutti i clienti, raggruppabili per data, cliente o categoria (web/plancat.js); tocco = schede del cliente
function drawAll() {
  if (!window.PCAT) { tab = 'plans'; return drawPlans(); }
  PCAT.wkList($('trBody'), { CL, open: (cid, ids) => cycDone(cid, ids) });
}
// programmi del cliente scelto (stessa chiave di PCAT: cliente|inizio|settimane), per nome e categoria nell'albero
let trPC = null, trQ0 = ''; // trQ0: testo scritto nella ricerca delle schede di un cliente, passa all'elenco di tutti i clienti
const trProgs = () => { if (!window.PCAT) return []; if (!trPC || trPC.WK !== WK) trPC = { WK, P: PCAT.programs(WK, CL) }; return trPC.P; };
// nome generale del programma (pname.js): lo scrive il coach, vale per tutte le schede del programma, il cliente lo vede come titolo
function renameProg(rows, done) {
  if (!window.PNAME || !rows || !rows.length) return;
  const cur = PNAME.wk(rows), cid = rows[0].client_id;
  const o = overlay(`<h2>Nome del programma</h2><p class="note">Vale per tutte le ${rows.length === 1 ? 'schede' : rows.length + ' schede'} del programma (stesso inizio e stessi microcicli). È il titolo che vede ${esc(clName(cid).split(' ')[0])} in Allenamento, nella notifica e nel messaggio di invio.</p>
    <input type="text" id="pnI" value="${esc(PNAME.wk(rows, { def: false }))}" placeholder="es. Forza · Blocco 1" maxlength="200"><p class="note" id="pnW" hidden style="color:var(--tx-err,#c62828)"></p>
    <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="pnS">Salva nome</button></div>`);
  const i = o.querySelector('#pnI'); PNAME.watch(i, o.querySelector('#pnW'), cid, CL); setTimeout(() => { i.focus(); i.select(); }, 30);
  const save = async () => { const v = i.value.trim(); if (!v) return toast('Scrivi il nome del programma'); const b = o.querySelector('#pnS'); b.disabled = true;
    try { const live = rows.map(r => WK.find(x => x.id === r.id) || r); const n = await PNAME.setWk(sb, live, v); trPC = null; o.remove(); toast(n ? `Nome del programma salvato su ${live.length} ${live.length === 1 ? 'scheda' : 'schede'}` : 'Il nome era già questo'); if (done) done(v); }
    catch (x) { b.disabled = false; toast('Nome non salvato: ' + (x.message || x)); } };
  o.addEventListener('click', e => { if (e.target.closest('[data-x]')) o.remove(); if (e.target.id === 'pnS') save(); });
  i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
}
const trProg = g => { const w0 = g && g.W && g.W[0]; if (!w0) return null; const k = w0.client_id + '|' + (w0.start_date || '') + '|' + (w0.weeks == null ? '' : w0.weeks); return trProgs().find(p => p.key === k) || null; };
function drawPlans() {
  const opt = `${window.PCAT ? `<option value="*" ${selClient === '*' ? 'selected' : ''}>Tutti i clienti</option>` : ''}<optgroup label="Clienti">${CL.map(c => `<option value="${c.id}" ${selClient === c.id ? 'selected' : ''}>${esc(c.name || 'Senza nome')}</option>`).join('')}</optgroup>${GR.length ? `<optgroup label="Gruppi (la scheda va a tutti)">${GR.map(g => `<option value="g:${g.id}" ${selClient === 'g:' + g.id ? 'selected' : ''}>👥 ${esc(gPath(g))} (${membersDeep(g.id).length})</option>`).join('')}</optgroup>` : ''}`;
  const view = { pro: true, compact: true, partial: !!(trOnlyIds && trOnlyIds.length), who: clName(selClient), full: true, ren: !!window.PNAME, exName: exNm, pname: g => (trProg(g) || {}).name, chip: g => { const P = trProg(g); return P && window.PCAT ? PCAT.chip('wk', P.key, P.info, true) : ''; } };
  const isG = selClient.startsWith('g:'), isAll = selClient === '*' && !!window.PCAT;
  $('trBody').innerHTML = `<div class="tr-top"><select id="trC" style="max-width:320px">${opt}</select><span class="grow"></span><button type="button" class="btn ghost" id="trWM" ${selClient && selClient !== '*' && !selClient.startsWith('g:') ? '' : 'disabled'} title="Struttura completa: mesocicli e microcicli per settimane o mesi">Importa un macrociclo</button><button type="button" class="btn ghost" id="trWA">Assegna un programma</button><button type="button" class="btn" id="trWN" ${selClient && !isAll ? '' : 'disabled'}>+ Nuova scheda</button></div>
  ${!isAll && window.PCAT ? '<div class="pcBar"><input id="trQ" type="search" class="pcQ" placeholder="Cerca un programma tra tutti i clienti: nome, cognome, parola del programma o categoria" autocomplete="off" aria-label="Cerca un programma" value="' + esc(sessionStorage.getItem('trQKeep') || '') + '"></div>' : ''}
  ${isAll ? '<div id="trAll"></div>' : !CL.length ? '<p class="note">Nessun cliente ancora: invia il tuo link invito da Messaggi.</p>' : isG ? '<p class="note">Crea una scheda: verrà copiata a ogni cliente del gruppo e dei suoi sottogruppi, poi puoi personalizzarla cliente per cliente.</p>' :
  `${trOnlyIds && trOnlyIds.length ? `<div class="c ice" id="trOnlyBar" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;margin-bottom:10px"><span>Stai vedendo solo questo programma (<b>${WK.length}</b> ${WK.length === 1 ? 'scheda' : 'schede'}).</span><button type="button" class="chip" id="trShowAll">Mostra tutti i programmi di ${esc(clName(selClient))}</button></div>` : ''}<div id="trTree">${(window.CYC && CYC.tree(WK, view)) || (wkBusy === selClient ? '<p class="note">Carico le schede…</p>' : wkErr === selClient ? '<p class="note">Schede non caricate: controlla la connessione.</p><button type="button" class="btn ghost" id="trRetry">Riprova</button>' : '<p class="note">Nessuna scheda per questo cliente.</p>')}</div>`}`;
  if (window.PLANTAB && $('trTree')) PLANTAB.sw($('trTree'), { kind: 'wk', cid: selClient, name: clName(selClient), ids: trOnlyIds && trOnlyIds.length ? trOnlyIds.map(Number) : null, ver: WK.map(w => w.id + ':' + (w.updated_at || '') + (w.archived ? 'a' : '') + ((w.cycle || {}).st || '')).join() }); // «Elenco | Tabella» (plantab.js)
  if (isAll) { const a = $('trAll'); if (trQ0) a._pcFocus = 1; PCAT.wkList(a, { CL, noClient: true, q: trQ0, open: (cid, ids) => { trQ0 = ''; cycDone(cid, ids); } }); trQ0 = ''; }
  const rt = $('trRetry'); if (rt) rt.onclick = () => window.trainOpen(selClient);
  const sa = $('trShowAll'); if (sa) sa.onclick = async () => {
    sa.disabled = true; sa.textContent = 'Carico tutti i programmi…';
    try { sessionStorage.removeItem('trQKeep'); } catch (e) {}
    try {
      await reloadWK(null);
      trOnlyIds = null; trPC = null;
    } catch (x) {
      try { await reloadWK(null); trOnlyIds = null; trPC = null; }
      catch (x2) { toast('Non riuscito: ' + (x2.message || x2)); }
    }
    drawPlans();
  };
  const tq = $('trQ'); if (tq) tq.oninput = () => { try { sessionStorage.setItem('trQKeep', tq.value); } catch (e) {} if (!tq.value.trim()) return; trOnlyIds = null; trQ0 = tq.value; selClient = '*'; WK = []; drawPlans(); };
  $('trC').onchange = async e => { trOnlyIds = null; const c = selClient = e.target.value; WK = []; try { await reloadWK(null); } catch (x) { if (selClient === c) wkErr = c; } drawPlans(); };
  $('trWN').onclick = () => wEditor(null);
  $('trWA').onclick = () => window.PLANS ? PLANS.assignWk(selClient.startsWith('g:') || selClient === '*' ? '' : selClient, async ids => { if (!selClient.startsWith('g:') && ids.includes(selClient)) { trOnlyIds = null; await reloadWK(null); drawPlans(); } }) : toast('Modelli non disponibili');
  $('trBody').onclick = null;
  $('trWM').onclick = () => window.CYC && CYC.pickStruct({ CL, client: selClient, done: cycDone });
  const tr = $('trTree'); if (tr && window.PCAT) PCAT.bind(tr, () => drawPlans(), (kind, ref) => ((trProgs().find(p => p.key === ref)) || {}).info || {});
  if (tr && window.CYC) CYC.bindTree(tr, () => WK, { pro: true, view, rerender: () => drawPlans(),
    open: (w, k) => wEditor(w, null, k),
    full: (g, k) => progView(g.key, k),
    ren: g => renameProg(g.W, () => drawPlans()),
    send: g => window.PLANSYNC && PLANSYNC.assignWorkout(g, { reload: async () => { await reloadWK(); drawPlans(); } }),
    add: g => window.MCP ? MCP.addDialog({ overlay, toast, EX, exName: exNm, g, k: null, open: (draft, k) => wEditor(null, draft, k) }) : wEditor(null, { name: 'Allenamento ' + String.fromCharCode(65 + g.W.length), note: '', items: [], weeks: g.weeks, start_date: g.start, pos: ((g.W[g.W.length - 1] || {}).pos || 0) + 1, cycle: g.cyc ? (window.WARM ? WARM.forNew(g.cyc, g.W.length) : { ...g.cyc, ses: g.W.length }) : null, ...(window.PSTATE && g.W.every(w => PSTATE.hidden(w)) ? { archived: true } : {}) }),
    pstate: (g, a, btn) => trPState(g, a, btn),
    reload: async () => { await reloadWK(); drawPlans(); } });
}
/* ===== Vista completa del programma (Davide 15/12): tutti gli allenamenti di un microciclo affiancati,
   frecce e schede per passare da un microciclo all'altro (anche tra mesocicli dello stesso macrociclo),
   vista "per allenamento" con tutti i microcicli in colonna. Si modifica tutto da qui: serie × ripetizioni
   @kg %1RM RPE del microciclo, esercizio (sostituisci), progressione, ordine, aggiungi/togli, e "Apri"
   porta all'editor completo della scheda su quel microciclo. Salvataggio automatico come le impostazioni
   del profilo (prefs.autosave), altrimenti pulsante Salva. Annulla/Ripeti locali + storico globale (GHIST). */
const pgvFmt = x => `${x.sets}x${x.reps}${x.load !== '' && x.load != null ? ' @' + x.load : ''}${x.pct !== '' && x.pct != null ? ' ' + x.pct + '%' : ''}${x.rpe !== '' && x.rpe != null ? ' R' + x.rpe : ''}`;
const pgvParse = v => { v = String(v); const pc = v.match(/([\d.,]+)\s*%/); v = v.replace(/[\d.,]+\s*%/, ' '); const m = v.match(/(\d+)\s*[x×]\s*([\d\-–]+)(?:\s*@\s*([\d.,]+))?(?:\s*R(?:PE)?\s*([\d.,]+))?/i); return m ? { sets: +m[1], reps: m[2], load: m[3] ? +m[3].replace(',', '.') : '', rpe: m[4] ? +m[4].replace(',', '.') : '', pct: pc ? +pc[1].replace(',', '.') : '' } : null; };
// stessi criteri di calc() nell'editor della scheda: tiene i microcicli scritti a mano e quelli della periodizzazione
const pgvCalc = (nW, i, keep) => { const rule = i.prog ? (PROG.byId(i.prog) || {}).rule : null; if (!keep && !i.prog && Array.isArray(i.weeks) && i.weeks.some(x => x && x.cy)) keep = true; const fresh = PROG.applyEx(i, rule || {}, nW); if (keep && Array.isArray(i.weeks)) i.weeks = fresh.map((x, k) => i.weeks[k] && (i.weeks[k].man || (keep === true && i.weeks[k].cy)) ? i.weeks[k] : x); else i.weeks = fresh; };
function progView(gkey, k0, foc) { // foc {w, ex}: allenamento ed esercizio da mostrare arrivando da una notifica (r375)
  if (!window.CYC) return toast('Vista non disponibile');
  if (!document.getElementById('pgvCss')) { const st = document.createElement('style'); st.id = 'pgvCss'; st.textContent = `
.tr-ov.pgvOv{padding:0;align-items:stretch}
.pgvOv>.tr-bx{max-width:none;width:100%;max-height:none;height:100%;border-radius:0;padding:0 0 calc(var(--sab,0px) + 16px);display:flex;flex-direction:column;overflow:hidden}
.pgvH{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 12px 8px;display:flex;flex-direction:column;gap:7px}
.pgvT{display:flex;align-items:center;gap:6px}.pgvTt{margin:0;font-size:18px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pgvT button,.pgvNv button,.pgvMd button,.pgvLt button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:36px;min-width:36px;padding:4px 11px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
.pgvT button:disabled{opacity:.45}.pgvT .pgvSv{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}.pgvT .pgvSnd{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu);white-space:nowrap}
@media (max-width:420px){.pgvT .pgvSnd span{display:none}}
.pgvSt{font-size:12px;color:var(--mut,#666);white-space:nowrap}
.pgvNv{display:flex;align-items:center;gap:8px}.pgvNv .g{flex:1;min-width:0;text-align:center}.pgvNv .g b{display:block;font-size:16px}.pgvNv .g small{display:block;color:var(--mut,#666);font-size:12px}
.pgvNv button{font-size:20px;min-width:44px;min-height:44px}
.pgvMk{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.pgvMk::-webkit-scrollbar{display:none}
.pgvMk button{flex:0 0 auto;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:34px;padding:3px 11px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.pgvMk button.on,.pgvMd button.on,.pgvLt button.on{background:var(--blu);color:var(--tx-onacc,#fff);border-color:var(--blu)}
.pgvMk button.de{border-style:dashed}.pgvMk .sep{flex:0 0 auto;align-self:center;font-size:11px;color:var(--mut,#666);font-weight:700;padding:0 2px}
.pgvMd,.pgvLt{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.pgvB{flex:1;overflow:auto;-webkit-overflow-scrolling:touch}
.pgvCols{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px;padding:12px;align-items:start}
.pgvCol{border:1px solid var(--line);border-radius:16px;background:var(--bg);box-shadow:0 2px 10px rgba(0,0,0,.06);overflow:hidden}
.pgvCh{display:flex;align-items:center;gap:8px;padding:10px 12px;background:var(--ice,#eef5ff)}
.pgvCh .lt{width:30px;height:30px;border-radius:9px;background:var(--bg);display:inline-flex;align-items:center;justify-content:center;font-weight:800;color:var(--blu);flex:0 0 auto}
.pgvCh b{flex:1;min-width:0;font-size:15px;line-height:1.2}
.pgvCh button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:34px;padding:3px 10px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap}
.pgvWu{font-size:12px;color:var(--mut,#666);padding:6px 12px 0}
.pgvR{display:grid;grid-template-columns:44px 1fr 112px 30px;gap:8px;align-items:center;padding:8px 10px;border-top:1px solid var(--line)}
.pgvR:first-of-type{border-top:0}
.pgvR .tr-th,.pgvR img.tr-th{width:44px;height:44px;border-radius:10px;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;background:var(--ice,#eef5ff)}
.pgvR .th{border:0;background:none;padding:0;cursor:pointer;width:44px;height:44px;position:relative;overflow:hidden;border-radius:10px}
.pgvR .nm{border:0;background:none;padding:0;color:inherit;font:inherit;font-weight:700;font-size:14px;text-align:left;cursor:pointer;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pgvR small{display:block;font-size:11.5px;color:var(--mut,#666);margin-top:2px}
.pgvR .pgvNo{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pgvR input{width:100%;box-sizing:border-box;min-height:40px;border:1.5px solid var(--line);border-radius:10px;padding:6px 8px;font-size:15px;background:var(--bg);color:inherit;text-align:center;font-family:inherit}
.pgvR input.de{border-style:dashed;background:var(--ice,#eef5ff)}
.pgvR .mo{border:0;background:none;font-size:18px;cursor:pointer;color:inherit;min-height:36px}
.pgvR.foc{background:var(--ice,#eef5ff);box-shadow:inset 4px 0 0 var(--blu)}.pgvR .pgvTh{display:inline-flex;align-items:center;gap:4px;border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:32px;padding:3px 10px;margin-top:5px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.pgvR .pgvTh .tr-nb{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:99px;background:var(--blu);color:#fff;font-size:11.5px;font-weight:900}
.pgvA{display:flex;gap:6px;flex-wrap:wrap;padding:0 10px 9px 62px}
.pgvA button{border:1.5px solid var(--line);background:var(--bg);color:inherit;border-radius:99px;min-height:32px;padding:3px 10px;font:inherit;font-size:12.5px;cursor:pointer}
.pgvA .rm{color:var(--tx-err,#c62828)}
.pgvAdd{display:flex;gap:6px;padding:8px 10px 10px;border-top:1px solid var(--line)}
.pgvAdd button{flex:1;border:1.5px dashed var(--line);background:var(--bg);color:var(--blu);border-radius:12px;min-height:38px;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.pgvTb{padding:12px;overflow:auto}
.pgvTb table{border-collapse:separate;border-spacing:0;min-width:100%}
.pgvTb th,.pgvTb td{padding:5px;border-bottom:1px solid var(--line);font-size:13px;text-align:center;white-space:nowrap}
.pgvTb th:first-child,.pgvTb td:first-child{position:sticky;left:0;background:var(--bg);text-align:left;z-index:1;max-width:150px;white-space:normal}
.pgvTb th.now{color:var(--blu)}.pgvTb th.de,.pgvTb td.de input{background:var(--ice,#eef5ff)}
.pgvTb input{width:104px;min-height:38px;border:1.5px solid var(--line);border-radius:9px;padding:4px 6px;font-size:14px;text-align:center;background:var(--bg);color:inherit;font-family:inherit}
@media (max-width:700px){
/* r164 Davide smartphone: scroll unico, testata programma scorre via (resta solo toolbar Salva/Invia sottile), sedute in verticale, esercizio apribile */
.pgvOv>.tr-bx{overflow-y:auto;-webkit-overflow-scrolling:touch}
.pgvH{position:static;padding:0 10px 8px;gap:6px}
.pgvT{position:sticky;top:0;z-index:6;background:var(--bg);padding:8px 0 6px}
.pgvTt{font-size:15px;white-space:normal}
.pgvNv .g b{font-size:15px}.pgvNv button{min-width:38px;min-height:38px}
.pgvMd button{font-size:12.5px;min-height:32px;padding:3px 9px}
.pgvB{flex:none;overflow:visible}
.pgvCols{display:flex;flex-direction:column;gap:12px;padding:10px}
.pgvCol{flex:none;width:auto}
.pgvR{grid-template-columns:44px 1fr 104px 30px;gap:7px;padding:9px 8px;cursor:pointer}
.pgvR .th,.pgvR .tr-th,.pgvR img.tr-th{width:44px;height:44px}
.pgvR .nm{font-size:15px}
.pgvDet{padding:2px 10px 10px 59px;font-size:13.5px;line-height:1.55;color:inherit}
.pgvDet small{display:block;color:var(--mut,#666)}
.pgvA{padding-left:59px}
}`; document.head.appendChild(st); }
  let ids = null; // id delle schede del programma, per ritrovarlo anche se l'editor completo cambia data o durata
  const progOf = () => { const G = CYC.groups(WK); const all = G.flatMap(m => m.mesos.map(g => ({ m, g })));
    let hit = all.find(x => x.g.key === gkey) || (ids && all.find(x => x.g.W.some(w => ids.includes(w.id)))); if (!hit) return null;
    gkey = hit.g.key; ids = hit.g.W.map(w => w.id);
    const mesos = hit.m.id ? hit.m.mesos : [hit.g]; return { mc: hit.m, mesos, slots: mesos.flatMap(g => [...Array(g.weeks).keys()].map(k => ({ g, k }))) }; };
  let P = progOf(); if (!P) return toast('Programma non trovato');
  let si = Math.max(0, P.slots.findIndex(s => s.g.key === gkey && s.k === (+k0 || 0)));
  if (k0 == null) { const now = P.slots.findIndex(s => s.g.start && (() => { const n = Math.floor((new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00') - new Date(s.g.start + 'T12:00:00')) / (7 * 864e5)); return n === s.k; })()); if (now >= 0) si = now; }
  let mode = (() => { try { return localStorage.getItem('pgvMode') === 'wk' ? 'wk' : 'micro'; } catch (e) { return 'micro'; } })(); if (foc) mode = 'micro';
  let L = {}, selW = null, openR = '', U = [], R = [], tSave = 0, saving = false, err = '';
  const dirty = new Set();
  const loc = w => L[w.id] || (L[w.id] = JSON.parse(JSON.stringify(w)));
  const slot = () => P.slots[Math.min(si, P.slots.length - 1)];
  const autoOn = () => window.PLANHIST ? PLANHIST.resolveAuto(null) : false;
  const o = overlay('', () => dirty.size > 0); o.classList.add('pgvOv'); const bx = o.querySelector('.tr-bx');
  const addD = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const fD = d => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const deOf = (g, k) => { const c = g.cyc, mc = c && c.micro && c.micro[k]; return mc ? !!mc.deload : g.W.some(w => (loc(w).items || []).some(i => i.weeks && i.weeks[k] && i.weeks[k].deload)); };
  const cell = (W, i, k) => { if (!Array.isArray(i.weeks) || i.weeks.length !== Math.max(1, +W.weeks || 1)) pgvCalc(Math.max(1, +W.weeks || 1), i, true); return (+W.weeks || 1) > 1 ? (i.weeks[k] || i) : i; };
  const thumb = ex => { const th = exThumb(ex); return (window.EXLIB && EXLIB.prevHtml ? EXLIB.prevHtml(ex, 'tr-th') : '') || (th ? `<img class="tr-th" src="${esc(th)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="tr-th">🏋️</span>'); };
  const stTxt = () => err ? 'Non salvato: ' + err : saving ? 'Salvo…' : dirty.size ? (autoOn() ? 'Salvo tra poco…' : 'Modifiche da salvare') : 'Tutto salvato';
  const paintSt = () => { const s = bx.querySelector('.pgvSt'); if (s) s.textContent = stTxt(); const sv = bx.querySelector('.pgvSv'); if (sv) sv.disabled = !dirty.size || saving; const u = bx.querySelector('[data-pv=undo]'), r = bx.querySelector('[data-pv=redo]'); if (u) u.disabled = !U.length; if (r) r.disabled = !R.length; };
  const snap = () => { U.push(JSON.stringify(L)); if (U.length > 80) U.shift(); R = []; };
  const touched = id => { dirty.add(id); err = ''; paintSt(); if (autoOn()) { clearTimeout(tSave); tSave = setTimeout(() => saveAll(), 1500); } };
  async function saveAll() {
    clearTimeout(tSave); if (!dirty.size || saving) return; saving = true; paintSt();
    try {
      for (const id of [...dirty]) { const W = L[id]; const before = WK.find(x => x.id === id); if (!W || !before) { dirty.delete(id); continue; }
        W.items.forEach(i => { if (!Array.isArray(i.weeks) || i.weeks.length !== Math.max(1, +W.weeks || 1)) pgvCalc(Math.max(1, +W.weeks || 1), i, true); });
        const row = { items: clean(W.items), updated_at: new Date().toISOString() };
        const d = await q(sb.from('workouts').update(row).eq('id', id).select().single());
        WK = WK.map(x => x.id === id ? d : x); dirty.delete(id);
        if (window.GHIST) GHIST.recordRow(sb, 'workouts', id, { name: before.name, note: before.note, items: before.items, weeks: before.weeks, start_date: before.start_date }, { name: d.name, note: d.note, items: d.items, weeks: d.weeks, start_date: d.start_date }, 'Scheda «' + d.name + '» (vista programma)'); }
      dispatchEvent(new CustomEvent('dc-plan', { detail: { kind: 'workout' } }));
    } catch (x) { err = x.message || String(x); toast('Non salvato: ' + err); }
    saving = false; paintSt();
  }
  const head = () => { const s = slot(), g = s.g, d0 = g.start ? addD(g.start, s.k * 7) : '', de = deOf(g, s.k), ph = g.cyc && g.cyc.meso;
    const P0 = trProg(g), gW = g.W.map(w => WK.find(x => x.id === w.id) || w), nm = (window.PNAME && PNAME.wk(gW, { def: false })) || (P0 && P0.name) || (ph && ph.name) || (g.W.length === 1 ? g.W[0].name : 'Programma'), multi = P.mesos.length > 1;
    let mk = ''; P.slots.forEach((x, j) => { if (multi && x.k === 0) mk += `<span class="sep">${esc((x.g.cyc && x.g.cyc.meso && x.g.cyc.meso.name) || 'Meso ' + (P.mesos.indexOf(x.g) + 1))}</span>`; mk += `<button type="button" data-pvs="${j}" class="${j === si ? 'on' : ''}${deOf(x.g, x.k) ? ' de' : ''}">Micro ${x.k + 1}${deOf(x.g, x.k) ? ' ↓' : ''}</button>`; });
    return `<div class="pgvH"><div class="pgvT"><span style="flex:1"></span><button type="button" data-pv="undo" title="Annulla">↩</button><button type="button" data-pv="redo" title="Ripeti">↪</button><button type="button" class="pgvSv" data-pv="save">Salva</button>${window.PLANMSG && g.W[0] && g.W[0].client_id ? '<button type="button" class="pgvSnd" data-pv="send" title="Invia il programma al cliente con un tuo messaggio">✈️ Invia<span> al cliente</span></button>' : ''}<button type="button" data-pv="x" aria-label="Chiudi la vista completa">✕</button></div><h2 class="pgvTt" title="${esc(nm)}">${esc(nm)} · ${esc(clName(g.W[0] && g.W[0].client_id))}${window.PNAME ? ' <button type="button" data-pv="ren" title="Cambia il nome generale del programma: lo vede il cliente" aria-label="Cambia il nome del programma" style="border:0;background:none;color:inherit;cursor:pointer;font-size:.8em;padding:0 4px">✎</button>' : ''}</h2>
      <div class="pgvNv"><button type="button" data-pvd="-1" ${si ? '' : 'disabled'} aria-label="Microciclo prima">‹</button><div class="g"><b>Microciclo ${s.k + 1} di ${g.weeks}${de ? ' · scarico' : ''}</b><small>${multi && ph ? esc(ph.name) + ' · ' : ''}${d0 ? fD(d0) + ' – ' + fD(addD(d0, 6)) + ' · ' : ''}${g.W.length} ${g.W.length === 1 ? 'allenamento' : 'allenamenti'} · <span class="pgvSt"></span></small></div><button type="button" data-pvd="1" ${si < P.slots.length - 1 ? '' : 'disabled'} aria-label="Microciclo dopo">›</button></div>
      <div class="pgvMk">${mk}</div>
      <div class="pgvMd"><button type="button" data-pvm="micro" class="${mode === 'micro' ? 'on' : ''}">Allenamenti del microciclo</button><button type="button" data-pvm="wk" class="${mode === 'wk' ? 'on' : ''}">Un allenamento in tutti i microcicli</button>${window.PGPDF ? '<button type="button" data-pv="pdf" title="Scarica il programma in PDF: allenamenti, blocchi ed esercizi settimana per settimana">PDF</button>' : ''}${window.VOL ? '<button type="button" data-pv="vol" title="Volume e lavoro per gruppo muscolare: serie, tonnellaggio, %1RM, tempo sotto tensione e altro, nel tempo">📊 Volume</button>' : ''}${window.MCP ? `<span style="flex:1"></span><button type="button" data-pv="addses" title="Crea un nuovo allenamento in questo programma">+ Seduta</button>${g.weeks > 1 ? `<button type="button" data-pv="cpmc" title="Copia il microciclo ${s.k + 1} negli altri, identico o con una progressione di blocco">⧉ Copia microciclo ${s.k + 1}</button>` : ''}` : ''}</div>
      ${mode === 'micro' && g.W.length > 1 ? `<div class="pgvLt">${g.W.map((w, j) => !window.MCP || MCP.on(w, s.k) ? `<button type="button" data-pvj="${j}" title="${esc(w.name)}">${String.fromCharCode(65 + j)}</button>` : '').join('')}</div>` : ''}
      ${mode === 'wk' ? `<div class="pgvLt">${g.W.map((w, j) => `<button type="button" data-pvw="${w.id}" class="${w.id === selW ? 'on' : ''}" title="${esc(w.name)}">${(L => new RegExp('^' + L + '\\b').test(w.name) ? '' : L + ' · ')(String.fromCharCode(65 + j))}${esc(String(w.name).slice(0, 24))}</button>`).join('')}</div>` : ''}</div>`; };
  // r320: progressione di tutti i microcicli in una riga e nota dell'esercizio, senza dover aprire i dettagli
  const prLine = (W, i, k) => { const nW = +W.weeks || 1; if (nW < 2) return ''; const f = x => esc(pgvFmt(x).replace('x', '×')) + (x.deload ? ' ↓' : ''); const L0 = [...Array(nW).keys()].map(j => cell(W, i, j)); const same = new Set(L0.map(x => pgvFmt(x))).size === 1;
    return `<small class="pgvPr">${same ? 'Uguale in tutti i micro' + (new Set(L0.map(x => x.note || '')).size > 1 ? ', cambiano le indicazioni' : '') : 'Micro 1-' + nW + ': ' + L0.map((x, j) => j === k ? `<b>${f(x)}</b>` : f(x)).join(' → ')}</small>`; };
  // note e video del cliente su quell'esercizio, senza uscire dal programma (r375)
  const thChip = (W, ex) => { const n = ex && W.client_id ? noteBadge(ex, W.client_id) : ''; return n ? `<button type="button" class="pgvTh" data-th="${W.client_id}|${ex}" title="Note, video e risposte su questo esercizio">💬 Note e video${n}</button>` : ''; };
  const colsHtml = () => { const s = slot(), g = s.g, k = s.k;
    return `<div class="pgvCols">${g.W.map((w0, j) => { if (window.MCP && !MCP.on(w0, k)) return ''; const W = loc(w0), wu = window.WARM ? WARM.treeTxt(W, k) : '';
      return `<section class="pgvCol" data-pvcol="${j}"><div class="pgvCh"><span class="lt">${String.fromCharCode(65 + j)}</span><b>${esc(W.name)}</b><button type="button" data-pvopen="${W.id}" title="Apri la scheda completa su questo microciclo: note, parametri, riscaldamento, microcicli">Apri ✎</button></div>${wu ? `<div class="pgvWu">${esc(wu)}</div>` : ''}${window.VOL && VOL.chips ? VOL.chips(W, k, exById) : ''}
        ${(bh => (W.items || []).map((i, r) => { const ex = exOr(window.EXSWAP ? EXSWAP.at(i, k) : i.ex), x = cell(W, i, k), pn = i.prog ? ((PROG.byId(i.prog) || {}).name || 'Progressione') : '', key = W.id + '|' + r;
          return `${bh[r] ? BLK.headHtml(bh[r]) : ''}<div class="pgvR${foc && foc.w === W.id && (+i.ex === foc.ex || (window.EXSWAP && +EXSWAP.at(i, k) === foc.ex)) ? ' foc' : ''}"><button type="button" class="th" data-pvvid="${key}" aria-label="Video di ${esc(ex.name)}">${thumb(ex)}</button><div><button type="button" class="nm" data-pvsw="${key}" title="Tocca per sostituire l'esercizio">${r + 1}. ${esc(ex.name)}</button><small>${i.rest ? esc(i.rest) + ' s' : ''}${pn ? (i.rest ? ' · ' : '') + '📈 ' + esc(pn) : ''}${x.note && x.note !== 'Scarico' ? ' · ' + esc(x.note) : ''}</small>${prLine(W, i, k)}${i.note && i.note !== x.note ? `<small class="pgvNo">${esc(i.note)}</small>` : ''}${thChip(W, window.EXSWAP ? EXSWAP.at(i, k) : i.ex)}</div><input data-pvc="${key}|${k}" class="${x.deload ? 'de' : ''}" value="${esc(pgvFmt(x))}" aria-label="${esc(ex.name)}: serie x ripetizioni del microciclo ${k + 1}"><button type="button" class="mo" data-pvmo="${key}" aria-label="Altre azioni" aria-expanded="${openR === key}">⋯</button></div>
          ${openR === key ? `<div class="pgvDet"><b>${esc(pgvFmt(x))}</b>${i.rest ? ' · recupero ' + esc(i.rest) + ' s' : ''}${pn ? ' · 📈 ' + esc(pn) : ''}${i.tempo ? ' · tempo ' + esc(i.tempo) : ''}${x.note ? `<small>Nota: ${esc(x.note)}</small>` : ''}${i.note && i.note !== x.note ? `<small>${esc(i.note)}</small>` : ''}<small>Tocca la foto per il video, ⋯ per progressione/sostituisci/sposta/togli.</small></div><div class="pgvA"><button type="button" data-pvpg="${key}">📈 ${pn ? esc(pn) : 'Progressione'}</button><button type="button" data-pvsw="${key}">⇄ Sostituisci</button><button type="button" data-pvmv="${key}|-1" ${r ? '' : 'disabled'}>↑</button><button type="button" data-pvmv="${key}|1" ${r < W.items.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="rm" data-pvrm="${key}">× Togli</button></div>` : ''}`; }).join('') || '<p class="note" style="padding:10px 12px">Nessun esercizio ancora.</p>')(window.BLK ? BLK.heads(W.items) : [])}
        <div class="pgvAdd"><button type="button" data-pvadd="${W.id}">+ Esercizio</button></div></section>`; }).join('')}</div>`; };
  const tblHtml = () => { const g = slot().g; if (!selW || !g.W.some(w => w.id === selW)) selW = (g.W[0] || {}).id; const w0 = g.W.find(w => w.id === selW); if (!w0) return ''; const W = loc(w0), nW = Math.max(1, +W.weeks || 1), cur = slot().k;
    return `<div class="pgvTb"><div class="pgvCh" style="border-radius:14px;margin-bottom:8px"><b>${esc(W.name)}</b><button type="button" data-pvopen="${W.id}">Apri ✎</button></div><table><tr><th>Esercizio</th>${[...Array(nW).keys()].map(k => `<th class="${k === cur ? 'now' : ''}${deOf(g, k) ? ' de' : ''}">Micro ${k + 1}${deOf(g, k) ? ' ↓' : ''}</th>`).join('')}</tr>
      ${(W.items || []).map((i, r) => { const ex = exOr(i.ex), dl = window.EXSWAP ? EXSWAP.diffList(i) : []; cell(W, i, 0); const h = window.BLK && BLK.heads(W.items)[r]; return `${h && h.b ? `<tr class="blkRow"><td colspan="${nW + 1}">${esc(h.b.n)} · ${BLK.nEx(h.n)}</td></tr>` : ''}<tr><td><button type="button" class="nm" data-pvsw="${W.id}|${r}" style="border:0;background:none;padding:0;color:inherit;font:inherit;font-weight:700;text-align:left;cursor:pointer">${r + 1}. ${esc(ex.name)}</button>${dl.length ? `<br><small class="exswT">${dl.map(j => '⇄ micro ' + (j + 1) + ': ' + esc((exById(i.exw[j]) || {}).name || '?')).join('<br>')}</small>` : ''}</td>${[...Array(nW).keys()].map(k => { const x = nW > 1 ? (i.weeks[k] || i) : i; return `<td class="${x.deload ? 'de' : ''}"><input data-pvc="${W.id}|${r}|${k}" value="${esc(pgvFmt(x))}" aria-label="${esc(ex.name)} microciclo ${k + 1}"></td>`; }).join('')}</tr>`; }).join('')}</table>
      <div class="pgvAdd" style="border:0;padding-left:0"><button type="button" data-pvadd="${W.id}">+ Esercizio</button></div><p class="note">Scrivi serie x ripetizioni @kg %1RM R rpe in una casella: vale solo per quel microciclo. Le altre caselle seguono la progressione.</p></div>`; };
  const draw = keepScroll => { const by = bx.scrollTop, b0 = bx.querySelector('.pgvB'), sx = b0 && b0.querySelector('.pgvCols') ? b0.querySelector('.pgvCols').scrollLeft : 0, sy = b0 ? b0.scrollTop : 0;
    P = progOf() || P; if (si >= P.slots.length) si = P.slots.length - 1;
    bx.innerHTML = head() + `<div class="pgvB">${mode === 'micro' ? colsHtml() : tblHtml()}</div>`; paintSt();
    const nb = bx.querySelector('.pgvB'); if (keepScroll && nb) { nb.scrollTop = sy; const c = nb.querySelector('.pgvCols'); if (c) c.scrollLeft = sx; }
    const on = bx.querySelector('.pgvMk .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); if (keepScroll) bx.scrollTop = by; /* su telefono scorre tutta la finestra: non deve tornare in cima */ };
  const itemOf = key => { const [id, r] = key.split('|').map(Number); const w0 = WK.find(x => x.id === id); if (!w0) return {}; const W = loc(w0); return { W, i: W.items[r], r, id }; };
  bx.addEventListener('change', e => { const t = e.target.closest('[data-pvc]'); if (!t) return; const [id, r, k] = t.dataset.pvc.split('|').map(Number); const { W, i } = itemOf(id + '|' + r); if (!i) return; const v = pgvParse(t.value); if (!v) { toast('Formato: 4x8-10 @80 75% R8'); return draw(true); }
    snap(); const nW = Math.max(1, +W.weeks || 1); cell(W, i, k); i.weeks[k] = { ...i.weeks[k], ...v, man: true }; if (nW === 1) { i.sets = v.sets; i.reps = v.reps; if (v.load !== '') i.load = v.load; if (v.rpe !== '') i.rpe = v.rpe; if (v.pct !== '') i.pct = v.pct; }
    touched(id); draw(true); });
  const others = (exId, skipId) => P.mesos.flatMap(g => g.W).map(loc).filter(W => W.id !== skipId && (W.items || []).some(y => +y.ex === +exId));
  o.addEventListener('click', async e => { const t = e.target;
    const th = t.closest('[data-th]'); if (th) { const [c, x] = th.dataset.th.split('|'); return thread(c, +x, o); }
    const pv = t.closest('[data-pv]'); if (pv) { const a = pv.dataset.pv;
      if (a === 'x') { if (dirty.size) { if (autoOn()) await saveAll(); else if (!(window.PLANHIST ? await PLANHIST.confirmClose() : confirm('Chiudere senza salvare?'))) return; } o.remove(); drawPlans(); return; }
      if (a === 'save') return saveAll();
      if (a === 'pdf' && window.PGPDF) { const g = slot().g, L1 = g.W.map(loc), nm = (window.PNAME && PNAME.wk(L1, { def: false })) || (g.cyc && g.cyc.meso && g.cyc.meso.name) || (L1.length === 1 ? L1[0].name : 'Programma');
        return PGPDF.open({ name: nm, client: clName(L1[0] && L1[0].client_id), start: g.start, weeks: g.weeks, W: L1, ex: exNm, title: x => window.PNAME ? PNAME.sess(x, L1) : x.name, on: (x, k) => CYC.gOn(g, x, k), lk: (x, k) => CYC.gLk(g, x, k) }).then(r => { if (r === 'file') toast('PDF scaricato'); }, x => toast('PDF non creato: ' + (x.message || x))); }
      if (a === 'vol' && window.VOL) { const s0 = slot(), cid = s0.g.W[0] && s0.g.W[0].client_id; const all = cid && window.CYC ? CYC.groups(WK.filter(w => w.client_id === cid && !w.archived)).flatMap(m => m.mesos) : P.mesos; const ms = all.slice().sort((a, b) => String(a.start || '').localeCompare(String(b.start || ''))); if (!ms.some(g => g.key === s0.g.key)) ms.push(s0.g);
        const gs = ms.map((g, j) => ({ W: g.W.map(w => L[w.id] || WK.find(x => x.id === w.id) || w), weeks: g.weeks, start: g.start, cyc: g.cyc, name: (g.cyc && g.cyc.meso && g.cyc.meso.name) || (window.PNAME && PNAME.wk(g.W, { def: false })) || 'Mesociclo ' + (j + 1) }));
        return VOL.open({ title: clName(cid), groups: gs, exById, cur: { gi: Math.max(0, ms.findIndex(g => g.key === s0.g.key)), k: s0.k }, clientId: cid }); }
      if (a === 'send') { if (dirty.size) { await saveAll(); if (dirty.size) return; } const g = slot().g; return sendWkProg(g.W[0].id, null, () => { L = {}; P = progOf() || P; if (o.isConnected) draw(true); }); }
      if (a === 'addses' && window.MCP) { if (dirty.size) { await saveAll(); if (dirty.size) return; } const g = slot().g; return MCP.addDialog({ overlay, toast, EX, exName: exNm, g: { ...g, W: g.W.map(w => WK.find(x => x.id === w.id) || w) }, k: slot().k,
        open: (draft, k) => { const n0 = WK.length; selClient = g.W[0].client_id; const b0 = new Set(document.querySelectorAll('.tr-ov')); wEditor(null, draft, k); const eo = [...document.querySelectorAll('.tr-ov')].find(x => !b0.has(x));
          if (eo) { const mo2 = new MutationObserver(() => { if (!eo.isConnected) { mo2.disconnect(); L = {}; if (WK.length > n0) { const nw = WK[WK.length - 1]; if (nw && !ids.includes(nw.id)) ids.push(nw.id); P = progOf() || P; const j = P.slots.findIndex(x => x.g.key === g.key && x.k === k); if (j >= 0) si = j; } if (o.isConnected) draw(true); } }); mo2.observe(document.body, { childList: true }); } } }); }
      if (a === 'cpmc' && window.MCP) { const s = slot(), g = s.g; return MCP.copyDialog({ overlay, toast, s: s.k, N: g.weeks, exName: exNm, sessions: g.W.map((w, j) => ({ W: loc(w), label: String.fromCharCode(65 + j) + ' · ' + String(w.name).replace(/^.*·\s*/, '').slice(0, 40) })),
        before: () => snap(), apply: (Ws, info) => { Ws.forEach(W => touched(W.id)); toast(`Microciclo ${info.s + 1} copiato in ${info.to.length} ${info.to.length === 1 ? 'microciclo' : 'microcicli'} su ${Ws.length} ${Ws.length === 1 ? 'seduta' : 'sedute'}${info.block.id !== 'same' ? ' · ' + info.block.name.split(':')[0] : ''}`); draw(true); } }); }
      if (a === 'ren') { const g = slot().g; return renameProg(g.W.map(w => WK.find(x => x.id === w.id) || w), () => { Object.values(L).forEach(c => { const f = WK.find(x => x.id === c.id); if (f) c.cycle = f.cycle; }); draw(true); }); }
      if (a === 'undo' && U.length) { R.push(JSON.stringify(L)); L = JSON.parse(U.pop()); Object.keys(L).forEach(id => touched(+id)); toast('Annullato'); return draw(true); }
      if (a === 'redo' && R.length) { U.push(JSON.stringify(L)); L = JSON.parse(R.pop()); Object.keys(L).forEach(id => touched(+id)); toast('Ripetuto'); return draw(true); }
      return; }
    const d = t.closest('[data-pvd]'); if (d) { si = Math.max(0, Math.min(P.slots.length - 1, si + +d.dataset.pvd)); return draw(true); }
    const s = t.closest('[data-pvs]'); if (s) { si = +s.dataset.pvs; return draw(true); }
    const m = t.closest('[data-pvm]'); if (m) { mode = m.dataset.pvm; try { localStorage.setItem('pgvMode', mode); } catch (x) {} return draw(); }
    const jw = t.closest('[data-pvw]'); if (jw) { selW = +jw.dataset.pvw; return draw(); }
    const jj = t.closest('[data-pvj]'); if (jj) { const c = bx.querySelector(`[data-pvcol="${jj.dataset.pvj}"]`); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); return; }
    const mo = t.closest('[data-pvmo]'); if (mo) { openR = openR === mo.dataset.pvmo ? '' : mo.dataset.pvmo; return draw(true); }
    const vv = t.closest('[data-pvvid]'); if (vv) { const { i } = itemOf(vv.dataset.pvvid); return i && exVideo(exById(window.EXSWAP ? EXSWAP.at(i, slot().k) : i.ex)); }
    const op = t.closest('[data-pvopen]'); if (op) { const id = +op.dataset.pvopen; if (dirty.size) { await saveAll(); if (dirty.size) return; } const w = WK.find(x => x.id === id); if (!w) return; L = {}; U = []; R = [];
      const n0 = document.querySelectorAll('.tr-ov').length; wEditor(w, null, slot().k); const eo = [...document.querySelectorAll('.tr-ov')].slice(n0).pop() || [...document.querySelectorAll('.tr-ov')].pop();
      if (eo && eo !== o) { const mo2 = new MutationObserver(() => { if (!eo.isConnected) { mo2.disconnect(); L = {}; if (o.isConnected) draw(true); } }); mo2.observe(document.body, { childList: true }); }
      return; }
    const nmR = t.closest('.pgvR .nm[data-pvsw]'); if (nmR && innerWidth <= 700) { const key = nmR.dataset.pvsw; openR = openR === key ? '' : key; return draw(true); }
    const sw = t.closest('[data-pvsw]'); if (sw) { const key = sw.dataset.pvsw, { W, i, id } = itemOf(key); if (!i) return; let nid = null; const nW = Math.max(1, +W.weeks || 1), k = Math.min(nW - 1, slot().k);
      return EXLIB.pick({ sb, me, overlay, single: true, title: 'Cambia esercizio', getEX: () => EX, setEX: v => { EX = v; }, onPick: x => { if (x) nid = x; } }).then(async () => { if (!nid) return draw(true); const ks = window.EXSWAP && nW > 1 ? await EXSWAP.where({ W, i, nid, k, nW, overlay, name: x => (exById(x) || {}).name }) : null; if (ks === undefined) return draw(true); snap(); if (window.EXSWAP) EXSWAP.apply(i, nid, ks, nW); else { i.ex = nid; delete i.swapped; } touched(id); if (ks) toast(ks.length === 1 ? 'Esercizio cambiato solo nel microciclo ' + (ks[0] + 1) : 'Esercizio cambiato in ' + ks.length + ' microcicli'); draw(true); }); }
    const pg = t.closest('[data-pvpg]'); if (pg) { const { W, i, id } = itemOf(pg.dataset.pvpg); if (!i) return; const dd = await PROG.pick('exercise', 'Progressione per ' + ((exById(i.ex) || {}).name || 'l\'esercizio')); if (!dd) return;
      snap(); i.prog = dd.id; pgvCalc(Math.max(1, +W.weeks || 1), i, 'man'); touched(id);
      const oth = others(i.ex, id);
      if (oth.length) { const ov = overlay(`<h2>Anche negli altri allenamenti?</h2><p class="note">«${esc((exById(i.ex) || {}).name)}» c'è anche in ${oth.map(x => '«' + esc(x.name) + '»').join(', ')}. Applico «${esc(dd.name)}» anche lì, in tutti i microcicli?</p><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Solo qui</button><button type="button" class="btn" id="pgvPgAll">Sì, anche lì</button></div>`);
        ov.querySelector('#pgvPgAll').onclick = () => { oth.forEach(Wx => { Wx.items.forEach(y => { if (+y.ex === +i.ex) { y.prog = dd.id; pgvCalc(Math.max(1, +Wx.weeks || 1), y, 'man'); } }); touched(Wx.id); }); ov.remove(); toast('Progressione in ' + (oth.length + 1) + ' allenamenti'); draw(true); };
        ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('[data-x]')) ov.remove(); }); }
      return draw(true); }
    const mv = t.closest('[data-pvmv]'); if (mv) { const [id, r, dlt] = mv.dataset.pvmv.split('|').map(Number); const { W } = itemOf(id + '|' + r); const r2 = r + dlt; if (!W || r2 < 0 || r2 >= W.items.length) return; snap(); if (window.BLK && BLK.active(W)) { const x = W.items[r]; BLK.step(W, r, dlt); openR = id + '|' + W.items.indexOf(x); } else { [W.items[r], W.items[r2]] = [W.items[r2], W.items[r]]; openR = id + '|' + r2; } touched(id); return draw(true); }
    const rm = t.closest('[data-pvrm]'); if (rm) { const { W, r, id } = itemOf(rm.dataset.pvrm); if (!W) return; snap(); if (window.BLK) BLK.remove(W, r); else W.items.splice(r, 1); openR = ''; touched(id); toast('Esercizio tolto: ↩ per rimetterlo'); return draw(true); }
    const ad = t.closest('[data-pvadd]'); if (ad) { const id = +ad.dataset.pvadd, w0 = WK.find(x => x.id === id); if (!w0) return; const W = loc(w0); let snapped = false;
      return EXLIB.pick({ sb, me, overlay, getEX: () => EX, setEX: v => { EX = v; }, onPick: nid => { if (!nid) return; if (!snapped) { snap(); snapped = true; } const it = { ex: nid, sets: 3, reps: '8-10', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: '', pm: pmDef() }; pgvCalc(Math.max(1, +W.weeks || 1), it); if (window.BLK) BLK.add(W, [it]); else W.items.push(it); touched(id); } }).then(() => draw(true)); }
  });
  const onLib = () => { if (!o.isConnected) return removeEventListener('dc-exlib', onLib); if (!(document.activeElement && bx.contains(document.activeElement) && document.activeElement.matches('input'))) draw(true); }; addEventListener('dc-exlib', onLib); exNeed(P.mesos.flatMap(g => g.W));
  addEventListener('dc-autosave', () => { if (o.isConnected) { paintSt(); if (autoOn() && dirty.size) touched([...dirty][0]); } });
  // chiusa in altro modo (tocco fuori, indietro): salva se il salvataggio automatico è attivo e aggiorna l'elenco
  const moC = new MutationObserver(() => { if (o.isConnected) return; moC.disconnect(); clearTimeout(tSave); (dirty.size && autoOn() ? saveAll() : Promise.resolve()).then(() => { try { drawPlans(); } catch (x) {} }); }); moC.observe(document.body, { childList: true });
  draw();
  if (foc) { let first = true; o._shown = () => { if (!first) return; first = false; const r = bx.querySelector('.pgvR.foc') || bx.querySelector(`[data-pvopen="${foc.w}"]`); if (r) r.scrollIntoView({ block: 'center', inline: 'center' }); }; }
  return o;
}
function wEditor(w, draft, tv0) {
  if (!exFull && !EX.length && prof.role === 'pro') { toast('Carico gli esercizi…'); return exAll().then(() => wEditor(w, draft, tv0), () => toast('Libreria esercizi non caricata: controlla la connessione e riprova')); }
  if (!EX.length) { toast('Prima crea o importa qualche esercizio'); tab = 'ex'; return draw(); }
  const W = w ? JSON.parse(JSON.stringify(w)) : draft ? JSON.parse(JSON.stringify(draft)) : { name: '', note: '', items: [], weeks: 1, start_date: PROG.nextMonday() };
  W.weeks = Math.max(1, +W.weeks || 1);
  const progOpts = sel => `<option value="">Doppia (sale quando chiude le ripetizioni)</option>${PROG.list().filter(p => p.kind === 'exercise').map(p => `<option value="${p.id}" ${+sel === +p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="new">+ Nuova progressione…</option>`;
  // keep true: tiene i microcicli scritti a mano e quelli della struttura di periodizzazione (cy); 'man': solo quelli a mano (nuova progressione scelta)
  const calc = (i, keep) => { const rule = i.prog ? (PROG.byId(i.prog) || {}).rule : null; if (!keep && !i.prog && Array.isArray(i.weeks) && i.weeks.some(x => x && x.cy)) keep = true; const fresh = PROG.applyEx(i, rule || {}, W.weeks); if (keep && Array.isArray(i.weeks)) { i.weeks = fresh.map((x, k) => i.weeks[k] && (i.weeks[k].man || (keep === true && i.weeks[k].cy)) ? i.weeks[k] : x); } else i.weeks = fresh; };
  const fmtC = x => `${x.sets}x${x.reps}${x.load !== '' && x.load != null ? ' @' + x.load : ''}${x.pct !== '' && x.pct != null ? ' ' + x.pct + '%' : ''}${x.rpe !== '' && x.rpe != null ? ' R' + x.rpe : ''}`;
  const parseC = v => { v = String(v); const pc = v.match(/([\d.,]+)\s*%/); v = v.replace(/[\d.,]+\s*%/, ' '); const m = v.match(/(\d+)\s*[x×]\s*([\d\-–]+)(?:\s*@\s*([\d.,]+))?(?:\s*R(?:PE)?\s*([\d.,]+))?/i); return m ? { sets: +m[1], reps: m[2], load: m[3] ? +m[3].replace(',', '.') : '', rpe: m[4] ? +m[4].replace(',', '.') : '', pct: pc ? +pc[1].replace(',', '.') : '' } : null; };
  const grid = () => W.weeks < 2 || !W.items.length ? '' : `<label>Settimane <span class="note" style="font-weight:400">(serie x ripetizioni @kg R rpe: scrivi in una casella per cambiarla a mano)</span></label><div class="tr-wk"><table><tr><th>Esercizio</th>${[...Array(W.weeks).keys()].map(k => { const de = W.items.some(i => i.weeks && i.weeks[k] && i.weeks[k].deload); return `<th class="${de ? 'de' : ''}">Sett. ${k + 1}${de ? ' · scarico' : ''}</th>`; }).join('')}</tr>${W.items.map((i, r) => `<tr><td>${esc((exById(i.ex) || {}).name || '?')}</td>${(i.weeks || []).map((x, k) => `<td class="${x.deload ? 'de' : ''}"><input data-c="${r}:${k}" value="${esc(fmtC(x))}"></td>`).join('')}</tr>`).join('')}</table></div>`;
  const target = selClient;
  /* r200: scheda nuova da zero = Bozza (regola di Muse r158). Seduta aggiunta a un programma esistente (+ Seduta, Copia microciclo):
     segue il programma, visibile se il programma è approvato, in Bozza se il programma è in Bozza. */
  let wkDraft = !w ? (draft ? !!(draft.archived === true || (window.PSTATE && draft.cycle && PSTATE.hidden(draft))) : true) : !!(window.PSTATE && PSTATE.hidden(w));
  // nome generale del programma (pname.js): uguale su tutte le schede con stesso cliente, inizio e microcicli
  const pnSib = () => window.PNAME && !String(target).startsWith('g:') ? PNAME.group(WK, { client_id: target, start_date: W.start_date || null, weeks: W.weeks }).filter(x => !w || x.id !== w.id) : [];
  let swOwn0 = window.EXSWAP ? EXSWAP.own(W) : '';
  let PN0 = window.PNAME ? PNAME.wk([...pnSib(), W], { def: false }) : '', PN = PN0, pnExp = window.PNAME ? PNAME.explicit([...pnSib(), W]) : false;
  let hist = null, saver = null;
  const o = overlay('', () => !!(hist && hist.isDirty() && !(saver && saver.state() === 'saved')));
  const bx = o.querySelector('.tr-bx');
  const autoKey = () => 'wkAuto:' + (w ? w.id : 'new');
  let autoVal = (() => { try { const v = localStorage.getItem(autoKey()); return v == null ? null : v === '1'; } catch (e) { return null; } })();
  const autoOn = () => window.PLANHIST ? PLANHIST.resolveAuto(autoVal) : false;
  const histTick = (label, key) => { if (!hist) return; if (hist.commit(label, key)) { if (saver) saver.schedule(); } if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); };
  let tv = Math.max(0, Math.min((W.weeks || 1) - 1, +tv0 || 0)); const openE = new Set(W.items.length === 1 ? [0] : []);
  // trascinamento con pressione prolungata (reorder.js): esercizi anche chiusi, gli aperti restano aperti
  // blocchi con nome (blocchi.js): keepE tiene aperti gli stessi esercizi quando cambia l'ordine
  const blkShut = new Set(), keepE = fn => { const op = [...openE].map(k => W.items[k]), r = fn(); openE.clear(); op.forEach(i => { const k = W.items.indexOf(i); if (k >= 0) openE.add(k); }); return r; };
  const pushEx = L => { if (window.BLK) BLK.add(W, L); else W.items.push(...L); L.forEach(i => { openE.add(W.items.indexOf(i)); calc(i, !!i.weeks); }); };
  const newEx = id => ({ ex: id, sets: 3, reps: '8-10', rest: 90, load: '', rpe: '', step: 2.5, note: '', prog: '', pm: pmDef() });
  const bc = { W, tv: () => tv, overlay, toast, sb, me, closed: blkShut, clean, wrap: keepE, sync: () => sync(), redraw: () => drawW(), label: t => { if (hist) hist.label(t); }, mins: L => dur(L), exName: id => (exById(id) || {}).name || 'Esercizio', prep: i => { if (!Array.isArray(i.weeks) || i.weeks.length !== W.weeks) { delete i.weeks; calc(i, true); } return i; },
    pickEx: add => { if (hist) hist.label('Aggiungi esercizio'); EXLIB.pick({ sb, me, overlay, getEX: () => EX, setEX: v => { EX = v; }, onPick: id => { const i = newEx(id); calc(i); keepE(() => add([i])); openE.add(W.items.indexOf(i)); } }).then(() => drawW()); } };
  o._roMove = (key, from, to, y) => { if (window.BLK && key === 'blk') { sync(); bc.label('Sposta blocco'); const ok = keepE(() => BLK.moveBlk(W, from, to)); drawW(); return ok; }
    if (window.BLK && key === 'ex' && BLK.active(W)) { sync(); bc.label('Sposta esercizio'); const R = [...bx.querySelectorAll('.trAcc')].map(x => W.items[+x.querySelector('[data-etog]').dataset.etog]), x = R.splice(from, 1)[0]; if (!x) return false;
      const sec = y == null ? undefined : BLK.secAt(bx, y); if (keepE(() => BLK.move(W, x, R[to], R[to - 1], y == null ? undefined : sec ? sec.dataset.blk : '', to > from))) drawW(); return true; }
    if (key !== 'ex' || !W.items[from]) return false; if (from === to) return true; sync(); if (hist) hist.label('Sposta esercizio'); const op = [...openE].map(k => W.items[k]); const [x] = W.items.splice(from, 1); W.items.splice(to, 0, x); openE.clear(); op.forEach(i => { const k = W.items.indexOf(i); if (k >= 0) openE.add(k); }); drawW(); return true; };
  const wNav = () => { if (W.weeks < 2 || !W.items.length) return ''; if (tv >= W.weeks) tv = 0; const de = W.items.some(i => i.weeks && i.weeks[tv] && i.weeks[tv].deload);
    return `<div class="plWk"><button type="button" data-tvd="-1" ${tv ? '' : 'disabled'} aria-label="Microciclo prima">‹</button><div class="g"><b>Microciclo ${tv + 1} di ${W.weeks}${de ? ' · scarico' : ''}</b><small>${W.cycle && W.cycle.meso ? esc(W.cycle.meso.name) + ' · ' : ''}${W.start_date ? 'settimana dal ' + new Date(new Date(W.start_date + 'T12:00').getTime() + tv * 7 * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + ' · ' : ''}serie x rip. @kg %1RM R rpe: tocca una casella per cambiarla</small></div><button type="button" data-tvd="1" ${tv < W.weeks - 1 ? '' : 'disabled'} aria-label="Microciclo dopo">›</button></div><div class="trWkT">${[...Array(W.weeks).keys()].map(k => `<button type="button" data-tvk="${k}" class="${k === tv ? 'on' : ''}">Micro ${k + 1}${W.items.some(i => i.weeks && i.weeks[k] && i.weeks[k].deload) ? ' ↓' : ''}</button>`).join('')}<button type="button" class="cp" data-wcp="1">⧉ Copia microciclo ${tv + 1}</button>${window.MCP && !String(target).startsWith('g:') ? '<button type="button" class="cp" data-wns="1" title="Crea un nuovo allenamento in questo programma">+ Seduta</button>' : ''}</div>`; };
  // durata stimata della seduta: serie × (ripetizioni × 3-5 s + recupero), più 5-10 minuti di riscaldamento
  const dur = L => { let lo = 0, hi = 0; (L || W.items).forEach(i => { const x = W.weeks > 1 && i.weeks && i.weeks[tv] ? i.weeks[tv] : i; const n = +x.sets || +i.sets || 0, r = String(x.reps || i.reps || '10').match(/\d+/g) || [10], a = +r[0], b = +(r[1] || r[0]), rs = +i.rest || 60; lo += n * (a * 3 + rs); hi += n * (b * 5 + rs); });
    if (L) { const a = Math.max(1, Math.round(lo / 60)), b = Math.max(1, Math.round(hi / 60)); return a === b ? a + ' min' : `${a}-${b} min`; }
    return W.items.length ? `${Math.round(lo / 60) + 5}-${Math.round(hi / 60) + 10} min` : ''; };
  // riscaldamento (web/warmup.js): uguale per tutto il mesociclo o per giornata, eventualmente diverso per microciclo
  let wuOpen = false, wuLast = null; // riscaldamento ridotto a icona di default (Davide 17/12): tocco sul 🔥 lo espande
  const wuOthers = () => WK.filter(x => !x.archived && (!w || x.id !== w.id) && x.client_id === target && (x.start_date || '') === (W.start_date || '') && (+x.weeks || 1) === W.weeks);
  const wuNew = !w; // scheda nuova: il riscaldamento adatto (upper/lower/total, casa/palestra) si inserisce da solo (warmup.js)
  const wuSibs = () => { const L = WK.filter(x => x.client_id === target && (!w || x.id !== w.id) && !x.archived); const same = L.filter(x => (x.start_date || '') === (W.start_date || '')); return (same.length ? same : L.slice().sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || ''))).slice(0, 6)).map(x => x.name).join(' · '); };
  const wuCtx = { tv: () => tv, others: wuOthers, ex: id => exById(id), isNew: () => wuNew, sibs: wuSibs, refresh: () => { if (!bx.isConnected) return; sync(); drawW(); }, isOpen: () => wuOpen, setOpen: v => { wuOpen = v; }, exName: id => (exById(id) || {}).name || 'Esercizio', video: id => exVideo(exById(id)), toast,
    allWK: () => WK.filter(x => (!w || x.id !== w.id) && window.WARM && WARM.has(x)).map(x => ({ ...x, name: x.name + (x.client_id !== target ? ' · ' + clName(x.client_id) : '') })),
    label: t => { if (hist) hist.label(t); }, redraw: () => { wuOpen = true; drawW(); }, changed: () => setTimeout(() => { sync(); histTick(null, 'wu'); }, 0),
    pick: onPick => EXLIB.pick({ sb, me, overlay, single: true, getEX: () => EX, setEX: v => { EX = v; }, onPick }).then(() => { wuOpen = true; drawW(); }) };
  const it = () => W.items.map((i, k) => { const ex = exOr(W.weeks > 1 && window.EXSWAP ? EXSWAP.at(i, tv) : i.ex), dl = W.weeks > 1 && window.EXSWAP ? EXSWAP.diffList(i) : []; const th = exThumb(ex), op = openE.has(k), x = W.weeks > 1 && i.weeks && i.weeks[tv];
    const pn = i.prog ? ((PROG.byId(i.prog) || {}).name || 'Progressione') : '';
    return `<div class="trAcc${op ? ' on' : ''}" data-dck="ex:${ex.id || i.ex}"><div class="trAh" data-etog="${k}" role="button" tabindex="0" aria-expanded="${op}"><button type="button" class="trSw" data-exvid="${k}" aria-label="Guarda il video di ${esc(ex.name)}" title="Guarda il video">${(window.EXLIB && EXLIB.prevHtml ? EXLIB.prevHtml(ex, 'tr-th') : '') || (th ? `<img class="tr-th" src="${esc(th)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<span class=tr-th>🏋️</span>'">` : '<span class="tr-th">🏋️</span>')}</button><span class="g"><button type="button" class="trNm" data-exsw="${k}" title="Tocca per sostituire l'esercizio">${k + 1}. ${esc(ex.name)} <i aria-hidden="true">⇄</i></button><small>${esc(i.sets)} × ${esc(i.reps)}${i.rest ? ' · ' + esc(i.rest) + ' s' : ''}${pn ? ' · 📈 ' + esc(pn) : ''}${dl.length ? ` · <span class="exswT" title="Esercizio diverso solo in alcuni microcicli">⇄ ${dl.includes(tv) ? 'solo in questo microciclo' + (dl.length > 1 ? ' e in ' + (dl.length - 1) + ' altri' : '') : 'diverso nei micro ' + dl.map(x => x + 1).join(', ')}</span>` : ''}</small></span>${x ? `<input class="trAc${x.deload ? ' de' : ''}" data-c="${k}:${tv}" value="${esc(fmtC(x))}" aria-label="Microciclo ${tv + 1}">` : !op ? `<span class="trQ">${[['sets', 'Serie', 'numeric'], ['reps', 'Rip.', ''], ['rest', 'Rec. s', 'numeric'], ['load', 'Kg', 'decimal'], ['rpe', 'RPE', 'decimal']].map(([f, l, im]) => `<label>${l}<input data-k="${k}" data-f="${f}" value="${esc(i[f] ?? '')}"${im ? ` inputmode="${im}"` : ''}></label>`).join('')}</span>` : ''}<span class="ch">▾</span></div>${!op ? '' : `<div class="tr-it2"><div class="w"><button type="button" class="chip trPgB" data-pgk="${k}" title="Scegli una progressione: si applica a tutti i microcicli in cui c'è l'esercizio">📈 ${pn ? esc(pn) : 'Progressione'}</button>${window.BLK ? `<button type="button" class="chip blkQ" data-blkq="${k}" title="Crea un blocco da qui o sposta l'esercizio in un altro blocco">▤ Blocco</button>` : ''}<span style="flex:1"></span><button type="button" class="chip" data-up="${k}" title="Su">↑</button><button type="button" class="chip" data-dn="${k}" title="Giù">↓</button><button type="button" class="tr-x" data-rm="${k}" aria-label="Togli">×</button></div>
    <label>Serie<input data-k="${k}" data-f="sets" value="${esc(i.sets)}" inputmode="numeric"></label><label>Ripetizioni<input data-k="${k}" data-f="reps" value="${esc(i.reps)}" placeholder="8-10"></label><label>Recupero (s)<input data-k="${k}" data-f="rest" value="${esc(i.rest)}" inputmode="numeric"></label>${pmOf(i).map(pk => { const p = PM.find(x => x.k === pk); return `<label>${p.l}<input data-k="${k}" data-f="${pk}" value="${esc(i[pk] ?? '')}"${p.im ? ` inputmode="${p.im}"` : ''}${p.ph ? ` placeholder="${p.ph}"` : ''}></label>`; }).join('')}<label>Progressione (+kg)<input data-k="${k}" data-f="step" value="${esc(i.step)}" inputmode="decimal" title="Quando tutte le serie arrivano al massimo delle ripetizioni, la volta dopo il carico sale di questo valore"></label>
    <div class="full tr-pm"><span class="note">Parametri:</span>${PM.map(p => `<button type="button" class="chip ${pmOf(i).includes(p.k) ? 'on' : ''}" data-pmt="${k}|${p.k}">${p.l.replace(/ \(.*\)/, '')}</button>`).join('')}</div><label class="full">Nota per il cliente<input data-k="${k}" data-f="note" value="${esc(i.note)}" placeholder="es. 3 secondi in discesa"></label></div>`}</div>`; });
  const drawW = () => {
    bx.innerHTML = `<h2>${w ? 'Modifica scheda' : 'Nuova scheda'}${target.startsWith('g:') ? ' per il gruppo ' + esc((GR.find(g => 'g:' + g.id === target) || {}).name) : ' per ' + esc(clName(target))}</h2>
    <label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="wDraft" ${wkDraft ? 'checked' : ''} style="margin-top:3px"><span><b>Bozza</b> — il cliente non la vede e non riceve avvisi finché non la approvi e la invii${w && wkDraft ? ' (ora è in Bozza)' : ''}</span></label>
    ${window.PNAME ? `<label>Nome del programma <span class="note" style="font-weight:400">(vale per tutte le schede del programma: è il titolo che vede il cliente)</span></label><input type="text" id="wPN" value="${esc(PN)}" placeholder="es. Forza · Blocco 1" maxlength="200"><p class="note" id="wPNw" hidden style="color:var(--tx-err,#c62828);margin:4px 0 0"></p>` : ''}
    <label>${window.PNAME ? 'Nome dell\'allenamento' : 'Nome'}</label><input type="text" id="wN" value="${esc(W.name)}" placeholder="es. Giorno A · Spinta">
    <label>Nota generale</label><input type="text" id="wT" value="${esc(W.note)}" placeholder="es. riscaldamento 10 minuti di cyclette">
    <div class="tr-row"> <label style="flex:0 1 190px" title="1 microciclo = 1 settimana: la sequenza degli allenamenti che si ripete">Microcicli (settimane)<input id="wW" value="${W.weeks}" inputmode="numeric"></label><label style="flex:0 1 180px">Inizio<input type="date" id="wD0" value="${esc(W.start_date || '')}"></label><button type="button" class="chip" id="wWm">− microciclo</button><button type="button" class="chip" id="wWp">+ microciclo</button>${[4, 6, 8, 12].map(n => `<button type="button" class="chip" data-wn="${n}">${n}</button>`).join('')}</div>${W.weeks > 1 && window.EXSWAP ? `<label class="exswS" style="display:block;font-size:14px">Quando sostituisci un esercizio <span class="note" style="font-weight:400">(vale per tutte le schede di questo programma)</span>${EXSWAP.selHtml(W, 'wSwM')}</label>` : ''}
    ${window.WARM ? WARM.editorHtml(W, wuCtx) : ''}
    <label>Esercizi${W.items.length ? ` <span class="trDur">⏱ ${dur()}</span>${window.VOL ? VOL.line(W, W.weeks > 1 ? tv : 0, exById) + ' <button type="button" class="chip" id="wVol" title="Volume e lavoro per gruppo muscolare di questa scheda">📊 Volume</button>' : ''}` : ''}</label>${window.VOL && VOL.chips && W.items.length ? VOL.chips(W, W.weeks > 1 ? tv : 0, exById) : ''}${wNav()}${(window.BLK ? BLK.edWrap(W, it(), bc) : it().join('')) || '<p class="note">Aggiungi il primo esercizio.</p>'}
    ${W.items.length > 1 ? `<div class="tr-row"><button type="button" class="chip" id="wAll">${openE.size ? 'Chiudi tutti gli esercizi' : 'Apri tutti gli esercizi'}</button></div>` : ''}${W.weeks > 1 && W.items.length ? '<div class="tr-row"><button type="button" class="chip" id="wRc">Ricalcola tutti i microcicli dalla progressione</button></div>' : ''}
    <div class="tr-row"><button type="button" class="btn" id="wA">+ Aggiungi esercizio dalla libreria</button><button type="button" class="btn ghost" id="wI" title="Copia un esercizio o un allenamento intero da un'altra scheda o da un modello">Importa esercizio o allenamento</button>${window.BLK ? '<button type="button" class="btn ghost" data-blknew title="Raccogli gli esercizi sotto un nome: Riscaldamento, Forza, Defaticamento…">+ Blocco</button>' : ''}</div>
    <p class="note">Progressione: se il cliente chiude tutte le serie al massimo delle ripetizioni (es. 10 su 8-10), la volta dopo l'app gli propone il carico + il valore indicato.</p>
    <div class="tr-ft">${window.PLANHIST ? PLANHIST.barHtml(autoVal) : ''}${w ? '<button type="button" class="chip" id="wD" style="color:var(--tx-err,#c62828)">Elimina</button>' : ''}<span style="flex:1"></span><button type="button" class="chip" data-x>Chiudi</button><button type="button" class="btn ghost" id="wTp" title="Copia questa scheda tra i tuoi modelli di allenamento">Salva come modello</button><button type="button" class="btn ghost" id="wC" title="Dai questa scheda a uno o più clienti">Assegna…</button>${window.PLANMSG && target && !String(target).startsWith('g:') ? '<button type="button" class="btn ghost ftSend" id="wPmS" title="Salva e invia al cliente con un tuo messaggio: lo vede per primo quando apre il programma">✈️ Invia al cliente</button>' : ''}<button type="button" class="btn" id="wS">Salva scheda</button></div>`;
    if (window.EXLIB && EXLIB.live) EXLIB.live(bx);
    if (window.WARM) WARM.bindEditor(bx, W, wuCtx);
    { const vb = bx.querySelector('#wVol'); if (vb) vb.onclick = () => { sync(); const cid = String(target).startsWith('g:') ? null : target; VOL.open({ title: (W.name || 'Scheda') + (cid ? ' · ' + clName(cid) : ''), groups: [{ W: [W], weeks: Math.max(1, +W.weeks || 1), start: W.start_date, cyc: W.cycle, name: W.name || 'Scheda' }], exById, cur: { gi: 0, k: W.weeks > 1 ? tv : 0 }, clientId: cid }); }; }
    bx.querySelector('#wI').onclick = async () => { sync(); if (!window.CYC) return toast('Importazione non disponibile'); const its = await CYC.importItems({ sb, me, EX, weeks: W.weeks, exclude: w && w.id }); if (!its || !its.length) return; pushEx(its); toast(its.length === 1 ? 'Esercizio importato' : its.length + ' esercizi importati'); drawW(); };
    bx.querySelectorAll('[data-c]').forEach(x => x.onchange = () => { const [r, k] = x.dataset.c.split(':').map(Number); const v = parseC(x.value); if (!v) { toast('Formato: 4x8-10 @80 75% R8'); return drawW(); } W.items[r].weeks[k] = { ...W.items[r].weeks[k], ...v, man: true }; });
    const setW = nw => { sync(); nw = Math.max(1, Math.min(52, nw | 0)); W.weeks = nw; W.items.forEach(i => { calc(i, true); if (window.EXSWAP) EXSWAP.trim(i, nw); }); drawW(); };
    bx.querySelector('#wW').onchange = e => setW(+e.target.value);
    if (bx.querySelector('#wSwM')) bx.querySelector('#wSwM').onchange = e => { sync(); if (hist) hist.label('Sostituzione esercizi della scheda'); EXSWAP.setOwn(W, e.target.value); toast('Sostituzione esercizi: ' + EXSWAP.label(EXSWAP.mode(W)).toLowerCase()); drawW(); };
    bx.querySelector('#wWp').onclick = () => setW(W.weeks + 1);
    bx.querySelector('#wWm').onclick = () => setW(W.weeks - 1);
    bx.querySelectorAll('[data-wn]').forEach(b => b.onclick = () => setW(+b.dataset.wn));
    if (bx.querySelector('#wRc')) bx.querySelector('#wRc').onclick = () => { sync(); W.items.forEach(i => calc(i)); drawW(); };
    bx.querySelector('#wA').onclick = () => { sync(); if (hist) hist.label('Aggiungi esercizio'); EXLIB.pick({ sb, me, overlay, getEX: () => EX, setEX: v => { EX = v; }, onPick: id => pushEx([newEx(id)]) }).then(() => drawW()); };
    if (window.PNAME) PNAME.watch(bx.querySelector('#wPN'), bx.querySelector('#wPNw'), target, CL);
    histTick();
  };
  const sync = () => { const wd = bx.querySelector('#wDraft'); if (wd) wkDraft = !!wd.checked; const pi = bx.querySelector('#wPN'); if (pi) PN = pi.value; W.name = bx.querySelector('#wN').value; W.note = bx.querySelector('#wT').value; W.start_date = bx.querySelector('#wD0').value || null; const ch = new Set(); bx.querySelectorAll('[data-f]').forEach(x => { const i = W.items[+x.dataset.k]; if (String(i[x.dataset.f] ?? '') !== x.value) ch.add(+x.dataset.k); i[x.dataset.f] = x.value; }); ch.forEach(k => calc(W.items[k], true)); if (window.WARM) WARM.syncEditor(bx, W, wuCtx); };
  W.items.forEach(i => { if (!Array.isArray(i.weeks) || i.weeks.length !== W.weeks) calc(i, true); });
  async function doSaveW(allowGroup) {
    sync(); if (!W.name.trim()) throw new Error('dai un nome alla scheda'); if (!W.items.length) throw new Error('aggiungi almeno un esercizio');
    W.items.forEach(i => { if (!Array.isArray(i.weeks) || i.weeks.length !== W.weeks) calc(i, true); });
    const pnV = String(PN || '').trim().slice(0, 200), pnDo = !!window.PNAME && (pnV !== String(PN0 || '').trim() || pnExp);
    if (pnDo) { const c = { ...(W.cycle && typeof W.cycle === 'object' ? W.cycle : {}) }; if (pnV) c.prog = pnV; else delete c.prog; W.cycle = Object.keys(c).length ? c : null; }
    const row = { pro_id: me.id, name: W.name.trim(), note: W.note.trim(), items: clean(W.items), weeks: W.weeks, start_date: W.start_date || null, updated_at: new Date().toISOString() };
    if ('cycle' in W) row.cycle = W.cycle || null;
    if (target.startsWith('g:')) {
      if (!allowGroup) throw new Error('per i gruppi usa «Salva scheda»: il salvataggio automatico è spento');
      const ids = membersDeep(+target.slice(2)); if (!ids.length) throw new Error('il gruppo non ha clienti');
      const grow = wkDraft ? { ...row, archived: true, cycle: { ...(row.cycle || {}), st: 'draft', by: 'coach', stAt: new Date().toISOString() } } : row;
      await q(sb.from('workouts').insert(ids.map(client_id => ({ ...grow, client_id }))));
      toast(wkDraft ? `Scheda in Bozza per ${ids.length} clienti: non la vedono finché non la approvi e la invii` : `Scheda assegnata a ${ids.length} clienti`);
    } else if (w) { if (wkDraft) { row.archived = true; row.cycle = { ...(row.cycle || W.cycle || {}), st: 'draft', by: (W.cycle && W.cycle.by) || 'coach', stAt: new Date().toISOString() }; delete row.cycle.sentAt; }
      else if (window.PSTATE && PSTATE.hidden(w)) { row.archived = false; row.cycle = { ...(row.cycle || W.cycle || {}), st: 'ok', sentAt: new Date().toISOString() }; }
      let r = await sb.from('workouts').update(row).eq('id', w.id).select().single(); if (r.error && 'cycle' in row && /cycle/i.test(r.error.message || '')) { delete row.cycle; r = await sb.from('workouts').update(row).eq('id', w.id).select().single(); if (!r.error) toast('Scheda salvata, ma il riscaldamento no: manca la colonna cycle nel database'); } if (r.error) throw r.error; const d = r.data; WK = WK.map(x => x.id === d.id ? d : x); if (window.PLANSYNC) PLANSYNC.syncWorkout(d); }
    else { const nr = { ...row, client_id: target, pos: W.pos != null ? W.pos : WK.length }; if (W.cycle) nr.cycle = W.cycle;
      if (wkDraft) { nr.archived = true; nr.cycle = { ...(nr.cycle || {}), st: 'draft', by: (nr.cycle && nr.cycle.by) || 'coach', stAt: new Date().toISOString() }; delete nr.cycle.sentAt; }
      else if (W.archived && window.PSTATE && PSTATE.hidden(W)) nr.archived = true; /* seduta aggiunta a una bozza: resta nascosta al cliente */ let r = await sb.from('workouts').insert(nr).select().single(); if (r.error && /cycle/i.test(r.error.message || '')) { delete nr.cycle; r = await sb.from('workouts').insert(nr).select().single(); } if (r.error) throw r.error; WK.push(r.data); w = r.data; try { if (autoVal != null) localStorage.setItem(autoKey(), autoVal ? '1' : '0'); } catch (e) {} }
    if (pnDo && w && !target.startsWith('g:')) { const sv = WK.find(x => x.id === w.id); if (sv) { try { const n = await PNAME.setWk(sb, PNAME.group(WK, sv).filter(x => x.id !== sv.id), pnV); if (n) toast(`Nome del programma aggiornato anche ${n === 1 ? 'nell\'altra scheda' : 'nelle altre ' + n + ' schede'}`); } catch (x) { toast('Nome del programma non copiato nelle altre schede: ' + (x.message || x)); } } trPC = null; PN0 = pnV; pnExp = !!pnV; }
    if (window.EXSWAP && w && !target.startsWith('g:')) { const sv = WK.find(x => x.id === w.id), m = EXSWAP.own(sv || W); if (m !== swOwn0) { let n = 0; try { for (const x of pnSib()) { if (EXSWAP.own(x) === m) continue; const c = { ...(x.cycle && typeof x.cycle === 'object' ? x.cycle : {}) }; if (m) c.swap = m; else delete c.swap; const r = await sb.from('workouts').update({ cycle: Object.keys(c).length ? c : null }).eq('id', x.id).select('id,cycle').single(); if (r.error) throw r.error; x.cycle = r.data ? r.data.cycle : c; n++; } swOwn0 = m; } catch (x) { toast('Scelta sulla sostituzione non copiata nelle altre schede: ' + (x.message || x)); } } }
    if (window.GHIST && !target.startsWith('g:')) { const after = WK.find(x => w && x.id === w.id); if (after) GHIST.recordRow(sb, 'workouts', after.id, w0Before, { name: after.name, note: after.note, items: after.items, weeks: after.weeks, start_date: after.start_date }, 'Scheda «' + after.name + '»'); }
    if (window.WARM && w && !target.startsWith('g:')) { const cur = WK.find(x => x.id === w.id), wm = cur && cur.cycle && cur.cycle.warm, key = JSON.stringify(wm || null);
      if (wm && wm.scope === 'same' && key !== wuLast) { const oth = wuOthers(); if (oth.length) { try { const n = await WARM.propagate(sb, cur, oth); toast(`Riscaldamento uguale in ${n + 1} allenamenti del mesociclo`); } catch (x) { toast('Riscaldamento non copiato negli altri allenamenti: ' + (x.message || x)); } } }
      wuLast = key; }
    if (hist) hist.rebaseline();
  }
  const w0Before = w ? { name: w.name, note: w.note, items: JSON.parse(JSON.stringify(w.items || [])), weeks: w.weeks, start_date: w.start_date } : null;
  if (window.PLANHIST) {
    hist = PLANHIST.createHist(
      () => ({ W: JSON.parse(JSON.stringify(W)), tv, openE: [...openE] }),
      s => { Object.keys(W).forEach(k => delete W[k]); Object.assign(W, JSON.parse(JSON.stringify(s.W))); tv = s.tv || 0; openE.clear(); (s.openE || []).forEach(k => openE.add(k)); drawW(); },
      { dataOf: st => JSON.stringify(st.W) }); // tv/openE sono vista
    saver = PLANHIST.createSaver({ enabled: () => autoOn() && !target.startsWith('g:'), save: () => doSaveW(false), onState: () => PLANHIST.paint(bx, hist, saver, autoOn()) });
    PLANHIST.bindKeys(bx, () => { sync(); const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } }, () => { sync(); const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } });
    addEventListener('dc-autosave', () => { if (o.isConnected && saver) { saver.schedule(); PLANHIST.paint(bx, hist, saver, autoOn()); } });
    bx.addEventListener('change', e => { const t = e.target; if (!hist) return;
      if (t.dataset.phAuto != null && t.matches('select')) { autoVal = t.value === '' ? null : t.value === '1'; try { if (autoVal == null) localStorage.removeItem(autoKey()); else localStorage.setItem(autoKey(), autoVal ? '1' : '0'); } catch (er) {} hist.label('Salvataggio automatico del piano'); histTick(null, 'auto'); toast('Salvataggio automatico: ' + (autoOn() ? 'attivo' : 'spento') + (autoVal == null ? ' (dalle impostazioni)' : ' per questa scheda')); return; }
      const L = t.dataset.c ? ['Microciclo a mano', 'c:' + t.dataset.c] : t.dataset.f ? ['Modifica esercizio', 'f:' + t.dataset.k + ':' + t.dataset.f] : t.id === 'wN' ? ['Nome scheda', 'wN'] : t.id === 'wPN' ? ['Nome del programma', 'wPN'] : t.id === 'wT' ? ['Nota scheda', 'wT'] : t.id === 'wD0' ? ['Data di inizio', 'wD0'] : t.id === 'wW' ? ['Numero di microcicli', 'wW'] : null;
      if (L) { hist.label(L[0]); setTimeout(() => { sync(); histTick(null, L[1]); }, 0); }
    });
  }
  drawW(); if (hist) { hist.rebaseline(); if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); } /* AY r44: ridipingi dopo il rebaseline: lo stato dipinto durante drawW (normalizzazioni calc) non deve restare «Modifiche non salvate» all'apertura */
  o.addEventListener('click', async e => {
    const t = e.target;
    const phb = t.closest('[data-ph]');
    if (phb && hist) { sync(); if (phb.dataset.ph === 'undo') { const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'redo') { const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'retry') saver.retry(); return; }
    if (hist) hist.label(t.dataset.rm ? 'Togli esercizio' : t.dataset.up ? 'Sposta esercizio' : t.dataset.dn ? 'Sposta esercizio' : t.dataset.pmt ? 'Parametri esercizio' : t.closest('[data-pgk]') ? 'Progressione esercizio' : t.closest('[data-exsw]') ? 'Sostituisci esercizio' : t.closest('[data-wcp]') ? 'Copia microciclo' : t.id === 'wWp' || t.id === 'wWm' || t.dataset.wn ? 'Numero di microcicli' : t.id === 'wRc' ? 'Ricalcola microcicli' : t.id === 'wI' ? 'Importa esercizio' : 'Modifica');
    if (t.closest('[data-x]')) { sync(); if (!hist || !hist.isDirty() || (window.PLANHIST && await PLANHIST.confirmClose())) o.remove(); return; }
    if (window.BLK && BLK.edClick(t, bc)) return;
    const xvb = t.closest('[data-exvid]'); if (xvb) { sync(); const xi = W.items[+xvb.dataset.exvid] || {}; return exVideo(exById(W.weeks > 1 && window.EXSWAP ? EXSWAP.at(xi, tv) : xi.ex)); }
    const pg = t.closest('[data-pgk]'); if (pg) { sync(); const k = +pg.dataset.pgk, i = W.items[k]; const d = await PROG.pick('exercise', 'Progressione per ' + ((exById(i.ex) || {}).name || 'l\'esercizio')); if (!d) return; i.prog = d.id; calc(i, 'man'); drawW();
      // stesso esercizio negli altri allenamenti dello stesso mesociclo (stessa data di inizio): la progressione va in tutti i microcicli dove è previsto
      const oth = WK.filter(x => !x.archived && (!w || x.id !== w.id) && (x.start_date || '') === (W.start_date || '') && (x.items || []).some(y => +y.ex === +i.ex));
      if (oth.length && !String(target).startsWith('g:')) { const ov = overlay(`<h2>Anche negli altri allenamenti?</h2><p class="note">«${esc((exById(i.ex) || {}).name)}» c'è anche in ${oth.map(x => '«' + esc(x.name) + '»').join(', ')}. Applico la progressione «${esc(d.name)}» anche lì, in tutti i microcicli?</p><div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Solo qui</button><button type="button" class="btn" id="pgAll">Sì, anche lì</button></div>`);
        ov.querySelector('#pgAll').onclick = async () => { try { for (const x of oth) { const its = (x.items || []).map(y => { if (+y.ex !== +i.ex) return y; const z = { ...y, prog: d.id }; const fr = PROG.applyEx(z, d.rule || {}, x.weeks || 1); z.weeks = fr.map((q, n) => y.weeks && y.weeks[n] && y.weeks[n].man ? y.weeks[n] : q); return z; }); const r = await q(sb.from('workouts').update({ items: its, updated_at: new Date().toISOString() }).eq('id', x.id).select().single()); WK = WK.map(y => y.id === r.id ? r : y); } ov.remove(); toast('Progressione applicata in ' + (oth.length + 1) + ' allenamenti'); } catch (x) { toast('Non riuscito: ' + (x.message || x)); } };
        ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); }); }
      return; }
    const sw = t.closest('[data-exsw]'); if (sw) { sync(); const k = +sw.dataset.exsw; let nid = null; return EXLIB.pick({ sb, me, overlay, single: true, title: 'Cambia esercizio ' + (k + 1), getEX: () => EX, setEX: v => { EX = v; }, onPick: id => { if (id) nid = id; } }).then(async () => { const it = W.items[k]; if (it && nid) { if (window.EXSWAP && W.weeks > 1) { const ks = await EXSWAP.where({ W, i: it, nid, k: tv, nW: W.weeks, overlay, name: id => (exById(id) || {}).name }); if (ks !== undefined) { EXSWAP.apply(it, nid, ks, W.weeks); if (ks) toast(ks.length === 1 ? 'Esercizio cambiato solo nel microciclo ' + (ks[0] + 1) : 'Esercizio cambiato in ' + ks.length + ' microcicli'); } } else { it.ex = nid; delete it.exw; delete it.swapped; } } drawW(); }); }
    const eh = t.closest('[data-etog]'); if (eh && !t.closest('input')) { sync(); const k = +eh.dataset.etog; openE.has(k) ? openE.delete(k) : openE.add(k); return drawW(); }
    const tk = t.closest('[data-tvk]'); if (tk) { sync(); tv = +tk.dataset.tvk; return drawW(); }
    // copia del microciclo su tutto il programma, identica o con progressione di blocco (microcp.js)
    const mSib = () => WK.filter(x => !x.archived && (!w || x.id !== w.id) && x.client_id === target && (x.start_date || '') === (W.start_date || '') && (+x.weeks || 1) === W.weeks).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));
    if (t.closest('[data-wns]') && window.MCP) { sync(); const sib = mSib(), all = (w ? [WK.find(x => x.id === w.id) || w] : []).concat(sib).sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0)); const cyc = W.cycle && typeof W.cycle === 'object' ? { ...W.cycle } : null; if (cyc) { delete cyc.only; delete cyc.ses; }
      return MCP.addDialog({ overlay, toast, EX, exName: exNm, g: { W: all, weeks: W.weeks, start: W.start_date || null, cyc: cyc && Object.keys(cyc).length ? cyc : null }, k: tv, open: (draft, k) => wEditor(null, draft, k) }); }
    if (t.closest('[data-wcp]') && window.MCP && !String(target).startsWith('g:')) { sync(); const sib = mSib(), me0 = { W, label: 'Questa seduta · ' + (W.name || 'senza nome').replace(/^.*·\s*/, '').slice(0, 40), cur: true };
      const S = [me0].concat(sib.map(x => ({ W: JSON.parse(JSON.stringify(x)), label: String(x.name).replace(/^.*·\s*/, '').slice(0, 40), row: x })));
      return MCP.copyDialog({ overlay, toast, s: tv, N: W.weeks, exName: exNm, sessions: S, before: () => { if (hist) hist.label('Copia microciclo'); },
        apply: async (Ws, info) => { const others = Ws.filter(x => x !== W); drawW(); histTick('Copia microciclo');
          let ok = 0; for (const x of others) { const src = S.find(y => y.W === x); try { const d = await q(sb.from('workouts').update({ items: clean(x.items), updated_at: new Date().toISOString() }).eq('id', src.row.id).select().single()); WK = WK.map(y => y.id === d.id ? d : y); ok++; if (window.GHIST) GHIST.recordRow(sb, 'workouts', d.id, { items: src.row.items }, { items: d.items }, 'Copia microciclo in «' + d.name + '»'); } catch (e) { toast('«' + src.row.name + '» non salvata: ' + (e.message || e)); } }
          toast(`Microciclo ${info.s + 1} copiato in ${info.to.length} ${info.to.length === 1 ? 'microciclo' : 'microcicli'}${Ws.includes(W) && !autoOn() ? ' (questa seduta: premi Salva scheda)' : ''}${ok ? ` e in ${ok} ${ok === 1 ? 'altra seduta' : 'altre sedute'} (già salvate)` : ''}`); } }); }
    if (t.closest('[data-wcp]')) { sync(); const src = tv, ov = overlay(''), b2 = ov.querySelector('.tr-bx');
      b2.innerHTML = `<h2>Copia settimana ${src + 1}</h2><p class="note">Serie, ripetizioni, carichi e RPE di tutti gli esercizi della settimana ${src + 1} vanno nelle settimane che scegli.</p>
        <label style="display:flex;gap:8px;align-items:center;font-weight:700"><input type="checkbox" id="cpAll" style="width:auto;min-height:0"> Seleziona tutte</label>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px;margin:8px 0">${[...Array(W.weeks).keys()].map(k => `<label style="display:flex;gap:8px;align-items:center;${k === src ? 'opacity:.45' : ''}"><input type="checkbox" value="${k}" ${k === src ? 'disabled' : ''} style="width:auto;min-height:0"> Settimana ${k + 1}</label>`).join('')}</div>
        <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button><button type="button" class="btn" id="cpOk">Copia</button></div>`;
      b2.querySelector('#cpAll').onchange = e => b2.querySelectorAll('input[value]:not(:disabled)').forEach(c => { c.checked = e.target.checked; });
      b2.querySelector('#cpOk').onclick = () => { const to = [...b2.querySelectorAll('input[value]:checked')].map(c => +c.value); if (!to.length) return toast('Scegli almeno una settimana');
        W.items.forEach(i => { if (!Array.isArray(i.weeks) || !i.weeks[src]) return; to.forEach(k => { if (i.weeks[k]) i.weeks[k] = Object.assign({}, i.weeks[src], { man: true }); }); });
        ov.remove(); toast(`Settimana ${src + 1} copiata in ${to.length} ${to.length === 1 ? 'settimana' : 'settimane'}`); drawW(); };
      ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); }); return; }
    const tvb = t.closest('[data-tvd]'); if (tvb) { sync(); tv = Math.max(0, Math.min(W.weeks - 1, tv + +tvb.dataset.tvd)); return drawW(); }
    if (t.id === 'wAll') { sync(); if (openE.size) openE.clear(); else W.items.forEach((x, k) => openE.add(k)); return drawW(); }
    if (t.dataset.pmt) { sync(); const [k, pk] = t.dataset.pmt.split('|'); const i = W.items[+k]; const L = pmOf(i); i.pm = L.includes(pk) ? L.filter(x => x !== pk) : PMK.filter(x => x === pk || L.includes(x)); localStorage.setItem('trPm', JSON.stringify(i.pm)); return drawW(); }
    if (t.dataset.rm) { sync(); if (window.BLK) BLK.remove(W, +t.dataset.rm); else W.items.splice(+t.dataset.rm, 1); openE.clear(); return drawW(); }
    if (t.dataset.up) { sync(); const k = +t.dataset.up; if (window.BLK && BLK.active(W)) keepE(() => BLK.step(W, k, -1)); else if (k) [W.items[k - 1], W.items[k]] = [W.items[k], W.items[k - 1]]; return drawW(); }
    if (t.dataset.dn) { sync(); const k = +t.dataset.dn; if (window.BLK && BLK.active(W)) keepE(() => BLK.step(W, k, 1)); else if (k < W.items.length - 1) [W.items[k + 1], W.items[k]] = [W.items[k], W.items[k + 1]]; return drawW(); }
    if (t.id === 'wD') { // rimozione: di default la scheda resta nello storico (archiviata); l'eliminazione definitiva è una scelta esplicita
      const ov = overlay(`<h2>Togliere la scheda «${esc(w.name)}»?</h2><p class="note">Scegli tu, coach:</p>
        <div class="tr-list"><button type="button" class="tr-it" data-rm="arch"><span class="tr-ic">📦</span><span class="grow"><b>Archivia nello storico</b><small>Il cliente non la vede più tra le schede attive, ma resta nello storico e puoi rimetterla attiva quando vuoi.</small></span></button>
        <button type="button" class="tr-it" data-rm="del"><span class="tr-ic">🗑️</span><span class="grow"><b>Elimina definitivamente</b><small>Sparisce dal profilo del cliente e anche dallo storico, con tutte le sue versioni. Non si può annullare.</small></span></button></div>
        <div class="tr-ft"><span style="flex:1"></span><button type="button" class="chip" data-x>Annulla</button></div>`);
      ov.addEventListener('click', async e => { if (e.target === ov || e.target.closest('[data-x]')) return ov.remove();
        const b = e.target.closest('[data-rm]'); if (!b) return; b.disabled = true;
        try {
          if (b.dataset.rm === 'arch') { await q(sb.from('workouts').update({ archived: true }).eq('id', w.id)); WK = WK.map(x => x.id === w.id ? { ...x, archived: true } : x);
            if (window.GHIST) GHIST.record('Archiviazione scheda «' + w.name + '»',
              async () => { await q(sb.from('workouts').update({ archived: false }).eq('id', w.id)); WK = WK.map(x => x.id === w.id ? { ...x, archived: false } : x); drawPlans(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: w.client_id, kind: 'workout' } })); },
              async () => { await q(sb.from('workouts').update({ archived: true }).eq('id', w.id)); WK = WK.map(x => x.id === w.id ? { ...x, archived: true } : x); drawPlans(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: w.client_id, kind: 'workout' } })); });
            toast('Scheda archiviata: resta nello storico'); }
          else { await q(sb.from('workouts').delete().eq('id', w.id)); const h = await sb.from('plan_history').delete().eq('client_id', w.client_id).eq('kind', 'workout').eq('ref_id', w.id); WK = WK.filter(x => x.id !== w.id); if (window.GHIST) GHIST.recordIrreversible('Eliminazione scheda «' + w.name + '»', 'l\'eliminazione definitiva di una scheda non si annulla'); toast(h.error ? 'Scheda eliminata (storico non ripulito: ' + h.error.message + ')' : 'Scheda eliminata definitivamente, anche dallo storico'); }
          ov.remove(); o.remove(); drawPlans(); dispatchEvent(new CustomEvent('dc-plan', { detail: { client_id: w.client_id, kind: 'workout' } }));
        } catch (x) { b.disabled = false; toast('Non riuscito: ' + (x.message || x)); } });
      return; }
    if (t.id === 'wTp') { sync(); if (!W.items.length) return toast('Aggiungi almeno un esercizio');
      const r = window.PLANS && PLANS.askTpl ? await PLANS.askTpl('Salva come modello di allenamento', W.name.trim(), '') : (n => n ? { name: n, folder: '' } : null)(prompt('Nome del modello', W.name.trim())); if (!r) return;
      const items = JSON.parse(JSON.stringify(W.items)), wk = Math.max(1, +W.weeks || 1);
      const row = { pro_id: me.id, kind: wk > 1 ? 'program' : 'workout', name: r.name.slice(0, 200), folder: r.folder || '', data: wk > 1 ? { weeks: wk, note: W.note || '', workouts: [{ name: W.name.trim() || r.name, items }] } : { items } };
      t.disabled = true; const x = await sb.from('workout_templates').insert(row); t.disabled = false;
      if (x.error) return toast('Modello non salvato: ' + x.error.message); return toast(`Modello «${r.name}» salvato: lo trovi in Modelli → Allenamento`); }
    if (t.id === 'wC') { sync(); if (!W.name.trim()) return toast('Dai un nome alla scheda'); if (!W.items.length) return toast('Aggiungi almeno un esercizio');
      W.items.forEach(i => { if (!Array.isArray(i.weeks) || i.weeks.length !== W.weeks) calc(i, true); });
      const row = { pro_id: me.id, name: W.name.trim(), note: W.note.trim(), items: clean(W.items), weeks: W.weeks, start_date: W.start_date || null, updated_at: new Date().toISOString() };
      if (window.WARM && WARM.has(W)) row.cycle = W.cycle;
      const run = async (ids, chat) => { try {
        for (const id of ids) { if (w && id === target) await q(sb.from('workouts').update(row).eq('id', w.id)); else await q(sb.from('workouts').insert({ ...row, client_id: id }));
          if (chat) await sb.from('messages').insert({ client_id: id, pro_id: me.id, sender: me.id, body: `Ti ho assegnato la scheda «${row.name}»: la trovi in Allenamento.` }); }
        toast(`Scheda assegnata a ${ids.length} ${ids.length === 1 ? 'cliente' : 'clienti'}`); o.remove(); drawPlans(); dispatchEvent(new CustomEvent('dc-plan', { detail: { kind: 'workout' } }));
      } catch (x) { toast('Non assegnata: ' + (x.message || x)); } };
      const CP = window.COACHPRO; if (CP && CP.pickClients) { try { await CP.load(); } catch (e) {} return CP.pickClients('Assegna «' + row.name + '»', run, { sel: target && !String(target).startsWith('g:') ? [target] : [] }); }
      const to = prompt('A quale cliente? Scrivi il nome:\n' + CL.map(c => c.name).join(', ')); const c = to && CL.find(x => (x.name || '').toLowerCase() === to.trim().toLowerCase()); if (!c) return to && toast('Cliente non trovato'); return run([c.id], true); }
    if (t.id === 'wPmS' && window.PLANMSG) { try { sync(); } catch (e) {} if (!W.name.trim()) return toast('Dai un nome alla scheda'); if (!W.items.length) return toast('Aggiungi almeno un esercizio');
      if (!w) { try { await doSaveW(true); } catch (x) { return toast('Non salvata: ' + (x.message || x)); } } // scheda nuova: prima la salvo, poi invio il suo programma
      const sid = w ? w.id : (WK[WK.length - 1] || {}).id; if (!sid) return;
      return sendWkProg(sid, w ? () => doSaveW(true) : null, () => { o.remove(); drawPlans(); }); }
    if (t.id === 'wS') {
      t.disabled = true;
      try { await doSaveW(true); toast(w ? 'Scheda salvata' : 'Scheda assegnata a ' + clName(target)); o.remove(); drawPlans(); }
      catch (x) { t.disabled = false; toast('Non salvata: ' + (x.message || x)); }
    }
  });
}
const clean = items => items.map(i => ({ ex: +i.ex, sets: Math.max(1, Math.min(12, parseInt(i.sets) || 3)), reps: String(i.reps || '').trim() || '10', rest: parseInt(i.rest) || 0, load: i.load === '' ? '' : +String(i.load).replace(',', '.') || '', rpe: i.rpe === '' ? '' : +String(i.rpe).replace(',', '.') || '', step: +String(i.step).replace(',', '.') || 0, note: String(i.note || '').trim(), prog: i.prog ? +i.prog : null, pm: pmOf(i), ...Object.fromEntries(['pct', 'rir', 'tut', 'time', 'dist', 'hr', 'vel'].map(k => [k, String(i[k] ?? '').trim()])), weeks: Array.isArray(i.weeks) ? i.weeks.map(x => ({ sets: +x.sets || 1, reps: String(x.reps || ''), load: x.load === '' || x.load == null ? '' : +x.load, rpe: x.rpe === '' || x.rpe == null ? '' : +x.rpe, rest: x.rest === '' || x.rest == null ? '' : +x.rest, deload: !!x.deload, man: !!x.man, ...(x.cy ? { cy: true } : {}), ...(x.pct !== '' && x.pct != null ? { pct: +x.pct } : {}), ...(x.note ? { note: String(x.note) } : {}) })) : null, ...(i.exw && Object.keys(i.exw).length ? { exw: Object.fromEntries(Object.entries(i.exw).filter(([k, v]) => +v && +v !== +i.ex && (!Array.isArray(i.weeks) || +k < i.weeks.length)).map(([k, v]) => [k, +v])) } : {}), ...(window.BLK ? BLK.keep(i) : Object.fromEntries(['blk', 'blkE', 'blkZ'].filter(k => i[k]).map(k => [k, i[k]]))) })).map(i => { if (i.exw && !Object.keys(i.exw).length) delete i.exw; return i; });

/* ===================== CLIENTE ===================== */
async function loadClient() {
  if (!prof.pro_id) { // cliente autonomo: schede sue (pro_id = se stesso) ed esercizi suoi
    [WK, EX, LOGS] = await Promise.all([
      q(sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle,src').eq('client_id' /* AS: colonne esplicite */, me.id).or('archived.is.null,archived.eq.false').order('pos').order('created_at')),
      allRows(() => sb.from('exercises').select('*').eq('pro_id', me.id).order('name').order('id')),
      q(sb.from('workout_logs').select('*').eq('client_id', me.id).order('done_at', { ascending: false }).limit(60))
    ]);
    NOTES = []; loadOld();
    const ids = new Set(); WK.forEach(w => (w.items || []).forEach(i => i.ex && ids.add(+i.ex)));
    const missing = [...ids].filter(id => !EX.some(e => +e.id === id));
    if (missing.length) EX = EX.concat(await q(sb.from('exercises').select('*').in('id', missing)));
    return;
  }
  [WK, EX, LOGS] = await Promise.all([
    q(sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle,src').eq('client_id' /* AS: colonne esplicite */, me.id).or('archived.is.null,archived.eq.false').order('pos').order('created_at')),
    Promise.resolve([]),
    q(sb.from('workout_logs').select('*').eq('client_id', me.id).order('done_at', { ascending: false }).limit(60))
  ]);
  loadOld();
  // archivio/note in sottofondo con timeout: non devono mai lasciare Allenamento bianco
  const bgArch = sb.from('workouts').select('id,client_id,pro_id,name,note,items,weeks,start_date,pos,archived,created_at,updated_at,cycle,src').eq('client_id', me.id).eq('archived', true).order('start_date', { ascending: false }).order('pos').limit(300)
    .then(r => (r.data || []).filter(w => !(w.cycle && (w.cycle.st === 'draft' || w.cycle.st === 'ok'))).map(w => ({ ...w, archived: false, arch: true })), () => []);
  const bgNotes = sb.from('exercise_notes').select('id,exercise_id,client_id,sender,body,file_name,file_path,file_type,read_at,created_at,workout_id').eq('client_id', me.id).order('created_at', { ascending: false }).limit(200).then(r => r.data || [], () => []);
  const race = (p, fb) => Promise.race([p, new Promise(r => setTimeout(() => r(fb), 3500))]);
  [ARCH, NOTES] = await Promise.all([race(bgArch, ARCH || []), race(bgNotes, NOTES || [])]);
  Promise.all([bgArch, bgNotes]).then(([a, n]) => { ARCH = a; NOTES = n; if (!box.hidden && !box.querySelector('#trReport .tr-report')) { if (openW) drawSession(); else drawClient(); } }).catch(() => {});
  // solo gli esercizi delle sue schede e le loro alternative (la libreria del coach può avere migliaia di esercizi)
  // compresi i movimenti del riscaldamento (base e per microciclo) e le sostituzioni per microciclo: senza, il cliente non ne vede i video (Mirko 22/12)
  const ids = new Set(), addId = v => { if (+v) ids.add(+v); };
  WK.concat(ARCH).forEach(w => { (w.items || []).forEach(i => { addId(i.ex); Object.values(i.exw || {}).forEach(addId); });
    const wm = w.cycle && w.cycle.warm; if (wm) [wm, ...Object.values(wm.micro || {})].forEach(x => ((x && x.items) || []).forEach(i => addId(i.ex))); });
  if (ids.size) { EX = await q(sb.from('exercises').select('*').in('id', [...ids])); const alt = new Set(); EX.forEach(e => (e.alts || []).forEach(a => !ids.has(+a) && alt.add(+a))); if (alt.size) EX = EX.concat(await q(sb.from('exercises').select('*').in('id', [...alt]))); }
}
const foldGet = () => { try { return JSON.parse(localStorage.getItem('trFold') || '[]'); } catch (e) { return []; } };
const draftKey = id => { const w = WK.find(x => x.id === id); return 'trDraft:' + me.id + ':' + id + (w && w.weeks > 1 ? ':w' + wkOf(w) : ''); };
/* Allenamenti lasciati aperti (Mirko 27/12): serie spuntate e mai chiuse con «Termina» restavano nella bozza e la volta dopo
   la scheda si apriva già tutta spuntata. Una bozza con serie fatte e ferma da più di 12 ore si mette da parte (trOld:), mai cancellata:
   la scheda riparte pulita e il cliente può registrarla nel suo giorno, riprenderla o nasconderla. */
const DR_STALE = 12 * 36e5, oldPre = () => 'trOld:' + me.id + ':';
const drAt = S => S.t || S.lastResumedAt || S.startedAt || S.firstStartedAt || 0; // 0 = bozza di prima di r338, giorno sconosciuto
const drDone = S => (S && Array.isArray(S.items) ? S.items : []).reduce((a, x) => a + ((x && x.sets) || []).filter(y => y.done).length, 0);
const drStale = S => drDone(S) > 0 && Date.now() - drAt(S) > DR_STALE;
window.trDraftStale = drStale;
const lsJ = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const moveUps = (a, b) => { FLY.forEach(o => { if (o.key === a) o.key = b; }); if (window.VIDUP) VIDUP.rekey(a, b); }; // i video ancora in viaggio seguono la bozza
function drAside(key) {
  const S = lsJ(key), m = key.match(/:(\d+)(?::w(\d+))?$/); if (!S || !m) return false;
  S.at = drAt(S); S.wid = +m[1]; S.wk = m[2] == null ? null : +m[2];
  let n = S.t || Date.now(); while (localStorage.getItem(oldPre() + n)) n++; // stesso nome su ogni dispositivo: la stessa bozza non si raddoppia
  try { localStorage.setItem(oldPre() + n, JSON.stringify(S)); } catch (e) { return false; } // memoria piena: la bozza resta dov'è
  liveDone(key); localStorage.removeItem(key); moveUps(key, oldPre() + n); return true;
}
const liveDone = k => { if (window.SAVE) SAVE.done(k); }; // la bozza finisce qui (registrata, spostata o svuotata): anche la copia sul server si chiude
const drSweep = () => { const pre = 'trDraft:' + me.id + ':'; Object.keys(localStorage).filter(k => k.startsWith(pre)).forEach(k => { const S = lsJ(k); if (S && drStale(S)) drAside(k); }); };
const oldList = wid => Object.keys(localStorage).filter(k => k.startsWith(oldPre())).map(k => ({ k, S: lsJ(k) })).filter(x => x.S && !x.S.hide && (wid == null || x.S.wid === wid) && WK.concat(ARCH || []).some(w => w.id === x.S.wid)).sort((a, b) => a.S.at - b.S.at || a.S.wid - b.S.wid);
const ymdL = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function oldHtml(wid) {
  const L = oldList(wid); if (!L.length) return '';
  return `<div class="trOldL" data-pt-keep>${L.map(({ k, S }) => { const w = WK.concat(ARCH || []).find(x => x.id === S.wid), tot = S.items.reduce((a, x) => a + ((x && x.sets) || []).length, 0);
    return `<div class="trDoneB" data-old="${esc(k)}"><span class="grow" style="flex:1 1 100%"><b>${esc(window.PNAME ? PNAME.sess(w, PNAME.group(WK, w)) : w.name)}${S.wk != null ? ' · settimana ' + (S.wk + 1) : ''}: ${drDone(S) >= tot ? 'fatto' : 'iniziato'} ma non registrato</b><br>${drDone(S)} serie spuntate su ${tot}${S.at ? ', ' + fmtD(new Date(S.at).toISOString()) : ''}. Mancava «Invia report e termina», quindi il coach non lo vede ancora. Le serie sono conservate qui e la scheda riparte vuota.${S.at ? '' : ' Le hai segnate oggi? Tocca «Riprendi da lì» e continui da dove eri.'}</span>
      ${S.at ? '' : `<label style="flex:1 1 100%">In che giorno l'hai fatto? <input type="date" data-oldd max="${ymdL(new Date())}" style="max-width:200px"></label>`}<button type="button" class="btn" data-oldreg>Registralo</button><button type="button" class="chip" data-oldres>Riprendi da lì</button><button type="button" class="chip" data-oldhide>Nascondi</button></div>`; }).join('')}</div>`;
}
const logData = S => S.items.map(x => ({ ex: x.ex, name: (exById(x.ex) || {}).name || '', swapped: x.swapped, ...(x.skip && !(x.sets.length && x.sets.every(s => s.done)) ? { skipped: true } : {}), note: x.note, files: (x.files || []).filter(f => f.path).map(f => ({ path: f.path, name: f.name, type: f.type })), sets: x.sets.map(s => ({ load: s.load === '' ? '' : +String(s.load).replace(',', '.'), reps: s.reps === '' ? '' : +s.reps, done: !!s.done })) }));
async function oldAct(t) {
  const card = t.closest('[data-old]'), k = card.dataset.old, S = lsJ(k), w = S && WK.concat(ARCH || []).find(x => x.id === S.wid); if (!w) return;
  const redraw = () => openW ? drawSession() : drawClient();
  if (t.dataset.oldhide != null) { S.hide = 1; localStorage.setItem(k, JSON.stringify(S)); return redraw(); }
  if (t.dataset.oldres != null) { // torna nella scheda; se lì c'è già qualcosa di segnato si uniscono (stesso giorno, serie diverse), altrimenti quello si mette da parte
    if (S.wk != null) PROG.selWk('ex' + w.id, S.wk); openW = w; exK = null; const key = draftKey(w.id), cur = lsJ(key);
    const same = drDone(cur) && window.SAVE && SAVE.mergeDraft && (!S.at || ymdL(new Date(S.at)) === ymdL(new Date(drAt(cur) || Date.now()))) && cur.items.length === S.items.length && cur.items.every((x, i) => x && S.items[i] && x.ex === S.items[i].ex && !x.sets.some((q, j) => q.done && ((S.items[i].sets || [])[j] || {}).done));
    if (drDone(cur) && !same && !drAside(key)) return toast('Memoria del telefono piena: non ripreso');
    const { at, wid, wk, ...R } = same ? SAVE.mergeDraft(S, cur) : S; R.t = Date.now(); if (R.startedAt && !R.pausedAt) { R.elapsedBase = R.elapsedBase || 0; R.pausedAt = R.t; } // il cronometro non conta i giorni in mezzo
    localStorage.setItem(key, JSON.stringify(R)); liveDone(k); localStorage.removeItem(k); moveUps(k, key);
    sessionStorage.setItem('trOpen', JSON.stringify({ w: w.id, y: 0 })); drawSession(); return scrollTo(0, 0);
  }
  let at = S.at; if (!at) { const v = card.querySelector('[data-oldd]').value; if (!v) return toast('Scegli prima il giorno in cui l\'hai fatto'); if (v > ymdL(new Date())) return toast('Il giorno scelto è nel futuro'); at = Math.min(Date.now(), new Date(v + 'T12:00:00').getTime()); }
  let wkN = S.wk; { const c = S.wk == null ? null : wkCal(w, wkBegan(S) || at); if (c != null && c !== wkN && S.wkOk !== wkN) { wkN = await wkAsk(wkN, c, true); if (wkN == null) return; } }
  t.disabled = true;
  try {
    const row = { workout_id: w.id, client_id: me.id, pro_id: prof.pro_id || me.id, name: w.weeks > 1 && S.wk != null ? `${w.name} · sett. ${wkN + 1}` : w.name, data: logData(S), feeling: S.feeling || null, note: ['Registrato il ' + fmtD(new Date().toISOString()), feelList(S).length ? 'Faccine: ' + feelList(S).join(' ') : '', S.note].filter(Boolean).join(' · '), done_at: new Date(at).toISOString() };
    const d = await q(sb.from('workout_logs').insert(row).select().single(), 15000);
    FLY.filter(o => o.key === k).forEach(o => { o.log = d; }); if (window.VIDUP) VIDUP.rekey(k, 'log:' + d.id);
    liveDone(k); localStorage.removeItem(k); LOGS.unshift(d); LOGS.sort(byDone); toast('✓ Registrato: il coach lo vede adesso'); redraw();
  } catch (x) { t.disabled = false; toast('Non registrato (' + (x.message || x) + '): le serie restano conservate qui, riprova'); }
}
const PM = [
  { k: 'load', l: 'Carico (kg)', im: 'decimal', t: v => v + ' kg' },
  { k: 'pct', l: '% 1RM', im: 'decimal', t: v => v + '% 1RM' },
  { k: 'rpe', l: 'RPE', im: 'decimal', t: v => 'RPE ' + v },
  { k: 'rir', l: 'RIR', im: 'decimal', t: v => 'RIR ' + v },
  { k: 'tut', l: 'TUT / tempo', ph: 'es. 3-1-1-0', t: v => 'TUT ' + v },
  { k: 'time', l: 'Durata (s)', im: 'numeric', t: v => v + ' s' },
  { k: 'dist', l: 'Distanza (m)', im: 'decimal', t: v => v + ' m' },
  { k: 'hr', l: 'FC / zona', ph: 'es. Z2 o 130-140', t: v => 'FC ' + v },
  { k: 'vel', l: 'Velocità (m/s)', im: 'decimal', t: v => v + ' m/s' }
];
const PMK = PM.map(p => p.k);
const pmOf = i => Array.isArray(i.pm) ? i.pm.filter(k => PMK.includes(k)) : ['load', 'rpe'].concat(PMK.filter(k => k !== 'load' && k !== 'rpe' && i[k] !== '' && i[k] != null));
const pmDef = () => { try { const v = JSON.parse(localStorage.getItem('trPm') || 'null'); if (Array.isArray(v)) return v; } catch (e) {} return ['load', 'rpe']; };
const pmTxt = i => pmOf(i).map(k => { const v = i[k]; return v === '' || v == null ? '' : PM.find(p => p.k === k).t(v); }).filter(Boolean).join(' · ');
const range = r => { const m = String(r).match(/(\d+)\s*[-–]\s*(\d+)/); if (m) return [+m[1], +m[2]]; const n = parseInt(r) || 0; return [n, n]; };
function suggest(w, item) { // progressione doppia: tutte le serie al massimo delle ripetizioni → carico + step
  if (item._prog) return { load: item.load, why: item._deload ? 'Settimana di scarico: carico più leggero, lascia margine.' : '' };
  const okLog = x => +x.ex === +item.ex && !x.swapped && !(x.skipped && !(x.sets || []).some(s => s.done)); // una volta saltata non conta come riferimento
  const last = LOGS.find(l => l.workout_id === w.id && (l.data || []).some(okLog));
  if (!last) return { load: item.load, why: '' };
  const x = last.data.find(okLog); const sets = (x.sets || []).filter(s => s.done);
  const lastLoad = Math.max(0, ...sets.map(s => +s.load || 0)) || +item.load || 0;
  const top = range(item.reps)[1];
  if (sets.length >= item.sets && sets.every(s => (+s.reps || 0) >= top) && item.step) return { load: Math.round((lastLoad + +item.step) * 10) / 10, why: `Ultima volta ${lastLoad} kg con tutte le serie a ${top}: si sale a ${Math.round((lastLoad + +item.step) * 10) / 10} kg.` };
  return { load: lastLoad || item.load, why: lastLoad ? `Ultima volta ${lastLoad} kg: resta su questo carico finché chiudi tutte le serie a ${top} ripetizioni.` : '' };
}
function soloEditor(w0) {
  const names = [...new Set([...EX.map(e => e.name), ...(typeof BASE !== 'undefined' ? BASE.map(b => b[0]) : [])])].sort((a, b) => a.localeCompare(b));
  let rows = w0 ? (w0.items || []).map(i => ({ name: (exById(i.ex) || {}).name || '', sets: i.sets || 3, reps: i.reps || '8-10', rest: i.rest || 90 })) : [{ name: '', sets: 3, reps: '8-10', rest: 90 }];
  let sname = w0 ? w0.name : '';
  let hist = null, saver = null, savedId = w0 ? w0.id : null;
  const o = overlay(`<h2>${w0 ? 'Modifica scheda' : 'Nuova scheda'}</h2><p class="note">Scegli gli esercizi dalla libreria (o scrivi un nome nuovo: lo aggiungo ai tuoi esercizi), serie, ripetizioni e recupero.</p>
    <label>Nome scheda<input id="swN" maxlength="80" value="${esc(sname)}" placeholder="es. Full body A"></label>
    <datalist id="swEx">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div id="swRows"></div>
    <div class="tr-row"><button type="button" class="chip" id="swAdd">+ Esercizio</button></div>
    <p class="note" id="swErr" role="alert"></p>
    <div class="tr-ft">${window.PLANHIST ? PLANHIST.barHtml(autoValSolo()) : ''}<span style="flex:1"></span><button type="button" class="chip" id="swX">Annulla</button><button type="button" class="btn" id="swSave">Salva scheda</button></div>`, () => !!(hist && hist.isDirty() && !(saver && saver.state() === 'saved')));
  const bx = o.querySelector('.tr-bx') || o;
  // Annulla/Ripeti + salvataggio automatico come negli editor del professionista (PLANHIST)
  const autoKeySolo = () => 'soloAuto:' + (savedId || 'new');
  function autoValSolo() { try { const v = localStorage.getItem(autoKeySolo()); return v == null ? null : v === '1'; } catch (e) { return null; } }
  let autoVal = autoValSolo();
  const autoOn = () => window.PLANHIST ? PLANHIST.resolveAuto(autoVal) : false;
  const snap = () => ({ sname: o.querySelector('#swN') ? o.querySelector('#swN').value : sname, rows: JSON.parse(JSON.stringify(rows)) });
  const draw = () => { o.querySelector('#swRows').innerHTML = rows.map((r, i) => `<div class="tr-it2"><label style="grid-column:span 3">Esercizio<input list="swEx" data-r="${i}" data-f="name" value="${esc(r.name)}" placeholder="Nome esercizio"></label><label>Serie<input data-r="${i}" data-f="sets" value="${esc(r.sets)}" inputmode="numeric"></label><label>Ripetizioni<input data-r="${i}" data-f="reps" value="${esc(r.reps)}"></label><label>Recupero s<input data-r="${i}" data-f="rest" value="${esc(r.rest)}" inputmode="numeric"></label><button type="button" class="chip" data-rm="${i}">Togli</button></div>`).join(''); };
  const histTick = (label, key) => { if (!hist) return; if (hist.commit(label, key)) { if (saver) saver.schedule(); } if (window.PLANHIST) PLANHIST.paint(bx, hist, saver, autoOn()); };
  async function doSaveSolo() {
    const err = o.querySelector('#swErr'); const name = o.querySelector('#swN').value.trim();
    const cleanRows = rows.map(r => ({ name: String(r.name || '').trim(), sets: Math.max(1, Math.min(20, +r.sets || 3)), reps: String(r.reps || '8-10').trim() || '8-10', rest: Math.max(0, Math.min(600, +r.rest || 90)) })).filter(r => r.name);
    if (!name) throw new Error('dai un nome alla scheda');
    if (!cleanRows.length) throw new Error('aggiungi almeno un esercizio');
    const items = [];
    for (const r of cleanRows) {
      let ex = EX.find(x => x.name.toLowerCase() === r.name.toLowerCase() && x.pro_id === me.id) || EX.find(x => x.name.toLowerCase() === r.name.toLowerCase());
      if (!ex || ex.pro_id !== me.id) { const d = await q(sb.from('exercises').insert({ pro_id: me.id, name: r.name, muscle: (ex && ex.muscle) || '', equipment: (ex && ex.equipment) || '' }).select().single()); EX.push(d); ex = d; }
      items.push({ ex: ex.id, sets: r.sets, reps: r.reps, rest: r.rest });
    }
    const before = savedId ? (WK.find(x => x.id === savedId) || null) : null;
    let after;
    if (savedId) { after = await q(sb.from('workouts').update({ name, items, updated_at: new Date().toISOString() }).eq('id', savedId).eq('pro_id', me.id).select().single()); }
    else { after = await q(sb.from('workouts').insert({ pro_id: me.id, client_id: me.id, name, items }).select().single()); savedId = after.id; try { if (autoVal != null) localStorage.setItem(autoKeySolo(), autoVal ? '1' : '0'); } catch (e) {} }
    WK = savedId && before ? WK.map(x => x.id === after.id ? after : x) : WK.concat(after);
    if (window.GHIST) GHIST.recordRow(sb, 'workouts', after.id, before ? { name: before.name, items: before.items } : null, { name: after.name, items: after.items }, 'Scheda «' + name + '»');
    if (hist) hist.rebaseline();
    if (err) err.textContent = '';
    return after;
  }
  if (window.PLANHIST) {
    hist = PLANHIST.createHist(snap, s => { sname = s.sname; rows = JSON.parse(JSON.stringify(s.rows)); const n = o.querySelector('#swN'); if (n) n.value = sname; draw(); });
    saver = PLANHIST.createSaver({ enabled: autoOn, save: () => doSaveSolo(), onState: () => PLANHIST.paint(bx, hist, saver, autoOn()) });
    PLANHIST.bindKeys(bx, () => { const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } }, () => { const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } });
    addEventListener('dc-autosave', () => { if (o.isConnected && saver) { saver.schedule(); PLANHIST.paint(bx, hist, saver, autoOn()); } });
    bx.addEventListener('change', e => { const t = e.target;
      if (t.dataset.phAuto != null && t.matches('select')) { autoVal = t.value === '' ? null : t.value === '1'; try { if (autoVal == null) localStorage.removeItem(autoKeySolo()); else localStorage.setItem(autoKeySolo(), autoVal ? '1' : '0'); } catch (er) {} hist.label('Salvataggio automatico del piano'); histTick(null, 'auto'); toast('Salvataggio automatico: ' + (autoOn() ? 'attivo' : 'spento') + (autoVal == null ? ' (dalle impostazioni)' : ' per questa scheda')); }
    });
  }
  draw(); if (hist) { hist.rebaseline(); PLANHIST.paint(bx, hist, saver, autoOn()); }
  o.addEventListener('input', e => { const i = e.target.closest('[data-r]'); if (i) { rows[+i.dataset.r][i.dataset.f] = i.value; histTick('Modifica esercizio', 'r:' + i.dataset.r + ':' + i.dataset.f); } if (e.target.id === 'swN') histTick('Nome scheda', 'swN'); });
  o.onclick = async e => {
    const phb = e.target.closest('[data-ph]');
    if (phb && hist) { if (phb.dataset.ph === 'undo') { const lb = hist.undo(); if (lb) { toast('Annullato: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'redo') { const lb = hist.redo(); if (lb) { toast('Ripetuto: ' + lb); saver.schedule(); } } else if (phb.dataset.ph === 'retry') saver.retry(); return; }
    if (e.target.id === 'swX') { if (!hist || !hist.isDirty() || (window.PLANHIST && await PLANHIST.confirmClose())) o.remove(); return; }
    if (e.target.id === 'swAdd') { if (hist) hist.label('Aggiungi esercizio'); rows.push({ name: '', sets: 3, reps: '8-10', rest: 90 }); draw(); return histTick(); }
    const rm = e.target.closest('[data-rm]'); if (rm) { if (hist) hist.label('Togli esercizio'); rows.splice(+rm.dataset.rm, 1); if (!rows.length) rows.push({ name: '', sets: 3, reps: '8-10', rest: 90 }); draw(); return histTick(); }
    if (e.target.id !== 'swSave') return;
    const err = o.querySelector('#swErr'); e.target.disabled = true;
    try { await doSaveSolo(); o.remove(); await loadClient(); toast('Scheda salvata'); drawClient(); }
    catch (x) { e.target.disabled = false; err.textContent = 'Non salvata: ' + (x.message || x); }
  };
}
// cliente: in vista solo l'allenamento da svolgere (senza il titolo lungo del programma); i programmi in arrivo restano chiusi sotto
const trCliView = () => ({ pro: false, exName: id => (exById(id) || {}).name || 'Esercizio' }); // come si disegna l'albero del cliente (microcicli caricati all'apertura)
function trNowHtml(SPL) {
  if (!SPL) return '';
  const xn = id => (exById(id) || {}).name || 'Esercizio';
  const nx = SPL.next.length ? `<details class="trMore" data-st="trNext"${(CYC.tree.st || {}).trNext ? ' open' : ''}><summary>📅 In arrivo <small style="font-weight:400;font-size:13px;color:var(--mut,#666)">· ${(n => n === 1 ? '1 programma' : n + ' programmi')(CYC.groups(SPL.next).length)}</small></summary>${CYC.tree(SPL.next, trCliView())}</details>` : '';
  return CYC.nowCard(SPL.g, { exName: xn, logs: LOGS }) + nx;
}
function drawClient() {
  box._wkR = 0;
  demo.hidden = true; box.hidden = false;
  try { const lg = sessionStorage.getItem('trOpenLog'); if (lg) { sessionStorage.removeItem('trOpenLog'); setTimeout(() => openLogId(lg), 60); } } catch (e) {} // da Oggi > Completati
  try { if (sessionStorage.getItem('trFocusWk')) { openW = null; exK = null; drawClient._r = 1; sessionStorage.removeItem('trOpen'); } } catch (e) {} // aperto dal messaggio del coach: prima l'elenco col programma nuovo
  if (openW) return drawSession();
  if (!drawClient._r) { drawClient._r = 1; try { const so = JSON.parse(sessionStorage.getItem('trOpen') || 'null'); const w = so && WK.concat(ARCH).find(x => x.id === so.w); if (w) { openW = w; exK = Number.isInteger(so.k) ? so.k : null; drawSession(); setTimeout(() => scrollTo(0, so.y || 0), 80); return; } } catch (e) {} }
  const solo = !prof.pro_id;
  if (solo) {
    trBadge();
    const own = WK.filter(w => w.pro_id === me.id), past = WK.filter(w => w.pro_id !== me.id);
    box.innerHTML = `<h1>I tuoi allenamenti</h1><p class="sub">Modalità autonoma: crei tu le tue schede dalla libreria esercizi e registri serie e carichi. I tuoi dati restano tuoi.</p>
    <div class="tr-row"><button type="button" class="btn" data-solo-create data-sw="new">+ Crea la tua scheda</button></div>
    <h2 style="font-size:18px;margin-top:18px">Le tue schede</h2>
    ${own.length ? `<div class="tr-list">${own.map(w => `<div class="tr-it"><button type="button" class="grow" data-w="${w.id}" style="all:unset;cursor:pointer;flex:1"><b>${esc(w.name)}</b><small>${(w.items || []).length} esercizi</small></button><button type="button" class="chip" data-solo-create data-sw="dup:${w.id}">Duplica</button><button type="button" class="chip" data-solo-create data-sw="del:${w.id}">Elimina</button></div>`).join('')}</div>` : '<p class="note">Nessuna scheda tua per ora: creane una dalla libreria.</p>'}
    ${past.length ? `<h2 style="font-size:18px;margin-top:18px">Schede del percorso precedente</h2><div class="tr-list">${past.map(w => `<button type="button" class="tr-it" data-w="${w.id}"><span class="grow"><b>${esc(w.name)}</b><small>${(w.items || []).length} esercizi · puoi ancora eseguirla</small></span></button>`).join('')}</div>` : ''}
    ${LOGS.length ? `<h2 style="font-size:18px;margin-top:24px">Storico allenamenti</h2><div class="tr-list">${LOGS.slice(0, 60).map(l => `<div class="tr-it" data-s="${esc(logSess(l) + ' ' + logProg(l) + ' ' + (l.name || ''))}" data-logrow="${l.id}" style="flex-wrap:wrap"><span class="tr-ic">✓</span><span class="grow" style="flex:1 1 200px"><b>${esc(logSess(l))}</b><small>${logProg(l) ? esc(logProg(l)) + ' · ' : ''}${fmtD(l.done_at)} · ${(l.data || []).reduce((a, x) => a + (x.sets || []).filter(s => s.done).length, 0)} serie${logFeel(l).length ? ' · ' + esc(logFeel(l).join(' ')) : ''}</small></span>${logBtn(l)}${window.SHARE ? `<button type="button" class="chip" data-share="${l.id}" aria-label="Condividi">Condividi</button>` : ''}</div>`).join('')}</div>` : ''}`;
    box.onclick = async e => {
      const sh = e.target.closest('[data-share]'); if (sh) { const l = LOGS.find(x => x.id === +sh.dataset.share); if (l && window.SHARE) window.SHARE.open(l, LOGS); return; }
      const lo = logHit(e); if (lo) return openLogId(lo);
      const sw = e.target.closest('[data-sw]');
      if (sw) { const [a, id] = sw.dataset.sw.split(':');
        if (a === 'new') return soloEditor(null);
        if (a === 'dup') { const w = WK.find(x => x.id === +id); if (!w) return; const r = await sb.from('workouts').insert({ pro_id: me.id, client_id: me.id, name: w.name + ' (copia)', note: w.note || '', items: w.items || [] }); if (r.error) return toast('Non duplicata: ' + r.error.message); await loadClient(); toast('Scheda duplicata'); return drawClient(); }
        if (a === 'del') { if (sw.dataset.sure !== '1') { sw.dataset.sure = '1'; sw.textContent = 'Tocca di nuovo per eliminare'; return; } const r = await sb.from('workouts').delete().eq('id', +id).eq('pro_id', me.id); if (r.error) return toast('Non eliminata: ' + r.error.message); await loadClient(); toast('Scheda eliminata'); return drawClient(); }
        return; }
      const b = e.target.closest('[data-w]'); if (b) { openW = WK.find(w => w.id === +b.dataset.w); exK = null; sessionStorage.setItem('trOpen', JSON.stringify({ w: openW.id, y: 0 })); drawSession(); scrollTo(0, 0); } };
    return;
  }
  trBadge(); drSweep();
  const RN = {}; NOTES.filter(x => x.sender && x.sender !== me.id && !x.read_at).forEach(x => { (RN[x.exercise_id] = RN[x.exercise_id] || []).push(x); });
  const wInfo = w => PROG.planInfo(w.start_date, w.weeks || 1);
  // aperto dal messaggio del coach (planmsg.js): apro e porto in vista il programma appena inviato
  let fk = null; try { const f = JSON.parse(sessionStorage.getItem('trFocusWk') || 'null'); if (Array.isArray(f) && window.CYC) { sessionStorage.removeItem('trFocusWk');
    const G = CYC.groups(WK), mc = G.find(m => m.mesos.some(g => g.W.some(w => f.includes(w.id)))), g = mc && mc.mesos.find(g => g.W.some(w => f.includes(w.id)));
    if (g) { const st = CYC.tree.st || (CYC.tree.st = {}); fk = 'm' + g.key; st[fk] = true; if (mc.id) st['M' + mc.id] = true; } } } catch (e) {}
  const SPL = window.CYC && CYC.nowSplit ? CYC.nowSplit(WK) : null, ARCH2 = SPL ? SPL.past.concat(ARCH) : ARCH; // allenamento da svolgere in vista, il resto in archivio
  box.innerHTML = `<h1>I tuoi allenamenti</h1><p class="sub trIntro">Qui c'è l'allenamento da svolgere: toccalo per vedere gli esercizi e registrare serie e carichi, il coach lo vede appena chiudi. I programmi già fatti sono nell'archivio, chiuso qui sotto.</p>
  ${Object.keys(RN).length ? `<h2 style="font-size:18px">Risposte del coach da leggere</h2><div class="tr-list" style="margin-bottom:18px">${Object.entries(RN).map(([ex, L]) => `<button type="button" class="tr-it tr-new" data-thc="${ex}"><span class="tr-ic">💬</span><span class="grow"><b>${esc((exById(ex) || {}).name || 'Esercizio')}</b><small>${esc(String(noteBody(L[0]) || '📎 Allegato').slice(0, 90))}</small></span><span class="tr-b">${L.length}</span></button>`).join('')}</div>` : ''}
  ${oldHtml()}<div id="trTree">${(window.CYC && trNowHtml(SPL)) || `<p class="note">${ARCH2.length ? 'Nessun programma attivo in questo momento: i precedenti sono nell\'archivio qui sotto.' : 'Il tuo coach non ti ha ancora assegnato schede.'}</p>`}</div>
  ${ARCH2.length && window.CYC ? `<details class="trArch" style="margin-top:22px"><summary style="cursor:pointer;font-weight:700;font-size:18px">📦 Archivio <small style="font-weight:400;font-size:13px;color:var(--mut,#666)">· ${(n => n === 1 ? '1 programma precedente' : n + ' programmi precedenti')(archiveClusters(ARCH2).length)}</small></summary><p class="note" style="margin:6px 0 10px">I programmi che hai già fatto, per il tuo storico. Quello da seguire adesso è sopra.</p><div id="trArchT">${archiveHtml(ARCH2)}</div></details>` : ''}
  ${LOGS.length ? `<h2 style="font-size:18px;margin-top:24px">Storico allenamenti</h2><div class="tr-list">${LOGS.slice(0, 60).map(l => `<div class="tr-it" data-s="${esc(logSess(l) + ' ' + logProg(l) + ' ' + (l.name || ''))}" data-logrow="${l.id}" style="flex-wrap:wrap"><span class="tr-ic">✓</span><span class="grow" style="flex:1 1 200px"><b>${esc(logSess(l))}</b><small>${logProg(l) ? esc(logProg(l)) + ' · ' : ''}${fmtD(l.done_at)} · ${(l.data || []).reduce((a, x) => a + (x.sets || []).filter(s => s.done).length, 0)} serie${l.seen_at ? ' · visto dal coach' : ''}${logEdited(l) ? ' · modificato' : ''}</small></span>${logBtn(l)}${(l.data || []).length ? `<button type="button" class="chip" data-late="${l.id}">📹 Video</button>` : ''}${window.SHARE ? `<button type="button" class="chip" data-share="${l.id}" aria-label="Condividi">Condividi</button>` : ''}</div>`).join('')}</div>` : ''}`;
  if (window.PLANTAB) PLANTAB.sw($('trTree'), { kind: 'wk', cid: me.id, ver: WK.concat(ARCH).map(w => w.id + ':' + (w.updated_at || '')).join() }); // «Elenco | Tabella» (plantab.js)
  const tr = $('trTree'); if (tr && window.CYC) CYC.bindTree(tr, () => WK, { pro: false, view: trCliView(), rerender: () => drawClient(), open: (w, k) => { PROG.selWk('ex' + w.id, k); openW = w; exK = null; sessionStorage.setItem('trOpen', JSON.stringify({ w: w.id, y: 0 })); drawSession(); scrollTo(0, 0); } });
  const ta = $('trArchT'); if (ta && window.CYC) CYC.bindTree(ta, () => ARCH2, { pro: false, rerender: () => drawClient(), open: (w, k) => { PROG.selWk('ex' + w.id, k); openW = w; exK = null; sessionStorage.setItem('trOpen', JSON.stringify({ w: w.id, y: 0 })); drawSession(); scrollTo(0, 0); } });
  if (fk) setTimeout(() => { const el = [...document.querySelectorAll('#trTree details.cyM')].find(d => d.dataset.st === fk); if (el) { for (let d = el; d; d = d.parentElement && d.parentElement.closest('details')) d.open = true; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.add('psFlash'); setTimeout(() => el.classList.remove('psFlash'), 1600); } }, 60);
  box.onclick = e => { const od = e.target.closest('[data-old] button'); if (od) return oldAct(od); const lo = logHit(e); if (lo) return openLogId(lo); const tc = e.target.closest('[data-thc]'); if (tc) return thread(me.id, +tc.dataset.thc); const lt = e.target.closest('[data-late]'); if (lt) { const l = LOGS.find(x => x.id === +lt.dataset.late); if (l) lateMedia(l); return; } const sh = e.target.closest('[data-share]'); if (sh) { const l = LOGS.find(x => x.id === +sh.dataset.share); if (l && window.SHARE) window.SHARE.open(l, LOGS); return; } const b = e.target.closest('[data-w]'); if (b) { openW = WK.find(w => w.id === +b.dataset.w); exK = null; sessionStorage.setItem('trOpen', JSON.stringify({ w: openW.id, y: 0 })); drawSession(); scrollTo(0, 0); } };
}
const wkOf = w => PROG.wkSel('ex' + w.id, w.start_date, w.weeks || 1);
/* r340 (Davide 27/12): la settimana registrata è quella del calendario. Se la scheda aperta è di un'altra settimana (scorrimento, frecce,
   app lasciata aperta) si chiede prima di cominciare e, per le bozze già iniziate, prima di registrare. S.wkOk = settimana scelta apposta.
   Il giorno che conta è quello in cui l'allenamento è cominciato (S.t0), così a cavallo della mezzanotte non cambia. */
const wkCal = (w, at) => { // settimana del calendario in quel momento; null = programma di una settimana, non iniziato o concluso
  if (!w || !(w.weeks > 1) || !w.start_date) return null; const d = new Date(at || Date.now()); d.setHours(12, 0, 0, 0);
  const n = Math.round((d - new Date(w.start_date + 'T12:00:00')) / 864e5); return n < 0 || n >= w.weeks * 7 ? null : Math.floor(n / 7); };
const wkBegan = S => (S && (S.t0 || S.firstStartedAt || S.startedAt)) || 0;
function wkAsk(k, cal, fin) { // → settimana scelta, null se chiude senza scegliere
  return new Promise(res => {
    const o = overlay(`<h2>Quale settimana?</h2><p>${fin ? `Le serie sono nella scheda della settimana ${k + 1}, ma il giorno dell'allenamento cade nella settimana ${cal + 1}.` : `Stai guardando la settimana ${k + 1}. Oggi sei alla settimana ${cal + 1}.`}</p>
      <div class="tr-ft" style="flex-wrap:wrap"><button type="button" class="btn" data-wka="${cal}">${fin ? 'Registra come' : 'Fai la'} settimana ${cal + 1}</button><button type="button" class="chip" data-wka="${k}">${fin ? 'Era proprio' : 'Voglio fare'} la settimana ${k + 1}</button></div>`);
    let v = null; const mo = new MutationObserver(() => { if (!o.isConnected) { mo.disconnect(); res(v); } }); mo.observe(document.body, { childList: true });
    o.addEventListener('click', e => { const b = e.target.closest('[data-wka]'); if (b) { v = +b.dataset.wka; o.remove(); } });
  });
}
// allenamento già cominciato in un'altra settimana (es. dopo la mezzanotte della domenica): si riapre quello, non una scheda vuota
function wkResume(w) {
  if (!w || !(w.weeks > 1)) return; const k = wkOf(w); if (k !== wkCal(w)) return; const pre = 'trDraft:' + me.id + ':' + w.id + ':w';
  if (drDone(lsJ(pre + k))) return;
  const L = [...Array(w.weeks).keys()].filter(j => j !== k).map(j => ({ j, S: lsJ(pre + j) })).filter(x => drDone(x.S) && drAt(x.S) && !drStale(x.S)).sort((a, b) => drAt(b.S) - drAt(a.S));
  if (L[0]) PROG.selWk('ex' + w.id, L[0].j);
}
// allenamento cominciato: uno scorrimento laterale non cambia più settimana (Mirko 27/12, sedute finite in «sett. 6»); restano frecce e barra
// bozze riprese dal server (memoria del telefono svuotata, altro dispositivo): entrano nella scheda aperta senza interrompere chi scrive
addEventListener('dc-live', e => {
  if (!me || prof.role === 'pro' || !box || box.hidden || !e.detail.keys.some(k => /^(trDraft:|trOld:|trCorrAck:|wuDone:)/.test(k))) return;
  if (curS && e.detail.keys.includes(curS.key)) { const n = lsJ(curS.key); if (n) Object.assign(curS.S, n); }
  const go = () => { if (trEndW || box.hidden || box.querySelector('#trReport .tr-report b')) return; if (openW) drawSession(); else drawClient(); };
  const a = document.activeElement; if (a && box.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) a.addEventListener('blur', () => setTimeout(go, 60), { once: true }); else go();
});
window.TRHOLD = () => !!(openW && curS && (exK != null || curS.S.startedAt || drDone(curS.S)));
addEventListener('dc-week', e => { if (openW && e.detail.key === 'ex' + openW.id && !box.hidden) drawSession(); });
box.setAttribute('data-wkarea', '');
function effW(w) { // la scheda con i valori della settimana in corso
  if (!w || !(w.weeks > 1)) return w;
  const k = wkOf(w);
  return { ...w, _wk: k, items: (w.items || []).map(i => { const x = i.weeks && i.weeks[k]; const ex = window.EXSWAP ? EXSWAP.at(i, k) : i.ex; return x ? { ...i, ex, sets: x.sets, reps: x.reps, load: x.load, rpe: x.rpe, rest: x.rest !== '' && x.rest != null ? x.rest : i.rest, pct: x.pct !== '' && x.pct != null ? x.pct : i.pct, note: x.note && x.note !== 'Scarico' ? (i.note ? i.note + ' · ' : '') + x.note : i.note, _prog: !!i.prog, _deload: x.deload } : { ...i, ex }; }) };
}
/* recupero: conto alla rovescia quando spunti una serie */
let restI = 0;
/* r367 (Tiziano 30/12): il recupero si legge sotto le serie, non solo in cima all'esercizio, e il conto alla rovescia scorre anche lì */
const fmtRest = s => { const n = +s; if (!(n > 0)) return String(s || ''); const m = Math.floor(n / 60), r = Math.round(n % 60); return m ? m + ' min' + (r ? ' ' + r + ' s' : '') : r + ' s'; };
const restRow = it => it.rest && String(it.rest) !== '0' ? `<div class="trRc" data-rc-rest="${esc(it.rest)}" data-pt-keep><span>Recupero tra le serie: <b data-rct>${esc(fmtRest(it.rest))}</b></span>${+it.rest > 0 ? '<button type="button" class="chip" data-rcgo>⏱ Avvia</button>' : ''}</div>` : '';
function restIn(r) { box && box.querySelectorAll('.tr-ex:not([hidden]) .trRc').forEach(x => { x.classList.toggle('go', r > 0); const b = x.querySelector('[data-rct]'), t = r > 0 ? Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0') : fmtRest(x.dataset.rcRest); if (b && b.textContent !== t) b.textContent = t; }); }
function restT(sec) {
  clearInterval(restI); let el = document.querySelector('body>.tr-rest'); if (el) el.remove(); restIn(0); if (!(sec > 0)) return;
  el = document.createElement('div'); el.className = 'tr-rest'; el.setAttribute('role', 'timer'); document.body.appendChild(el);
  const end = Date.now() + sec * 1000;
  const tick = () => { const r = Math.max(0, Math.round((end - Date.now()) / 1000)); if (!el.isConnected || box.hidden || !openW) { el.remove(); restIn(0); return clearInterval(restI); } restIn(r); el.innerHTML = `<span>Recupero ${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}</span><button type="button" data-rs="15">+15 s</button><button type="button" data-rs="0">Salta</button>`; if (!r) { clearInterval(restI); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} setTimeout(() => el.remove(), 1500); } };
  el.onclick = e => { const b = e.target.closest('[data-rs]'); if (!b) return; e.stopPropagation(); const a = +b.dataset.rs; if (!a) { clearInterval(restI); el.remove(); restIn(0); } else restT(Math.max(0, Math.round((end - Date.now()) / 1000)) + a); };
  tick(); restI = setInterval(tick, 500);
}
/* apertura di un esercizio (Prossimo, ‹ ›, riquadro): titolo in alto e video subito sotto, che parte da solo muto */
// tastiera chiusa prima di un avviso: su iPhone altrimenti la finestra può finire fuori schermo
const kbShut = () => window.KBFIX && KBFIX.close() ? new Promise(r => setTimeout(r, 350)) : null;
function toEx(k) {
  const ex = box.querySelector(`.tr-ex[data-k="${k}"]`); if (!ex) return scrollTo(0, 0);
  const top = () => Math.max(0, ex.getBoundingClientRect().top + scrollY - 10);
  scrollTo(0, top());
  requestAnimationFrame(() => { if (Math.abs(ex.getBoundingClientRect().top - 10) > 4) scrollTo(0, top()); });
  // r377 (punto 7): a esecuzione iniziata, video e descrizione restano chiusi (apribili in finestrella richiudibile)
  if (curS && curS.S && curS.S.startedAt) return;
  // prima di iniziare l'esecuzione: anteprima video e tecnica aperti come sempre
  const fold = ex.querySelector('.tr-fold'); if (fold && fold.hidden) { fold.hidden = false; const fb = ex.querySelector('[data-fold]'); if (fb) { fb.textContent = 'Nascondi video e tecnica ▴'; fb.setAttribute('aria-expanded', 'true'); try { localStorage.setItem('trFold', JSON.stringify(foldGet().filter(x => x !== +fb.dataset.fold))); } catch (e) {} } }
  const pl = ex.querySelector('.tr-vid [data-play]'); if (pl && !(navigator.connection && navigator.connection.saveData)) { const u = pl.dataset.play; pl.dataset.play = u + (u.includes('mute=') ? '' : '&mute=1'); pl.click(); }
  ex.querySelectorAll('video.xdv').forEach(v => { v.muted = true; const go = () => v.play().catch(() => {}); go(); v.addEventListener('canplay', go, { once: true }); });
}

/* Sessione guidata (Mirko, 18/12): stato nella bozza esistente, ripresa dopo menu/chiusura. */
let guidedI=0;
/* r226 (19/12): sessione in chiusura dopo «Invia report e termina»: nessun ridisegno cancella il report a schermo (faccine comprese). */
let trEndW=0;
// scheda già svolta: da qui si rientra in quello registrato invece di ricominciare da capo
const doneBan = w => { const l = LOGS.find(x => x.workout_id === w.id && x.client_id === me.id && (x.data || []).length); return l ? `<div class="trDoneB" data-pt-keep><span class="grow">Hai già svolto questo allenamento: ${fmtD(l.done_at)}.</span><button type="button" class="chip" data-logopen="${l.id}">✎ Rivedi e modifica</button>${window.SHARE ? `<button type="button" class="chip" data-share="${l.id}">📤 Condividi</button>` : ''}</div>` : ''; };
const fmtDur=sec=>{sec=Math.max(0,Math.round(sec||0));return Math.floor(sec/3600)?Math.floor(sec/3600)+':'+String(Math.floor(sec%3600/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'):Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')};
const sessElapsed=S=>S&&S.startedAt?((S.elapsedBase||0)+(S.pausedAt?0:(Date.now()-S.startedAt)/1000)):(S&&S.elapsedBase||0);
const fmtWhen=ts=>ts?new Date(ts).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const sessWall=S=>S&&S.firstStartedAt?Math.max(0,(Date.now()-S.firstStartedAt)/1000):sessElapsed(S);
const sessPaused=S=>Math.max(0,sessWall(S)-sessElapsed(S));
const noteCount=(exId,clientId)=>NOTES.filter(n=>+n.exercise_id===+exId&&(!clientId||n.client_id===clientId)&&!/^\[correzione archiviata\]/i.test(String(n.body||''))&&(String(n.body||'').trim()||n.file_name||n.file_path)).length;
const noteBadge=(exId,clientId)=>{const n=noteCount(exId,clientId);return n?`<span class="tr-nb" data-note-badge="${exId}" aria-label="${n} note o allegati">${n}</span>`:''};
function guidedBar(S,w){const tot=setsTot(S),dn=S.items.reduce((a,x)=>a+x.sets.filter(y=>y.done).length,0);
 let fold=false;try{fold=localStorage.getItem('trGuidedFold')==='1'}catch(e){}
 const times=S.firstStartedAt?`Iniziato ${fmtWhen(S.firstStartedAt)}${S.pausedAt?' · in pausa dal '+fmtWhen(S.pausedAt):S.lastResumedAt?' · ripreso '+fmtWhen(S.lastResumedAt):''} · effettivo ${fmtDur(sessElapsed(S))} · totale ${fmtDur(sessWall(S))}${sessPaused(S)>59?' · pausa '+fmtDur(sessPaused(S)):''}`:'';
 if(fold)return `<div class="tr-guided fold" data-guided-bar data-pt-keep><span class="grow"><span class="trTimer" data-sess-timer>${fmtDur(sessElapsed(S))}</span><b>${S.pausedAt?'Allenamento in pausa':'Allenamento in corso'}</b><small>${dn}/${tot} serie${skipTxt(S)}</small></span><button type="button" class="chip" data-sess-fold="0" aria-expanded="false">Espandi ▾</button></div>`;
 return `<div class="tr-guided" data-guided-bar data-pt-keep><span class="grow"><span class="trTimer" data-sess-timer>${fmtDur(sessElapsed(S))}</span><b>${S.pausedAt?'Allenamento in pausa':S.startedAt?'Allenamento in corso':'Sessione guidata'}</b><small>${dn}/${tot} serie completate${skipTxt(S)} · salvataggio automatico${times?'<br>'+times:''}</small></span><button type="button" class="chip" data-sess-fold="1" aria-expanded="true">Riduci ▴</button>${S.startedAt?`<button type="button" class="chip" data-sess-pause>${S.pausedAt?'▶ Riprendi allenamento':'Pausa'}</button><button type="button" class="btn" data-sess-next>Avanti ›</button><button type="button" class="chip" data-sess-end>■ Termina</button>`:`<button type="button" class="btn" data-sess-start>▶ Inizia allenamento</button>`}</div>`}
function startGuidedTimer(S){clearInterval(guidedI);if(!S.startedAt||S.pausedAt)return;guidedI=setInterval(()=>{const el=box.querySelector('[data-sess-timer]');if(!el||box.hidden||!openW){clearInterval(guidedI);return}el.textContent=fmtDur(sessElapsed(S))},1000)}
const corrAckKey=id=>'trCorrAck:'+me.id+':'+id;
function pinnedCorrection(exId){const L=NOTES.filter(n=>+n.exercise_id===+exId&&n.sender&&n.sender!==me.id&&noteBody(n).trim()).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));const n=L[0];if(!n||/^\[correzione archiviata\]/i.test(n.body))return null;try{if(localStorage.getItem(corrAckKey(n.id)))return null}catch(e){}return n}
function correctionHtml(exId){const n=pinnedCorrection(exId);if(!n)return '';return `<div class="tr-corr" data-correction="${n.id}"><b>📌 Correzione Davide</b>\n${esc(noteBody(n))}<small>${fmtD(n.created_at)}${n.workout_id?' · riferimento scheda #'+esc(n.workout_id):''} · resta qui finché non confermi di averla applicata</small><div class="tr-row"><button type="button" class="chip" data-corr-ack="${n.id}">✓ Conferma applicata</button><button type="button" class="chip" data-th="${exId}">Apri note${noteBadge(exId,me.id)}</button></div></div>`}
/* r339 (Mirko 27/12): storico dell'esercizio con tutte le volte e tutte le serie (frecce e scorrimento, la posizione resta ai ridisegni),
   numeri scritti per esteso e nota dell'ultima volta rimostrata. OLDL = allenamenti oltre gli ultimi 60, letti in sottofondo. */
let OLDL=[];const HPOS={},HMAX=40;
const isSecs=reps=>/["″”]|\d\s*(s|sec|secondi)\b/i.test(String(reps||''));
function exRows(exId){const ids=new Set(LOGS.map(l=>l.id)),rows=[];LOGS.concat(OLDL.filter(l=>!ids.has(l.id))).filter(l=>!l.client_id||l.client_id===me.id).sort((a,b)=>new Date(b.done_at)-new Date(a.done_at)).forEach(l=>(l.data||[]).forEach(x=>{if(+x.ex!==+exId)return;const sets=(x.sets||[]).map((y,j)=>({...y,n:j+1})).filter(y=>y.done||(y.reps!==''&&y.reps!=null)),note=String(x.note||'').trim();if(sets.length||note)rows.push({l,x,sets,note})}));return rows}
function hSetTxt(y,secs){const kg=+String(y.load??'').replace(',','.')||0,n=y.reps===''||y.reps==null?'':String(y.reps);return (kg?String(kg).replace('.',',')+' kg':'')+(kg&&n?' × ':'')+(n?n+(secs?(n==='1'?' secondo':' secondi'):(n==='1'?' ripetizione':' ripetizioni')):kg?'':'fatta')+(y.done?'':' · non spuntata')}
function lastNoteHtml(exId){const rows=exRows(exId),k=rows.findIndex(r=>r.note);let txt='',at='',lab='';
 if(k>=0){txt=rows[k].note;at=rows[k].l.done_at;lab=k?'La tua ultima nota':"La tua nota dell'ultima volta"}
 else{const n=NOTES.filter(n=>+n.exercise_id===+exId&&n.sender===me.id&&noteBody(n).trim()).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))[0];if(n){txt=noteBody(n).trim();at=n.created_at;lab='La tua ultima nota al coach'}}
 return txt?`<div class="tr-lastn"><b>📝 ${lab}</b> <small>${fmtD(at)}</small><div>${esc(txt)}</div></div>`:''}
function exNotesFor(exId){
  return NOTES.filter(n=>+n.exercise_id===+exId&&(!n.client_id||n.client_id===me.id)&&!/^\[correzione archiviata\]/i.test(String(n.body||''))&&(noteBody(n).trim()||n.file_path||n.file_name))
    .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
}
function coachNotesHistHtml(exId){
  const list=exNotesFor(exId);
  if(!list.length) return '';
  const coachN=list.filter(n=>n.sender&&n.sender!==me.id).length;
  const lbl=coachN?`Commenti, vocali e valutazioni (${list.length} · ${coachN} del coach)`:`Note e allegati sull'esercizio (${list.length})`;
  return `<details class="tr-hist-coach" data-exnotes="${exId}"${coachN?' open':''}><summary style="cursor:pointer;font-weight:700;font-size:14px">💬 ${esc(lbl)}</summary>${list.map(n=>{
    const isMe=n.sender===me.id, body=noteBody(n).trim();
    return `<div class="tr-hist-cn${isMe?' me':''}"><small><b>${isMe?'Tu':'Coach'}</b> · ${fmtD(n.created_at)}</small>${body?`<div>${esc(body)}</div>`:''}${n.file_path?fileHtml(n.file_path,n.file_name,n.file_type):''}</div>`;
  }).join('')}</details>`;
}
function historyHtml(exId,secs){const all=exRows(exId),cNotes=coachNotesHistHtml(exId);if(!all.length)return `<div class="tr-hist"><div class="tr-hist-h"><b>Storico esercizio</b><small>Nessuna prestazione registrata</small></div>${cNotes}</div>`;
 const rows=all.slice(0,HMAX),N=rows.length,pos=Math.min(HPOS[exId]||0,N-1);let best=0,bestVol=0;const volOf=S=>S.filter(y=>y.done).reduce((a,y)=>a+(+String(y.load??'').replace(',','.')||0)*(+y.reps||0),0);
 all.forEach(({sets})=>{sets.filter(y=>y.done).forEach(y=>{best=Math.max(best,+String(y.load??'').replace(',','.')||0)});bestVol=Math.max(bestVol,volOf(sets))});
 const sub=[all.length>HMAX?`ultime ${HMAX} volte su ${all.length}`:N>1?`${N} volte registrate`:'1 volta registrata',best?'miglior carico '+String(best).replace('.',',')+' kg':'',bestVol?'miglior volume '+Math.round(bestVol)+' kg':''].filter(Boolean).join(' · ');
 const wkTag=l=>{const m=/\bsett\. (\d+)\s*$/i.exec(String(l.name||''));return m?`<span class="tr-hist-wk">Settimana ${m[1]}</span>`:''};
 const feelTag=l=>{const f=logFeel(l);return f.length?` · ${esc(f.join(' '))}`:(l.feeling?` · valutazione ${l.feeling}/5`:'')};
 return `<div class="tr-hist"><div class="tr-hist-h"><b>Storico esercizio</b><small>${sub}</small></div>${N>1?`<div class="tr-hist-nav"><button type="button" class="chip" data-hp="${exId}|-1" ${pos?'':'disabled'} aria-label="Volta più recente">‹ Più recente</button><span data-hc aria-live="polite">${pos+1} di ${N}</span><button type="button" class="chip" data-hp="${exId}|1" ${pos<N-1?'':'disabled'} aria-label="Volta precedente">Più vecchia ›</button></div>`:''}<div class="tr-hist-track" data-ht="${exId}" tabindex="0" aria-label="Storico prestazioni esercizio, scorri per le volte precedenti">${rows.map(({l,sets,note},i)=>{const vol=volOf(sets);return `<article class="tr-hist-card"><b>${i===0?'Ultima volta · ':''}${fmtD(l.done_at)}</b>${wkTag(l)}<div class="tr-hist-sets">${sets.map(y=>`<span class="tr-hist-set">Serie ${y.n}: ${esc(hSetTxt(y,secs))}</span>`).join('')||'<span class="tr-hist-set">Nessuna serie completata</span>'}</div><small>${vol?`Volume ${Math.round(vol)} kg`:''}${feelTag(l)}</small>${note?`<div class="tr-hist-n"><b>📝 Nota</b> ${esc(note)}</div>`:''}</article>`}).join('')}</div>${cNotes}</div>`}
const histStep=t=>{const a=t.children[0],b=t.children[1];return a&&b?b.offsetLeft-a.offsetLeft:t.clientWidth||1};
function histUi(t,k){const N=t.children.length;HPOS[t.dataset.ht]=k;const h=t.closest('.tr-hist'),c=h.querySelector('[data-hc]');if(!c)return;c.textContent=`${k+1} di ${N}`;const [p,n]=h.querySelectorAll('[data-hp]');p.disabled=!k;n.disabled=k>=N-1}
function histMove(b){const [id,d]=b.dataset.hp.split('|'),t=b.closest('.tr-hist').querySelector('[data-ht]'),k=Math.min(t.children.length-1,Math.max(0,(HPOS[id]||0)+ +d));t._mv=Date.now()+700;t.scrollTo({left:k*histStep(t),behavior:'smooth'});histUi(t,k)}
function histRestore(){box.querySelectorAll('[data-ht]').forEach(t=>{const k=HPOS[t.dataset.ht]||0;if(k&&t.clientWidth)t.scrollLeft=k*histStep(t);if(!t._hs){t._hs=1;let f=0;t.addEventListener('scroll',()=>{if(!t.clientWidth||f)return;f=requestAnimationFrame(()=>{f=0;if(t.isConnected&&t.clientWidth&&!(t._mv>Date.now()))histUi(t,Math.min(t.children.length-1,Math.max(0,Math.round(t.scrollLeft/histStep(t)))))})},{passive:true})}})}
const histBlock=(exId,secs)=>lastNoteHtml(exId)+historyHtml(exId,secs);
// storico più vecchio arrivato in sottofondo: si aggiornano solo i riquadri storico, senza toccare i campi che il cliente sta scrivendo
function histRefresh(){if(box.hidden||!openW)return;box.querySelectorAll('[data-hx]').forEach(el=>{el.innerHTML=histBlock(+el.dataset.hx,el.dataset.secs==='1');hydrate(el)});histRestore()}
const loadOld=()=>{const u=me.id;OLDL=OLDL.filter(l=>l.client_id===u);if(LOGS.length<60)return;sb.from('workout_logs').select('id,client_id,workout_id,name,done_at,data').eq('client_id',u).order('done_at',{ascending:false}).range(60,999).then(r=>{if(r.data&&me&&me.id===u){OLDL=r.data;histRefresh()}},()=>{})};
/* cosa vuol dire il numero grigio nella casella Ripetizioni */
function todayHtml(it){const secs=isSecs(it.reps),reps=String(it.reps||'').trim(),top=range(it.reps)[1],n=+it.sets||0;if(!n&&!reps)return '';
 return `<p class="tr-today"><b>Da fare oggi: ${n} serie${reps?' da '+esc(reps)+(secs?'':/^[\d\s–-]+$/.test(reps)?' ripetizioni':''):''}.</b>${it._deload?' È la settimana di scarico, quindi meno lavoro del solito.':''}${top?` Il numero grigio (${top}) è l'obiettivo di oggi${secs?' in secondi':''}: scrivi quello che fai davvero. Se spunti la serie senza scrivere, viene segnato ${top}.`:''}</p>`}
/* r356 (Mirko 28/12): si cerca dall'esercizio aperto in avanti e solo alla fine si torna a quelli rimasti; un esercizio saltato non torna. */
function nextGuided(S,w,from){const N=S.items.length,a=from>=0&&from<N?from:0;for(let i=0;i<N;i++){const k=(a+i)%N,x=S.items[k];if(x.skip)continue;const j=x.sets.findIndex(y=>!y.done);if(j>=0)return{k,j}}return null}
const setsTot=S=>S.items.reduce((a,x)=>a+(x.skip?x.sets.filter(y=>y.done).length:x.sets.length),0);
const skipN=S=>S.items.filter(x=>x.skip).length;
const skipTxt=S=>{const n=skipN(S);return n?` · ${n} ${n===1?'esercizio saltato':'esercizi saltati'}`:''};
const skTag=x=>x&&x.skipped&&!((x.sets||[]).length&&x.sets.every(s=>s.done))?' <span class="tag trSkT">⤼ saltato</span>':'';
function specHtml(it,ex){const seen=new Set(),labels=new Set(),out=[];const add=(label,value,wide)=>{value=String(value??'').trim();if(!value)return;const k=(label+'|'+value).toLowerCase(),lk=label.toLowerCase();if(seen.has(k))return;if(lk!=='indicazione'&&labels.has(lk))return;seen.add(k);labels.add(lk);out.push(`<span class="tr-spec${wide?' wide':''}" aria-label="${esc(label)} ${esc(value)}"><small>${esc(label)}</small><b>${esc(value)}</b></span>`)};
 add('Serie',it.sets);add('Ripetizioni',it.reps);pmOf(it).forEach(k=>{const v=it[k];if(v!==''&&v!=null)add(PM.find(p=>p.k===k).l.replace(/ \(.*\)/,''),PM.find(p=>p.k===k).t(v))});if(it.rest)add('Recupero',it.rest+' s');
 const tech=String(ex&&ex.notes||'').toLowerCase();
 String(it.note||'').split(/\s*·\s*/).map(x=>x.trim()).filter(Boolean).forEach(seg=>{if(tech.includes(seg.toLowerCase()))return;const m=seg.match(/^([^:]{2,28}):\s*(.+)$/);if(m)add(m[1],m[2],m[2].length>18);else add('Indicazione',seg,seg.length>18)});
 return `<div class="tr-specs" aria-label="Modalità esecutiva prevista">${out.join('')}</div>`}
/* r367 (Tiziano 30/12): serie spuntata e si resta sullo stesso esercizio: si aggiorna solo quello che cambia. Prima si ridisegnava tutta la scheda,
   il video ripartiva, la pagina saltava e il campo in cui stava scrivendo spariva. */
function stepIn(S,w,k){const ex=box.querySelector(`.tr-ex[data-k="${k}"]`),s=S.items[k];if(!ex||!s)return drawSession();
 const cur=s.sets.findIndex(y=>!y.done);ex.querySelectorAll('table.tr-sets tr').forEach((r,j)=>{if(j)r.classList.toggle('tr-cur',S.guided&&j-1===cur)});
 const g=box.querySelector('[data-guided-bar]');if(g){const h=document.createElement('div');h.innerHTML=guidedBar(S,w);const a=g.querySelector('small'),b=h.querySelector('small');if(a&&b)a.innerHTML=b.innerHTML}
 const sk=ex.querySelector('[data-skip]');if(sk){if(cur<0)sk.remove();else sk.textContent=s.sets.some(y=>y.done)?'Salta le serie rimaste':'Salta esercizio'}
 const rp=box.querySelector('#trReport .tr-report');if(rp&&rp.firstChild&&rp.firstChild.nodeType===3)rp.firstChild.data=rp.firstChild.data.replace(/Serie completate \d+\/\d+/,'Serie completate '+S.items.reduce((a,x)=>a+x.sets.filter(y=>y.done).length,0)+'/'+setsTot(S))}
function drawSession() {
  if (openW && trEndW === openW.id && box.querySelector('#trReport')) return;
  drSweep(); if (box._wkR !== openW.id || !PROG.selOf('ex' + openW.id)) { box._wkR = openW.id; wkResume(openW); }
  const w = effW(openW), dKey = draftKey(w.id);
  let S; try { S = JSON.parse(localStorage.getItem(draftKey(w.id)) || 'null'); } catch (e) { S = null; }
  if (S) S.items.forEach(i => { if (i && i.files) i.files = i.files.filter(f => f.path); });
  if (!S) S = { items: w.items.map(i => { const sg = suggest(w, i); return { ex: i.ex, swapped: false, note: '', sets: Array.from({ length: i.sets }, () => ({ load: sg.load ?? '', reps: '', done: false })) }; }), feeling: 0, feelings: [], note: '' };
  S.startedAt=S.startedAt||null;S.elapsedBase=S.elapsedBase||0;S.pausedAt=S.pausedAt||null;S.guided=!!S.guided;S.firstStartedAt=S.firstStartedAt||S.startedAt||null;S.lastResumedAt=S.lastResumedAt||null;S.pauseLog=Array.isArray(S.pauseLog)?S.pauseLog:[];feelList(S);
  const saveS = () => { S.t = Date.now(); if (!S.t0 && (S.firstStartedAt || drDone(S))) S.t0 = S.firstStartedAt || S.t;
    if (w.weeks > 1 && trEndW !== w.id && openW && openW.id === w.id && wkOf(w) !== w._wk && !PROG.selOf('ex' + w.id)) PROG.selWk('ex' + w.id, w._wk); // la settimana è cambiata mentre si allenava: resta quella iniziata
    localStorage.setItem(dKey, JSON.stringify(S)); };
  // prima di cominciare: scheda di un'altra settimana = si chiede (true = si va avanti qui)
  const wkGate = async () => { const c = wkCal(w, wkBegan(S)); if (c == null || w._wk === c || S.wkOk === w._wk || drDone(S)) return true;
    const v = await wkAsk(w._wk, c); if (v == null) return false; if (v === w._wk) { S.wkOk = v; saveS(); return true; }
    PROG.selWk('ex' + w.id, v); drawSession(); return false; };
  const video = e => window.EXLIB ? EXLIB.media(e) : '';
  if (exK != null && !(exK >= 0 && exK < w.items.length)) exK = null;
  const N = w.items.length, det = exK != null;
  const tiles = () => { const T = w.items.map((it, k) => { const s = S.items[k] || { ex: it.ex, sets: [] }; const ex = exById(s.ex) || { name: 'Esercizio' }; const im = window.EXLIB && EXLIB.thumb ? EXLIB.thumb(ex) : ''; const tot = s.sets.length, dn = s.sets.filter(x => x.done).length;
    return `<button type="button" class="tr-tile${tot && dn === tot ? ' ok' : ''}${s.skip ? ' sk' : ''}" data-ek="${k}" data-dck="ex:${s.ex}">${noteBadge(s.ex,me.id)}<span class="tim" data-xvp="${s.ex}" role="button" aria-label="Guarda il video di ${esc(ex.name)}" title="Guarda il video">${(window.EXLIB && EXLIB.prevHtml ? EXLIB.prevHtml(ex, '') : '') || (im ? `<img src="${esc(im)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()"><i>▶</i>` : '🏋️')}<span class="tn">${tot && dn === tot ? '✓' : s.skip ? '⤼' : k + 1}</span></span><span class="ttx"><b>${esc(ex.name)}</b><small>${it.sets} × ${esc(it.reps)}${it.rest ? ' · ' + it.rest + ' s' : ''}</small><small>${s.skip ? '⤼ Saltato' + (dn ? ' · ' + dn + ' serie fatte' : '') : `${dn}/${tot} serie`}</small><span class="tbar"><span style="width:${tot ? Math.round(dn / tot * 100) : 0}%"></span></span></span></button>`; });
    return window.BLK ? BLK.cliTiles(w, T, k => { const x = S.items[k] || { sets: [] }; return { n: x.sets.length, d: x.sets.filter(y => y.done).length, skip: !!x.skip }; }) : `<div class="tr-tiles">${T.join('')}</div>`; };
  const nav = det ? `<div class="tr-nav"><button type="button" class="chip" data-go="${exK - 1}" ${exK ? '' : 'disabled'} aria-label="Esercizio precedente">‹</button><span class="grow">Esercizio ${exK + 1} di ${N}</span><button type="button" class="chip" data-go="${exK + 1}" ${exK < N - 1 ? '' : 'disabled'} aria-label="Esercizio successivo">›</button></div>` : '';
  const wInf = PROG.planInfo(w.start_date, w.weeks || 1), wPh = PROG.exPhase(openW, Math.max(wInf.wk, 0));
  const wBan = wInf.state === 'future' ? `<p class="sub">📅 Scheda programmata: parte il ${wInf.startLbl} (${wInf.inDays === 1 ? 'domani' : 'tra ' + wInf.inDays + ' giorni'}), ${wInf.n} settimane. Questa è l'anteprima della settimana ${(w._wk || 0) + 1}${PROG.exPhase(openW, w._wk || 0) ? ' (fase: ' + esc(PROG.exPhase(openW, w._wk || 0)) + ')' : ''}: puoi già guardare esercizi e video.</p>` : wInf.state === 'done' ? `<p class="sub">Programma concluso il ${wInf.endLbl}. Puoi comunque aprire la scheda e registrarla.</p>` : wPh ? `<p class="sub">Settimana ${wInf.wk + 1} di ${wInf.n} · Fase: ${esc(wPh)}</p>` : '';
  // r339: settimana diversa da quella in corso detta chiaramente, con il ritorno a oggi (serie e spunte sono salvate per settimana)
  const wOff = w.weeks > 1 && wInf.state !== 'future' && wInf.state !== 'done' && wInf.wk >= 0 && (w._wk || 0) !== wInf.wk && wkCal(w, wkBegan(S)) !== w._wk ? `<div class="tr-wkoff" data-pt-keep><span class="grow">Stai guardando la settimana ${(w._wk || 0) + 1}. Oggi sei alla settimana ${wInf.wk + 1} di ${w.weeks}.</span><button type="button" class="chip" data-wknow="${wInf.wk}">Vai alla settimana ${wInf.wk + 1}</button></div>` : '';
  box.innerHTML = `${det ? '<button type="button" class="chip" data-back id="trAll">‹ Tutti gli esercizi</button>' : ''}<button type="button" class="chip" id="trBack"${det ? ' hidden' : ''}>‹ Le tue schede</button>${window.PNAME ? (G => `<p class="note" style="margin:12px 0 0;font-weight:700;letter-spacing:.01em">${esc(PNAME.wk(G))}</p><h1 style="margin-top:2px">${esc(PNAME.sess(w, G))}</h1>`)(PNAME.group(WK, openW)) : `<h1 style="margin-top:12px">${esc(w.name)}</h1>`}${wBan}${det ? '' : doneBan(w) + oldHtml(w.id)}${w.weeks > 1 ? PROG.wkBar('ex' + w.id, w.start_date, w.weeks) : ""}${wOff}${guidedBar(S,w)}${det ? nav + (window.BLK ? BLK.cliTag(w, exK) : '') : (w.note ? `<p class="sub">${esc(w.note)}</p>` : '<p class="sub">Tocca un esercizio per vedere video, tecnica e serie.</p>') + (window.WARM ? WARM.clientHtml(openW, w._wk || 0, exById) : '') + tiles()}
  ${w.items.map((it, k) => { const s = S.items[k] || (S.items[k] = { ex: it.ex, sets: [] }); const ex = exById(s.ex) || { name: 'Esercizio' }, orig = exById(it.ex) || {}; const sg = suggest(w, it); const alts = (orig.alts || []).map(exById).filter(Boolean); const nN = noteCount(s.ex,me.id);
    return `<div class="tr-ex" data-k="${k}"${k === exK ? '' : ' hidden'}${it.blk ? ` data-bk="${esc(it.blk.id)}"` : ''}><h3>${k + 1}. ${esc(ex.name)}${s.swapped ? ' <span class="tag">alternativa</span>' : ''}</h3>
      ${s.skip ? `<div class="trSkB" role="status" data-pt-keep><span class="grow"><b>⤼ Esercizio saltato.</b> Il coach lo vede nel report.</span><button type="button" class="chip" data-unskip="${k}">↩ Riprendi esercizio</button></div>` : ''}${specHtml(it,ex)}
      ${sg.why && !s.swapped ? `<div class="tr-sug">${esc(sg.why)}</div>` : ''}${correctionHtml(s.ex)}<div data-hx="${s.ex}" data-secs="${isSecs(it.reps)?1:0}">${histBlock(s.ex,isSecs(it.reps))}</div>
      ${(() => { const vid = video(ex); const tech = ex.notes || ''; /* r264: descrizione tecnica CoachPlus esatta (ex.notes); nota prescrizione separata nelle specifiche, mai accodata/duplicata */ const v = (vid || '<div class="tr-novid">▶<br>Video non disponibile per questo esercizio</div>') + `<div class="tr-note tr-tech"><b>Descrizione tecnica</b>\n${esc(tech || 'Descrizione tecnica non ancora inserita per questo esercizio.')}</div>`; if (S.startedAt) return `<button type="button" class="tr-fbt" data-vidpop="${k}" aria-haspopup="dialog">▶ Video e descrizione tecnica</button><div class="tr-fold" hidden>${v}</div>`; const f = foldGet().includes(+s.ex); return `<button type="button" class="tr-fbt" data-fold="${s.ex}" aria-expanded="${!f}">${f ? 'Mostra video e tecnica ▾' : 'Nascondi video e tecnica ▴'}</button><div class="tr-fold"${f ? ' hidden' : ''}>${v}</div>`; })()}
      ${todayHtml(it)}<table class="tr-sets"><tr><th>Serie</th><th>Kg</th><th>${isSecs(it.reps)?'Secondi':'Ripetizioni'}</th><th>Fatta</th></tr>${s.sets.map((x, j) => `<tr${S.guided&&!x.done&&s.sets.findIndex(y=>!y.done)===j?' class="tr-cur"':''}><td>${j + 1}</td><td><span class="tr-inpW"><input data-i="${k}" data-j="${j}" data-f="load" value="${esc(x.load)}" inputmode="decimal"><button type="button" class="tr-cp1" data-cp1="${k}|${j}|load" aria-label="Copia o incolla kg serie ${j + 1}" title="Copia nella serie sotto (o incolla se vuoto)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button></span></td><td><span class="tr-inpW"><input data-i="${k}" data-j="${j}" data-f="reps" value="${esc(x.reps)}" inputmode="numeric" placeholder="${esc(range(it.reps)[1] || '')}"><button type="button" class="tr-cp1" data-cp1="${k}|${j}|reps" aria-label="Copia o incolla ripetizioni serie ${j + 1}" title="Copia nella serie sotto (o incolla se vuoto)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button></span></td><td><button type="button" class="chk ${x.done ? 'on' : ''}" data-i="${k}" data-j="${j}" data-done aria-label="Serie fatta"></button></td></tr>`).join('')}</table>${restRow(it)}
      <div class="tr-row"><button type="button" class="chip" data-add="${k}">+ Serie</button>${alts.length || s.swapped ? `<select data-swap="${k}" style="max-width:240px;min-height:40px"><option value="">Cambia con alternativa…</option>${s.swapped ? `<option value="${it.ex}">↩ ${esc(orig.name)}</option>` : ''}${alts.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>` : ''}<label class="chip tr-up">📹 Carica video/foto<input type="file" data-upf="${k}" accept="video/*,image/*" multiple hidden></label><button type="button" class="chip" data-th="${s.ex}">💬 Note e risposte${nN ? `<span class="tr-nb" data-note-badge="${s.ex}">${nN}</span>` : ''}</button></div>
      <div data-med="${k}">${medHtml(s.files, k, upsOf(draftKey(w.id), k))}</div>
      <input type="text" data-i="${k}" data-f="note" value="${esc(s.note)}" placeholder="Nota per il coach su questo esercizio (facoltativa)" style="margin-top:8px">
      <div class="tr-row">${k < N - 1 ? `<button type="button" class="btn" data-go="${k + 1}">Prossimo esercizio ›</button>` : ''}${s.skip || (s.sets.length && s.sets.every(y => y.done)) ? '' : `<button type="button" class="chip" data-skip="${k}">${s.sets.some(y => y.done) ? 'Salta le serie rimaste' : 'Salta esercizio'}</button>`}<button type="button" class="chip" data-go="-1">Tutti gli esercizi</button></div></div>`; }).join('')}
  <div class="c" data-pt-keep><b>Fine allenamento · report generale</b><div id="trReport"><div class="tr-report">Serie completate ${S.items.reduce((a,x)=>a+x.sets.filter(y=>y.done).length,0)}/${setsTot(S)}${skipTxt(S)} · Tempo effettivo ${fmtDur(sessElapsed(S))} · Tempo totale ${fmtDur(sessWall(S))}${sessPaused(S)>59?' · Pausa '+fmtDur(sessPaused(S)):''}${S.firstStartedAt?'<br>Iniziato '+fmtWhen(S.firstStartedAt)+(S.pausedAt?' · in pausa dal '+fmtWhen(S.pausedAt):S.lastResumedAt?' · ripreso '+fmtWhen(S.lastResumedAt):''):''}${feelList(S).length?'<br>Faccine: '+esc(feelList(S).join(' ')):''}</div></div><b>Com'è andata?</b><span class="note"> Puoi segnare più di una faccina.</span>${feelHtml(S)}
    <label for="trSN"><b>Note sull'intera sessione</b></label><textarea id="trSN" rows="3" placeholder="Scrivi qui il report generale per Davide: sensazioni, dolori, cosa è andato bene o male (facoltativo)">${esc(S.note)}</textarea>
    <div class="tr-row"><button type="button" class="btn" id="trEnd">Invia report e termina</button><button type="button" class="chip" id="trRst">Ricomincia</button></div></div>`;
  curS = { key: dKey, S, saveS };
  hydrate(box); histRestore(); if (window.EXLIB && EXLIB.live) EXLIB.live(box); startGuidedTimer(S);
  if (window.WARM && !det) WARM.bindClient(box, openW, w._wk || 0, id => exVideo(exById(id)));
  box.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.share) { const l = LOGS.find(x => x.id === +t.dataset.share); if (l && window.SHARE) window.SHARE.open(l, LOGS); return; }
    if (t.dataset.vidpop != null) { const k = +t.dataset.vidpop, s = S.items[k]; const ex = exById(s && s.ex) || exById(w.items[k] && w.items[k].ex); if (ex) exVideo(ex); return; }
    if (t.dataset.cp1) {
      const [ks, js, f] = t.dataset.cp1.split('|'), k = +ks, j = +js;
      const sets = (S.items[k] && S.items[k].sets) || [], cur = sets[j];
      if (!cur) return;
      const val = String(cur[f] ?? '').trim();
      const exEl = box.querySelector(`.tr-ex[data-k="${k}"]`);
      if (val !== '') {
        try { sessionStorage.setItem('trClip:' + f, val); } catch (err) {}
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val).catch(() => {});
        // 1-click: copia nella serie successiva (se esiste)
        const nxt = sets[j + 1] ? j + 1 : sets.findIndex((y, idx) => idx > j && String(y[f] ?? '').trim() === '');
        if (nxt >= 0 && sets[nxt]) {
          sets[nxt][f] = val; saveS();
          const ni = exEl && exEl.querySelector(`input[data-i="${k}"][data-j="${nxt}"][data-f="${f}"]`);
          if (ni) ni.value = val;
          return toast(`Copiato ${val} nella serie ${nxt + 1}`);
        }
        return toast(`Copiato ${val}`);
      } else {
        // Campo vuoto: incolla con 1 click dalla serie sopra o dall'ultimo valore copiato
        let v = (j > 0 && sets[j - 1] && String(sets[j - 1][f] ?? '').trim()) || '';
        if (!v) { try { v = sessionStorage.getItem('trClip:' + f) || ''; } catch (err) {} }
        if (!v) return toast('Nessun valore da incollare');
        cur[f] = v; saveS();
        const ci = exEl && exEl.querySelector(`input[data-i="${k}"][data-j="${j}"][data-f="${f}"]`);
        if (ci) ci.value = v;
        return toast(`Incollato ${v} nella serie ${j + 1}`);
      }
    }
    if (t.dataset.cpSet != null) {
      const k = +t.dataset.cpSet, sets = (S.items[k] && S.items[k].sets) || [];
      const src = [...sets].reverse().find(y => String(y.load ?? '').trim() !== '' && String(y.reps ?? '').trim() !== '')
        || [...sets].reverse().find(y => String(y.reps ?? '').trim() !== '' || (y.done && String(y.load ?? '').trim() !== ''))
        || [...sets].reverse().find(y => String(y.load ?? '').trim() !== '') || sets[0];
      if (!src) return toast('Nessuna serie da copiare');
      const cp = { load: String(src.load ?? ''), reps: String(src.reps ?? '') };
      try { sessionStorage.setItem('trSetClip', JSON.stringify(cp)); } catch (err) {}
      const txt = [cp.load ? cp.load + ' kg' : '', cp.reps ? cp.reps + ' rip' : ''].filter(Boolean).join(' × ');
      if (navigator.clipboard && navigator.clipboard.writeText && txt) navigator.clipboard.writeText(txt).catch(() => {});
      return toast('Serie copiata' + (txt ? ': ' + txt : ''));
    }
    if (t.dataset.psSet != null) {
      const k = +t.dataset.psSet, sets = (S.items[k] && S.items[k].sets) || [];
      let cp = null; try { cp = JSON.parse(sessionStorage.getItem('trSetClip') || 'null'); } catch (err) {}
      if (!cp) {
        const src = [...sets].reverse().find(y => String(y.load ?? '').trim() !== '' && String(y.reps ?? '').trim() !== '');
        if (src) cp = { load: String(src.load ?? ''), reps: String(src.reps ?? '') };
      }
      if (!cp) return toast('Copia prima una serie');
      const j = sets.findIndex(y => !y.done && String(y.reps ?? '').trim() === '');
      const idx = j >= 0 ? j : Math.max(0, sets.findIndex(y => !y.done));
      if (!sets[idx]) return;
      if (cp.load !== '') sets[idx].load = cp.load;
      if (cp.reps !== '') sets[idx].reps = cp.reps;
      saveS();
      const exEl = box.querySelector(`.tr-ex[data-k="${k}"]`);
      const li = exEl && exEl.querySelector(`input[data-i="${k}"][data-j="${idx}"][data-f="load"]`);
      const ri = exEl && exEl.querySelector(`input[data-i="${k}"][data-j="${idx}"][data-f="reps"]`);
      if (li && cp.load !== '') li.value = cp.load;
      if (ri && cp.reps !== '') ri.value = cp.reps;
      return toast(`Incollato nella serie ${idx + 1}`);
    }
    if (t.dataset.logopen) return openLogId(t.dataset.logopen);
    if (t.closest('[data-old]')) return oldAct(t);
    if (t.dataset.hp) return histMove(t);
    if (t.dataset.wknow != null) { PROG.selWk('ex' + w.id, +t.dataset.wknow); return drawSession(); }
    if (t.dataset.sessFold!=null) { try{localStorage.setItem('trGuidedFold',t.dataset.sessFold)}catch(e){} return drawSession(); }
    if (t.dataset.sessStart!=null||t.id==='trStart') { if(!(await wkGate()))return; if(!S.startedAt){S.startedAt=Date.now();S.firstStartedAt=S.firstStartedAt||S.startedAt;S.guided=true;saveS()} const nx=nextGuided(S,w); exK=nx?nx.k:0; sessionStorage.setItem('trOpen',JSON.stringify({w:w.id,y:0,k:exK})); drawSession(); return toEx(exK); }
    if (t.dataset.sessPause!=null) { if(S.pausedAt){const now=Date.now();S.pauseLog.push({pausedAt:S.pausedAt,resumedAt:now});S.lastResumedAt=now;S.startedAt=now;S.pausedAt=null}else{S.elapsedBase=sessElapsed(S);S.pausedAt=Date.now()} saveS(); return drawSession(); }
    if (t.dataset.sessEnd!=null) { exK=null; drawSession(); const r=$('trReport'); if(r)r.scrollIntoView({behavior:'smooth',block:'start'}); return; } // porta al report con «Invia report e termina»
    if (t.dataset.sessNext!=null) { const nx=nextGuided(S,w,exK); if(!nx){exK=null;drawSession();const r=$('trReport');if(r)r.scrollIntoView({behavior:'smooth'});return} exK=nx.k; sessionStorage.setItem('trOpen',JSON.stringify({w:w.id,y:0,k:exK})); drawSession(); return toEx(exK); }
    if (t.dataset.skip != null) { if (!(await wkGate())) return; const k = +t.dataset.skip, x = S.items[k]; x.skip = Date.now(); saveS(); const nx = nextGuided(S, w, k + 1 < N ? k + 1 : 0); exK = nx ? nx.k : null;
      sessionStorage.setItem('trOpen', JSON.stringify({ w: w.id, y: 0, k: exK })); drawSession(); toast(`${(exById(x.ex) || {}).name || 'Esercizio'}: saltato. Per farlo, riaprilo e tocca «Riprendi esercizio».`);
      if (exK != null) return toEx(exK); const r = $('trReport'); if (r) r.scrollIntoView({ behavior: 'smooth' }); return; }
    if (t.dataset.unskip != null) { delete S.items[+t.dataset.unskip].skip; saveS(); return drawSession(); }
    if (t.dataset.corrAck) { try{localStorage.setItem(corrAckKey(t.dataset.corrAck),'1')}catch(e){} toast('Correzione confermata'); return drawSession(); }
    if (t.dataset.ek != null || t.dataset.go != null || t.id === 'trAll') { const k = t.id === 'trAll' ? -1 : +(t.dataset.ek ?? t.dataset.go); const prev = exK; exK = k >= 0 && k < w.items.length ? k : null; sessionStorage.setItem('trOpen', JSON.stringify({ w: w.id, y: 0, k: exK })); drawSession(); if (exK == null && prev != null) { const el = box.querySelector(`[data-ek="${prev}"]`); if (el) { el.scrollIntoView({ block: 'center' }); return; } } if (exK != null) return toEx(exK); return scrollTo(0, 0); }
    { const bo = window.BLK && t.closest('[data-blko]'); if (bo) return BLK.cliToggle(bo, w.id); }
    if (t.id === 'trBack') { PROG.selWk('ex' + w.id, null); box._wkR = 0; openW = null; exK = null; sessionStorage.removeItem('trOpen'); drawClient(); return scrollTo(0, 0); }
    if (t.dataset.fold) { const id = +t.dataset.fold, L = foldGet(), f = !L.includes(id); localStorage.setItem('trFold', JSON.stringify(f ? L.concat(id) : L.filter(x => x !== id))); box.querySelectorAll(`[data-fold="${id}"]`).forEach(b => { b.textContent = f ? 'Mostra video e tecnica ▾' : 'Nascondi video e tecnica ▴'; b.setAttribute('aria-expanded', String(!f)); b.nextElementSibling.hidden = f; }); return; }
    if (t.dataset.rcgo != null) return restT(+w.items[+t.closest('.tr-ex').dataset.k].rest || 0);
    if (t.dataset.done != null) { if (window.KBFIX) KBFIX.close(); if (!(await wkGate())) return; const x = S.items[+t.dataset.i].sets[+t.dataset.j]; x.done = !x.done; const wasSk = x.done && S.items[+t.dataset.i].skip; if (wasSk) delete S.items[+t.dataset.i].skip; if (x.done && !x.reps) { const it = w.items[+t.dataset.i]; x.reps = String(range(it.reps)[1] || ''); } saveS(); t.classList.toggle('on', x.done); if (x.done) restT(+w.items[+t.dataset.i].rest || 0); const ri = box.querySelector(`input[data-i="${t.dataset.i}"][data-j="${t.dataset.j}"][data-f="reps"]`); if (ri) ri.value = x.reps; if (wasSk && !S.guided) drawSession();
      if (S.guided && x.done) { const nx=nextGuided(S,w,+t.dataset.i); setTimeout(()=>{ if(!openW||openW.id!==w.id||trEndW===w.id)return; if(nx&&nx.k!==exK){exK=nx.k;sessionStorage.setItem('trOpen',JSON.stringify({w:w.id,y:0,k:exK}));drawSession();toEx(exK)} else if(!nx){exK=null;drawSession();const r=$('trReport');if(r)r.scrollIntoView({behavior:'smooth'})} else stepIn(S,w,+t.dataset.i); },650); }
      return; }
    if (t.dataset.add != null) { const s = S.items[+t.dataset.add]; const l = s.sets[s.sets.length - 1] || {}; s.sets.push({ load: l.load ?? '', reps: '', done: false }); saveS(); return drawSession(); }
    if (t.dataset.th) { const ex = +t.dataset.th; return thread(me.id, ex); }
    if (upBtn(t)) return;
    if (t.dataset.rmf) { const [i, n] = t.dataset.rmf.split('|').map(Number); const f = S.items[i].files.splice(n, 1)[0]; saveS(); drawSession();
      if (f && f.note) sb.from('exercise_notes').delete().eq('id', f.note).then(() => {}, () => {}); if (f && f.path) sb.storage.from('files').remove([f.path]).then(() => {}, () => {}); return; }
    if (t.dataset.feelMore != null) { S.note = $('trSN') ? $('trSN').value : S.note; saveS(); return openFeelPicker(S, saveS); }
    if (t.dataset.feel) { S.note = $('trSN') ? $('trSN').value : S.note; toggleFeel(S, t.dataset.feel); saveS(); return drawSession(); }
    if (t.id === 'trRst') { await kbShut(); if (!confirm('Cancellare i dati inseriti per questa scheda?')) return; liveDone(dKey); localStorage.removeItem(dKey); return drawSession(); }
    if (t.id === 'trEnd') {
      S.note = $('trSN').value; saveS(); await kbShut();
      const doneSets=S.items.flatMap(x=>x.sets.filter(y=>y.done)), done=doneSets.length;
      if (!done && !confirm('Non hai spuntato nessuna serie. Chiudere lo stesso?')) return;
      let wkN = w._wk; { const c = wkCal(w, wkBegan(S)); if (c != null && c !== wkN && S.wkOk !== wkN) { wkN = await wkAsk(wkN, c, true); if (wkN == null) return; } }
      const dur=Math.round(sessElapsed(S)), wall=Math.round(sessWall(S)), paused=Math.max(0,wall-dur), vol=Math.round(doneSets.reduce((a,x)=>a+(+String(x.load).replace(',','.')||0)*(+x.reps||0),0));
      const exDone=S.items.filter(x=>x.sets.length&&x.sets.every(y=>y.done)).length;
      const notes=S.items.map((x,k)=>x.note?((exById(x.ex)||{}).name||('Esercizio '+(k+1)))+': '+x.note:'').filter(Boolean);
      const rep=$('trReport'); if(rep)rep.innerHTML=`<div class="tr-report"><b>Report sessione</b><br>Tempo effettivo ${fmtDur(dur)} · totale ${fmtDur(wall)}${paused>59?' · pausa '+fmtDur(paused):''} · Esercizi completati ${exDone}/${S.items.length}${skipTxt(S)} · Serie ${done} · Volume ${vol} kg${feelList(S).length?'<br>Faccine: '+esc(feelList(S).join(' ')):''}${notes.length?'<br>Note: '+esc(notes.join(' · ')):''}${S.note?'<br>'+esc(S.note):''}<br><span data-reg-state>Invio al coach…</span></div>`;
      t.disabled = true; trEndW = w.id;
      try {
        const data = logData(S);
        const note=[dur?'Durata effettiva '+fmtDur(dur):'',wall>dur+59?'totale '+fmtDur(wall)+' (pausa '+fmtDur(paused)+')':'',S.firstStartedAt?'iniziato '+fmtWhen(S.firstStartedAt):'',S.lastResumedAt?'ripreso '+fmtWhen(S.lastResumedAt):'',vol?'Volume '+vol+' kg':'',data.some(x=>x.skipped)?'Saltati: '+data.filter(x=>x.skipped).map(x=>x.name||'Esercizio').join(', '):'',feelList(S).length?'Faccine: '+feelList(S).join(' '):'',S.note].filter(Boolean).join(' · ');
        const row = { workout_id: w.id, client_id: me.id, pro_id: prof.pro_id || me.id, name: w.weeks > 1 ? `${w.name} · sett. ${wkN + 1}` : w.name, data, feeling: S.feeling || null, note };
        const d=await q(sb.from('workout_logs').insert(row).select().single(),15000);
        // video ancora in viaggio: si aggiungono da soli a questo allenamento quando arrivano
        const upK = dKey; FLY.filter(o => o.key === upK).forEach(o => { o.log = d; }); if (window.VIDUP) VIDUP.rekey(upK, 'log:' + d.id);
        { const miss = S.items.map((x, k) => ({ k, L: (x.files || []).filter(f => f.path && !(((d.data || [])[k] || {}).files || []).some(g => g.path === f.path)) })).filter(x => x.L.length); if (miss.length && Array.isArray(d.data)) { miss.forEach(m => { d.data[m.k].files = (d.data[m.k].files || []).concat(m.L.map(f => ({ path: f.path, name: f.name, type: f.type }))); }); sb.from('workout_logs').update({ data: d.data }).eq('id', d.id).then(() => {}, () => {}); } }
        const upN = window.VIDUP ? VIDUP.pending('log:' + d.id) : 0;
        LOGS.unshift(d); liveDone(dKey); localStorage.removeItem(dKey); PROG.selWk('ex' + w.id, null); box._wkR = 0; clearInterval(guidedI);
        if(rep){const st=rep.querySelector('[data-reg-state]');if(st)st.textContent='✓ Registrato · il coach lo vede adesso';}
        toast(upN ? `✓ Registrato. ${upN === 1 ? 'Un video si sta ancora caricando' : upN + ' video si stanno ancora caricando'}: tieni aperta l'app` : '✓ Registrato'); if(window.SHARE)window.SHARE.offer(d,LOGS);
        setTimeout(()=>{trEndW=0;openW=null;exK=null;sessionStorage.removeItem('trOpen');drawClient();scrollTo(0,0)},1600);
      } catch (x) { t.disabled=false; trEndW=0; saveS(); if(rep){const st=rep.querySelector('[data-reg-state]');if(st)st.textContent='Non registrato: dati salvati in bozza, riprova Termina';} toast('Non salvato ('+(x.message||x)+'): dati ancora nella scheda'); }
    }
  };
  box.oninput = e => { const x = e.target; if (x.id==='trSN') { S.note=x.value; saveS(); return; } if (!x.dataset.f) return; const s = S.items[+x.dataset.i]; if (x.dataset.f === 'note') s.note = x.value; else s.sets[+x.dataset.j][x.dataset.f] = x.value; saveS(); };
  box.onpaste = e => handleNumPaste(e, x => { const s = S.items[+x.dataset.i]; if (s && s.sets[+x.dataset.j]) { s.sets[+x.dataset.j][x.dataset.f] = x.value; saveS(); } });
  if (!box._upB) { box._upB = 1; box.addEventListener('change', e => box._upH && box._upH(e)); }
  box._upH = e => {
    const x = e.target; if (x.dataset.upf == null || !x.files.length) return;
    const k = +x.dataset.upf, list = [...x.files]; x.value = '';
    sendMedia(list, { key: dKey, k, ex: S.items[k].ex, workout_id: w.id });
  };
  box.onchange = e => { const x = e.target; if (x.dataset.swap == null || !x.value) return; const k = +x.dataset.swap, it = w.items[k], s = S.items[k]; s.ex = +x.value; s.swapped = +x.value !== +it.ex; delete s.skip; saveS(); drawSession(); };
  if (!S.items.every(Boolean)) saveS();
}

/* ===================== TEMPO REALE ===================== */
function subscribe() {
  if (prof.role !== 'pro') {
    chan = sb.channel('tr-c-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'exercise_notes', filter: `client_id=eq.${me.id}` }, ({ new: n }) => { if (n.sender !== me.id) { NOTES.unshift(n); toast('Il coach ha risposto su un esercizio'); trBadge(); if (!openW && !box.hidden) drawClient(); } })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workouts', filter: `client_id=eq.${me.id}` }, async () => { try { await loadClient(); if (!openW) drawClient(); else if (!WK.some(x => x.id === openW.id)) { openW = null; exK = null; drawClient(); toast('Il coach ha aggiornato le tue schede'); } } catch (e) {} })
      .subscribe();
    return;
  }
  chan = sb.channel('tr-p-' + me.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'workout_logs', filter: `pro_id=eq.${me.id}` }, ({ new: l }) => { LOGS.unshift(l); LOGS.sort(byDone); notify(`${clName(l.client_id)} ha completato ${l.name}`); draw(); })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'workout_logs', filter: `pro_id=eq.${me.id}` }, ({ new: l }) => { const x = LOGS.find(y => y.id === l.id), n = d => (d || []).reduce((a, i) => a + (i.files || []).length, 0); if (!x || !Array.isArray(l.data)) return; const ed = logEdited(l) > logEdited(x) || (l.note || '') !== (x.note || ''); if (ed || n(l.data) > n(x.data)) x.data = l.data; if (ed) { x.note = l.note; x.seen_at = l.seen_at; notify(`${clName(l.client_id)} ha modificato ${l.name}`); draw(); } }) // video arrivati dopo la fine dell'allenamento
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'exercise_notes', filter: `pro_id=eq.${me.id}` }, ({ new: n }) => { if (n.sender === me.id) return; NOTES.unshift(n); notify(`${clName(n.client_id)} ha scritto su ${(exById(n.exercise_id) || {}).name || 'un esercizio'}`); draw(); })
    .subscribe();
}
function notify(m) {
  toast(m);
  try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Meridian', { body: m }); } catch (e) {}
}
})();

/* schermo intero dei video esercizio: vero fullscreen se il dispositivo lo consente, altrimenti video a tutta pagina */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-fs]'); if (!b) return;
  const box = b.closest('.tr-vid'); if (!box) return;
  const exitFake = () => { box.classList.remove('fsx'); document.body.classList.remove('tr-fsx'); b.textContent = '⛶'; b.setAttribute('aria-label', 'Schermo intero'); fsBack(); };
  if (!box.classList.contains('fsx') && !document.fullscreenElement) { fsY = scrollY; const pl = box.querySelector('[data-play]'); if (pl) pl.click(); }
  if (box.classList.contains('fsx')) return exitFake();
  if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (x) {} return; }
  const v = box.querySelector('video');
  try {
    if (!document.fullscreenEnabled) throw 0;
    await box.requestFullscreen();
    try { await screen.orientation.lock('landscape'); } catch (x) {}
    return;
  } catch (x) {}
  try { if (v && v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); return; } } catch (x) {}
  box.classList.add('fsx'); document.body.classList.add('tr-fsx'); b.textContent = '✕'; b.setAttribute('aria-label', 'Chiudi schermo intero');
});
let fsY = null;
function fsBack() { if (fsY == null) return; const y = fsY; fsY = null; [0, 60, 250, 600].forEach(t => setTimeout(() => scrollTo(0, y), t)); }
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) { if (fsY == null) fsY = scrollY; return; } try { screen.orientation.unlock(); } catch (x) {} fsBack(); });
document.addEventListener('webkitfullscreenchange', () => { if (!document.webkitFullscreenElement) fsBack(); else if (fsY == null) fsY = scrollY; });
/* posizione nella scheda aperta: resta anche se l'app si ricarica (es. dopo aver scelto un file) */
let trSc = 0; addEventListener('scroll', () => { clearTimeout(trSc); trSc = setTimeout(() => { if (document.fullscreenElement || document.body.classList.contains('tr-fsx')) return; const box = document.getElementById('tr'); if (!box || box.hidden || !box.querySelector('#trBack')) return; try { const so = JSON.parse(sessionStorage.getItem('trOpen') || 'null'); if (so) { so.y = scrollY; sessionStorage.setItem('trOpen', JSON.stringify(so)); } } catch (e) {} }, 150); }, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.tr-vid.fsx [data-fs]').forEach(b => b.click()); });
