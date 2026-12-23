// Adapted from ../v101/manual.cjs. Use the synthetic PDF from ../v100/scanner.py.
// Tesseract crop margins: https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html
// OCR-D region ground truth and NFC: https://ocr-d.de/en/spec/ocrd_eval
const assert = require("node:assert/strict")
const { chromium, webkit } = require("playwright")

const [url, file] = process.argv.slice(2)
assert.ok(url && file, "Usage: node region.cjs BUILT_APP_URL SYNTHETIC_SCANNER_PDF")
const target = new URL(url)
assert.ok((target.protocol === "http:" && target.hostname === "127.0.0.1") ||
  target.href === "https://mbpaschoal.github.io/legal-workflow-automation/")
assert.ok(target.pathname.endsWith("/") && !target.search && !target.hash)
const asset = /^(?:index\.html|(?:mark|wave|ribbon)\.svg|favicon\.ico|api\/cases\.json|assets\/[\w.-]+\.(?:css|[cm]?js|svg|woff2?|wasm)|pdfjs\/jbig2\.wasm|ocr-v1\/(?:tesseract-core-fallback\.wasm|por\.traineddata))?$/

// The second image line is "Valor de R$ 22.000,00". The title and date are outside it.
const crop = { x: 6, y: 25, width: 72, height: 6 }
const fields = Object.keys(crop)

async function storageSnapshot(context, page) {
  return {
    state: await context.storageState({ indexedDB: true }),
    session: await page.evaluate(() => Object.entries(sessionStorage).sort()),
    caches: await page.evaluate(async () => (await caches.keys()).sort()),
  }
}

