// Adapted from ../v94/read.cjs for the same synthetic PDF workflow.
// Clock reference: W3C User Timing, CRD of 11 March 2026.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")

const [folder, baselinePort, candidatePort, engine = "webkit"] = process.argv.slice(2)
const files = ["15.pdf", "20.pdf", "23.pdf", "01.pdf"]
const timeout = 40000

async function read(page, timeout) {
  await page.locator("button[data-ocr-open]").click()
  const dialog = page.locator("dialog")
  assert.match(await dialog.locator(".close-preview").innerText(), /Página 1$/)
  const button = dialog.locator("[data-ocr-run]")
  await button.click({trial: true})

  // Capture the actual click and the terminal DOM update in the same clock.
  await button.evaluate((element, timeout) => {
    const dialog = element.closest("dialog")
    const status = dialog.querySelector("[role=status]")
    let start
    const recordClick = () => { start = performance.now() }
    element.addEventListener("click", recordClick, {capture: true, once: true})

    window.ocrTiming = new Promise(resolve => {
      function finish(result) {
        observer.disconnect()
        clearTimeout(timer)
        element.removeEventListener("click", recordClick, true)
        resolve(result)
      }
      const observer = new MutationObserver(() => {
        if (start === undefined) return
        const end = performance.now()
        const comparison = status.querySelector("[data-comparison]")?.getAttribute("data-comparison")
        if (comparison) return finish({ms: end - start, outcome: "done", comparison})
        const message = status.textContent.trim()
        if (message.startsWith("Nenhum texto")) finish({ms: end - start, outcome: "empty"})
        if (message.startsWith("Falha ao")) finish({ms: end - start, outcome: "failed"})
      })
      observer.observe(status, {childList: true, characterData: true, subtree: true})
      const timer = setTimeout(() => finish({outcome: "timeout"}), timeout)
    })
  }, timeout)

  await button.click()
  const result = await page.evaluate(() => window.ocrTiming)
  assert.notEqual(result.outcome, "timeout", "OCR did not reach a terminal state")
  await dialog.locator(".close-preview").click()
  await dialog.waitFor({state: "hidden"})
  return result
}

async function measure(browser, version, origin, file) {
  // The two OCR attempts use independent workers in one loaded app page.
  const context = await browser.newContext({serviceWorkers: "block", locale: "pt-BR"})
  try {
    const errors = []
    let resourceGets = 0
    await context.route("**/*", route => {
      const request = route.request()
      const url = new URL(request.url())
      if (url.origin !== origin || request.method() !== "GET" || url.search || /\.pdf$/i.test(url.pathname)) {
        errors.push("Unexpected request")
        return route.abort()
      }
      if (/\/ocr-v1\/(tesseract-core-fallback\.wasm|por\.traineddata)$/.test(url.pathname)) resourceGets++
      return route.continue()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(timeout)
    page.on("pageerror", () => errors.push("Browser page error"))
    await page.goto(origin)
    await page.locator(".welcome").waitFor()
    await page.locator("input[type=file]").first().setInputFiles(path.join(folder, file))

    assert.equal(resourceGets, 0, "OCR resources requested before the first read")
    const first = await read(page, timeout)
    const firstGets = resourceGets
    const repeat = await read(page, timeout)
    assert.deepEqual(errors, [])
    if (first.outcome !== "failed") assert.equal(firstGets, 2, "First read must fetch the WASM and model")
    if (first.outcome !== "failed") assert.equal(resourceGets, firstGets, "Repeat must use the in-page resource cache")
    return {
      version, file,
      first: {...first, resourceGets: firstGets},
      repeat: {...repeat, resourceGets: resourceGets - firstGets}
    }
  } finally {
    await context.close()
  }
}

async function run() {
  assert.ok(folder && baselinePort && candidatePort, "Usage: timing.cjs FOLDER V97_PORT V98_PORT [webkit|chromium]")
  assert.ok(["chromium", "webkit"].includes(engine), "Unsupported browser engine")
  for (const port of [baselinePort, candidatePort]) {
    assert.match(port, /^\d{1,5}$/)
    assert.ok(Number(port) > 0 && Number(port) <= 65535, "Invalid loopback port")
  }
  assert.notEqual(Number(baselinePort), Number(candidatePort), "Use two distinct loopback builds")
  for (const file of files) assert.ok(fs.statSync(path.join(folder, file)).isFile(), "Expected a synthetic PDF")

  const origins = {
    v97: new URL("http://127.0.0.1:" + baselinePort).origin,
    v98: new URL("http://127.0.0.1:" + candidatePort).origin,
  }
  const { chromium, webkit } = require("playwright")
  const browser = await { chromium, webkit }[engine].launch()
  try {
    const samples = []
    for (const [index, file] of files.entries()) {
      const order = index % 2 === 0 ? ["v97", "v98"] : ["v98", "v97"]
      for (const version of order) samples.push(await measure(browser, version, origins[version], file))
    }
    console.log(JSON.stringify({engine, browserVersion: browser.version(), samples}))
  } finally {
    await browser.close()
  }
}

run().catch(error => {
  console.error(error)
  process.exitCode = 1
})
