import { test } from 'node:test'
import assert from 'node:assert/strict'
import { depot, command, seed } from '../apps/headless/depot.ts'
import * as api from '../packages/authoring/index.ts'
import { BASE, type Module, type Dependency } from '../packages/contracts/index.ts'
import { inspect, Invalid, Catalog, walkingRooms } from '../packages/content/index.ts'
import { MemoryStore } from '../packages/adapters/index.ts'
import { Preview } from '../packages/core/index.ts'
import { visible } from '../packages/view/index.ts'

const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const sentinel = () => {
  const s = new MemoryStore()
  s.write(new Preview(api.publish(depot()), 'real-sentinel', 8).snapshot(), null)
  return s
}
test('A2.1 authored record and room keys survive edits, links resolve by kind and ID', () => {
  const d = depot(),
    old = depot(true)
  assert.deepEqual(api.validate(d).issues, [])
  assert.deepEqual(api.validate(d).links, api.validate(old).links)
  assert.deepEqual(
    api.search(d, 'sealed crate').map((x) => x.id),
    ['depot:cargo', 'depot:decoy'],
  )
  assert.equal(api.search(d, 'watchpony', 'enemy')[0]!.id, 'depot:guard')
  const site = d.module.records.find((r) => r.kind === 'site')!
  assert.equal(site.name, 'West Storehouse')
  assert.deepEqual(site.rooms[1], { key: 'upper', position: { x: 1, y: 0, z: 1 } })
  assert.equal(old.module.records.find((r) => r.kind === 'site')!.rooms[1]!.position.x, 0)
  assert.throws(
    () =>
      api.edit(d, 'site', site.id, (s) => {
        s.id = 'depot:other'
      }),
    /immutable/,
  )
  assert.deepEqual(
    api.validate(d).links.map((l) => [l.from, l.field, l.to]),
    [
      ['depot:town', 'dispatcher', 'depot:dispatch'],
      ['depot:watch', 'template', 'depot:guard'],
      ['depot:watch', 'site', 'depot:site'],
      ['depot:cargo', 'site', 'depot:site'],
      ['depot:decoy', 'site', 'depot:site'],
      ['depot:job', 'issuer', 'depot:dispatch'],
      ['depot:job', 'receiver', 'depot:town'],
      ['depot:job', 'cargo', 'depot:cargo'],
    ],
  )
})
test('A2.2–3 private draft, unresolved draft, public reimport', () => {
  const d = depot(),
    copy = api.reopenDraft(api.saveDraft(d))
  assert.deepEqual(d, copy)
  const pack = api.publish(copy)
  assert.ok(!JSON.stringify(pack).includes(d.notes))
  const loaded = new Catalog().install(wire(pack), [wire(BASE)])
  assert.deepEqual(loaded.links, api.validate(d).links)
  const clean = api.importPublic(loaded.module)
  assert.equal(clean.notes, '')
  assert.equal(clean.selected, null)
  assert.deepEqual(api.publish(clean), pack)
  copy.module.records = copy.module.records.filter((r) => r.kind !== 'enemy')
  assert.deepEqual(api.reopenDraft(api.saveDraft(copy)), copy)
  assert.throws(() => api.publish(copy), Invalid)
})

