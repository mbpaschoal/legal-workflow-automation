const assert = require("node:assert/strict");
const { basename, resolve } = require("node:path");
const { chromium, webkit } = require("playwright");
const truth = require("./truth.json");

// CheckList MFT/INV/DIR, PROV-DM source attribution and WCAG 4.1.3 status messages.
// The CLOC workflow is represented by intake, source review and human referral.
// Run against a local static build: node check.cjs URL CORPUS_DIR
// Set LEGALFLOW_QA_DEVELOPMENT_ONLY=1 to withhold the reserve.
const entry = new URL(process.argv[2]);
assert.match(entry.protocol, /^https?:$/);
assert.match(entry.hostname, /^(127\.0\.0\.1|localhost|\[::1\])$/);
assert.equal(entry.username + entry.password + entry.search + entry.hash, "");
if (!entry.pathname.endsWith("/")) entry.pathname += "/";
const corpus = resolve(process.argv[3]);
const developmentOnly = process.env.LEGALFLOW_QA_DEVELOPMENT_ONLY === "1";

const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
  .replace(/\b(?:o|os|a|as|um|uma)\b/g, " ").replace(/[^a-z0-9-]+/g, " ").trim();
const minute = date => date.slice(0, 16);
const failure = /Use um PDF válido/;

function truncatedPdf() {
  const meritPage = first => [
    "PETICAO INICIAL",
    "Valor da causa: R$ 987,00.",
    "Pedidos de merito",
    ...Array.from({ length: 40 }, (_, index) => `${first + index}. Entregar o volume de arquivo ${first + index}.`),
  ];
  const pages = [meritPage(1), meritPage(41), [
    "Tutelas requeridas na inicial",
    "Tutela 1. Preservar o arquivo ate as 13h de 24/12/2026.",
  ]];
  return syntheticPdf("tutela-apos-limite.pdf", pages);
}

function syntheticPdf(name, pages) {
  const pageRefs = pages.map((_, index) => `${4 + index * 2} 0 R`).join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pageRefs}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  for (const lines of pages) {
    const contents = objects.length + 2;
    const stream = `BT /F1 10 Tf 14 TL 36 760 Td ${lines.map(line => `(${line.replace(/[\\()]/g, "\\$&")}) Tj T*`).join("\n")} ET\n`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contents} 0 R >>`,
      `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}endstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f \n"];
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(Buffer.byteLength(pdf, "latin1")).padStart(10, "0")} 00000 n \n`);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const crossReference = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${offsets.length}\n${offsets.join("")}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${crossReference}\n%%EOF\n`;
  return { name, mimeType: "application/pdf", buffer: Buffer.from(pdf, "latin1") };
}

// Reserve after the first holdout. Each authored document has two explicit times,
// one blank source page and separate original and corrected request amounts.
const newReserve = [
  {
    filename: "reserva-ponte.pdf",
    pages: [
      ["Pedidos de mérito", "1. Entregar o mapa antigo.", "2. Recolocar as placas.",
        "3. Ressarcir a revisão técnica no valor de R$ 2.835,00."],
      ["Tutelas requeridas na inicial",
        "Tutela 1. Preservar o molde às 16:25 em 03/04/2027.",
        "Tutela 2. Suspender a desmontagem antes do dia 04/04/2027, às 07:35."],
      ["Precedente fictício | REF-PONTE-FICT-11",
        "Em outro processo foram citados 06h de 01/04/2027 e R$ 98.789,00."],
      [],
      ["Retificação", "Onde consta R$ 2.835,00, leia-se R$ 2.719,00."],
    ],
    times: ["2027-04-03T16:25", "2027-04-04T07:35"],
    original: 283500,
    corrected: 271900,
  },
  {
    filename: "reserva-horto.pdf",
    pages: [
      ["Pedidos de mérito", "1. Restituir os mapas de plantio.", "2. Entregar as etiquetas.",
        "3. Reembolsar a descrição técnica no valor de R$ 3.118,00."],
      ["Tutelas requeridas na inicial",
        "Tutela 1. Preservar os registros até 02/05/2027, às 10h45.",
        "Tutela 2. Entregar o espelho assinado às 12:05 de 02/05/2027."],
      ["Precedente fictício | REF-HORTO-FICT-41",
        "Outro processo foi encerrado às 4h do dia 01/05/2027 por R$ 73.220,00."],
      [],
      ["Retificação", "Retifico o valor do reembolso para R$ 2.908,00."],
    ],
    times: ["2027-05-02T10:45", "2027-05-02T12:05"],
    original: 311800,
    corrected: 290800,
  },
  {
    filename: "reserva-balsa.pdf",
    pages: [
      ["Pedidos de mérito", "1. Entregar o laudo de atracação.", "2. Restituir o lacre.",
        "3. Ressarcir a vistoria particular no valor de R$ 4.306,10."],
      ["Tutelas requeridas na inicial",
        "Tutela 1. Preservar a gravação de atracação às 06:42 de 17/06/2027.",
        "Tutela 2. Entregar cópia do diário em 48 horas a partir da ciência."],
      ["Precedente fictício | REF-BALSA-FICT-16",
        "Em outro processo houve inspeção às 05:30 de 16/06/2027 e R$ 95.463,00."],
      [],
      ["Retificação", "Onde consta R$ 4.306,10, leia-se R$ 4.212,90."],
    ],
    times: ["2027-06-17T06:42", null],
    original: 430610,
    corrected: 421290,
    verifySource: true,
  },
  {
    filename: "reserva-planetario.pdf",
    pages: [
      ["Pedidos de mérito", "1. Substituir a lente.", "2. Restituir o manual de instalação.",
        "3. Reembolsar a calibração assistida no valor de R$ 6.542,80."],
      ["Tutelas requeridas na inicial",
        "Tutela 1. Preservar as medições às 19:06 em 28/07/2027.",
        "Tutela 2. Entregar o inventário em cinco dias úteis após a intimação."],
      ["Precedente fictício | REF-PLANETARIO-FICT-24",
        "No outro processo, a medição ocorreu às 18:26 de 28/07/2027 e custou R$ 71.309,80."],
      [],
      ["Retificação", "Retifico o valor do reembolso para R$ 6.012,35."],
    ],
    times: ["2027-07-28T19:06", null],
    original: 654280,
    corrected: 601235,
    verifySource: true,
  },
];

