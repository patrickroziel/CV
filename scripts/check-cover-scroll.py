"""Read-only mobile regression for the isolated Worker. Run with a Playwright browser."""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--browser", choices=["webkit", "chromium"], default="webkit")
args = parser.parse_args()
base = "https://patrickroziel-safari-lab.patrickroziel.workers.dev"
with sync_playwright() as pw:
    browser = getattr(pw, args.browser).launch()
    page = browser.new_page(viewport={"width":390, "height":844}, is_mobile=True, has_touch=True)
    page.add_init_script("""(() => {
      const play=HTMLMediaElement.prototype.play;
      window.attempts=0;
      HTMLMediaElement.prototype.play=function(){
        if(!this.matches('.cover-motion-video'))return play.call(this);
        if(++window.attempts>50)return new Promise(()=>{});
        return Promise.reject(new DOMException("Test","NotAllowedError"));
      };
    })()""")
    page.goto(base+"/fr/notes", wait_until="domcontentloaded")
    page.wait_for_selector("article")
    for pos in ["document.body.scrollHeight"]*4+["0"]:
        page.evaluate("window.scrollTo(0,"+pos+")")
        page.wait_for_timeout(650)
        page.wait_for_function("""() => [...document.querySelectorAll('article img.object-cover')].every(img=>{
            const b=img.getBoundingClientRect();
            return b.bottom<=0 || b.top>=innerHeight || img.naturalWidth>0;
        })""", timeout=12000)
        assert page.evaluate("window.attempts") <= 50
    attempts=page.evaluate("window.attempts")
    assert attempts>0, "Inconclusive: no cover video attempted playback"
    assert page.locator("article").count()>5
    page.locator('header a[href="/fr/scope"]').first.click()
    page.wait_for_url(base+"/fr/scope")
    page.wait_for_selector("main article")
    print("Scope displayed after refused autoplay attempts:",attempts)
    browser.close()
