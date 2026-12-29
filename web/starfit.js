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
  const isSF = s => /starfit|icomon/i.test(s || '');
  const appName = s => isSF(s) ? 'Starfit' : APPS[s] || s || '';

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
    if (r.w == null) return S('wait', 'Collegata, nessuna pesata ricevuta', ios ? 'Il comando funziona. Pesati con Starfit: il peso entra al prossimo avvio del comando.' : 'Il telefono controlla regolarmente. Pesati con Starfit; se il peso non arriva, in Starfit la sincronizzazione con Health Connect è spenta.');
    if (!ios && !isSF(r.src)) return S('wait', 'Nessuna pesata da Starfit', 'L\'ultimo peso arriva da ' + (appName(r.src) || 'un\'app non indicata') + '. In Starfit attiva la sincronizzazione con Health Connect.');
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
      const me = D().me && D().me.id; if (!me) return; const j = await read(); if (!D().me || D().me.id !== me) return; cur = j; T0 = Date.now(); paint();
      // una pesata nuova arrivata mentre la pagina è aperta: rileggo i dati, così Progressi si aggiorna da solo
      const sig = me + '|' + (((j && j.keys) || []).map(x => x.recv).filter(Boolean).sort().pop() || ''), old = cw; cw = sig;
      if (old && old !== sig && old.split('|')[0] === me) { try { loadWear(); setTimeout(() => { if (D().me && D().me.id === me) loadWear(); }, 6000); } catch (e) {} }
    })().finally(() => { busy = null; });
  }
  const plat = () => { const ua = navigator.userAgent || ''; return /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : ''; };

  const AND = '<p class="note"><b>Android, una volta sola.</b> 1) In Starfit apri le impostazioni e attiva la sincronizzazione con <b>Health Connect</b>, consentendo tutte le misure. 2) Nell\'app Meridian tocca <b>Collega Starfit</b> qui e consenti anche l\'<b>accesso in background</b>. Da lì ti pesi e basta: il telefono controlla circa ogni 15 minuti, anche con Meridian chiusa. Android può ritardare il controllo quando il telefono è fermo da ore o in risparmio energetico.</p><p class="note">Entrano peso, massa grassa, acqua, massa magra, ossa e metabolismo basale. Starfit non passa a Health Connect grasso viscerale, muscolo e proteine: muscolo e proteine li stimiamo, il viscerale arriva solo dalla foto del report in Progressi.</p>';
  const IOS = '<p class="note"><b>iPhone: si fa una volta, ma non è automatico al 100%.</b> Apple lascia leggere Salute solo a un\'app per iPhone o a Comandi. Meridian su iPhone non ha ancora la sua app, quindi il passaggio lo fa il comando gratuito «Meridian Salute».</p><ol class="note" style="margin:6px 0 6px 18px;padding:0"><li>In Starfit attiva la scrittura in <b>Apple Salute</b> (peso, massa grassa, BMI, massa magra).</li><li>Nella scheda Salute tocca <b>Collega Apple Salute</b> e segui i passi.</li><li>In Comandi crea un\'automazione: <b>App</b> → scegli Starfit → quando si <b>chiude</b> → <b>Esegui subito</b> → Meridian Salute. Così il comando parte da solo quando esci da Starfit dopo la pesata.</li></ol><p class="note">Automatico: l\'invio dopo la pesata, se l\'automazione c\'è. Manuale: creare l\'automazione, che Apple non permette di fare al posto tuo. A iPhone bloccato la lettura di Salute può fallire. Con il comando entrano peso, massa grassa e massa magra.</p>';

  function card(o) {
    const os = plat(), s = compute(cur, os), N = o.native && os === 'android';
    if (s.k === 'load' && !D().me && Date.now() - BOOT > 5000) s.t = 'Accedi per vedere lo stato'; // senza account non c'è niente da controllare
    let act = '';
    if (N) act = o.hcOn && s.k !== 'off' ? '<button class="btn ghost" data-hcs type="button">Controlla ora</button>' : '<button class="btn" data-hc type="button">Collega Starfit</button>';
    else if (os === 'android') act = `<a class="btn" href="${o.appLink}">Apri l'app Meridian</a>`;
    else act = `<button class="btn${os === 'ios' && s.k === 'off' ? '' : ' ghost'}" type="button" data-goto="dev-phone">${os === 'ios' ? 'Collega con Apple Salute' : 'Vai alla scheda Salute'}</button>`;
    const bat = N && s.k === 'stop' && window.NATIVE && NATIVE.has('hcbat') ? '<p><button type="button" class="btn ghost" data-hcbat>Consenti ad app chiusa</button> <span class="note">Batteria → Senza restrizioni.</span></p>' : '';
    const need = os === 'android' && !o.native ? '<p class="note">Si collega dall\'app Meridian per Android (gratis): il tasto la apre, o la scarica se manca.</p>' : '';
    const how = os === 'android' ? AND : os === 'ios' ? IOS : AND + IOS;
    return { act, body: `<div class="sfSt"><p style="margin:6px 0">${badge(s)}</p>${s.x ? `<p class="note sfWhy">${esc(s.x)}</p>` : ''}${facts(s)}</div>${bat}${need}${s.k === 'ok' ? `<details class="sfHow"><summary>Come funziona</summary>${how}</details>` : how}<p class="note">Riserva, se un giorno serve: foto del report in Progressi o file CSV.</p>` };
  }
  setTimeout(() => { if (!D().me) paint(); }, 5500);
  function paint() { try { if (typeof devs === 'function' && document.getElementById('dev-starfit') && !document.getElementById('dev-starfit').contains(document.activeElement)) devs(); } catch (e) {} }

  /* scheda cliente del coach: stato della bilancia di quel cliente */
  async function coach(box, cid) {
    const s = compute(await read(cid), ''); if (!box || !box.isConnected) return;
    const el = document.createElement('div'); el.className = 'cpI caDevI'; el.dataset.dev = 'starfit';
    el.innerHTML = `<div class="g"><b>Bilancia Starfit</b> ${badge(s)}${s.x ? `<small class="sfWhy">${esc(s.x)}</small>` : ''}${facts(s)}</div>`;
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
  window.STARFIT = { compute, card, refresh, coach, facts, appName, get data() { return cur; } };
})();
