"""Read-only test server for tests/browser/harness.html.

Serves the project root on http://127.0.0.1:8765. For pages opened with `?qa=1`, requests for
js/config.js receive a TEST configuration whose endpoints point at https://qa.invalid, so no test
can reach the production Apps Script deployments. POST requests are refused.
Results are written to tests/browser/last-report.txt when the harness is opened with ?report=1.

Usage:  python tests/browser/serve.py      then open http://127.0.0.1:8765/tests/browser/harness.html
"""
import functools, http.server, os, urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
REPORT = os.path.join(os.path.dirname(__file__), 'last-report.txt')
TEST_CONFIG = b"""window.SG_CONFIG = {
  vacancyApiUrl: 'https://qa.invalid/vacancy-api/exec',
  contactFormUrl: 'https://qa.invalid/contact/exec',
  applicationFormUrl: 'https://qa.invalid/application/exec'
};
// QA only (never published): lets tests/browser/harness.html install fake fetch before page scripts run.
try { if (window.parent !== window && typeof window.parent.__sgQaInstall === 'function') window.parent.__sgQaInstall(window); } catch (e) {}
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urllib.parse.urlparse(self.path).path
        if path == '/__report':
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            name = q.get('f', [''])[0]
            target = os.path.join(os.path.dirname(REPORT), 'responsive-report.txt') if name == 'responsive' else REPORT
            with open(target, 'w', encoding='utf-8') as f:
                f.write(q.get('r', [''])[0])
            self.send_response(204); self.end_headers(); return
        if path == '/js/config.js' and 'qa=1' in (self.headers.get('Referer') or ''):
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(TEST_CONFIG); return
        return super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        self.send_response(405); self.end_headers()

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=ROOT))
    print('Serving', ROOT, 'on http://127.0.0.1:%d  (Ctrl+C to stop)' % port)
    server.serve_forever()
