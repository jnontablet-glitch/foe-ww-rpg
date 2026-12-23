import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { template, publish, load, canonical, digest } from '../../packages/local/publication.ts'

const root = 'content/modules/last-dispatch/'
const request = 'Two dispatch pouches on the shelf in the sorting annex, east through the yard door. Mine’s the one with the red wax seal. Leave the plain cord one where it is. Bring mine back here to the counter and I’ll pay you 20 caps.'
const read = path => readFileSync(path,'utf8')
const emit = (path, bytes) => {
  if (process.argv[2] === '--write') writeFileSync(path,bytes)
  assert.equal(read(path),bytes)
}
const pending = {}
const old = JSON.parse(read('tests/b1/catalog.json'))
for (const key of ['standard','exact']) {
  const base = template(key === 'exact')
  assert.equal(base.authority,await digest(read('tests/b1/SHA256SUMS')))
  assert.equal((await publish(base)).pin,old[key])
  const authored = {...base, quest:{...base.quest,request}}
  const {bytes,pin} = await publish(authored)
  pending[key] = pin
  emit(root+key+'.json',bytes)
  await assert.rejects(load(bytes,old),/^Error: pin$/)
}
emit(root+'catalog.json',JSON.stringify(pending,null,2)+'\n')
const catalog = Object.freeze(JSON.parse(read(root+'catalog.json')))
for (const key of Object.keys(catalog)) {
  const bytes = read(root+key+'.json')
  const artifact = await load(bytes,catalog)
  assert.deepEqual(await publish(artifact.module),artifact)
  assert.equal(artifact.module.contact.caps,key==='standard'?40:20)
  assert.equal(artifact.module.quest.request,request)
  await assert.rejects(load(bytes+'\n',catalog),/pin/)
  await assert.rejects(load(bytes.replace('Mine’s','Mine is'),catalog),/pin/)
  await assert.rejects(load(read('tests/b1/fixtures/'+key+'.json'),catalog),/pin/)
  console.log('PASS publication',key,artifact.pin)
  for (const [id,field,mutate] of [
    ['N27','contact.caps',m=>m.contact.caps=19],
    ['N28','geometry.crossing',m=>delete m.geometry.crossing],
    ['N29','objects.1.id',m=>m.objects[1].id=m.objects[0].id],
    ['N30','start.parcelSlots',m=>m.start.parcelSlots=0],
  ]) {
    const bad = JSON.parse(bytes)
    mutate(bad)
    const path = 'tests/b2-world/invalid/'+key+'-'+id+'.json'
    emit(path,canonical(bad))
    const error = {message:'module.'+field}
    await assert.rejects(publish(bad),error)
    await assert.rejects(load(read(path),catalog),error)
    assert.deepEqual(await load(bytes,catalog),artifact)
    console.log('PASS',key,id,error.message)
  }
}
