import {
  Module,
  Dependency,
  BASE,
  type Entity,
  type Kind,
  type Issue,
  type Link,
  type Of,
} from '../contracts/index.ts'

export class Invalid extends Error {
  issues: Issue[]
  constructor(issues: Issue[]) {
    super(JSON.stringify(issues))
    this.issues = issues
  }
}
export function walkingRooms(site: Of<'site'>) {
  const seen = new Set([site.entry])
  const edges = new Map<string, string[]>()
  for (const { lower, upper } of site.stairs) {
    for (const [a, b] of [
      [lower, upper],
      [upper, lower],
    ] as const) {
      if (!edges.has(a)) edges.set(a, [])
      edges.get(a)!.push(b)
    }
  }
  for (const a of seen) for (const b of edges.get(a) ?? []) seen.add(b)
  return seen
}
export function inspect(input: unknown, available: Dependency[] = [BASE]) {
  const issues: Issue[] = [],
    links: Link[] = []
  const bad = (record: string, path: string, code: string, message = code) => {
    issues.push({ record, path, code, message })
  }
  const parsed = Module.safeParse(input)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const [group, index] = issue.path
      const row = (input as Partial<Module> | null)?.records?.[Number(index)]
      const record =
        group === 'records' && typeof row?.id === 'string' ? row.id : String(group ?? 'module')
      const paths = issue.code === 'unrecognized_keys' ? issue.keys : ['']
      for (const key of paths)
        bad(
          record,
          [...issue.path, key].filter((k) => k !== '').join('.') || '$',
          issue.code,
          issue.message,
        )
    }
    return { issues, links }
  }
  const { manifest: m, records } = parsed.data
  const deps = new Map<string, Dependency>()
  for (const [i, value] of available.entries()) {
    const parsedDep = Dependency.safeParse(value)
    if (!parsedDep.success) {
      bad('catalog', 'dependencies.' + i, 'invalid-dependency')
      continue
    }
    const d = parsedDep.data
    if (deps.has(d.id) || d.id === m.id) bad(d.id, 'id', 'duplicate-package')
    deps.set(d.id, d)
  }
  deps.set(m.id, { id: m.id, version: m.version, dependencies: m.dependencies })
  const active = new Set<string>(),
    finished = new Set<string>()
  function visit(id: string) {
    active.add(id)
    const declared = new Set<string>()
    deps.get(id)!.dependencies.forEach((p, i) => {
      const path = 'dependencies.' + i
      if (declared.has(p.id)) bad(id, path + '.id', 'duplicate-pin')
      declared.add(p.id)
      const d = deps.get(p.id)
      if (!d) bad(id, path + '.id', 'missing-dependency', p.id)
      else if (d.version !== p.version) bad(id, path + '.version', 'wrong-version', p.id)
      else if (active.has(p.id)) bad(id, path + '.id', 'dependency-cycle', p.id)
      else if (!finished.has(p.id)) visit(p.id)
    })
    active.delete(id)
    finished.add(id)
  }
  visit(m.id)
  if (!m.dependencies.some((p) => p.id === BASE.id && p.version === BASE.version))
    bad(m.id, 'dependencies', 'base-pin-required')
  const db = new Map<string, Entity>()
  records.forEach((r, i) => {
    if (!r.id.startsWith(m.id + ':')) bad(r.id, 'id', 'namespace')
    if (db.has(r.id)) bad(r.id, 'records.' + i + '.id', 'duplicate-id')
    else db.set(r.id, r)
  })
  for (const kind of ['quest', 'site', 'settlement'] as const)
    if (records.filter((r) => r.kind === kind).length !== 1)
      bad(m.id, 'records', 'expected-one-' + kind)
  if (!records.some((r) => r.kind === 'placement')) bad(m.id, 'records', 'missing-placement')
  for (const r of records) {
    function link<K extends Kind>(field: string, to: string, kind: K): Of<K> | undefined {
      const dest = db.get(to)
      if (!dest || dest.kind !== kind) {
        bad(r.id, field, dest ? 'wrong-type' : 'missing-reference', kind + ' ' + to)
        return
      }
      links.push({ from: r.id, field, to, kind })
      return dest as Of<K>
    }
    switch (r.kind) {
      case 'settlement':
        link('dispatcher', r.dispatcher, 'npc')
        break
      case 'site': {
        const rooms = new Map<string, Of<'site'>['rooms'][number]>()
        const positions = new Set<string>()
        r.rooms.forEach((room, i) => {
          if (rooms.has(room.key)) bad(r.id, 'rooms.' + i + '.key', 'duplicate-room')
          const pos = JSON.stringify(room.position)
          if (positions.has(pos)) bad(r.id, 'rooms.' + i + '.position', 'overlap')
          positions.add(pos)
          rooms.set(room.key, room)
        })
        if (!rooms.has(r.entry)) bad(r.id, 'entry', 'missing-room')
        r.stairs.forEach(({ lower, upper }, i) => {
          const l = rooms.get(lower),
            u = rooms.get(upper)
          if (!l) bad(r.id, 'stairs.' + i + '.lower', 'missing-landing')
          if (!u) bad(r.id, 'stairs.' + i + '.upper', 'missing-landing')
          if (l && u && l.position.z >= u.position.z)
            bad(r.id, 'stairs.' + i + '.upper', 'invalid-elevation')
        })
        break
      }
      case 'placement':
      case 'shipment': {
        if (r.kind === 'placement') link('template', r.template, 'enemy')
        const site = link('site', r.site, 'site')
        if (site && !site.rooms.some((room) => room.key === r.room))
          bad(r.id, 'room', 'missing-room')
        break
      }
      case 'quest': {
        link('issuer', r.issuer, 'npc')
        const town = link('receiver', r.receiver, 'settlement')
        if (town && town.dispatcher !== r.issuer) bad(r.id, 'issuer', 'dispatcher-mismatch')
        const cargo = link('cargo', r.cargo, 'shipment')
        const site = cargo && db.get(cargo.site)
        if (cargo && site?.kind === 'site' && !walkingRooms(site).has(cargo.room))
          bad(
            site.id,
            'stairs',
            'walk-unreachable',
            r.id + '.cargo requires ' + cargo.room + ' (walk-only)',
          )
      }
    }
  }
  return { issues, links }
}
export function load(input: unknown, dependencies: Dependency[] = [BASE]) {
  const report = inspect(input, dependencies)
  if (report.issues.length) throw new Invalid(report.issues)
  return { module: Module.parse(input), links: report.links }
}
export class Catalog {
  #installed?: ReturnType<typeof load>
  read() {
    return structuredClone(this.#installed)
  }
  install(input: unknown, deps: Dependency[] = [BASE]) {
    this.#installed = load(input, deps)
    return this.read()!
  }
}
