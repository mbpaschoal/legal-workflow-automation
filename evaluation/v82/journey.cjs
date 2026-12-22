// Only tracked, synthetic PDFs. Block requests outside the demonstration origin.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { chromium, webkit } = require("playwright")
const gold = require("../stress/gold.json")
const url = new URL(process.argv[2])
assert.ok(url.hostname === "127.0.0.1" || url.origin === "https://mbpaschoal.github.io")
const en = process.argv[3] === "webkit"

async function run() {
  const browser = await (en ? webkit.launch() : chromium.launch({channel:"chrome"}))
  try {
    const page = await browser.newPage({ viewport:{width:en ? 320 : 1380,height:920}, serviceWorkers:"block" })
    const issues = []
    page.setDefaultTimeout(12000)
    page.on("pageerror", err => issues.push(err.name))
    await page.route("**/*", route => {
      const req = route.request()
      if (req.method() === "GET" && new URL(req.url()).origin === url.origin) return route.continue()
      issues.push(req.method())
      return route.abort()
    })
    await page.goto(url.href)
    if (en) await page.locator(".language").press("Enter")
    const button = name => page.getByRole("button",{name,exact:true})
    const input = page.locator('input[type="file"]')
    for (const {id} of [...gold, gold[26]]) {
      const name = id+".pdf"
      await input.setInputFiles(path.join(__dirname,"../stress/pdfs",name))
      await page.locator(".source").filter({hasText:name}).waitFor()
      if (!["ST-27","ST-33"].includes(id)) continue
      const corrected = id === "ST-33"
      const alert = corrected ? /Valor retificado|Corrected amount/ : /Valor lido por extenso|Amount read from words/
      await page.getByRole("alert").filter({hasText:alert}).first().waitFor()
      if (corrected) {
        assert.match(await page.locator(".excerpt").allTextContents().then(a=>a.join(" ")), /Valor anterior|Previous amount/)
      }
      const approve = button(en ? "Approve" : "Aprovar")
      assert.ok(await approve.isDisabled())
      const checkbox = page.locator(".verification input")
      await checkbox.press("Space")
      assert.ok(await approve.isEnabled())
      await checkbox.press("Space")
      assert.ok(await approve.isDisabled())
      assert.ok(await page.evaluate(()=>document.body.scrollWidth <= window.innerWidth+2))
      if (process.argv[4]) await page.screenshot({path:path.join(process.argv[4],id+(en?"-en":"-pt")+".png"),fullPage:true})
    }
    const [download] = await Promise.all([page.waitForEvent("download"),button(en?"Export JSON":"Exportar JSON").click()])
    const rows = JSON.parse(fs.readFileSync(await download.path(),"utf8")).filter(r=>r.source)
    assert.equal(rows.length,36)
    for (const {id,cents,priority,pages} of gold) {
      const row = rows.find(r=>r.source.name===id+".pdf")
      assert.deepEqual([row.reader,row.cents,row.priority,row.source.pages],["pdf:v8.2",cents,priority,pages],id)
      if (id === "ST-27" || id === "ST-33") {
        assert.ok(row.needsReview)
        assert.equal(row.confidence,"limited")
        const facts = row.evidence.filter(f=>f.cents!==undefined)
        assert.deepEqual(facts.map(f=>[f.page,f.cents,f.kind,f.check]),id==="ST-27"
          ? [[1,800000,"amount","written"]]
          : [[1,800000,"superseded",undefined],[2,1800000,"amount","correction"]])
      }
    }
    // An open correction must not relabel an unrelated record or a closed PDF.
    const history = async () => page.locator("nav button").nth(4).press("Enter")
    const label = en ? "Corrected amount" : "Valor retificado"
    const neutral = en ? "Analyzed amount" : "Valor da análise"
    for (const id of ["ST-27","ST-33"]) {
      if (id === "ST-33") await input.setInputFiles(path.join(__dirname,"../stress/pdfs",id+".pdf"))
      await page.locator(".source").filter({hasText:id+".pdf"}).waitFor()
      await button(en?"Refer for review":"Encaminhar para análise").press("Enter")
    }
    await history()
    const records = page.locator(".record p")
    for (let i=0;i<2;i++) {
      const labels = await records.allTextContents()
      assert.equal(labels.length,2)
      assert.ok(labels.some(t=>t.startsWith(label) && /18[.,]000/.test(t)))
      assert.ok(labels.some(t=>t.startsWith(neutral) && !/18[.,]000/.test(t)))
      await page.locator(".record").filter({hasText:neutral}).getByRole("button").first().press("Enter")
      await history()
    }
    await page.reload()
    await page.locator(".language").waitFor()
    if ((await page.locator(".language").innerText()).trim() === (en?"EN":"PT"))
      await page.locator(".language").press("Enter")
    await history()
    assert.deepEqual((await records.allTextContents()).map(t=>t.split(" · ")[0]),[neutral,neutral])
    assert.deepEqual(issues,[])
    console.log(en?"WebKit EN 320":"Chrome PT 1380","36/36 + duplicate, review, export and network OK")
  } finally { await browser.close() }
}
run().catch(error=>{console.error(error);process.exitCode=1})