function negative(
  name: string,
  mutate: (p: Module) => void,
  code: string,
  path: string,
  record: string,
) {
  test(name, () => {
    const store = sentinel(),
      before = store.read(),
      catalog = new Catalog(),
      d = depot()
    const good = catalog.install(api.publish(d))
    mutate(d.module)
    const issue = api
      .validate(d)
      .issues.find((i) => i.code === code && i.path === path && i.record === record)
    assert.ok(issue, JSON.stringify(api.validate(d).issues))
    console.log(JSON.stringify(issue))
    assert.throws(() => api.publish(d), Invalid)
    assert.throws(() => api.importPublic(wire(d.module)), Invalid)
    assert.throws(() => catalog.install(wire(d.module)), Invalid)
    assert.deepEqual(catalog.read(), good)
    assert.deepEqual(store.read(), before)
  })
}
negative(
  'A3.1 duplicate',
  (p) => p.records.push(wire(p.records[0]!)),
  'duplicate-id',
  'records.8.id',
  'depot:town',
)
negative(
  'A3.2 missing dependency declaration',
  (p) => (p.manifest.dependencies = []),
  'base-pin-required',
  'dependencies',
  'depot',
)
negative(
  'A3.2 missing guard',
  (p) => (p.records = p.records.filter((r) => r.kind !== 'enemy')),
  'missing-reference',
  'template',
  'depot:watch',
)
negative(
  'A3.2 wrong kind',
  (p) => (p.records.find((r) => r.kind === 'placement')!.template = 'depot:dispatch'),
  'wrong-type',
  'template',
  'depot:watch',
)
negative(
  'A3.3 no stairs',
  (p) => (p.records.find((r) => r.kind === 'site')!.stairs = []),
  'walk-unreachable',
  'stairs',
  'depot:site',
)
negative(
  'A3.3 dangling landing',
  (p) => (p.records.find((r) => r.kind === 'site')!.stairs[0]!.upper = 'absent'),
  'missing-landing',
  'stairs.0.upper',
  'depot:site',
)
negative(
  'A3.4 incompatible schema',
  (p) => Object.assign(p.manifest, { schema: 2 }),
  'invalid_value',
  'manifest.schema',
  'manifest',
)
negative(
  'A3.4 incompatible engine',
  (p) => Object.assign(p.manifest, { engine: 'B' }),
  'invalid_value',
  'manifest.engine',
  'manifest',
)
negative(
  'A3.4 malformed typed field',
  (p) => Object.assign(p.records[0]!, { dispatcher: 42 }),
  'invalid_type',
  'records.0.dispatcher',
  'depot:town',
)
negative(
  'A3.4 unsupported effect',
  (p) => Object.assign(p.records[7]!, { reward: 'create-caps' }),
  'invalid_value',
  'records.7.reward',
  'depot:job',
)
negative(
  'A3.4 unsupported hook',
  (p) => Object.assign(p, { hook: 'not-executable' }),
  'unrecognized_keys',
  'hook',
  'module',
)
test('A3.2/4 missing, incompatible and cyclic installed dependencies', () => {
  const catalog = new Catalog(),
    m = api.publish(depot()),
    good = catalog.install(m)
  const cases: [Dependency[], string][] = [
    [[], 'missing-dependency'],
    [[{ ...BASE, version: '0.0.1' }], 'wrong-version'],
    [[{ ...BASE, dependencies: [{ id: 'depot', version: '0.1.0' }] }], 'dependency-cycle'],
  ]
  for (const [deps, code] of cases) {
    const issue = inspect(m, deps).issues[0]!
    assert.equal(issue.code, code)
    console.log(JSON.stringify(issue))
    assert.throws(() => catalog.install(m, deps), Invalid)
    assert.deepEqual(catalog.read(), good)
  }
})
test('A3.3 two levels with only one route, repaired and alternate walking path', () => {
  const m = api.publish(depot()),
    site = m.records.find((r) => r.kind === 'site')!
  assert.deepEqual(
    site.rooms.map((r) => r.position.z),
    [0, 1],
  )
  assert.equal(site.entry, 'lower')
  assert.equal(
    m.records.find((r) => r.kind === 'shipment' && r.id === 'depot:cargo')?.id,
    'depot:cargo',
  )
  assert.deepEqual(site.stairs, [{ lower: 'lower', upper: 'upper' }])
  const step = site.stairs.pop()!
  assert.deepEqual([...walkingRooms(site)], ['lower'])
  assert.ok(inspect(m).issues.length)
  site.stairs.push(step)
  assert.deepEqual(inspect(m).issues, [])
  site.rooms.push({ key: 'roof', position: { x: 0, y: 0, z: 2 } })
  site.stairs = [
    { lower: 'upper', upper: 'roof' },
    { lower: 'lower', upper: 'roof' },
  ]
  assert.deepEqual(inspect(m).issues, [])
})
test('A4.1–2 isolated previews, reset and explicit stale draft restart', () => {
  const d = depot(),
    pack = api.publish(d),
    store = sentinel(),
    baseline = store.read()
  const p = api.preview(d, 'p1', seed),
    q = api.preview(d, 'p2', seed)
  const first = p.session.snapshot(),
    second = q.session.snapshot()
  assert.notEqual(first.state.cargo[0]!.id, second.state.cargo[0]!.id)
  const intent = command(first)
  p.session.send(intent)
  const changed = p.session.snapshot()
  assert.equal(changed.state.playerCredit, true)
  assert.deepEqual(q.session.snapshot(), second)
  assert.deepEqual(d, depot())
  assert.deepEqual(pack, changed.module)
  p.session.reset()
  assert.deepEqual(p.session.snapshot(), first)
  p.session.send(intent)
  assert.deepEqual(p.session.snapshot(), changed)
  assert.equal(q.stale(), false)
  api.edit(d, 'npc', 'depot:dispatch', (r) => {
    r.name = 'Changed'
  })
  assert.equal(q.stale(), true)
  assert.deepEqual(q.session.snapshot(), second)
  assert.notDeepEqual(api.preview(d, 'p2', seed).session.snapshot().module, pack)
  assert.deepEqual(store.read(), baseline)
})
test('A4.3/A8 projection omits hidden data and reads cannot affect next action', () => {
  const d = depot(),
    p = api.preview(d, 'view', seed).session,
    control = api.preview(d, 'view', seed).session
  const start = p.snapshot()
  for (let i = 0; i < 10; i++) {
    const view = visible(p.snapshot())
    assert.doesNotMatch(JSON.stringify(view), /watch|guard|decoy|PRIVATE|rng|seed/i)
    view.map.cells[0]!.position.x = 999
    api.search(d, '')[0]!.name = 'changed'
    assert.equal(api.validate(d).issues.length, 0)
  }
  assert.deepEqual(p.snapshot(), start)
  assert.deepEqual(d, depot())
  const intent = command(start)
  assert.deepEqual(p.send(intent), control.send(intent))
  assert.deepEqual(p.snapshot(), control.snapshot())
  assert.deepEqual(p.snapshot().state.rng, { seed, cursor: 0 })
})
for (const [name, actor, action, key, status, credit, custody] of [
  ['A5.1 player', 'player', 'deliver', 'cargo', 'complete', true, 'depot:town'],
  ['A5.2 rival', 'rival', 'deliver', 'cargo', 'complete', false, 'depot:town'],
  ['A5.3 destruction', 'player', 'destroy', 'cargo', 'failed', false, 'destroyed'],
  ['A5.3 decoy', 'player', 'deliver', 'decoy', 'open', false, 'depot:site/upper'],
] as const)
  test(name + ' plus A5.4 reload and repeated delivery', () => {
    const original = api.publish(depot())
    const snapshots = [original, api.publish(api.importPublic(wire(original)))].map((module) => {
      const p = new Preview(module, 'same', seed)
      const intent = command(p.snapshot(), actor, action, key)
      assert.deepEqual(p.send(intent), { accepted: true, revision: 1 })
      const result = p.snapshot(),
        s = result.state
      assert.equal(s.status, status)
      assert.equal(s.playerCredit, credit)
      assert.deepEqual(s.claims, credit ? ['depot:job'] : [])
      assert.equal(s.cargo.length, 2)
      assert.deepEqual(
        s.cargo.filter((c) => c.definition === 'depot:cargo'),
        [{ id: 'instance/same/depot:cargo', definition: 'depot:cargo', custody }],
      )
      assert.equal(s.cargo[1]!.custody, key === 'decoy' ? 'depot:town' : 'depot:site/upper')
      const q = Preview.reopen(wire(result))
      assert.equal(q.send(intent).accepted, false)
      assert.equal(q.send(command(result, 'player', 'deliver', key)).accepted, false)
      assert.deepEqual(q.snapshot(), result)
      return result
    })
    assert.deepEqual(snapshots[0], snapshots[1])
  })
