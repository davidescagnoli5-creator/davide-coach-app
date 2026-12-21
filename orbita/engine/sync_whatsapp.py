"""Presidio sync WhatsApp/SQUAD -> Orbita.

Input JSON: lista messaggi/conversazioni SQUAD normalizzati dal presidio:
[{contact_id,name,message_id,created_at,direction,channel,body,attachments:[...]}]
Output: eventi deduplicati con confidence. Non accede a banca/Stripe.
Un pagamento detto dal cliente resta "dichiarato" finche' Davide non conferma
l'accredito; una ricevuta allegata alza la confidence ma non lo conferma.
"""
import argparse, hashlib, json, re, unicodedata
from datetime import date

def norm(s):
    return unicodedata.normalize('NFKD', str(s or '').lower()).encode('ascii','ignore').decode()

AMOUNT=re.compile(r'(?:€|eur(?:o)?\s*)?\s*(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)\s*(?:€|eur(?:o)?)?',re.I)
DATE=re.compile(r'\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b')
PAY=re.compile(r'\b(ho pagato|pagato|bonifico|acconto|saldo|rata|ricevuta|versato|trasferito|inviato il pagamento)\b')
RENEW=re.compile(r'\b(rinnovo|rinnovare|proseguo|continuiamo|accetto il percorso|voglio continuare)\b')
LOST=re.compile(r'\b(non rinnovo|non proseguo|mi fermo|interrompo|non voglio continuare|chiudiamo|lasciamo perdere)\b')
REST=re.compile(r'\b(resto|restante|saldo|seconda rata|altra parte|mancano)\b')

def amount(text):
    vals=[]
    for m in AMOUNT.finditer(text or ''):
        raw=m.group(0)
        if '€' not in raw and 'eur' not in norm(raw): continue
        v=m.group(1).replace(' ','').replace('.','').replace(',','.')
        try: vals.append(float(v))
        except ValueError: pass
    return vals[0] if vals else None

def due(text, ref=None):
    m=DATE.search(text or '')
    if not m: return None
    y=int(m.group(3)) if m.group(3) else (ref.year if ref else date.today().year)
    if y<100: y+=2000
    try: return date(y,int(m.group(2)),int(m.group(1))).isoformat()
    except ValueError: return None

def classify(msg):
    body=str(msg.get('body') or ''); t=norm(body)
    inbound=str(msg.get('direction') or '').lower() in ('inbound','incoming','received','in')
    if not inbound: return None
    att=msg.get('attachments') or []
    has_receipt=any(re.search(r'ricevut|bonifico|pagament|receipt|transfer',norm(str(a))) for a in att)
    kind=None; conf=0
    if LOST.search(t): kind,conf='perso',0.9
    elif PAY.search(t) or has_receipt: kind,conf='pagamento',0.82 if has_receipt else 0.72
    elif RENEW.search(t): kind,conf='rinnovo',0.68
    if not kind: return None
    amt=amount(body); d=due(body)
    if amt: conf+=0.08
    if d: conf+=0.05
    conf=min(conf,0.97)
    area='Incassi e rate' if kind=='pagamento' else 'Rinnovi'
    fields={}
    if kind=='pagamento':
        fields={'status':'Pagamento dichiarato','paid':amt,'installments':('resto entro '+d) if d and REST.search(t) else None,
                'next_step':'Davide verifica accredito; resto entro '+d if d else 'Davide verifica accredito dichiarato'}
    elif kind=='rinnovo': fields={'status':'Rinnovato','amount':amt,'end_date':d,'next_step':'Confermare contratto e nuova scadenza'}
    else: fields={'status':'Perso','next_step':'Chiusura pulita registrata; nessun sollecito rinnovo'}
    fields={k:v for k,v in fields.items() if v is not None}
    key_src='|'.join(str(msg.get(k) or '') for k in ('contact_id','message_id','created_at'))+'|'+kind+'|'+t[:240]
    return {
      'event_key':'wa-'+hashlib.sha256(key_src.encode()).hexdigest()[:32],
      'person_key':f"{area}|{msg.get('contact_id') or norm(msg.get('name')).strip()}",
      'contact_id':msg.get('contact_id'),'name':msg.get('name'),'kind':kind,
      'status':'dichiarato' if kind=='pagamento' else 'da_confermare',
      'amount':amt,'due_date':d,'confidence':round(conf,2),
      'needs_davide':conf<0.85 or kind!='pagamento',
      'evidence':{'message_id':msg.get('message_id'),'created_at':msg.get('created_at'),
                  'channel':msg.get('channel') or 'WhatsApp','attachments':len(att),
                  'excerpt':body[:500]},
      'fields':fields,
      'squad_action':('nota + tag pagamento-dichiarato; aggiorna opportunita/scadenza resto; NON segnare incassato'
                      if kind=='pagamento' else 'nota + aggiorna fase rinnovo/perso solo se confidence>=0.85, altrimenti flag Davide')}

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--input',required=True); ap.add_argument('--out')
    a=ap.parse_args(); data=json.load(open(a.input))
    msgs=data.get('messages',data) if isinstance(data,dict) else data
    events=[]; seen=set()
    for m in msgs:
        e=classify(m)
        if e and e['event_key'] not in seen: seen.add(e['event_key']);events.append(e)
    out=json.dumps({'events':events,'count':len(events)},ensure_ascii=False,indent=1)
    if a.out: open(a.out,'w').write(out)
    else: print(out)
if __name__=='__main__': main()