function expectedRows(test, corrected) {
  const merits = test.pages["1"];
  const relief = test.pages["2"];
  const rows = [
    ...merits.merits.map((item, index) => ({
      type: "merit", page: 1, cents: index === 2 ? merits.claimed_cents : null,
      when: null, text: item.request,
    })),
    ...relief.active_requests.map(item => ({
      type: "urgent", page: 2, cents: null, when: minute(item.deadline), text: item.request,
    })),
    { type: "conditional", page: 2, cents: null, when: null },
    { type: "precedent", page: 3, cents: null, when: null, text: test.pages["3"].reference },
  ];
  if (corrected) rows.push({ type: "correction", page: 6, cents: test.pages["6"].corrected_cents, when: null });
  return rows;
}

function verifyRows(actual, test, corrected) {
  const wanted = expectedRows(test, corrected);
  assert.ok(actual.every(row => row.attributes.page !== 5), "An illegible page produced a finding");
  const types = wanted.map(row => row.type).sort();
  assert.deepEqual(actual.map(row => row.attributes.type).sort(), types, "Missing or extra findings");
  for (const type of new Set(types)) {
    const found = actual.filter(row => row.attributes.type === type);
    const expected = wanted.filter(row => row.type === type);
    for (const [index, row] of found.entries()) {
      const { text, ...attributes } = expected[index];
      assert.deepEqual(row.attributes, attributes, `${type} ${index + 1}: wrong page, value or time`);
      if (text) assert.ok(normalize(row.text).includes(normalize(text)), `${type} ${index + 1}: missing ${text}`);
    }
  }
}

