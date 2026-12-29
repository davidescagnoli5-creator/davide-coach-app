# Server finto per le prove sull'emulatore: risponde come push_reply e scrive in un file quello che riceve. Uso: mock-push-reply.py file.log
import http.server, json, sys
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get('content-length', 0))).decode()
        with open(sys.argv[1], 'a') as f: f.write(self.path + ' ' + json.dumps(json.loads(b), ensure_ascii=False) + '\n')
        if 'hc_push' in self.path: r = sum('day' in d for d in json.loads(b)['p_days'])
        else: r = {'ok': False, 'err': 'scaduto'} if 'dead' in json.loads(b)['p_tok'] else {'ok': True}
        self.send_response(200); self.send_header('content-type', 'application/json'); self.end_headers(); self.wfile.write(json.dumps(r).encode())
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('0.0.0.0', 8787), H).serve_forever()
