// Profilo AI del coach (profiles.ai): chi è, metodo, tono, regole. Lo usano Coach AI, bozze di risposta e Assistente del coach.
import { SB, hdr } from './_sb.mjs';

export const AI_FIELDS = [['chi', 'Chi è il coach'], ['metodo', 'Metodo di lavoro'], ['tono', 'Tono di voce e stile di scrittura'], ['target', 'Clienti tipici e problemi ricorrenti'], ['sempre', 'Cosa fare sempre'], ['mai', 'Cosa non fare mai'], ['limiti', 'Limiti e sicurezza'], ['esempi', 'Esempi di risposta']];

export function aiText(ai, name) {
  if (!ai || typeof ai !== 'object') return '';
  const parts = AI_FIELDS.filter(([k]) => String(ai[k] || '').trim()).map(([k, l]) => `## ${l}\n${String(ai[k]).trim().slice(0, 6000)}`);
  if (!parts.length) return '';
  return `Sei ${String(ai.nome || '').trim() || "l'assistente AI di " + (name || 'questo coach')}. Parli e ragioni come il coach descritto qui sotto, in italiano, dando del tu.\n\n${parts.join('\n\n')}`;
}

// profilo AI del coach collegato all'utente (il coach stesso o il coach del cliente)
export async function coachAi(token, user) {
  if (!token || !user) return null;
  try {
    const r = await fetch(`${SB}/rest/v1/profiles?id=eq.${user.id}&select=role,name,pro_id,ai`, { headers: hdr(token) });
    const [me] = r.ok ? await r.json() : [];
    if (!me) return null;
    if (me.role === 'pro') return { ai: me.ai, name: me.name, role: 'pro' };
    if (!me.pro_id) return null;
    const r2 = await fetch(`${SB}/rest/v1/profiles?id=eq.${me.pro_id}&select=name,ai`, { headers: hdr(token) });
    const [c] = r2.ok ? await r2.json() : [];
    return c ? { ai: c.ai, name: c.name, role: 'client' } : null;
  } catch (e) { return null; }
}