async function run(engine) {
  const browser = await engine.launch();
  const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: false });
  const network = [];
  const issues = [];
  const checks = [];
  let step = "startup";

  async function check(label, verify) {
    try {
      await verify();
      checks.push(label);
    } catch (error) {
      issues.push(`${label}: ${error.message.slice(0, 900)}`);
    }
  }

  try {
    await context.route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== "GET" || url.origin !== entry.origin
          || (url.protocol !== "blob:" && !url.pathname.startsWith(entry.pathname))) {
        network.push("Blocked unexpected network access");
        return route.abort();
      }
      return route.continue();
    });
    await context.routeWebSocket("**/*", socket => {
      network.push("Blocked unexpected WebSocket");
      return socket.close();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6500);
    page.on("pageerror", () => network.push("Uncaught browser error"));
    page.on("download", () => network.push("Unexpected download"));
    assert.ok((await page.goto(entry.href)).ok());
    await page.getByRole("navigation").getByRole("button", { name: "Início", exact: true }).waitFor();
    const upload = page.locator('input[type="file"]').first();
    const source = page.locator("main.review .source");
    const caseNames = Object.values(truth.cases).map(test => basename(test.document));
    const listing = () => page.locator("main.queue").getByRole("button").filter({ has: page.locator(".id") });
    const queue = async () => {
      await page.getByRole("navigation").getByRole("button", { name: "Fila", exact: true }).click();
      await page.getByRole("heading", { level: 1, name: /Fila de revisão/ }).waitFor();
      const rows = await listing().evaluateAll(elements => elements.map(row => ({
        id: row.querySelector(".id").textContent,
        file: row.querySelector("b").firstChild.textContent.trim(),
        first: row.getAttribute("data-first-request"),
      })));
      return rows.filter(row => caseNames.includes(row.file));
    };
    const openListed = async filename => {
      const record = (await queue()).find(row => row.file === filename);
      assert.ok(record, `Case absent from the queue: ${filename}`);
      await listing().filter({ has: page.getByText(record.id, { exact: true }) }).click();
      await source.filter({ hasText: filename }).waitFor();
    };
    const stored = () => page.evaluate(() => localStorage.getItem("legalflow:series:reviews:v1"));
    const findings = () => page.locator("main.review [data-find]").evaluateAll(elements =>
      elements.map(element => ({
        attributes: {
          type: element.dataset.find,
          page: Number(element.dataset.page),
          cents: element.dataset.cents ? Number(element.dataset.cents) : null,
          when: element.dataset.when || null,
        },
        text: element.innerText,
      })));
    const scans = () => page.locator("main.review [data-scan-page]").evaluateAll(elements =>
      elements.map(element => Number(element.dataset.scanPage)).sort((a, b) => a - b));
    const importPdf = async (file, displayed = basename(file)) => {
      await upload.setInputFiles(resolve(corpus, file));
      await source.filter({ hasText: displayed }).waitFor({ timeout: 20000 });
    };

    const flow = truth.acceptance.failure_in_batch;
    step = "failure isolation and retry";
    for (const file of flow.ordered_files) {
      if (file.startsWith("failure/")) {
        const previous = await source.allTextContents();
        const previousFindings = await findings();
        await upload.setInputFiles(resolve(corpus, file));
        const message = page.getByRole("status").filter({ hasText: failure });
        await message.waitFor();
        assert.match(await message.ariaSnapshot(), /status/);
        assert.deepEqual(await source.allTextContents(), previous);
        assert.deepEqual(await findings(), previousFindings);
        continue;
      }
      if (!developmentOnly) await importPdf(file);
    }
    const beforeRetry = await queue();
    assert.equal(beforeRetry.length, developmentOnly ? 0 : 2);
    assert.equal(await stored(), null);
    await importPdf(flow.recovery_file);
    const recovered = await queue();
    assert.equal(recovered.length, developmentOnly ? 1 : 3);
    assert.deepEqual(recovered.filter(row => row.file !== basename(flow.recovery_file)), beforeRetry);
    assert.equal(await stored(), null);
    checks.push("Invalid PDF reported independently, retry recovers only the failed file");

    const selected = Object.entries(truth.cases).filter(([, test]) => !developmentOnly || test.split === "development");
    if (!developmentOnly) {
      await check("queue ordering by the first active request", () => {
        const expected = truth.case_priority_order.map(key => ({
          file: basename(truth.cases[key].document),
          first: minute(truth.cases[key].pages["2"].active_requests[0].deadline),
        }));
        assert.deepEqual(recovered.map(({ file, first }) => ({ file, first })), expected);
      });
    }

    step = "source attribution and correction";
    for (const [id, test] of selected) {
      await openListed(basename(test.document));
      const corrected = await findings();
      await check(`${id} ${test.split} corrected findings`, () => verifyRows(corrected, test, true));
      await check(`${id} scans 4 and 5`, async () => assert.deepEqual(await scans(), [4, 5]));
      await check(`${id} request amount is separate from the case amount`, async () => {
        const amount = page.locator('main.review .decision dt:text-is("Valor original") + dd');
        assert.equal(await amount.innerText(), "Indeterminado");
      });
      await importPdf(test.before_correction);
      const original = await findings();
      await check(`${id} ${test.split} original findings`, () => verifyRows(original, test, false));
      await check(`${id} source findings survive correction`, () => {
        assert.ok(original.length, "No original findings to compare");
        assert.deepEqual(corrected.filter(row => row.attributes.type !== "correction"), original);
      });
    }
    assert.equal(await stored(), null, "Importing or correcting must not decide a case");

    await check("81st finding hidden behind capacity blocks approval after confirmation", async () => {
      const file = truncatedPdf();
      await upload.setInputFiles(file);
      await source.filter({ hasText: file.name }).waitFor();
      const rows = await findings();
      assert.equal(rows.length, 80);
      assert.ok(rows.every(row => row.attributes.type === "merit"));
      await page.getByRole("alert").filter({ hasText: /Lista parcial/ }).waitFor();
      assert.match(await page.locator("main.review .decision dl").innerText(), /987,00/);
      const verification = page.getByRole("checkbox", { name: /Conferi a urgência e o valor no original/ });
      await verification.check();
      assert.equal(await verification.isChecked(), true);
      assert.equal(await page.getByRole("button", { name: "Aprovar", exact: true }).isDisabled(), true);
      assert.equal(await page.getByRole("button", { name: "Encaminhar para análise", exact: true }).isEnabled(), true);
      assert.equal(await stored(), null);
    });

    if (!developmentOnly) {
      step = "human referral and identical reimports";
      const test = truth.cases[truth.case_priority_order[0]];
      const filename = basename(test.document);
      await openListed(filename);
      await page.getByRole("button", { name: "Encaminhar para análise", exact: true }).click();
      await page.getByRole("status").getByText("Encaminhado", { exact: true }).waitFor();
      const reviewed = await stored();
      const log = JSON.parse(reviewed);
      assert.equal(log.length, 1);
      assert.equal(log[0].action, "forwarded");
      const originalCase = (await queue()).find(row => row.file === filename);
      await openListed(filename);
      const originalFindings = await findings();
      for (const file of [test.document, "controls/abrigo-renomeado.pdf"]) {
        await importPdf(file, filename);
        await page.getByRole("status").filter({ hasText: /PDF já recebido/ }).waitFor();
        assert.deepEqual(await findings(), originalFindings);
        assert.equal(await stored(), reviewed);
        const listed = await queue();
        assert.equal(listed.length, 3);
        assert.deepEqual(listed.find(row => row.file === filename), originalCase);
        assert.equal(await listing().filter({ hasText: "abrigo-renomeado.pdf" }).count(), 0);
      }
      checks.push("One human referral retained across both reimports");

      for (const test of newReserve) {
        await check(`${test.filename} independent reserve`, async () => {
          await upload.setInputFiles(syntheticPdf(test.filename, test.pages));
          await source.filter({ hasText: test.filename }).waitFor();
          const rows = (await findings()).map(row => row.attributes);
          assert.deepEqual(rows.map(row => row.type).sort(),
            ["correction", "merit", "merit", "merit", "precedent", "urgent", "urgent"]);
          assert.deepEqual(rows.filter(row => row.type === "urgent").map(({ page, when, cents }) => ({ page, when, cents })),
            test.times.map(when => ({ page: 2, when, cents: null })));
          assert.deepEqual(rows.filter(row => row.type === "merit" && row.cents !== null),
            [{ type: "merit", page: 1, when: null, cents: test.original }]);
          assert.deepEqual(rows.filter(row => row.type === "precedent"),
            [{ type: "precedent", page: 3, when: null, cents: null }]);
          assert.deepEqual(rows.filter(row => row.type === "correction"),
            [{ type: "correction", page: 5, when: null, cents: test.corrected }]);
          assert.deepEqual(await scans(), [4]);
          assert.ok(rows.every(row => row.page !== 4), "Blank source page produced a finding");
          if (test.verifySource) {
            const requests = page.locator("main.review [data-requests]");
            assert.match(await requests.innerText(), /não definem prazos judiciais/);
            await requests.locator('[data-find="urgent"][data-when]').getByRole("button", {
              name: "Conferir página 2", exact: true,
            }).click();
            const dialog = page.getByRole("dialog", { name: "Página original" });
            await dialog.getByRole("button", { name: /Fechar.*Página 2/ }).waitFor();
            await page.keyboard.press("Escape");
            await dialog.waitFor({ state: "hidden" });
          }
          assert.equal(await stored(), reviewed);
        });
      }
    }
    assert.deepEqual(network, []);
  } catch (error) {
    issues.push(`${step}: ${error.message.slice(0, 900)}`);
  } finally {
    await context.close();
    await browser.close();
  }
  return { engine: engine.name(), sample: developmentOnly ? "development" : "all", checks, issues };
}

Promise.all([run(chromium), run(webkit)]).then(results => {
  for (const result of results) console.log(JSON.stringify(result));
  process.exitCode = results.every(result => !result.issues.length) ? 0 : 1;
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
