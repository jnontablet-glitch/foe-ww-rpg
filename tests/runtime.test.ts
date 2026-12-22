import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  start,
  step,
  request,
  character,
  capacity,
  degree,
  project,
  needsRefresh,
  restore,
  nextDie,
  pin,
  cell,
  planSide,
} from '../packages/runtime/index.ts'
import { depot } from '../apps/headless/depot.ts'
const wire = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const first = start('east')
const stride = request(first, 'stride')
const mid = step(first, stride).state
const pick = request(mid, 'pick')
test('B6.1 | pinned raw scores, identity and independent campaign imports', () => {
  assert.equal(
    createHash('sha256')
      .update(readFileSync('content/rules/WWTRPG-002-Rules-v0.3.json'))
      .digest('hex'),
    pin.sha256,
  )
  for (const agi of [14, 15] as const) {
    const def = character(agi),
      a = start('a', def),
      b = start('b', def),
      other = wire(b)
    const moved = restore(wire(step(a, request(a, 'stride')).state))
    assert.equal(a.actor.actions, agi === 14 ? 3 : 4)
    assert.equal(moved.actor.actions, agi === 14 ? 2 : 3)
    assert.equal(moved.actor.agilityMod, 2)
    assert.equal(moved.definition.scores.Agility, agi)
    assert.equal(Object.keys(moved.definition.scores).length, 7)
    assert.equal(capacity(def), 4)
    assert.notEqual(a.actor.id, b.actor.id)
    assert.deepEqual(moved.definition, b.definition)
    assert.notDeepEqual(moved.actor.position, b.actor.position)
    assert.deepEqual(b, other)
    assert.deepEqual(def, character(agi))
  }
})
test('B6.2 | controlled, seeded and midpoint round trip', () => {
  assert.equal(first.actor.actions, 3)
  assert.equal(mid.revision, 1)
  assert.deepEqual(mid.actor.position, { x: 6, y: 0, z: 0 })
  assert.equal(mid.actor.actions, 2)
  assert.equal(mid.clock, 0)
  assert.deepEqual(mid.door, first.door)
  assert.equal(mid.door.dc, 16)
  for (const face of [7, undefined]) {
    const outcomes = [mid, restore(wire(mid))].map((state) => {
      const s = step(state, pick, { face }).state
      assert.equal(s.revision, 2)
      assert.equal(s.clock, 0)
      assert.equal(s.actor.actions, 0)
      const expected = face ?? 12
      assert.deepEqual(s.events[1]!.check, {
        face: expected,
        base: 4,
        tool: 5,
        total: expected + 9,
        dc: 16,
        degree: 'success',
        mode: face ? 'controlled' : 'seeded',
      })
      assert.equal(s.rng.cursor, face ? 0 : 1)
      assert.deepEqual([s.door.locked, s.door.open, s.door.openingRolls], [false, false, 0])
      assert.deepEqual(s.pending, ['scout-pass'])
      const end = step(s, request(s, 'finish')).state
      assert.deepEqual([end.clock, end.dungeonTurns, end.revision, end.pending], [6, 0, 3, []])
      assert.deepEqual(
        end.events.map((e) => [e.cost, e.remaining, e.seconds]),
        [
          [1, 2, 0],
          [2, 0, 0],
          [0, 0, 6],
        ],
      )
      assert.equal(step(end, request(end, 'finish')).result.accepted, false)
      assert.deepEqual(restore(wire(end), true), end)
      return { end, next: nextDie(end.rng) }
    })
    assert.deepEqual(outcomes[0], outcomes[1])
  }
})
test('B6.2 | degree boundaries and unresolved tool breakage', () => {
  assert.deepEqual(
    [1, 6, 7, 16, 17, 20].map((f) => degree(f, 9, 16)),
    ['critical failure', 'failure', 'success', 'success', 'critical success', 'critical success'],
  )
  for (const face of [6, 7, 16, 17, 20]) {
    const s = step(mid, pick, { face }).state
    assert.equal(s.door.locked, face === 6)
    assert.equal(s.door.open, false)
    assert.equal(s.door.openingRolls, 0)
    assert.equal(s.actor.actions, 0)
    assert.equal(s.door.failedAttempts, face === 6 ? 1 : 0)
  }
  assert.equal(step(mid, pick, { face: 1 }).result.accepted, false)
  assert.equal(degree(20, -10, 16), 'success')
})
test('B6.3 | stale and fault after staged draw preserve all state', () => {
  const original = wire(mid)
  for (const input of [
    { ...pick, expectedRevision: 0 },
    { ...pick, campaign: 'west' },
    { ...pick, actor: 'instance/other/foo' as const },
    pick,
  ]) {
    const attempt = step(mid, input, { abortAfterRoll: input === pick })
    assert.equal(attempt.result.accepted, false)
    assert.equal(attempt.result.revision, 1)
    assert.deepEqual(attempt.state, original)
    assert.deepEqual(mid, original)
  }
  assert.deepEqual(step(mid, pick), step(original, pick))
})
test('B6.4 | 10 ft plans, distinct explicit elevations and no teleport', () => {
  assert.equal(cell, 5)
  assert.equal(planSide, 2)
  assert.equal(stride.path.length * cell, 30)
  assert.deepEqual(
    first.map.landings.map((p) => [p.x, p.y, p.z]),
    [
      [0, 2, 0],
      [0, 2, 12],
    ],
  )
  for (const path of [
    stride.path.slice(3),
    [...stride.path, { x: 7, y: 0, z: 0 }],
    [{ x: 1, y: 0, z: 12 }],
  ]) {
    assert.equal(step(first, { ...stride, path }).result.accepted, false)
  }
  const obstacle = wire(first)
  obstacle.map.blocked.push({ x: 4, y: 0, z: 0 })
  assert.deepEqual(step(obstacle, stride).state, obstacle)
})
test('B6.5 | full pinned restore, filtered projection, view gap and incompatible pins', () => {
  const later = depot()
  later.module.manifest.version = '1.0.0'
  assert.equal(restore(wire(mid)).scene.module.manifest.version, '0.1.0')
  assert.deepEqual(restore(wire(mid)).scene, first.scene)
  const wrong = wire(mid)
  wrong.scene.module.manifest.dependencies = []
  assert.throws(() => restore(wrong), /base-pin-required/)
  assert.throws(() => restore({ ...mid, rules: { ...pin, version: 'bad' } }), /dependency/)
  assert.throws(() => restore({ ...mid, scene: { ...mid.scene, module: later.module } }), /Pinned/)
  const view = project(mid)
  assert.equal(needsRefresh(view, 3), true)
  assert.equal(needsRefresh(view, 2), false)
  assert.equal(mid.map.hidden.length, 1)
  assert.doesNotMatch(JSON.stringify(view), /watch|guard|hidden|seed|rng|scout-pass|decoy/)
  assert.deepEqual(view.targets, ['depot:store-door'])
  assert.deepEqual(project(mid), view)
})

