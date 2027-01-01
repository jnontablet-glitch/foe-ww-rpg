// Independent of the codec, runtime, projections and compiler.
import ts from 'typescript'
import assert from 'node:assert/strict'
const path='core014/creator.d.ts'
const prog=ts.createProgram([path],{strict:true,types:[],target:ts.ScriptTarget.ESNext})
const checker=prog.getTypeChecker(),file=prog.getSourceFile(path),F=ts.TypeFlags
assert.deepEqual(prog.getSemanticDiagnostics(file).map(x=>x.messageText),[])
const types=new Map(file.statements.filter(ts.isTypeAliasDeclaration).map(s=>[s.name.text,checker.getTypeAtLocation(s)]))
const cache=new Map()
function test(t,x,path){
 if(t.isUnion()){
  const errors=t.types.map(u=>test(u,x,path))
  return errors.includes(null)?null:errors.sort((a,b)=>b.length-a.length)[0]
 }
 const wrong=path+" wrong type"
 if(t.isLiteral())return t.value===x?null:wrong
 if(t.flags&F.BooleanLiteral)return String(x)===t.intrinsicName&&typeof x==='boolean'?null:wrong
 if(t.flags&F.Undefined)return x===undefined?null:wrong
 if(t.flags&F.Null)return x===null?null:wrong
 if(t.flags&F.Number)return Number.isInteger(x)&&Math.abs(x)<=2147483647?null:wrong
 if(t.flags&F.String)return typeof x==='string'?null:wrong
 if(checker.isArrayType(t)||checker.isTupleType(t)){
  const args=checker.getTypeArguments(t),tuple=checker.isTupleType(t)
  if(!Array.isArray(x)||tuple&&x.length!==args.length)return wrong
  for(const [i,v] of x.entries()){
   const e=test(args[tuple?i:0],v,path+'['+i+']')
   if(e)return e
  }
  return null
 }
 assert.ok(t.flags&(F.Object|F.Intersection),wrong)
 if(!x||typeof x!=='object'||Array.isArray(x))return wrong
 if(!cache.has(t))cache.set(t,new Map(checker.getPropertiesOfType(t).map(k=>[k.name,checker.getTypeOfSymbolAtLocation(k,file)])))
 const props=cache.get(t)
 for(const k of Object.keys(x))if(!props.has(k))return path+'.'+k+' extra'
 for(const [k,u] of props){
  if(!Object.hasOwn(x,k)&&(checker.getPropertyOfType(t,k).flags&ts.SymbolFlags.Optional))continue
  if(!Object.hasOwn(x,k))return path+'.'+k+' missing'
  const e=test(u,x[k],path+'.'+k)
  if(e)return e
 }
 return null
}
const seen=new Set()
export function verify(name,v){
 assert.ok(types.has(name))
 const error=test(types.get(name),v,name)
 if(error)throw Error((v.op??'')+' '+error)
 if(name==='Response'&&v.ok)seen.add(v.op)
}
export function coverage(){
 assert.equal(seen.size,19)
 console.log('PASS closed Replies',Array.from(seen).join(' '))
}
