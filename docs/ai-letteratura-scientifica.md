# AI Meridian e letteratura scientifica

- Retrieval a ogni richiesta sostanziale da PubMed E-utilities ed Europe PMC, gratuiti senza chiave; NCBI opzionale `NCBI_API_KEY` alza 3→10 richieste/s. Contatto `SCIENCE_CONTACT_EMAIL`.
- Query: solo concetti generici mappati da italiano a inglese. Mai nomi, testi cliente, trascrizioni, referti o identificativi alle banche dati.
- Ranking: linee guida, revisioni sistematiche/meta-analisi, RCT, review; recency e journal. Nel corpo sono ammesse solo citazioni [S#] recuperate; autori, anni, titoli, journal, PMID, DOI e link scritti dal modello vengono rimossi. La sezione Fonti è generata dal server con autori, titolo, journal, data, PMID e DOI dei metadati recuperati, così un identificativo valido non può essere attribuito a un altro articolo.
- Triangolazione: dati cliente/questionari/chat-trascrizioni/piani/diario/progressi/wearable + evidenza + `profiles.ai` (La mia AI). Conflitti e dati mancanti dichiarati; sicurezza prima del metodo.
- Cliente: domande generiche e personali salute/nutrizione/allenamento/performance/sintomi/esami/farmaci con declinazione individuale, red flag, niente diagnosi definitiva o modifiche farmaci.
- Aggiornamento: retrieval live a richiesta (quindi quotidiano) + Edge `science_refresh` interno per 10 temi e cache `ai_science_cache` dopo SQL. Schedulare refresh giornaliero service-role in Supabase Cron.
- Copertura: Prova La mia AI, Coach AI chat/reply, screening alimentare/circadiano, assistente professionista e visione, Quasar live, generazione piani, automazioni flows, Edge ai complete/map/map_edit, dayreport e mapauto. Nessun flag science_done fidato dal client. Trascrizione pura e lettura bilancia restano trascrizione, senza citazioni inventate.
