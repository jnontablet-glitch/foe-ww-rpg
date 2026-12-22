import { z } from 'zod'
import data from '../../content/rules/WWTRPG-002-Rules-v0.3.json' with { type: 'json' }
import depot from '../../content/modules/depot.json' with { type: 'json' }
import { load } from '../content/index.ts'
import { Preview } from '../core/index.ts'
import type { Result, InstanceID } from '../contracts/index.ts'

const rule = (id: string) => data.rules.find((r) => r.id === id)!.data
const fallback = data.rulings
export const pin = {
  id: data.package,
  version: data.format,
  sha256: '7055798e4bd95e51584f8acf3866071642e560b3be35c73b2bcafc847b217b1f',
}
export const cell = rule('ww:grid').localCellFt!
export const planSide = rule('ww:plan').gridFt! / cell
const stat = z.int()
const Definition = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/),
  revision: z.int().positive(),
  name: z.string().min(1),
  speed: z.literal(30),
  lockpick: z.literal(4),
  leadership: z.int(),
  scores: z.strictObject({
    Strength: stat,
    Perception: stat,
    Endurance: stat,
    Charisma: stat,
    Intelligence: stat,
    Agility: z.union([z.literal(14), z.literal(15)]),
    Luck: stat,
  }),
})
export type Character = z.infer<typeof Definition>
export function character(agility: 14 | 15 = 14): Character {
  return {
    id: agility === 14 ? 'people:brass' : 'people:flint',
    name: agility === 14 ? 'Brass Key' : 'Flint',
    revision: 1,
    speed: 30,
    lockpick: 4,
    leadership: 4,
    scores: {
      Strength: 12,
      Perception: 13,
      Endurance: 10,
      Charisma: 17,
      Intelligence: 11,
      Agility: agility,
      Luck: 9,
    },
  }
}
export const modifier = (score: number) => Math.floor((score - 10) / 2)
export function ability(raw: number | null, delta = 0, supplied?: number) {
  const base = raw === null ? supplied : modifier(raw)
  if (base === undefined) throw Error('No score or modifier')
  return { raw, base, delta, effective: base + delta }
}
export function party(
  person: Character,
  members: ('leader' | 'active' | 'stationed' | 'dispatched' | 'independent')[],
) {
  const count = members.filter((m) => m === 'leader' || m === 'active').length
  return { capacity: capacity(person), count, free: count < capacity(person) }
}
export const capacity = (person: Character) => person.leadership
export const budget = (person: Character) =>
  fallback.encounter.baseActions + Number(person.scores.Agility === 15)