import { ability, modifier, party } from '../packages/runtime/index.ts'
test('B6.1 frozen score and membership vectors', () => {
  assert.deepEqual(
    Array.from({ length: 25 }, (_, i) => modifier(i + 1)),
    [-5, -4, -4, -3, -3, -2, -2, -1, -1, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7],
  )
  assert.deepEqual(ability(13, 2), { raw: 13, base: 1, delta: 2, effective: 3 })
  assert.deepEqual(ability(null, 0, 2), { raw: null, base: 2, delta: 0, effective: 2 })
  const def = { ...character(), id: 'qa:leader' }
  const a = start('qa:A', def),
    b = start('qa:B', def),
    before = wire(b)
  const saved = restore(wire(step(a, request(a, 'stride')).state))
  assert.deepEqual(Object.values(saved.actor.scores), [12, 13, 10, 17, 11, 14, 9])
  assert.deepEqual(Object.values(saved.actor.scores).map(modifier), [1, 1, 0, 3, 0, 2, -1])
  assert.deepEqual(saved.actor.scores, def.scores)
  assert.notEqual(a.actor.id, b.actor.id)
  assert.deepEqual(b, before)
  assert.deepEqual(
    party(def, [
      'leader',
      'active',
      'active',
      'active',
      'stationed',
      'stationed',
      'dispatched',
      'independent',
    ]),
    { capacity: 4, count: 4, free: false },
  )
})
test('B6.2 all 26 degrees and QA seed 20261222', () => {
  const faces = Array.from({ length: 20 }, (_, i) => i + 1)
  assert.deepEqual(
    faces.map((n) => degree(n, 9, 16)),
    [
      'critical failure',
      ...Array(5).fill('failure'),
      ...Array(10).fill('success'),
      ...Array(4).fill('critical success'),
    ],
  )
  assert.deepEqual(
    [
      [6, 0, 16],
      [7, 0, 16],
      [20, 0, 31],
      [1, 25, 16],
      [20, 0, 25],
      [1, 15, 16],
    ].map(([f, m, d]) => degree(f!, m!, d!)),
    ['critical failure', 'failure', 'failure', 'success', 'success', 'failure'],
  )
  const seed = start('east', character(), 20261222)
  const m = step(seed, request(seed, 'stride')).state
  const result = step(m, request(m, 'pick')).state
  assert.equal(result.events[1]?.check?.face, 11)
  assert.equal(result.events[1]?.check?.degree, 'success')
  assert.deepEqual(step(restore(wire(m)), request(m, 'pick')).state, result)
})
test('B6.4 single cell action and pending clock', () => {
  const one = step(first, { ...stride, path: stride.path.slice(0, 1) })
  assert.equal(one.result.accepted, true)
  assert.deepEqual(one.state.actor.position, { x: 1, y: 0, z: 0 })
  assert.deepEqual(restore(wire(one.state)), one.state)
  assert.equal(one.state.clock, 0)
})
