import {probe} from './probes.mjs'
// Run from the repository root, with native or compiled as first argument.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const compiled = process.argv[2] === 'compiled';
const pkg = name => import((compiled ? '../../dist/' : '../../') + 'packages/local/' + name + (compiled ? '.js' : '.ts'));
const { start, resolve, project, restore, snapshot, command } = await pkg('engine');
const { validate, load, publish, template, quote, digest } = await pkg('publication');
const { charge, quiet } = await pkg('clock');
const { pickup, cleared, handoff } = await pkg('guards');
const read = name => readFileSync('tests/b1/' + name, 'utf8');
const catalog = JSON.parse(read('catalog.json')), oracle = JSON.parse(read('oracle.json'));
const vectors = JSON.parse(read('WWTRPG-009-Vectors-v0.4.json'));
const source = key => read('fixtures/' + key + '.json');
const report = { mode: compiled ? 'compiled' : 'native', paths: {}, negative: [] };
assert.equal(await digest(read('SHA256SUMS')), template().authority);
for (const [a, b, n, d, r, s, floor] of vectors.quotes)
  assert.equal(quote(a, b, n, d, r, s), floor);
for (const row of vectors.durationControls) {
  let t = 0;
  for (let i = 0; i < row.roundsCompleted; i++)
    t = charge(t, row.mode);
  assert.equal(t, row.elapsedDelta);
}
assert.throws(() => charge(0, 'regional'));
for (const b of vectors.boundaries) {
  const mode = b.activity === 'annex' ? 'dungeon' : 'settlement';
  assert.equal(charge(b.startSeconds, mode), b.endSeconds);
  const checks = mode === 'dungeon' ? [quiet({ 1: 1972, 2: 2187, 12: 1757 }[b.faces[0]])] : [];
  assert.deepEqual(checks.map(c => c.face), b.faces);
  assert.equal(checks.filter(c => c.eligibilityChecks).length, b.eligibilityChecks);
  assert.ok(checks.every(c => c.spawned === 0));
}
const act = (s, a) => command(project(s), a);

function ok(s, c) {
  const r = resolve(s, c);
  assert.equal(r.result.status, 'ok');
  return r.session;
}

function inert(s, c, status = 'invalid') {
  const prior = snapshot(s), v = project(s), r = resolve(s, c);
  assert.equal(r.result.status, status);
  assert.equal(r.session, s);
  assert.deepEqual(snapshot(s), prior);
  assert.deepEqual(r.result.view, v);
  if (status === 'retry')
    assert.equal(r.result.committedRevision, c.revision + 1);
}

function inspect(s, expected) {
  const { label, ...fields } = expected;
  for (const [k, value] of Object.entries(fields))
    assert.deepEqual(s.state[k], value, label + ' ' + k);
  const v = project(s), h = s.origin.ids;
  for (const k of ['x', 'physicalZone', 'roundOrdinal', 'primaryRemaining', 'elapsedSeconds', 'distanceUsedFt', 'closeEligible', 'contract'])
    assert.equal(v[k], fields[k], k);
  assert.equal(v.policy, fields.boundPrimary ? 'dungeon' : 'unbound');
  assert.equal(v.inventory.length, Number(fields.A === 'Brass Key'));
  assert.equal(v.caps, fields.leaderCaps);
  assert.equal(!!v.receipt, !!fields.receipt);
  assert.equal(!!v.contact, v.x === 0);
  assert.equal(!!v.door, [6, 7].includes(v.x));
  assert.equal(v.objects.length, v.x === 12 ? fields.A === 'shelf' ? 2 : 1 : 0);
  assert.doesNotMatch(JSON.stringify(v), /relay:|issuerCaps|reserved|eligibilityChecks|dp6Draws|word|authorized|parcel-a/);
  if (v.x !== 12)
    assert(!JSON.stringify(v).includes(h.B));
  if (fields.A === 'shelf' && v.x !== 12)
    assert(!JSON.stringify(v).includes(h.A));
  assert.equal(s.state.events.every((e, i) => e.seq === i + 1), true);
}
const sequence = ['accept', 6, 'open', 12, 'take', 6, 0, 'close', 'deliver'];

