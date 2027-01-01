import {probe} from './probes.mjs'
import vectors from './WWTRPG-009-Vectors-v0.4.json' with {type:'json'}
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import binary from '@sparticuz/chromium';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { start, resolve, snapshot, project, command } from '../../packages/local/engine.ts';
import catalog from './catalog.json' with { type: 'json' };
const out = process.argv[2] || 'dist/observed-b1';
mkdirSync(out, { recursive: true });
const bytes = name => readFileSync('tests/b1/fixtures/' + name + '.json', 'utf8');
async function abortNextWrite(p) {
  // External test interception, disposable worker only. Restore the method immediately.
  await p.workers()[0].evaluate(() => {
    const proto = IDBObjectStore.prototype, put = proto.put;
    proto.put = function (...args) {
      proto.put = put;
      const request = put.apply(this, args);
      this.transaction.abort();
      return request;
    };
  });
}
async function damageCurrent(p, campaign) {
  await p.evaluate(async (key) => {
    const q = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const db = await q(indexedDB.open('west-local-1'));
    const tx = db.transaction('campaigns', 'readwrite'), store = tx.objectStore('campaigns');
    const row = await q(store.get(key));
    row.current.snapshot.paidCaps++;
    await q(store.put(row, key));
    db.close();
  }, campaign);
}
const server = createServer((req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url;
  if (!/^\/(?:assets\/[\w.-]+|(?:index|editor|b1)\.html)$/.test(path)) {
    res.writeHead(404);
    res.end();
    return;
  }
  const local = path === '/b1.html' || /\/assets\/(worker|index)-/.test(path) && !exists(path);
  function exists(p) { try {
    readFileSync('dist/legacy-006' + p);
    return true;
  }
  catch {
    return false;
  } }
  try {
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' })[extname(path)] || 'application/octet-stream');
    res.end(readFileSync(local ? 'dist/b1' + (path === '/b1.html' ? '/index.html' : path) : 'dist/legacy-006' + path));
  }
  catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ executablePath: await binary.executablePath(), args: ['--disable-dev-shm-usage'] });
const errors = [], log = { browser: browser.version(), checks: [], traces: {} };

function pass(name) { log.checks.push(name); console.log('PASS', name); }

async function page(ctx, path = '/b1.html') {
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(base + path);
  return p;
}

async function send(p, b, status = 'ok') {
  const r = await p.evaluate(body => Promise.race([window.send(body), new Promise((_, reject) => setTimeout(() => reject(Error('timeout')), 5000))]), b);
  assert.equal(r.status, status, JSON.stringify(r).slice(0, 200));
  return r;
}