export type Point = { x: number; y: number; z: number }
export const corridor: Point[] = Array.from({ length: 7 }, (_, x) => ({ x, y: 0, z: 0 }))
export const route = corridor.slice(1)
export const geometry = {
  cellFt: cell,
  planSide,
  walkable: corridor,
  blocked: [{ x: 3, y: 1, z: 0 }],
  landings: [
    { key: 'lower', x: 0, y: 2, z: 0 },
    { key: 'upper', x: 0, y: 2, z: 12 },
  ],
  connector: { from: 'lower', to: 'upper', cost: null },
  hidden: [{ id: 'depot:watch', x: 8, y: 0, z: 0 }],
}
const degrees = ['critical failure', 'failure', 'success', 'critical success'] as const
export function degree(face: number, bonus: number, dc: number) {
  const c = fallback.check
  if (!Number.isInteger(face) || face < 1 || face > c.die) throw Error('invalid face')
  const diff = face + bonus - dc
  let level =
    diff >= c.criticalSuccessMargin
      ? 3
      : diff >= c.successMargin
        ? 2
        : diff <= c.criticalFailureMargin
          ? 0
          : 1
  if (face === 1) level += c.naturalMinShift
  if (face === c.die) level += c.naturalMaxShift
  return degrees[Math.min(3, Math.max(0, level))]!
}
type Random = { seed: number; word: number; cursor: number }
export function nextDie(r: Random) {
  const word = (Math.imul(1664525, r.word) + 1013904223) >>> 0
  return {
    face: Math.floor((word / 4294967296) * fallback.check.die) + 1,
    rng: { ...r, word, cursor: r.cursor + 1 },
  }
}
export type Action = 'stride' | 'pick' | 'finish'
export type Request = {
  campaign: string
  expectedRevision: number
  command: string
  actor: InstanceID
  action: Action
  target: string
  path: Point[]
}
const intentShape = z.strictObject({
  campaign: z.string(),
  actor: z.string(),
  command: z.string().min(1),
  expectedRevision: z.int(),
  action: z.enum(['stride', 'pick', 'finish']),
  target: z.string(),
  path: z.array(z.strictObject({ x: z.int(), y: z.int(), z: z.int() })).max(6),
})
type Event = {
  intent: Request
  cost: number
  remaining: number
  seconds: number
  sources: string[]
  check?: {
    face: number
    base: number
    tool: number
    total: number
    dc: number
    degree: string
    mode: 'controlled' | 'seeded'
  }
}
export function start(campaign: string, person: Character = character(), seed = 6006) {
  if (
    !/^[A-Za-z0-9:-]+$/.test(campaign) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  )
    throw Error('invalid origin')
  const definition = Definition.parse(person)
  const session =
    /^[a-z0-9-]+$/.test(campaign) && !campaign.startsWith('encoded-')
      ? campaign
      : 'encoded-' + Array.from(campaign, (c) => c.charCodeAt(0).toString(16)).join('-')
  const scene = new Preview(depot, session, seed).snapshot()
  const id: InstanceID = `instance/${campaign}/${definition.id}`
  return {
    format: 'depot-save-1' as const,
    campaign,
    revision: 0,
    rules: { ...pin },
    scene,
    definition,
    actor: {
      id: id as InstanceID,
      scores: { ...definition.scores },
      position: { ...corridor[0]! },
      actions: budget(definition),
      agilityMod: modifier(definition.scores.Agility),
      tools: ['ww:pick'],
    },
    map: structuredClone(geometry),
    door: {
      id: 'depot:store-door',
      x: 7,
      y: 0,
      z: 0,
      dc: rule('ww:security').base! + rule('ww:scout').level!,
      locked: true,
      open: false,
      openingRolls: 0,
      failedAttempts: 0,
    },
    clock: 0,
    round: 1,
    dungeonTurns: 0,
    pending: ['player', 'scout-pass'],
    rng: { seed, word: seed, cursor: 0 },
    events: [] as Event[],
  }
}
export type Save = ReturnType<typeof start>
export function request(s: Save, action: Action): Request {
  return {
    command: 'act-' + s.revision,
    expectedRevision: s.revision,
    campaign: s.campaign,
    actor: s.actor.id,
    action,
    target: action === 'pick' ? s.door.id : action === 'stride' ? 'corridor' : 'round',
    path: action === 'stride' ? structuredClone(route) : [],
  }
}
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
export function step(
  s: Save,
  intent: Request,
  test: { face?: number; abortAfterRoll?: boolean } = {},
): { state: Save; result: Result } {
  const reject = (reason: string) => ({
    state: s,
    result: { accepted: false as const, reason, revision: s.revision },
  })
  if (!intentShape.safeParse(intent).success) return reject('intent')
  if (intent.campaign !== s.campaign || intent.actor !== s.actor.id) return reject('authority')
  if (intent.expectedRevision !== s.revision) return reject('stale')
  if (!intent.command || s.events.some((e) => e.intent.command === intent.command))
    return reject('duplicate')
  if (
    !['stride', 'pick', 'finish'].includes(intent.action) ||
    intent.target !== request(s, intent.action).target
  )
    return reject('target')
  if (s.pending.length === 0) return reject('end of proof')
  const n = structuredClone(s)
  const a = n.actor,
    d = n.door
  const event: Event = {
    intent: structuredClone(intent),
    cost: 0,
    remaining: 0,
    seconds: 0,
    sources: [],
  }
  if (intent.action === 'stride') {
    if (!a.actions || !intent.path.length || intent.path.length * cell > s.definition.speed)
      return reject('stride budget')
    for (const point of intent.path) {
      if (
        point.x !== a.position.x + 1 ||
        !n.map.walkable.some((p) => eq(p, point)) ||
        n.map.blocked.some((p) => eq(p, point))
      )
        return reject('blocked path')
      a.position = { ...point }
    }
    event.cost = fallback.stride.actions
    event.sources = ['ww:grid', 'ww:plan', 'rulings.stride']
  } else if (intent.action === 'pick') {
    if (
      !d.locked ||
      a.position.x !== d.x - 1 ||
      a.position.y !== d.y ||
      a.position.z !== d.z ||
      intent.path.length ||
      a.actions < fallback.pick.actions ||
      !a.tools.includes('ww:pick')
    )
      return reject('pick unavailable')
    const roll = nextDie(n.rng)
    const face = test.face ?? roll.face
    if (test.face === undefined) n.rng = roll.rng
    const base = s.definition.lockpick,
      tool = rule('ww:pick').lockpickBonus!,
      dc = d.dc
    const outcome = degree(face, base + tool, dc)
    if (outcome === 'critical failure') return reject('unsupported pick breakage')
    d.locked = outcome === 'failure'
    if (d.locked) d.failedAttempts++
    event.cost = fallback.pick.actions
    event.sources = [
      'ww:scout',
      'ww:security',
      'ww:pick',
      'ww:lock',
      'ww:opening',
      'rulings.check',
      'rulings.pick',
    ]
    event.check = {
      face,
      base,
      tool,
      total: face + base + tool,
      dc,
      degree: outcome,
      mode: test.face === undefined ? 'seeded' : 'controlled',
    }
  } else {
    if (intent.path.length || !s.events.some((e) => e.check)) return reject('incomplete round')
    // Fixture participants explicitly pass unused actions, including the scout.
    n.pending = []
    event.seconds = fallback.encounter.roundSeconds
    event.sources = ['rulings.encounter']
    n.clock += event.seconds
    n.round++
    a.actions = 0
  }
  a.actions -= event.cost
  event.remaining = a.actions
  if (!a.actions && intent.action !== 'finish') n.pending = ['scout-pass']
  n.events.push(event)
  n.revision++
  if (event.check && test.abortAfterRoll) return reject('staged abort')
  return { state: n, result: { accepted: true, revision: n.revision } }
}
export function restore(value: unknown, allowControlled = false): Save {
  const s = value as Save
  if (s?.format !== 'depot-save-1') throw Error('Unsupported save format')
  if (!eq(s.rules, pin)) throw Error('Rules dependency mismatch')
  const installed = load(s.scene?.module).module
  if (!eq(installed, depot)) throw Error('Pinned module mismatch')
  const init = start(s.campaign, s.definition, s.rng.seed)
  let state = init
  if (!Array.isArray(s.events) || s.events.length > 6) throw Error('Invalid event history')
  for (const e of s.events) {
    const result = step(
      state,
      e.intent,
      allowControlled && e.check?.mode === 'controlled' ? { face: e.check.face } : {},
    )
    if (!result.result.accepted) throw Error('Invalid command history')
    state = result.state
  }
  if (!eq(state, s)) throw Error('Snapshot mismatch')
  return state
}
export function project(s: Save) {
  return structuredClone({
    campaign: s.campaign,
    revision: s.revision,
    actor: s.actor.id,
    name: s.definition.name,
    position: s.actor.position,
    actions: s.actor.actions,
    clock: s.clock,
    round: s.round,
    door: s.door,
    cells: s.map.walkable,
    landings: s.map.landings,
    connector: s.map.connector,
    contacts: [],
    log: s.events.map((e) => ({
      action: e.intent.action,
      cost: e.cost,
      check: e.check,
      remaining: e.remaining,
    })),
    targets:
      s.pending.length === 0
        ? []
        : s.events.some((e) => e.check)
          ? ['round']
          : s.actor.position.x === 6
            ? [s.door.id]
            : ['corridor'],
  })
}
export type PlayerView = ReturnType<typeof project>
export const needsRefresh = (v: PlayerView, revision: number) => revision !== v.revision + 1
