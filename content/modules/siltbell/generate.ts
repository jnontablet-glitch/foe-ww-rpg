import { create, add, validate, publish, saveDraft } from '../../../packages/authoring/index.ts'
import { walkingRooms } from '../../../packages/content/index.ts'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'

export const seeds = [42, 43, 44] as const
export const digest = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex')

export function generate(seed: typeof seeds[number]) {
  if (!seeds.includes(seed)) throw Error('Unversioned Siltbell seed')
  const plan = seed % 3
  const draft = create({
    id: 'siltbell', version: '0.1.' + plan, schema: 1, engine: '006-A',
    dependencies: [{ id: 'synthetic-base', version: '1.0.0' }],
    provenance: { kind: 'synthetic', source: 'WWTRPG-005 Siltbell v1 seed ' + seed },
  })
  draft.notes = 'Private staging cue — Ring the cracked bell twice when the clean tank runs dry.'
  draft.selected = 'siltbell:second-bell'
  add(draft, { kind:'settlement', id:'siltbell:yard', name:'Siltbell Water Exchange',
    dispatcher:'siltbell:tally' })
  add(draft, { kind:'npc', id:'siltbell:tally', name:'Short Measure, cistern keeper' })
  add(draft, { kind:'enemy', id:'siltbell:crab', name:'Filter crab' })
  // Two stair towers share the dry sump. A third stair determines the approach.
  const approaches = [
    {lower:'intake', upper:'gauge'},
    {lower:'intake', upper:'winch'},
    {lower:'intake', upper:'gauge'},
  ]
  const stairs = [approaches[plan]!, {lower:'sump',upper:'winch'}, {lower:'sump',upper:'gauge'}]
  if (plan === 2) stairs.push({lower:'intake',upper:'winch'})
  const rooms = [
    {key:'intake', position:{x:0,y:0,z:0}},
    {key:'sump', position:{x:1,y:1,z:0}},
    {key:'gauge', position:{x:1,y:0,z:1}},
    {key:'winch', position:{x:0,y:1,z:1}},
  ]
  add(draft, {kind:'site', id:'siltbell:pump', name:'No. 9 Backwash House',
    profile:'walk-only', entry:'intake', rooms, stairs})
  const guard = ['gauge','sump','winch'][plan]!
  add(draft, {kind:'placement', id:'siltbell:nest', name:'Filter crab in a split strainer',
    template:'siltbell:crab',site:'siltbell:pump',room:guard})
  for (const [id,room] of [['siltbell:nine','gauge'],['siltbell:six','winch']] as const)
    add(draft, {kind:'shipment',id,name:'Brass meter drum',site:'siltbell:pump',room})
  add(draft, {kind:'quest',id:'siltbell:second-bell', name:'Before the Second Bell',
    issuer:'siltbell:tally',receiver:'siltbell:yard',cargo:'siltbell:nine',
    complete:'received',fail:'destroyed',credit:'player-delivery-only',reward:'one-claim'})
  const report = validate(draft)
  if (report.issues.length) throw Error(JSON.stringify(report.issues))
  const fixed = publish(draft)
  const site = fixed.records.find(r=>r.kind==='site')!
  const tag = 'siltbell-' + fixed.manifest.version
  const recipe = {seed,tag,guard,stairs,reachable:[...walkingRooms(site)].sort(),
    links:report.links.length,sha256:digest(fixed)}
  return {draft,fixed,recipe}
}

export function artifacts() {
  const files = new Map<string,string>()
  const pretty = (value:unknown) => JSON.stringify(value,null,2)+'\n'
  const variants = seeds.map(seed=>{
    const {draft,fixed,recipe} = generate(seed)
    files.set('private/'+recipe.tag+'.draft.json',saveDraft(draft)+'\n')
    files.set('public/'+recipe.tag+'.json',pretty(fixed))
    return recipe
  })
  files.set('recipe.json',pretty({generator:'siltbell-v1',base:'1b30c38134d9c36c81683b26ded018feb0381841',
    selector:'seed % 3', normalization:'UTF-8 JSON.stringify(publish(draft))',variants}))
  return files
}
if (import.meta.main) {
  for (const [path,data] of artifacts()) writeFileSync(new URL(path,import.meta.url),data)
}
