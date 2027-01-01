/* STARFIT (window.STARFIT): stato vero della bilancia Starfit in Dispositivi e nella scheda cliente del coach (Davide 29/12).
   Lo stato viene dal server (rpc hc_status, step 80): quando il telefono si è fatto vivo l'ultima volta, l'ultimo peso ricevuto, l'eventuale problema.
   Una sincronizzazione ferma si vede: mai un «collegato» verde senza un contatto recente.
   Android: Starfit → Health Connect → app Meridian (controllo circa ogni 15 minuti, segno di vita circa ogni ora) → hc_push.
   iPhone: Starfit → Apple Salute → comando gratuito «Meridian Salute» → hc_ios. */
(function () {
  const H = 36e5, STOP_AND = 12, STOP_IOS = 36; // ore senza contatto oltre le quali la scheda dice «interrotta» (di notte Android dirada i controlli)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const when = t => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const kg = v => Number(v).toLocaleString('it-IT', { maximumFractionDigits: 2 }) + ' kg';
  const APPS = { 'com.sec.android.app.shealth': 'Samsung Health', 'com.withings.wiscale2': 'Withings', 'com.google.android.apps.fitness': 'Google Fit', 'com.fitbit.fitbitmobile': 'Google Health (Fitbit)', 'com.huami.watch.hmwatchmanager': 'Zepp', 'com.garmin.android.apps.connectmobile': 'Garmin Connect', 'apple-salute': 'Apple Salute' };
  const isFD = s => /fitdays/i.test(s || ''), isSF = s => /starfit|icomon|fitdays/i.test(s || ''); // stessa bilancia, due app: chi ha FitDays (Mirko, Lorella) scrive come cn.fitdays.fitdays
  const appName = s => isFD(s) ? 'FitDays' : isSF(s) ? 'Starfit' : APPS[s] || s || '';

  /* j = risposta di hc_status, os = 'android' | 'ios' | '' (qualsiasi). Puro: si prova anche in Node. */
  function compute(j, os, now) {
    if (j === undefined) return { k: 'load', t: 'Controllo lo stato…' };
    if (!j || !Array.isArray(j.keys)) return { k: 'unk', t: 'Stato non disponibile', x: 'Non riesco a leggere lo stato adesso. Riprova tra poco.' };
    now = now || (j.now ? new Date(j.now).getTime() : Date.now());
    const x = j.keys.find(y => !os || y.os === os);
    if (!x) return { k: 'off', t: 'Non collegata' };
    const age = t => (now - new Date(t).getTime()) / H, ios = x.os === 'ios';
    const r = { os: x.os, seen: x.seen || null, w: x.w == null ? null : +x.w, at: x.at || null, day: x.day || null, recv: x.recv || null, src: x.src || '' };
    const S = (k, t, tx) => Object.assign(r, { k, t, x: tx || '' });
    if (!x.seen) return age(x.created) < (ios ? 26 : 1) ? S('wait', 'In attesa del primo invio', ios ? 'Il codice è pronto, il comando «Meridian Salute» non ha ancora mandato niente.' : 'Collegamento appena fatto: aspetto il primo controllo del telefono.')
      : S('stop', 'Collegamento non completato', ios ? 'Il codice è stato creato il ' + when(x.created) + ', ma il comando «Meridian Salute» non ha mai mandato dati.' : 'Il telefono è stato collegato il ' + when(x.created) + ', ma non ha mai mandato dati.');
    if (x.err) return S('err', 'Sincronizzazione ferma', 'Il telefono segnala: ' + x.err + '.');
    if (!ios && !x.hb) return S('app', 'App Meridian da aggiornare', 'Le pesate possono arrivare, ma questa versione dell\'app non avvisa se la sincronizzazione si ferma. Aggiorna l\'app Meridian sul telefono.');
    if (age(x.seen) > (ios ? STOP_IOS : STOP_AND)) return S('stop', 'Sincronizzazione interrotta', ios ? 'Il comando «Meridian Salute» non parte dal ' + when(x.seen) + ': controlla l\'automazione in Comandi.' : 'Il telefono non si fa vivo dal ' + when(x.seen) + ': può essere spento, senza rete, oppure Android ferma Meridian ad app chiusa.');
    if (r.w == null) return S('wait', 'Collegata, nessuna pesata ricevuta', ios ? 'Il comando funziona. Pesati con Starfit o FitDays: il peso entra al prossimo avvio del comando.' : 'Il telefono controlla regolarmente. Pesati con Starfit o FitDays; se il peso non arriva, in quell\'app la sincronizzazione con Health Connect è spenta.');
    if (!ios && !isSF(r.src)) return S('wait', 'Nessuna pesata da Starfit o FitDays', 'L\'ultimo peso arriva da ' + (appName(r.src) || 'un\'app non indicata') + '. Nell\'app della bilancia attiva la sincronizzazione con Health Connect.');
    return S('ok', 'Collegata');
  }
  const COL = { ok: ['#e3f6ea', '#1b6b3a'], wait: ['#fdf1d8', '#7a5200'], app: ['#fdf1d8', '#7a5200'], stop: ['#fde4e1', '#9b1c10'], err: ['#fde4e1', '#9b1c10'] };
  const badge = s => { const c = COL[s.k] || ['#e9eef4', '#33475b']; return `<span class="tag sfTag" data-sf="${s.k}" style="display:inline-block;width:fit-content;background:${c[0]};color:${c[1]}">${esc(s.t)}</span>`; };
  function facts(s) {
    const L = [];
    if (s.seen) L.push('<b>Ultima sincronizzazione:</b> ' + when(s.seen));
    if (s.w != null) L.push('<b>Ultimo peso ricevuto:</b> ' + kg(s.w) + (s.at ? ', pesata del ' + when(s.at) : s.day ? ', giorno ' + new Date(s.day + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '') + (s.src ? ' (' + esc(appName(s.src)) + ')' : '') + (s.recv ? ', arrivato il ' + when(s.recv) : ''));
    return L.length ? `<p class="note sfFacts">${L.join('<br>')}</p>` : '';
  }

  const BOOT = Date.now();
  let cur, T0 = 0, busy = null, cw = '';
  const D = () => window.DC || {};
  async function read(uid) {
    const d = D(); if (!d.sb || !d.me) return undefined;
    try { const r = await Promise.race([d.sb.rpc('hc_status', uid ? { p_user: uid } : {}), new Promise(z => setTimeout(() => z({ error: 1 }), 10000))]); return r.error ? null : r.data; } catch (e) { return null; }
  }
  function refresh() {
    if (busy) return busy;
    return busy = (async () => {
      const me = D().me && D().me.id; if (!me) return; const j = await read(); if (!D().me || D().me.id !== me) return; cur = j; T0 = Date.now(); if (gWait && !/^(off|load|unk)$/.test(compute(j, 'android').k)) gWait = 0; paint();
      // una pesata nuova arrivata mentre la pagina è aperta: rileggo i dati, così Progressi si aggiorna da solo
      const sig = me + '|' + (((j && j.keys) || []).map(x => x.recv).filter(Boolean).sort().pop() || ''), old = cw; cw = sig;
      if (old && old !== sig && old.split('|')[0] === me) { try { loadWear(); setTimeout(() => { if (D().me && D().me.id === me) loadWear(); }, 6000); } catch (e) {} }
    })().finally(() => { busy = null; });
  }
  const plat = () => { const ua = navigator.userAgent || ''; return /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : ''; };

  const AND = '<p class="note"><b>Android, una volta sola.</b> 1) In Starfit (o FitDays) apri le impostazioni e attiva la sincronizzazione con <b>Health Connect</b>, consentendo tutte le misure. 2) Nell\'app Meridian tocca <b>Collega Starfit</b> qui e consenti anche l\'<b>accesso in background</b>. Da lì ti pesi e basta: il telefono controlla circa ogni 15 minuti, anche con Meridian chiusa. Android può ritardare il controllo quando il telefono è fermo da ore o in risparmio energetico.</p><p class="note">Entrano peso, massa grassa, acqua, massa magra, ossa e metabolismo basale. Starfit non passa a Health Connect grasso viscerale, muscolo e proteine: muscolo e proteine li stimiamo, il viscerale arriva solo dalla foto del report in Progressi.</p>';
  const IOS = '<p class="note"><b>iPhone: si fa una volta, ma non è automatico al 100%.</b> Apple lascia leggere Salute solo a un\'app per iPhone o a Comandi. Meridian su iPhone non ha ancora la sua app, quindi il passaggio lo fa il comando gratuito «Meridian Salute».</p><ol class="note" style="margin:6px 0 6px 18px;padding:0"><li>In Starfit (o FitDays) attiva la scrittura in <b>Apple Salute</b> (peso, massa grassa, BMI, massa magra).</li><li>Nella scheda Salute tocca <b>Collega Apple Salute</b> e segui i passi.</li><li>In Comandi crea un\'automazione: <b>App</b> → scegli Starfit o FitDays → quando si <b>chiude</b> → <b>Esegui subito</b> → Meridian Salute. Così il comando parte da solo quando esci da Starfit dopo la pesata.</li></ol><p class="note">Automatico: l\'invio dopo la pesata, se l\'automazione c\'è. Manuale: creare l\'automazione, che Apple non permette di fare al posto tuo. A iPhone bloccato la lettura di Salute può fallire. Con il comando entrano peso, massa grassa e massa magra.</p>';

  const noPerm = s => /permesso|accesso in background/.test(s.x || '');
  const HCSET = 'Se non si apre niente, Android non lo chiede più: vai in Impostazioni del telefono → Health Connect → Autorizzazioni app → Meridian e consenti tutto, compreso l\'accesso in background.';
  /* scheda FitDays: stesso telefono e stesso stato della scheda Starfit, con il nome dell'app giusto */
  const cardFD = o => { const c = card(o), n = x => x.replace(/Starfit \(?o FitDays\)?/g, 'FitDays').replace(/Starfit/g, 'FitDays'); return { act: n(c.act), body: n(c.body) }; };
  function card(o) {
    const os = plat(), s = compute(cur, os), N = o.native && os === 'android';
    if (s.k === 'load' && !D().me && Date.now() - BOOT > 5000) s.t = 'Accedi per vedere lo stato'; // senza account non c'è niente da controllare
    let act = '';
    if (N && s.k === 'err' && noPerm(s)) act = '<button class="btn" data-hc type="button">Consenti i permessi</button>';
    else if (N) act = o.hcOn && s.k !== 'off' ? '<button class="btn ghost" data-hcs type="button">Controlla ora</button>' : '<button class="btn" data-hc type="button">Collega Starfit</button>';
    else if (os === 'android') act = `<a class="btn" href="${o.appLink}">Apri l'app Meridian</a>`;
    else act = `<button class="btn${os === 'ios' && s.k === 'off' ? '' : ' ghost'}" type="button" data-goto="dev-phone">${os === 'ios' ? 'Collega con Apple Salute' : 'Vai alla scheda Salute'}</button>`;
    const bat = N && s.k === 'stop' && window.NATIVE && NATIVE.has('hcbat') ? '<p><button type="button" class="btn ghost" data-hcbat>Consenti ad app chiusa</button> <span class="note">Batteria → Senza restrizioni.</span></p>' : '';
    const need = os === 'android' && !o.native ? '<p class="note">Si collega dall\'app Meridian per Android (gratis): il tasto la apre, o la scarica se manca.</p>' : '';
    const how = os === 'android' ? AND : os === 'ios' ? IOS : AND + IOS;
    return { act, body: `<div class="sfSt"><p style="margin:6px 0">${badge(s)}</p>${s.x ? `<p class="note sfWhy">${esc(s.x)}</p>` : ''}${facts(s)}</div>${N && s.k === 'err' && noPerm(s) ? `<p class="note">${HCSET}</p>` : ''}${bat}${need}${s.k === 'ok' ? `<details class="sfHow"><summary>Come funziona</summary>${how}</details>` : how}<p class="note">Riserva, se un giorno serve: foto del report in Progressi o file CSV.</p>` };
  }
  setTimeout(() => { if (!D().me) paint(); }, 5500);
  function paint() { try { if (gBox) gPaint(); } catch (e) {} try { if (typeof devs === 'function' && document.getElementById('dev-starfit') && !document.getElementById('dev-starfit').contains(document.activeElement)) devs(); } catch (e) {} }

  /* Proposta automatica (Davide 29/12): ogni cliente, aprendo Meridian dal telefono, trova da solo la guida per collegare Starfit.
     Il coach non fa niente. Il cliente dà solo quello che il telefono chiede a lui: i permessi di Health Connect o di Salute.
     Torna finché non è collegata (dopo 2 giorni, al massimo 5 volte) e ogni 3 giorni se un collegamento già fatto si è fermato.
     «Non ho una bilancia Starfit» la spegne per sempre. Memoria in profiles.prefs.sfAsk {n, at, no}, con copia sul dispositivo. */
  let gBox = null, gFor = '', gWait = 0, gLast = '', gGo = 0;
  const isCli = () => { const d = D(); return !!(d.sb && d.me && d.prof && d.prof.role === 'client' && !(window.VIEWAS && VIEWAS.frame)); };
  const native = () => !!(window.__NATIVE_APP && window.ReactNativeWebView && window.__NATIVE_APP.hcbg);
  const ask = () => { let l = {}; try { l = JSON.parse(localStorage.getItem('sfAsk:' + D().me.id) || '{}') || {}; } catch (e) {} const r = (D().prof.prefs || {}).sfAsk || {}; return (r.at || 0) >= (l.at || 0) ? r : l; };
  async function setAsk(v) {
    const d = D(); if (!d.me || !d.prof) return; const x = Object.assign({ n: 0 }, ask(), v, { at: Date.now() }), prefs = Object.assign({}, d.prof.prefs || {}, { sfAsk: x }); d.prof.prefs = prefs;
    try { localStorage.setItem('sfAsk:' + d.me.id, JSON.stringify(x)); } catch (e) {}
    try { await d.sb.from('profiles').update({ prefs }).eq('id', d.me.id); } catch (e) {}
  }
  /* cosa proporre: 'new' da collegare, 'fix' collegamento fermo o non finito, '' niente */
  function need(s, os, nat, a, now) {
    if (!os || a.no || !s) return '';
    const DAY = 864e5, since = now - (a.at || 0), never = !s.seen && (s.k === 'stop' || s.k === 'wait');
    const fix = os === 'android' ? nat && (s.k === 'err' || s.k === 'stop') : s.k === 'stop' || never;
    if (fix) return since > 3 * DAY || (never && since > DAY) ? 'fix' : '';
    return s.k === 'off' && (a.n || 0) < 5 && since > 2 * DAY ? 'new' : '';
  }
  const gOcc = () => { const a = document.activeElement; return !!(a && (a.isContentEditable || /^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|range|submit)$/.test(a.type))))
    || !!document.querySelector('.vcO,.tr-ov,.plO,.pl-ov,.xo,.dyO,.accS,.pmC,.mpuO,.pvO,#dcNews,[data-bn-overlay]') || (window.DCNEWS && DCNEWS.busy()) || (window.PLANMSG && PLANMSG.busy && PLANMSG.busy()) || (window.COACHPOP && COACHPOP.busy()); };
  async function propose() {
    if (!isCli() || gBox) return; try { if (localStorage.getItem('dc-no-popups')) return; } catch (e) {}
    const me = D().me.id; if (gFor === me || !plat() || (window.__NATIVE_APP && !native())) return; // app troppo vecchia: prima c'è l'avviso di aggiornamento
    gFor = me;
    const ok = () => isCli() && D().me.id === me;
    for (let i = 0; i < 40 && ok() && cur === undefined; i++) await new Promise(r => setTimeout(r, 500));
    for (let calm = 0; calm < 4;) { if (!ok()) { gFor = ''; return; } calm = gOcc() || document.hidden ? 0 : calm + 1; await new Promise(r => setTimeout(r, 700)); } // ultimo in coda: prima novità, piani e messaggi
    // Health Connect già consentito: la chiave del telefono si crea da sola in pochi secondi, non chiedo niente
    if (native() && compute(cur, 'android').k === 'off' && typeof S !== 'undefined' && S && S.hcOn) { await new Promise(r => setTimeout(r, 12e3)); await refresh(); }
    const os = plat(), k = need(compute(cur, os), os, native(), ask(), Date.now()); if (!ok() || !k) return;
    guide(k); setAsk(k === 'new' ? { n: (ask().n || 0) + 1 } : {});
  }
  const LI = L => '<ol class="sfgL">' + L.map(x => '<li>' + x + '</li>').join('') + '</ol>';
  function gHtml() {
    const os = plat(), s = compute(cur, os), nat = native(), on = s.k === 'ok' || (s.k === 'wait' && s.seen) || s.k === 'app';
    const INSF = os === 'ios' ? 'In Starfit o FitDays (l\'app della tua bilancia) apri le impostazioni e attiva la scrittura in <b>Apple Salute</b>.' : 'In Starfit o FitDays (l\'app della tua bilancia) apri le impostazioni e attiva la sincronizzazione con <b>Health Connect</b>, consentendo tutte le misure.';
    let h = 'Collega la tua bilancia Starfit o FitDays', sub = 'Lo fai una volta. Poi ti pesi e i dati arrivano qui e al tuo coach.', b = '', f = '';
    if (on) { h = s.k === 'ok' ? (isFD(s.src) ? 'FitDays' : isSF(s.src) ? 'Starfit' : 'La bilancia') + ' è collegata' : 'Meridian è collegata, manca Starfit o FitDays'; sub = s.k === 'ok' ? '' : 'Ultimo passaggio, poi ti pesi e basta.';
      b = `<p>${badge(s)}</p>` + facts(s) + (s.k === 'ok' ? '' : s.k === 'app' ? `<p>${esc(s.x)}</p>` : LI([INSF, 'Pesati con la bilancia: il peso compare in Progressi da solo.']));
      if (os === 'ios') b += '<p><b>Per non doverci più pensare:</b> in Comandi apri <b>Automazione</b> → <b>+</b> → <b>App</b> → Starfit o FitDays → quando si chiude → <b>Esegui subito</b> → <b>Meridian Salute</b>.</p>';
      f = '<button type="button" class="btn" data-sfg="done" data-close>Fatto</button>'; }
    else if (nat) { if (s.k === 'err' || s.k === 'stop') { h = 'Le pesate si sono fermate'; sub = s.x; }
      b = s.k === 'err' && noPerm(s) || s.k === 'off' ? LI([INSF, 'Torna qui, tocca il tasto e consenti tutto, compreso l\'<b>accesso in background</b>: serve per ricevere le pesate con Meridian chiusa.']) + (gGo ? `<p class="note">${HCSET}</p>` : '')
        : '<p>Android sta fermando Meridian ad app chiusa. Tocca il tasto, poi <b>Batteria</b> → <b>Senza restrizioni</b>.</p>';
      f = s.k === 'stop' ? '<button type="button" class="btn" data-hcbat>Apri le impostazioni</button>' : `<button type="button" class="btn" data-sfg="go">${gWait ? 'Attendo i permessi…' : gGo ? 'Riprova' : s.k === 'err' ? 'Consenti i permessi' : 'Collega la bilancia'}</button>`; }
    else if (os === 'android') { b = LI(['Tocca il tasto: si apre l\'app Meridian. Se non ce l\'hai, la scarica: apri il file e consenti l\'installazione.', 'Entra con il tuo account: la guida continua da lì.']);
      f = `<a class="btn" data-sfg="app" href="${typeof merAppLink === 'function' ? merAppLink() : '#dispositivi'}">Apri l'app Meridian</a>`; }
    else { if (s.k !== 'off') { h = 'Il collegamento della bilancia non è finito'; sub = s.seen ? s.x : 'Il codice è pronto, ma dal tuo iPhone non è ancora arrivato niente. Riprendiamo da qui.'; }
      b = `<p><b>1.</b> ${INSF}</p><p><b>2.</b> Installa il comando gratuito che porta le pesate da Salute a Meridian:</p>` + (typeof iosSalute === 'function' ? iosSalute(1) : ''); }
    if (!on) f += '<button type="button" class="chip" data-sfg="later" data-close>Più tardi</button><button type="button" class="lnk sfgN" data-sfg="no">Non uso Starfit né FitDays</button>';
    return { h, sub, b, f, key: [s.k, s.x, s.w, s.seen, gWait, gGo].join('|') };
  }
  function gPaint(force) {
    const g = gHtml(); if (!gBox || (!force && g.key === gLast)) return;
    if (!force && plat() === 'ios' && gBox.querySelector('#iosSalSteps:not([hidden])') && !compute(cur, 'ios').seen) return; // sta seguendo i passi: non glieli tolgo da sotto
    gLast = g.key; gBox.firstElementChild.innerHTML = `<div class="sfgT"><h3>${g.h}</h3>${g.sub ? `<p class="note">${esc(g.sub)}</p>` : ''}${g.b}</div><div class="sfgF">${g.f}</div>`;
  }
  function gClose() { if (gBox) { gBox.remove(); gBox = null; clearInterval(gClose.t); } }
  function guide() {
    if (gBox) return; if (!document.getElementById('sfgCss')) { const c = document.createElement('style'); c.id = 'sfgCss'; c.textContent = `.sfgO{position:fixed;inset:0;z-index:1290;background:rgba(11,13,18,.62);display:flex;align-items:center;justify-content:center;padding:14px}
.sfgB{background:var(--card,#fff);color:var(--tx,#14213d);border-radius:18px;max-width:480px;width:100%;max-height:calc(100dvh - 28px - var(--sab,0px));display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35)}
.sfgT{overflow-y:auto;overscroll-behavior:contain;padding:20px 18px 6px;font-size:16px;line-height:1.5}.sfgT h3{margin:0 0 6px;font-size:20px}.sfgT p{margin:0 0 12px}.sfgL{margin:0 0 12px;padding-left:22px}.sfgL li{margin:0 0 10px}
.sfgF{display:flex;flex-direction:column;gap:8px;padding:10px 18px 16px}.sfgF .btn,.sfgF .chip{width:100%;justify-content:center;text-align:center;min-height:46px;box-sizing:border-box}.sfgN{align-self:center;padding:10px}`; document.head.appendChild(c); }
    const o = gBox = document.createElement('div'); o.className = 'sfgO mpuO'; o.dataset.nosearch = ''; o.dataset.noelcolor = ''; o.dataset.nocn = ''; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Collega la bilancia Starfit');
    o.innerHTML = '<div class="sfgB"></div>'; gGo = gWait = 0; gPaint(1); document.body.appendChild(o);
    new MutationObserver((_, ob) => { if (o.isConnected) return; ob.disconnect(); if (gBox === o) { gBox = null; clearInterval(gClose.t); } }).observe(document.body, { childList: true });
    gClose.t = setInterval(() => { if (!document.hidden) refresh(); }, 8000); // appena il telefono si collega la guida se ne accorge
    o.addEventListener('click', e => { if (e.target === o) return gClose(); const b = e.target.closest('[data-sfg]'); if (!b) return; const a = b.dataset.sfg;
      if (a === 'go') { if (gWait) return; gGo = 1; gWait = 1; gPaint(1); try { window.ReactNativeWebView.postMessage(JSON.stringify({ t: 'health-connect' })); } catch (x) {} clearTimeout(guide.t); guide.t = setTimeout(() => { gWait = 0; gPaint(1); }, 45e3); return; }
      if (a === 'app') return; if (a === 'no') setAsk({ no: true }); gClose(); });
  }
  addEventListener('dc-auth', () => { if (!D().me || (gFor && gFor !== D().me.id)) { gClose(); gFor = ''; } setTimeout(propose, 1500); });

  /* scheda cliente del coach: stato della bilancia di quel cliente */
  async function coach(box, cid) {
    const s = compute(await read(cid), ''); if (!box || !box.isConnected) return;
    const el = document.createElement('div'); el.className = 'cpI caDevI'; el.dataset.dev = 'starfit';
    el.innerHTML = `<div class="g"><b>Bilancia ${isFD(s.src) ? 'FitDays' : 'Starfit'}</b> ${badge(s)}${s.x ? `<small class="sfWhy">${esc(s.x)}</small>` : ''}${facts(s)}</div>`;
    const L = document.createElement('div'); L.className = 'cpL caDevSF'; L.appendChild(el);
    const none = box.querySelector('.caDevNone'), list = box.querySelector('.caDevL'); (list || none || box.querySelector('h3')).after(L);
    if (none && s.seen) none.innerHTML = '<b>Nessun orologio o anello collegato</b>';
  }

  const here = () => /^#(dispositivi|progressi|oggi)/.test(location.hash || '#oggi');
  const soon = ms => { if (here() && document.visibilityState === 'visible' && Date.now() - T0 > ms) refresh(); };
  addEventListener('dc-auth', () => { if (!D().me) { cur = undefined; cw = ''; return; } T0 = 0; refresh(); });
  addEventListener('hashchange', () => soon(20e3));
  document.addEventListener('visibilitychange', () => soon(20e3));
  setInterval(() => soon(170e3), 60e3);
  if (window.DC && DC.me) setTimeout(propose, 1500);
  window.STARFIT = { compute, need, guide, busy: () => !!gBox, card, cardFD, refresh, coach, facts, appName, get data() { return cur; } };
})();
