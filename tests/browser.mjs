// Local, disposable browser profiles only. Never connect to a user profile.
import { chromium } from 'playwright'
import c from '@sparticuz/chromium'
import { preview } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { cpus, totalmem, platform, arch } from 'node:os'
import assert from 'node:assert/strict'
import { depot } from '../apps/headless/depot.ts'
import * as kit from '../packages/authoring/index.ts'
import { restore, step, request } from '../packages/runtime/index.ts'
const out = process.env.EVIDENCE_DIR || 'dist/observed'
mkdirSync(out, { recursive: true })
const hash = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
const viewport = { width: 1360, height: 960 }
const checks = [],
  errors = [],
  evidence = {
    checks,
    errors,
    viewport,
    base,
    device: [platform(), arch(), cpus()[0]?.model, totalmem()],
    input: 'Playwright mouse and text entry',
  }
function pass(id) {
  checks.push(id)
  console.log('PASS', id)
}
async function profile() {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true })
  ctx.setDefaultTimeout(5000)
  ctx.on('page', (p) =>
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    }),
  )
  return ctx
}
async function open(ctx, editor = false) {
  const p = await ctx.newPage()
  await p.goto(base + (editor ? '/editor.html' : '/'))
  await expect(p, '#notice', editor ? 'New draft' : 'Brass Key')
  return p
}
function expect(p, sel, text) {
  return p.locator(sel).filter({ hasText: text }).first().waitFor({ state: 'visible' })
}
const click = (p, id) => p.locator('#' + id).click()
const shot = (p, id) => p.screenshot({ path: out + '/' + id + '.png', fullPage: true })
async function download(p, id) {
  const [file] = await Promise.all([p.waitForEvent('download'), click(p, id)])
  return JSON.parse(readFileSync(await file.path(), 'utf8'))
}
async function upload(p, id, value) {
  const [chooser] = await Promise.all([
    p.waitForEvent('filechooser'),
    p.locator('label[for="' + id + '"]').click(),
  ])
  await chooser.setFiles({
    name: 'fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)),
  })
}
async function records(p) {
  return p.evaluate(async () => {
    const db = await new Promise((yes, no) => {
      const r = indexedDB.open('west-006-b')
      r.onsuccess = () => yes(r.result)
      r.onerror = no
    })
    const stores = ['heads', 'saves', 'people']
    const data = Object.fromEntries(
      await Promise.all(
        stores.map(async (k) => {
          const st = db.transaction(k).objectStore(k)
          const read = (r) =>
            new Promise((yes, no) => {
              r.onsuccess = () => yes(r.result)
              r.onerror = no
            })
          return [k, await Promise.all([read(st.getAllKeys()), read(st.getAll())])]
        }),
      ),
    )
    db.close()
    return data
  })
}
async function branches(p) {
  for (const [name, status, credit] of [
    ['Deliver', 'complete', 'Yes'],
    ['Rival delivers', 'complete', 'No'],
    ['Destroy', 'failed', 'No'],
  ]) {
    await p.getByRole('button', { name, exact: true }).click()
    await expect(p, '#trial', status)
    await expect(p, '#trial', 'Player credit · ' + credit)
    await p.getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(p, '#trial', 'open')
  }
}
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || (await c.executablePath()),
    args: ['--disable-dev-shm-usage'],
  })
  evidence.browser = browser.version()
  console.log(evidence)
  const ctx = await profile(),
    p = await open(ctx)
  await click(p, 'save')
  await expect(p, '#head', '0 · Saved')
  await click(p, 'west')
  await expect(p, '#actor', 'Flint')
  await click(p, 'save')
  await expect(p, '#head', '0 · Saved')
  await click(p, 'east')
  await expect(p, '#actor', 'Brass Key')
  const baseline = await records(p)
  assert.deepEqual(baseline.heads[0], ['east', 'west'])
  assert.equal(baseline.people[0].length, 2)
  evidence.stores = { before: hash(baseline), keys: baseline.saves[0], heads: baseline.heads[1] }
  const e = await open(ctx, true)
  for (let i = 0; i < 8; i++) await e.locator('#records button').nth(i).click()
  await e.locator('#cargo').selectOption('depot:decoy')
  await click(e, 'preview')
  await branches(e)
  await click(e, 'close')
  await e.locator('#cargo').selectOption('depot:cargo')
  await e.locator('#records button').nth(3).click()
  await e.locator('#name').fill('Dispatch warehouse')
  await e.locator('h1').click()
  await e.locator('#notes').fill('PRIVATE_006_B_EAST')
  await click(e, 'stairs')
  await click(e, 'validate')
  await expect(e, '#issues', 'depot:site.stairs')
  const invalid = depot()
  kit.edit(invalid, 'site', 'depot:site', (r) => (r.stairs = []))
  const issue = kit.validate(invalid).issues[0]
  assert.equal(
    await e.locator('#issues button').first().textContent(),
    issue.record + '.' + issue.path + ' · ' + issue.message,
  )
  evidence.issue = issue
  await e.locator('#records button').nth(1).click()
  await e.locator('#issues button').first().click()
  assert.equal(await e.locator('#name').inputValue(), 'Dispatch warehouse')
  await click(e, 'stairs')
  await click(e, 'validate')
  await expect(e, '#issues', '8 references')
  await click(e, 'save')
  await expect(e, '#notice', 'Draft saved')
  await click(e, 'new')
  await click(e, 'load')
  await expect(e, '#notice', 'Draft reopened')
  assert.equal(await e.locator('#notes').inputValue(), 'PRIVATE_006_B_EAST')
  pass('B7.1 eight linked slots, edit, diagnostic navigation and repair')
  await click(e, 'preview')
  await branches(e)
  await e.locator('#name').fill('West Storehouse')
  await e.locator('h1').click()
  await expect(e, '#trial', 'Draft changed')
  await click(e, 'preview')
  await expect(e, '#trial', 'West Storehouse')
  await shot(e, 'editor')
  const packed = await download(e, 'export')
  assert.deepEqual(packed, kit.publish(depot()))
  assert(!JSON.stringify(packed).includes('PRIVATE'))
  evidence.module = hash(packed)
  await click(e, 'close')
  await upload(e, 'import', packed)
  await expect(e, '#issues', '8 references')
  assert.equal(await e.locator('#notes').inputValue(), '')
  await upload(e, 'import', JSON.parse(readFileSync('tests/missing-guard.json', 'utf8')))
  await expect(e, '#notice', 'missing-reference')
  assert.deepEqual(await download(e, 'export'), packed)
  const fresh = await profile(),
    other = await open(fresh)
  await upload(other, 'module', packed)
  await expect(other, '#moduleState', '8 records · 8 references')
  await branches(other)
  await upload(other, 'module', JSON.parse(readFileSync('tests/missing-guard.json', 'utf8')))
  await expect(other, '#moduleState', 'missing-reference')
  await expect(other, '#trial', 'open')
  pass('B7.2 private draft, stale/restart, clean catalog, three branches and module parity')
  await p.reload()
  await expect(p, '#head', '0 · Saved')
  const same = await records(p)
  assert.deepEqual(same, baseline)
  evidence.stores.afterEditor = hash(same)
  pass('B7.3 editor isolation across two saves, heads and definitions')
  const second = await open(ctx)
  await click(p, 'act')
  await expect(p, '#head', '1 · Unsaved')
  // Change only the next worker save request to the test abort path.
  await p.evaluate(() => {
    const post = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (msg, ...args) {
      if (msg.op === 'save') {
        msg.op = 'abort'
        Worker.prototype.postMessage = post
      }
      return post.call(this, msg, ...args)
    }
  })
  await click(p, 'save')
  await expect(p, '#notice', 'Transaction aborted')
  assert.deepEqual(await records(p), baseline)
  assert.equal((await download(p, 'export')).revision, 1)
  await p.reload()
  await expect(p, '#head', '0 · Saved')
  await click(p, 'act')
  await expect(p, '#head', '1 · Unsaved')
  await click(p, 'save')
  await expect(p, '#head', '1 · Saved')
  const saved = await records(p)
  await click(second, 'act')
  await expect(second, '#head', '1 · Unsaved')
  await click(second, 'save')
  await expect(second, '#notice', 'Save conflict')
  assert.deepEqual(await records(p), saved)
  await second.reload()
  await expect(second, '#head', '1 · Saved')
  pass('B7.4 abort after staged head, unsaved export, stale writer rejection and reload')
  const midpoint = await download(p, 'export')
  await shot(p, 'player')
  for (const [candidate, error] of [
    ['{', 'Not saved'],
    [{ ...midpoint, format: 'v999' }, 'Unsupported save'],
    [{ ...midpoint, rules: {} }, 'Rules dependency'],
    [{ ...midpoint, clock: 87 }, 'Snapshot mismatch'],
  ]) {
    await upload(p, 'restore', candidate)
    await expect(p, '#notice', error)
    assert.deepEqual(await records(p), saved)
  }
  const missing = structuredClone(midpoint)
  missing.scene.module.manifest.dependencies = []
  await upload(p, 'restore', missing)
  await expect(p, '#notice', 'base-pin-required')
  assert.deepEqual(await records(p), saved)
  await upload(other, 'restore', midpoint)
  await expect(other, '#head', '1 · Saved')
  assert.deepEqual(await download(other, 'export'), midpoint)
  let oracle = restore(midpoint)
  for (const [action, n] of [
    ['pick', 2],
    ['finish', 3],
  ]) {
    oracle = step(oracle, request(oracle, action)).state
    for (const page of [p, other]) {
      await click(page, 'act')
      await expect(page, '#head', n + ' · Unsaved')
      assert.deepEqual(await download(page, 'export'), oracle)
      await click(page, 'save')
      await expect(page, '#head', n + ' · Saved')
    }
  }
  await p.reload()
  await expect(p, '#head', '3 · Saved')
  assert.deepEqual(await download(p, 'export'), oracle)
  const end = await records(p)
  assert.deepEqual(end.saves[1][0], restore(end.saves[1][0]))
  assert.equal(end.saves[1][0].revision, 2)
  assert.deepEqual(end.saves[0], ['east/2', 'east/3', 'west/0'])
  evidence.stores.final = { heads: end.heads[1], keys: end.saves[0], hash: hash(end) }
  evidence.final = {
    clock: oracle.clock,
    revision: oracle.revision,
    door: oracle.door,
    rng: oracle.rng,
  }
  await shot(p, 'outcome')
  pass(
    'B7.5 malformed, incompatible and missing pins rejected, cross-profile restore, headless parity',
  )
  assert.deepEqual(errors, [])
} finally {
  writeFileSync(out + '/browser.json', JSON.stringify(evidence, null, 2))
  await browser?.close()
  await server.close()
}
