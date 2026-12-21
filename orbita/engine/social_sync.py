#!/usr/bin/env python3
"""Orbita social sync collector.

Reads real Muse connector state and emits a sanitized payload for Orbita
channel.data.social_sync. It never invents metrics and never bulk-copies
private chat history: chat platforms contribute counts/triage state only.

Optional upload: set ORBITA_KEY in the environment. The key is never printed.
Without it, writes JSON to stdout or --out.
"""
import argparse, json, os, subprocess, sys, urllib.request
from datetime import datetime, timezone

BIN = "/opt/hatch/bin"
EXPECTED = {
    "instagram": "dott.davide_scagnoli",
    "youtube": "DottDavideScagnoli",
    "tiktok": "dott.davide_scagnoli",
    "linkedin": "davide-scagnoli-dsmultiverse",
}

def run(args, timeout=60):
    try:
        p = subprocess.run(args, text=True, capture_output=True, timeout=timeout)
    except Exception as e:
        return {"ok": False, "error": str(e)}
    out = (p.stdout or "").strip()
    try:
        data = json.loads(out) if out else {}
    except Exception:
        data = {"raw": out[:2000]}
    if p.returncode != 0:
        return {"ok": False, "error": (p.stderr or out)[:1000], "data": data}
    return {"ok": True, "data": data}

def platform(state, note, blocker=None, next_step=None, metrics=None, interactions=None):
    return {
        "state": state,
        "note": note,
        "blocker": blocker,
        "next": next_step,
        "metrics": metrics or {},
        "interactions": interactions or [],
        "synced_at": datetime.now(timezone.utc).isoformat(),
    }

def collect():
    out = {}

    ig = run([f"{BIN}/instagram-cli", "accounts"])
    accounts = (ig.get("data") or {}).get("accounts", []) if ig["ok"] else []
    usernames = [a.get("username") for a in accounts]
    if EXPECTED["instagram"] in usernames:
        out["instagram"] = platform(
            "collegato",
            "Account principale collegato al connettore contenuti Muse.",
            next_step="Sync insights/commenti recenti con limiti anti-rate-limit.",
            metrics={"accounts": usernames},
        )
    else:
        out["instagram"] = platform(
            "limitato",
            "Connettore contenuti Muse collegato ad account diversi dal profilo principale; browser Muse e keyword SQUAD restano la fonte operativa.",
            blocker="Collegare @dott.davide_scagnoli in Meta Accounts Center.",
            next_step="Dopo collegamento: contenuti, insights, commenti; DM separati.",
            metrics={"linked_usernames": usernames, "expected": EXPECTED["instagram"]},
        )

    igm = run([f"{BIN}/instagram-messages-cli", "accounts"])
    msg_accounts = (igm.get("data") or {}).get("accounts", []) if igm["ok"] else []
    connected = [a.get("username") for a in msg_accounts if a.get("connected")]
    out["instagram_messages"] = platform(
        "collegato" if EXPECTED["instagram"] in connected else "limitato",
        "DM: solo triage/conteggi in Orbita, nessuna copia integrale chat private.",
        blocker=None if EXPECTED["instagram"] in connected else "Instagram Messages non collegato per @dott.davide_scagnoli.",
        next_step="Collegare Instagram Messages; poi unread/unanswered aggregati.",
        metrics={"connected_usernames": connected},
    )

    fb = run([f"{BIN}/facebook-cli", "me"])
    out["facebook"] = platform(
        "limitato" if fb["ok"] and fb["data"] else "mancante",
        "Connettore Muse Facebook disponibile per profilo/Pagine/post/commenti/insights; sync Orbita tramite questo collector.",
        blocker="Autonomia server richiede Page token/API; invii e risposte con conferma.",
        next_step="Aggiungere Page posts/insights/commenti recenti al payload.",
        metrics={"connected": bool(fb["ok"] and fb["data"])},
    )

    ms = run([f"{BIN}/hatch_messenger_cli", "check"])
    out["messenger"] = platform(
        "limitato" if ms["ok"] else "mancante",
        "Messenger collegato a Muse; Orbita riceve solo stato/conteggi, non copia integrale chat private.",
        blocker="Privacy: niente mirror bulk delle conversazioni.",
        next_step="Unread count aggregato e triage su richiesta.",
        metrics={"connected": bool(ms["ok"])},
    )

    th = run([f"{BIN}/threads-cli", "accounts"])
    th_accounts = (th.get("data") or {}).get("accounts", []) if th["ok"] else []
    out["threads"] = platform(
        "limitato" if th_accounts else "mancante",
        "Connettore Threads Muse: post, risposte, attività, insights, pubblicazione con conferma.",
        blocker="Verificare handle operativo; messaggi con connettore separato; niente polling frequente.",
        next_step="Sync profilo/post recenti/attività con --since.",
        metrics={"accounts": [{"username": a.get("username"), "followers": a.get("follower_count")} for a in th_accounts]},
    )

    vid = run([f"{BIN}/vidiq-mcp", "status"])
    out["youtube"] = platform(
        "limitato",
        "Orbita legge canale pubblico; vidIQ Muse collegato per analytics/commenti video specifici.",
        blocker="Analytics private, iscritti/video totali affidabili e risposte commenti richiedono OAuth YouTube.",
        next_step="YouTube Data + Analytics OAuth read-only; poi commentThreads.",
        metrics={"vidiq_connected": bool(vid["ok"]), "expected_handle": EXPECTED["youtube"]},
    )
    out["tiktok"] = platform(
        "limitato",
        "Nessun connettore TikTok Muse dedicato; export Studio e browser sono le fonti attuali, vidIQ per outlier.",
        blocker="TikTok API ufficiali richiedono app approvata, OAuth e scope Display/Content Posting.",
        next_step="Export periodico ora; Login Kit + Display API per video/analytics, commenti se scope approvato.",
        metrics={"expected_handle": EXPECTED["tiktok"]},
    )
    out["linkedin"] = platform(
        "limitato",
        "Profilo riferimento in Orbita; contenuti/chat via browser Muse, analytics da export.",
        blocker="LinkedIn API/OAuth approvati per post, commenti, inbox e analytics completi.",
        next_step="Export periodico; OAuth ufficiale se disponibile.",
        metrics={"expected_handle": EXPECTED["linkedin"]},
    )
    ghl = run([f"{BIN}/ghl", "status"])
    out["whatsapp"] = platform(
        "collegato" if ghl["ok"] else "limitato",
        "WhatsApp business in SQUAD; presidio 30 minuti per pagamenti/rinnovi/persi e keyword.",
        blocker="Audio/immagini senza testo non classificati automaticamente.",
        next_step="Trascrizione allegati e ID unico CRM.",
        metrics={"squad_connected": bool(ghl["ok"])},
    )
    out["google"] = platform(
        "limitato",
        "Recensioni/sito/SEO seguiti fuori Orbita.",
        blocker="Google Business Profile e Search Console OAuth read-only non collegati a Orbita.",
        next_step="Sync recensioni, query, pagine, funnel.",
    )
    return {"generated_at": datetime.now(timezone.utc).isoformat(), "platforms": out}

