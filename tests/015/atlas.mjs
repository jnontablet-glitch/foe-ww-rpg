import assert from 'node:assert/strict'
import {project,applyPage} from '../../core014/atlas.mjs'
import {canon,parse} from '../../core013/codec.mjs'
for(const width of [512,1024]){
 let calls=0,old,cache,maxBytes=0,maxCells=0
 // Separate logical floors. The source supplies individual observations lazily.
 const source={width,height:width,floor:0,session:'a',revision:0,
  at(x,y){
   calls++
   assert(x>=0&&x<width&&y>=0&&y<width)
   if(x===0&&y===0)return
   return {glyph:String(this.floor),visible:x===1+this.revision&&y===1}
  }}
 function move(x,y,reset=false){
  calls=0
  const result=project(source,x,y,old?.token??null,old)
  const raw=canon(result.page),page=parse(raw,128*1024)
  assert(calls<=16384&&page.changed.length<=64)
  maxCells=Math.max(calls,maxCells);maxBytes=Math.max(maxBytes,Buffer.byteLength(raw))
  if(reset)assert.equal(page.base,null)
  cache=applyPage(cache,page)
  assert(cache.chunks.size<=64)
  old=result
  return page
 }
 for(let floor=0;floor<8;floor++){
  source.floor=floor
  move(0,0,true)
  assert.equal(cache.get(0,0),undefined)
  assert.equal(cache.get(1,1).glyph,String(floor))
  assert.equal(move(0,0).changed.length,0)
  source.revision++
  const delta=move(0,0)
  assert.equal(delta.changed.length,1)
  assert.equal(cache.get(1+source.revision,1).visible,true)
  assert.throws(()=>applyPage(cache,delta))
  assert(cache.needs(width-1,width-1,20,15))
  move(width-1,width-1)
  assert.equal(cache.get(1,1),undefined)
  assert.equal(cache.get(width-1,width-1).glyph,String(floor))
  assert.equal(move(width-65,width-65).changed.length,15)
 }
 source.session='b';move(0,0,true)
 source.revision+=2;move(0,0,true)
 source.at=()=>undefined
 move(0,0);assert.equal(cache.chunks.size,0)
 console.log('PASS',width*width*8,'logical cells, 8 floors, max observed',maxCells,'max bytes',maxBytes)
}
