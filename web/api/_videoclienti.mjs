// Video per i clienti di Davide (approvati da Davide il 31/12/2026).
// SCOPING OBBLIGATORIO: questa conoscenza vale SOLO per il coach AI del profilo
// professionale owner di Davide (dsmultiverse26@gmail.com) e per i clienti
// collegati a quel profilo. Mai per altri coach, profili o utenti autonomi.
// In caso di dubbio o errore di verifica si fallisce chiusi: nessuna guida.
import { SB, hdr } from './_sb.mjs';

export const DAVIDE_PRO_EMAIL = 'dsmultiverse26@gmail.com';

export const VIDEO_CLIENTI = [
  { titolo: 'Respirazione', url: 'https://drive.google.com/file/d/1luAM_g3FEKoN83Y1oLMzEkQkDjBXoA65/view?usp=drivesdk', rx: /respir|diaframm/i },
  { titolo: 'Circonferenze - come prenderle', url: 'https://drive.google.com/file/d/1age-T2bElNYDHt-4uycYvSclHbOnjoby/view?usp=drivesdk', rx: /circonferenz|prendere le misure|misure corporee/i },
  { titolo: 'Test Chinesiologici di avvio Percorso', url: 'https://drive.google.com/file/d/1y0w4o5JLfBS-XkepTyi_DpeKJEVgWUQS/view?usp=drivesdk', rx: /test chinesiologic|test di avvio|test inizial/i },
  { titolo: 'Briefing Natale - 20 Dicembre 2026', url: 'https://drive.google.com/file/d/15tJpVFsT4TLBqjSCJRvRDlipINiM-cOJ/view?usp=drivesdk', rx: /briefing natale|natale senza espiazione/i },
  { titolo: 'Briefing Creatina e Metastasi - 29 Novembre 2026', url: 'https://drive.google.com/file/d/1UCLpO0QttwXBBvA8AknaFJKndqMrVD6m/view?usp=drivesdk', rx: /creatina[^.]{0,60}metastas|metastas[^.]{0,60}creatina|briefing creatina/i },
  { titolo: 'Cartella generale briefing', url: 'https://drive.google.com/drive/folders/1blJXFXBi6UCZdsAELbAvEjd6-3aX1PLb', rx: /cartella[^.]{0,40}briefing|briefing[^.]{0,40}cartella|tutti i briefing/i },
  { titolo: 'Cartella generale clienti (Video e Informazioni per i Clienti)', url: 'https://drive.google.com/drive/folders/10LWUldY3UrvkwjQcIaRQdm66v4lMl7qX', rx: /cartella[^.]{0,40}clienti|video e informazioni per i clienti/i },
  { titolo: 'Prenota call Check-In Strategico', url: 'https://dsmultiverse.com/check-in-strategico', rx: /check-?in strategico|prenot[^.]{0,40}check-?in|call[^.]{0,40}check-?in/i },
];

export const VIDEO_CLIENTI_GUIDE = `\nVideo e risorse per i clienti di Davide (conoscenza riservata a questo coach e ai suoi clienti collegati): quando il cliente o il professionista chiede uno di questi video o risorse, invia subito il link esatto qui sotto, senza inventarne altri e senza dire che non lo hai:\n${VIDEO_CLIENTI.map(v => `- ${v.titolo}: ${v.url}`).join('\n')}\nSe chiede genericamente i video per i clienti, invia i cinque link video; se chiede le risorse/cartelle, invia anche le due cartelle; per prenotare il Check-In Strategico invia il link di prenotazione.`;

const rows = async (token, path) => {
  const r = await fetch(`${SB}/rest/v1/${path}`, { headers: hdr(token) });
  if (!r.ok) throw new Error('lookup ' + r.status);
  return r.json();
};

// true solo se: (a) chi chiama è il profilo professionale owner di Davide, oppure
// (b) chi chiama è un cliente collegato a quel profilo (pro_id, coach_clients o coach_links,
// e il profilo del coach risulta is_owner). Ogni altro caso: false.
export async function davideVideoEligible(token, user) {
  if (!token || !user || !user.id) return false;
  try {
    const email = String(user.email || '').toLowerCase();
    const [me] = await rows(token, `profiles?id=eq.${user.id}&select=role,pro_id,is_owner`);
    if (!me) return false;
    if (me.role === 'pro') return email === DAVIDE_PRO_EMAIL && me.is_owner === true;
    const proIds = new Set();
    if (me.pro_id) proIds.add(me.pro_id);
    for (const table of ['coach_clients', 'coach_links']) {
      try {
        const links = await rows(token, `${table}?client_id=eq.${user.id}&select=pro_id`);
        (links || []).forEach(x => { if (x && x.pro_id) proIds.add(x.pro_id); });
      } catch (e) { /* tabella non leggibile: restano le altre forme di collegamento */ }
    }
    for (const proId of proIds) {
      if (!/^[0-9a-f-]{36}$/i.test(String(proId))) continue;
      const [pro] = await rows(token, `profiles?id=eq.${proId}&select=role,is_owner`);
      if (pro && pro.role === 'pro' && pro.is_owner === true) return true;
    }
    return false;
  } catch (e) { return false; }
}

export async function davideVideoGuide(token, user) {
  return (await davideVideoEligible(token, user)) ? VIDEO_CLIENTI_GUIDE : '';
}

// Video richiesti nel testo: argomento specifico, oppure tutti se richiesta generica.
export function requestedVideos(text) {
  const t = String(text || '');
  if (/video (per i |dei )?clienti|tutti i video|link (dei |ai )?video/i.test(t)) return VIDEO_CLIENTI.slice(0, 5);
  return VIDEO_CLIENTI.filter(v => v.rx.test(t));
}

// Garanzia deterministica: se un video è stato chiesto e il modello non ha messo
// il link esatto, lo aggiungiamo noi in fondo alla risposta.
export function appendRequestedVideos(text, requestText) {
  let out = String(text || '');
  const missing = requestedVideos(requestText).filter(v => !out.includes(v.url));
  if (!missing.length) return out;
  return out.replace(/\s+$/, '') + '\n\n' + missing.map(v => `${v.titolo}: ${v.url}`).join('\n');
}
