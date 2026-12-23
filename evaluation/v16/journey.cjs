// Run with Playwright 1.62.1: node evaluation/v16/journey.cjs <entry URL> [historic URL].
// Use a trusted static build on loopback or the published, versioned HTTPS URL.
const assert = require('node:assert/strict')
const { readFile } = require('node:fs/promises')
const { performance } = require('node:perf_hooks')
const { chromium, webkit } = require('playwright')
const oracle = require('./oracle.json')

const entry = new URL(process.argv[2])
assert.ok(entry.protocol === 'https:' || (entry.protocol === 'http:' && entry.hostname === '127.0.0.1'))
assert.ok(!entry.username && !entry.password && !entry.search && !entry.hash)
assert.equal(require('playwright/package.json').version, oracle.execution.playwright)

const direct = new URL('#pilot', entry)
const historical = process.argv[3] ? new URL(process.argv[3]) : null
if (historical) {
  assert.equal(historical.origin, entry.origin)
  assert.ok(!historical.username && !historical.password && !historical.search && !historical.hash)
}
const legacyKey = 'legalflow:reviews:v1'
const legacyRecord = JSON.stringify([
  { key: 'sample:1:1', at: '2026-02-03T04:05:06.000Z', action: 'forwarded', original: null, cents: null },
])
const localAssets = /\.(?:css|js|mjs|svg|png|webp|ico|woff2?|ttf|wasm|json|pdf)(?:$)/i
const rounded = (amount, scale = 100) => Math.round(amount * scale) / scale

async function session(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 850 },
    acceptDownloads: true,
    serviceWorkers: 'block',
  })
  const blocked = []
  const errors = []
  const reads = []
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const isEntry = url.pathname === entry.pathname || url.pathname === historical?.pathname
    const sameOrigin = url.origin === entry.origin && !url.search
    const readOnly = request.method() === 'GET' && request.postData() === null
    if (sameOrigin && readOnly && (isEntry || localAssets.test(url.pathname))) {
      reads.push(url.pathname)
      return route.continue()
    }
    blocked.push([request.method(), url.origin, request.resourceType()])
    return route.abort()
  })
  await context.routeWebSocket(/.*/, socket => {
    blocked.push(['WebSocket'])
    socket.close()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(4500)
  page.on('pageerror', error => errors.push(error.name))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(String(response.status()) + ' ' + new URL(response.url()).pathname)
  })
  const store = () => page.evaluate(async () => ({
    local: Object.entries(localStorage),
    session: Object.entries(sessionStorage),
    indexedDB: await indexedDB.databases(),
    cache: await caches.keys(),
  }))
  const verify = async (local = []) => {
    assert.deepEqual(await store(), { local, session: [], indexedDB: [], cache: [] }, 'browser persistence')
    assert.deepEqual(await context.cookies(), [], 'cookies')
    assert.deepEqual(blocked, [], 'network requests outside the static asset policy')
    assert.deepEqual(errors, [], 'browser or HTTP errors')
    assert.ok(reads.length >= 1, 'static journey was loaded')
    return reads.length
  }
  return { context, page, get: id => page.getByTestId(id), verify }
}

async function open(page, url) {
  const response = await page.goto(url.href)
  assert.ok(response && response.ok(), 'entry response')
}

async function legacyHistory(page, seed = false) {
  if (seed) {
    await open(page, historical)
    await page.locator('.welcome').waitFor()
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [legacyKey, legacyRecord])
    await page.reload()
  }
  await page.getByRole('button', { name: /^(histórico|history)$/i }).click()
  const eventTime = await page.locator('.record time').getAttribute('datetime')
  assert.equal(eventTime, JSON.parse(legacyRecord)[0].at)
  assert.match(await page.locator('.record ol').innerText(), /encaminhado|referred/i)
  assert.equal(await page.evaluate(key => localStorage.getItem(key), legacyKey), legacyRecord)
}

async function watchPilotStorage(context) {
  await context.addInitScript(path => {
    if (location.pathname !== path) return
    window.qaStorageWrites = []
    for (const method of ['setItem', 'removeItem', 'clear']) {
      const implementation = Storage.prototype[method]
      Storage.prototype[method] = function (...argumentsList) {
        window.qaStorageWrites.push(method)
        return implementation.apply(this, argumentsList)
      }
    }
  }, entry.pathname)
}

async function visibleFocus(target) {
  const canSee = await target.evaluate(node => {
    const style = getComputedStyle(node)
    const bounds = node.getBoundingClientRect()
    const visibleIndicator = (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0)
      || style.boxShadow !== 'none'
    return visibleIndicator && bounds.width > 0 && bounds.height > 0
      && bounds.bottom > 0 && bounds.top < innerHeight
  })
  assert.ok(canSee, 'keyboard focus is visible for ' + target)
}

