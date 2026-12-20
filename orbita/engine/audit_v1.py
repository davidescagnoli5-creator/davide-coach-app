"""Orbita engine: dato un file di metriche (raccolte dai connettori) calcola audit e report e stampa SQL per Supabase.
Uso: python3 audit.py metriche.json > out.sql"""
import json, sys
from datetime import date

MESI={'01':'gennaio','02':'febbraio','03':'marzo','04':'aprile','05':'maggio','06':'giugno','07':'luglio','08':'agosto','09':'settembre','10':'ottobre','11':'novembre','12':'dicembre'}
def clamp(x, a=0, b=100): return max(a, min(b, int(round(x))))
def eur(n): return f"{round(n):,}".replace(",", ".") + " €"

def run(m):
    months = m["months"]                      # [{period,label,sales_calls,wins,revenue,partial}]
    full = [x for x in months if not x.get("partial")]
    calls = sum(x["sales_calls"] for x in full); wins = sum(x["wins"] for x in full); rev = sum(x["revenue"] for x in full)
    close = wins / calls if calls else 0
    ticket = rev / wins if wins else 0
    base = full[:2]; recent = full[-2:]; recent3 = full[-3:]
    base_calls = sum(x["sales_calls"] for x in base) / len(base)
    rec_calls = sum(x["sales_calls"] for x in recent3) / len(recent3)
    base_rev = sum(x["revenue"] for x in base) / len(base)
    rec_rev = sum(x["revenue"] for x in recent) / len(recent)
    close_cons = min(close, 0.30)
    target_calls = round(base_calls * 0.6)
    loss = max(0, base_rev - rec_rev)
    gain = max(0, (target_calls - rec_calls) * close_cons * ticket)

    c, r, p, t = m["crm"], m["renewals"], m["payments"], m["tracker"]
    expiring = r["exp3"] + r["exp2"] + r["exp1"] + r["exp15"]
    ren_rate = r["renewed"] / (r["renewed"] + r["expired"]) if (r["renewed"] + r["expired"]) else 0
    ren_ticket = r["renewed_value"] / r["renewed"] if r["renewed"] else ticket
    ren_gain_3m = max(0, (0.5 - ren_rate) * expiring * ren_ticket)

    drop = 1 - rec_calls / base_calls if base_calls else 0
    areas = [
        {"name": "Acquisizione contatti", "score": clamp(40 + min(c["prospects"], 3000) / 100)},
        {"name": "Appuntamenti (setting)", "score": clamp(100 * (1 - drop) * 0.9)},
        {"name": "Vendita in call", "score": clamp(close * 180)},
        {"name": "Rinnovi", "score": clamp(ren_rate * 130)},
        {"name": "Incassi e rate", "score": clamp(100 - p["late"] * 2)},
        {"name": "Dati e controllo", "score": clamp(t["outbound_month"] / 150 * 100 + 10)},
    ]
    weights = [1, 1.5, 1, 1.2, 0.8, 0.5]
    health = clamp(sum(a["score"] * w for a, w in zip(areas, weights)) / sum(weights))

    weak = {
        "key": "setting",
        "title": f"I contatti arrivano, ma non diventano più call di vendita: da {base_calls:.0f} al mese a {rec_calls:.0f}.",
        "why": (f"Le Valutazioni Strategiche in calendario sono passate da {base[0]['sales_calls']} a {MESI[base[0]['period'][5:]]} "
                f"a {full[-1]['sales_calls']} a {MESI[full[-1]['period'][5:]]}, mentre nel CRM restano {c['briefing_new']} lead del Briefing Riservato mai lavorati "
                f"e {c['nurturing_wa']} contatti fermi in nurturing WhatsApp. Quando arrivi in call vendi bene ({close*100:.0f}% di chiusura): "
                f"il blocco è prima, nel passaggio da lead ad appuntamento."),
        "loss_month": round(loss),
        "loss_note": f"Vendite medie {base[0]['label']}-{base[1]['label']} {eur(base_rev)}/mese contro {recent[0]['label']}-{recent[1]['label']} {eur(rec_rev)}/mese.",
        "gain_month": round(gain),
        "gain_note": f"Tornando a {target_calls} call al mese, con chiusura prudente al {close_cons*100:.0f}% e ticket medio {eur(ticket)}.",
    }
    funnel = {"stages": [
        {"label": "Prospect da social (CRM)", "n": c["prospects"]},
        {"label": "Lead Briefing Riservato", "n": c["briefing_total"]},
        {"label": "…mai contattati", "n": c["briefing_new"], "hot": True},
        {"label": "In nurturing WhatsApp", "n": c["nurturing_wa"]},
        {"label": "Discovery fissate aperte", "n": c["discovery_open"]},
        {"label": "Sales call / valutazione", "n": c["sales_stage"]},
        {"label": "Vendite chiuse (da giugno)", "n": c["won_total"]},
    ], "note": "Numeri attuali delle fasi nel CRM. La barra rossa è il gruppo più grande di contatti caldi fermo senza un'azione."}

    lead_recovery = round(c["briefing_new"] * 0.05 * close_cons * ticket)
    actions = [
        {"key": "slot-fissi", "title": f"Rimetti in agenda {target_calls} Valutazioni Strategiche al mese",
         "how": "Blocca 3 slot fissi a settimana nel calendario solo per le valutazioni e usa il Set-up strategico del mattino per riempirli. Oggi quegli slot non esistono: le call si fanno se capita.",
         "value": f"Vale circa +{eur(gain)} al mese"},
        {"key": "recupero-briefing", "title": f"Recupera i {c['briefing_new']} lead del Briefing Riservato mai contattati",
         "how": "Messaggio WhatsApp dell'assistente con un'offerta che è solo tua: una mini mappa dei 4 fronti (allenamento, alimentazione, integrazione, stile di vita) costruita sui loro dati, e il link per prenotare la valutazione. Prima i dati, poi la mappa: è il tuo metodo, usalo anche per vendere.",
         "value": f"Se prenota il 5%: circa {eur(lead_recovery)} una tantum"},
        {"key": "rinnovi-60", "title": f"Call di rinnovo a 60 giorni per i {r['exp2']} clienti in scadenza a 2 mesi",
         "how": "Porta in call la Previsione strategica della fase successiva della loro Roadmap: il cliente vede i prossimi 6 mesi prima di decidere. Oggi rinnovi il " + f"{ren_rate*100:.0f}% di chi arriva a scadenza.",
         "value": f"Al 50% di rinnovi: circa +{eur(ren_gain_3m)} nei prossimi 3 mesi"},
        {"key": "rate-ritardo", "title": f"Sistema le {p['late']} rate in ritardo",
         "how": "Nel CRM quasi nessuna rata ha l'importo compilato, quindi non si sa quanto manca. Compila gli importi e attiva il promemoria automatico a 3 giorni dalla scadenza.",
         "value": "Prima serve il dato: dopo Orbita lo calcola ogni giorno"},
    ]
    others = [
        {"title": "Rinnovi bassi", "value": f"+{eur(ren_gain_3m/3)}/mese",
         "text": f"{expiring} clienti scadono nei prossimi 3 mesi e {r['expired']} sono già scaduti senza rinnovo. Rinnovati registrati: {r['renewed']} ({eur(r['renewed_value'])})."},
        {"title": "Rate e incassi", "value": f"{p['late']} in ritardo",
         "text": f"{p['due3']} rate scadono entro 3 giorni, {p['late']} sono in ritardo. Importi registrati in ritardo: {eur(p['late_value'])}, quasi certamente sottostimati."},
        {"title": "Il tracker KPI è vuoto", "value": "controllo",
         "text": f"Nel TRACKER SETTING & VENDITA di novembre risultano {t['outbound_month']} chiamate outbound e {t['disco_month']} discovery fissate in tutto il mese. O il lavoro non si fa o non si registra: in entrambi i casi oggi nessuno vede il calo in tempo. Orbita da qui in avanti lo misura da sola."},
        {"title": f"{c['ex_leads']} vecchi lead mai riattivati", "value": "riserva",
         "text": "La pipeline Ex-Contatti Dimenticati ha tutti i contatti fermi nella prima fase. È una lista già pronta per una campagna di riattivazione dopo il recupero del Briefing."},
    ]
    kpis = [
        {"label": "Call di vendita (ultimo mese)", "value": str(full[-1]["sales_calls"]), "delta": f"erano {base[0]['sales_calls']} a {MESI[base[0]['period'][5:]]}", "trend": "down"},
        {"label": "Chiusura in call", "value": f"{close*100:.0f}%", "delta": f"{wins} vendite su {calls} call", "trend": "up"},
        {"label": "Ticket medio", "value": eur(ticket), "delta": f"{eur(rev)} da giugno"},
        {"label": "Clienti in scadenza 90 gg", "value": str(expiring), "delta": f"rinnovo attuale {ren_rate*100:.0f}%", "trend": "down"},
    ]
    method = ("Fonti lette il " + m["scan_date"] + ": Squad CRM (7 pipeline, " + f"{c['total_opps']:,}".replace(",", ".") +
              " opportunità), Google Calendar (eventi \"Valutazione Strategica\" da giugno), Google Sheets (TRACKER SETTING & VENDITA). "
              "Le call contate sono solo quelle in calendario con quel titolo; le vendite sono quelle segnate Vinte nel CRM. Se alcune vendite non sono registrate, la perdita reale è diversa: dimmelo e ricalcolo.")
    return dict(health=health, areas=areas, weak=weak, funnel=funnel, actions=actions,
                notes={"kpis": kpis, "others": others, "method": method})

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
