const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const entry = new URL(process.argv[2]);
assert.match(entry.protocol, /^https?:$/, 'Informe a URL HTTP(S) da demonstração');
assert.equal(entry.username + entry.password + entry.search + entry.hash, '', 'Use uma URL sem credenciais, consulta ou fragmento');
if (!entry.pathname.endsWith('/')) entry.pathname += '/';

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const violations = [];
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() === 'POST' || (/^https?:$/.test(url.protocol) && url.origin !== entry.origin)) {
        violations.push(`${request.method()} ${url.origin}`);
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });

    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const review = page.locator('main.review');
    const openOcr = review.locator('button[data-ocr-open]');
    const approve = review.getByRole('button', { name: 'Aprovar', exact: true });
    const correction = review.getByRole('textbox', { name: 'Corrigir valor (R$)' });
    const dialog = page.getByRole('dialog');
    const runOcr = dialog.locator('button[data-ocr-run]');
    const transcript = dialog.locator('[data-transcript]');
    const storage = () => page.evaluate(() => Object.entries(localStorage).sort());

    async function openExample(filename) {
      await page.locator(`button[data-demo='${filename}']`).click();
      await review.locator('.source').filter({ hasText: `${filename} ·` }).waitFor();
    }

    async function assertEmptyTranscript() {
      const values = await transcript.evaluateAll((elements) => elements.map((element) =>
        (element.value ?? element.textContent ?? '').trim()
      ));
      assert.ok(values.every((value) => value === ''), 'Reabrir o diálogo expôs uma transcrição anterior');
    }

    async function recognize() {
      await runOcr.click();
      await page.waitForFunction(() => {
        const result = document.querySelector('[data-transcript]');
        const text = (result?.value ?? result?.textContent ?? '').normalize('NFC');
        return /\burgência\b/iu.test(text) && text.includes('1.480,75');
      }, undefined, { timeout: 45_000 });
      assert.ok(await transcript.isVisible(), 'A transcrição reconhecida deve estar visível');
    }

    const response = await page.goto(entry.href);
    assert.ok(response?.ok(), `A demonstração deve responder com sucesso (${response?.status()})`);
    const initialStorage = await storage();

    await openExample('urgencia-demo.pdf');
    assert.equal(await openOcr.count(), 0, 'O PDF com texto nativo ofereceu OCR');
    await page.locator('nav button').first().click();
    console.log('OK PDF com texto nativo sem oferta de OCR');

    await openExample('leitura-demo.pdf');
    assert.ok(await approve.isDisabled(), 'A aprovação deve iniciar bloqueada');
    await correction.fill('1480,75');
    assert.ok(await approve.isDisabled(), 'Digitar um valor não deve liberar a aprovação de página ilegível');
    await openOcr.click({ timeout: 5_000 });
    await dialog.waitFor();
    await assertEmptyTranscript();
    // Simulate an invalid model, then a stalled download, before a clean retry.
    const model = '**/ocr-v1/por.traineddata';
    await page.route(model, route => route.fulfill({ status: 200, body: 'invalid' }), { times: 1 });
    await runOcr.click();
    await dialog.getByText(/Falha ao ler a imagem/).waitFor();
    await assertEmptyTranscript();
    let release;
    const stall = new Promise(resolve => { release = resolve; });
    await page.route(model, async route => { await stall; await route.abort(); }, { times: 1 });
    const requested = page.waitForRequest(model);
    await runOcr.click();
    await requested;
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    release();
    await assertEmptyTranscript();
    await recognize();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await approve.isDisabled(), 'O OCR desbloqueou a aprovação');
    assert.deepEqual(await storage(), initialStorage, 'O OCR alterou o localStorage');
    console.log('OK OCR online em português, descarte por Escape e aprovação bloqueada');

    await openOcr.click();
    await dialog.waitFor();
    await assertEmptyTranscript();
    // PDF.js loads its own worker when reopening the original page.
    await dialog.locator('[data-ocr-run]:enabled').waitFor();
    await context.setOffline(true);
    await recognize();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await approve.isDisabled(), 'O OCR offline desbloqueou a aprovação');
    assert.deepEqual(await storage(), initialStorage, 'O OCR offline alterou o localStorage');
    assert.deepEqual(violations, [], 'O fluxo tentou fazer POST ou acessar outra origem');
    console.log('OK repetição offline na mesma página, sem POST, tráfego externo ou gravação local');
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
