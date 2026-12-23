const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");

// Browser acceptance for the synthetic intake → source → human referral journey.
// References: WCAG 2.2 (2.1.1, 2.4.3, 2.4.7, 2.4.11, 1.4.10, 3.3.1, 4.1.2, 4.1.3)
// and Playwright ARIA snapshots. Browser semantics supplement manual AT testing.
const entry = new URL(process.argv[2]);
assert.match(entry.protocol, /^https?:$/);
assert.equal(entry.username + entry.password + entry.search + entry.hash, "");
if (!entry.pathname.endsWith("/")) entry.pathname += "/";

const pdf = new URL("urgencia-demo.pdf", entry);
const historic = "legalflow:reviews:v1";
const series = "legalflow:series:reviews:v1";
const sentinel = JSON.stringify([{
  key: "sample:1:99123", at: "2020-01-01T00:00:00.000Z",
  action: "approved", original: 52700, cents: 52700,
}]);

const labels = {
  pt: {
    lang: "pt-BR", nextLang: "EN", home: "Início", nav: "Navegação principal",
    intro: /Por onde\s*começar/, urgent: /^Pedido urgente/,
    failed: /Não foi possível carregar o exemplo.*Tente novamente/i,
    retry: /Tentar novamente/, review: /Revisão do documento/, original: "Documento original",
    evidence: /^Página 2 · Pedido/, dialog: "Página original", close: /Fechar.*Página 2/,
    rendered: "Conferir imagem com OCR", refer: "Encaminhar para análise",
    referred: "Encaminhado", history: "Histórico",
  },
  en: {
    lang: "en", nextLang: "PT", home: "Home", nav: "Main navigation",
    intro: /Where do\s*I start/, urgent: /^Urgent request/,
    failed: /Could not load the example.*try again/i,
    retry: /Try again|Retry/, review: /Document review/, original: "Original document",
    evidence: /^Page 2 · Request/, dialog: "Original page", close: /Close.*Page 2/,
    rendered: "Check image with OCR", refer: "Refer for review",
    referred: "Referred", history: "History",
  },
};