async function tabTo(page, target, engine) {
  const key = engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate(node => node === document.activeElement)) {
      await visibleFocus(target)
      return
    }
    await page.keyboard.press(key)
  }
  assert.fail('no keyboard route to ' + target)
}

async function integer(get, id, expected) {
  const value = await get(id).innerText()
  assert.equal(Number(value.match(/-?\d+/)?.[0]), expected, id + ' = ' + value)
}

async function metrics(get, expected) {
  for (const [id, value] of Object.entries(expected)) await integer(get, id, value)
}

async function readNumber(get, id, lang) {
  if (!(await get(id).isVisible())) return null
  const text = await get(id).innerText()
  const serialized = text.match(/[-−]?\s*\d[\d,.]*/)?.[0] ?? ''
  if (!serialized) return null
  const localized = lang === 'pt' ? serialized.replaceAll('.', '').replace(',', '.') : serialized.replaceAll(',', '')
  return Number(localized.replace('−', '-').replaceAll(' ', ''))
}

async function economy(get, expected, lang) {
  const fields = { net: 'netBenefit', capacity: 'capacityValue', cost: 'totalCost', benefit: 'realizableBenefit', hours: 'releasedHours' }
  for (const [testId, field] of Object.entries(fields)) {
    assert.equal(await readNumber(get, testId, lang), expected[field], 'economics ' + field)
  }
  const roi = expected.roi === null ? null : rounded(expected.roi * 100)
  assert.equal(await readNumber(get, 'roi', lang), roi, 'ROI percentage')
}

async function checkLiveStatus(get) {
  assert.ok(await get('status').evaluate(node => Boolean(node.closest('[role="status"], [role="alert"], [aria-live="polite"], [aria-live="assertive"]'))),
    'operation status uses a live region')
}

async function checkReflow(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal page overflow')
}

async function checkTextContrast(target) {
  const ratio = await target.evaluate(node => {
    const channels = color => color.match(/[\d.]+/g).map(Number)
    const luminance = color => channels(color).slice(0, 3)
      .map(value => value / 255)
      .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
      .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
    let background
    for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
      const candidate = getComputedStyle(ancestor).backgroundColor
      const values = channels(candidate)
      if (values.length === 3 || values[3] === 1) {
        background = candidate
        break
      }
    }
    const pair = [luminance(getComputedStyle(node).color), luminance(background ?? 'rgb(255, 255, 255)')]
    return (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05)
  })
  assert.ok(ratio >= 4.5, 'text contrast at least 4.5:1 for ' + target)
}

async function downloadJson(page, get) {
  const downloadEvent = page.waitForEvent('download')
  await get('export').click()
  const download = await downloadEvent
  assert.match(download.url(), /^blob:/, 'export runs locally in the browser')
  assert.match(download.suggestedFilename(), /\.json$/i)
  assert.equal(await download.failure(), null)
  return JSON.parse(await readFile(await download.path(), 'utf8'))
}

function verifyExport(summary, profile, fault, decision, expectedEconomy) {
  assert.equal(summary.version, 'v' + oracle.version.split('.')[0])
  assert.equal(summary.simulation, true)
  assert.equal(summary.client, profile)
  assert.equal(summary.role, 'lawyer')
  assert.equal(summary.fault, fault)
  assert.equal(summary.omission, true)
  assert.equal(summary.corrected, true)
  assert.equal(summary.decision, decision)
  assert.deepEqual(summary.metrics, oracle.operational.recovered)
  assert.equal(summary.checked, true)
  assert.equal(summary.reason, 'source')
  assert.equal(summary.records.length, oracle.operational.sourceCases.length)
  for (const expected of oracle.operational.sourceCases) {
    const actual = summary.records.find(item => item.id === expected.id)
    assert.ok(actual, 'missing exported record ' + expected.id)
    assert.equal(actual.page, expected.page, 'exported physical page for ' + actual.id)
    assert.equal(actual.priority, expected.urgent ? 'urgent' : 'normal')
    assert.equal(actual.kind, expected.category, 'exported legal category for ' + actual.id)
    assert.ok(actual.source.trim(), 'source evidence for ' + actual.id)
  }
  assert.equal(summary.assumptions.volume, expectedEconomy.volumeMonthly)
  assert.equal(summary.assumptions.adoption, 75)
  assert.equal(summary.assumptions.conversion, 60)
  assert.equal(summary.assumptions.minutes, 8)
  for (const field of ['net', 'capacity', 'cost', 'benefit', 'roi', 'hours']) {
    assert.equal(typeof summary.economics[field], 'number', 'numeric export ' + field)
  }
  assert.equal(summary.economics.net, expectedEconomy.netBenefit)
  assert.equal(summary.economics.capacity, expectedEconomy.capacityValue)
  assert.equal(summary.economics.cost, expectedEconomy.totalCost)
  assert.equal(summary.economics.benefit, expectedEconomy.realizableBenefit)
  assert.equal(summary.economics.hours, expectedEconomy.releasedHours)
  assert.equal(rounded(summary.economics.roi), rounded(expectedEconomy.roi * 100))
  const recovery = fault === 'before' ? 'recovered' : 'acknowledged'
  assert.deepEqual(summary.events, ['start-' + fault, recovery, 'fix', 'corrected', 'repeated', 'repeated', decision])
  assert.ok(typeof summary.limits === 'string' && summary.limits.trim().length > 0)
}

