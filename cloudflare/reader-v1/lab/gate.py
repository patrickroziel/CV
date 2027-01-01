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
failures=[]
with sync_playwright() as pw:
 engine=os.environ.get('READER_BROWSER','chromium')
 assert engine in ['chromium','webkit'],engine
 b=(pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox']) if engine=='chromium' else pw.webkit.launch())
 for width in map(int,os.getenv('WIDTHS','375 768 1280').split()):
  for url,k in routes.items():
   if len(k)!=3:continue
   p=b.new_page(viewport=dict(width=width,height=812 if width==375 else 980),reduced_motion='reduce')
   p.set_default_timeout(3400)
   def route(r):
    path=r.request.url.removeprefix(host)
    if path in routes:
     name=routes[path]
     r.fulfill(path=files/name,content_type=catalog[name][1])
    else:r.abort()
   p.route('**/*',route)
   try:
    p.goto(host+url,timeout=14000)
    p.wait_for_timeout(450)
    count=lambda s:p.locator(s).count()
    n=[7,5,4,10,6,5][int(k[0])]
    h='article h2.air-part-title[data-section-number]'
    assert count(h)==count('.article-section-nav a')==n
    assert count('.entry-subtitle')==1
    assert p.locator('article img').first.evaluate('e=>e.naturalWidth>0')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert count('link[rel=canonical]') and count('meta[property="og:image"]')
    if k.startswith('1'):
     assert count('[data-edition-row] a[hreflang]')==4
     assert p.locator('article').inner_text().count(p.locator('.entry-subtitle').inner_text())==1
    if k.startswith('0'):
     assert count('.scope-servant-infographic')==3
     assert count('.explanatory-note-call')==3
     assert count('.rich-link-card--internal a')>0
     for a in p.locator('.explanatory-note-call').all():
      assert count(a.get_attribute('href'))==1
     p.locator('.explanatory-note-call').first.evaluate('a=>a.click()')
     p.wait_for_timeout(180)
     assert '#ex-note-' in p.url
     p.locator('.explanatory-note-back').first.evaluate('a=>a.click()')
     assert '#ex-call-' in p.url
    p.locator(h).first.evaluate('e=>window.scrollBy(0,e.getBoundingClientRect().top-190)')
    p.wait_for_timeout(400)
    assert count('.reading-title-sub') and count('.reading-title [aria-current]')==1
    assert p.locator('.origin-left.bg-gradient-to-r').first.evaluate('e=>parseFloat(e.style.width)>0')
    assert p.locator('.reading-title').evaluate('e=>e.getBoundingClientRect().bottom<innerHeight/2')
    assert p.locator(h+' .section-badge').first.evaluate('e=>e.getBoundingClientRect().width>20')
    p.locator('.reading-title a[title]:not(.section-up)').nth(1).evaluate('a=>a.click()')
    p.wait_for_timeout(600)
    assert p.locator('.reading-title [aria-current]').get_attribute('href')=='#'+p.locator(h).nth(1).get_attribute('id')
    print(width,k,'OK',flush=True)
   except Exception as e:
    failures.append((width,k,e.__traceback__.tb_lineno,str(e)[:100]))
    print(failures[-1],flush=True)
   p.close()
assert not failures,failures