test('Synthetic adapter rejects stale commands and aborted writes without partial mutation', () => {
  const store = sentinel(),
    first = store.read()!,
    p = Preview.reopen(first)
  assert.equal(p.send({ ...command(first), expectedRevision: 2 }).accepted, false)
  assert.deepEqual(p.snapshot(), first)
  p.send(command(first))
  assert.throws(() => store.write(p.snapshot(), 0, true), /aborted/)
  assert.deepEqual(store.read(), first)
  store.write(p.snapshot(), 0)
  assert.throws(() => store.write(p.snapshot(), 0), /conflict/)
  assert.deepEqual(store.read(true), first)
  assert.deepEqual(store.read(), p.snapshot())
  const forged = p.snapshot()
  forged.state.claims.push('fake')
  assert.throws(() => Preview.reopen(forged), /mismatch/)
})
test('A8.1 visible intent example, cross-campaign rejection and diagnostic boundaries', () => {
  const p = new Preview(api.publish(depot()), 'demo', seed),
    s = p.snapshot()
  const v = visible(s),
    intent = command(s)
  assert.equal(intent.target, v.target)
  assert.equal(intent.actor, v.actor)
  assert.equal(intent.expectedRevision, v.revision)
  assert.equal(intent.campaign, v.campaign)
  assert.deepEqual(p.send({ ...intent, campaign: 'different' }), {
    accepted: false,
    reason: 'session',
    revision: 0,
  })
  assert.deepEqual(p.send({ ...intent, target: 'instance/different/depot:cargo' }), {
    accepted: false,
    reason: 'unknown-target',
    revision: 0,
  })
  assert.deepEqual(p.snapshot(), s)
  assert.deepEqual(p.send(intent), { accepted: true, revision: 1 })
  assert.equal(visible(p.snapshot()).log.length, 1)
  const q = new Preview(api.publish(depot()), 'other', seed)
  q.send(command(q.snapshot(), 'rival'))
  assert.deepEqual(visible(q.snapshot()).log, [])
  assert.equal(visible(q.snapshot()).status, 'complete')
})
