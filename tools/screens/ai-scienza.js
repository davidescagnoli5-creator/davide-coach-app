// Guard: retrieval scientifico, privacy query, citazioni canoniche, nessun bypass AI.
const fs=require('fs'); const R=p=>fs.readFileSync(p,'utf8');
const sci=R('web/api/_science.mjs'), byok=R('web/api/_byok.mjs'), coach=R('web/api/coach.mjs'), assist=R('web/api/_assist.mjs'), live=R('web/api/_live.mjs');
const edge=R('supabase/functions/ai/index.ts'), day=R('supabase/functions/dayreport/index.ts'), map=R('supabase/functions/mapauto/index.ts');
const ok=(n,c)=>{if(!c)throw new Error(n); console.log('ok',n)};
ok('PubMed Europe PMC autori',/eutils\.ncbi/.test(sci)&&/europepmc/.test(sci)&&/authors:/.test(sci)&&/authors:/.test(edge));
ok('solo concetti generici',/mai nomi/.test(sci)&&/scienceConcepts/.test(sci));
ok('citazioni solo [S] e Fonti canoniche',/stripInventedCitations/.test(sci)&&/canonPaper/.test(sci)&&/Fonti canonica/.test(sci)&&/stripInventedCitations/.test(edge));
ok('Prova La mia AI via aiComplete',/aiPreview/.test(coach)&&/aiComplete\(tokenOf\(req\), \{ system, messages/.test(coach));
ok('science_done solo senza citazioni, validazione sempre',/science === false/.test(byok)&&/opt_out_no_citations/.test(edge)&&/validateScienceText\(r\.text, ev\)/.test(edge));
ok('assistente e visione con scienza',/appComplete\(\{ system: sys/.test(assist)&&/withScience\(VIS/.test(assist)&&/validateScienceText/.test(assist));
ok('Quasar live validato prima invio',/withScience\(p\.system/.test(live)&&/validateScienceText\(r\.text, sci\.evidence\)/.test(live));
ok('Edge dayreport mapauto con scienza',/scienceEvidence/.test(day)&&/validateScienceText/.test(day)&&/scienceEvidence/.test(map)&&/validateScienceText/.test(map));
ok('cliente qualsiasi domanda declinata',/qualsiasi domanda generica/.test(coach)&&/declinare la risposta/.test(coach)&&/red flag|segnali di allarme/.test(coach));
ok('mappa triangola dati e stile',/messaggi e trascrizioni/.test(edge)&&/STILE E METODO DEL COACH/.test(edge)&&/science_refresh/.test(edge));
(async()=>{
  const m=await import('../../web/api/_science.mjs');
  const ev={papers:[{authors:'Morton RW, Murphy KT',title:'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation',journal:'British Journal of Sports Medicine',date:'2018',pmid:'28698222',doi:'10.1136/bjsports-2017-097608',url:'https://pubmed.ncbi.nlm.nih.gov/28698222/'}]};
  const bad='Secondo Schoenfeld et al. (2017) servono circa 1,6 g/kg [S1]. Morton et al. (2018) PMID: 99999999, DOI: 10.9999/fake. Grgic et al. (2021) conferma [S9]. '+('Dato operativo coerente. '.repeat(12))+'\n\nFonti\nSchoenfeld BJ. Titolo inventato. PMID: 28698222; DOI: 10.1136/bjsports-2017-097608';
  const out=m.validateScienceText(bad,ev);
  ok('Schoenfeld Morton Grgic incoerenti rimossi',!/Schoenfeld|Grgic|99999999|10\.9999|Titolo inventato|\[S9\]/.test(out));
  ok('Fonti canoniche titolo autori PMID DOI',out.includes('[S1] Morton RW, Murphy KT. A systematic review')&&out.includes('PMID: 28698222; DOI: 10.1136/bjsports-2017-097608'));
  const grouped=m.validateScienceText('Evidenza coerente [S1, S1]. '+('Dato operativo coerente. '.repeat(12)),ev); ok('citazioni raggruppate normalizzate e Fonti complete',grouped.includes('[S1][S1]')&&grouped.includes('Fonti\n[S1] Morton'));
  const none=m.validateScienceText('Schoenfeld et al. (2017) PMID: 28698222 [S1]',null);
  ok('senza retrieval nessuna citazione',!/Schoenfeld|28698222|\[S1\]/.test(none));
})().catch(e=>{console.error(e);process.exit(1)});