async function tabTo(page, target) {
  await target.waitFor();
  // macOS WebKit reserves plain Tab for a subset of controls by default.
  // Option+Tab traverses all controls with the system preference left intact.
  const key = page.context().browser().browserType().name() === "webkit" && process.platform === "darwin"
    ? "Alt+Tab" : "Tab";
  for (let count = 0; count < 90; count++) {
    if (await target.evaluate(el => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  assert.fail("Keyboard navigation did not reach an expected control");
}

async function focused(target) {
  await target.and(target.page().locator(":focus")).waitFor();
}

async function keyboardIndicator(target) {
  assert.ok(await target.evaluate(element => {
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = Math.max(rect.top, 0) + (Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) / 2;
    const hit = document.elementFromPoint(x, y);
    return document.activeElement === element && element.matches(":focus-visible")
      && outlineStyle !== "none" && parseFloat(outlineWidth) > 0
      && outlineColor !== "transparent" && hit && element.contains(hit);
  }), "The keyboard target must show a focus indicator and be unobscured");
}

async function reflow(page, width) {
  const dimensions = await page.evaluate(async () => {
    await document.fonts.ready;
    return [innerWidth, document.documentElement.scrollWidth];
  });
  assert.equal(dimensions[0], width);
  assert.ok(dimensions[1] <= width + 1, `Horizontal document overflow: ${dimensions[1]}px at ${width}px`);
}

async function journey(browser, language, width) {
  const wording = labels[language];
  const context = await browser.newContext({
    viewport: { width, height: 800 }, serviceWorkers: "block", acceptDownloads: false,
    storageState: { cookies: [], origins: [{
      origin: entry.origin, localStorage: [{ name: historic, value: sentinel }],
    }] },
  });
  const errors = [];
  const failures = [];
  let attempts = 0;
  let stage = "initial load";
  let releaseFailure;
  const busyObserved = new Promise(resolve => { releaseFailure = resolve; });

  async function check(label, assertion) {
    try {
      await assertion();
    } catch (error) {
      failures.push(`${label}: ${error.message.split("\n").slice(0, 2).join(" ")}`);
    }
  }

  try {
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    page.on("pageerror", () => errors.push("uncaught browser error"));
    page.on("download", () => errors.push("unexpected download"));
    await context.routeWebSocket("**/*", socket => {
      errors.push("unexpected WebSocket");
      return socket.close();
    });
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== "GET" || url.origin !== entry.origin
          || (url.protocol !== "blob:" && !url.pathname.startsWith(entry.pathname))) {
        errors.push("unexpected network destination or method");
        return route.abort();
      }
      if (url.href === pdf.href && ++attempts === 1) {
        await busyObserved;
        return route.fulfill({ status: 503, body: "" });
      }
      return route.continue();
    });
    await page.addInitScript(({ historic }) => {
      const changes = [];
      for (const method of ["setItem", "removeItem", "clear"]) {
        const run = Storage.prototype[method];
        Storage.prototype[method] = function (...args) {
          if (this === localStorage && (method === "clear" || args[0] === historic)) changes.push(method);
          return run.apply(this, args);
        };
      }
      window.historicChanges = changes;
    }, { historic });
    const storage = () => page.evaluate(({ historic, series }) => ({
      historic: localStorage.getItem(historic), series: localStorage.getItem(series),
      writes: window.historicChanges,
    }), { historic, series });

    assert.ok((await page.goto(entry.href)).ok());
    if (language === "en") {
      await tabTo(page, page.getByRole("button", { name: /^(EN|English)$/ }));
      await page.keyboard.press("Enter");
    }
    const html = page.locator("html");
    const main = page.getByRole("main");
    const introduction = main.getByRole("heading", { level: 1, name: wording.intro });
    const nav = page.getByRole("navigation", { name: wording.nav });
    const home = nav.getByRole("button", { name: wording.home, exact: true });
    const sample = main.getByRole("button", { name: wording.urgent });
    const languageSwitch = page.getByRole("button", { name: new RegExp(`^(${wording.nextLang}|English|Português)$`) });
    await introduction.waitFor();
    assert.equal(await html.getAttribute("lang"), wording.lang);
    assert.equal(await home.getAttribute("aria-current"), "page");
    await languageSwitch.waitFor();
    assert.equal(attempts, 0);
    await check("home reflow", () => reflow(page, width));

    stage = "503 and keyboard retry";
    await tabTo(page, sample);
    await check("sample focus", () => keyboardIndicator(sample));
    await page.keyboard.press("Enter");
    // The simulated outage occurs while the read is visibly in progress.
    const cancelDuringRead = main.getByRole("button", { name: /Cancelar leitura|Cancel reading/ });
    await cancelDuringRead.waitFor();
    releaseFailure();
    const message = page.getByText(wording.failed);
    await message.waitFor();
    await check("error semantics", async () => {
      const messageRegion = main.getByRole("alert").or(main.getByRole("status")).filter({ hasText: wording.failed });
      const tree = await messageRegion.ariaSnapshot();
      assert.match(tree, /- (alert|status):/);
      assert.match(tree, wording.failed);
    });
    assert.equal(await introduction.count(), 1);
    assert.equal(attempts, 1);
    assert.deepEqual(await storage(), { historic: sentinel, series: null, writes: [] });
    const dedicatedRetry = page.getByRole("button", { name: wording.retry });
    const retry = await dedicatedRetry.count() ? dedicatedRetry : sample;
    await check("focus after failed load", async () => {
      const recoveryFocus = retry.or(page.locator("[role=alert], [role=status]").filter({ hasText: wording.failed }));
      await focused(recoveryFocus);
    });
    await check("error reflow", () => reflow(page, width));
    await tabTo(page, retry);
    await page.keyboard.press("Enter");

    stage = "recovered document and evidence";
    const review = main.getByRole("heading", { level: 1, name: wording.review });
    await review.waitFor();
    await check("focus on review heading", () => focused(review));
    assert.equal(attempts, 2);
    assert.equal(await message.count(), 0);
    assert.match(await main.ariaSnapshot(), new RegExp(`heading "${wording.original}" \\[level=2\\]`));
    await check("review reflow", () => reflow(page, width));
    const evidence = main.getByRole("button", { name: wording.evidence }).first();
    await tabTo(page, evidence);
    await check("source control focus", () => keyboardIndicator(evidence));
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: wording.dialog });
    const close = dialog.getByRole("button", { name: wording.close });
    await close.waitFor();
    await check("modal initial focus", () => focused(close));
    await dialog.getByRole("button", { name: wording.rendered }).waitFor();
    assert.match(await dialog.ariaSnapshot(), /- dialog/);
    await check("modal reflow", () => reflow(page, width));
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await check("Escape focus return", () => focused(evidence));

    stage = "human referral and return";
    await check("no implicit decision", async () => {
      assert.equal((await storage()).series, null);
    });
    const refer = main.getByRole("button", { name: wording.refer, exact: true });
    await tabTo(page, refer);
    await check("decision focus", () => keyboardIndicator(refer));
    await page.keyboard.press("Enter");
    await main.getByRole("status").getByText(wording.referred, { exact: true }).waitFor();
    await check("historic storage isolation", async () => {
      const state = await storage();
      assert.equal(state.historic, sentinel, "Historic bytes changed");
      assert.deepEqual(state.writes, [], "Application wrote or removed the historic storage key");
    });
    await check("series decision persisted", async () => {
      const state = await storage();
      assert.notEqual(state.series, null, "No series decision stored");
      const rows = JSON.parse(state.series);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].action, "forwarded");
      assert.match(rows[0].key, /^pdf:.*[a-f0-9]{64}$/);
    });
    await tabTo(page, home);
    await page.keyboard.press("Enter");
    await check("focus on home heading", () => focused(introduction));
    assert.equal(await home.getAttribute("aria-current"), "page");
    assert.equal(attempts, 2);
    const beforeReload = await storage();
    await page.reload();
    if (language === "en") {
      await tabTo(page, page.getByRole("button", { name: /^(EN|English)$/ }));
      await page.keyboard.press("Enter");
    }
    await tabTo(page, nav.getByRole("button", { name: wording.history, exact: true }));
    await page.keyboard.press("Enter");
    await check("review present in history after reload", async () => {
      const history = main.getByRole("heading", { level: 1, name: new RegExp(wording.history) });
      await focused(history);
      await main.getByText(wording.referred, { exact: true }).waitFor();
      assert.equal(await main.getByText("LF-99123", { exact: true }).count(), 0, "Historic sentinel leaked into series UI");
    });
    const persisted = await storage();
    assert.equal(persisted.historic, beforeReload.historic);
    assert.equal(persisted.series, beforeReload.series);
    assert.deepEqual(persisted.writes, []);
    assert.deepEqual(errors, []);
  } catch (error) {
    failures.push(`${stage}: ${error.message.split("\n").slice(0, 2).join(" ")}`);
  } finally {
    releaseFailure();
    await context.close();
  }
  return { engine: browser.browserType().name(), language, width, attempts, failures };
}

async function run(engine) {
  const browser = await engine.launch();
  try {
    const results = [];
    for (const language of Object.keys(labels)) {
      for (const width of [320, 1280]) {
        const result = await journey(browser, language, width);
        console.log(JSON.stringify(result));
        results.push(result);
      }
    }
    return results;
  } finally {
    await browser.close();
  }
}

Promise.all([run(chromium), run(webkit)]).then(matrix => {
  const results = matrix.flat();
  const passed = results.filter(result => !result.failures.length).length;
  console.log(`Passed ${passed}/${results.length}`);
  process.exitCode = passed === results.length ? 0 : 1;
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
