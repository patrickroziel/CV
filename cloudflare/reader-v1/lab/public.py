"""Read-only checks on the public site. Never submit reactions or editorial changes."""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    routes = json.loads((Path(__file__).parent / "routes.json").read_text())
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv("CHROME"))
        context = await browser.new_context(viewport={"width":375,"height":812})
        limit = asyncio.Semaphore(3)
        async def verify(path):
            async with limit:
                page = await context.new_page()
                try:
                    response = await page.goto("https://patrickroziel.com"+path,wait_until="domcontentloaded",timeout=60000)
                    assert response.ok, (path,response.status)
                    heads = page.locator("article h2.air-part-title[data-section-number]")
                    await heads.first.wait_for(state="visible")
                    assert await heads.count() == await page.locator(".article-section-nav a").count(), path
                    assert await page.locator(".entry-subtitle").count() == 1, path
                    assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), path
                    print(path,flush=True)
                finally:
                    await page.close()
        await asyncio.gather(*(verify(u) for u,k in routes.items() if len(k)==3))
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
