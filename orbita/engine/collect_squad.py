"""Collettore SQUAD -> people/drilldowns Orbita (sola lettura).

Uso operatore locale (usa la CLI Muse `ghl`, gia' autenticata):
  python3 engine/collect_squad.py --location <locationId> > people.json
Uso offline/test:
  python3 engine/collect_squad.py --opportunities opps.json --pipelines pipelines.json > people.json
Poi unisci `people` nel file metriche prima di audit.py, oppure usa --metrics in.json --out out.json.

Regole: dedup per contatto+area; nessun email/telefono nel payload; nomi/date/fasi solo
da SQUAD; importi mancanti restano null; probabilita' solo da segnali dichiarati qui sotto,
con confidence bassa/media. Il JSON contiene dati personali: va solo nel DB Orbita
autenticato (audit.notes.people), mai nel repository.
"""
import argparse, collections, json, re, subprocess, sys
from datetime import date, datetime, timezone

RENEWAL_PIPE = "PVqzhQvfMcUUhnbErQJO"   # Clienti Attivi e Rinnovi
PAYMENT_PIPE = "8jEInwBJSVB9hENim7Tm"   # Pipeline Pagamenti e Fatturazione
SALES_PIPE = "uHF4jQ3JZNc2iOR3j2ak"     # Pipeline di Vendita
BRIEFING_PIPE = "mqfCB1vKi47hwyVvIBrX"  # Pipeline Briefing Riservato

# giorni massimi alla scadenza implicati dalla fase (la data esatta non e' in SQUAD:
# non viene inventata, si mostra la finestra della fase + data ingresso in fase)
RENEWAL_WINDOW = {
    "Scaduto": (0, 100), "15 Giorni alla Scadenza": (15, 96),
    "1 Mese alla Scadenza": (30, 88), "2 Mesi alla Scadenza": (60, 76),
    "3 Mesi alla Scadenza": (90, 62), "Cliente Attivo": (None, 35),
    "Call di Rinnovo Fissata": (None, 70), "Rinnovato": (None, 10),
}
LATE_STAGE = "Pagamento in Ritardo"
SOON_STAGE = "Meno di 3 Giorni alla Scadenza della Rata"

def parse_dt(s):
    if not s: return None
    try: return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError: return None

def dstr(dt): return dt.date().isoformat() if dt else None

def due_from_name(name):
    """Data rata dal titolo opportunita': 'Nome - Rata 4/11/2026' o 'Nome - Rata 11/2026'."""
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", name or "")
    if m:
        try: return date(int(m.group(3)), int(m.group(2)), int(m.group(1))), False
        except ValueError: return None, False
    m = re.search(r"(\d{1,2})/(\d{4})", name or "")
    if m:
        try: return date(int(m.group(2)), int(m.group(1)), 1), True
        except ValueError: return None, False
    return None, False

def crm_link(location, contact_id):
    if not location or not contact_id: return []
    return [{"label": "Apri scheda SQUAD",
             "url": f"https://app.gohighlevel.com/v2/location/{location}/contacts/detail/{contact_id}"}]

def contact_name(o):
    return ((o.get("contact") or {}).get("name") or "").strip() or None

def probability(signals):
    """signals: [(label, weight)] dichiarati dal collettore. Base 45, clamp 5-95."""
    if not signals: return None, None, []
    v = 45 + sum(w for _, w in signals)
    conf = "media" if len(signals) >= 3 else "bassa"
    return max(5, min(95, v)), conf, [f"{w:+d} {label}" for label, w in signals]

