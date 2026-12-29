"""Read-only inventory. Never publish or submit the draft automatically."""
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
from html.parser import HTMLParser
from xml.sax.saxutils import escape
import requests,sys
host="https://patrickroziel.com"
class Tags(HTMLParser):
 def __init__(self):
  super().__init__()
  self.links=[]
  self.block=False
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=="link" and "canonical" in (d.get("rel") or "").lower().split():
   self.links.append(d.get("href"))
  if tag=="meta" and (d.get("name") or "").lower() in ("robots","googlebot","bingbot"):
   self.block |= any(v in (d.get("content") or "").lower() for v in ("noindex","none"))
def scan(path):
 assert path.startswith("/") and not path.startswith("//")
 r=requests.get(host+path,timeout=30,allow_redirects=False)
 assert r.status_code==200,path
 t=Tags()
 t.feed(r.content.decode("utf8").split("</head>")[0])
 if path=="/" and t.links==[host]:t.links=[host+"/"]
 state="missing" if not t.links else "alias-or-conflict" if t.links!=[host+path] else "meta-block" if t.block else "self"
 return state,"noindex" in r.headers.get("X-Robots-Tag","").lower()
routes=sorted(set(requests.get(host+"/release.json",timeout=30).json()["routes"]))
assert len(routes)==303
with ThreadPoolExecutor(5) as pool:
 rows=list(pool.map(scan,routes))
print(Counter(rows),file=sys.stderr)
print('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
for path,(state,blocked) in zip(routes,rows):
 if state=="self":print('<url><loc>'+escape(host+path)+'</loc></url>')
print('</urlset>')
