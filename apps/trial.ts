import { el, safe } from './shared.ts'
import type { Preview } from '../packages/core/index.ts'
export function trial(p: Preview) {
  const s = p.snapshot(),
    state = s.state,
    site = s.module.records.find((r) => r.kind === 'site')!
  const host = el('trial')
  host.innerHTML = `<hr><div class="tag">${safe(site.name)} · ${state.status}</div>
 <p>Player credit · ${state.playerCredit ? 'Yes' : 'No'} &nbsp; / &nbsp; Claims · ${state.claims.length}</p><div class="row"></div>`
  const row = host.querySelector('.row')!
  for (const [name, actor, action] of [
    ['Deliver', 'player', 'deliver'],
    ['Rival delivers', 'rival', 'deliver'],
    ['Destroy', 'player', 'destroy'],
    ['Reset', 'player', 'reset'],
  ] as const) {
    const b = document.createElement('button')
    b.textContent = name
    b.disabled = action !== 'reset' && state.status !== 'open'
    b.onclick = () => {
      if (action === 'reset') p.reset()
      else {
        const job = s.module.records.find((r) => r.kind === 'quest')!
        const target = state.cargo.find((c) => c.definition === job.cargo)!
        p.send({
          schema: 1,
          command: 'cmd-' + state.revision,
          actor,
          action,
          target: target.id,
          expectedRevision: state.revision,
          campaign: state.campaign,
        })
      }
      trial(p)
    }
    row.append(b)
  }
}