function next(s, what) {
  const a = project(s).actions.find(a => typeof what === 'number' ? a.path?.at(-1) === what : a.verb === what);
  assert(a, 'missing ' + what);
  return act(s, a);
}

function abort(s, c, kind) {
  const before = snapshot(s), push = Array.prototype.push;
  // In the isolated Node test only, interrupt immediately after a staged event.
  try {
    Array.prototype.push = function (...items) {
      const result = push.apply(this, items);
      if (items[0]?.kind === kind)
        throw Error('forced abort');
      return result;
    };
    assert.throws(() => resolve(s, c), /forced abort/);
  }
  finally {
    Array.prototype.push = push;
  }
  assert.deepEqual(snapshot(s), before);
}
const events = ['created', 'accepted reserved charged reset', 'moved', 'opened', 'moved', 'held', 'moved', 'moved', 'charged quiet reset', 'received credited claimed paid charged reset'];
const archives = {};
for (const key of ['standard', 'exact']) {
  const bytes = source(key);
  assert.equal((await publish(template(key === 'exact'))).bytes, bytes);
  await assert.rejects(load(bytes + ' ', catalog));
  await assert.rejects(load(bytes, {}));
  assert.throws(() => validate({ ...template(), notes: 'draft' }));
  const s0 = await start(bytes, catalog, key === 'standard' ? 1972 : 1757);
  const states = [s0], rows = oracle.paths[key];
  for (let i = 0; i < 10; i++) {
    const s = states[i];
    inspect(s, rows[i]);
    assert.deepEqual(s.state.events.filter(e => e.revision === i).map(e => e.kind), events[i].split(' '));
    for (const e of s.state.events.filter(e => e.revision === i)) {
      assert.equal(e.roundOrdinal, rows[Math.max(0, i - 1)].roundOrdinal);
      assert.equal(e.policy, [1, 9].includes(i) ? 'settlement' : i >= 5 ? 'dungeon' : 'unbound');
      assert.equal(e.elapsedSeconds, ['charged', 'quiet', 'reset'].includes(e.kind) ? rows[i].elapsedSeconds : rows[Math.max(i - 1, 0)].elapsedSeconds);
    }
    const loaded = await restore(snapshot(s), catalog);
    assert.deepEqual(loaded, s);
    if (i === 9)
      break;
    const c = next(s, sequence[i]);
    if (i === 7)
      abort(s, c, 'quiet');
    if (i === 8)
      abort(s, c, 'paid');
    const after = ok(s, c);
    assert.deepEqual(ok(loaded, c), after);
    inert(after, c, 'retry');
    inert(after, { ...c, revision: i + 1 }, 'conflict');
    inert(after, { ...c, command: crypto.randomUUID() }, 'stale');
    states.push(after);
  }
  archives[key] = states;
  const end = states[9], check = end.state.events.find(e => e.kind === 'quiet');
  assert.equal(check.face, key === 'standard' ? 1 : 12);
  assert.equal(check.eligibilityChecks, Number(key === 'standard'));
  assert.equal(check.spawned, 0);
  inert(end, end.commands[7], 'retry');
  inert(states[8], act(states[8], { verb: 'close' }));
  for (const mutate of [x => x.snapshot.issuerCaps++, x => x.snapshot.word++, x => x.commands.pop(),
    x => x.origin.pin = 'a'.repeat(64), x => x.origin.ids.B = x.origin.ids.A, x => x.origin.bytes += ' ',
    x => x.commands[1].action.path = [12], x => x.snapshot.events.reverse()]) {
    const data = snapshot(end);
    mutate(data);
    await assert.rejects(restore(data, catalog));
  }
  report.paths[key] = states.map(s => ({ state: s.state, view: project(s) }));
  // Every possible next endpoint on each leg. Rejections must leave a continuation.
  let s = s0;
  for (let guard = 0; guard < 32; guard++) {
    const v = project(s), x = v.x;
    const possible = v.actions.filter(a => a.verb === 'walk').map(a => a.path.at(-1));
    const east = s.state.roundOrdinal === 2 && s.state.A === 'shelf';
    const remaining = s.state.roundOrdinal !== 2 ? 0 : east ? (v.x < 6 ? 6 : v.door && !v.door.open ? 6 : 12) - x : x;
    assert.deepEqual(possible, Array.from({ length: remaining }, (_, j) => x + (east ? 1 : -1) * (j + 1)));
    for (const a of v.actions)
      if (a.path) {
        const n = ok(s, act(s, a));
        assert.equal(n.state.distanceUsedFt, s.state.distanceUsedFt + 5 * a.path.length);
        assert.equal(n.state.elapsedSeconds, 600);
        assert(project(n).actions.length);
      }
    for (const path of [[x], [x, x + 1], [x + 1, x], [x - 1, x], [], [x + 2], [x - 2]]) {
      inert(s, { ...act(s, { verb: 'close' }), action: { verb: 'walk', path } });
    }
    for (const delta of [-1, 1])
      if (!possible.includes(x + delta))
        inert(s, { ...act(s, { verb: 'close' }), action: { verb: 'walk', path: [x + delta] } });
    if (!v.actions.length)
      break;
    s = ok(s, act(s, v.actions[0]));
    s = await restore(snapshot(s), catalog);
    if (s.state.closeEligible)
      assert.equal(s.state.distanceUsedFt, 120);
  }
  inspect(s, rows[9]);
  assert.equal(s.state.revision, 29);
}
const pure = {
  N21: [() => pickup(0, 1), () => pickup(1, 1), 'leader-grip'],
  N22: [() => handoff(true, 0, 20, 40), () => handoff(true, 1, 20, 40), 'recipient-grip'],
  N23: [() => handoff(true, 1, 20, 19), () => handoff(true, 1, 20, 20), 'funds'],
  N24: [() => cleared(false), () => cleared(true), 'first-opening'],
  N25: [() => pickup(1, 0), () => pickup(1, 1), 'capacity'],
  N26: [() => handoff(true, 1, 0, 40), () => handoff(true, 1, 20, 40), 'reserve'],
  N32: [() => handoff(false, 1, 20, 40), () => handoff(true, 1, 20, 40), 'custody']
};
for (const { id, at, layer } of vectors.negative) {
  if (layer === 'publication') {
    await assert.rejects(load(source(id), catalog), [/contact.caps/, /geometry.crossing/, /objects.1.id/, /parcelSlots/][Number(id.slice(1)) - 27]);
    await load(source('standard'), catalog);
  }
  else if (layer === 'preflight only') {
    const [bad, good, reason] = pure[id];
    assert.equal(bad(), reason);
    assert.equal(good(), null);
  }
  else
    for (const key of ['standard', 'exact']) {
      const rows = archives[key], s = rows[at >= 7 ? at + 1 : at], h = s.origin.ids;
      const other = archives[key === 'exact' ? 'standard' : 'exact'][0].origin.ids;
      const cmd=probe(id,s,other,project(rows[4]).objects[1].handle,act)
      assert(cmd);
      const control = await restore(snapshot(s), catalog);
      inert(s, cmd, ['N3', 'N13'].includes(id) ? 'stale' : ['N16', 'N31'].includes(id) ? 'retry' : 'invalid');
      const continuation = rows.at(-1).commands[s.state.revision];
      assert.deepEqual(continuation ? ok(s, continuation) : await restore(snapshot(s), catalog), continuation ? ok(control, continuation) : control);
    }
  report.negative.push({ id, layer, status: 'PASS' });
}
assert.equal(report.negative.length, 32);
if (process.argv[3])
  writeFileSync(process.argv[3], JSON.stringify(report, null, 2));
console.log('PASS', report.mode, '20 oracle rows, 2 single-cell runs, all leg endpoints, 32 guard cases, rollback, replay, 9 durations, 7 boundaries and 3 quotes');
