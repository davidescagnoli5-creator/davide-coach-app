// Costi: calcolo dal listino in tabella ai_model_prices (USD per milione di token).
// Nessun prezzo è scritto nel codice: se un modello non ha listino, il costo è "sconosciuto" e la chiamata si blocca.

export type Price = {
  model: string; provider: string;
  price_in: number; price_out: number;
  price_cache_read?: number | null; price_cache_write?: number | null;
  long_ctx_tokens?: number | null; long_price_in?: number | null; long_price_out?: number | null;
  tokenizer_factor?: number | null;
};
export type Usage = { in: number; out: number; cacheRead?: number; cacheWrite?: number };

const n = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

// costo reale di una chiamata. "in" sono i token in ingresso NON letti dalla cache.
export function costUsd(p: Price, u: Usage): number {
  const prompt = u.in + (u.cacheRead || 0) + (u.cacheWrite || 0);
  const long = n(p.long_ctx_tokens) !== null && prompt > (n(p.long_ctx_tokens) as number);
  const pin = long && n(p.long_price_in) !== null ? (n(p.long_price_in) as number) : Number(p.price_in);
  const pout = long && n(p.long_price_out) !== null ? (n(p.long_price_out) as number) : Number(p.price_out);
  // la cache, quando c'è, scala con lo stesso rapporto del prezzo base (listino lungo incluso)
  const ratio = pin / Number(p.price_in);
  const pcr = n(p.price_cache_read) !== null ? (n(p.price_cache_read) as number) * ratio : pin;
  const pcw = n(p.price_cache_write) !== null ? (n(p.price_cache_write) as number) * ratio : pin;
  const c = (u.in * pin + u.out * pout + (u.cacheRead || 0) * pcr + (u.cacheWrite || 0) * pcw) / 1e6;
  return Math.round(c * 1e6) / 1e6;
}

// stima prima della chiamata, per il controllo del saldo: testo -> token (4 caratteri ≈ 1 token) × fattore tokenizer
export function estimateTokens(text: string, factor = 1): number {
  return Math.ceil((text.length / 4) * (factor || 1));
}
export function estimateUsd(p: Price, inputText: string, maxOut: number): number {
  const f = Number(p.tokenizer_factor || 1);
  return costUsd(p, { in: estimateTokens(inputText, f), out: Math.ceil(maxOut) });
}

// prezzo per l'utente: costo × ricarico, arrotondato al decimillesimo di dollaro per eccesso
export function chargeUsd(cost: number, markup: number): number {
  return Math.ceil(cost * Math.max(1, markup) * 1e4) / 1e4;
}
