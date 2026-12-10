// Test fix 2026-12-10 (secondo passaggio): lettore vocale chat senza 404,
// card Tipo di account visibile all'owner, client_price con prezzi di riserva.
// Esegui: node tools/test-fix5-20261210.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };
const R = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const chat = R('web/chat.js'), bz = R('web/business.js');

/* 1) normPath: percorso pulito, prefisso bucket, URL firmati e pubblici */
{
  const m = chat.match(/const normPath = p => \{[\s\S]*?\};/);
  ok('normPath trovata', !!m);
  const normPath = eval(m[0].replace('const normPath =', ''));
  ok('percorso pulito invariato', normPath('abc/def.webm') === 'abc/def.webm');
  ok('slash + prefisso voice rimossi', normPath('/voice/abc/def.webm') === 'abc/def.webm');
  ok('prefisso voice ripetuto rimosso', normPath('voice/voice/abc/def.webm') === 'abc/def.webm');
  ok('URL firmato ridotto alla chiave', normPath('https://x.supabase.co/storage/v1/object/sign/voice/c1/p1/f.webm?token=abc') === 'c1/p1/f.webm');
  ok('URL pubblico ridotto alla chiave', normPath('https://x.supabase.co/storage/v1/object/public/voice/c1/p1/f.webm') === 'c1/p1/f.webm');
  ok('spazi e codifica URL gestiti', normPath(' voice/c1/p1/f%20a.webm ') === 'c1/p1/f a.webm');
  ok('vuoto resta vuoto', normPath('') === '' && normPath(null) === '');
}

/* 2) candidati + verifica esistenza + ripieghi */
{
  const m = chat.match(/const audioCandidates = m => \{[\s\S]*?\};/);
  ok('audioCandidates trovata', !!m);
  const normPath = p => { let s = String(p || '').trim(); try { s = decodeURIComponent(s); } catch (e) {} const u = s.match(/\/(?:object\/(?:sign|public|authenticated)\/)?voice\/(.+)$/); if (u) s = u[1].split('?')[0]; return s.replace(/^\/+/, '').replace(/^(voice\/)+/, ''); };
  const audioCandidates = eval(m[0].replace('const audioCandidates =', ''));
  const c = audioCandidates({ audio_path: 'voice/c1/p1/flow-1.webm', client_id: 'c1', pro_id: 'p1' });
  ok('candidati: registrato + cartelle cliente/coach in entrambi gli ordini', c[0] === 'c1/p1/flow-1.webm' && c.includes('p1/c1/flow-1.webm') && c.length === 2);
  ok('candidati senza id: solo percorso registrato', audioCandidates({ audio_path: 'a/b.webm' }).join() === 'a/b.webm');
  ok('firma verificata con richiesta Range (niente URL firmati per oggetti assenti)', chat.includes("headers: { Range: 'bytes=0-0' }") && chat.includes('r.status === 206'));
  ok('ripiego download presente', chat.includes("sb.storage.from('voice').download(p)"));
  ok('ripiego elenco cartella conversazione', chat.includes("sb.storage.from('voice').list(dir"));
  ok('retry su errore con cache invalidata', chat.includes('delete AU[normPath(m.audio_path)]') && chat.includes('resolveAudio(m, true)'));
  ok('messaggio pulito se il file manca davvero', chat.includes("chToast('Vocale non disponibile: il file non è più presente.')"));
  ok('niente prefisso "Messaggio non inviato" per la riproduzione', !chat.includes("alertBox('vocale non disponibile"));
  ok('eliminazione rimuove il percorso normalizzato', chat.includes('remove([normPath(m.audio_path)])'));
}

/* 3) Tipo di account visibile e modificabile anche per l'owner */
{
  ok('owner: card Tipo di account presente', bz.includes("l'owner vede e può cambiare il tipo di account") && bz.includes('data-bz="atype:enterprise"'));
  ok('owner: tipo attuale dichiarato, cambio solo a salvataggio confermato', bz.includes('Tipo attuale:') && bz.includes('Il cambio avviene solo quando salvi e confermi'));
  ok('owner: salvataggio chiama solo set_account_type (niente set_my_plan)', /if \(isOwner\(\)\) \{ \/\/ owner: cambia solo il tipo di account[\s\S]*?set_account_type[\s\S]*?return planBox\(box\);/.test(bz));
  ok('owner: conferma esplicita prima del cambio tipo', bz.includes("bzConfirm(SEL.accountType === 'enterprise' ? 'Passare ad account Azienda?'"));
  ok('owner: resta tutto incluso e gratuito', bz.includes('Account proprietario</span>: tutto incluso e gratuito'));
  ok('non-owner: card Tipo di account invariata', bz.includes('const acctCard =') && bz.includes('Canone azienda'));
}

/* 4) client_price robusta + Area Owner resiliente */
{
  const q = R('supabase/owner-client-price-fix.sql');
  ok('fix SQL: prezzi di riserva Base 4,99/49 e Plus 9,99/99', q.includes("when 'base' then case when p_period = 'anno' then 49 else 4.99 end") && q.includes("when 'plus' then case when p_period = 'anno' then 99 else 9.99 end"));
  ok('fix SQL: client_price non solleva mai (exception handler)', q.includes('exception when others then'));
  ok('fix SQL: listino clienti creato/riparato se vuoto', q.includes("on conflict (k) do nothing") && q.includes("jsonb_array_length(v->'plans') = 0"));
  ok('fix SQL: SELECT di verifica finale', q.includes('base_mese') && q.includes('plus_anno'));
  const ca = R('supabase/clienti-autonomi.sql');
  ok('clienti-autonomi: stessa client_price robusta', ca.includes('exception when others then') && ca.includes('else 4.99 end'));
  ok('frontend: prezzi clienti di riserva nel caricamento listino', bz.includes("month: 4.99, year: 49") && bz.includes("month: 9.99, year: 99"));
  ok('Area Owner: utenti visibili anche se la fatturazione fallisce', bz.includes('billErr') && bz.includes('Fatturazione non disponibile'));
  ok('Area Owner: numeri esistenti invariati (MRR, pacchetti coach)', bz.includes("eur(B.client_packages.monthly_equiv)") && bz.includes("'MRR (ricavo mensile ricorrente)'"));
}

/* 5) SQL vocali: normalizzazione + diagnostica */
{
  const q = R('supabase/voice-chat-fix2.sql');
  ok('normalizza audio_path con URL/prefissi', q.includes('regexp_replace') && q.includes("kind = 'audio'"));
  ok('policy SELECT esplicita con proprietario e cartelle coppia', q.includes('owner = auth.uid()') && q.includes('(storage.foldername(name))[2] = auth.uid()::text'));
  ok('diagnostica messaggi<->oggetti storage', q.includes('vocali_senza_file') && q.includes('esempi_senza_file'));
}

console.log(`\n${pass} controlli superati`);
