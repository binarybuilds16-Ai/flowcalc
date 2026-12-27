import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import server


class ServiceTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(server, 'CACHE', Path(folder.name)/'cache'))
        self.enterContext(patch.object(server,'GOLD_CACHE',Path(folder.name)/'gold'))
        server.retry_at = {'gold':0, 'fx':0}

    def get(self, path, method="GET"):
        result = []
        body = server.application({"PATH_INFO":path,"REQUEST_METHOD":method},
                                  lambda status, headers: result.append(status))
        return result[0][:3], b''.join(body)

    def test_routes(self):
        self.assertEqual(self.get('/health')[0],'200')
        self.assertEqual(self.get('/server.py')[0],'404')
        self.assertEqual(self.get('/.rates.json')[0],'404')
        self.assertEqual(self.get('/','POST')[0],'405')
        self.assertEqual(self.get('/','HEAD'),('200',b''))

    def test_outage(self):
        with patch.object(server,'fetch',side_effect=OSError) as fetch:
            for _ in range(2):
                self.assertEqual(self.get('/v6/latest/USD')[0],'503')
            self.assertEqual(fetch.call_count,1)

    def test_cache(self):
        data=dict(fetched=1,time_last_update_unix=1,base_code='USD',
                  observations=dict.fromkeys(server.CODES,1),rates=dict.fromkeys(server.CODES+['USD'],'1'))
        with patch.object(server,'fetch',return_value=data):
            self.assertEqual(server.snapshot(),data)
        server.retry_at['fx']=0
        with patch.object(server,'fetch',side_effect=OSError):
            self.assertEqual(server.snapshot(),dict(data,fallback=True))

    def test_gold(self):
        quote={'symbol':'XAU','currency':'USD','price':'3110.34768','updatedAt':'2026-01-01T00:00:00Z'}
        with patch.object(server,'get_json',return_value=quote) as get:
            self.assertEqual(self.get('/api/gold')[0],'200')
            self.assertEqual(server.snapshot('gold')['usd_per_troy_ounce'],'3110.34768')
            self.assertEqual(get.call_count,1)

    def test_reject_bad_quotes(self):
        for quote in ({},dict(currency='EUR',symbol='XAU'),dict(currency='USD',symbol='XAU',
                        updatedAt='2026-01-01T00:00:00Z',price='NaN')):
            server.retry_at['gold']=0
            with patch.object(server,'get_json',return_value=quote):
                self.assertEqual(self.get('/api/gold')[0],'503')

    def test_corrupt_disk(self):
        server.CACHE.write_text('{"rates":{}}')
        with patch.object(server,'fetch',side_effect=OSError):
            self.assertEqual(self.get('/v6/latest/USD')[0],'503')

    def test_complete_feed(self):
        rows=[dict(base='USD', quote=code, date='2025-06-01', rate='1.05') for code in server.CODES]
        with patch.object(server,'get_json',return_value=rows):
            self.assertEqual(server.snapshot()['rates']['INR'],'1.05')
        with patch.object(server,'get_json',return_value=rows[1:]):
            self.assertRaises(ValueError,server.fetch)

    def fixture(self):
        now = int(server.time.time())
        return dict(fetched=now,time_last_update_unix=now-100,base_code="USD",
                    observations=dict.fromkeys(server.CODES,now-100),
                    rates=dict.fromkeys(server.CODES+["USD"],"1"))

    def test_concurrent_requests_fetch_once(self):
        from concurrent.futures import ThreadPoolExecutor
        quote = self.fixture()
        with patch.object(server,"fetch",return_value=quote) as fetch, ThreadPoolExecutor(8) as pool:
            self.assertEqual(list(pool.map(lambda _: server.snapshot(),range(32))),[quote]*32)
            self.assertEqual(fetch.call_count,1)

    def test_read_only_disk(self):
        quote = self.fixture()
        with patch.object(server,"fetch",return_value=quote) as fetch, patch.object(server,"write_cache",side_effect=PermissionError):
            self.assertEqual(server.snapshot(),quote)
            self.assertEqual(server.snapshot(),quote)
            self.assertEqual(fetch.call_count,1)

    def test_older_currency_rejected(self):
        old = self.fixture()
        old['fetched']-=7200
        old['time_last_update_unix']-=7300
        old['observations']=dict.fromkeys(server.CODES,old['fetched'])
        old['observations']['EUR']=old['time_last_update_unix']
        fresh=self.fixture()
        fresh['time_last_update_unix']=old['time_last_update_unix']
        fresh['observations']['EUR']=old['time_last_update_unix']
        fresh['observations']['INR']=old['fetched']-10
        server.write_cache(server.CACHE,old)
        with patch.object(server,'fetch',return_value=fresh):
            self.assertEqual(server.snapshot(),dict(old,fallback=True))

    def test_wrong_date_types(self):
        for value in (True,1.0,'1',None):
            data=self.fixture()
            data['observations']['AED']=value
            with self.assertRaises(ValueError):
                server.validate(data,'fx',server.time.time())

    def test_quote_limits(self):
        for bad in ('0','-1','1.000000000000000000000000000000000001','Infinity',True):
            with self.assertRaises(ValueError):
                server.price(bad)

    def test_failed_replace_cleans_up(self):
        with patch.object(server.os,'replace',side_effect=OSError):
            self.assertRaises(OSError,server.write_cache,server.CACHE,self.fixture())
        self.assertFalse(list(server.CACHE.parent.iterdir()))

class HistoryTests(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(server.history_store,'DATABASE',Path(folder.name)/'history.sqlite3'))

    def call(self,method='GET',token='a'*64,items=None,before='z'):
        import io,json
        payload=json.dumps(items).encode()
        env=dict(REQUEST_METHOD=method,HTTP_X_FLOW_HISTORY=token,CONTENT_LENGTH=str(len(payload)),QUERY_STRING='before='+before,PATH_INFO='/api/history')
        env['wsgi.input']=io.BytesIO(payload)
        state=[]
        data=server.application(env,lambda status,headers:state.append(status[:3]))
        return state[0],json.loads(b''.join(data))

    def test_paged_and_private(self):
        items=[dict(id=str(i).zfill(16),date=i,mode='vertical',label='1 + 2',result='3') for i in range(30)]
        for _ in range(2):
            for part in [items[:25],items[25:]]:
                self.assertEqual(self.call('POST',items=part)[0],'200')
        page=self.call()[1]['events']
        self.assertEqual(len(page),25)
        self.assertEqual(page[0],items[-1])
        self.assertEqual(self.call(before=page[-1]['id'])[1]['events'],items[:5][::-1])
        self.assertEqual(self.call(token='b'*64)[1]['events'],[])
        self.assertEqual(self.call('DELETE')[0],'200')
        self.assertEqual(self.call()[1]['events'],[])

    def test_missing_credentials_and_bad_payload(self):
        self.assertEqual(self.call(token='')[0],'401')
        self.assertEqual(self.call('POST',items=[{}])[0],'400')
        self.assertEqual(self.call('POST',items=[])[0],'400')
