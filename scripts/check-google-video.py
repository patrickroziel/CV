from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os,collections
with sync_playwright() as p:
 for kind in os.getenv('VIDEO_ENGINES','webkit').split(','):
  with getattr(p,kind).launch() as b:
   page=b.new_page(**p.devices["iPhone 13"],ignore_https_errors=os.getenv("TEST_PROXY_ONLY")=="1",service_workers="block")
   events=collections.Counter()
   def record(r,status):
    host=urlparse(r.url).hostname or ''
    if host.endswith('.googlevideo.com'):
     events[(r.resource_type,status)]+=1
   page.on('response',lambda r:record(r.request,r.status))
   page.on('requestfailed',lambda r:record(r,'CORS' if 'Access-Control' in (r.failure or '') else 'transport-or-policy'))
   page.on('pageerror',lambda e:events.update(['videoException' if 'googlevideo.com' in str(e) else 'otherException']))
   r=page.goto("https://patrickroziel.com/work",wait_until="domcontentloaded",timeout=60000)
   page.wait_for_timeout(16000)
   print(kind,r.status,events,[urlparse(f.url).hostname for f in page.frames][:6],flush=True)
