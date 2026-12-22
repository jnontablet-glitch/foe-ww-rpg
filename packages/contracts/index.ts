import { z } from 'zod'

// Closed synthetic format. Wire data is parsed again at every import boundary.
const key = z.string().regex(/^[a-z][a-z0-9-]*$/)
const qualified = z
  .string()
  .regex(/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/)
  .transform((s) => s as DefinitionID)
const version = z.string().regex(/^\d+\.\d+\.\d+$/)
const label = z.string().trim().min(1)
export const Pin = z.strictObject({ id: key, version })
export type Pin = z.infer<typeof Pin>
export const Dependency = Pin.extend({ dependencies: z.array(Pin) })
export type Dependency = z.infer<typeof Dependency>
export const BASE: Dependency = { id: 'synthetic-base', version: '1.0.0', dependencies: [] }
export const Manifest = z.strictObject({
  id: key,
  version,
  schema: z.literal(1),
  engine: z.literal('006-A'),
  dependencies: z.array(Pin),
  provenance: z.strictObject({ kind: z.literal('synthetic'), source: label }),
})
const point = z.strictObject({ x: z.int(), y: z.int(), z: z.int() })
const room = z.strictObject({ key, position: point })
const definition = { id: qualified, name: label }
function entity<K extends string, T extends z.ZodRawShape>(kind: K, fields: T) {
  return z.strictObject({ ...definition, kind: z.literal(kind), ...fields })
}
export const Entity = z.discriminatedUnion('kind', [
  entity('settlement', { dispatcher: qualified }),
  entity('npc', {}),
  entity('enemy', {}),
  entity('placement', { template: qualified, site: qualified, room: key }),
  entity('site', {
    profile: z.literal('walk-only'),
    entry: key,
    rooms: z.array(room).min(1),
    stairs: z.array(z.strictObject({ lower: key, upper: key })),
  }),
  entity('shipment', { site: qualified, room: key }),
  entity('quest', {
    issuer: qualified,
    cargo: qualified,
    receiver: qualified,
    complete: z.literal('received'),
    fail: z.literal('destroyed'),
    credit: z.literal('player-delivery-only'),
    reward: z.literal('one-claim'),
  }),
])
export type Entity = z.infer<typeof Entity>
export type Kind = Entity['kind']
export type Of<K extends Kind> = Extract<Entity, { kind: K }>
export const Module = z.strictObject({ manifest: Manifest, records: z.array(Entity) })
export type Module = z.infer<typeof Module>
export const Draft = z.strictObject({
  format: z.literal('draft-1'),
  notes: z.string(),
  selected: qualified.nullable(),
  module: Module,
})
export type Draft = z.infer<typeof Draft>
export type Issue = { record: string; path: string; code: string; message: string }
export type Link = { from: string; field: string; to: string; kind: Kind }
export type DefinitionID = `${string}:${string}`
export type InstanceID = `instance/${string}/${string}`
export type Actor = 'player' | 'rival'
export type Intent = {
  schema: 1
  campaign: string
  command: string
  expectedRevision: number
  actor: Actor
  action: 'deliver' | 'destroy'
  target: InstanceID
}
export type Result =
  | { accepted: true; revision: number }
  | { accepted: false; revision: number; reason: string }
export type State = {
  schema: 1
  campaign: string
  revision: number
  clock: number
  rng: { seed: number; cursor: number }
  pin: Pin
  events: Intent[]
  cargo: { id: InstanceID; definition: DefinitionID; custody: string }[]
  status: 'open' | 'complete' | 'failed'
  playerCredit: boolean
  claims: string[]
}
export type Snapshot = { format: 'preview-1'; module: Module; state: State }
// No rule adapter is installed until Phase A is accepted.
export type RulesPort = { status: 'phase-b-pending'; movement: null; check: null }
