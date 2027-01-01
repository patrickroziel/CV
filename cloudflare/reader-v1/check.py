from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import os,json
assets=Path('assets').read_text().splitlines()
urls=Path('urls').read_text().splitlines()+[urlparse(u).path for u in Path('langs').read_text().splitlines()]
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME',str(Path('chrome').resolve())),args=['--no-sandbox'])
 for width in map(int,os.getenv('WIDTHS','375 768 1280').split()):
  for i in map(int,os.getenv('CASES','0 1 2 3 4 5 6 -1').split()):
   u=urls[abs(i)]
   f=Path(('lang'+str(i-3) if i>3 else u.split('/')[-1])+('.after' if i==1 or i>3 else ''))
   p=b.new_page(viewport=dict(width=width,height=812 if width==375 else 980),reduced_motion='reduce')
   def route(r):
    path=urlparse(r.request.url).path
    name=Path(path.split('/')[-1])
    key=r.request.url.removeprefix('https://patrickroziel.com')
    if path==u:r.fulfill(path=f,content_type='text/html')
    elif path.startswith('/_next/static/') and name.is_file():r.fulfill(path=name)
    elif key in assets:r.fulfill(path='img'+str(assets.index(key)+1),content_type='image/jpeg')
    else:r.abort()
   p.route('**/*',route)
   p.goto('https://patrickroziel.com'+u)
   p.wait_for_timeout(350)
   count=lambda s:p.locator(s).count()
   h='article h2[data-section-number]'
   stem=f'{i}-{width}'
   p.screenshot(path=stem+'.png')
   print(stem,count(h),count('.air-part-title'),count('.entry-subtitle'),count('.article-section-nav a'),flush=True)
   try:
    assert count(h)==[7,5,4,10,5,5,5][abs(i)]
    assert count('.article-section-nav a')==count(h)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if i!=-1:
     assert count(h+'.air-part-title')==count(h)
     assert count('.entry-subtitle')
    if i==0:assert count('.explanatory-note-call')==3 and count('figure')>=3
    if i in [0,1,4,5,6]:assert p.locator('article img').first.evaluate('e=>e.naturalWidth>0')
    p.locator(h).first.evaluate('e=>window.scrollBy(0,e.getBoundingClientRect().top-190)')
    p.wait_for_timeout(450)
    p.screenshot(path=stem+'-scroll.png')
    assert count('.reading-title')
    if i!=-1:assert count('.reading-title-sub')
    assert count('.reading-title [aria-current]')==1
    assert p.locator('.origin-left.bg-gradient-to-r').first.evaluate('e=>parseFloat(e.style.width)>0')
    assert p.locator('.reading-title').evaluate('e=>e.getBoundingClientRect().bottom<innerHeight/2')
    assert p.locator(h+' .section-badge').first.evaluate('e=>e.getBoundingClientRect().width>20')
    if i==1:
     assert p.locator("article").inner_text().count(p.locator(".entry-subtitle").inner_text())==1
     p.locator('.reading-title a[title]:not(.section-up)').nth(1).evaluate('a=>a.click()')
     p.wait_for_timeout(800)
     assert p.locator('.reading-title [aria-current]').get_attribute('href')=='#'+p.locator(h).nth(1).get_attribute('id')
    if i==0:
     p.locator('.explanatory-note-call').first.evaluate('a=>a.click()')
     p.wait_for_timeout(350)
     assert '#ex-note-' in p.url
     p.locator('.explanatory-note-back').first.evaluate('a=>a.click()')
     assert '#ex-call-' in p.url
   except Exception as e:errors.append((stem,e.__traceback__.tb_lineno,str(e)[:60]))
   p.close()
print(errors)
assert not errors
