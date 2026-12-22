import { el, masthead, download, pickFile, safe } from '../shared.ts'
import { trial } from '../trial.ts'
import { depot, seed } from '../headless/depot.ts'
import { open, saveDraft, readDraft } from '../../packages/adapters/browser.ts'
import * as kit from '../../packages/authoring/index.ts'
import type { Entity, Kind, DefinitionID } from '../../packages/contracts/index.ts'
masthead(true)
const db = open(),
  templates = depot().module
let draft = kit.create(templates.manifest)
let play: ReturnType<typeof kit.preview> | undefined
const notes = el('notes') as HTMLTextAreaElement
const rows = () => draft.module.records
const get = (id: string) => rows().find((r) => r.id === id)
const notice = (msg: string, err = false) => {
  el('notice').textContent = msg
  el('notice').classList.toggle('error', err)
}
function fail(e: unknown) {
  notice(e instanceof Error ? e.message : String(e), true)
}
function close() {
  play = undefined
  el('trial').replaceChildren()
}
function changed() {
  if (play?.stale()) {
    el('trial').textContent = 'Draft changed. Start preview again.'
  }
  el('issues').replaceChildren()
  notice('Draft edited · Validate before export')
}
function select(id: DefinitionID) {
  const row = get(id)
  if (!row) return
  draft.selected = id
  render()
}
function add(r: Entity) {
  if (!get(r.id)) kit.add(draft, r)
}
function list() {
  el('count').textContent = String(rows().length)
  const box = el('records')
  box.replaceChildren()
  for (const r of templates.records) {
    const item = get(r.id)
    const b = document.createElement('button')
    b.innerHTML =
      `<small>${r.kind} / ${r.id.split(':')[1]}</small>` + safe(item?.name ?? '+ Create ' + r.name)
    b.classList.toggle('selected', draft.selected === r.id)
    b.onclick = () => {
      if (!item) {
        add(r)
        changed()
      }
      select(r.id)
    }
    box.append(b)
  }
}
const fields: Record<string, Record<string, Kind>> = {
  settlement: { dispatcher: 'npc' },
  placement: { template: 'enemy', site: 'site' },
  shipment: { site: 'site' },
  quest: { issuer: 'npc', cargo: 'shipment', receiver: 'settlement' },
}
function render() {
  list()
  notes.value = draft.notes
  const box = el('inspector'),
    row = get(draft.selected ?? '')
  if (!row) {
    box.innerHTML =
      '<small>Fixed adventure · 0.1.0</small><h2>Missing shipment</h2><p>Build a two-level storehouse and link a dispatcher to the missing crate. Create the eight records individually or add the full set, then edit and test.</p>'
    return
  }
  box.innerHTML = `<small>${row.kind} / ${safe(row.id)}</small><h2>Record details</h2><label>Display name<input id="name" value="${safe(row.name)}"></label><div id="links"></div>`
  const edit = (fn: (r: Entity) => void) => {
    try {
      kit.edit(draft, row.kind, row.id, fn)
      changed()
      render()
    } catch (e) {
      fail(e)
      render()
    }
  }
  const name = el('name') as HTMLInputElement
  name.onchange = () => {
    try {
      kit.edit(draft, row.kind, row.id, (r) => (r.name = name.value))
      changed()
      list()
    } catch (e) {
      name.value = row.name
      fail(e)
    }
  }
  for (const [field, k] of Object.entries(fields[row.kind] ?? {})) {
    const label = document.createElement('label')
    label.textContent = field
    const select = document.createElement('select')
    select.id = field
    const current = String(Reflect.get(row, field))
    for (const target of rows().filter((r) => r.kind === k))
      select.add(new Option(target.name + ' · ' + target.id, target.id))
    if (!get(current)) select.add(new Option('Missing · ' + current, current))
    select.value = current
    select.onchange = () => edit((r) => Reflect.set(r, field, select.value))
    label.append(select)
    el('links').append(label)
  }
  if (row.kind === 'shipment' || row.kind === 'placement') {
    const label = document.createElement('label')
    label.textContent = 'Room'
    const sel = document.createElement('select')
    for (const key of ['lower', 'upper']) sel.add(new Option(key, key))
    sel.value = row.room
    sel.onchange = () => edit((r) => Reflect.set(r, 'room', sel.value))
    label.append(sel)
    el('links').append(label)
  }
  if (row.kind === 'site') {
    const panel = document.createElement('div'),
      stairs = !!row.stairs.length
    panel.innerHTML = `<hr><div class="tag">Walk only · Two levels</div>
  <svg viewBox="0 0 400 142" width="100%" role="img" aria-label="Storehouse route">
  <g stroke="#76968c" fill="#213938"><rect x="8" y="71" width="124" height="60" rx="4"/><rect x="266" y="10" width="124" height="60" rx="4"/></g>
  <g fill="#efe8ce" font-family="monospace" font-size="14"><text x="22" y="96">01 / LOWER</text><text x="22" y="117">Entrance</text><text x="280" y="35">02 / UPPER</text><text x="280" y="56">Landing</text></g>
  ${stairs ? '<path d="M132 100h28V85h27V70h27V55h27V40h25" stroke="#f6bd6e" stroke-width="4" fill="none"/>' : '<text fill="#ffac94" x="154" y="78">No route</text>'}</svg>
  <button id="stairs">${stairs ? 'Remove stairs' : 'Restore stairs'}</button>`
    box.append(panel)
    el('stairs').onclick = () =>
      edit((r) => {
        if (r.kind === 'site') r.stairs = stairs ? [] : [{ lower: 'lower', upper: 'upper' }]
      })
  }
  if (row.kind === 'quest')
    el('links').insertAdjacentHTML(
      'beforeend',
      '<p>Delivery completes the objective. Only player delivery earns credit. Destruction fails the job.</p>',
    )
}
function validate() {
  const result = kit.validate(draft)
  const { issues, links } = result,
    box = el('issues')
  box.replaceChildren()
  if (!issues.length)
    box.innerHTML = `<p>${rows().length} records · ${links.length} references</p><span class="tag">Ready for preview</span>`
  for (const issue of issues) {
    const b = document.createElement('button')
    b.textContent = issue.record + '.' + issue.path + ' · ' + issue.message
    b.onclick = () => {
      const target = get(issue.record)
      if (target) {
        select(target.id)
        ;(document.getElementById(issue.path) ?? el('name')).focus()
      } else el('all').focus()
    }
    box.append(b)
  }
  notice(
    issues.length ? issues.length + ' issue(s) · Select one to inspect' : 'All references valid',
    !!issues.length,
  )
  return !issues.length
}
function replace(next: typeof draft, msg: string) {
  close()
  draft = next
  render()
  el('issues').replaceChildren()
  notice(msg)
}
el('all').onclick = () => {
  templates.records.forEach(add)
  changed()
  select('depot:site')
}
el('new').onclick = () => replace(kit.create(templates.manifest), 'New draft · No records')
el('save').onclick = async () => {
  try {
    await saveDraft(await db, kit.saveDraft(draft))
    notice('Draft saved on this device')
  } catch (e) {
    fail(e)
  }
}
el('load').onclick = async () => {
  try {
    replace(kit.reopenDraft(await readDraft(await db)), 'Draft reopened')
  } catch (e) {
    fail(e)
  }
}
notes.oninput = () => {
  draft.notes = notes.value
  changed()
}
el('validate').onclick = validate
el('preview').onclick = () => {
  if (!validate()) return
  play = kit.preview(draft, 'test', seed)
  trial(play.session)
}
el('close').onclick = close
el('export').onclick = () => {
  if (validate()) download('depot.json', JSON.stringify(kit.publish(draft), null, 2) + '\n')
}
pickFile(
  'import',
  (raw) => {
    const d = kit.importPublic(JSON.parse(raw))
    const site = d.module.records.find((r) => r.kind === 'site')!
    if (
      site.entry !== 'lower' ||
      site.rooms.length !== 2 ||
      site.stairs.length !== 1 ||
      site.stairs[0]?.lower !== 'lower' ||
      site.stairs[0]?.upper !== 'upper'
    )
      throw Error('Editor requires the fixed lower and upper depot landings')
    if (
      d.module.records.length !== templates.records.length ||
      templates.records.some(
        (t) => !d.module.records.some((r) => r.kind === t.kind && r.id === t.id),
      )
    )
      throw Error('Editor supports the eight depot slots only')
    replace(d, 'Module imported without private notes')
    validate()
  },
  fail,
)
render()
notice('New draft · No records')