def collect(opps, stage_name, location, today=None):
    today = today or datetime.now(timezone.utc).date()
    by_pipe = collections.defaultdict(list)
    for o in opps: by_pipe[o.get("pipelineId")].append(o)
    stage = lambda o: stage_name.get(o.get("pipelineStageId"), "")
    people, summary = [], {}

    # contatti con rata in ritardo: segnale incrociato per i rinnovi
    late_contacts = {o["contactId"] for o in by_pipe[PAYMENT_PIPE] if stage(o) == LATE_STAGE and o.get("contactId")}

    # --- Rinnovi: dedup contatto, fase piu' urgente vince, segnali da tutte le fasi ---
    groups = collections.defaultdict(list)
    for o in by_pipe[RENEWAL_PIPE]:
        if o.get("contactId") and contact_name(o): groups[o["contactId"]].append(o)
    renewals = []
    for cid, os_ in groups.items():
        stages = [stage(o) for o in os_]
        actionable = [s for s in stages if s != "Rinnovato"]
        if not actionable: continue
        # fase con scadenza piu' vicina; "Call fissata"/"Cliente Attivo" sono segnali, non finestre
        windowed = [s for s in actionable if RENEWAL_WINDOW.get(s, (None, 0))[0] is not None]
        best_stage = (min(windowed, key=lambda s: RENEWAL_WINDOW[s][0]) if windowed
                      else max(actionable, key=lambda s: RENEWAL_WINDOW.get(s, (None, 0))[1]))
        days, urgency = RENEWAL_WINDOW.get(best_stage, (None, 50))
        urgency = max([urgency] + [RENEWAL_WINDOW.get(s, (None, 0))[1] for s in actionable])
        main = max((o for o in os_ if stage(o) == best_stage),
                   key=lambda o: o.get("updatedAt") or "")
        signals = []
        if "Call di Rinnovo Fissata" in stages: signals.append(("call di rinnovo fissata in SQUAD", 20))
        if "Rinnovato" in stages: signals.append(("ha gia' rinnovato in passato", 15))
        if "Cliente Attivo" in stages: signals.append(("cliente attivo", 5))
        if best_stage == "Scaduto": signals.append(("percorso scaduto senza rinnovo registrato", -20))
        if cid in late_contacts: signals.append(("rata in ritardo in Pipeline Pagamenti", -15))
        upd = parse_dt(main.get("updatedAt"))
        if upd and (today - upd.date()).days <= 30: signals.append(("scheda aggiornata negli ultimi 30 giorni", 5))
        prob, conf, sig = probability(signals)
        amount = main.get("monetaryValue") or None
        renewals.append({
            "area": "Rinnovi", "contact_id": cid, "opportunity_id": main.get("id"), "name": contact_name(main), "stage": best_stage,
            "stages": sorted(set(stages)), "due_label": best_stage,
            "stage_since": dstr(parse_dt(main.get("lastStageChangeAt"))),
            "days_left": days, "amount": amount, "urgency": urgency,
            "probability": prob, "confidence": conf, "signals": sig,
            "last_contact": dstr(upd), "links": crm_link(location, cid),
            "next_step": ("Call di rinnovo oggi" if urgency >= 96 else
                          "Fissa call di rinnovo questa settimana" if urgency >= 70 else
                          "Prepara Roadmap fase successiva e fissa call a 60 giorni"),
            "owner": "Davide", "mode": "Call 20 minuti, messaggio solo per fissarla",
            "source": "SQUAD Clienti Attivi e Rinnovi",
        })
    renewals.sort(key=lambda p: (-p["urgency"], p["days_left"] if p["days_left"] is not None else 999, p["name"]))
    people += renewals
    summary["rinnovi"] = {"contatti_totali": len(groups), "contatti_azionabili": len(renewals),
        "entro_15g": sum(1 for p in renewals if p["stage"] == "15 Giorni alla Scadenza"),
        "entro_60g": sum(1 for p in renewals if p["days_left"] is not None and 0 < p["days_left"] <= 60),
        "entro_90g": sum(1 for p in renewals if p["days_left"] is not None and 0 < p["days_left"] <= 90),
        "scaduti": sum(1 for p in renewals if p["stage"] == "Scaduto"),
        "call_fissata": sum(1 for p in renewals if "Call di Rinnovo Fissata" in p["stages"]),
        "importo_mancante": sum(1 for p in renewals if p["amount"] is None)}

    # --- Rate in ritardo: aggrega per contatto ---
    groups = collections.defaultdict(list)
    for o in by_pipe[PAYMENT_PIPE]:
        if stage(o) == LATE_STAGE and o.get("contactId") and contact_name(o):
            groups[o["contactId"]].append(o)
    payments = []
    for cid, os_ in groups.items():
        dues = [due_from_name(o.get("name")) for o in os_]
        known_dues = [d for d, _ in dues if d]
        earliest = min(known_dues) if known_dues else None
        month_only = any(mo for d, mo in dues if d == earliest)
        amounts = [o["monetaryValue"] for o in os_ if o.get("monetaryValue")]
        missing = len(os_) - len(amounts)
        days = (earliest - today).days if earliest else None
        urgency = 92 if days is not None and days < -60 else 84 if days is not None and days < 0 else 70
        if len(os_) >= 3: urgency = min(97, urgency + 5)
        signals = [("rata in ritardo registrata", -10)]
        if amounts: signals.append(("importo compilato nel CRM", 5))
        if missing: signals.append((f"{missing} importi mancanti nel CRM", -5))
        prob, conf, sig = probability(signals)
        payments.append({
            "area": "Incassi e rate", "contact_id": cid, "opportunity_ids": [o.get("id") for o in os_], "name": contact_name(os_[0]), "stage": LATE_STAGE,
            "due_date": earliest.isoformat() if earliest else None,
            "due_label": (earliest.strftime("%m/%Y") + " (mese dal titolo rata)" if earliest and month_only
                          else earliest.isoformat() if earliest else "data non nel titolo rata"),
            "days_left": days, "amount": sum(amounts) if amounts else None,
            "installments": f"{len(os_)} rate in ritardo, {missing} importi mancanti",
            "urgency": urgency, "probability": prob, "confidence": conf, "signals": sig,
            "last_contact": dstr(max((parse_dt(o.get("updatedAt")) for o in os_ if parse_dt(o.get("updatedAt"))), default=None)),
            "links": crm_link(location, cid),
            "next_step": "Verifica importo e pagamento, poi promemoria cortese",
            "owner": "Davide / amministrazione", "mode": "Messaggio cortese, poi call se non risponde in 48 ore",
            "source": "SQUAD Pipeline Pagamenti e Fatturazione",
        })
    payments.sort(key=lambda p: (-p["urgency"], p["days_left"] if p["days_left"] is not None else 999, p["name"]))
    people += payments
    summary["rate_ritardo"] = {"opportunita": sum(1 for o in by_pipe[PAYMENT_PIPE] if stage(o) == LATE_STAGE),
        "contatti": len(payments), "importo_noto_eur": sum(p["amount"] or 0 for p in payments),
        "contatti_senza_importo": sum(1 for p in payments if p["amount"] is None)}

    # --- Acquisizione: lead Briefing mai contattati (piu' vecchi prima, cap 80) ---
    seen, leads = set(), []
    for o in sorted(by_pipe[BRIEFING_PIPE], key=lambda o: o.get("createdAt") or ""):
        if stage(o) != "Nuovo Lead" or not o.get("contactId") or o["contactId"] in seen or not contact_name(o): continue
        seen.add(o["contactId"])
        created = parse_dt(o.get("createdAt"))
        age = (today - created.date()).days if created else None
        leads.append({"area": "Acquisizione contatti", "contact_id": o["contactId"], "opportunity_id": o.get("id"), "name": contact_name(o), "stage": "Nuovo Lead",
            "due_label": "mai contattato", "stage_since": dstr(created), "days_left": None,
            "amount": None, "urgency": 80 if age and age > 30 else 68,
            "probability": None, "confidence": None,
            "signals": [f"lead Briefing da {age} giorni senza contatto registrato"] if age is not None else [],
            "last_contact": dstr(created), "links": crm_link(location, o["contactId"]),
            "next_step": "Messaggio personale e proposta Analisi di Selezione",
            "owner": "Elena/Chiara + Davide", "mode": "Messaggio personale, poi Analisi di Selezione",
            "source": "SQUAD Pipeline Briefing Riservato"})
    people += leads[:80]
    summary["briefing_mai_contattati"] = {"contatti": len(leads), "in_payload": min(len(leads), 80)}

    # --- Setting/Vendita: call fissate, da rischedulare, no-show ---
    area_of = {"Discovery Call Fissata": ("Appuntamenti (setting)", 72),
               "Sales Call Fissata": ("Vendita in call", 78),
               "Da Rischedulare": ("Appuntamenti (setting)", 82),
               "No Show Discovery": ("Appuntamenti (setting)", 76),
               "No Show Sales": ("Vendita in call", 80),
               "In Attesa del Pagamento": ("Vendita in call", 86)}
    seen, calls = set(), []
    for o in by_pipe[SALES_PIPE]:
        st = stage(o)
        if st not in area_of or not o.get("contactId") or not contact_name(o): continue
        key = (o["contactId"], st)
        if key in seen: continue
        seen.add(key)
        area, urgency = area_of[st]
        calls.append({"area": area, "contact_id": o["contactId"], "opportunity_id": o.get("id"), "name": contact_name(o), "stage": st, "due_label": st,
            "stage_since": dstr(parse_dt(o.get("lastStageChangeAt"))), "days_left": None,
            "amount": o.get("monetaryValue") or None, "urgency": urgency,
            "probability": None, "confidence": None,
            "signals": [f"fase SQUAD: {st}"],
            "last_contact": dstr(parse_dt(o.get("updatedAt"))),
            "links": crm_link(location, o["contactId"]),
            "next_step": "Prepara call e registra esito nel CRM",
            "owner": "Davide", "mode": "Call", "source": "SQUAD Pipeline di Vendita"})
    calls.sort(key=lambda p: (-p["urgency"], p["name"]))
    people += calls[:80]
    summary["call_e_attese"] = {"contatti_fase": len(calls), "in_payload": min(len(calls), 80)}

    return {"generated_at": datetime.now(timezone.utc).isoformat(),
            "source": "SQUAD (HighLevel) sola lettura", "summary": summary, "people": people}

