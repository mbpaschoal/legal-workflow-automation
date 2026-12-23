// Adapted from ../v102/region.cjs. Use the synthetic PDF from ../v100/scanner.py.
// OCR-D treats the source image and its literal transcription as comparison evidence.
// Reference: https://ocr-d.de/en/spec/ocrd_eval
const assert = require("node:assert/strict")
const { chromium, webkit } = require("playwright")

const [url, file] = process.argv.slice(2)
assert.ok(url && file, "Usage: node alerts.cjs BUILT_APP_URL SYNTHETIC_SCANNER_PDF")
const target = new URL(url)
assert.ok((target.protocol === "http:" && target.hostname === "127.0.0.1") ||
  target.href === "https://mbpaschoal.github.io/legal-workflow-automation/")
assert.ok(target.pathname.endsWith("/") && !target.search && !target.hash && !target.username && !target.password)
const asset = /^(?:index\.html|(?:mark|wave|ribbon)\.svg|favicon\.ico|api\/cases\.json|assets\/[\w.-]+\.(?:css|[cm]?js|svg|woff2?|wasm)|pdfjs\/jbig2\.wasm|ocr-v1\/(?:tesseract-core-fallback\.wasm|por\.traineddata))?$/

// The PDF's third image line is "Conferir em 02/03/2025". April is deliberately wrong.
const crop = { x: 6, y: 31.5, width: 86, height: 8 }
const original = "Conferir em 02/03/2025"
const wrongMonth = "Conferir em 02/04/2025"
const missingDate = "Conferir em"
const literal = "Conferir em 02/03/2025 <b>rascunho</b> &amp;"
const reading = (text, second, extra = null) => ({ text, second, extra, angle: 0, color: false })
// Synthetic worker replies exercise literal comparison independently of OCR accuracy.
const codeReading = { ...reading("009/32", "0097/32"), native: "009732" }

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
  try {
    await context.route("**/*", route => {
      const request = route.request()
      const destination = new URL(request.url())
      const path = destination.pathname.startsWith(target.pathname) ?
        destination.pathname.slice(target.pathname.length) : null
      if (request.method() !== "GET" || request.postData() !== null || destination.origin !== target.origin ||
          destination.search || (destination.protocol !== "blob:" && (path === null || !asset.test(path)))) {
        errors.push("unexpected HTTP request")
        return route.abort()
      }
      return route.continue()
    })
    await context.routeWebSocket("**/*", socket => {
      errors.push("unexpected WebSocket")
      return socket.close()
    })
    await context.addInitScript(() => {
      const postMessage = Worker.prototype.postMessage
      const jobs = []
      window.regionTestJobs = jobs
      Worker.prototype.postMessage = function (message, ...options) {
        if (message?.region !== true) return postMessage.call(this, message, ...options)
        jobs.push({
          ready: message.pixels instanceof ImageData && message.pixels.width > 0 && message.pixels.height > 0 &&
            message.wasm instanceof ArrayBuffer && message.wasm.byteLength > 0 &&
            message.model instanceof ArrayBuffer && message.model.byteLength > 0,
          deliver: data => this.dispatchEvent(new MessageEvent("message", { data })),
        })
      }
    })

    const page = await context.newPage()
    page.setDefaultTimeout(12_000)
    page.on("pageerror", () => errors.push("page error"))
    assert.ok((await page.goto(target.href))?.ok())
    await page.locator(".welcome").waitFor()
    if (en) await page.locator(".language").press("Enter")
    await page.locator("input[type=file]").first().setInputFiles(file)
    const open = page.locator("[data-ocr-open]")
    await open.waitFor()

    const decision = page.locator(".decision dl")
    const approve = page.locator(".decision").getByRole("button", {
      name: t("Aprovar", "Approve"), exact: true, includeHidden: true,
    })
    assert.ok(await approve.isDisabled())
    const decisionBefore = await decision.innerText()
    const storageBefore = await storageSnapshot(context, page)

    const dialog = page.locator("dialog.preview")
    const toggle = dialog.locator("[data-region-toggle]")
    const panel = dialog.locator("[data-region-mode]")
    const run = dialog.locator("[data-region-read]")
    const widen = panel.locator("[data-region-widen]")
    const status = panel.getByRole("status")
    const primary = panel.locator("[data-region-result]")
    const contrast = panel.locator("[data-region-contrast]")
    const warning = panel.locator("[data-region-date]")
    const extra = panel.locator("[data-region-extra]")
    const native = panel.locator("[data-region-native]")
    const codeWarning = panel.locator("[data-region-code]")
    const readingOutputs = dialog.locator("[data-region-result], [data-region-contrast], [data-region-date], " +
      "[data-region-extra], [data-region-native], [data-region-code]")
    const input = field => panel.locator(`[data-region-field="${field}"]`)

    async function openCrop() {
      await toggle.press("Enter")
      await panel.waitFor()
      assert.equal(await toggle.getAttribute("aria-expanded"), "true")
      assert.equal(await readingOutputs.count(), 0)
      for (const [field, value] of Object.entries(crop)) {
        assert.equal(await input(field).inputValue(), "")
        await input(field).fill(String(value))
      }
    }

    async function runCrop(data) {
      const id = await page.evaluate(() => window.regionTestJobs.length)
      await run.press("Enter")
      await page.waitForFunction(index => Boolean(window.regionTestJobs[index]), id)
      assert.equal(await readingOutputs.count(), 0, "A nova leitura descarta a anterior enquanto aguarda")
      await page.evaluate(({ index, data }) => {
        const job = window.regionTestJobs[index]
        if (!job.ready) throw new Error("O Worker deve receber raster e recursos locais reais")
        job.deliver(data)
      }, { index: id, data })
    }

    async function assertLiteral(element, expected, message) {
      await element.waitFor()
      assert.equal(await element.textContent(), expected, message)
      assert.equal(await element.locator("*").count(), 0, "A saída do OCR é exibida como texto literal")
    }

    async function assertDateWarning() {
      await warning.waitFor()
      assert.match(await warning.innerText(), t(/data|mês/i, /date|month/i))
    }

    async function assertCodeWarning() {
      await codeWarning.waitFor()
      const message = await codeWarning.innerText()
      assert.match(message, t(/código|identificador/i, /code|identifier/i))
      assert.match(message, t(/imagem/i, /image/i))
    }

    await open.press("Enter")
    await toggle.waitFor()
    await openCrop()
    assert.equal(await widen.count(), 0, "A ampliação deve ser oferecida depois da leitura")

    await runCrop(codeReading)
    await assertLiteral(primary, "009/32", "A leitura inicial preserva zeros e barra")
    await assertLiteral(contrast, "0097/32", "O contraste preserva a inserção de dígito")
    await assertLiteral(native, "009732", "A leitura nativa preserva zeros e a omissão da barra")
    await assertCodeWarning()
    assert.equal(await warning.count(), 0, "A divergência de código não deve ser apresentada como data")
    await run.focus()
    for (let step = 0; step < 6; step++) {
      await page.keyboard.press("Tab")
      if (await native.evaluate(element => document.activeElement === element)) break
    }
    assert.ok(await native.evaluate(element => document.activeElement === element),
      "A leitura nativa deve ser alcançável com Tab")

    await input("x").fill(String(crop.x + 1))
    assert.equal(await readingOutputs.count(), 0, "Alterar a área descarta os textos e o aviso anterior")
    await input("x").fill(String(crop.x))

    await runCrop({ ...reading("O0123", "O0123"), native: "00123" })
    await assertLiteral(primary, "O0123", "A letra O permanece literal")
    await assertLiteral(native, "00123", "O dígito 0 permanece literal")
    await assertCodeWarning()

    // The source line is a date. Even three identical code replies can all be wrong.
    await runCrop({ ...reading("0097/32", "0097/32"), native: "0097/32" })
    await assertLiteral(primary, "0097/32", "O acordo não transforma a leitura em fato")
    assert.equal(await codeWarning.count(), 0, "Três respostas idênticas não configuram divergência")
    const codeGuidance = await status.innerText()
    assert.match(codeGuidance, t(/confira.*imagem/i, /check.*image/i))
    assert.match(codeGuidance, t(/podem?[^.]*err[oae]/i, /(?:may|can)[^.]*error|can misread/i))
    assert.doesNotMatch(codeGuidance, t(/(?:código|identificador) (?:confirmado|verificado|correto)|certeza garantida/i,
      /(?:verified|confirmed|correct) (?:code|identifier)|(?:code|identifier) (?:is )?(?:verified|confirmed|correct)|guaranteed accuracy/i))
    assert.ok(await approve.isDisabled())

    await runCrop(codeReading)
    await assertCodeWarning()
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached" })
    assert.ok(await dialog.isVisible())
    assert.equal(await readingOutputs.count(), 0, "Fechar o recorte descarta os textos e o aviso de código")
    await openCrop()

    await runCrop(codeReading)
    await assertCodeWarning()
    await runCrop({ failed: true })
    await status.getByText(t("Falha ao ler o recorte. Confira a imagem ou tente novamente.",
      "Could not read the cropped area. Check the image or try again."), { exact: true }).waitFor()
    assert.equal(await readingOutputs.count(), 0, "A falha não mantém textos ou aviso da tentativa anterior")
    assert.ok(await run.isEnabled())

    await runCrop(reading(original, wrongMonth))
    await assertLiteral(primary, original, "A leitura inicial preserva o mês")
    await assertLiteral(contrast, wrongMonth, "O contraste preserva o mês divergente")
    await assertDateWarning()
    assert.equal(await extra.count(), 0)
    assert.equal(await native.count(), 0, "A leitura nativa é opcional")
    assert.equal(await codeWarning.count(), 0, "Datas divergentes geram apenas o aviso de data")

    await runCrop(reading(original, missingDate))
    await assertLiteral(primary, original, "A data permanece na leitura inicial")
    await assertLiteral(contrast, missingDate, "O contraste preserva a omissão")
    await assertDateWarning()

    await runCrop(reading(wrongMonth, wrongMonth))
    await assertLiteral(primary, wrongMonth, "Duas leituras podem repetir o mesmo mês errado")
    assert.equal(await warning.count(), 0, "A igualdade não é uma divergência entre as leituras")
    const guidance = await status.innerText()
    assert.match(guidance, t(/confira.*imagem/i, /check.*image/i))
    assert.match(guidance, t(/podem?[^.]*err[oae]/i, /(?:may|can)[^.]*error|can misread/i),
      "A interface deve alertar que a leitura pode conter erros mesmo quando há acordo")
    assert.doesNotMatch(guidance, t(/data (?:confirmada|verificada|correta)|certeza garantida/i,
      /(?:verified|confirmed|correct) date|date (?:is )?(?:verified|confirmed|correct)|guaranteed accuracy/i))

    await runCrop(reading(original, wrongMonth, literal))
    await assertLiteral(extra, literal, "A terceira leitura é apresentada literalmente")
    await assertDateWarning()
    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached" })
    assert.ok(await dialog.isVisible())
    assert.equal(await readingOutputs.count(), 0)
    await openCrop()

    await runCrop(reading(original, wrongMonth, literal))
    await assertLiteral(extra, literal, "A leitura deve ser refeita após fechar o recorte")
    await assertDateWarning()
    const widenButton = widen.and(panel.getByRole("button", {
      name: t("Ampliar laterais", "Widen crop"), exact: true,
    }))
    await widenButton.waitFor()
    const jobsBeforeWidening = await page.evaluate(() => window.regionTestJobs.length)
    await widenButton.press("Enter")
    await page.waitForFunction(() => document.activeElement?.hasAttribute("data-region-read"))
    const widenedCrop = { ...crop, x: 5, width: 88 }
    for (const [field, value] of Object.entries(widenedCrop)) {
      assert.equal(Number(await input(field).inputValue()), value, `Medida após ampliar: ${field}`)
    }
    assert.equal(await readingOutputs.count(), 0, "Ampliar descarta a leitura anterior e seu aviso")
    assert.ok(await run.isEnabled(), "Ler recorte continua disponível após ampliar")
    assert.equal(await page.evaluate(() => window.regionTestJobs.length), jobsBeforeWidening,
      "Ampliar laterais não inicia outro OCR")

    await page.keyboard.press("Escape")
    await panel.waitFor({ state: "detached" })
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
    assert.ok(await approve.isDisabled())
    assert.equal(await decision.innerText(), decisionBefore)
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
