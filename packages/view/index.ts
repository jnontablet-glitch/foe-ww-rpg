import type { Snapshot } from '../contracts/index.ts'

// Explicit fixture visibility policy. Only entry, public stair endpoints and observed player actions.
export function visible({ state: s, module: m }: Snapshot) {
  const site = m.records.find((r) => r.kind === 'site')!
  const dispatcher = m.records.find(
    (r) => r.kind === 'npc' && r.id === m.records.find((v) => v.kind === 'settlement')!.dispatcher,
  )!
  const stairs = site.stairs.filter((e) => e.lower === site.entry || e.upper === site.entry)
  const keys = new Set([site.entry, ...stairs.flatMap((e) => [e.lower, e.upper])])
  const job = m.records.find((r) => r.kind === 'quest')!
  const parcel = s.cargo.find((c) => c.definition === job.cargo)!
  return structuredClone({
    schema: 1,
    campaign: s.campaign,
    revision: s.revision,
    actor: 'player',
    map: { entry: site.entry, cells: site.rooms.filter((r) => keys.has(r.key)), stairs },
    contacts: [{ id: dispatcher.id, name: dispatcher.name }],
    log: s.events
      .filter((e) => e.actor === 'player')
      .map((e) => ({ action: e.action, target: e.target })),
    target: parcel.id,
    status: s.status,
    playerCredit: s.playerCredit,
  })
}
export type View = ReturnType<typeof visible>
