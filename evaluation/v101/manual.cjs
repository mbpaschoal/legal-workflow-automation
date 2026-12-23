// Adapted from ../v100/scanner.cjs. Pass only the synthetic PDF from ../v100/scanner.py.
// OCR-D ground truth and NFC: https://ocr-d.de/en/spec/ocrd_eval
// PDF.js native text and page rendering: https://github.com/mozilla/pdf.js/blob/v6.5.438/src/display/api.js
const assert = require("node:assert/strict")
const { chromium, webkit } = require("playwright")

const [url, file] = process.argv.slice(2)
assert.ok(url && file, "Usage: node manual.cjs URL SYNTHETIC_PDF")
const target = new URL(url)
assert.ok((target.protocol === "http:" && target.hostname === "127.0.0.1") ||
  target.href === "https://mbpaschoal.github.io/legal-workflow-automation/")

async function storageSnapshot(context, page) {
  return {
    state: await context.storageState({ indexedDB: true }),
    session: await page.evaluate(() => Object.entries(sessionStorage).sort()),
    cacheNames: await page.evaluate(async () => (await caches.keys()).sort()),
  }
}

async function check(browser, width, english) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block" })
  const errors = []
  try {
    await context.route("**/*", route => {
      const request = route.request()
      const destination = new URL(request.url())
      if (request.method() !== "GET" || request.postData() !== null || destination.origin !== target.origin ||
          destination.search || /\.pdf$/i.test(destination.pathname)) {
        errors.push("unexpected HTTP request")
        return route.abort()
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
    if (english) await page.locator(".language").press("Enter")
    await page.locator("input[type=file]").first().setInputFiles(file)

    const automatic = page.locator("button[data-ocr-open]")
    await automatic.first().waitFor()
    assert.equal(await automatic.count(), 1, "Only page 1 should qualify for automatic OCR")
    assert.match(await automatic.innerText(), english ? /Page 1$/ : /Página 1$/)

    const approve = page.locator(".decision").getByRole("button", {
      name: english ? "Approve" : "Aprovar", exact: true, includeHidden: true,
    })
    assert.ok(await approve.isDisabled(), "The scanned first page blocks approval")
    const storageBefore = await storageSnapshot(context, page)
    const decisionBefore = await page.locator(".decision dl").innerText()

    const summary = page.getByText(english ? "View original page" : "Abrir página original", { exact: true })
    await summary.click()
    const original = page.locator("details").filter({ has: summary })
    const openPageTwo = original.getByRole("button", { name: "2", exact: true })
    const dialog = page.locator("dialog.preview")
    const manual = dialog.locator("button[data-ocr-manual]")
    const run = dialog.locator("[data-ocr-run]")
    const transcript = dialog.locator("[data-transcript]")
    const pageTwo = english ? /Page 2$/ : /Página 2$/

    await openPageTwo.click()
    await manual.waitFor()
    assert.match(await dialog.locator(".close-preview").innerText(), pageTwo)
    assert.equal(await dialog.locator(".scan-layout").count(), 0)
    assert.equal(await run.count(), 0)
    assert.equal(await transcript.count(), 0)

    await manual.click()
    assert.match(await dialog.locator(".close-preview").innerText(), pageTwo)
    await run.click()
    await transcript.waitFor({ timeout: 35_000 })
    const heading = english ? "Automatic transcript · Page 2" : "Transcrição automática · Página 2"
    assert.ok(await dialog.getByRole("heading", { name: heading, exact: true }).isVisible())
    const text = (await transcript.innerText()).normalize("NFC").replace(/\s+/g, " ")
    assert.match(text, /Texto nativo de controle/i, "The transcript must include the page 2 control")
    assert.ok(text.includes("22.000,00"), "The amount must come through from the page image")
    assert.ok(text.includes("02/03/2025"), "The date must come through from the page image")
    const smooth = dialog.locator("[data-ocr-smooth]")
    await smooth.press("Enter")
    await dialog.getByRole("button", { name: english ? "Cancel" : "Cancelar", exact: true }).press("Enter")
    await smooth.waitFor()
    assert.equal(await dialog.locator("[data-smooth]").count(), 0)
    await smooth.press("Enter")
    const third = dialog.locator("[data-smooth]")
    await third.waitFor({ timeout: 35_000 })
    assert.ok((await third.innerText()).length > 0)
    assert.equal((await transcript.innerText()).normalize("NFC").replace(/\s+/g, " "), text)
    assert.ok(await approve.isDisabled(), "The manual reading must not enable approval")
    assert.deepEqual(await storageSnapshot(context, page), storageBefore, "OCR must not write browser storage")
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))

    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
    assert.ok(await approve.isDisabled())
    assert.equal(await page.locator(".decision dl").innerText(), decisionBefore)
    assert.equal(await automatic.count(), 1)

    await openPageTwo.click()
    await manual.waitFor()
    assert.match(await dialog.locator(".close-preview").innerText(), pageTwo)
    assert.equal(await dialog.locator(".scan-layout").count(), 0)
    assert.equal(await run.count(), 0)
    assert.equal(await transcript.count(), 0)
    await manual.click()
    await dialog.locator("[data-ocr-run]:enabled").waitFor()
    assert.equal(await transcript.count(), 0, "Reentering OCR must start without a saved transcript")
    await run.click()
    await transcript.waitFor({ timeout: 35_000 })
    await smooth.click()
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
    await automatic.click()
    await dialog.locator("[data-ocr-run]:enabled").waitFor()
    assert.match(await dialog.locator(".close-preview").innerText(), english ? /Page 1$/ : /Página 1$/)
    assert.equal(await dialog.locator("[data-smooth], [data-transcript]").count(), 0)
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })

    assert.ok(await approve.isDisabled())
    assert.deepEqual(await storageSnapshot(context, page), storageBefore)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

async function main() {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      for (const width of [375, 1280]) {
        for (const english of [false, true]) {
          const label = `${engine.name()} ${width} ${english ? "EN" : "PT"}`
          try {
            await check(browser, width, english)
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
