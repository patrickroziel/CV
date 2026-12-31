"""Offline WebKit + real Studio form, renderer, CSP, JPEG checks and revocation.
Run from the repo root with Python Playwright, Node and the pinned Studio bundle.
No login or writes outside a temporary test directory.
"""
import base64, json, os, subprocess, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

bundle = Path(sys.argv[1] if len(sys.argv)>1 else "studio-cards.js").resolve()
fixture = r"""
import {studioCards} from './workers/owner/cards.mjs';
const titles={fr:"L'été <bleu>",en:"Summer",pl:"Żółć i lato",es:"Un día de verano"};
const versions=Object.fromEntries(Object.keys(titles).map(l=>[l,{title:titles[l],ref:l}]));
const read=l=>({value:{title:titles[l],subtitle:"Patrick Roziel",category:"Livre"}});
const encode=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const out=await studioCards({section:"notes",versions,revision:7,cover:process.argv[1]!=="plain"},
 "demo","synthetic",{read},(html,headers)=>({html,headers}),encode);
console.log(JSON.stringify(out));
"""
# A tiny PNG for a local cover. Never replace a failed cover by a generic image.
png=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")
origin="https://test.invalid"
with tempfile.TemporaryDirectory() as out, sync_playwright() as pw:
    browser=pw.webkit.launch()
    for case in ["plain","cover","missing"]:
        data=json.loads(subprocess.check_output(["node","--input-type=module","-e",fixture,case]))
        page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True)
        def handle(r):
            url=r.request.url
            if url.startswith("blob:"):
                return r.continue_()
            if r.request.method!="GET":
                return r.abort()
            if url==origin+"/studio-cards.js":
                return r.fulfill(path=bundle,content_type="application/javascript")
            if url==origin+"/studio?id=demo&cover=1" and case=="cover":
                return r.fulfill(body=png,content_type="image/png")
            if url==origin+"/studio?id=demo":
                return r.fulfill(body='<meta charset=utf-8>'+data["html"],headers=data["headers"],content_type="text/html")
            return r.fulfill(status=404)
        page.route("**/*",handle)
        # Observe the actual form and browser-generated files without a network POST.
        page.add_init_script("""window.fetch=async (url,{body})=>{
          window.captured=await Promise.all([...body].map(async ([name,v])=>{
            if(typeof v==='string')return [name,v];
            return [name,await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(v)})]
          }));throw Error("offline");
        }""")
        page.goto(origin+"/studio?id=demo")
        expect(page.locator("#status")).to_contain_text("bloquée" if case=="missing" else "Vérifiez les quatre",timeout=12000)
        if case=="missing":
            assert page.locator("button").is_disabled() and page.locator("img").count()==0
        else:
            assert page.evaluate("[...document.images].map(i=>[i.naturalWidth,i.naturalHeight])")==[[1200,630]]*4
            page.locator("button").click()
            expect(page.locator("#status")).to_contain_text("Réponse non confirmée")
            form=dict(page.evaluate("window.captured"))
            assert form["csrf"]=="synthetic" and form["revision"]=="7" and form["action"]=="publish"
            for i,lang in enumerate(["fr","en","pl","es"]):
                mime,b64=form["card_"+lang].split(",")
                assert mime=="data:image/jpeg;base64"
                path=Path(out)/f"card{i}.jpg"
                raw=base64.b64decode(b64)
                if case=="cover":assert path.read_bytes()!=raw
                path.write_bytes(raw)
            assert len({p.read_bytes() for p in Path(out).glob("*.jpg")})==4
        print("WebKit",browser.version,case,"OK")
        page.close()
    browser.close()
    subprocess.run(["node","workers/owner/delivery.test.mjs"],env={**os.environ,"CARD_TEST_DIR":out},check=True)
