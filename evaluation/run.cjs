// Run against a local static build. The browser receives only the app and PDFs.
const {chromium} = require("playwright")
const fs = require("node:fs")
const path = require("node:path")
const assert = require("node:assert/strict")
const {createHash} = require("node:crypto")

const dist = path.resolve(process.argv[2] || path.join(__dirname, "../ui/dist"))
const directory = path.join(__dirname, "pdfs")
const files = fs.readdirSync(directory).filter(n => /^LF-E\d\d\.pdf$/.test(n)).sort()
const sha = data => createHash("sha256").update(data).digest("hex")
const types = {".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript",
  ".css":"text/css", ".svg":"image/svg+xml", ".woff2":"font/woff2",
  ".json":"application/json", ".pdf":"application/pdf"}

async function run() {
  assert.equal(files.length, 20)
  const browser = await chromium.launch({channel:"chrome"})
  try {
    const page = await browser.newPage({locale:"pt-BR"})
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    page.setDefaultTimeout(15000)
    // No live server, network calls or persistent user profile.
    await page.route("**/*", route => {
      const url = new URL(route.request().url())
      if (url.origin !== "http://127.0.0.1") return route.abort()
      const file = path.resolve(dist, url.pathname.slice(1) || "index.html")
      if (!file.startsWith(dist + path.sep) || !fs.existsSync(file)) return route.abort()
      return route.fulfill({path:file, contentType:types[path.extname(file)]})
    })
    await page.goto("http://127.0.0.1/")
    const input = page.locator('input[type="file"]')
    const click = name => page.getByRole("button",{name,exact:true}).click()
    await input.waitFor({state:"attached"})
    const times = {}
    for (const file of [...files,files[0]]) {
      const start = performance.now()
      await input.setInputFiles(path.join(directory,file))
      await page.locator(".source").filter({hasText:file}).waitFor()
      const ms = Math.round(performance.now()-start)
      if (Object.hasOwn(times,file)) await page.getByText(/PDF já recebido/).waitFor()
      else times[file] = ms
      await click("Fila")
    }
    const download = page.waitForEvent("download")
    await click("Exportar JSON")
    const rows = JSON.parse(fs.readFileSync(await (await download).path(),"utf8")).filter(c => c.source)
    assert.deepEqual(rows.map(r=>r.source.name).sort(),files)
    for (const row of rows) {
      assert.equal(row.source.sha256, sha(fs.readFileSync(path.join(directory,row.source.name))))
      assert.equal(row.review,null)
      assert.deepEqual(row.history,[])
    }
    assert.deepEqual(errors,[])
    const result = {chrome:browser.version(), indexSha256:sha(fs.readFileSync(path.join(dist,"index.html"))),
      repeat:files[0], timesMs:times, rows}
    fs.writeFileSync(path.join(__dirname,"observed.json"), JSON.stringify(result,null,2)+"\n")
    console.log(rows.length, "PDFs, repeated import deduplicated, Chrome", result.chrome)
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode=1 })
