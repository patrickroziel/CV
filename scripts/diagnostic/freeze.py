"""Private lab only. Input: DOM captured after loading each original public feed in WebKit."""
import base64, gzip, hashlib, json, re, sys
from pathlib import Path
from lxml import html
source,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True,parents=True)
manifest={}
def remove(n):
    n.drop_tree()
def link(n,url):
    n.tag='a'
    for k in ['type','disabled','aria-pressed','tabindex','aria-expanded','aria-controls']:
        n.attrib.pop(k,None)
    n.set('href',url)
def render(name,path,cat,batch,count):
    doc=html.parse(str(source/name),html.HTMLParser(encoding='utf-8')).getroot()
    articles=doc.xpath('//main//article')
    if count:assert len(articles)==count,(name,len(articles))
    route=path+"?diag=html"
    page=route+"&cat="+str(cat)
    if count:
        group=articles[0].getparent()
        assert all(n.getparent()==group and n.xpath('.//a[@href]') for n in articles)
        for i,n in enumerate(articles):
            if i//24!=batch:remove(n)
        if count>24:
            anchor=html.Element('a',href=page+"&lot="+str(1-batch))
            anchor.text=("← 1–24" if batch else "25–"+str(count)+" →")
            anchor.set("class","block p-4 text-center text-cyan-100")
            group.append(anchor)
    for n in doc.xpath('//script|//iframe|//video|//audio|//source|//object|//canvas|//embed|//template|//noscript|//form|//style|//base|//link[not(@rel="stylesheet")]|//meta[not(@charset or @name="viewport")]|//body/div[contains(@class,"pointer-events-none") and contains(@class,"fixed")]|//div[contains(@class,"bottom-dock")]|//div[contains(@class,"print-only")]|//div[contains(@class,"air-tag-ticker")]|//footer'):
        if n.getparent() is not None:remove(n)
    for n in doc.xpath('//body/header//a[@href]'):
        if re.fullmatch(r'/(?:fr/)?(?:notes|scope|lights|work)',n.get("href")):
            n.set("href",n.get("href")+"?diag=html")
    if path.endswith('/notes'):
        for nav in doc.xpath('//nav[contains(@class,"notes-mobile-categories") or contains(@class,"universe-rail")]'):
            for j,n in enumerate(nav.xpath('.//button')[:6]):
                link(n,route+'&cat='+str(j))
    for n in doc.xpath('//button'):
        if n.xpath('ancestor::article') and n.text_content().strip():
            n.tag='span'
            for k in ['type','aria-pressed','aria-expanded','aria-controls']:n.attrib.pop(k,None)
        else:remove(n)
    for n in doc.xpath('//img'):
        n.set('loading','lazy')
        n.set('decoding','async')
        n.attrib.pop('fetchpriority',None)
    for n in doc.iter():
        if not isinstance(n.tag,str):continue
        for k in list(n.attrib):
            if k.startswith('on') or k in ('srcdoc','nonce','autoplay','hidden','inert') and k!='hidden':n.attrib.pop(k)
        if n.tag=='a':
            href=n.get('href','')
            if not re.match('^(/(?!/)|https://|#|mailto:)',href):n.attrib.pop('href',None)
            if n.get('target'):n.set('rel','noopener noreferrer')
    for n in doc.xpath('//body/header//nav[contains(@class,"editorial-universe-switch")]'):
        assert len(n.xpath('.//a[contains(@href,"?diag=html")]'))==4
    raw=html.tostring(doc,encoding='utf-8',doctype='<!doctype html>')
    assert b'<script' not in raw and b'self.__next_f' not in raw and b'__Host-' not in raw
    digest=hashlib.sha256(raw).hexdigest()
    (out/digest).write_bytes(base64.b64encode(gzip.compress(raw,compresslevel=7,mtime=0)))
    manifest[path+'/'+str(cat)+'/'+str(batch)]=[digest,len(raw),len(doc.xpath('//main//article'))]
for j,loc in enumerate(['','/fr']):
    for i,section in enumerate(['notes','scope','work','lights']):
        for cat,count in enumerate([[11,38,8,8,6,3],[27],[0],[0]][i]):
            for batch in range(1+int(count>24)):
                render(str(2*i+2+j)+'-'+str(cat),loc+'/'+section,cat,batch,count)
(out/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')))
print(len(manifest),'snapshots')
