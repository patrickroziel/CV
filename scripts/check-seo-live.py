import concurrent.futures,requests,json,xml.etree.ElementTree as ET
from pathlib import Path
src=Path(__file__).with_name('seo-approved.mjs').read_text()
routes=json.loads(src.split('routes=')[1].strip().rstrip(';'))
host="https://patrickroziel.com"
def check(path):
 r=requests.get(host+path,headers={'Cache-Control':'no-cache'},timeout=25,allow_redirects=False)
 blocked='noindex' in r.headers.get('x-robots-tag','').lower()
 print(path,r.status_code,blocked,r.headers.get('x-site-mode'),flush=True)
 if path=='/sitemap.xml':
  links=[x.text for x in ET.fromstring(r.content).findall('{*}url/{*}loc')]
  assert links==[host+p for p in routes] and len(set(links))==257
 elif path=='/robots.txt':
  assert 'Sitemap: '+host+'/sitemap.xml' in r.text and 'Disallow: /' not in r.text
 elif path in routes:
  assert r.status_code==200 and not blocked and r.headers['x-site-mode']=='read-only'
 else:
  assert blocked and (path=='/release.json' or r.status_code==404)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
 list(pool.map(check,['/robots.txt','/sitemap.xml','/','/fr/notes','/scope','/release.json','/studio','/api/editorial/assets/00000000-0000-4000-8000-000000000000/no.jpg']))
