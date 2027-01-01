"""Fail on missing components, visual overflow, missing assets or broken navigation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os,sys,hashlib
base=Path(__file__).parent
files=Path(sys.argv[1])
routes=json.loads((base/'routes.json').read_text())
catalog=json.loads((base/'catalog.json').read_text())
host='https://patrickroziel-lecteur-v1.patrickroziel.workers.dev'
for key,(digest,_) in catalog.items():
 assert hashlib.sha256((files/key).read_bytes()).hexdigest()==digest,key
# Inject identical props at the boundary of the historical component in memory only.
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox'])
 for width in [375,768,1280]:
  props=None
  for key in ['1fr','0fr']:
   p=b.new_page(viewport=dict(width=width,height=920),reduced_motion='reduce')
   def route(r):
    name=routes.get(r.request.url.removeprefix(host))
    if not name:return r.abort()
    data=(files/name).read_bytes()
    if name=='2d8x3mft327mo.js':
     sig=b'function({id:e,initialPost:t=null,seedPosts:v=[]}){'
     assert data.count(sig)==1
     code='window.sample=t;' if props is None else 't='+json.dumps(props)+';e=t.id;'
     data=data.replace(sig,sig+code.encode())
    r.fulfill(body=data,content_type=catalog[name][1])
   p.route('**/*',route)
   p.goto(host+next(u for u,k in routes.items() if k==key))
   p.wait_for_selector('article h2.air-part-title')
   p.evaluate('document.fonts.ready')
   p.wait_for_timeout(900)
   assert 'Scandal' in p.locator('article h1').inner_text()
   if props is None: editions=p.locator("[data-edition-row]").first.inner_html()
   else:p.locator("[data-edition-row]").first.evaluate("(e,s)=>e.innerHTML=s",editions)
   shots=[]
   for sel in ['article h1','article h2.air-part-title']:
    p.locator(sel).first.evaluate('e=>window.scrollTo(0,e.tagName==="H1"?0:e.getBoundingClientRect().top+scrollY-190)')
    p.wait_for_timeout(700)
    shots.append(p.screenshot(animations="disabled",clip=dict(x=max(0,(width-768)//2),y=0 if len(shots)==0 else 8,width=min(width,768),height=820)))
   if props is None:
    props=p.evaluate('window.sample')
    assert props
    expected=shots
   else:
    print(width,[a==b for a,b in zip(expected,shots)],flush=True)
    assert shots==expected
   p.close()
