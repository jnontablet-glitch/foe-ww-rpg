import { el } from '../shared.ts'
import type { PlayerView, Point } from '../../packages/runtime/index.ts'

const canvas = el('map') as HTMLCanvasElement
canvas.width = 1760
canvas.height = 656
canvas.tabIndex = 0
const g = canvas.getContext('2d')!
g.scale(2, 2)
const mint = '#89f3cb', gold = '#ffca74', dim = '#9db8b7'
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y && a.z === b.z
const level = (z: number) => (z > 0 ? '+' : '') + z + ' ft'
const cells = (v: PlayerView) => [...v.cells, v.door, ...v.landings]
const tile = (p: Point) => [40 + p.x * 100, 38 + p.y * 88] as const
function label(t: string, x: number, y: number, color = dim, size = 14) {
  g.fillStyle = color
  g.font = 'bold ' + size + 'px monospace'
  g.textAlign = 'center'
  g.fillText(t, x, y)
}
function draw(v: PlayerView, selected: Point) {
  g.clearRect(0, 0, 880, 328)
  const floor = cells(v).filter(p => p.z === selected.z)
  for (let x = 0; x < 8; x++) {
    label(String(x).padStart(2, '0'), 90 + x * 100, 24)
    for (let y = 0; y < 3; y++) {
      const [a,b] = tile({x,y,z:selected.z})
      if (!x) label(String(y), 20, b + 49)
      g.strokeStyle = '#1d353b'
      g.strokeRect(a,b,100,88)
      label('+',a+50,b+49,'#355057')
    }
  }
  for (const p of floor) {
    const [a,b] = tile(p)
    const active = same(p, selected), actor = same(p,v.position), door = same(p,v.door)
    const landing = v.landings.find(l => same(p,l))
    const color = door ? gold : actor ? mint : landing ? '#a4caff' : dim
    g.fillStyle = active ? '#374539' : actor ? '#154438' : door ? '#362e25' : '#193238'
    g.fillRect(a+2,b+2,96,84)
    if (active) {
      g.strokeStyle = gold
      g.lineWidth = 3
      g.strokeRect(a+3,b+3,94,82)
      g.lineWidth = 1
    }
    label(actor ? '@' : door ? (v.door.locked ? '#' : '=') : landing ? '%' : '·',a+50,b+46,color,36)
    label(actor ? 'YOU' : door ? (v.door.locked ? 'LOCKED' : 'UNLOCKED') :
      landing ? landing.key.toUpperCase() : p.x * 5 + ' ft',a+50,b+71,active ? gold : color)
  }
  canvas.setAttribute('aria-label', 'Depot at ' + level(selected.z) + '. Arrow keys inspect projected tiles. ' +
    floor.map(p => p.x + ',' + p.y + ' ' + describe(v,p)).join('. '))
}
function describe(v: PlayerView,p: Point) {
  if (same(p,v.position)) return v.name
  if (same(p,v.door)) return 'Storehouse door · ' + (v.door.locked ? 'locked' : 'unlocked')
  const landing = v.landings.find(l => same(l,p))
  return landing ? landing.key + ' landing' : 'Corridor · ' + p.x * 5 + ' ft east'
}

let selected: Point
export function depot(v: PlayerView, reset: boolean, act: HTMLButtonElement, send: (op:string)=>void) {
  const target = v.targets[0]
  // The Phase B request builder accepts only the complete eastward route.
  const end = v.cells.at(-1)!
  const focus = target === 'corridor' ? end : target === v.door.id ? v.door : v.position
  if (reset || !selected) selected = focus
  const floor = () => cells(v).filter(p => p.z === selected.z)
  const op = target === 'corridor' ? 'stride' : target === v.door.id ? 'pick' : target === 'round' ? 'finish' : ''
  function select(p: Point) {
    selected = p
    draw(v,p)
    const valid = same(p,focus) || op === 'finish'
    act.disabled = !valid || !op
    act.textContent = ({stride:'Stride 30 ft', pick:'Pick lock', finish:'Finish round'} as Record<string,string>)[op] ?? 'Round complete'
    act.onclick = () => send(op)
    el('selection').textContent = describe(v,p)
    el('coords').textContent = 'X ' + p.x + '   Y ' + p.y + '   Z ' + level(p.z)
    el('hint').textContent = !op ? 'End of the one-round depot exercise.' :
      op === 'finish' ? 'End this round. The door stays closed.' :
      valid ? (op === 'stride' ? '1 action · Follow the corridor to the lock.' : '2 actions · Lockpick +4 · Tool +5') :
      v.landings.some(l => same(l,p)) ? 'Inspection only. Stair travel is unavailable.' :
      op === 'stride' ? 'Stride to the 30 ft tile before picking the lock.' : 'Select the storehouse door to pick the lock.'
    el('focus').hidden = valid || !op
    el('focus').textContent = op === 'stride' ? 'Select 30 ft tile' : 'Select door'
    for (const b of el('layers').querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(Number(b.value) === p.z))
  }
  el('layers').replaceChildren()
  for (const z of new Set(cells(v).map(p => p.z))) {
    const b = document.createElement('button')
    b.textContent = level(z)
    b.value = String(z)
    b.onclick = () => {
      if (selected.z !== z) select(cells(v).find(p => p.z === z && p.x === selected.x && p.y === selected.y)
        ?? cells(v).find(p => p.z === z)!)
    }
    el('layers').append(b)
  }
  el('focus').onclick = () => select(focus)
  canvas.onclick = e => {
    const box = canvas.getBoundingClientRect()
    const x = (e.clientX-box.left)*880/box.width, y = (e.clientY-box.top)*328/box.height
    const point = floor().find(p => {
      const [a,b] = tile(p)
      return x >= a && x < a+100 && y >= b && y < b+88
    })
    if (point) select(point)
  }
  canvas.onkeydown = e => {
    const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
    const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
    if (!dx && !dy) return
    e.preventDefault()
    const next = floor().filter(p => dx ? p.y === selected.y && dx*(p.x-selected.x)>0 :
      p.x === selected.x && dy*(p.y-selected.y)>0).sort((a,b)=>dx*(a.x-b.x)+dy*(a.y-b.y))[0]
    if (next) select(next)
  }
  select(selected)
}
