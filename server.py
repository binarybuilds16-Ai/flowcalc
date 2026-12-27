"""FlowCalc delivery and daily currency service. Python 3.11+ WSGI."""
import json
import logging
import history_store
from http.client import HTTPException
import mimetypes
import os
import threading
import time
import urllib.request
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parent
CACHE = Path(os.getenv("FLOW_CACHE", ROOT / ".rates.json"))
FILES = {"FlowCalc-Glass.html", "FlowCalc-mobile.png", "FlowCalc-complete.zip", "FlowCalc-landing.zip", "silk.webp", "index.html", "style.css", "demo.js", "currency.js", "history.js", "favicon.svg",
         "FlowCalc.zip", "FlowCalc-debug.apk", "fonts/manrope.ttf", "fonts/sourceserif4.ttf",
         "fonts/manrope.txt", "fonts/sourceserif4.txt"}
CODES = "EUR GBP INR AED SAR JPY AUD CAD CHF".split()
GOLD_CACHE = CACHE.with_name(".gold.json")
FX_TTL = 3600
GOLD_TTL = 60
locks = {name: threading.Lock() for name in ("fx", "gold")}
retry_at = {name: 0 for name in locks}


def get_json(url):
    request = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=7) as response:
        return json.loads(response.read(512000), parse_float=Decimal)


def price(value):
    if isinstance(value, bool):
        raise ValueError("Invalid price")
    n = Decimal(value)
    if not n.is_finite() or not Decimal("0.00000001") <= n < 1000000:
        raise ValueError("Invalid quote")
    if n.as_tuple().exponent < -34:
        raise ValueError("Unsupported quote precision")
    return format(n, "f")


def fetch():
    # The undated feed can include next-day observations ahead of UTC.
    today = datetime.now(timezone.utc).date()
    rows = get_json(f"https://api.frankfurter.dev/v2/rates?base=USD&date={today}")
    rates = {"USD": "1"}
    dates = {}
    for row in rows:
        code = row["quote"]
        if code not in CODES or row["base"] != "USD":
            continue
        rates[code] = price(row["rate"])
        dates[code] = int(datetime.strptime(row["date"], "%Y-%m-%d")
                          .replace(tzinfo=timezone.utc).timestamp())
    if set(CODES) != dates.keys() or max(dates.values()) > time.time()+300:
        raise ValueError("Incomplete or future rates")
    return dict(provider="frankfurter.dev", base_code="USD", result="success",
                rates=rates, observations=dates,
                time_last_update_unix=min(dates.values()), fetched=int(time.time()))


def fetch_gold():
    quote = get_json("https://api.gold-api.com/price/XAU")
    if quote["symbol"] != "XAU" or quote["currency"] != "USD":
        raise ValueError("Wrong gold instrument")
    observed = datetime.fromisoformat(quote["updatedAt"])
    if observed.tzinfo is None:
        raise ValueError("Missing timezone")
    return dict(provider="gold-api.com", symbol="XAU", currency="USD",
                usd_per_troy_ounce=price(quote["price"]),
                time_last_update_unix=int(observed.timestamp()), fetched=int(time.time()))


def validate(data, kind, now):
    if any(type(data[key]) is not int for key in ("time_last_update_unix", "fetched")):
        raise ValueError("Non-integer timestamp")
    if not 0 < data["time_last_update_unix"] <= data["fetched"]+300 <= now+600:
        raise ValueError("Bad timestamp")
    if kind == "gold":
        if data["symbol"] != "XAU" or data["currency"] != "USD":
            raise ValueError("Wrong gold feed")
        price(data["usd_per_troy_ounce"])
    else:
        if data["base_code"] != "USD" or data["rates"]["USD"] != "1":
            raise ValueError("Wrong base")
        for code in CODES:
            price(data["rates"][code])
            observed = data["observations"][code]
            if type(observed) is not int or not data["time_last_update_unix"] <= observed <= data["fetched"]+300:
                raise ValueError("Bad currency date")


RETRY = {"gold": 60, "fx": 300}
FEED_ERRORS = (OSError, ValueError, KeyError, ArithmeticError, TypeError, AttributeError, HTTPException)
# Keep serving validated quotes even when the cache directory is read-only.
memory = {}


