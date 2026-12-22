import type {
  Module,
  State,
  Intent,
  Result,
  Snapshot,
  DefinitionID,
  InstanceID,
} from '../contracts/index.ts'
import { load } from '../content/index.ts'

export function initial(module: Module, campaign: string, seed: number): State {
  if (!/^[a-z0-9-]+$/.test(campaign) || !Number.isSafeInteger(seed)) throw Error('invalid session')
  return {
    schema: 1,
    campaign,
    revision: 0,
    clock: 0,
    rng: { seed, cursor: 0 },
    pin: { id: module.manifest.id, version: module.manifest.version },
    events: [],
    cargo: module.records
      .filter((r) => r.kind === 'shipment')
      .map((r) => ({
        id: `instance/${campaign}/${r.id}` as InstanceID,
        definition: r.id as DefinitionID,
        custody: r.site + '/' + r.room,
      })),
    status: 'open',
    playerCredit: false,
    claims: [],
  }
}
// Synthetic facts only. No pathfinding, dice, turns, prices or combat.
export function resolve(
  module: Module,
  before: State,
  intent: Intent,
): { state: State; result: Result } {
  const reject = (reason: string) => ({
    state: before,
    result: { accepted: false as const, reason, revision: before.revision },
  })
  if (!intent || typeof intent !== 'object') return reject('intent')
  if (intent.schema !== 1 || intent.campaign !== before.campaign) return reject('session')
  if (
    !['player', 'rival'].includes(intent.actor) ||
    !['deliver', 'destroy'].includes(intent.action) ||
    typeof intent.command !== 'string' ||
    !intent.command.trim() ||
    Object.keys(intent).length !== 7
  )
    return reject('intent')
  if (before.events.some((e) => e.command === intent.command)) return reject('duplicate')
  if (intent.expectedRevision !== before.revision) return reject('stale')
  const next = structuredClone(before)
  const parcel = next.cargo.find((c) => c.id === intent.target)
  const job = module.records.find((r) => r.kind === 'quest')!
  if (!parcel) return reject('unknown-target')
  if (parcel.custody === job.receiver || parcel.custody === 'destroyed') return reject('terminal')
  parcel.custody = intent.action === 'deliver' ? job.receiver : 'destroyed'
  if (parcel.definition === job.cargo) {
    next.status = parcel.custody === job.receiver ? 'complete' : 'failed'
    next.playerCredit = next.status === 'complete' && intent.actor === 'player'
    if (next.playerCredit) next.claims.push(job.id)
  }
  next.revision++
  next.events.push(structuredClone(intent))
  return { state: next, result: { accepted: true, revision: next.revision } }
}
export class Preview {
  #module: Module
  #state: State
  constructor(input: unknown, campaign: string, seed: number) {
    this.#module = load(input).module
    this.#state = initial(this.#module, campaign, seed)
  }
  snapshot(): Snapshot {
    return structuredClone({ format: 'preview-1', module: this.#module, state: this.#state })
  }
  reset() {
    this.#state = initial(this.#module, this.#state.campaign, this.#state.rng.seed)
  }
  send(intent: Intent) {
    const { state, result } = resolve(this.#module, this.#state, intent)
    this.#state = state
    return result
  }
  static reopen(saved: Snapshot) {
    if (saved.format !== 'preview-1') throw Error('snapshot format')
    const p = new Preview(saved.module, saved.state.campaign, saved.state.rng.seed)
    for (const intent of saved.state.events)
      if (!p.send(intent).accepted) throw Error('invalid replay')
    if (JSON.stringify(p.#state) !== JSON.stringify(saved.state)) throw Error('snapshot mismatch')
    return p
  }
}