async function dump(p, name = 'west-local-1') {
  return p.evaluate(async (name) => {
    const q = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const db = await q(indexedDB.open(name)), names = [...db.objectStoreNames], tx = db.transaction(names);
    const result = await Promise.all(names.map(async (k) => {
      const s = tx.objectStore(k), [keys, values] = await Promise.all([q(s.getAllKeys()), q(s.getAll())]);
      return [k, Object.fromEntries(keys.map((key, i) => [key, values[i]]))];
    }));
    db.close();
    return Object.fromEntries(result);
  }, name);
}
const wait = (p, sel, t) => p.locator(sel).filter({ hasText: t }).waitFor({ timeout: 6000 });
try {
  const ctx = await browser.newContext();
  const depot = await page(ctx, '/');
  await wait(depot, '#notice', 'Brass Key');
  for (const id of ['save', 'act', 'save', 'west', 'save', 'east']) {
    await depot.click('#' + id);
    if (id === 'west')
      await wait(depot, '#actor', 'Flint');
    if (id === 'act')
      await wait(depot, '#head', '1 · Unsaved');
  }
  await wait(depot, '#head', '1 · Saved');
  const editor = await page(ctx, '/editor.html');
  await wait(editor, '#notice', 'New draft');
  await editor.fill('#notes', 'B1 isolation');
  await editor.click('#save');
  await wait(editor, '#notice', 'Draft saved');
  const legacy = await dump(editor, 'west-006-b');
  assert.equal(Object.keys(legacy.heads).length, 2);
  assert.equal(Object.keys(legacy.drafts).length, 1);
  const p = await page(ctx), other = await page(ctx);
  await p.click('button');
  await wait(p, 'pre', 'Brass Key');
  await p.screenshot({ path: join(out, 'worker.png') });
  const initial = await dump(p);
  for (const k of ['N27', 'N28', 'N29', 'N30'])
    await send(p, { op: 'start', bytes: bytes(k) }, 'invalid');
  await send(p, { op: 'debug' }, 'invalid');
  assert.deepEqual(await dump(p), initial);
  pass('Worker start, four invalid publications, malformed request, no write');
  let first;
  for (const key of ['standard', 'exact']) {
    let session = await start(bytes(key), catalog, key === 'standard' ? 1972 : 1757);
    const campaign = session.origin.ids.campaign;
    const req = (op, extra = {}) => ({ op, campaign, ...extra });
    const exported = async () => (await send(p, req('export'))).data;
    const imported = await send(p, { op: 'import', data: snapshot(session) });
    assert.deepEqual(imported.view, project(session));
    await send(p, { op: 'import', data: snapshot(session) }, 'conflict');
    const foreign=Object.values(initial.campaigns)[0].current.origin.ids
    async function negatives(at){
      const before=await dump(p)
      for(const {id} of vectors.negative.filter(n=>n.at===at&&n.layer==='route')){
        const intent=probe(id,session,foreign,trace[4]?.objects[1].handle ?? session.origin.ids.B,(s,a)=>command(project(s),a))
        const malformed=['N8','N18','N19','N20'].includes(id)
        const reply=await send(p,{op:'act',intent},malformed?'invalid':'ok')
        if(!malformed){
          assert.equal(reply.result.status,['N16','N31'].includes(id)?'retry':['N3','N13'].includes(id)?'stale':'invalid')
          assert.deepEqual(reply.result.view,project(session))
        }
        assert.deepEqual(await exported(),snapshot(session))
        assert.deepEqual(await dump(p),before)
        log.checks.push(key+' '+id)
      }
    }
    const trace = log.traces[key] = [imported.view];
    const sequence = ['accept', 6, 'open', 12, 'take', 6, 0, 'close', 'deliver'];
    for (const [i, what] of sequence.entries()) {
      const v = project(session);
      const intent = command(v, v.actions.find(a => typeof what === 'number' ? a.path?.at(-1) === what : a.verb === what));
      const before = await dump(p);
      if (i === 7)
        await send(other, req('load'));
      if(i!==7) await negatives(i===8?7:i)
      const next = resolve(session, intent);
      const res = await send(p, { op: 'act', intent });
      assert.deepEqual(res.result, next.result);
      assert.equal(res.head, i);
      session = next.session;
      trace.push(res.result.view);
      assert.deepEqual(await exported(), snapshot(session));
      if (i === 7 || i === 8) {
        await abortNextWrite(p);
        await send(p, req('save'), 'storage');
        assert.deepEqual(await dump(p), before);
        assert.deepEqual(await exported(), snapshot(session));
      }
      const saved = await send(p, req('save'));
      assert.equal(saved.head, i + 1);
      const after = await dump(p);
      if (i === 7) {
        await send(other, req('save'), 'conflict');
        assert.deepEqual(await dump(p), after);
        const prev = await send(other, req('load', { previous: true }));
        assert.deepEqual(prev.view, v);
      }
      await p.reload();
      const resumed = await send(p, req('load'));
      assert.deepEqual(resumed.view, project(session));
      const retry = await send(p, { op: 'act', intent });
      assert.equal(retry.result.status, 'retry');
      assert.deepEqual(retry.result.view, resumed.view);
      assert.deepEqual(await exported(), snapshot(session));
      assert.deepEqual(await dump(p), after);
      if (i === 7 || i === 8) {
        const clean = await browser.newContext(), target = await page(clean);
        const data = await exported();
        const bad = structuredClone(data);
        bad.snapshot.issuerCaps++;
        await send(target, { op: 'import', data: bad }, 'invalid');
        assert.deepEqual((await send(target, { op: 'import', data })).view, resumed.view);
        if (i === 7) {
          const delivery = command(resumed.view, resumed.view.actions[0]);
          assert.deepEqual((await send(target, { op: 'act', intent: delivery })).result, resolve(session, delivery).result);
        }
        await clean.close();
      }
    }
    await negatives(8)
    const row = (await dump(p)).campaigns[campaign];
    // R9 and R8 are authentic, independently verified snapshots. Repeat both recovery paths.
    const delivery = row.current.commands.at(-1);
    const readRow = async () => (await dump(p)).campaigns[campaign];
    const prior = req('load', { previous: true });
    for (const actFirst of [false, true]) {
      await send(p, req('save'));
      assert.deepEqual((await readRow()).previous, row.previous);
      await damageCurrent(p, campaign);
      const damaged = await readRow();
      await p.reload();
      await send(p, req('load'), 'invalid');
      const recovered = await send(p, prior);
      assert.equal(recovered.head, 8);
      assert.deepEqual(recovered.view, trace[8]);
      assert.deepEqual((await send(other, prior)).view, recovered.view);
      if (actFirst) await send(p, { op: 'act', intent: delivery });
      await abortNextWrite(p);
      await send(p, req('save'), 'storage');
      assert.deepEqual(await readRow(), damaged);
      assert.deepEqual(await exported(), actFirst ? row.current : row.previous);
      await send(p, req('save'));
      const promoted = await readRow();
      assert.notEqual(promoted.generation, damaged.generation);
      assert.deepEqual(promoted.current, actFirst ? row.current : row.previous);
      assert.deepEqual(promoted.previous, actFirst ? row.previous : null);
      await send(other, req('save'), 'conflict');
      assert.deepEqual(await readRow(), promoted);
      await p.reload();
      assert.deepEqual((await send(p, req('load'))).view, trace[actFirst ? 9 : 8]);
      if (!actFirst) {
        await send(p, prior, 'invalid');
        assert.deepEqual(await readRow(), promoted);
        await send(p, req('save'));
        assert.equal((await readRow()).previous, null);
        const clean = await browser.newContext(), target = await page(clean);
        await send(target, { op: 'import', data: await exported() });
        await send(target, prior, 'invalid');
        for (const tab of [target, p]) {
          await send(tab, { op: 'act', intent: delivery });
          await send(tab, req('save'));
          const pair = (await dump(tab)).campaigns[campaign];
          assert.deepEqual(pair.current, row.current);
          assert.deepEqual(pair.previous, row.previous);
        }
        await clean.close();
      }
      pass(key + (actFirst ? ' recovery after action' : ' immediate promotion, unavailable prior and portable continuation') + ', abort and stale recovery');
    }
    if (!first) first = [campaign, await readRow()];
    else assert.deepEqual((await dump(p)).campaigns[first[0]], first[1]);
    pass(key + ' 10 views and full replay, retries, CAS, previous, IDB abort twice, portable restore, 21 route guard cases');
  }
  assert.deepEqual(await dump(p, 'west-006-b'), legacy);
  assert.deepEqual(errors, []);
  pass('Two campaigns, both legacy slots and GMK draft isolated');
  writeFileSync(join(out, 'browser.json'), JSON.stringify(log, null, 2));
}
finally {
  await browser.close();
  server.close();
}
