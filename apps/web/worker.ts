import { open, commit, read } from '../../packages/adapters/browser.ts'
import {
  character,
  start,
  restore,
  step,
  project,
  request,
  type Action,
  type Save,
} from '../../packages/runtime/index.ts'
const database = open()
let current: Save | undefined,
  head: number | null = null
type Message = { op: string; slot: string; revision: number; payload?: string }
async function handle(m: Message) {
  const db = await database
  if (!['east', 'west'].includes(m.slot)) throw Error('Unknown slot')
  if (m.op === 'open') {
    const stored = await read(db, m.slot)
    current = stored ?? start(m.slot, character(m.slot === 'east' ? 14 : 15))
    head = stored?.revision ?? null
  } else if (m.op === 'restore') {
    const candidate = restore(JSON.parse(m.payload!))
    if (candidate.campaign !== m.slot) throw Error('Select the matching campaign slot')
    await commit(db, candidate, null)
    current = candidate
    head = candidate.revision
  } else {
    if (!current || current.campaign !== m.slot || current.revision !== m.revision)
      throw Error('Refresh required')
    if (m.op === 'export') return { download: JSON.stringify(current, null, 2) }
    if (m.op === 'save' || m.op === 'abort') {
      await commit(db, current, head, m.op === 'abort')
      head = current.revision
    } else {
      const result = step(current, request(current, m.op as Action))
      if (!result.result.accepted) throw Error(result.result.reason)
      current = result.state
    }
  }
  return { view: project(current), head }
}
let queue = Promise.resolve()
self.onmessage = (e: MessageEvent<Message>) => {
  queue = queue.then(async () => {
    try {
      self.postMessage(await handle(e.data))
    } catch (err) {
      self.postMessage({ error: err instanceof Error ? err.message : String(err) })
    }
  })
}
