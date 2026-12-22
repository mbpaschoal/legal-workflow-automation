const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const entry = new URL(process.argv[2] ?? 'http://127.0.0.1:18167/');
assert.equal(entry.protocol, 'http:');
assert.equal(entry.hostname, '127.0.0.1');
assert.equal(entry.username + entry.password + entry.search + entry.hash, '');

// Gabarito independente do motor. Cada variação curta troca apenas um caractere.
const original = 'Não há urgência. R$ 1.480,75\n<b data-ocr-literal>não</b> &amp;';
const accent = original.replace('Não', 'Nao');
const digit = original.replace('1.480', '1.489');
const padding = original.repeat(Math.ceil(63_999 / original.length)).slice(0, 63_999);
const longOriginal = `${padding}5`;
const longSecond = `${padding}9`;

async function run() {
  const browser = process.argv[3]==='webkit' ? await require('playwright').webkit.launch() : await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const violations = [];
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (!['GET', 'HEAD'].includes(request.method()) ||
          (/^https?:$/.test(url.protocol) && url.origin !== entry.origin)) {
        violations.push(`${request.method()} ${url.origin}`);
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });
    const assets = new Set();
    context.on('response', (response) => {
      const url = new URL(response.url());
      if (response.ok() && url.origin === entry.origin && url.pathname.includes('/ocr-v1/')) {
        assets.add(url.pathname.split('/').pop());
      }
    });

    const page = await context.newPage();
    page.setDefaultTimeout(8_000);
    await page.addInitScript(() => {
      const RealWorker = window.Worker;
      const jobs = [];
      window.ocrTestJobs = jobs;
      window.Worker = class extends RealWorker {
        constructor(url, options) {
          if (!String(url).startsWith('blob:')) {
            super(url, options);
            return;
          }
          let job;
          const worker = {
            addEventListener() {},
            postMessage({ pixels, wasm, model }) {
              // Capture the callback even if termination later clears the handler.
              const receive = worker.onmessage;
              job = {
                inputsReady: pixels instanceof ImageData && pixels.width > 0 &&
                  wasm instanceof ArrayBuffer && wasm.byteLength > 0 &&
                  model instanceof ArrayBuffer && model.byteLength > 0,
                terminated: false,
                deliver(data) { receive({ data }); },
              };
              jobs.push(job);
            },
            terminate() { job.terminated = true; },
          };
          return worker;
        }
      };
    });

    const response = await page.goto(entry.href);
    assert.ok(response?.ok(), 'A demonstração local deve responder');
    const review = page.locator('main.review');
    const approve = review.getByRole('button', { name: 'Aprovar', exact: true });
    const dialog = page.getByRole('dialog');
    const read = dialog.locator('[data-ocr-run]');
    const transcript = dialog.locator('[data-transcript]');
    const second = dialog.locator('[data-second]');
    const comparison = dialog.locator('[data-comparison]');
    const storage = () => page.evaluate(() => Object.entries(localStorage).sort());
    const initialStorage = await storage();

    async function assertDiscarded() {
      assert.equal(await transcript.count(), 0, 'A leitura inicial deve ter sido descartada');
      assert.equal(await second.count(), 0, 'A segunda leitura deve ter sido descartada');
      assert.equal(await comparison.count(), 0, 'A comparação deve ter sido descartada');
      assert.ok(await approve.isDisabled(), 'A aprovação do PDF escaneado deve permanecer bloqueada');
    }

    async function open() {
      await review.locator('[data-ocr-open]').click();
      await dialog.locator('[data-ocr-run]:enabled').waitFor();
      await assertDiscarded();
    }

    async function begin() {
      const job = await page.evaluate(() => window.ocrTestJobs.length);
      await read.click();
      await page.waitForFunction((id) => Boolean(window.ocrTestJobs[id]), job, { polling: 25 });
      assert.ok(await page.evaluate((id) => window.ocrTestJobs[id].inputsReady, job),
        'O worker deve receber raster e recursos locais reais');
      return job;
    }

    async function deliver(job, data) {
      await page.evaluate(({ id, payload }) => window.ocrTestJobs[id].deliver(payload), { id: job, payload: data });
    }

    const final = (text, secondText) => ({ text, second: secondText, angle: 0, color: false });

    async function assertResult(state, firstText, secondText) {
      const result = dialog.locator(`[data-comparison="${state}"]`);
      await result.waitFor();
      assert.ok(await result.getByText(/O filtro pode apagar texto/).isVisible(),
        'A comparação deve alertar que o filtro pode apagar texto');
      if (state === 'same') {
        assert.ok(await result.getByText(/coincidem, mas podem conter erros/).isVisible());
      }
      if (state === 'unavailable') {
        assert.ok(await result.getByText('Segunda leitura indisponível', { exact: true }).isVisible());
      }
      assert.equal(await transcript.textContent(), firstText, 'A primeira saída deve permanecer literal');
      assert.ok(await transcript.isVisible(), 'A primeira saída deve estar visível');
      if (secondText === undefined) {
        assert.equal(await second.count(), 0, 'A segunda saída só deve aparecer quando diverge');
      } else {
        assert.equal(await second.textContent(), secondText, 'A segunda saída deve permanecer literal');
        assert.ok(await second.isVisible(), 'A segunda saída deve estar visível');
      }
      assert.equal(await dialog.locator('[data-ocr-literal]').count(), 0, 'OCR deve renderizar marcação como texto');
      assert.ok(await approve.isDisabled(), 'Uma transcrição jamais deve liberar a aprovação');
    }

    async function closeAndReopen() {
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await open();
    }

    await page.locator('button[data-demo="leitura-demo.pdf"]').click();
    await review.locator('.source').filter({ hasText: 'leitura-demo.pdf ·' }).waitFor();
    await open();

    for (const [label, firstText, secondText, state] of [
      ['anomalias idênticas', 'Data 31/02/2026\nValor R$ 7,618,05', 'Data 31/02/2026\nValor R$ 7,618,05', 'same'],
      ['mudança de sentido', 'O autor não pede a tutela.', 'O autor pede a tutela.', 'different'],
      ['datas diferentes', 'Data 01/12/2026', 'Data 12/01/2026', 'different'],
      ['acento', original, accent, 'different'],
      ['dígito', original, digit, 'different'],
      ['leituras iguais', original, original, 'same'],
      ['64.000 caracteres e diferença na última posição', longOriginal, longSecond, 'different'],
    ]) {
      const job = await begin();
      await deliver(job, { text: firstText, partial: true });
      await deliver(job, final(firstText, secondText));
      await assertResult(state, firstText, state === 'different' ? secondText : undefined);
      const expected = {'anomalias idênticas':['date','amount'], 'mudança de sentido':['polarity'],
        'datas diferentes':['dateMismatch'], 'dígito':['amountMismatch']};
      if (expected[label]) assert.deepEqual(await dialog.locator('[data-check]').evaluateAll(
        els=>els.map(el=>el.dataset.check)), expected[label]);
      if (firstText === longOriginal) {
        await dialog.locator('.close-preview').focus();
        for (const region of [transcript, second]) {
          await page.keyboard.press('Tab');
          assert.ok(await region.evaluate(el => el === document.activeElement), 'Tab must reach both transcripts');
          await page.keyboard.press('End');
          await page.waitForFunction(el => el.scrollTop > 0 && el.scrollHeight - el.scrollTop - el.clientHeight <= 2,
            await region.elementHandle(), {timeout:2500});
        }
      }
      await closeAndReopen();
      console.log(`OK ${label}, texto literal e descarte ao fechar`);
    }

    const failure = await begin();
    await deliver(failure, { failed: true });
    await dialog.getByText(/Falha ao ler a imagem/).waitFor();
    await assertDiscarded();

    const partialFailure = await begin();
    await deliver(partialFailure, { text: original, partial: true });
    await deliver(partialFailure, { failed: true });
    await assertResult('unavailable', original);
    await closeAndReopen();
    console.log('OK falha inicial vazia, falha após parcial preserva a primeira leitura');

    const canceled = await begin();
    await deliver(canceled, { text: original, partial: true });
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await read.waitFor();
    assert.ok(await page.evaluate((id) => window.ocrTestJobs[id].terminated, canceled));
    await deliver(canceled, final(original, digit));
    await assertDiscarded();

    const closed = await begin();
    await deliver(closed, { text: original, partial: true });
    await closeAndReopen();
    assert.ok(await page.evaluate((id) => window.ocrTestJobs[id].terminated, closed));
    await deliver(closed, final(original, digit));
    await assertDiscarded();
    console.log('OK cancelamento e Escape descartam a parcial e ignoram conclusão tardia');

    await page.clock.install();
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(new Date(now + 1_000));
    const timed = await begin();
    await deliver(timed, { text: original, partial: true });
    await page.clock.fastForward(29_999);
    assert.equal(await comparison.count(), 0, 'A segunda leitura ainda não expirou');
    await page.clock.fastForward(1);
    await assertResult('unavailable', original);
    assert.ok(await page.evaluate((id) => window.ocrTestJobs[id].terminated, timed));
    await page.clock.resume();
    await closeAndReopen();
    console.log('OK limite de 30 segundos, primeira leitura preservada e worker encerrado');

    assert.deepEqual([...assets].sort(), ['por.traineddata', 'tesseract-core-fallback.wasm']);
    assert.deepEqual(await storage(), initialStorage, 'O OCR modificou o localStorage');
    assert.deepEqual(violations, [], 'O OCR tentou enviar dados ou acessar outra origem');
    console.log('OK ativos locais reais, sem envio, origem externa ou persistência');
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
