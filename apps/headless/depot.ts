import * as api from '../../packages/authoring/index.ts'
import type { Actor, Intent, Snapshot } from '../../packages/contracts/index.ts'
export const seed = 6006
export function depot(beforeEdits = false) {
  const d = api.create({
    id: 'depot',
    version: '0.1.0',
    schema: 1,
    engine: '006-A',
    dependencies: [{ id: 'synthetic-base', version: '1.0.0' }],
    provenance: { kind: 'synthetic', source: 'WWTRPG-006 Phase A fixed depot' },
  })
  api.add(d, {
    kind: 'settlement',
    id: 'depot:town',
    name: 'Rail Depot',
    dispatcher: 'depot:dispatch',
  })
  api.add(d, { kind: 'npc', id: 'depot:dispatch', name: 'Switch Point' })
  api.add(d, { kind: 'enemy', id: 'depot:guard', name: 'Watchpony' })
  api.add(d, {
    kind: 'site',
    id: 'depot:site',
    name: 'Storehouse',
    profile: 'walk-only',
    entry: 'lower',
    rooms: [
      { key: 'lower', position: { x: 0, y: 0, z: 0 } },
      { key: 'upper', position: { x: 0, y: 0, z: 1 } },
    ],
    stairs: [{ lower: 'lower', upper: 'upper' }],
  })
  api.add(d, {
    kind: 'placement',
    id: 'depot:watch',
    name: 'Watchpony',
    template: 'depot:guard',
    site: 'depot:site',
    room: 'upper',
  })
  for (const key of ['cargo', 'decoy'] as const)
    api.add(d, {
      kind: 'shipment',
      id: `depot:${key}`,
      name: 'Sealed crate',
      site: 'depot:site',
      room: 'upper',
    })
  api.add(d, {
    kind: 'quest',
    id: 'depot:job',
    name: 'Missing shipment',
    issuer: 'depot:dispatch',
    cargo: 'depot:cargo',
    receiver: 'depot:town',
    complete: 'received',
    fail: 'destroyed',
    credit: 'player-delivery-only',
    reward: 'one-claim',
  })
  if (!beforeEdits) {
    d.notes = 'PRIVATE_006_A_SWITCHYARD'
    d.selected = 'depot:site'
    api.edit(d, 'site', 'depot:site', (site) => {
      site.name = 'West Storehouse'
      site.rooms.find((r) => r.key === 'upper')!.position.x = 1
    })
  }
  return d
}
export function command(
  { state: s }: Snapshot,
  actor: Actor = 'player',
  action: Intent['action'] = 'deliver',
  key = 'cargo',
): Intent {
  return {
    schema: 1,
    campaign: s.campaign,
    command: 'cmd-' + s.revision,
    expectedRevision: s.revision,
    actor,
    action,
    target: s.cargo.find((c) => c.definition === 'depot:' + key)!.id,
  }
}
