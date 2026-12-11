// Controllo dell'uscita: formato JSON, fonti, numeri solo con fonte o formula dichiarata, confine non medico.
import { checkOutput, type SafetyResult } from './safety.ts';

export type Answer = {
  testo: string;
  fonti: { tipo: 'doc' | 'regola' | 'dato'; ref: string }[];
  numeri: { valore: string; fonte?: string; formula?: string }[];
  dati_mancanti: { dato: string; dove: string }[];
  dettaglio?: Record<string, unknown>;   // parte strutturata dei compiti (analisi, piani, correzioni)
};
const STD = new Set(['testo', 'fonti', 'numeri', 'dati_mancanti']);
// tutte le stringhe di un oggetto, per controllare numeri e confine anche nella parte strutturata
export function stringsIn(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => stringsIn(x, out));
  else if (v && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach((x) => stringsIn(x, out));
  return out;
}

export function parseJson(text: string): any {
  const s = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(s); } catch { /* prova a estrarre il primo oggetto */ }
  const i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i >= 0 && j > i) { try { return JSON.parse(s.slice(i, j + 1)); } catch { /* niente */ } }
  return null;
}

const NUM = /(?<![\w.,])\d+(?:[.,]\d+)?(?![\w])/g;
const normNum = (x: string) => String(Number(x.replace(',', '.')));

// allowed: numeri già presenti nei dati del cliente passati al modello (possono essere citati)
export function validateAnswer(raw: string, s: SafetyResult, allowed: string[] = [], knownRefs: string[] = []):
  { ok: boolean; answer: Answer | null; problems: string[] } {
  const j = parseJson(raw);
  const problems: string[] = [];
  if (!j || typeof j.testo !== 'string' || !j.testo.trim()) return { ok: false, answer: null, problems: ['risposta non nel formato previsto'] };
  const a: Answer = {
    testo: j.testo.trim(),
    fonti: Array.isArray(j.fonti) ? j.fonti.filter((f: any) => f && f.ref).map((f: any) => ({ tipo: ['doc', 'regola', 'dato'].includes(f.tipo) ? f.tipo : 'dato', ref: String(f.ref) })) : [],
    numeri: Array.isArray(j.numeri) ? j.numeri.map((n: any) => ({ valore: String(n?.valore ?? ''), fonte: n?.fonte ? String(n.fonte) : undefined, formula: n?.formula ? String(n.formula) : undefined })) : [],
    dati_mancanti: Array.isArray(j.dati_mancanti) ? j.dati_mancanti.map((d: any) => ({ dato: String(d?.dato || ''), dove: String(d?.dove || '') })).filter((d: any) => d.dato) : [],
  };
  const extra = Object.fromEntries(Object.entries(j).filter(([k]) => !STD.has(k)));
  if (Object.keys(extra).length) a.dettaglio = extra;
  // orari ("alle 15", "ore 7:30", "dalle 21") non sono dati da giustificare
  const body = [a.testo, ...stringsIn(extra)].join('\n').replace(/\b(alle|ore|dalle|entro le|verso le|prima delle|dopo le)\s+([01]?\d|2[0-3])([:.][0-5]\d)?\b/gi, '$1 ⏱');
  const ok = new Set<string>(allowed.map(normNum));
  for (const n of a.numeri) if ((n.fonte || n.formula) && n.valore) for (const m of n.valore.match(NUM) || []) ok.add(normNum(m));
  // numeri "di servizio" ammessi: scala 0-10 delle domande e i numeri di elenco 1-10
  for (let i = 0; i <= 10; i++) ok.add(String(i));
  const unexplained = [...new Set((body.match(NUM) || []).map(normNum))].filter((x) => !ok.has(x));
  if (unexplained.length) problems.push('numeri senza fonte o formula: ' + unexplained.join(', '));
  if (knownRefs.length) {
    const bad = a.fonti.filter((f) => f.tipo !== 'dato' && !knownRefs.includes(f.ref)).map((f) => f.ref);
    if (bad.length) problems.push('fonti citate ma non fornite: ' + bad.join(', '));
  }
  problems.push(...checkOutput(body, s));
  return { ok: problems.length === 0, answer: a, problems };
}
