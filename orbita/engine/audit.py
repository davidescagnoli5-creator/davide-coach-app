"""Orbita engine: dato un file di metriche (raccolte dai connettori) calcola audit e report e stampa SQL per Supabase.
Uso: python3 audit.py metriche.json > out.sql"""
import json, sys
from datetime import date

MESI={'01':'gennaio','02':'febbraio','03':'marzo','04':'aprile','05':'maggio','06':'giugno','07':'luglio','08':'agosto','09':'settembre','10':'ottobre','11':'novembre','12':'dicembre'}
def clamp(x, a=0, b=100): return max(a, min(b, int(round(x))))
def num(n): return f"{round(n):,}".replace(",", ".")
def eur(n): return f"{round(n):,}".replace(",", ".") + " €"

def run(m):
    months = m["months"]
    full = [x for x in months if not x.get("partial")]
    part = [x for x in months if x.get("partial")]
    calls = sum(x["sales_calls"] for x in full); wins = sum(x["wins"] for x in full); rev = sum(x["revenue"] for x in full)
    close = wins / calls if calls else 0
    ticket = rev / wins if wins else 0
    base = full[:2]; recent = full[-2:]; last = full[-1]
    base_calls = sum(x["sales_calls"] for x in base) / len(base)
    base_rev = sum(x["revenue"] for x in base) / len(base)
    rec_rev = sum(x["revenue"] for x in recent) / len(recent)
    close_cons = min(close, 0.30)
    target_calls = round(base_calls * 0.6)
    rev_gap = max(0, base_rev - rec_rev)

    c, r, p, t = m["crm"], m["renewals"], m["payments"], m["tracker"]
    so = m.get("social")
    expiring = r["exp3"] + r["exp2"] + r["exp1"] + r["exp15"]
    ren_rate = r["renewed"] / (r["renewed"] + r["expired"]) if (r["renewed"] + r["expired"]) else 0
    ren_ticket = r["renewed_value"] / r["renewed"] if r["renewed"] else ticket
    ren_loss_m = max(0, (0.5 - ren_rate) * expiring * ren_ticket / 3)
    ren_gain_m = max(0, (0.6 - ren_rate) * expiring * ren_ticket / 3)
    set_gain_m = max(0, (target_calls - last["sales_calls"]) * close_cons * ticket)
    pace = None
    if part and m.get("dec_days"):
        pace = round(part[0]["sales_calls"] / m["dec_days"] * 30)

    drop = 1 - last["sales_calls"] / base_calls if base_calls else 0
    areas = [
        {"name": "Acquisizione contatti", "score": clamp(40 + min(c["prospects"], 3000) / 100)},
        {"name": "Appuntamenti (setting)", "score": clamp(100 * (1 - drop) * 0.9 + (15 if pace and pace >= target_calls else 0))},
        {"name": "Vendita in call", "score": clamp(close * 180)},
        {"name": "Rinnovi", "score": clamp(ren_rate * 130)},
        {"name": "Incassi e rate", "score": clamp(100 - p["late"] * 2)},
        {"name": "Dati e controllo", "score": clamp(t["outbound_month"] / 150 * 100 + 10)},
    ]
    weights = [1, 1.5, 1, 1.2, 0.8, 0.5]
    yt_ratio = 1
    if so:
        yt = so["youtube"]; yt_ratio = yt["avg_views_last_month"] / yt["avg_views_prev"] if yt["avg_views_prev"] else 1
        s_score = 30 + min(so["instagram"]["followers"] / 1000, 25) + 30 * min(yt_ratio, 1) - (5 if so["facebook"].get("bio_outdated") else 0) - (5 if not so["meta_ads"] else 0)
        areas.append({"name": "Contenuti e social", "score": clamp(s_score)})
        weights.append(1)
    health = clamp(sum(a["score"] * w for a, w in zip(areas, weights)) / sum(weights))

    renew_weak = ren_loss_m >= set_gain_m
    if renew_weak:
        weak = {"key": "rinnovi", "area": "Rinnovi",
            "title": f"Trovi clienti, ma ne tieni pochi: rinnova solo il {ren_rate*100:.0f}% di chi arriva a scadenza.",
            "why": (f"Negli ultimi mesi {r['renewed']} clienti hanno rinnovato e {r['expired']} sono usciti. Nei prossimi 90 giorni ne scadono altri {expiring} "
                    f"({r['exp15']} entro 15 giorni, {r['exp1']} entro un mese). Le call di vendita invece si stanno riprendendo: {last['sales_calls']} a {MESI[last['period'][5:]]}"
                    + (f" e {part[0]['sales_calls']} nei primi {m['dec_days']} giorni di dicembre" if pace else "") +
                    f", con il {close*100:.0f}% di chiusura. Ogni cliente che esce va sostituito con una vendita nuova, che costa una call e settimane di contenuti."),
            "loss_month": round(ren_loss_m),
            "loss_note": f"Differenza tra il {ren_rate*100:.0f}% attuale e un 50% di rinnovi, su {expiring} scadenze e rinnovo medio {eur(ren_ticket)}, divisa sui 3 mesi.",
            "gain_month": round(ren_gain_m),
            "gain_note": f"Portando i rinnovi al 60% con la call a 60 giorni dalla scadenza. Vale per i prossimi 3 mesi, poi si ricalcola."}
    else:
        weak = {"key": "setting", "area": "Appuntamenti (setting)",
            "title": f"I contatti arrivano, ma non diventano call di vendita: da {base_calls:.0f} al mese a {last['sales_calls']}.",
            "why": f"Quando arrivi in call vendi bene ({close*100:.0f}% di chiusura): il blocco è nel passaggio da lead ad appuntamento.",
            "loss_month": round(rev_gap), "loss_note": f"Vendite medie {base[0]['label']}-{base[1]['label']} {eur(base_rev)}/mese contro {recent[0]['label']}-{recent[1]['label']} {eur(rec_rev)}/mese.",
            "gain_month": round(set_gain_m), "gain_note": f"Tornando a {target_calls} call al mese, chiusura prudente {close_cons*100:.0f}%, ticket {eur(ticket)}."}

    funnel = {"stages": [
        {"label": "Follower Instagram", "n": so["instagram"]["followers"]} if so else None,
        {"label": "Prospect da social (CRM)", "n": c["prospects"]},
        {"label": "Lead Briefing Riservato", "n": c["briefing_total"]},
        {"label": "…mai contattati", "n": c["briefing_new"], "hot": True},
        {"label": "In nurturing WhatsApp", "n": c["nurturing_wa"]},
        {"label": "Discovery fissate aperte", "n": c["discovery_open"]},
        {"label": "Sales call / valutazione", "n": c["sales_stage"]},
        {"label": "Vendite chiuse (da giugno)", "n": c["won_total"]},
    ], "note": "Numeri attuali delle fasi nel CRM, più i follower Instagram in cima. La barra rossa è il gruppo più grande di contatti caldi fermo senza un'azione."}
    funnel["stages"] = [x for x in funnel["stages"] if x]

    lead_recovery = round(c["briefing_new"] * 0.05 * close_cons * ticket)
    actions = [
        {"key": "rinnovi-60", "area": "Rinnovi", "title": f"Call di rinnovo a 60 giorni per i {r['exp2']} clienti in scadenza a 2 mesi (e subito i {r['exp15']} entro 15 giorni)",
         "how": "Porta in call la Previsione strategica della fase successiva della loro Roadmap: il cliente vede i prossimi 6 mesi e i risultati già ottenuti prima di decidere. Fissala in automatico dal CRM quando mancano 60 giorni.",
         "value": f"Al 60% di rinnovi: circa +{eur(ren_gain_m)} al mese per 3 mesi"},
        {"key": "slot-fissi", "area": "Appuntamenti (setting)", "title": f"Tieni almeno {target_calls} Analisi di Selezione al mese",
         "how": f"Dicembre va bene ({part[0]['sales_calls'] if part else '-'} call in {m.get('dec_days','-')} giorni). Blocca 3 slot fissi a settimana così il ritmo non dipende da quanto scrive Elena: settembre e ottobre si sono fermati a 3 call.",
         "value": f"Ogni call in più vale circa {eur(close_cons*ticket)}"},
    ]
    if so:
        yt = so["youtube"]
        actions.append({"key": "yt-reel", "area": "Contenuti e social", "title": "Sposta tempo da YouTube a reel Instagram",
            "how": f"Ultimo mese: {yt['videos_last_month']} video lunghi su YouTube a circa {yt['avg_views_last_month']} visualizzazioni l'uno (erano {yt['avg_views_prev']}). Instagram ha {so['instagram']['followers']//1000}K follower e reel da {num(so['instagram']['top_reels'][0]['likes'])} like, e nelle recensioni Google i clienti dicono di averti trovato lì. Fai 1 video lungo a settimana e tagliane 3 reel per manager e imprenditori.",
            "value": "Stesse ore, più contatti dal canale che vende"})
    actions += [
        {"key": "recupero-briefing", "area": "Acquisizione contatti", "title": f"Recupera i {c['briefing_new']} lead del Briefing Riservato mai contattati",
         "how": "Messaggio WhatsApp dell'assistente con una mini mappa dei 4 fronti costruita sui loro dati e il link per prenotare l'Analisi di Selezione.",
         "value": f"Se prenota il 5%: circa {eur(lead_recovery)} una tantum"},
        {"key": "rate-ritardo", "area": "Incassi e rate", "title": f"Sistema le {p['late']} rate in ritardo",
         "how": "Nel CRM quasi nessuna rata ha l'importo compilato. Compila gli importi e attiva il promemoria a 3 giorni dalla scadenza.",
         "value": "Prima serve il dato"},
    ]
    others = []
    if so:
        others += [
            {"area": "Contenuti e social", "title": "Il pubblico dei reel è più largo dell'offerta", "value": "posizionamento",
             "text": f"I reel con più risultati ({num(so['instagram']['top_reels'][0]['likes'])} e {num(so['instagram']['top_reels'][1]['likes'])} like) parlano di salute in generale, mentre da settembre vendi un'Analisi di Selezione per executive e imprenditori. Le call sono scese a 3 al mese proprio a settembre-ottobre, nel cambio di nome e di target. È un'ipotesi: la confermo quando Instagram è collegato con i dati di chi ti scrive."},
            {"area": "Acquisizione contatti", "title": "Zero pubblicità attiva", "value": "Meta Ads",
             "text": "Nella Libreria inserzioni di Meta non risulta nessun annuncio di DS Multiverse: tutto il flusso arriva da contenuti organici. Con 61 recensioni a 5 stelle hai materiale pronto per un annuncio di prova a budget basso, da valutare dopo i rinnovi."},
            {"area": "Contenuti e social", "title": "Facebook punta al vecchio profilo", "value": "2 minuti",
             "text": f"La bio della pagina Facebook ({num(so['facebook']['followers'])} follower) mostra ancora il vecchio nome Instagram davide_nutrition_trainer. Aggiorna il link."},
            {"area": "Contenuti e social", "title": "TikTok già orientato al target giusto", "value": num(so['tiktok']['followers']) + " follower",
             "text": "La bio TikTok parla a manager, dirigenti e imprenditori. È il canale più coerente con l'offerta di oggi: ripubblica lì gli stessi reel."},
        ]
    others += [
        {"area": "Dati e controllo", "title": "Vendite del mese da controllare nel CRM", "value": "controllo",
         "text": f"{part[0]['sales_calls'] if part else 0} call di vendita nel mese e {part[0].get('wins',0) if part else 0} opportunità segnate Vinte nel CRM. Se hai chiuso altro, segnalo come Vinta o i numeri del mese risultano più bassi del vero."},
        {"area": "Dati e controllo", "title": "Il tracker KPI è vuoto", "value": "controllo",
         "text": f"Nel TRACKER SETTING & VENDITA di novembre risultano {t['outbound_month']} chiamate outbound e {t['disco_month']} discovery fissate. Orbita da qui in avanti lo misura da sola."},
        {"area": "Acquisizione contatti", "title": f"{c['ex_leads']} vecchi lead mai riattivati", "value": "riserva",
         "text": "La pipeline Ex-Contatti Dimenticati ha tutti i contatti fermi nella prima fase: lista pronta per una campagna di riattivazione."},
    ]
    kpis = [
        {"label": "Rinnovi", "value": f"{ren_rate*100:.0f}%", "delta": f"{expiring} clienti in scadenza a 90 gg", "trend": "down"},
        {"label": f"Call di vendita ({MESI[last['period'][5:]]})", "value": str(last["sales_calls"]),
         "delta": (f"dicembre: {part[0]['sales_calls']} in {m['dec_days']} giorni" if pace else f"erano {base[0]['sales_calls']} a giugno"), "trend": "up" if pace and pace >= target_calls else "down"},
        {"label": "Chiusura in call", "value": f"{close*100:.0f}%", "delta": f"{wins} vendite su {calls} call", "trend": "up"},
        {"label": "Vendite medie ultimi 2 mesi", "value": eur(rec_rev), "delta": f"erano {eur(base_rev)} a giugno-luglio", "trend": "down"},
    ]
    method = ("Fonti lette il " + m["scan_date"] + ": Squad CRM (7 pipeline, " + f"{c['total_opps']:,}".replace(",", ".") +
              " opportunità), Google Calendar (" + m.get("calls_note", "eventi di vendita") + "), Google Sheets (TRACKER SETTING & VENDITA)"
              + (", e via browser i profili pubblici Instagram, YouTube, TikTok, Facebook, le recensioni Google e la Libreria inserzioni Meta. Di Instagram vedo solo i numeri pubblici (follower, like): copertura e messaggi in entrata arrivano quando colleghi l'account Meta." if so else ".")
              + " Le vendite sono quelle segnate Vinte nel CRM. Correzione rispetto al primo audit: le call di vendita da metà settembre si chiamano Analisi di Selezione e non erano state contate.")
    ranking, tools = build_ranking(m, locals())
    return dict(health=health, areas=areas, weak=weak, funnel=funnel, actions=actions,
                notes={"kpis": kpis, "others": others, "method": method, "ranking": ranking, "tools": tools,
                "people": clean_people(m.get("people") or m.get("drilldowns")),
                "people_summary": m.get("people_summary"),
                "people_generated_at": m.get("people_generated_at")})