async function controls(browser, width, lang, activeSession) {
  const isolated = await session(browser, width)
  const { page, get } = isolated
  try {
    await open(page, direct)
    await metrics(get, { records: 0, urgent: 0, duplicates: 0 })
    assert.equal(await get('role').inputValue(), 'analyst')
    assert.equal(await get('client').inputValue(), 'bank')
    if (lang === 'en') await get('lang').click()
    await economy(get, oracle.economics.bank_base, lang)
    await get('adoption').fill('0')
    await economy(get, oracle.economics.bank_zero_adoption, lang)
    await get('adoption').fill('75')
    await get('initial').fill('0')
    await get('monthly').fill('0')
    await economy(get, oracle.economics.bank_zero_cost, lang)
    await get('initial').fill('2200')
    await get('monthly').fill('220')
    await get('volume').fill('150')
    await economy(get, oracle.economics.bank_half_volume, lang)
    for (const { value } of oracle.economics.invalidInputs) {
      const field = get('volume')
      await field.fill(value)
      await get('error').waitFor({ state: 'visible' })
      assert.match(await get('error').innerText(), /\p{L}{3,}/u, 'textual error')
      await checkTextContrast(get('error'))
      assert.ok(await field.evaluate(node => Boolean(node.labels?.length || node.getAttribute('aria-label'))), 'editable premise has a label')
      assert.equal(await field.getAttribute('aria-invalid'), 'true')
      assert.equal(await field.getAttribute('aria-describedby'), await get('error').getAttribute('id'))
      assert.equal(await get('error').getAttribute('role'), 'alert')
      assert.equal(await readNumber(get, 'net', lang), null, 'invalid premise cannot show a valid result')
    }
    await get('volume').fill('300')
    await get('error').waitFor({ state: 'hidden' })
    await economy(get, oracle.economics.bank_base, lang)
    await get('fault').selectOption('none')
    await get('omit').uncheck()
    await get('start').click()
    await metrics(get, oracle.operational.recovered)
    await get('role').selectOption('lawyer')
    assert.ok(await get('expand').isDisabled(), 'unreviewed sources cannot be expanded')
    await get('reason').selectOption('source')
    await get('correct').click()
    await get('volume').fill('150')
    assert.ok(await get('expand').isDisabled(), 'negative result cannot be expanded')
    for (const [field, value] of Object.entries({ volume: 801, adoption: 1, conversion: 5, minutes: 11, initial: 4, monthly: 0 })) {
      await get(field).fill(String(value))
    }
    await economy(get, { netBenefit: 0, capacityValue: 80.1, totalCost: 4, realizableBenefit: 4, releasedHours: 1.6, roi: 0 }, lang)
    assert.ok(await get('expand').isDisabled(), 'rounded break-even cannot permit expansion')
    await get('stop').click()
    assert.match(await get('decision').innerText(), lang === 'pt' ? /interromp/i : /stop/i)
    assert.equal(await activeSession.get('role').inputValue(), 'analyst', 'roles isolated across contexts')
    await metrics(activeSession.get, { urgent: 0, pending: 0 })
    await isolated.verify()
  } finally {
    await isolated.context.close()
  }
}

