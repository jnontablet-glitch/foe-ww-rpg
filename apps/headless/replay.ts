import {
  start,
  step,
  restore,
  request,
  nextDie,
  project,
  degree,
} from '../../packages/runtime/index.ts'
import assert from 'node:assert/strict'
function run(face?: number) {
  const first = start('east', undefined, 20261222)
  const midpoint = step(first, request(first, 'stride')).state
  const fresh = restore(JSON.parse(JSON.stringify(midpoint)))
  const branches = [midpoint, fresh].map((s) => {
    const picked = step(s, request(s, 'pick'), { face }).state
    const final = step(picked, request(picked, 'finish')).state
    return { picked, final, next: nextDie(final.rng) }
  })
  assert.deepEqual(branches[0], branches[1])
  return { first, midpoint, view: project(midpoint), branches }
}
console.log(
  JSON.stringify(
    {
      controlled: run(7),
      seeded: run(),
      bounds: [1, 6, 7, 16, 17, 20].map((face) => ({ face, degree: degree(face, 9, 16) })),
    },
    null,
    2,
  ),
)
