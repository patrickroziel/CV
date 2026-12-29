import requests, concurrent.futures as cf, re, threading, collections
host="https://patrickroziel.com"
local=threading.local()
def get(path,method="GET",headers=None):
 if not hasattr(local,"s"):local.s=requests.Session()
 for n in range(2):
  try:
   r=local.s.request(method,host+path,timeout=20,allow_redirects=False,headers=headers)
   if r.status_code<500 or n:return r
  except requests.RequestException:
   if n:raise
release=get("/release.json").json()
assert release["commit"]=="76b3c45332f7a8212531000e504356a2cd3ce68b"
routes=set(release['routes'])
assert len(routes)==303
def check(path):
 r=get(path)
 assert r.status_code==200 and "</html>" in r.text and r.headers["x-site-mode"]=="read-only",path
 return set(re.findall(r'/api/editorial/assets/[a-f0-9-]{36}/[\w.-]+',r.text)),set(re.findall(r'<a\b[^>]*?\shref="(/(?!/)[^"?#]*)',r.text))
with cf.ThreadPoolExecutor(5) as pool:
 rows=list(pool.map(check,sorted(routes)))
 media=set.union(*(x[0] for x in rows))
 links=set.union(*(x[1] for x in rows))-routes
 print('HTML',len(rows),'extra',len(links),'media',len(media),flush=True)
 assert len(media)==113 and len(links)==48
 def head(path):
  r=get(path,"GET" if path in media else "HEAD")
  if path in media:assert len(r.content)>0 and r.headers.get('content-type','').startswith(('image/','video/','application/pdf'))
  if path in media:assert 'no-store' in r.headers.get('cache-control',''),path
  return r.status_code
 for group in [links,media]:
  counts=collections.Counter(pool.map(head,sorted(group)))
  print(counts,flush=True)
  assert counts[200]==len(group)
for path in ["/","/fr/notes","/scope","/fr/lights","/work"]:
 r=get(path+"?_rsc=probe",headers={"RSC":"1","Next-Router-Prefetch":"1"})
 assert r.status_code==204 and not r.content
 assert get(path+"?_rsc=probe").status_code==200
print("RSC_OK")
