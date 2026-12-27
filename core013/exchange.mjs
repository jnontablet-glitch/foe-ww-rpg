import {bytes,canon,check,digest,exchangeBytes,handle,keys,limit,Mi} from './codec.mjs'
import {replay} from './records.mjs'
import {equal,bounded} from '../packages/characters013/service.mjs'
const schema='ww13.exchange.1'
const order=['genesis','journal','snapshot','head']
const sort=(a,b)=>order.indexOf(a[0])-order.indexOf(b[0])||a[1]-b[1]
export async function branch(w,db,session){
 const {b,save}=await replay(w,w.service.pins,session,await db.read(session))
 return {selection:{kind:'campaign',campaign:b.state.domain.campaign,session,revision:b.state.revision,headDigest:await digest(b.head)},rows:save.sort(sort)}
}
export async function exportBundle(w,db,loaded,selection){
 const {pins,entries,resolve,validateEntries}=w.service
 let pkg
 if(selection.kind==='campaign'){
  check(loaded===selection.session)
  const current=await branch(w,db,loaded)
  check(equal(current.selection,selection))
  pkg={schema,pins,entries,...selection,rows:current.rows}
 }else{
  keys(selection,['kind','roots'])
  check(selection.kind==='definitions'&&Array.isArray(selection.roots))
  limit(selection.roots.length<=64)
  const roots=new Set(selection.roots.map(r=>resolve(r).key))
  check(roots.size===selection.roots.length)
  const list=entries.filter(x=>roots.has(x.ref[0]))
  validateEntries(list);pkg={schema,pins,entries:list,kind:'definitions'}
 }
 const out=bytes(canon(pkg));exchangeBytes(out);return out
}
export async function install(w,db,{bytes:data,expectedRevision,requestId}){
 check(handle(requestId));bounded(expectedRevision)
 const pkg=exchangeBytes(data)
 const {pins,entries,validateEntries}=w.service
 const names=['schema','pins','entries','kind']
 check(pkg.schema===schema&&equal(pkg.pins,pins))
 validateEntries(pkg.entries)
 if(pkg.kind==='campaign'){
  keys(pkg,[...names,'session','campaign','revision','headDigest','rows'])
  check(handle(pkg.session)&&equal(pkg.entries,entries));limit(pkg.rows.length<=4100)
  const {b,save}=await replay(w,pins,pkg.session,pkg.rows)
  check(pkg.campaign===b.state.domain.campaign&&pkg.revision===b.state.revision&&
    pkg.headDigest===await digest(b.head)&&equal(pkg.rows,save.sort(sort)))
 }else{keys(pkg,names);check(pkg.kind==='definitions')}
 const hash=await digest(data)
 return db.install(pkg,requestId,expectedRevision,await digest(canon(['install',hash,expectedRevision])),hash)
}
