// Divide un documento del metodo (markdown) in porzioni da ~350-500 parole per la ricerca semantica,
// tenendo il titolo di sezione (## ...) di ogni porzione per poterla citare.
export type Chunk = { pos: number; heading: string; content: string; tokens: number };

export function chunkMarkdown(md: string, maxWords = 450): Chunk[] {
  const body = md.replace(/^---[\s\S]*?---\s*/, '');
  const sections: { heading: string; text: string }[] = [];
  let cur = { heading: '', text: '' };
  for (const line of body.split('\n')) {
    const h = line.match(/^#{1,3}\s+(.*)/);
    if (h) { if (cur.text.trim()) sections.push(cur); cur = { heading: h[1].trim(), text: '' }; }
    else cur.text += line + '\n';
  }
  if (cur.text.trim()) sections.push(cur);
  const out: Chunk[] = [];
  for (const s of sections) {
    const paras = s.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    let buf: string[] = [];
    let words = 0;
    const flush = () => {
      if (!buf.length) return;
      const content = (s.heading ? s.heading + '\n' : '') + buf.join('\n\n');
      out.push({ pos: out.length, heading: s.heading, content, tokens: Math.ceil(content.length / 4) });
      buf = []; words = 0;
    };
    for (const p of paras) {
      const w = p.split(/\s+/).length;
      if (words + w > maxWords && buf.length) flush();
      buf.push(p); words += w;
    }
    flush();
  }
  return out;
}

// metadati in testa al file: --- chiave: valore ---
export function frontmatter(md: string): Record<string, string> {
  const m = md.match(/^---\n([\s\S]*?)\n---/);
  const out: Record<string, string> = {};
  if (!m) return out;
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) out[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  return out;
}
