const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const expectedFiles = [
  'inicial-demo.pdf',
  'defesa-demo.pdf',
  'apelacao-demo.pdf',
  'sentenca-demo.pdf',
  'urgencia-demo.pdf',
  'peticao-demo.pdf',
  'contestacao-demo.pdf',
  'blocos-demo.pdf',
  'leitura-demo.pdf',
  'conferencia-demo.pdf',
];

const networkTimeout = 15_000;
const actionTimeout = 30_000;
const entry = new URL(process.argv[2]);
assert.match(entry.protocol, /^https?:$/, 'Informe uma URL HTTP(S) como segundo argumento');
assert.equal(entry.username + entry.password + entry.search + entry.hash, '', 'Use uma URL sem credenciais, consulta ou fragmento');
if (!entry.pathname.endsWith('/')) entry.pathname += '/';

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const language of ['PT', 'EN']) {
      const context = await browser.newContext({ serviceWorkers: 'block' });
      try {
        const pdfRequests = [];
        const blockedRequests = [];
        const downloads = [];
        const page = await context.newPage();
        page.setDefaultTimeout(actionTimeout);
        page.on('download', () => downloads.push(true));
        await context.route('**/*', async (route) => {
          const request = route.request();
          const url = new URL(request.url());
          const method = request.method();
          if (method === 'POST' || (method === 'GET' && /^https?:$/.test(url.protocol) && url.origin !== entry.origin)) {
            blockedRequests.push(method);
            return route.abort('blockedbyclient');
          }
          if (/\.pdf$/i.test(url.pathname)) pdfRequests.push(url.pathname);
          return route.continue();
        });

        function assertNoAutomaticSend(stage) {
          assert.deepEqual(blockedRequests, [], `${language} ${stage}: POST ou GET externo`);
          assert.equal(downloads.length, 0, `${language} ${stage}: download automático`);
        }

        const home = page.locator('nav button').first();
        const languageButton = page.locator('button.language');
        const examples = page.locator('button[data-demo]');

        async function assertHome() {
          await home.waitFor({ state: 'visible' });
          assert.equal(await home.getAttribute('aria-current'), 'page', `${language}: a aba inicial deve estar ativa`);
          assert.equal(await examples.count(), expectedFiles.length, `${language}: total de exemplos na aba inicial`);
        }

        const navigation = await page.goto(entry.href, { waitUntil: 'domcontentloaded' });
        assert.ok(navigation?.ok(), `${language}: a página inicial deve responder com sucesso`);
        await page.waitForLoadState('networkidle', { timeout: networkTimeout });
        assertNoAutomaticSend('ao abrir');
        assert.deepEqual(pdfRequests, [], `${language}: PDF solicitado no carregamento inicial`);
        assert.equal(await languageButton.getAttribute('aria-label'), 'EN', 'A sessão nova deve iniciar em PT');

        if (language === 'EN') {
          await languageButton.press('Enter');
          assert.equal(await languageButton.getAttribute('aria-label'), 'PT', 'A troca por teclado deve ativar EN');
          await page.waitForLoadState('networkidle', { timeout: networkTimeout });
          assertNoAutomaticSend('ao trocar idioma');
          assert.deepEqual(pdfRequests, [], 'A troca de idioma não deve carregar PDFs');
        }

        await assertHome();
        for (const [index, filename] of expectedFiles.entries()) {
          const stage = `exemplo ${index + 1} (${filename})`;
          const expectedUrl = new URL(filename, entry);
          const priorPdfCount = pdfRequests.length;
          const example = examples.nth(index);
          assert.ok(await example.isVisible(), `${language} ${stage}: botão invisível`);
          assert.ok(await example.isEnabled(), `${language} ${stage}: botão desabilitado`);

          const [response] = await Promise.all([
            page.waitForResponse((candidate) => candidate.url() === expectedUrl.href && candidate.request().method() === 'GET', { timeout: networkTimeout }),
            example.press('Enter'),
          ]);
          assert.ok(response.ok(), `${language} ${stage}: status inesperado ${response.status()}`);
          assert.equal((await response.body()).subarray(0, 5).toString('ascii'), '%PDF-', `${language} ${stage}: resposta sem assinatura PDF`);

          const source = page.locator('.source').filter({ hasText: `${filename} ·` });
          await source.waitFor({ state: 'visible' });
          await page.waitForLoadState('networkidle', { timeout: networkTimeout });
          assert.ok(await page.locator("main.review h1:focus").count(), "Review heading must receive focus");
          if (index < 4) {
            const brief = page.locator('.brief');
            const fields = brief.locator('select');
            assert.equal(await fields.first().inputValue(), ['initial', 'defense', 'appeal', 'judgment'][index]);
            if (index < 3) await brief.locator('.outline').first().press('Enter');
            else await fields.nth(2).selectOption('court');
            await brief.locator('.primary').press('Enter');
            assert.equal(await brief.locator('.task').count(), index === 3 ? 1 : 3);
            if (index === 0) {
              await brief.locator('summary').first().press('Enter');
              assert.match(await brief.innerText(), /não reconhece a contratação/);
              await brief.locator('.task input').first().press('Space');
              await fields.nth(2).selectOption('own');
              assert.equal(await brief.locator('.task').count(), 0);
              await brief.locator('.primary').press('Enter');
              assert.equal(await brief.locator('.task').count(), 0);
            }
          }
          assertNoAutomaticSend(stage);
          assert.deepEqual([...new Set(pdfRequests.slice(priorPdfCount))], [expectedUrl.pathname], `${language} ${stage}: caminho do PDF`);

          const beforeHome = [...pdfRequests];
          await home.press('Enter');
          await page.waitForLoadState('networkidle', { timeout: networkTimeout });
          await assertHome();
          assert.ok(await page.locator("main.intro h1:focus").count(), "Home heading must receive focus");
          assertNoAutomaticSend('ao voltar');
          assert.deepEqual(pdfRequests, beforeHome, `${language} ${stage}: voltar solicitou PDF`);
          console.log(`OK ${language} ${stage}`);
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
