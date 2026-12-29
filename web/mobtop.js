/* r174: smartphone Messaggi/Notifiche diretti alla cartella bianca, senza scritte sopra (Davide 18/12). */
/* Barra superiore + menu hamburger sul telefono, solo professionista (Davide, 2026-12-17, stile CoachPlus).
   Sopra: logo Meridian, Cerca, Messaggi e Notifiche con badge reali (NB.count), avatar account, tre lineette.
   Le tre lineette aprono il menu completo a schermo intero: gruppi a fisarmonica (COACHPRO.groupsNow),
   voci dalla barra esistente (#side a[data-k], icone ed etichette vere), badge reali per voce e gruppo.
   Scelta: sul telefono pro la barra superiore + hamburger SOSTITUISCE la barra inferiore (#tabs nascosta
   solo in questo caso): niente doppioni. Desktop, cliente e tre modalità barra restano invariati. */
(() => {
  const dc = () => window.DC || {};
  const isPro = () => { const p = dc().prof; return !!(p && p.role === 'pro'); };
  const mobile = () => matchMedia('(max-width:900px)').matches;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cnt = k => { try { return window.NB ? NB.count(k) : 0; } catch (e) { return 0; } };
  const st = document.createElement('style');
  st.textContent = `
#mobTop{display:none}
@media (max-width:900px){
 body:is(.mobPro,.mobCli) #mobTop{display:flex;position:fixed;top:0;left:0;right:0;z-index:1200;align-items:center;gap:6px;
  padding:8px 8px;box-sizing:border-box;max-width:100vw;overflow:visible;background:var(--bar,var(--blk,#0b0d12));color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25)}
 body:is(.mobPro,.mobCli) main{padding-top:calc(64px + env(safe-area-inset-top,0px))}
 body.mobCli main{padding-bottom:calc(var(--tabh,64px) + var(--sab,0px) + 12px);min-height:100dvh;box-sizing:border-box}
 body.mobCli .app{grid-template-columns:minmax(0,1fr)!important}body.mobCli main{padding-left:clamp(12px,4vw,18px)!important;padding-right:clamp(12px,4vw,18px)!important;max-width:100%;width:100%;box-sizing:border-box}
 body.mobCli .nsBtn,body.mobCli .accM{display:none!important} /* avatar in barra superiore cliente */
 body.mobCli .ch-wrap{height:calc(100dvh - 64px - var(--tabh,64px) - var(--sab,0px) - 28px)!important;min-height:320px}
 body.mobCli .ch-hd{flex-wrap:nowrap!important;gap:8px;padding:10px}
 body.mobCli .ch-hd .ch-nm{flex:1 1 auto;min-width:90px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 body.mobCli .ch-hd .note{display:none}
 body.mobCli .ch-hd .chip{flex:none;white-space:nowrap;padding:6px 9px}
 body.mobCli .ch-hd .ch-back,body.mobCli .ch-hd .ch-av{flex:none}
 body.mobCli .tabs a{flex:1 1 0!important;min-width:0;font-size:10px;padding:6px 1px}
 body.mobCli .tabs .tabL{white-space:nowrap;line-height:1.1;text-align:center;overflow:hidden;text-overflow:ellipsis;max-width:100%} /* r237: etichetta nella sua casella, mai sopra la vicina */
 /* r285 (Mirko #36): barra a sinistra o a destra sul telefono del cliente: sta sotto la barra in alto e il contenuto le lascia il posto */
 body.mobCli:is(.nv-l,.nv-r) .tabs{top:calc(56px + env(safe-area-inset-top,0px));padding-top:8px;width:72px;box-sizing:border-box}
 body.mobCli:is(.nv-l,.nv-r) .tabs a{flex:0 0 auto!important;width:100%;box-sizing:border-box;min-height:54px}
 body.mobCli:is(.nv-l,.nv-r) .tabs .tabL{white-space:normal;overflow-wrap:anywhere}
 body.mobCli.nv-l:not(.nv-h) main{padding-left:84px!important;padding-right:12px!important}
 body.mobCli.nv-r:not(.nv-h) main{padding-right:84px!important;padding-left:12px!important}
 body.mobCli:is(.nv-l,.nv-r),body.mobCli.nv-h{--tabh:0px}
 body.mobCli:is(.nv-l,.nv-r) .tabs{padding-bottom:calc(56px + var(--sab,0px))} /* posto per il pulsante ✎ in fondo alla barra */
 /* r285 (Federica #25): sul telefono del cliente l'ingranaggio «Personalizza» non resta più in mezzo alla pagina, è nel menu ☰ */
 body.mobCli .layBtn,body.mobCli .ptLineWrap:not(:has(.ptLine>:not(.layBtn))),body.mobCli .ptLine:not(:has(>:not(.layBtn))){display:none!important}
 #mobMenu .mmLay{display:flex;align-items:center;gap:12px;width:100%;background:none;border:0;border-top:1px solid rgba(255,255,255,.18);color:#fff;font:inherit;font-size:16px;font-weight:700;padding:16px 4px;cursor:pointer;text-align:left}
 #mobMenu .mmLay svg{width:21px;height:21px;flex:none}
 body.mobCli.nv-l:not(.nv-h) .bnBack{left:84px}
 /* r288 (Mirko 23/12, telefono): etichette della barra di lato intere, testi e immagini mai più larghi del loro riquadro.
    :where() = peso zero: ogni regola già scritta nelle sezioni continua a vincere. */
 body.mobCli:is(.nv-l,.nv-r) .tabs a{padding:6px 0;letter-spacing:-.35px}
 body.mobCli:is(.nv-l,.nv-r) .tabs .tabL{font-size:min(10px,2.8vw);hyphens:auto}
 :where(body.mobCli main){overflow-wrap:break-word}
 :where(body.mobCli main) :where(img,video,iframe){max-width:100%}
 body.mobCli main .fbMo{max-width:100%;box-sizing:border-box}
 body.mobPro #tabs{display:none!important}
 body.mobPro .bnPill{top:66px;z-index:1100}
 /* r178: la barra laterale e' nascosta sul telefono pro: azzera il padding navpos (92px) che schiacciava tutto a destra */
 body.mobPro .app{grid-template-columns:minmax(0,1fr)!important}
 body.mobPro main{padding-left:clamp(14px,4vw,18px)!important;padding-right:clamp(14px,4vw,18px)!important;max-width:100%;width:100%;box-sizing:border-box;min-width:0}
 body.mobPro main .view,body.mobPro main section{min-width:0;max-width:100%;box-sizing:border-box}
 body.mobPro main h1{padding-right:0!important;max-width:100%;overflow-wrap:anywhere}
 body.mobPro .nsBtn,body.mobPro .accM{display:none!important}
 body.mobPro .bnBack{top:calc(env(safe-area-inset-top,0px) + 66px)!important;left:12px;max-width:calc(100vw - 24px);z-index:1100}
 body.mobPro.bnOn main{padding-top:118px}
 body.mobPro .layBtn{position:static!important;margin:0 0 8px auto}
 body.mobPro .xi,body.mobPro .fbCard,body.mobPro .ntRow{min-width:0;max-width:100%;box-sizing:border-box}
 body.mobPro .xi{flex-wrap:wrap}
 body.mobPro .xi .g,body.mobPro .fbCard .g{min-width:0;flex:1 1 180px}
 @media (max-width:600px){body.mobPro .xi{flex-direction:column;align-items:stretch}body.mobPro .xi .chip,body.mobPro .xi button{width:100%;white-space:normal}}
 #mobTop .mtLogo{display:flex;align-items:center;gap:6px;font-weight:800;font-size:15px;color:#fff;text-decoration:none;margin-right:auto;min-width:0;flex:0 1 auto;white-space:nowrap;overflow:hidden}
 #mobTop .mtLogo img{width:30px;height:30px;border-radius:8px;flex:none}
 @media (max-width:430px){#mobTop .mtLogo{font-size:0}#mobTop .mtLogo img{width:32px;height:32px}}
 #mobTop button svg,#mobMenu .mmFoot button svg{width:21px;height:21px;flex:none;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}#mobMenu .mmFoot button{display:flex;align-items:center;justify-content:center;gap:7px}#mobTop button{position:relative;width:40px;height:40px;flex:none;border:0;border-radius:11px;background:rgba(255,255,255,.14);
  color:#fff;font-size:19px;display:flex;align-items:center;justify-content:center;cursor:pointer}
 #mobTop .mtAv{background:#fff;color:var(--bar,var(--blk,#0b0d12));font-weight:800;font-size:14px;background-size:cover;background-position:center;overflow:hidden}
 #mobTop .mtAv.mtPic{box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55)}
 /* r288: tasti in alto tutti uguali (stessa forma e stesso fondo, anche campanella e account), numeri dentro la barra e mai tagliati */
 #mobTop .mtAv:not(.mtPic){background-color:rgba(255,255,255,.14);color:#fff}
 #mobTop .mtB{position:absolute;top:-4px;right:-4px;z-index:3;background:#e53935;color:#fff;font-size:11px;font-weight:800;
  line-height:17px;min-width:17px;padding:0 4px;box-sizing:border-box;border-radius:99px;text-align:center;box-shadow:0 0 0 1.5px #fff}
 #mobTop .mtS{position:absolute;bottom:-6px;right:-2px;z-index:3;background:#fff;color:#c62828;font-size:9px;font-weight:800;
  line-height:13px;min-width:13px;padding:0 3px;border-radius:99px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.35)}
 #mobMenu .mmS{margin-left:4px;background:rgba(255,255,255,.25);color:#fff;font-size:10px;font-weight:700;
  line-height:15px;min-width:15px;padding:0 4px;border-radius:99px;text-align:center}
 #mobMenu{position:fixed;inset:0;z-index:1500;background:var(--bar,var(--blk,#0b0d12));color:#fff;overflow:auto;
  padding:14px 18px 12px;display:none;box-sizing:border-box}
body:has(#mobMenu.on) :is(#asFab,.ghBar,#fcBtn,.bnPill,.bnBack),body:has(.accS) :is(#asFab,.ghBar,#fcBtn,.bnPill,.bnBack){display:none!important}
#mobMenu .mmHead .mmOut{border:0;border-radius:11px;background:#e53935;color:#fff;font:inherit;font-weight:800;padding:10px 16px;cursor:pointer}
 #mobMenu.on{display:flex;flex-direction:column}
 #mobMenu .mmHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
 #mobMenu .mmX{width:42px;height:42px;border:0;border-radius:11px;background:rgba(255,255,255,.14);color:#fff;font-size:20px;cursor:pointer}
 #mobMenu .mmG{width:100%;display:flex;align-items:center;gap:12px;background:none;border:0;color:#fff;
  font:inherit;font-size:19px;font-weight:700;padding:16px 4px;cursor:pointer;text-align:left}
 #mobMenu .mmG .chev{margin-left:auto;opacity:.8;transition:transform .2s}
 #mobMenu .mmG.open .chev{transform:rotate(180deg)}
 #mobMenu .mmSub{display:none;padding:0 0 8px 38px}
 #mobMenu .mmSub.on{display:block}
 #mobMenu .mmSub a{display:flex;align-items:center;gap:10px;color:#eaf2fb;text-decoration:none;font-size:17px;padding:13px 4px}
 #mobMenu .mmSub a.on{font-weight:800;color:#fff}
 #mobMenu .mmSub a svg{width:20px;height:20px;flex:none}
 #mobMenu .mmFoot{position:sticky;bottom:-1px;box-shadow:0 14px 0 var(--bar,var(--blk,#0b0d12));z-index:2;display:flex;gap:8px;padding:14px 0 calc(10px + var(--sab,0px));background:var(--bar,var(--blk,#0b0d12));border-top:1px solid rgba(255,255,255,.18);margin-top:14px}#mobMenu .mmFoot button{flex:1;min-height:48px;border:1.5px solid rgba(255,255,255,.35);border-radius:13px;background:rgba(255,255,255,.12);color:#fff;font:inherit;font-size:15px;font-weight:800;cursor:pointer}#mobMenu .mmFoot button{min-width:0;padding:6px 8px}@media(max-width:440px){#mobMenu .mmFoot button{font-size:13.5px;gap:5px}#mobMenu .mmFoot button svg{width:18px;height:18px}}#mobMenu .mmFoot{flex-wrap:wrap}#mobMenu .mmFoot button{flex:1 0 auto;min-width:max-content;max-width:100%;box-sizing:border-box;padding:6px 10px;white-space:nowrap} /* r358 (Federica #25): ogni pulsante è largo almeno quanto la sua scritta, se non basta lo spazio va a capo */
 #mobMenu .mmFoot .mmOut{background:#e53935;border-color:#e53935}
 #mobMenu .mmN{margin-left:auto;background:#fff;color:var(--bar,var(--blk,#0b0d12));font-size:12px;font-weight:800;
  line-height:20px;min-width:20px;padding:0 6px;border-radius:99px;text-align:center}

 /* r174 pulizia smartphone: solo cartella bianca, barra superiore resta */
 body.mobClean .bnBack{display:none!important}
 @media (max-width:900px){
  #v-messaggi>h1,#v-messaggi>.sub,#v-messaggi .ch-top,#v-messaggi .layBtn,
  #cp-notifiche>h1,#cp-notifiche>.sub{display:none!important}
  #v-messaggi,#v-notifiche{padding-top:6px}
  #v-messaggi .ch-wrap{height:calc(100dvh - 92px - var(--sab,0px));min-height:420px;border-radius:18px;background:var(--bg);color:var(--ink)}
  #v-messaggi .ch-list,#v-messaggi .ch-th{color:var(--ink)}
  #cp-notifiche{background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:18px;padding:12px;box-sizing:border-box}
  #cp-notifiche .caSeg{margin:0 0 10px}
  #cp-notifiche .ntFlt .chip{display:none!important}
  #cp-notifiche .ntFlt{margin:0 0 8px}
  #cp-notifiche .ntList{margin:0}
  #cp-notifiche .ntRow,#cp-notifiche .note,#cp-notifiche label{color:var(--ink)}
  .mtk,#mtkDay,.amF,.amL{color:var(--ink)}
  .mtk input,.amF input,.amF textarea{background:var(--bg);color:var(--ink)}
 }
}`;
  document.head.appendChild(st);
  const bar = document.createElement('div'); bar.id = 'mobTop';
  bar.innerHTML = `<a class="mtLogo" href="#dashboard"><img src="/icon-192.png" alt="">Meridian</a>
    <button type="button" data-mt="cerca" aria-label="Cerca"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button>
    <button type="button" data-mt="messaggi" aria-label="Messaggi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg></button>
    <button type="button" data-mt="notifiche" aria-label="Notifiche"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></button>
    <button type="button" class="mtAv" data-mt="account" aria-label="Account" aria-expanded="false"></button>
    <button type="button" data-mt="menu" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>`;
  const menu = document.createElement('div'); menu.id = 'mobMenu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Menu');
  document.body.append(bar, menu);
  const pair = k => { try { return window.NB && NB.pair ? NB.pair(k) : { big: cnt(k), small: 0 }; } catch (e) { return { big: cnt(k), small: 0 }; } };
  const badge = (btn, k) => { const p = pair(k);
    let b = btn.querySelector('.mtB'), s = btn.querySelector('.mtS');
    if (p.big > 0) { if (!b) { b = document.createElement('span'); b.className = 'mtB'; btn.appendChild(b); } const t = p.big > 99 ? '99+' : String(p.big); if (b.textContent !== t) b.textContent = t; } /* r297al: solo se cambia */ else if (b) b.remove();
    if (p.small > 0) { if (!s) { s = document.createElement('span'); s.className = 'mtS'; btn.appendChild(s); } const t = p.small > 99 ? '99+' : String(p.small); if (s.textContent !== t) s.textContent = t; } else if (s) s.remove(); };
  function paint() {
    if (document.body.classList.contains('dcBoot')) { // r358: accesso ancora in corso, resta la forma dell'ultima visita
      const s = window.DCSHELL || {}, a = bar.querySelector('.mtAv'); if (!a.textContent && s.ini) a.textContent = s.ini;
      bar.querySelector('.mtLogo').href = (s.c || []).includes('mobPro') ? '#dashboard' : '#oggi'; return; }
    document.body.classList.toggle('mobClean', mobile() && ['#messaggi','#notifiche'].includes(location.hash));
    const on = !!dc().prof && mobile();
    document.body.classList.toggle('mobPro', on && isPro());
    document.body.classList.toggle('mobCli', on && !isPro());
    bar.querySelector('.mtLogo').href = isPro() ? '#dashboard' : '#oggi';
    if (!on) { menu.classList.remove('on'); return; }
    badge(bar.querySelector('[data-mt="messaggi"]'), 'messaggi'); const mb=bar.querySelector('[data-mt="messaggi"]'), mp=pair('messaggi'); mb.title='Messaggi da leggere: '+mp.small+' da '+mp.big+(mp.big===1?' persona':' persone'); mb.setAttribute('aria-label',mb.title);
    badge(bar.querySelector('[data-mt="notifiche"]'), 'notifiche');
    const nb = bar.querySelector('[data-mt="notifiche"]'), np = pair('notifiche');
    nb.title = isPro() ? 'Notifiche principali ' + np.big + ' · Mini ' + np.small : 'Notifiche per te da vedere: ' + np.big;
    nb.setAttribute('aria-label', nb.title);
    const p = dc().prof || {};
    paintAv(bar.querySelector('.mtAv'), p);
    if (menu.classList.contains('on')) paintMenu();
  }
  /* r222 (Davide 19/12): nel tasto account la foto scelta dalla persona (o l'icona scelta), altrimenti le iniziali. */
  const avUrls = {};
  function paintAv(btn, p) {
    const ini = (p.name || 'DS').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const av = p.role !== 'pro' ? String((p.prefs || {}).av || '') : '';
    const pre = av.startsWith('p:') && window.CLX && (CLX.presets || []).find(x => x[0] === av.slice(2));
    const path = !pre && p.avatar_path ? p.avatar_path : '';
    const bucket = p.role === 'pro' ? 'media' : 'files', ck = bucket + ':' + path;
    const url = path ? (avUrls[ck] && avUrls[ck].t > Date.now() ? avUrls[ck].u : '') : '';
    const key = url ? 'u:' + url : pre ? 'p:' + pre[0] : 'i:' + ini;
    if (btn.dataset.avk !== key) {
      btn.dataset.avk = key; btn.classList.toggle('mtPic', !!url);
      btn.style.backgroundImage = url ? `url("${url}")` : ''; btn.style.backgroundColor = pre ? pre[2] : '';
      btn.textContent = url ? '' : pre ? pre[1] : ini;
      btn.title = 'Account'; btn.dataset.ini = ini;
    }
    if (path && !url && (!avUrls[ck] || (!avUrls[ck].wait && avUrls[ck].t <= Date.now())) && dc().sb) {
      avUrls[ck] = { wait: true, t: 0 };
      dc().sb.storage.from(bucket).createSignedUrl(path, 3600).then(r => {
        const u = r && r.data && r.data.signedUrl; avUrls[ck] = u ? { u, t: Date.now() + 50 * 60e3 } : { t: 0 };
        if (u) { const im = new Image(); im.onload = () => paint(); im.onerror = () => { avUrls[ck] = { t: Date.now() + 10 * 60e3, bad: true }; }; im.src = u; }
      }, () => { avUrls[ck] = { t: 0 }; });
    }
  }
  const pageLay = () => [...document.querySelectorAll('.view.on .layBtn')].find(x => !x.closest('.dcSnap'));
  let openSet=null;
  function paintMenu() {
    const side = document.getElementById('side'); if (!side) return;
    const cur = location.hash.slice(1).split('?')[0];
    let groups = (isPro() && window.COACHPRO && COACHPRO.groupsNow) ? COACHPRO.groupsNow() : [];
    if (!groups.length) groups = [['Menu', [...side.querySelectorAll('a[data-k]')].filter(a => !a.hidden).map(a => a.dataset.k)]];
    const item = k => side.querySelector(`a[data-k="${k}"]`);
    const lab = a => (a.dataset.lab || [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')).trim() || a.dataset.k;
    const ic = a => { const s = a.querySelector('svg'); return s ? s.outerHTML : ''; };
    menu.innerHTML = `<div class="mmHead"><span style="font-weight:800;font-size:17px">Meridian</span>
      <button type="button" class="mmX" data-mm="x" aria-label="Chiudi">✕</button></div>` +
      groups.map(([g, ks], gi) => {
        const items = ks.map(item).filter(a => a && !a.hidden);
        if (!items.length) return '';
        const gn = ks.reduce((s, k) => s + (k === 'notifiche' ? 0 : cnt(k)), 0);
        if(!openSet)openSet=new Set(groups.map(([g,ks],i)=>i).filter(i=>i===0||groups[i][1].includes(cur)));
        const open = openSet.has(gi);
        return `<button type="button" class="mmG${open ? ' open' : ''}" data-mm="g" data-gi="${gi}">${esc(g)}${gn ? `<span class="mmN">${gn}</span>` : ''}<span class="chev">⌄</span></button>
        <div class="mmSub${open ? ' on' : ''}" data-sub="${gi}">${items.map(a => { const p = (a.dataset.k === 'messaggi' || a.dataset.k === 'notifiche') ? pair(a.dataset.k) : { big: cnt(a.dataset.k), small: 0 }; return `<a href="#${a.dataset.k}" class="${a.dataset.k === cur ? 'on' : ''}">${ic(a)}${esc(lab(a))}${p.big ? `<span class="mmN">${p.big > 99 ? '99+' : p.big}</span>` : ''}${p.small ? `<span class="mmS">${p.small > 99 ? '99+' : p.small}</span>` : ''}</a>`; }).join('')}</div>`;
      }).join('') + (!isPro() && pageLay() ? `<button type="button" class="mmLay" data-mm="lay"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>Personalizza questa pagina</button>` : '') + (window.INSTALLA && !INSTALLA.installed() ? `<button type="button" class="mmLay" data-mm="inst"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>Scarica l'app Meridian</button>` : '') + `<div class="mmFoot"><button type="button" data-mm="aspetto" aria-label="Impostazioni e Aspetto"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></svg><span>Impostazioni</span></button><button type="button" data-mm="ai"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg><span>La tua AI</span></button><button type="button" class="mmOut" data-mm="out">Esci</button></div>`;
  }
  bar.onclick = e => {
    const b = e.target.closest('[data-mt]'); if (!b) return;
    const act = b.dataset.mt;
    if (act === 'menu') { openSet=null; paintMenu(); menu.classList.add('on'); }
    else if (act === 'cerca') { if (window.NAVSEARCH) NAVSEARCH.open(); }
    else if (act === 'account') { if (window.ACCOUNT) ACCOUNT.toggle(); else { const m = document.querySelector('.accM'); if (m) m.click(); else location.hash = 'profilo'; } }
    else location.hash = act;
  };
  menu.onclick = e => {
    if (e.target.closest('[data-mm="inst"]')) { menu.classList.remove('on'); INSTALLA.show(); return; } // r288: chi ha tolto l'app la riscarica da qui
    if (e.target.closest('[data-mm="lay"]')) { menu.classList.remove('on'); const b = pageLay(); if (b) b.click(); return; }
    const fa = e.target.closest('[data-mm="aspetto"],[data-mm="ai"],[data-mm="out"]');
    if (fa) { menu.classList.remove('on'); if (fa.dataset.mm === 'aspetto' && window.openTheme) openTheme(); else if (fa.dataset.mm === 'ai' && window.openMyAI) openMyAI(); else if (fa.dataset.mm === 'out' && window.ACCOUNT) ACCOUNT.out(); else if (window.ACCOUNT) ACCOUNT.open(); return; }
    const g = e.target.closest('[data-mm="g"]');
    if (g) { const gi=+g.dataset.gi; if(!openSet)openSet=new Set(); const on=!openSet.has(gi); on?openSet.add(gi):openSet.delete(gi); const sub=menu.querySelector(`[data-sub="${gi}"]`); if(sub)sub.classList.toggle('on',on); g.classList.toggle('open',on); g.setAttribute('aria-expanded',on); return; }
    if (e.target.closest('[data-mm="x"]') || e.target.closest('a[href^="#"]')) menu.classList.remove('on');
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') menu.classList.remove('on'); });
  addEventListener('resize', paint);
  addEventListener('hashchange', paint);
  addEventListener('dc-msg-badge', paint);
  addEventListener('dc-photo', () => setTimeout(paint, 300));
  addEventListener('dc-auth', () => setTimeout(paint, 300));
  setInterval(paint, 2000); addEventListener('dc-nb', paint); // il numero cambia subito, senza aspettare il giro
  paint();
})();
