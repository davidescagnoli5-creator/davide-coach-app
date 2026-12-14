// Build Vercel: ?v= di ogni file locale nelle pagine HTML = impronta del contenuto.
// Così i file possono restare in cache nel browser per sempre (header immutable in vercel.json)
// e un file cambiato ha sempre un indirizzo nuovo, anche se chi l'ha modificato non ha aggiornato ?v= a mano.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
