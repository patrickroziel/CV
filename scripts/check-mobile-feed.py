"""Read-only WebKit regression on the existing preview, never the main host."""
from playwright.sync_api import sync_playwright
base="https://patrickroziel-safari-lab.patrickroziel.workers.dev"
with sync_playwright() as pw:
    browser=pw.webkit.launch()
    page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=3)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(base+"/fr/notes", wait_until="domcontentloaded")
    for section,count in [("notes",11),("notes",38),("scope",27)]:
        if count==38:
            page.locator("nav.notes-mobile-categories button").nth(1).click()
        if section=="scope":
            page.locator("nav.editorial-universe-switch a[href='/fr/scope']").first.click()
            page.wait_for_url(base+"/fr/scope")
        page.wait_for_selector(".air-tag-track[data-clipped]")
        for _ in range(25):
            page.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
            page.wait_for_timeout(500)
            if page.locator("article").count()==count:break
        assert page.locator("article .entry-title").count()==count
        assert page.locator("article[data-distant]").count()>0
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        page.wait_for_timeout(600)
        assert page.locator("article").first.get_attribute("data-distant") is None
        print(section,count,"titles, links and navigation",page.locator("article a[href]").count())
    for section,number in [("notes",25),("scope",26)]:
        page.goto(base+"/fr/"+section+"?v2=1",wait_until="domcontentloaded")
        page.wait_for_function("globalThis.__prPublicationLinks?.size > 0")
        if section=="notes":
            page.locator("nav.notes-mobile-categories button").nth(3).click()
        path="/fr/"+section+"/v2-test-fr-"+str(number)
        page.wait_for_selector('article a[href="'+path+'"]')
        assert page.locator("article .entry-title").first.inner_text().strip()=="Essai de lecture "+str(number)
        assert page.request.get(base+path).status==200
    page.goto(base+"/fr/lights?v2=1",wait_until="domcontentloaded")
    page.wait_for_selector('a[href="/fr/lights/v2-test-fr-27"]')
    assert page.locator("main").inner_text().count("Cette page vérifie la navigation.")==1
    assert not errors,errors[:3]
    browser.close()
