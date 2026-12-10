#!/usr/bin/env python3
"""Deploy produzione app-salute-davide via connettore Vercel (upload_file + create_deployment).
Replica il layout del deploy precedente: percorsi src/web/<file>, rootDirectory src/web."""
import base64, hashlib, json, os, subprocess, sys, time

WEB = os.path.expanduser('~/workspace/davide-coach-app/web')
TEAM = 'team_zc7k3HyBJ35lP2WRiNJBZBhb'
PROJECT = 'prj_p3QBNLpYSVZiNtbzGarHJ3i7pgt5'

def call_tool(name, args):
    r = subprocess.run(['vercel', 'call-tool', '--name', name, '--arguments-json', json.dumps(args)],
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        raise RuntimeError(f'{name} rc={r.returncode}: {r.stdout[:500]} {r.stderr[:500]}')
    d = json.loads(r.stdout)
    return json.loads(d['content'][0]['text'])['result']

def main():
    files = []
    for root, _, names in os.walk(WEB):
        for n in sorted(names):
            p = os.path.join(root, n)
            rel = os.path.relpath(p, WEB)
            data = open(p, 'rb').read()
            files.append({'rel': rel, 'path': 'src/web/' + rel.replace(os.sep, '/'),
                          'sha': hashlib.sha1(data).hexdigest(), 'size': len(data), 'data': data})
    files.sort(key=lambda f: f['path'])
    print(f'{len(files)} file')

    # uid (sha1) del deploy precedente per caricare solo i cambiati
    prev = call_tool('list_deployment_files', {'id': 'dpl_9Gnn4fbDMUndYUBPD8cqcHyfuHie'})
    prev_uids = {f['uid'] for f in prev['files']}
    changed = [f for f in files if f['sha'] not in prev_uids]
    print(f'cambiati da caricare: {len(changed)} -> {[f["rel"] for f in changed]}')

    for f in changed:
        call_tool('upload_file', {'teamId': TEAM, 'xVercelDigest': f['sha'], 'contentLength': f['size'],
                                  'requestBody': base64.b64encode(f['data']).decode()})
        print('uploaded', f['rel'], f['sha'][:10])

    dep = call_tool('create_deployment', {'teamId': TEAM, 'requestBody': {
        'name': 'app-salute-davide',
        'project': PROJECT,
        'target': 'production',
        'files': [{'file': f['path'], 'sha': f['sha'], 'size': f['size']} for f in files],
        'projectSettings': {'rootDirectory': 'src/web', 'framework': None},
    }})
    dep_id = dep.get('id') or dep.get('deployment', {}).get('id')
    print('deployment:', dep_id, dep.get('url'))
    for _ in range(60):
        time.sleep(5)
        d = call_tool('get_deployment', {'idOrUrl': dep_id})
        dd = d.get('deployment', d)
        state = dd.get('readyState') or dd.get('state')
        print('state:', state)
        if state in ('READY', 'ERROR', 'CANCELED'):
            print('alias:', dd.get('alias'))
            print('DEPLOY_ID=' + str(dep_id))
            print('STATE=' + str(state))
            return 0 if state == 'READY' else 1
    print('timeout polling')
    return 1

if __name__ == '__main__':
    sys.exit(main())