def clean_people(raw):
    """Nominativi per drill-down: solo campi espliciti dal collector, mai generati qui.
    Formato: [{area,name,end_date/due_date,days_left,amount/value,paid,plan,installments,
    urgency,probability,confidence,signals,links,last_contact,next_step}]."""
    if isinstance(raw, dict):
        raw = [dict(v, area=v.get("area") or k) for k, vals in raw.items() if isinstance(vals, list) for v in vals if isinstance(v, dict)]
    if not isinstance(raw, list):
        return []
    allowed = ("area","kind","type","name","end_date","due_date","due_label","stage","stages","stage_since","days_left","days","amount","value","paid","plan","path","installments","rate","urgency","probability","confidence","signals","links","link","last_contact","next_step","owner","mode","source")
    out = []
    for x in raw[:300]:
        if isinstance(x, dict) and x.get("name"):
            out.append({k: x[k] for k in allowed if k in x and x[k] is not None})
    return out

def _best_len(yt):
    lb = {k: v for k, v in (yt.get('long_by_length') or {}).items() if isinstance(v, (int, float))}
    if len(lb) < 2: return ""
    names = {"oltre 15 min": "sopra i 15 minuti", "5-15 min": "tra 5 e 15 minuti", "1-5 min": "sotto i 5 minuti"}
    (b, bv), (s2, sv) = sorted(lb.items(), key=lambda x: -x[1])[:2]
    return f"I video {names.get(b, b)} rendono di più ({round(bv)} visualizzazioni mediane contro {round(sv)} di quelli {names.get(s2, s2)})."

