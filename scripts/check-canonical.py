import sys,requests, concurrent.futures, json,threading,collections
from html.parser import HTMLParser
from pathlib import Path
src=Path(__file__).with_name('seo-approved.mjs').read_text()
routes=json.loads(src.split('routes=')[1].strip().rstrip(';'))
host='https://patrickroziel.com'
assert len(set(routes))==len(routes)==257
class Page(HTMLParser):
 def handle_starttag(self,t,a):
  a=dict(a)
  if t=='link' and a.get('rel')=='canonical':self.c.append(a.get('href'))
  if t=='meta' and a.get('name') in ('robots','bingbot','googlebot'):self.meta.append(a.get('content','').lower())
blocked='--indexable' not in sys.argv
expected=(200,True,True,blocked,True)
local=threading.local()
def check(p):
 if not hasattr(local,'s'):local.s=requests.Session()
 try:
  r=local.s.get(host+p,headers={"Cache-Control":"no-cache"},timeout=25,allow_redirects=False)
  page=Page();page.c=[];page.meta=[];page.feed(r.content.decode().split('</head>')[0])
  if p=='/' and page.c==[host]:page.c=[host+'/']
  return (r.status_code,page.c==[host+p],not any('noindex' in x or 'none' in x for x in page.meta),'noindex' in r.headers.get('x-robots-tag','').lower(),'</html>' in r.text)
 except Exception as e:return (type(e).__name__,)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
 results=list(pool.map(check,routes))
print(collections.Counter(results))
for p,r in zip(routes,results):
 if r!=expected:print(p,r)
if any(x!=expected for x in results):sys.exit(1)