def rpc(fn, body):
    req = urllib.request.Request(
        "https://rmlwgkcnaypvxyeolmkx.supabase.co/rest/v1/rpc/" + fn,
        data=json.dumps(body).encode(),
        headers={"apikey": "sb_publishable_2vyWipKH8R-whlWOCQklWQ_IwgeBngH", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode() or "null")

def upload(payload):
    key = os.environ.get("ORBITA_KEY")
    if not key:
        return {"uploaded": False, "reason": "ORBITA_KEY assente: payload solo locale"}
    dashboard = rpc("orbita_dashboard", {"p_key": key}) or {}
    channels = dashboard.get("channels") or {}
    results = {}
    for plat, data in payload["platforms"].items():
        prev = channels.get(plat) or {}
        merged = dict(prev.get("data") or {})
        merged["social_sync"] = data
        try:
            rpc("orbita_save_channel", {
                "p_key": key,
                "p_platform": plat,
                "p_handle": prev.get("handle") or EXPECTED.get(plat),
                "p_source": prev.get("source") or "social-sync",
                "p_data": merged,
            })
            results[plat] = {"ok": True, "merged_existing": bool(prev)}
        except Exception as e:
            results[plat] = {"ok": False, "error": str(e)[:300]}
    return {"uploaded": True, "results": results}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    ap.add_argument("--upload", action="store_true", help="upload merged with existing Orbita channel data using ORBITA_KEY env")
    args = ap.parse_args()
    payload = collect()
    if args.upload:
        payload["upload"] = upload(payload)
    text = json.dumps(payload, ensure_ascii=False, indent=2)
    if args.out:
        with open(args.out, "w", encoding="utf-8") as f:
            f.write(text + "\n")
    else:
        print(text)
    return 0

if __name__ == "__main__":
    sys.exit(main())
