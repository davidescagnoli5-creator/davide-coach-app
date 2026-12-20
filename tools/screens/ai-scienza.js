// Guard statico: retrieval scientifico, privacy query, citazioni validate, cliente generico.
const fs=require('fs'); const R=p=>fs.readFileSync(p,'utf8');
const sci=R('web/api/_science.mjs'), byok=R('web/api/_byok.mjs'), coach=R('web/api/coach.mjs'), edge=R('supabase/functions/ai/index.ts'), ui=R('web/byok.js');
const ok=(n,c)=>{if(!c)throw new Error(n); console.log('ok',n)};
ok('PubMed Europe PMC',/eutils\.ncbi/.test(sci)&&/europepmc/.test(sci)&&/eutils\.ncbi/.test(edge));
ok('solo concetti generici',/mai nomi/.test(sci)&&/scienceConcepts/.test(sci));
ok('citazioni DOI PMID validate',/validateScienceText/.test(sci)&&/PMID: non verificato/.test(sci));
ok('centrale aiComplete appComplete',/withScience/.test(byok)&&/science_done/.test(byok));
ok('cliente qualsiasi domanda declinata',/qualsiasi domanda generica/.test(coach)&&/declinare la risposta/.test(coach)&&/red flag|segnali di allarme/.test(coach));
ok('mappa triangola dati e stile',/messaggi e trascrizioni/.test(edge)&&/STILE E METODO DEL COACH/.test(edge)&&/science_refresh/.test(edge));
ok('UI fonti',/Letteratura scientifica collegata/.test(ui)&&/PubMed/.test(ui));
