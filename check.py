"""Run an isolated local regression suite without live market requests."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
import time

import server


def main():
    os.chdir(Path(__file__).resolve().parent)
    subprocess.run([sys.executable,'-m','unittest','test_server'],check=True)
    with tempfile.TemporaryDirectory() as temp:
        server.history_store.DATABASE=Path(temp)/'test.sqlite3'
        server.CACHE=Path(temp)/'test-fx'
        server.GOLD_CACHE=Path(temp)/'test-gold'
        now=int(time.time())
        server.fetch=lambda: dict(base_code='USD',fetched=now,time_last_update_unix=now,
            observations=dict.fromkeys(server.CODES,now),
            rates=dict(dict.fromkeys(server.CODES,'1'),USD='1',INR='83.50',JPY='150'))
        server.fetch_gold=lambda: dict(currency='USD',symbol='XAU',fetched=now,
            time_last_update_unix=now,usd_per_troy_ounce='3110.34768')
        with server.make_app_server('127.0.0.1',0) as http:
            env=dict(os.environ,SITE=f'http://127.0.0.1:{http.server_port}/')
            if not env.get('CHROMIUM') and shutil.which('chromium'):
                env['CHROMIUM']=shutil.which('chromium')
            threading.Thread(target=http.serve_forever,daemon=True).start()
            try:
                for path in sorted(Path('tests').glob('*.cjs')):
                    if len(sys.argv)>1 and path.stem not in sys.argv[1:]:continue
                    print('Running',path,'with isolated test quotes',flush=True)
                    subprocess.run(['node',path],env=env,check=True,timeout=300)
            finally:
                http.shutdown()


if __name__=='__main__':
    main()
