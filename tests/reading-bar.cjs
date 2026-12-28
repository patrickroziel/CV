// Run with Playwright available: ENGINE=webkit node tests/reading-bar.cjs URL
const assert = require("node:assert/strict");
async function checkReader(page) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const headings = page.locator("article [data-section-number]");
  const count = await headings.count();
  assert.ok(count);
  for (let i=0; i<count; i++) {
    const h = headings.nth(i);
    await h.evaluate(el => window.scrollBy({top:el.getBoundingClientRect().top-230,behavior:"instant"}));
    // Nested headings belong to the preceding numbered navigation entry.
    const id = await h.evaluate(el => {
      const links = new Set([...document.querySelectorAll("article .article-section-nav a")].map(a => a.hash));
      const headings = [...el.closest("article").querySelectorAll("[data-section-number]")];
      return headings.slice(0, headings.indexOf(el)+1).reverse().find(h => links.has("#"+h.id))?.id;
    });
    assert.ok(id);
    const active = page.locator('.reading-title a[aria-current][href="#'+id+'"]');
    await active.waitFor({timeout:4000});
    assert.ok(await active.evaluate(a => {
      const n = a.closest("nav").getBoundingClientRect();
      const b = a.querySelector(".section-badge").getBoundingClientRect();
      return b.left >= n.left-1 && b.right <= n.right+1;
    }), id);
  }
  for(const width of [320,375,390,430,768,820,834,1024,1180,1194,1366,1440,1920]){
    for(const height of [Math.round(width*1.4),Math.round(width*0.7)]){
      await page.setViewportSize({width,height});
      const bad = await page.evaluate(()=>{
        const bar = document.querySelector(".reading-title").cloneNode(true);
        document.body.append(bar);
        try {
          const label = bar.querySelector(".section-label");
          const nav = bar.querySelector("nav");
          for (const value of ["Test", "Titre très long ".repeat(30), "W".repeat(250)]) {
            label.textContent = value;
            const line = parseFloat(getComputedStyle(label).lineHeight);
            if (label.clientWidth < 35 || label.scrollHeight > Math.max(26,line+2)
              || nav.offsetHeight > 65 || bar.offsetHeight > 165
              || bar.getBoundingClientRect().right > innerWidth+1) return value.slice(0,12);
          }
          return null;
        } finally {bar.remove()}
      });
      assert.equal(bad,null,width+"x"+height+" "+bad);
    }
  }
  assert.deepEqual(errors.filter(e=>e.includes("ResizeObserver")),[]);
  return count;
}
module.exports = checkReader;
if (require.main === module) (async()=>{
  const browser = await require("playwright")[process.env.ENGINE || "webkit"].launch();
  try {
    const page = await browser.newPage({viewport:{width:820,height:1180}});
    await page.goto(process.argv[2],{waitUntil:"domcontentloaded"});
    await page.waitForSelector("article [data-section-number]");
    console.log(await checkReader(page),"sections passed");
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
