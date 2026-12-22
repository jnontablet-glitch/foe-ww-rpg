import { el, masthead, download, pickFile } from '../shared.ts'
import { trial } from '../trial.ts'
import { Catalog } from '../../packages/content/index.ts'
import { Preview } from '../../packages/core/index.ts'
import type { PlayerView } from '../../packages/runtime/index.ts'
masthead()
const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
const catalog = new Catalog()
let slot = 'east',
  v: PlayerView,
  busy = false
const act = el('act') as HTMLButtonElement
function status(text: string, error = false) {
  el('notice').textContent = text
  el('notice').classList.toggle('error', error)
}
function send(op: string, payload?: string) {
  if (busy) return
  busy = true
  worker.postMessage({ op, slot, payload, revision: v?.revision })
}
for (const id of ['east', 'west'])
  el(id).onclick = () => {
    if (!busy && slot !== id) {
      if (
        v?.revision &&
        el('head').textContent?.includes('Unsaved') &&
        !confirm('Discard unsaved actions and change campaigns?')
      )
        return
      slot = id
      send('open')
    }
  }
for (const id of ['save', 'export']) el(id).onclick = () => send(id)
el('reload').onclick = () => send('open')
pickFile(
  'restore',
  (raw) => send('restore', raw),
  (e) => status(e, true),
)
pickFile(
  'module',
  (raw) => {
    const entry = catalog.install(JSON.parse(raw))
    const preview = new Preview(entry.module, 'test', 6006)
    el('moduleState').textContent =
      entry.module.records.length + ' records · ' + entry.links.length + ' references'
    trial(preview)
  },
  (msg) => (el('moduleState').textContent = 'Import rejected · ' + msg),
)
function map(v: PlayerView) {
  const ctx = (el('map') as HTMLCanvasElement).getContext('2d')!
  ctx.clearRect(0, 0, 1056, 338)
  ctx.font = '18px monospace'
  ctx.textAlign = 'center'
  for (let x = 0; x < 8; x++) {
    const left = 40 + x * 122
    for (const top of [50, 213]) {
      ctx.fillStyle = '#19292e'
      ctx.fillRect(left, top, 120, 70)
      ctx.fillStyle = '#344649'
      ctx.fillText('░░░░░░', left + 60, top + 41)
    }
    ctx.fillStyle = x === v.position.x ? '#205044' : '#27393b'
    ctx.fillRect(left, 122, 120, 89)
    ctx.fillStyle = x === 7 ? '#f6bd6e' : x === v.position.x ? '#a5f4cf' : '#869995'
    ctx.font = 'bold 42px monospace'
    ctx.fillText(
      x === v.position.x ? '@' : x === 7 ? (v.door.locked ? '▣' : '□') : '·',
      left + 60,
      179,
    )
    ctx.font = '18px monospace'
    ctx.fillText(x === 7 ? 'DOOR' : x * 5 + ' ft', left + 60, 313)
  }
  ctx.fillStyle = '#96e1c1'
  ctx.fillText('YOU', 100 + v.position.x * 122, 34)
  ctx.fillStyle = '#f6bd6e'
  ctx.fillText(v.door.locked ? 'LOCKED' : 'UNLOCKED', 954, 34)
  el('map').setAttribute(
    'aria-label',
    v.name +
      ' at ' +
      v.position.x * 5 +
      ' feet, door closed and ' +
      (v.door.locked ? 'locked' : 'unlocked'),
  )
}
worker.onerror = (e) => {
  busy = false
  status(e.message, true)
}
worker.onmessage = ({ data }) => {
  busy = false
  if (data.error) {
    status('Not saved · ' + data.error, true)
    return
  }
  if (data.download) {
    download(slot + '.json', data.download)
    return
  }
  v = data.view
  for (const id of ['east', 'west']) el(id).classList.toggle('selected', id === slot)
  el('actor').textContent = v.name
  const saved = data.head === v.revision
  el('head').textContent = 'Revision ' + v.revision + ' · ' + (saved ? 'Saved' : 'Unsaved')
  status(
    saved
      ? 'Saved · ' + v.name + ' · revision ' + v.revision
      : 'Unsaved · ' + v.name + ' · revision ' + v.revision,
  )
  el('stats').innerHTML =
    `<dt>Actions left</dt><dd>${v.actions}</dd><dt>Distance</dt><dd>${v.position.x * 5} ft</dd><dt>Elapsed</dt><dd>${v.clock} s</dd><dt>Lock DC</dt><dd>${v.door.dc}</dd>`
  map(v)
  const target = v.targets[0]
  const [label, op, hint] =
    target === 'corridor'
      ? ['Stride 30 ft', 'stride', 'Approach the door · 1 action']
      : target === v.door.id
        ? ['Pick lock', 'pick', 'Lockpick +4 · Tool +5 · 2 actions']
        : target
          ? ['Finish round', 'finish', 'The door remains closed.']
          : ['Round complete', '', 'Encounter proof complete.']
  act.disabled = !op
  act.textContent = label!
  act.onclick = () => send(op!)
  el('hint').textContent = hint!
  el('log').innerHTML =
    v.log
      .map(
        (e) =>
          `<p>${e.check ? `Lockpick · ${e.check.face} + ${e.check.base} + ${e.check.tool} = ${e.check.total} vs DC ${e.check.dc} · ${e.check.degree}` : e.action === 'stride' ? 'Stride · 30 feet east' : 'Round complete · 6 seconds elapsed'} · ${e.remaining} actions left</p>`,
      )
      .join('') || '<p>Known mechanical lock ahead. Move east to reach it.</p>'
}
send('open')
