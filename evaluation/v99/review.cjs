// Only run against a controlled demo, using the synthetic v9.8 audit PDFs.
const { chromium, webkit } = require("playwright")
const assert = require("node:assert/strict")
const path = require("node:path")
const [url, folder, screenshots, extra] = process.argv.slice(2)
const target = new URL(url)
assert.ok(target.hostname === "127.0.0.1" ||
  target.href === "https://mbpaschoal.github.io/legal-workflow-automation/")

async function review(engine, width, en) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage({viewport:{width,height:880}, serviceWorkers:"block"})
    const errors = []
    page.on("pageerror", e => errors.push(e.message))
    await page.route("**/*", route => {
      const req = route.request(), dest = new URL(req.url())
      if (req.method() !== "GET" || dest.origin !== target.origin || dest.search ||
          dest.pathname.endsWith(".pdf")) {
        errors.push(req.method())
        return route.abort()
      }
      return route.continue()
    })
    const cases = ["07","09","11","30","34","35"]
    if (extra) cases.push("b22","c21","e13","e22","f24")
    for (const id of cases) {
      await page.goto(url)
      await page.locator(".welcome").waitFor()
      if (en) await page.locator(".language").press("Enter")
      await page.locator("input[type=file]").first().setInputFiles(id.length===2 ? path.join(folder,id+".pdf") :
        path.join(extra,id[0],id.slice(1)+".pdf"))
      await page.locator("button[data-ocr-open]").press("Enter")
      await page.locator("[data-ocr-run]:enabled").press("Enter")
      const first = await page.locator("[data-transcript]").innerText({timeout:40000})
      const comparison = page.locator("[data-second]")
      const text = await comparison.count() ? await comparison.innerText() : first
      assert.ok(await page.getByRole("button",{name:en?"Approve":"Aprovar",exact:true,includeHidden:true}).isDisabled())
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if (id==="07") assert.match(text,/30\/09\/2007/)
      if (id==="09") assert.match(text,/R\$ 68\.820,41/)
      if (id==="11") {
        assert.match(text,/A vistoria não aprovou a limpeza/i)
        assert.match(text,/R\$ 4\.071,97/)
      }
      if (id==="30") {
        assert.match(text,/A fábrica não confirmou o adicional/i)
        assert.match(text,/R\$ 51,073,48/)
      }
      if (id==="35") assert.match(text,/R\$ 24\.709,30/)
      if (id==="e13") assert.ok(await page.locator('[data-check="polarity"]').isVisible())
      if (id==="c21") assert.match(text,/A vistoria não autorizou o ajuste/i)
      if (id==="b22" || id==="e22" || id==="f24") {
        const kind=id==="b22" ? "amountMismatch" : "dateMismatch"
        assert.ok(await page.locator('[data-check="'+kind+'"]').first().isVisible(),id)
      }
      if (id==="34") {
        assert.match(first,/R\$ 7\.536,43/)
        assert.match(text,/19\/05\/2007/)
        assert.match(text,/R\$ 7\.586,43/)
        const alert = page.locator('[data-check="amountMismatch"]')
        assert.ok((await alert.innerText()).includes(en?"Different amounts":"Valores diferentes"))
        assert.ok(await alert.isVisible())
        await alert.scrollIntoViewIfNeeded()
        if (screenshots) await page.screenshot({path:screenshots+width+".png"})
        if (width<=760) {
          const jump=page.locator("[data-to-source]")
          await jump.press("Enter")
          await page.waitForFunction(()=>document.activeElement.hasAttribute("data-to-text"))
          await page.locator("[data-to-text]").click()
          assert.ok(await jump.evaluate(b=>document.activeElement===b))
        }
      }
      await page.keyboard.press("Escape")
      await page.locator("dialog").waitFor({state:"hidden"})
      assert.equal(await page.locator("[data-transcript]").count(),0)
      assert.deepEqual(errors,[])
      console.log("OK",width,id)
    }
  } finally { await browser.close() }
}
review(chromium,1366,false).then(()=>review(webkit,375,true)).catch(error=>{
  console.error(error)
  process.exitCode=1
})
