"""Genera il Comando rapido iPhone "Meridian Salute" (plist binario, da firmare con `shortcuts sign` su macOS).
Legge da Apple Salute i campioni di oggi (passi, calorie attive, FC a riposo, HRV, peso, % grasso, massa magra)
e li manda alla funzione Supabase hc_ios con il codice personale del cliente (chiesto una volta, all'aggiunta).
Uso: python3 tools/shortcut/meridian_salute.py out.shortcut"""
import plistlib, sys

URL = 'https://cprxonxsgbtfdvszyais.supabase.co/rest/v1/rpc/hc_ios'
APIKEY = 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ'  # chiave pubblica (non segreta), la stessa di web/chat.js
# campo JSON -> etichetta del selettore "Trova campioni di Salute"
METRICS = [('steps', 'Steps'), ('kcal', 'Active Calories'), ('rhr', 'Resting Heart Rate'), ('hrv', 'Heart Rate Variability'),
           ('weight', 'Weight'), ('fat', 'Body Fat Percentage'), ('lean', 'Lean Body Mass')]
SRC = ('steps', 'kcal')
U = lambda n: 'B7E1C0DE-%04X-4000-8000-%012X' % (n, n)
OBJ = '\ufffc'


def txt(s):
    return {'Value': {'string': s}, 'WFSerializationType': 'WFTextTokenString'}


def tok(uuid, name):
    return {'Value': {'attachmentsByRange': {'{0, 1}': {'OutputUUID': uuid, 'OutputName': name, 'Type': 'ActionOutput'}}, 'string': OBJ},
            'WFSerializationType': 'WFTextTokenString'}


def item(k, v):
    return {'WFItemType': 0, 'WFKey': txt(k), 'WFValue': v}


def find(label, uuid, days='7'):
    return {'WFWorkflowActionIdentifier': 'is.workflow.actions.filter.health.quantity', 'WFWorkflowActionParameters': {
        'UUID': uuid, 'WFContentItemFilter': {'Value': {'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False,
            'WFActionParameterFilterTemplates': [
                {'Bounded': True, 'Operator': 4, 'Property': 'Type', 'Removable': False,
                 'Values': {'Enumeration': {'Value': label, 'WFSerializationType': 'WFStringSubstitutableState'}}},
                {'Bounded': True, 'Operator': 1002, 'Property': 'Start Date', 'Removable': False, 'Values': {'Number': str(days), 'Unit': 16}}]},
            'WFSerializationType': 'WFContentPredicateTableTemplate'}}}


def details(src, uuid, prop='Value'):
    return {'WFWorkflowActionIdentifier': 'is.workflow.actions.properties.health.quantity', 'WFWorkflowActionParameters': {
        'UUID': uuid, 'WFContentItemPropertyName': prop,
        'WFInput': {'Value': {'OutputName': 'Health Samples', 'OutputUUID': src, 'Type': 'ActionOutput'}, 'WFSerializationType': 'WFTextTokenAttachment'}}}


def build():
    K = U(1)
    acts = [{'WFWorkflowActionIdentifier': 'is.workflow.actions.gettext', 'WFWorkflowActionParameters': {'UUID': K, 'WFTextActionText': 'INCOLLA-QUI-IL-CODICE'}}]
    body = [item('p_key', tok(K, 'Text'))]
    for i, (k, label) in enumerate(METRICS):
        f, v = U(10 + i), U(40 + i)
        # r377 (Gabriele): le pesate possono essere più distanziate di 7 giorni → 30 giorni per peso/grasso/massa magra
        days = '30' if k in ('weight', 'fat', 'lean') else '7'
        acts += [find(label, f, days), details(f, v)]
        body.append(item(k, tok(v, 'Value')))
        if k in SRC:  # iPhone e Apple Watch contano entrambi i passi: la fonte serve al server per non sommarli due volte
            sv = U(70 + i)
            acts.append(details(f, sv, 'Source'))
            body.append(item(k + '_src', tok(sv, 'Source')))
    acts.append({'WFWorkflowActionIdentifier': 'is.workflow.actions.downloadurl', 'WFWorkflowActionParameters': {
        'UUID': U(90), 'WFURL': URL, 'WFHTTPMethod': 'POST', 'WFHTTPBodyType': 'JSON',
        'WFHTTPHeaders': {'Value': {'WFDictionaryFieldValueItems': [item('apikey', txt(APIKEY)), item('Content-Type', txt('application/json'))]},
                          'WFSerializationType': 'WFDictionaryFieldValue'},
        'WFJSONValues': {'Value': {'WFDictionaryFieldValueItems': body}, 'WFSerializationType': 'WFDictionaryFieldValue'}}})
    return {'WFWorkflowActions': acts, 'WFWorkflowClientVersion': '2700.0.4', 'WFWorkflowHasOutputFallback': False,
            'WFWorkflowIcon': {'WFWorkflowIconGlyphNumber': 59511, 'WFWorkflowIconStartColor': 4282601983},
            'WFWorkflowImportQuestions': [{'ActionIndex': 0, 'Category': 'Parameter', 'DefaultValue': '', 'ParameterKey': 'WFTextActionText',
                                           'Text': 'Incolla il codice Meridian (lo hai copiato toccando «Collega Apple Salute» in Meridian)'}],
            'WFWorkflowInputContentItemClasses': [], 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900',
            'WFWorkflowName': 'Meridian Salute', 'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowTypes': []}


if __name__ == '__main__':
    plistlib.dump(build(), open(sys.argv[1], 'wb'), fmt=plistlib.FMT_BINARY)