def build_ranking(m, v):
    """Classifica dei colli di bottiglia: urgenza = euro in gioco + scadenza + velocità del calo."""
    r, p, c = m["renewals"], m["payments"], m["crm"]
    yt = m.get("yt_live") or {}
    lt, st = yt.get("long_trend") or {}, yt.get("short_trend") or {}
    drop = lambda t: round((1 - t["newest"] / max(t["oldest"], t["middle"])) * 100) if t else 0
    R = [
        {"area": "Rinnovi", "title": f"{r['exp15']} clienti scadono entro 15 giorni, {r['exp2']} entro 2 mesi",
         "bottleneck": f"Rinnova il {v['ren_rate']*100:.0f}% di chi arriva a scadenza: ogni uscita va sostituita con una vendita nuova.",
         "eur_month": round(v["ren_loss_m"]), "when": "questa settimana", "urgency": 96, "tools": ["call-rinnovo", "wa-rinnovo"]},
        {"area": "Incassi e rate", "title": f"{p['late']} rate in ritardo",
         "bottleneck": f"Solo {eur(p['late_value'])} di importi compilati nel CRM: il buco reale non si vede finché le rate non hanno l'importo.",
         "eur_month": None, "when": "entro 7 giorni", "urgency": 84, "tools": ["wa-rata"]},
        {"area": "Contenuti e social", "title": f"Shorts in calo: {st.get('newest','-')} visualizzazioni mediane contro {st.get('middle','-')} di prima (-{drop(st)}%)",
         "bottleneck": "Gli Shorts che andavano parlavano a un'età precisa (dopo i 40, 50, 60) con un problema concreto. Gli ultimi sono storie e notizie generiche.",
         "eur_month": None, "when": "dal prossimo video", "urgency": 78, "tools": ["hook-shorts"]},
        {"area": "Appuntamenti (setting)", "title": f"{c['briefing_new']} lead del Briefing Riservato mai contattati",
         "bottleneck": "Hanno chiesto il Briefing e nessuno li ha richiamati: sono i contatti più caldi che hai.",
         "eur_month": v["lead_recovery"], "when": "entro 10 giorni", "urgency": 74, "tools": ["wa-briefing"]},
        {"area": "Contenuti e social", "title": f"Video lunghi YouTube: {lt.get('newest','-')} visualizzazioni mediane contro {lt.get('oldest','-')} (-{drop(lt)}%)",
         "bottleneck": f"{yt.get('long_last30','-')} video lunghi in 30 giorni: tanta produzione e titoli più generici. {_best_len(yt)}",
         "eur_month": None, "when": "dal prossimo video", "urgency": 66, "tools": ["titoli-yt"]},
        {"area": "Dati e controllo", "title": "Vendite del mese da aggiornare e tracker KPI vuoto",
         "bottleneck": "Senza dati aggiornati il drone vede in ritardo: un calo si scopre a fine mese invece che in 2 giorni.",
         "eur_month": None, "when": "ogni venerdì", "urgency": 58, "tools": ["check-venerdi"]},
        {"area": "Acquisizione contatti", "title": "Zero pubblicità attiva e Facebook col vecchio profilo",
         "bottleneck": "I contenuti migliori arrivano solo a chi già ti segue. Un test piccolo dice se la pubblicità porta Analisi di Selezione a un costo sostenibile.",
         "eur_month": None, "when": "dopo i rinnovi", "urgency": 41, "tools": ["test-ads", "bio-fb"]},
        {"area": "Vendita in call", "title": f"Chiusura in call al {v['close']*100:.0f}%",
         "bottleneck": "Regge. Il limite non è la call ma quante call arrivano.", "eur_month": None, "when": "monitorare", "urgency": 22, "tools": []},
    ]
    R.sort(key=lambda x: -x["urgency"])
    T = {
        "call-rinnovo": {"title": "Scaletta call di rinnovo (20 minuti)", "body": "1. Riapri la Roadmap: \"Quando abbiamo iniziato eri qui, oggi sei qui\" (2 dati misurati, non sensazioni).\n2. Chiedi: \"Cosa è cambiato nella tua giornata che non c'era 6 mesi fa?\" e lascia parlare.\n3. Mostra la Previsione strategica della fase successiva: obiettivo a 6 mesi, i 4 fronti, cosa cambia rispetto a oggi.\n4. \"Se ci fermiamo qui, cosa pensi succeda nei prossimi 3 mesi?\"\n5. Proposta: rinnovo con la fase successiva già pianificata. Prezzo detto una volta, poi silenzio.\n6. Se esita: \"Cosa ti servirebbe vedere per dire sì?\" Non scontare nella prima call."},
        "wa-rinnovo": {"title": "Messaggio per fissare la call (60 giorni prima)", "body": "Ciao {nome}, mancano circa due mesi alla fine della fase che abbiamo impostato. Ti ho preparato la mappa della fase successiva sui tuoi dati di questi mesi: ci vediamo 20 minuti per guardarla insieme? Ti lascio due orari: {giorno1} alle {ora1} o {giorno2} alle {ora2}."},
        "wa-rata": {"title": "Promemoria rata in ritardo (tono cortese)", "body": "Ciao {nome}, ti scrivo per un controllo amministrativo: dal nostro gestionale risulta ancora aperta la rata del {data} di {importo}. Se l'hai già pagata mandami pure la ricevuta e sistemo io, altrimenti ti giro di nuovo il link per il pagamento. Grazie!"},
        "hook-shorts": {"title": "5 aperture per Shorts (il formato che rendeva)", "body": "Formula: età + problema concreto + promessa corta. Hashtag di età nel titolo.\n1. \"Dopo i 40 ti alleni e mangi bene ma la pancia resta? Il problema è qui.\"\n2. \"Hai più di 50 anni e ti svegli stanco? 3 cose da controllare stasera.\"\n3. \"Dopo i 60 non devi allenarti meno, devi allenarti così.\"\n4. \"Lavori 10 ore al giorno e la sera ti parte la fame? Non è mancanza di forza di volontà.\"\n5. \"Il calice di vino dopo i 50: cosa fa davvero al tuo sonno.\"\nI tuoi Shorts migliori: 'dopo i 40 anni, anche se lavori 10 ore al giorno' (2.500), 'Se ti alleni e mangi correttamente...' (1.900), 'Come dovresti allenarti dopo i 60' (1.600)."},
        "wa-briefing": {"title": "Messaggio per i 202 lead del Briefing mai contattati", "body": "Ciao {nome}, qualche tempo fa hai chiesto il Briefing Riservato e non ti abbiamo mai richiamato: colpa nostra. Se ti va, ti preparo una mini mappa sui 4 fronti (allenamento, alimentazione, integrazione, stile di vita) partendo dai tuoi dati, e la guardiamo in 30 minuti in un'Analisi di Selezione gratuita. Ti va bene {giorno} alle {ora}?"},
        "titoli-yt": {"title": "Formula titoli YouTube (dai tuoi video migliori)", "body": "Funzionano: problema fisico concreto + età o conseguenza. Esempi tuoi: 'Se gli Integratori ti Mandano al Bagno...' (678), 'Perché Dopo i 40 il Tuo Corpo non Risponde Più' (587), 'Metabolismo Lento: L'Errore che Rallenta il Tuo Corpo fino al 40%' (513).\nRendono meno: argomenti generici o di cronaca ('Cortisolo Alto: Cosa Fa al Tuo Cervello', 'Protesi d'Anca...').\nRiscritture pronte:\n- 'Cortisolo Alto dopo i 40: Perché Ingrassi Anche se Mangi Poco'\n- 'Nebbia Mentale alle 15? L'Errore che Fai a Pranzo'\n- 'Caffè dopo i 40: Il Momento Giusto per Non Rovinarti il Sonno'\nCadenza: meglio 2 video lunghi a settimana ben titolati che 4 generici."},
        "check-venerdi": {"title": "Controllo del venerdì (10 minuti)", "body": "1. CRM: segna Vinta ogni vendita della settimana con l'importo.\n2. Rate: compila l'importo di ogni rata nuova.\n3. Tracker setting: outbound, discovery fissate, Analisi di Selezione fatte.\n4. Calendario: ogni call di vendita ha il titolo giusto (Analisi di Selezione / Approfondimento).\nCosì il report del lunedì mattina è giusto al 100%."},
        "test-ads": {"title": "Test pubblicità a basso rischio (14 giorni)", "body": "Budget: 10 € al giorno per 14 giorni (140 €).\nContenuto: il reel con più commenti (684) come inserzione, obiettivo messaggi su Instagram.\nPubblico: 40-60 anni, Italia, interessi salute e imprenditoria.\nSoglia: se una Analisi di Selezione costa meno di 120 €, continua; sopra 250 €, fermati."},
        "bio-fb": {"title": "Testo bio Facebook", "body": "Coach di nutrizione e allenamento per imprenditori e manager dopo i 40. Instagram: @dott.davide_scagnoli · Prenota l'Analisi di Selezione dal link nel profilo Instagram."},
    }
    return R, T


