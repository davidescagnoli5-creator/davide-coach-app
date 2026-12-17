// Build Vercel: minificazione leggera + ?v= di ogni file locale nelle pagine HTML = impronta del contenuto.
// Così i file possono restare in cache nel browser per sempre (header immutable in vercel.json)
// e un file cambiato ha sempre un indirizzo nuovo, anche se chi l'ha modificato non ha aggiornato ?v= a mano.
//
// Minificazione (r172, ottimizzazione traffico Vercel): solo whitespace e sintassi, MAI i nomi:
// gli script classici condividono i nomi globali tra file e con gli handler inline, rinominarli
// romperebbe l'app. I sorgenti nel repo restano leggibili: si minifica solo la copia servita.
// Se esbuild manca o un file non si minifica, quel file resta com'è: la build non si rompe mai.
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

try {
  const { transformSync } = await import('esbuild');
  let files = 0, before = 0, after = 0;
  for (const f of readdirSync('.')) {
    if (!/\.(js|css)$/.test(f) || f === 'sw.js') continue;
    if (!statSync(f).isFile()) continue;
    try {
      const src = readFileSync(f, 'utf8');
      const out = transformSync(src, {
        loader: f.endsWith('.css') ? 'css' : 'js',
        minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false,
        target: 'es2020', legalComments: 'none'
      }).code;
      if (out && out.length < src.length) {
        writeFileSync(f, out);
        files++; before += Buffer.byteLength(src); after += Buffer.byteLength(out);
      }
    } catch (e) { console.log('minify saltato per ' + f + ': ' + String(e.message || e).split('\n')[0]); }
  }
  console.log('minify: ' + files + ' file, ' + before + ' -> ' + after + ' byte');
} catch (e) {
  console.log('minify non disponibile, file serviti come sono: ' + String(e.message || e).split('\n')[0]);
}

const hash = {};
const h = p => hash[p] || (hash[p] = createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 10));
let n = 0;
for (const f of readdirSync('.').filter(x => x.endsWith('.html'))) {
  const src = readFileSync(f, 'utf8');
  const out = src.replace(/((?:src|href)=")\/([^"?#]+)\?v=[^"#]*"/g, (m, a, p) => {
    try { if (!existsSync(p)) return m; n++; return a + '/' + p + '?v=' + h(p) + '"'; } catch (e) { return m; }
  });
  if (out !== src) writeFileSync(f, out);
}
console.log('stamp-versions: ' + n + ' riferimenti aggiornati');

// Versione della pagina: data-build in index.html e app-build.json (mai in cache, escluso dal service worker).
// swr.js li confronta e ricarica una pagina rimasta alla versione precedente anche se il service worker non si aggiorna.
if (existsSync('index.html')) {
  const src = readFileSync('index.html', 'utf8').replace(/data-build="[^"]*"/, 'data-build="dev"');
  const b = createHash('sha1').update(src).digest('hex').slice(0, 12);
  writeFileSync('index.html', src.replace('data-build="dev"', 'data-build="' + b + '"'));
  writeFileSync('app-build.json', JSON.stringify({ b }));
  console.log('stamp-versions: build ' + b);
}
