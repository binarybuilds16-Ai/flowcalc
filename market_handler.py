"""Read-only Vercel market endpoints. No client calculation data is uploaded."""
import json
import os
from http.server import BaseHTTPRequestHandler

os.environ.setdefault("FLOW_CACHE", "/tmp/flowcalc-rates.json")
import server


class QuoteHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        data = server.snapshot(self.kind)
        body = json.dumps(data or {}).encode()
        self.send_response(200 if data else 503)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        ttl = 60 if self.kind == "gold" else 3600
        self.send_header("Cache-Control", f"public, max-age=0, s-maxage={ttl}" if data and not data.get("fallback") else "no-store")
        self.end_headers()
        self.wfile.write(body)