async function check(browser, width, en) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block" })
  const errors = []
  const t = (pt, english) => en ? english : pt
  // Hold the cold OCR assets during both cancellations so the test cannot race a fast run.
  let release
  let holdOcr = true
  const gate = new Promise(resolve => { release = resolve })
  try {
    await context.route("**/*", async route => {
      const request = route.request()
      const destination = new URL(request.url())
      const path = destination.pathname.startsWith(target.pathname) ?
        destination.pathname.slice(target.pathname.length) : null
      if (request.method() !== "GET" || request.postData() !== null || destination.origin !== target.origin ||
          destination.search || (destination.protocol!=="blob:" && (path === null || !asset.test(path)))) {
        errors.push("unexpected HTTP request")
        return route.abort()
      }
      if (holdOcr && path.startsWith("ocr-v1/")) {
        await gate
        // The UI has already canceled these fetches. Some engines remove the route immediately.
        return route.abort().catch(() => {})
      }
      return route.continue()
    })
    await context.routeWebSocket("**/*", socket => {
      errors.push("unexpected WebSocket")
      return socket.close()
    })

    const page = await context.newPage()
    page.on("pageerror", () => errors.push("page error"))
    await page.goto(url)
    await page.locator(".welcome").waitFor()
    if (en) await page.locator(".language").press("Enter")
    await page.locator("input[type=file]").first().setInputFiles(file)
    const open = page.locator("[data-ocr-open]")
    await open.waitFor()
    assert.equal(await open.count(), 1)
    assert.match(await open.innerText(), t(/Página 1$/, /Page 1$/))

    const decision = page.locator(".decision dl")
    const approve = page.locator(".decision").getByRole("button", {
      name: t("Aprovar", "Approve"), exact: true, includeHidden: true,
    })
    assert.ok(await approve.isDisabled())
    const decisionBefore = await decision.innerText()
    const storageBefore = await storageSnapshot(context, page)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

    const dialog = page.locator("dialog.preview")
    const toggle = dialog.locator("[data-region-toggle]")
    const panel = dialog.locator("[data-region-mode]")
    const select = dialog.locator("[data-region-selectable]")
    const selection = dialog.locator("[data-region-selection]")
    const run = dialog.locator("[data-region-read]")
    const result = dialog.locator("[data-region-result]")
    const cancel = panel.getByRole("button", {
      name: t("Cancelar leitura do recorte", "Cancel crop reading"), exact: true,
    })
    const input = field => dialog.locator(`[data-region-field="${field}"]`)
    const status = panel.getByRole("status")

    async function fillArea(area) {
      for (const field of fields) await input(field).fill(String(area[field]))
    }

    async function startFreshCrop() {
      await toggle.press("Enter")
      await panel.waitFor()
      assert.equal(await toggle.getAttribute("aria-expanded"), "true")
      assert.equal(await toggle.innerText(), t("Fechar recorte", "Close crop"))
      for (const field of fields) assert.equal(await input(field).inputValue(), "")
      assert.equal(await status.innerText(), t("Nenhuma área selecionada.", "No area selected."))
      assert.equal(await selection.count(), 0)
      assert.equal(await result.count(), 0)
      assert.ok(await run.isDisabled())
    }

    async function verifyReading() {
      await result.waitFor({ timeout: 35_000 })
      const text = (await result.innerText()).normalize("NFC").trim()
      assert.match(text, /valor|22[.,\s]*0{2,}/i, "The crop must contain the synthetic amount line")
      assert.doesNotMatch(text, /documento|conferir|02\/03\/2025/i, "Text outside the crop must stay out")
      assert.equal(await result.getAttribute("lang"), "pt-BR")
      assert.equal(await result.getAttribute("aria-label"),
        t("Texto reconhecido no recorte", "Recognized text in the crop"))
      assert.equal(await result.locator("*").count(), 0, "Render the OCR string as literal text")
      assert.ok(await panel.getByRole("heading", {
        name: t("Leitura do recorte · Página 1", "Crop reading · Page 1"),
        exact: true,
      }).isVisible())
      assert.equal(await dialog.locator("[data-transcript], [data-second]").count(), 0)
    }

    await open.press("Enter")
    await toggle.waitFor()
    assert.equal(await toggle.innerText(), t("Selecionar recorte para OCR", "Select area for OCR"))
    await startFreshCrop()

    await fillArea({ ...crop, x: 90 })
    assert.ok(await run.isDisabled())
    assert.match(await status.innerText(), t(/dentro da página/, /within the page/))
    assert.equal(await selection.count(), 0)
    await fillArea({ ...crop, height: 0.1 })
    assert.ok(await run.isDisabled())
    assert.equal(await result.count(), 0)

    await fillArea(crop)
    await run.press("Enter")
    await cancel.waitFor()
    await cancel.press("Enter")
    await status.getByText(t("Leitura do recorte cancelada.", "Crop reading canceled.")).waitFor()
    assert.ok(await run.isEnabled())
    assert.equal(await result.count(), 0)

    await run.press("Enter")
    await cancel.waitFor()
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached" })
    assert.ok(await dialog.isVisible())
    assert.equal(await toggle.getAttribute("aria-expanded"), "false")
    assert.ok(await toggle.evaluate(element => element === document.activeElement))
    assert.equal(await result.count(), 0)
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })

    holdOcr = false
    release()
    await open.press("Enter")
    await toggle.waitFor()
    await startFreshCrop()
    await fillArea(crop)
    await run.press("Enter")
    await verifyReading()
    await input("x").fill("7")
    assert.equal(await result.count(), 0, "Changing the crop discards the previous reading")

    await select.evaluate(element => element.scrollIntoView({ block: "center" }))
    const bounds = await select.boundingBox()
    assert.ok(bounds)
    const point = (x, y) => [bounds.x + bounds.width * x / 100, bounds.y + bounds.height * y / 100]
    await page.mouse.move(...point(crop.x + crop.width, crop.y + crop.height))
    await page.mouse.down()
    await page.mouse.move(...point(crop.x, crop.y), { steps: 8 })
    await page.mouse.up()
    await selection.waitFor()
    for (const field of fields) {
      const actual = Number(await input(field).inputValue())
      assert.ok(Math.abs(actual - crop[field]) <= 1, `Unexpected ${field} from pointer drag: ${actual}`)
    }
    await run.click()
    await verifyReading()
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached" })
    await startFreshCrop()
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached" })
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })

    assert.ok(await approve.isDisabled())
    assert.equal(await decision.innerText(), decisionBefore)
    assert.equal(await open.count(), 1)
    assert.deepEqual(await storageSnapshot(context, page), storageBefore, "OCR must not write browser storage")
    assert.deepEqual(errors, [])
  } finally {
    release()
    await context.close()
  }
}

async function main() {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      for (const width of [375, 1280]) {
        for (const en of [false, true]) {
          const label = `${engine.name()} ${width} ${en ? "EN" : "PT"}`
          try {
            await check(browser, width, en)
          } catch (cause) {
            throw new Error(label, { cause })
          }
          console.log("OK", label)
        }
      }
    } finally {
      await browser.close()
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
