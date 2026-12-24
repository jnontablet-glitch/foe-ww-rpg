export class Client{
 worker=new Worker('./entry.mjs',{type:'module'})
 epoch=0
 seq=0
 call(data){
  const channel=new MessageChannel()
  return new Promise(resolve=>{
   channel.port1.onmessage=e=>{channel.port1.close();resolve(e.data)}
   this.worker.postMessage(data,[channel.port2])
  })
 }
 async open(control){
  const v=++this.epoch
  this.session=undefined
  const r=await this.call(control)
  if(v!==this.epoch)return
  this.session=r.session
  if(!this.session)throw Error('Check session or recover verified prefix')
  return this.send({version:'ww12.wire.1',op:'View',session:this.session})
 }
 async send(q){
  const epoch=this.epoch,seq=++this.seq
  const r=await this.call(JSON.stringify(q))
  if(seq!==this.seq||epoch!==this.epoch||q.session!==this.session||q.requestId!==r.requestId)return
  return r
 }
}
