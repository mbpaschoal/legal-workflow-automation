const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')
const entry=new URL(process.argv[2])
assert.equal(entry.hostname,'127.0.0.1')
const tabs=['initial','receipt','injunction','defense','reply','judgment','appeal']

async function run(engine){
 const browser=await engine.launch()
 try{
  for(const width of [320,390,1280]) for(const lang of ['pt','en']){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'})
   page.setDefaultTimeout(5500)
   const errors=[]
   page.on('pageerror',e=>errors.push(e.name))
   await page.route('**/*',route=>{
    if(route.request().method()==='GET' && new URL(route.request().url()).origin===entry.origin)return route.continue()
    errors.push('external request')
    return route.abort()
   })
   await page.goto(entry.href)
   await page.locator('.welcome').waitFor()
   const store=()=>page.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]))
   const before=await store()
   if(lang==='en')await page.locator('.language').click()
   const tab=page.locator('[data-tab=dossier]')
   const key=engine===webkit && process.platform==='darwin'?'Alt+Tab':'Tab'
   async function go(target){
    for(let i=0;i<50;i++){
     if(await target.evaluate(x=>x===document.activeElement)){
      await page.keyboard.press('Enter')
      return
     }
     await page.keyboard.press(key)
    }
    assert.fail('keyboard path failed '+target)
   }
   await go(tab)
   const get=id=>page.getByTestId('dossier-'+id)
   await page.locator('h1:focus').waitFor()
   assert.match(await page.locator('h1').innerText(),lang==='pt'?/Dossiê/:/Case file/)
   const checkSize=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await checkSize()
   await page.evaluate(()=>document.fonts.ready)
   const amounts=page.locator('.dossier-amount-value')
   assert.equal(await amounts.count(),3)
   assert.ok(await amounts.evaluateAll(nodes=>nodes.every(node=>{
    const range=document.createRange()
    range.selectNodeContents(node)
    return range.getClientRects().length===1 && node.scrollWidth<=node.clientWidth+1
   })))
   await go(get('source-receipt'))
   const gaps=await get('gaps').innerText()
   await go(get('link-toggle'))
   assert.notEqual(await get('gaps').innerText(),gaps)
   const evidence=[]
   for(const kind of tabs){
    const target=get('source-'+kind)
    await target.click()
    assert.equal(await target.getAttribute('aria-pressed'),'true')
    evidence.push(await get('source-evidence').innerText())
    await checkSize()
   }
   assert.equal(new Set(evidence).size,7)
   await get('review').click()
   const history=await get('history').innerText()
   await page.locator('[data-tab=history]').click()
   await tab.click()
   assert.equal(await get('history').innerText(),history)
   await get('source-receipt').click()
   await get('link-toggle').click()
   assert.equal(await get('gaps').innerText(),gaps)
   assert.notEqual(await get('history').innerText(),history)
   assert.equal(await store(),before)
   await page.reload()
   await tab.click()
   assert.equal(await get('history').count(),0)
   assert.equal(await store(),before)
   assert.deepEqual(errors,[])
   console.log(engine.name(),width,lang,'OK')
   await page.close()
  }
 }finally{await browser.close()}
}
Promise.all([run(chromium),run(webkit)]).catch(e=>{console.error(e);process.exitCode=1})
