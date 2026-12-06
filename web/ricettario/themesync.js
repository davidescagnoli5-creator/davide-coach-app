/* Ricettario dentro l'app: segue i colori scelti dall'utente (stessa palette dell'app, letta da theme.js). */
(function () {
  const link = document.querySelector('link[href="tw.css"]'); let css = null, tag = null;
  const h2 = n => n.toString(16).padStart(2, '0'), toHex = (r, g, b) => '#' + h2(+r) + h2(+g) + h2(+b);
  const un = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  async function run() {
    const TH = window.TH; if (!TH || !link) return;
    if (TH.key() === '#1572e8#0b0d12') { if (tag) tag.remove(); tag = null; link.disabled = false; return; }
    if (css == null) { try { css = await (await fetch(link.href)).text(); } catch (e) { return; } }
    const out = css.replace(/rgb\((\d+) (\d+) (\d+)/g, (m, r, g, b) => 'rgb(' + un(TH.rc(toHex(r, g, b))).join(' '))
      .replace(/rgba\((\d+),(\d+),(\d+)/g, (m, r, g, b) => 'rgba(' + un(TH.rc(toHex(r, g, b))).join(','))
      .replace(/#[0-9a-f]{6}\b/gi, c => TH.rc(c.toLowerCase()));
    if (!tag) { tag = document.createElement('style'); link.after(tag); }
    tag.textContent = out; link.disabled = true;
  }
  run(); addEventListener('dc-theme', run);
  addEventListener('storage', e => { if (e.key === 'dcTheme') location.reload(); });
})();
