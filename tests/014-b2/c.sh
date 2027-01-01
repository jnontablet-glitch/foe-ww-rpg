set -eu
f=tests/013/reference014.mjs
test ! -e "$f"
trap 'rm -f "$f"' EXIT
cat > "$f" <<'JS'
import {newPage,create,cell,btn,frame,expectPos,browser,server,out,fs,assert} from './harness.mjs'
try{
 const {p}=await newPage({width:1366,height:768})
 await create(p)
 const first=await frame(p)
 console.log('C',first.clock,first.travel,first.terrain.length)
 await p.screenshot({path:out+'/C.png'})
 await cell(p,8,16).click()
 await btn(p,'Walk 15 ft').waitFor()
 await p.screenshot({path:out+'/C-preview.png'})
 await btn(p,'Walk 15 ft').click()
 await expectPos(p,8,16)
 const arrived=await frame(p)
 console.log('C after 15 ft',arrived.travel,arrived.clock)
 fs.writeFileSync(out+'/C.json',JSON.stringify([first,arrived].map(f=>({clock:f.clock,travel:f.travel,cells:f.terrain.map(t=>[t.x,t.y,t.surface]),memory:f.remembered}))))
}finally{await browser.close();server.close()}
JS
node "$f" "$@"
