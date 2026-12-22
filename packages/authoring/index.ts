import { Draft, Entity, type Module, type Kind, type Of } from '../contracts/index.ts'
import { load, inspect } from '../content/index.ts'
import { Preview } from '../core/index.ts'

export function create(manifest: Module['manifest']): Draft {
  return Draft.parse({
    format: 'draft-1',
    notes: '',
    selected: null,
    module: { manifest, records: [] },
  })
}
export function add(d: Draft, record: Entity) {
  d.module.records.push(Entity.parse(record))
}
export function edit<K extends Kind>(d: Draft, kind: K, id: string, change: (r: Of<K>) => void) {
  const i = d.module.records.findIndex((r) => r.kind === kind && r.id === id)
  if (i < 0) throw Error('unknown ' + kind + ' ' + id)
  const edited = structuredClone(d.module.records[i]) as Of<K>
  change(edited)
  if (edited.id !== id || edited.kind !== kind) throw Error('immutable key')
  d.module.records[i] = Entity.parse(edited)
}
export function search(d: Draft, query: string, kind?: Kind) {
  return structuredClone(
    d.module.records.filter(
      (r) =>
        (!kind || r.kind === kind) &&
        (r.name + ' ' + r.id).toLowerCase().includes(query.toLowerCase()),
    ),
  )
}
export const validate = (d: Draft) => inspect(d.module)
export const saveDraft = (d: Draft) => JSON.stringify(Draft.parse(d))
export const reopenDraft = (json: string) => Draft.parse(JSON.parse(json))
export const publish = (d: Draft) => load(d.module).module
export const importPublic = (input: unknown): Draft => ({
  format: 'draft-1',
  selected: null,
  notes: '',
  module: load(input).module,
})
export function preview(d: Draft, id: string, seed: number) {
  const session = new Preview(publish(d), id, seed)
  const revision = saveDraft(d)
  return { session, stale: () => saveDraft(d) !== revision }
}
