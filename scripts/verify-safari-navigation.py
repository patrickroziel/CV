from playwright.sync_api import sync_playwright
import os
base="https://patrickroziel-safari-lab.patrickroziel.workers.dev"
with sync_playwright() as p:
 for width in [int(os.environ['WIDTH'])]:
  with p.webkit.launch() as browser:
   opts={**p.devices["iPhone 13"]} if width==390 else {"viewport":{"width":width,"height":920},"has_touch":width==768,"is_mobile":width==768}
   page=browser.new_page(**opts,service_workers="block",ignore_https_errors=os.getenv("TEST_PROXY_ONLY")=="1")
   errors=[]; codes=[]
   page.on("pageerror",lambda e: errors.append((type(e).__name__,str(e).split("?")[0][-60:])))
   page.on("response",lambda r: codes.append(r.status) if "_rsc=" in r.url else None)
   page.on("request",lambda req:errors.append("unexpected origin") if req.url.startswith(("https://patrickroziel.com/","https://www.patrickroziel.com/")) else None)
   for path in ["/","/fr/notes","/fr/lights","/work","/scope"]+(['/pl/notes/rozdzial-1-z-czym-zaczynamy-zycie','/notes/salt-between-protection-balance-and-sterility?lang=es'] if width==390 else []):
    r=page.goto(base+path,wait_until="domcontentloaded",timeout=45000)
    page.wait_for_load_state("networkidle",timeout=50000)
    page.wait_for_timeout(1200)
    state=page.evaluate("""()=>[document.documentElement.lang,document.body.innerText.length,document.documentElement.scrollWidth-innerWidth,Array.from(document.images).filter(i=>i.complete&&!i.naturalWidth&&i.getBoundingClientRect().top<innerHeight).length]""")
    print(width,path,r.status,state,errors,flush=True)
    assert r.status==200 and state[1]>100 and state[2]<=0 and state[3]==0
    if path=="/":
     page.locator('a[href="/scope"]:visible').first.click(timeout=45000)
     page.wait_for_url("**/scope",timeout=30000)
     page.wait_for_load_state("networkidle",timeout=45000)
     page.go_back(wait_until="domcontentloaded")
     page.wait_for_load_state("networkidle",timeout=50000)
     assert page.url==base+"/"
   print("prefetch",width,len(codes),set(codes),flush=True)
   assert not errors and all(code==204 for code in codes)
