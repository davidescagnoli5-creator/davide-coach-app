# Questionari: domande condizionali e importazione JSON

## Domande condizionali

Ogni domanda di un questionario può avere una **condizione di visibilità** (`cond`):
la domanda compare al cliente solo se la risposta a una domanda **precedente** soddisfa la condizione.

```json
{ "qid": "<id della domanda sorgente>", "op": "eq", "val": "Sì" }
```

- Senza `cond` la domanda è sempre visibile: i questionari esistenti non cambiano.
- Se la domanda sorgente non ha ancora risposta, la condizione è falsa (la domanda dipendente resta nascosta).
- Le catene sono supportate: una domanda condizionale può essere sorgente di un'altra.
- Le risposte delle domande disattivate **non vengono salvate** e le domande obbligatorie disattivate non bloccano l'invio.
- Nel builder del professionista la regola si imposta dalla riga **Visibilità** di ogni domanda e viene mostrata in linguaggio semplice (es. «Mostra solo se a "Fumi?" risponde è "Sì"»). Eliminare o spostare una domanda sorgente rimuove automaticamente le condizioni che la referenziano, con avviso.

### Operatori per tipo di domanda sorgente

| Tipo sorgente | Operatori |
|---|---|
| Scelta singola, Sì/No | `eq` (è), `neq` (non è) |
| Scelta multipla | `has` (contiene), `hasnt` (non contiene) |
| Numero, Scala 1-5 | `eq`, `gt`, `gte`, `lt`, `lte` (virgola decimale accettata) |
| Data | `eq`, `gt` (dopo il), `lt` (prima del) |
| Testo breve/lungo | `txt` (contiene il testo), `eq`, `neq` |

### Caso di riferimento (anamnesi femminile)

«Hai il ciclo mestruale?» (Sì/No) → se **Sì** compaiono «Il ciclo è regolare?», «Data dell'ultima mestruazione» e «Sintomi o dolori legati al ciclo?». Se la persona risponde **No** (es. 65 anni, niente ciclo), nessuna domanda sul ciclo compare né viene richiesta. Cambiando la risposta, le domande si attivano/disattivano coerentemente. Questo esempio è già incluso nell'anamnesi base dell'app, insieme a: dolori articolari → zona e intensità; alcol → frequenza settimanale; fumo → sigarette al giorno → difficoltà a non fumare (catena).

## Importazione JSON

Nel builder professionista (sezione **Questionari**) il pulsante **Importa da JSON** crea questionari da una definizione JSON (incollata o da file). Il pulsante **Esporta** su ogni questionario scarica la sua definizione nello stesso formato: esporta → modifica → reimporta è il percorso supportato per le migrazioni (es. dai questionari CoachPlus).

### Schema

```json
{
  "title": "Anamnesi iniziale",
  "kind": "anamnesi",
  "intro": "Testo introduttivo per il cliente",
  "questions": [
    { "q": "Hai il ciclo mestruale?", "t": "yesno", "req": true },
    { "q": "Il ciclo è regolare?", "t": "choice", "opts": ["Sì", "No"], "req": true,
      "cond": { "src": 0, "op": "eq", "val": "Sì" } },
    { "q": "Data dell'ultima mestruazione", "t": "date",
      "cond": { "src": 0, "op": "eq", "val": "Sì" } }
  ]
}
```

- `kind`: `anamnesi` | `questionario` | `check`.
- `t`: `text` | `long` | `number` | `choice` | `multi` | `scale` | `yesno` | `date`. Sono accettati anche i nomi italiani («Scelta singola», «Sì / No», «Numero», «Scala 1-5», …) e le chiavi `domanda`/`tipo`/`opzioni`/`obbligatoria`.
- `cond.src`: indice 0-based della domanda sorgente, oppure il suo `id` nel file, oppure il suo testo esatto. La sorgente deve precedere la domanda.
- `cond.op`: operatori della tabella sopra (accettati anche `=`, `!=`, `>`, `>=`, `<`, `<=`, «contiene», …).
- Più questionari in una volta: un array JSON, oppure `{ "forms": [ ... ] }`.

All'importazione gli `id` vengono rigenerati, le condizioni vengono rimappate e validate: condizioni con sorgente assente/non precedente, operatore o valore non validi vengono rimosse e conteggiate nel messaggio di conferma. I questionari importati nascono come modelli del professionista: vanno poi assegnati ai clienti come gli altri.

### Migrazione dai questionari CoachPlus

1. Estrarre da CoachPlus la struttura esatta dei questionari (domande, tipi, opzioni, ordine, obbligatorietà).
2. Convertirla nello schema sopra (le logiche «mostra se…» diventano `cond`).
3. Importare da **Questionari → Importa da JSON**, verificare il conteggio domande/condizioni, aprire il questionario in **Modifica** per controllare le regole in linguaggio semplice.
4. Assegnare a un profilo di prova e compilare come cliente per la verifica finale prima dell'invio ai clienti reali.

## Campi nuovi (dicembre 2026, web/forms2.js)

Tipi in più per `t`: `rating` (scala numerica, `min`, `max`, `lmin`, `lmax`, `disp` = `num` | `bar` | `slider`, `step`, `unit`), `stars` (`max` 5 o 10), `emoji`, `imgchoice` (`opts` + `imgs` con un link per opzione, `many` per più risposte), `alloc` (torta: il cliente ripartisce il 100% tra le `opts`), `rank` (classifica delle `opts`), `matrix` (righe = `opts`, colonne = `cols`), `time`, `file` (`accept` = `img` | `video` | `any`), `sign` (firma), `info` (solo testo e media, senza risposta).

Campi facoltativi per ogni domanda:
- `help`: spiegazione sotto la domanda.
- `media`: link a foto o video (Drive, YouTube, immagini). Anche i link scritti nel testo della domanda vengono mostrati come anteprima e aperti dentro l'app.
- `attach: true`: il cliente può allegare foto o file alla risposta (salvati in `answers["<id>:f"]`).
- `conds`: più condizioni, con `logic` = `all` (tutte) o `any` (basta una). `cond` resta valido per una sola condizione. Operatore nuovo `filled` = "ha risposto qualcosa".
- `per: {"src": <indice>, "ex": ["voce esclusa"]}`: la domanda si ripete per ogni voce scelta nella domanda indicata; la risposta diventa `{voce: valore}`.

Le scelte singole fatte di numeri consecutivi (es. 1…10) vengono mostrate in automatico come scala che si riempie.
