import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { Module, BASE } from '../../packages/contracts/index.ts'
import { inspect, load } from '../../packages/content/index.ts'
import { publish, validate } from '../../packages/authoring/index.ts'
import { Preview } from '../../packages/core/index.ts'
import { visible } from '../../packages/view/index.ts'
import { command, depot, seed } from './depot.ts'

const [op, path] = process.argv.slice(2)
const file = 'content/modules/depot.json'
const read = (name: string) => JSON.parse(readFileSync(name, 'utf8'))
const print = (o: unknown) => JSON.stringify(o, null, 2) + '\n'
const project = depot(),
  pack = publish(project)
const broken = structuredClone(pack)
broken.records = broken.records.filter((r) => r.id !== 'depot:guard')
const start = new Preview(pack, 'demo', seed).snapshot()
const samples: Record<string, unknown> = {
  [file]: pack,
  'content/modules/base.json': BASE,
  'docs/module.schema.json': z.toJSONSchema(Module, { io: 'input' }),
  'docs/draft.json': project,
  'docs/visible.json': visible(start),
  'docs/intent.json': command(start),
  'tests/missing-guard.json': broken,
}
switch (op) {
  case 'fixtures':
    for (const [name, value] of Object.entries(samples)) writeFileSync(name, print(value))
    break
  case 'validate': {
    const report = inspect(read(path ?? file), [read('content/modules/base.json')])
    console.log(print(report))
    if (report.issues.length) process.exitCode = 1
    else if (!path) {
      assert.deepEqual(validate(project), report)
      for (const [name, value] of Object.entries(samples)) assert.deepEqual(read(name), value, name)
      assert.deepEqual(load(read(file)).module, pack)
      assert.equal(inspect(read('tests/missing-guard.json')).issues[0]?.code, 'missing-reference')
      console.log(
        'Verified all ' + Object.keys(samples).length + ' fixtures including negative control',
      )
    }
    break
  }
  case 'trace': {
    const bytes = readFileSync(file)
    const runs = []
    for (const [actor, action, key] of [
      ['player', 'deliver', 'cargo'],
      ['rival', 'deliver', 'cargo'],
      ['player', 'destroy', 'cargo'],
      ['player', 'deliver', 'decoy'],
    ] as const) {
      const p = new Preview(JSON.parse(bytes.toString()), 'demo', seed)
      const before = p.snapshot(),
        intent = command(before, actor, action, key)
      const outcome = p.send(intent),
        after = p.snapshot()
      const replay = Preview.reopen(JSON.parse(JSON.stringify(after)))
      const repeat = replay.send(intent)
      assert.deepEqual(replay.snapshot(), after)
      runs.push({ before, intent, outcome, after, repeat, visible: visible(after) })
    }
    console.log(
      print({
        synthetic: true,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        seed,
        runs,
      }),
    )
    break
  }
  default:
    throw Error('use fixtures | validate [file] | trace')
}
