"""Private offline adapter for editorial_card_input. Never sends a release.
Input JSON: manifest, bundle (gzip base64), cover (base64 when required).
Output: four editorial_stage_card argument objects. Never log payloads.
"""
import base64, gzip, hashlib, html, json, sys
from playwright.sync_api import sync_playwright
def generate(data):
    manifest=data["manifest"]
    js=gzip.decompress(base64.b64decode(data["bundle"],validate=True))
    digest=base64.b64encode(hashlib.sha256(js).digest()).decode()
    if digest!="mV+XO8CSfKLIF2vEtLpVomjDY8VdG8r6gXoihWiQ/FA=":
        raise ValueError("renderer_integrity")
    cover=base64.b64decode(data.get("cover",""),validate=True)
    if bool(cover)!=manifest["cover"]:
        raise ValueError("cover_required")
    doc=('<meta charset="utf-8"><p id="status"></p><textarea id="editions">'+
         html.escape(json.dumps(manifest))+'</textarea><form id="cards"><input name="action" value="release"><button disabled>OK</button></form><script src="/studio-cards.js"></script>')
    origin="https://offline.invalid"
    with sync_playwright() as pw:
        browser=pw.webkit.launch()
        page=browser.new_page(service_workers="block")
        def respond(route):
            url=route.request.url
            if url.startswith("blob:https://offline.invalid/"):return route.continue_()
            if route.request.method!="GET":return route.abort()
            if url==origin+"/studio":return route.fulfill(content_type="text/html",body=doc)
            if url==origin+"/studio-cards.js":return route.fulfill(content_type="application/javascript",body=js)
            if url==origin+"/studio?id="+manifest["id"]+"&cover=1" and cover:
                return route.fulfill(content_type="image/png" if cover.startswith(b"\x89PNG") else "image/jpeg",body=cover)
            return route.abort()
        page.route("**/*",respond)
        page.add_init_script("""window.sendStudioRelease=async f=>{
          const entries=await Promise.all(['fr','en','pl','es'].map(async l=>{
            const file=f.get('card_'+l);
            const bytes=new Uint8Array(await file.arrayBuffer());
            let s='';for(const b of bytes)s+=String.fromCharCode(b);
            return [l,btoa(s)];
          })); window.cardsReady=Object.fromEntries(entries);
        }""")
        page.goto(origin+"/studio")
        page.wait_for_function("!document.querySelector('button').disabled || document.querySelector('#status').textContent.includes('incomplète')")
        if page.locator("button").is_disabled(): raise ValueError("card_render_failed")
        page.locator("button:enabled").click()
        page.wait_for_function("!!window.cardsReady")
        cards=page.evaluate("window.cardsReady")
        browser.close()
    return [dict(id=manifest["id"],revision=manifest["revision"],lang=k,jpeg=v) for k,v in cards.items()]
if __name__=="__main__":
    json.dump(generate(json.load(sys.stdin)),sys.stdout)