def person_key(p):
    cid=p.get("contact_id")
    if not cid:
        for l in p.get("links") or []:
            m=re.search(r"/contacts/detail/([^/?#]+)", l.get("url") or "")
            if m: cid=m.group(1); break
    return f"{p.get('area','')}|{cid or (p.get('name') or '').strip().lower()}"

def apply_overrides(result, overrides):
    """Override locale/sync vince sul collettore. Perso/rinnovato restano visibili
    con stato esplicito ma escono dai conteggi azionabili."""
    if isinstance(overrides, dict): overrides=overrides.get("overrides") or list(overrides.values())
    by={o.get("person_key"):o for o in overrides or [] if o.get("person_key")}
    today=datetime.now(timezone.utc).date()
    for p in result.get("people",[]):
        p["person_key"]=person_key(p)
        o=by.get(p["person_key"])
        if not o: continue
        fields=o.get("fields") or o
        for k in ("status","end_date","due_date","amount","probability","notes","next_step","stage","plan","paid","installments","owner","mode"):
            if fields.get(k) is not None: p[k]=fields[k]
        if fields.get("status"): p["stage"]=fields["status"]
        d=fields.get("end_date") or fields.get("due_date")
        if d:
            try: p["days_left"]=(date.fromisoformat(str(d)[:10])-today).days
            except ValueError: pass
            p["due_label"]=str(d)[:10]
        p["override"]={"source":o.get("source","locale"),"updated_at":o.get("updated_at"),"actor":o.get("actor")}
        p["source"]=(p.get("source") or "SQUAD")+" + override "+str(o.get("source","locale"))
    ren=[p for p in result["people"] if p.get("area")=="Rinnovi"]
    act=[p for p in ren if norm_status(p.get("status") or p.get("stage")) not in ("perso","rinnovato","chiuso")]
    if "rinnovi" in result.get("summary",{}):
        result["summary"]["rinnovi"].update({"contatti_azionabili":len(act),
          "persi":sum(1 for p in ren if norm_status(p.get("status"))=="perso"),
          "rinnovati":sum(1 for p in ren if norm_status(p.get("status"))=="rinnovato"),
          "override_applicati":sum(1 for p in result["people"] if p.get("override"))})
    return result