def read_cache(path, kind, now):
    cached = memory.get(kind)
    if cached and cached[0] == path:
        try:
            validate(cached[1], kind, now)
            return cached[1]
        except FEED_ERRORS:
            memory.pop(kind, None)
    try:
        saved = json.loads(path.read_text())
        validate(saved, kind, now)
        memory[kind] = (path, saved)
        return saved
    except FEED_ERRORS:
        return None


def write_cache(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile("w", dir=path.parent, delete=False) as tmp:
        try:
            json.dump(data, tmp)
            tmp.close()
            os.replace(tmp.name, path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)


def snapshot(kind="fx"):
    gold = kind == "gold"
    path, ttl = (GOLD_CACHE, GOLD_TTL) if gold else (CACHE, FX_TTL)
    with locks[kind]:
        now = time.time()
        saved = read_cache(path, kind, now)
        if saved and 0 <= now - saved["fetched"] < ttl:
            return saved
        fallback = dict(saved, fallback=True) if saved else None
        if now < retry_at[kind]:
            return fallback
        try:
            fresh = fetch_gold() if gold else fetch()
            validate(fresh, kind, time.time())
            if saved and (fresh["time_last_update_unix"] < saved["time_last_update_unix"]
                          or not gold and any(fresh["observations"][c] < saved["observations"][c]
                                              for c in CODES)):
                raise ValueError("Older observation")
        except FEED_ERRORS as exc:
            retry_at[kind] = time.time() + RETRY[kind]
            logging.warning("%s refresh failed (%s)", kind, type(exc).__name__)
            return fallback
        retry_at[kind] = 0
        memory[kind] = (path, fresh)
        try:
            write_cache(path, fresh)
        except OSError:
            logging.warning("%s disk cache unavailable, using memory", kind)
        return fresh


def application(env, start_response):
    path = env["PATH_INFO"][1:] or "index.html"
    status, mime, content = "200 OK", "application/json", b""
    headers = [("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
               ("X-Frame-Options", "DENY"), ("Cache-Control", "no-cache")]
    if path == "api/history":
        status, data = history_store.request(env)
        headers[-1] = ("Cache-Control", "private, no-store")
        content = json.dumps(data).encode()
    elif env["REQUEST_METHOD"] not in ("GET", "HEAD"):
        status = "405 Method Not Allowed"
        headers.append(("Allow", "GET, HEAD"))
    elif path == "health":
        content = b'{"status":"ok"}'
    elif path in ("v6/latest/USD", "api/gold"):
        kind = "fx" if path.startswith("v6/") else "gold"
        data = snapshot(kind)
        if not data:
            status = "503 Service Unavailable"
            headers.append(("Retry-After", str(RETRY[kind])))
        content = json.dumps(data or {"result": "unavailable"}).encode()
    elif path in FILES and (ROOT/path).is_file():
        mime = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if path.endswith((".apk", ".zip")):
            filename = "FlowCalc - Smart Calculator.apk" if path.endswith(".apk") else path
            headers.append(("Content-Disposition", f'attachment; filename="{filename}"'))
        content = (ROOT/path).read_bytes()
        if path == "index.html":
            content = content.replace(b"<title>", b'<meta name="flow-history-service" content="1"><title>', 1)
    else:
        status = "404 Not Found"
    start_response(status, headers+[("Content-Type", mime), ("Content-Length", str(len(content)))])
    return [] if env["REQUEST_METHOD"] == "HEAD" else [content]


def make_app_server(host, port):
    from wsgiref.simple_server import make_server, WSGIRequestHandler, WSGIServer
    from socketserver import ThreadingMixIn

    class ConcurrentServer(ThreadingMixIn, WSGIServer):
        daemon_threads = True

    class Quiet(WSGIRequestHandler):
        def log_message(self, *args):
            pass

    return make_server(host, port, application, server_class=ConcurrentServer, handler_class=Quiet)


if __name__ == "__main__":
    with make_app_server(os.getenv("FLOW_BIND", "127.0.0.1"), int(os.getenv("PORT", 3000))) as http:
        http.serve_forever()
