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