async function runJourney(browser, engine, width, lang) {
  const active = await session(browser, width)
  const { page, get } = active
  const fault = (width === 320) === (lang === 'pt') ? 'before' : 'after'
  const profile = lang === 'pt' ? 'bank' : 'firm'
  const expectedEconomy = oracle.economics[profile === 'bank' ? 'bank_base' : 'law_firm_base']
  const started = performance.now()
  try {
    if (historical) {
      await legacyHistory(page, true)
      await watchPilotStorage(active.context)
    }
    await open(page, entry)
    if (lang === 'en') await page.getByRole('button', { name: 'EN', exact: true }).click()
    await tabTo(page, get('launch'), engine)
    await page.keyboard.press('Enter')
    await get('start').waitFor()
    assert.match(new URL(page.url()).hash, /^#pilot(?:-en)?$/)
    assert.match(await page.locator('html').getAttribute('lang'), new RegExp('^' + lang + '(?:-|$)', 'i'))
    await checkReflow(page)
    await checkTextContrast(get('start'))
    await checkTextContrast(get('status'))
    await get('client').selectOption(profile)
    await economy(get, expectedEconomy, lang)
    assert.equal(await get('role').inputValue(), 'analyst')
    await get('fault').selectOption(fault)
    assert.ok(await get('omit').isChecked())
    await tabTo(page, get('start'), engine)
    await page.keyboard.press('Enter')
    await checkLiveStatus(get)
    await metrics(get, { records: fault === 'before' ? 2 : 3, pending: 1, urgent: 0, duplicates: 0 })
    const interrupted = await get('status').innerText()
    assert.match(interrupted, /U-01/)
    assert.ok(await get('correct').isDisabled(), 'analyst cannot approve the source')
    assert.ok(await get('expand').isDisabled(), 'analyst cannot expand a pilot')
    await get('retry').click()
    const reconciled = await get('status').innerText()
    const recoveryText = fault === 'before' ? /registro recuperado|missing record recovered/i : /confirmação recuperada|acknowledgement recovered/i
    assert.match(reconciled, recoveryText, 'recovery distinguishes the missing record and the lost acknowledgement')
    await metrics(get, { records: 3, pending: 0, urgent: 0, duplicates: 0 })
    await controls(browser, width, lang, active)
    await get('role').selectOption('lawyer')
    assert.ok(await get('retry').isDisabled(), 'lawyer cannot resend the batch')
    assert.ok(await get('expand').isDisabled(), 'critical omission blocks expansion despite positive net')
    assert.ok(await get('export').isDisabled(), 'no export before human decision')
    for (const { id, page: pageNumber } of oracle.operational.sourceCases) {
      const source = get('source-' + id)
      const evidence = await source.innerText()
      assert.match(evidence, new RegExp(id))
      assert.match(evidence, new RegExp('(?:página|pág\\.|page|p\\.)\\s*' + pageNumber + '\\b', 'iu'))
      await checkTextContrast(source.locator('p'))
      await checkTextContrast(source.locator('span'))
    }
    await get('fix').click()
    assert.match(await get('decision').innerText(), lang === 'pt' ? /corrig/i : /fix|correct/i)
    await get('reason').selectOption('source')
    await get('correct').click()
    await metrics(get, oracle.operational.recovered)
    await get('role').selectOption('analyst')
    for (let attempt = 0; attempt < 2; attempt++) {
      await get('retry').click()
      await metrics(get, oracle.operational.recovered)
    }
    await get('role').selectOption('lawyer')
    await get('expand').click()
    const summary = await downloadJson(page, get)
    verifyExport(summary, profile, fault, 'expand', expectedEconomy)
    await get('reset').click()
    await metrics(get, { records: 0, pending: 3, urgent: 0, duplicates: 0 })
    assert.ok(await get('export').isDisabled(), 'reset removes the prior decision')
    assert.match(await page.locator('html').getAttribute('lang'), new RegExp('^' + lang + '(?:-|$)', 'i'))
    assert.equal(await get('client').inputValue(), 'bank')
    await get('start').click()
    if (historical) assert.deepEqual(await page.evaluate(() => window.qaStorageWrites), [])
    await page.reload()
    await metrics(get, { records: 0, pending: 3, urgent: 0, duplicates: 0 })
    await checkReflow(page)
    if (historical) {
      assert.deepEqual(await page.evaluate(() => window.qaStorageWrites), [])
      await get('reset').click()
      assert.equal(await page.evaluate(key => localStorage.getItem(key), legacyKey), legacyRecord)
      assert.deepEqual(await page.evaluate(() => window.qaStorageWrites), [])
      await page.getByRole('link', { name: 'v10.5', exact: true }).click()
      await page.waitForURL(historical.href)
      await legacyHistory(page)
    }
    const reads = await active.verify(historical ? [[legacyKey, legacyRecord]] : [])
    return { engine, width, lang, profile, fault, historical: Boolean(historical), elapsedMs: Math.round(performance.now() - started), staticReads: reads }
  } finally {
    await active.context.close()
  }
}

async function run(engine) {
  const browser = await engine.launch()
  const outcomes = []
  try {
    for (const width of oracle.execution.widths) {
      for (const lang of oracle.execution.languages) {
        try {
          const result = await runJourney(browser, engine.name(), width, lang)
          outcomes.push({ ...result, result: 'passed' })
        } catch (error) {
          outcomes.push({ engine: engine.name(), width, lang, result: 'failed', error: error.stack })
        }
      }
    }
    return outcomes
  } finally {
    await browser.close()
  }
}

Promise.all([run(chromium), run(webkit)]).then(results => {
  const outcomes = results.flat()
  console.log(JSON.stringify({ target: entry.href, results: outcomes }, null, 2))
  if (outcomes.some(row => row.result === 'failed')) process.exitCode = 1
}).catch(error => {
  console.error(error)
  process.exitCode = 1
})
