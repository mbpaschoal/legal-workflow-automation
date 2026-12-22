// Exercise the rendered app, not a second OCR implementation.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const manifest = require('./manifest.json');
const hash = data => createHash('sha256').update(data).digest('hex');
const [folder, output] = process.argv.slice(2);
const url = 'http://127.0.0.1:18166/';

async function run() {
  assert.equal(hash(fs.readFileSync(path.join(__dirname, 'gold.json'))), manifest.gold);
  assert.equal(Object.keys(manifest.files).length, 72);
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const context = await browser.newContext({serviceWorkers:'block', locale:'pt-BR'});
    const violations = [];
    await context.route('**/*', route => {
      const r = route.request();
      if (r.method() === 'GET' && new URL(r.url()).origin === new URL(url).origin)
        return route.continue();
      violations.push(r.method());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(40000);
    const results = {};
    for (const [name, digest] of Object.entries(manifest.files)) {
      assert.match(name, /^\d\d-[a-z]+\.pdf$/);
      const buffer = fs.readFileSync(path.join(folder, name));
      assert.equal(hash(buffer), digest, name);
      await page.goto(url);
      const bundle = await page.locator('script[type=module]').getAttribute('src');
      assert.equal(bundle, './assets/index-BGHEvVQu.js');
      await page.locator('input[type=file]').first().setInputFiles({name, mimeType:'application/pdf', buffer});
      const approve = page.getByRole('button', {name:'Aprovar', exact:true});
      const open = page.locator('button[data-ocr-open]');
      await open.waitFor();
      assert.ok(await approve.isDisabled());
      await open.click();
      await page.locator('[data-ocr-run]').click();
      const status = page.locator('dialog [role=status]');
      await status.filter({hasText:/Transcrição automática|Nenhum texto|Falha ao/}).waitFor();
      assert.doesNotMatch(await status.innerText(), /Falha ao/);
      const transcript = await status.locator('[data-transcript]').allTextContents();
      await page.keyboard.press('Escape');
      await page.locator('dialog').waitFor({state:'hidden'});
      await page.getByRole('textbox',{name:'Corrigir valor (R$)'}).fill('1234,56');
      assert.ok(await approve.isDisabled());
      assert.deepEqual(violations, []);
      results[name] = transcript[0] ?? '';
      if (Object.keys(results).length % 12 === 0) console.log(name, Object.keys(results).length);
    }
    fs.writeFileSync(output, JSON.stringify({chrome:browser.version(), results},null,2)+'\n', {flag:'wx'});
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode=1; });