def q(x): return "'" + json.dumps(x, ensure_ascii=False).replace("'", "''") + "'::jsonb"
def qs(s): return "'" + str(s).replace("'", "''") + "'"

if __name__ == "__main__":
    m = json.load(open(sys.argv[1]))
    a = run(m)
    key = m["company_key"]
    cid = f"(select id from public.companies where access_key={qs(key)})"
    out = []
    for mo in m["months"]:
        out.append(f"insert into public.snapshots(company_id,period,metrics) values ({cid},{qs(mo['period'])},{q(mo)}) on conflict (company_id,period) do update set metrics=excluded.metrics, created_at=now();")
    if m.get("write_audit", True):
        out.append(f"insert into public.audits(company_id,health_score,weak_point,areas,actions,funnel,notes) values ({cid},{a['health']},{q(a['weak'])},{q(a['areas'])},{q(a['actions'])},{q(a['funnel'])},{q(a['notes'])});")
    for s in m.get("sources", []):
        out.append(f"update public.sources set status={qs(s['status'])}, last_sync=now(), note={qs(s.get('note',''))} where company_id={cid} and kind={qs(s['kind'])};")
    rp = m.get("report")
    if rp:
        out.append(f"insert into public.daily_reports(company_id,day,headline,today_action,changes,alerts) values ({cid},{qs(rp['day'])},{qs(rp['headline'])},{qs(rp['today_action'])},{q(rp['changes'])},{q(rp['alerts'])}) on conflict (company_id,day) do update set headline=excluded.headline,today_action=excluded.today_action,changes=excluded.changes,alerts=excluded.alerts,created_at=now();")
    print("\n".join(out))
    print(json.dumps({"health": a["health"], "loss": a["weak"]["loss_month"], "gain": a["weak"]["gain_month"], "areas": a["areas"]}), file=sys.stderr)
