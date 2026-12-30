/* PDF del programma di allenamento (Davide 30/12): allenamenti, riscaldamento, blocchi con nome e numero di esercizi,
   serie, recuperi e carichi di ogni settimana. Fatto nel telefono o nel computer, senza librerie e senza inviare dati.
   window.PGPDF: build({ name, client, start, weeks, W, ex(id), on(w,k), lk(w,k), title(w) }) → Uint8Array · open(dati) scarica o condivide. */
(function () {
  if (typeof window === 'undefined' || window.PGPDF) return;
  // larghezze Helvetica (codifica WinAnsi, da 32 a 255)
  const FW = [[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
  const C1 = '€\u0000‚ƒ„…†‡ˆ‰Š‹Œ\u0000Ž\u0000\u0000‘’“”•–—˜™š›œ\u0000žŸ';
  const SUB = { '→': '->', '←': '<-', '≥': '>=', '≤': '<=', '−': '-', '\u00a0': ' ', '\t': ' ', '′': "'", '″': '"', '≈': '~', '↓': '', '↑': '', '\u200b': '', '\u202f': ' ' };
  const enc = s => { const o = []; for (const ch of String(s == null ? '' : s).normalize('NFC')) { const c = ch.codePointAt(0); if ((c >= 32 && c < 127) || (c >= 160 && c < 256)) o.push(c); else if (c > 255 && C1.includes(ch)) o.push(128 + C1.indexOf(ch)); else if (SUB[ch] != null) for (const y of SUB[ch]) o.push(y.charCodeAt(0)); else if (/\p{L}/u.test(ch)) { const d = ch.normalize('NFD').charCodeAt(0); o.push(d < 127 ? d : 63); } } return o; };
  const wid = (s, f, z) => enc(s).reduce((a, c) => a + (FW[f][c - 32] || 0), 0) * z / 1000;
  const pstr = s => '(' + enc(s).map(c => c === 40 || c === 41 || c === 92 ? '\\' + String.fromCharCode(c) : c < 127 ? String.fromCharCode(c) : '\\' + c.toString(8).padStart(3, '0')).join('') + ')';
  const n2 = x => (Math.round(x * 100) / 100).toString();
  function wrap(t, f, z, w) { const out = []; String(t || '').split(/\n/).forEach(p => { let l = ''; p.trim().split(/\s+/).forEach(x => { while (wid(x, f, z) > w && x.length > 1) { let k = x.length - 1; while (k > 1 && wid(x.slice(0, k), f, z) > w) k--; if (l) { out.push(l); l = ''; } out.push(x.slice(0, k)); x = x.slice(k); } const c = l ? l + ' ' + x : x; if (wid(c, f, z) <= w) l = c; else { out.push(l); l = x; } }); if (l) out.push(l); }); return out; }
  const has = v => v !== '' && v != null;
  const it = v => String(v).replace('.', ',');
  const addD = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x; };
  const accent = () => { try { const v = getComputedStyle(document.documentElement).getPropertyValue('--blu').trim(), m = v.match(/^#([0-9a-f]{6})$/i); if (m) { const c = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255); if (.3 * c[0] + .59 * c[1] + .11 * c[2] < .62) return c; } } catch (e) {} return [.082, .447, .91]; };

  function build(d) {
    const N = Math.max(1, +d.weeks || 1), wide = N > 3, PW = wide ? 842 : 595, PH = wide ? 595 : 842, M = 36, BOT = 44, IW = PW - 2 * M, STEP = wide ? 6 : 3, A = accent(), INK = [.07, .09, .13], MUT = [.37, .41, .47], ICE = A.map(c => 1 - (1 - c) * .1), LN = [.82, .86, .91];
    const P = []; let y = 0, p = null;
    const col = (c, op) => c.map(n2).join(' ') + ' ' + op + ' ';
    const txt = (s, x, yy, z, f, c) => { p.push(`BT ${col(c || INK, 'rg')}/F${f ? 2 : 1} ${n2(z)} Tf ${n2(x)} ${n2(yy)} Td ${pstr(s)} Tj ET`); };
    const rect = (x, yy, w, h, c) => p.push(`${col(c, 'rg')}${n2(x)} ${n2(yy)} ${n2(w)} ${n2(h)} re f`);
    const line = (x1, yy, x2, c) => p.push(`${col(c || LN, 'RG')}0.6 w ${n2(x1)} ${n2(yy)} m ${n2(x2)} ${n2(yy)} l S`);
    const page = () => { p = []; P.push(p); y = PH - M; };
    const room = h => { if (y - h < BOT) { page(); return true; } return false; };
    const para = (t, z, f, c, x, w, lead) => wrap(t, f, z, w || IW).forEach(l => { room(lead || z * 1.35); y -= lead || z * 1.35; txt(l, x || M, y, z, f, c); });
    page();
    y -= 4; para(d.name || 'Programma di allenamento', 21, 1, INK, M, IW, 25);
    const sD = x => x.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }), nW = d.W.length;
    y -= 3; para([d.client, N + (N === 1 ? ' settimana' : ' settimane'), d.start ? 'dal ' + sD(addD(d.start, 0)) + (N > 1 ? ' al ' + sD(addD(d.start, N * 7 - 1)) : '') : '', nW + (nW === 1 ? ' allenamento' : ' allenamenti')].filter(Boolean).join(' · '), 10.5, 0, MUT);
    y -= 8; line(M, y, PW - M, A);
    const val = (w, i, k) => { const l = d.lk ? d.lk(w, k) : k, x = (w.weeks > 1 && i.weeks && i.weeks[l]) || {}, v = { ...i }; Object.entries(x).forEach(([a, b]) => { if (has(b) || a === 'load' || a === 'rpe') v[a] = b; }); v.note = x.note && x.note !== 'Scarico' ? x.note : ''; v.de = !!x.deload; v.e = window.EXSWAP && w.weeks > 1 ? EXSWAP.at(i, l) : i.ex; return v; };
    const sub = v => [has(v.pct) && it(v.pct) + '% 1RM', has(v.load) && it(v.load) + ' kg', has(v.rpe) && 'RPE ' + it(v.rpe), has(v.rir) && 'RIR ' + it(v.rir), has(v.tut) && 'TUT ' + v.tut, has(v.time) && 'tempo ' + v.time, has(v.dist) && 'dist. ' + v.dist, has(v.hr) && 'FC ' + v.hr, has(v.vel) && 'vel. ' + v.vel].filter(Boolean).join(' · ');
    d.W.forEach((w, wi) => {
      const items = w.items || [], K = [...Array(N).keys()].filter(k => !d.on || d.on(w, k)); if (!K.length) return;
      const S = window.BLK ? BLK.segs({ items }).filter(s => s.L.length) : [{ b: null, L: items }], nB = S.filter(s => s.b).length;
      if (wi && y < PH * .55) page(); else if (wi) y -= 18;
      const ttl = String.fromCharCode(65 + wi % 26) + ' · ' + (d.title ? d.title(w) : w.name);
      room(70); y -= 24; txt(ttl, M, y, 15.5, 1, A); y -= 4;
      para([items.length + (items.length === 1 ? ' esercizio' : ' esercizi'), nB ? nB + (nB === 1 ? ' blocco' : ' blocchi') : '', K.length < N ? 'settimane ' + K.map(k => k + 1).join(', ') : ''].filter(Boolean).join(' · '), 10, 0, MUT);
      if (w.note) { y -= 2; para(w.note, 10, 0, INK); }
      // riscaldamento: uno solo, oppure diviso per settimane quando cambia
      if (window.WARM) { const G = []; K.forEach(k => { const g = WARM.get(w, d.lk ? d.lk(w, k) : k), key = g ? JSON.stringify([g.items, g.note]) : ''; const o = G.find(x => x.key === key); if (o) o.k.push(k + 1); else G.push({ key, g, k: [k + 1] }); });
        G.filter(x => x.g).forEach(x => { room(40); y -= 18; txt('Riscaldamento' + (G.length > 1 ? ' · settiman' + (x.k.length === 1 ? 'a ' : 'e ') + x.k.join(', ') : ''), M, y, 11, 1); x.g.items.forEach(q => para('• ' + [q.t, q.d, q.n].filter(Boolean).join(' · '), 9.5, 0, INK, M + 6, IW - 6)); if (x.g.note) para(x.g.note, 9.5, 0, MUT, M + 6, IW - 6); }); }
      for (let c = 0; c < K.length; c += STEP) {
        const ks = K.slice(c, c + STEP), one = N === 1, REC = 44, cw = one ? 150 : wide ? 84 : 92, nx = IW - REC - cw * ks.length, X = q => M + nx + REC + cw * q;
        const head = () => { y -= 19; rect(M, y, IW, 19, A); txt('Esercizio', M + 6, y + 6, 9, 1, [1, 1, 1]); txt('Rec.', M + nx + 3, y + 6, 9, 1, [1, 1, 1]); ks.forEach((k, q) => txt(one ? 'Serie x ripetizioni' : 'Sett. ' + (k + 1) + (d.start ? ' · ' + addD(d.start, k * 7).toLocaleDateString('it-IT', { day: 'numeric', month: 'numeric' }) : ''), X(q) + 4, y + 6, 9, 1, [1, 1, 1])); };
        room(90); y -= 10; head(); let n = 0;
        S.forEach(s => {
          if (s.b) { const nl = c ? [] : wrap(s.b.d, 0, 9, IW - 14), h = 21 + nl.length * 12; if (y - h - 44 < BOT) { page(); head(); } y -= h; rect(M, y, IW, h, ICE); rect(M, y, 3, h, A); txt(s.b.n, M + 9, y + h - 14, 11, 1); const cnt = s.L.length + (s.L.length === 1 ? ' esercizio' : ' esercizi'); txt(cnt, PW - M - 7 - wid(cnt, 0, 9), y + h - 14, 9, 0, MUT); nl.forEach((l, q) => txt(l, M + 9, y + h - 27 - q * 12, 9, 0, INK)); }
          else if (nB && n) { y -= 5; }
          s.L.forEach(i => { n++;
            const nm = wrap(n + '. ' + d.ex(i.ex), 1, 10, nx - 12), nt = c ? [] : wrap(i.note, 0, 8.5, nx - 12);
            const cells = ks.map(k => { const v = val(w, i, k), L = []; if (v.e && +v.e !== +i.ex) wrap(d.ex(v.e), 1, 8, cw - 8).forEach(t => L.push([t, 8, 1, A])); L.push([[v.sets, v.reps].filter(has).join(' × ') || '-', 10.5, 1, INK]); wrap(sub(v), 0, 8.5, cw - 8).forEach(t => L.push([t, 8.5, 0, MUT])); if (v.de) L.push(['scarico', 8.5, 0, A]); if (v.note) wrap(v.note, 0, 8, cw - 8).forEach(t => L.push([t, 8, 0, MUT])); return L; });
            const h = Math.max(nm.length * 13 + nt.length * 11, ...cells.map(L => L.length * 11.5 + 1)) + 9; if (y - h < BOT && h < PH - M - BOT - 40) { page(); head(); }
            let t = y - 13; nm.forEach(l => { txt(l, M + 6, t, 10, 1); t -= 13; }); nt.forEach(l => { txt(l, M + 6, t, 8.5, 0, MUT); t -= 11; });
            const r = val(w, i, ks[0]).rest; txt(has(r) && +r !== 0 ? (isNaN(+r) ? String(r) : r + ' s') : '-', M + nx + 3, y - 13, 9.5, 0);
            cells.forEach((L, q) => { let u = y - 13; L.forEach(l => { txt(l[0], X(q) + 4, u, l[1], l[2], l[3]); u -= 11.5; }); });
            y -= h; line(M, y, PW - M); });
        });
      }
    });
    P.forEach((g, i) => { p = g; const r = `Pagina ${i + 1} di ${P.length}`, l = String(d.name || 'Programma').slice(0, 90); txt(l, M, 24, 8.5, 0, MUT); txt(r, PW - M - wid(r, 0, 8.5), 24, 8.5, 0, MUT); });
    // file
    const obj = [], add = s => obj.push(s); const kids = P.map((_, i) => 5 + i * 2 + ' 0 R').join(' ');
    add('<< /Type /Catalog /Pages 2 0 R /Lang (it-IT) >>'); add(`<< /Type /Pages /Kids [${kids}] /Count ${P.length} >>`);
    ['Helvetica', 'Helvetica-Bold'].forEach(f => add(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`));
    P.forEach((g, i) => { const s = g.join('\n'); add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`); add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
    add(`<< /Title ${pstr(d.name || 'Programma di allenamento')} /Producer (Meridian) >>`);
    let o = '%PDF-1.4\n'; const off = []; obj.forEach((s, i) => { off.push(o.length); o += `${i + 1} 0 obj\n${s}\nendobj\n`; }); const xr = o.length;
    o += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${off.map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info ${obj.length} 0 R >>\nstartxref\n${xr}\n%%EOF`;
    return Uint8Array.from(o, c => c.charCodeAt(0));
  }
  async function open(d) {
    const b = build(d), blob = new Blob([b], { type: 'application/pdf' });
    const name = (String(d.name || 'Programma').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Programma') + '.pdf';
    if (window.NATIVE && NATIVE.has && NATIVE.has('share')) { const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); }); await NATIVE.call('share-file', { data: url, name, mime: 'application/pdf', text: d.name || 'Programma' }); return 'native'; }
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'file';
  }
  window.PGPDF = { build, open };
})();
