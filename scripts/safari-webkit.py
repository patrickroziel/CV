from playwright.sync_api import sync_playwright
import sys
from urllib.parse import urlparse
assert sys.argv[1] in ("patrickroziel.com","patrickroziel-safari-lab.patrickroziel.workers.dev")
with sync_playwright() as p:
 with p.webkit.launch() as browser:
  page=browser.new_page(**p.devices["iPhone 13"],service_workers="block")
  errors=[]; codes=[]
  page.on("pageerror",lambda e: errors.append(str(e)[:45]))
  page.on("response",lambda r: codes.append(r.status) if "_rsc=" in r.url else None)
  r=page.goto("https://"+sys.argv[1]+"/",wait_until="domcontentloaded")
  page.wait_for_timeout(14500)
  print(r.status,codes,page.evaluate("""()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('_rsc=')).reduce((n,r)=>n+r.encodedBodySize,0)"""),errors,flush=True)
  page.locator('a[href="/scope"]').first.click(timeout=10000)
  page.wait_for_url("**/scope",timeout=17000)
  page.wait_for_timeout(1400)
  print("Scope",page.evaluate("()=>[document.body.innerText.length,document.documentElement.scrollWidth-innerWidth]"),errors,flush=True)
