/* Avviso aggiornamento dell'app Android: la parte web si aggiorna da sola, la parte nativa solo con una nuova APK. */
(function () {
  const N = window.__NATIVE_APP; if (!N || N.os !== 'android') return;
  const mine = +N.build || 1;
  fetch('/app-version.json', { cache: 'no-store' }).then(r => r.json()).then(v => {
    if (!v || !(+v.android > mine)) return;
    // «Più tardi»: tace per 24 ore, non solo fino alla prossima apertura (Mirko 26/12)
    let L = {}; try { L = JSON.parse(localStorage.getItem('updLater') || '{}') || {}; } catch (e) {}
    if (L.v === +v.android && Date.now() - L.at < 864e5) return;
    const st = document.createElement('style');
    st.textContent = '.upd{position:fixed;left:12px;right:12px;bottom:calc(84px + var(--sab));z-index:60;background:var(--blk);color:var(--tx-onacc,#fff);border-radius:14px;padding:14px;display:flex;gap:10px;align-items:center;box-shadow:0 8px 24px rgba(11,13,18,.3);font-size:14px}.upd b{display:block}.upd a{background:var(--blu);color:var(--tx-onacc,#fff);border-radius:10px;padding:10px 14px;text-decoration:none;font-weight:700;white-space:nowrap}.upd button{background:none;border:0;color:var(--tx-onacc,color-mix(in srgb,var(--blk) 38%,white));font:inherit;cursor:pointer;padding:8px}';
    document.head.appendChild(st);
    const d = document.createElement('div'); d.className = 'upd';
    d.innerHTML = `<span style="flex:1"><b>Nuova versione dell'app</b>${v.note ? String(v.note).replace(/[<>&]/g, '') : 'Scaricala e installala sopra quella che hai.'}</span><a href="${v.apk}">Aggiorna</a><button type="button" aria-label="Più tardi">Più tardi</button>`;
    d.querySelector('button').onclick = () => { localStorage.setItem('updLater', JSON.stringify({ v: +v.android, at: Date.now() })); d.remove(); };
    // scaricare non basta: senza «Installa» sul telefono resta la versione vecchia e l'avviso torna
    d.querySelector('a').addEventListener('click', () => { d.style.flexWrap = 'wrap'; d.querySelector('span').style.flex = '1 1 100%'; d.querySelector('span').innerHTML = `<b>Manca un passaggio: installala</b>Finito il download, apri il file DavideCoach.apk dalla notifica o dalla cartella Download, tocca «Installa» o «Aggiorna» e riapri Meridian. Adesso hai la versione ${mine}, la nuova è la ${+v.android}.`; d.querySelector('a').textContent = 'Scarica di nuovo'; });
    document.body.appendChild(d);
  }).catch(() => {});
})();
