import { chromium } from 'playwright'
import c from '@sparticuz/chromium'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { seeds, generate } from '../content/modules/siltbell/generate.ts'

const server = await preview({preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || await c.executablePath(),
    args:['--disable-dev-shm-usage'],
  })
  console.log(browser.version())
  for (const seed of seeds) {
    const page = await browser.newPage()
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port)
    const {tag} = generate(seed).recipe
    await page.locator('#module').setInputFiles('content/modules/siltbell/public/'+tag+'.json')
    await page.locator('#moduleState').getByText('8 records · 8 references').waitFor()
    const trial = page.locator('#trial')
    const button = name => trial.getByRole('button',{name,exact:true})
    for (const [name,result,credit,count] of [
      ['Deliver','complete','Yes',1], ['Rival delivers','complete','No',0], ['Destroy','failed','No',0],
    ]) {
      await button(name).click()
      const observed = (await trial.textContent()).replace(/\s+/g,' ')
      assert.ok(observed.includes('No. 9 Backwash House · '+result))
      assert.ok(observed.includes('Player credit · '+credit+' / Claims · '+count))
      console.log('PASS',seed,name,observed)
      await button('Reset').click()
      assert.match(await trial.textContent(),/· open/)
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