def norm_status(v):
    return re.sub(r"[^a-z]","",str(v or "").lower())

def fetch_squad(location):
    def call(body):
        r = subprocess.run(["/opt/hatch/bin/ghl", "execute-operation", "--operation-id",
                            "search-opportunities-advanced", "--location-id", location,
                            "--params-json", json.dumps({"body": body})],
                           capture_output=True, text=True)
        d = json.loads(r.stdout)
        return json.loads(d["result"]["content"][0]["text"])["data"]
    r = subprocess.run(["/opt/hatch/bin/ghl", "execute-operation", "--operation-id",
                        "get-pipelines", "--location-id", location], capture_output=True, text=True)
    pipes = json.loads(json.loads(r.stdout)["result"]["content"][0]["text"])["data"]["pipelines"]
    stage_name = {s["id"]: s["name"] for p in pipes for s in p.get("stages", [])}
    seen, cursor = {}, None
    for _ in range(30):
        body = {"limit": 500}
        if cursor: body["searchAfter"] = cursor
        ops = call(body).get("opportunities", [])
        new = [o for o in ops if o["id"] not in seen]
        for o in ops: seen[o["id"]] = o
        if not ops or not new: break
        cursor = ops[-1].get("sort")
    return list(seen.values()), stage_name

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--location")
    ap.add_argument("--opportunities"); ap.add_argument("--pipelines")
    ap.add_argument("--metrics"); ap.add_argument("--out"); ap.add_argument("--overrides", help="JSON override Orbita: vincono sul collettore")
    a = ap.parse_args()
    if a.opportunities:
        opps = json.load(open(a.opportunities))
        pipes = json.load(open(a.pipelines))
        if isinstance(pipes, dict): pipes = pipes.get("pipelines", [])
        stage_name = {s["id"]: s["name"] for p in pipes for s in p.get("stages", [])}
    elif a.location:
        opps, stage_name = fetch_squad(a.location)
    else:
        ap.error("serve --location oppure --opportunities/--pipelines")
    result = collect(opps, stage_name, a.location)
    if a.overrides: result = apply_overrides(result, json.load(open(a.overrides)))
    if a.metrics:
        m = json.load(open(a.metrics)); m["people"] = result["people"]
        m["people_summary"] = result["summary"]; m["people_generated_at"] = result["generated_at"]
        out = json.dumps(m, ensure_ascii=False, indent=1)
    else:
        out = json.dumps(result, ensure_ascii=False, indent=1)
    if a.out:
        open(a.out, "w").write(out)
        print(json.dumps(result["summary"], ensure_ascii=False), file=sys.stderr)
    else:
        print(out)

if __name__ == "__main__":
    main()
