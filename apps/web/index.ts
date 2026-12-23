import { el, masthead, download, pickFile } from '../shared.ts'
import { trial } from '../trial.ts'
import { Catalog } from '../../packages/content/index.ts'
import { Preview } from '../../packages/core/index.ts'
import type { PlayerView } from '../../packages/runtime/index.ts'
import { depot } from './depot.ts'
import './player.css'
masthead()
const section = el('map').closest('section')!
section.querySelector('.tag')!.outerHTML = '<span id="phase"></span>'
el('map').insertAdjacentHTML('beforebegin', `
  <div class="bar tools">
    <div class="row"><small>Layer</small><div id="layers" class="row"></div></div>
    <small>5 ft / cell &nbsp; · &nbsp; East →</small>
  </div>`)
el('map').insertAdjacentHTML('afterend', `
  <div class="legend"><span>@ You</span><span>· Corridor</span><span># Locked</span><span>= Unlocked</span><span>% Landing</span><span>+ No data</span></div>
  <div class="bar inspect"><div aria-live="polite"><small id="coords"></small><h2 id="selection"></h2></div>
  <button id="focus">Select target</button></div>`)
el('act').insertAdjacentHTML('beforebegin','<kbd>Enter</kbd>')
el('act').parentElement!.classList.add('action')
el('log').setAttribute('role','log')
el('actor').insertAdjacentHTML('afterend','<div id="round"></div><button id="mode" aria-pressed="false">Combat preview</button>')
document.querySelector('aside small')!.parentElement!.lastElementChild!.textContent =
  'Combat preview changes the display only. Select tiles with the mouse or focus the map and use arrow keys.'
document.querySelector('aside small')!.textContent = 'Depot trial / 004'
for (const label of document.querySelectorAll('label.button')) {
  label.setAttribute('role','button')
  label.setAttribute('tabindex','0')
  label.addEventListener('keydown', e => {
    if (e instanceof KeyboardEvent && ['Enter',' '].includes(e.key)) {
      e.preventDefault()
      ;(label as HTMLElement).click()
    }
  })
}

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
function phase(preview: boolean) {
  el('mode').setAttribute('aria-pressed',String(preview))
  el('mode').textContent = preview ? 'Exit combat preview' : 'Combat preview'
  el('phase').textContent = preview ? 'Combat · display only' : v.targets.length ? 'Encounter' : 'Round complete'
  section.classList.toggle('combat',preview)
}
el('mode').onclick = () => { if (v) phase(el('mode').getAttribute('aria-pressed') !== 'true') }
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey &&
    (e.target === document.body || e.target === el('map'))) {
    e.preventDefault()
    act.click()
  }
})
worker.onerror = (e) => {
  busy = false
  status(e.message, true)
}
worker.onmessage = ({ data }) => {
  busy = false
  if (data.error) {
    if (v) slot = v.campaign
    status('Not saved · ' + data.error + (data.error === 'Refresh required' ? ' · Reload the current save.' : ''), true)
    return
  }
  if (data.download) {
    download(slot + '.json', data.download)
    return
  }
  const changed = v?.campaign !== data.view.campaign
  const reset = changed || v?.revision !== data.view.revision
  v = data.view
  phase(!changed && el('mode').getAttribute('aria-pressed') === 'true')
  el('round').textContent = (v.targets.length ? 'Round ' + v.round : 'Round complete') + ' · Revision ' + v.revision
  for (const id of ['east', 'west']) el(id).classList.toggle('selected', id === slot)
  el('actor').textContent = v.name
  const check = v.log.at(-1)?.check
  const saved = data.head === v.revision
  el('head').textContent = 'Revision ' + v.revision + ' · ' + (saved ? 'Saved' : 'Unsaved')
  status(
    saved
      ? 'Saved · ' + v.name + ' · revision ' + v.revision
      : 'Unsaved · ' + v.name + ' · revision ' + v.revision + (check ? ' · Lockpick ' + check.total + ' vs DC ' + check.dc + ' · ' + check.degree : ''),
  )
  el('stats').innerHTML =
    `<dt>Actions left</dt><dd>${v.actions}</dd><dt>Distance</dt><dd>${v.position.x * 5} ft</dd><dt>Elapsed</dt><dd>${v.clock} s</dd><dt>Lock DC</dt><dd>${v.door.dc}</dd>`
  depot(v, reset, act, send)
  el('log').innerHTML =
    v.log
      .map(
        (e) =>
          `<p>${e.check ? `Lockpick · ${e.check.face} + ${e.check.base} + ${e.check.tool} = ${e.check.total} vs DC ${e.check.dc} · ${e.check.degree}` : e.action === 'stride' ? 'Stride · 30 feet east' : 'Round complete · 6 seconds elapsed'} · ${e.remaining} actions left</p>`,
      )
      .join('') || '<p>Known mechanical lock ahead. Move east to reach it.</p>'
}
send('open')
