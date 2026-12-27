"""Private per-installation history for the hosted calculator."""
from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import sqlite3
from urllib.parse import parse_qs

DATABASE = Path(os.getenv("FLOW_HISTORY", Path(__file__).with_name(".history.sqlite3")))
KEY = re.compile("[0-9a-f]{64}")
EVENT = re.compile("[0-9a-f-]{16,64}")


def request(env):
    token = env.get("HTTP_X_FLOW_HISTORY", "")
    if not KEY.fullmatch(token):
        return "401 Unauthorized", {}
    owner = sha256(token.encode()).hexdigest()
    method = env["REQUEST_METHOD"]
    try:
        DATABASE.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(DATABASE, timeout=5)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS events(owner TEXT, id TEXT, payload TEXT NOT NULL, PRIMARY KEY(owner,id))")
            if method == "GET":
                before = parse_qs(env.get("QUERY_STRING", "")).get("before", ["z"])[0]
                rows = db.execute("SELECT payload FROM events WHERE owner=? AND id<? ORDER BY id DESC LIMIT 25", (owner, before))
                return "200 OK", {"events":[json.loads(row[0]) for row in rows]}
            if method == "DELETE":
                db.execute("DELETE FROM events WHERE owner=?", (owner,))
                return "200 OK", {"cleared":True}
            if method != "POST":
                return "405 Method Not Allowed", {}
            length = int(env.get("CONTENT_LENGTH") or 0)
            if not 0 < length <= 4*1024*1024:
                return "413 Payload Too Large", {}
            data = json.loads(env["wsgi.input"].read(length))
            if not isinstance(data, list) or not 1 <= len(data) <= 25:
                return "400 Bad Request", {}
            entries = []
            for item in data:
                if (not isinstance(item, dict) or not EVENT.fullmatch(item.get("id",""))
                        or not all(isinstance(item.get(key), str) for key in ("mode","label","result"))
                        or type(item.get("date")) is not int):
                    return "400 Bad Request", {}
                entries.append((owner,item["id"],json.dumps(item,allow_nan=False)))
            db.executemany("INSERT OR IGNORE INTO events VALUES (?,?,?)", entries)
            return "200 OK", {"accepted":len(entries)}
    except (TypeError, ValueError, RecursionError):
        return "400 Bad Request", {}
    except (OSError, sqlite3.Error):
        return "503 Service Unavailable", {}
