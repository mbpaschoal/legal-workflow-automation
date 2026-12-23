const {chromium,webkit}=require("playwright")
const {join}=require("node:path")
const assert=require("node:assert/strict")
const truth=require("./truth.json")
const [base,folder]=process.argv.slice(2)
assert.equal(new URL(base).hostname,"127.0.0.1")
async function run(engine) {
 const browser=await engine.launch()
 try{
  for(const test of Object.values(truth.cases)){
   if(process.env.LEGALFLOW_QA_DEVELOPMENT_ONLY && test.split!=="development")continue
   const page=await browser.newPage({serviceWorkers:"block"})
   const denied=[]
   await page.route("**/*",r=>{
    const req=r.request()
    if(req.method()!=="GET" || new URL(req.url()).origin!==new URL(base).origin) {
      denied.push(req.method());return r.abort()
    }
    return r.continue()
   })
   await page.goto(base)
   await page.locator('input[type="file"]').first().setInputFiles(join(folder,test.document))
   for(const n of [4,5]){
    const dialog=page.locator('dialog.preview')
    await page.locator('[data-scan-page="'+n+'"]').click()
    await dialog.locator('[data-ocr-run]').click()
    await dialog.locator('[data-comparison]').or(dialog.getByText(/Nenhum texto reconhecido|Falha ao ler a imagem/)).first().waitFor({timeout:35000})
    const options=await dialog.locator('[data-transcript],[data-second]').allTextContents()
    const failed=await dialog.getByText(/Falha ao ler a imagem/).count()
    if(n===4)assert(!failed && options.length)
    if(n===5)assert(!failed && (!options.length || await dialog.locator("[data-sparse]").count()))
    const target=test.pages["4"].other_source_amount_cents
    const amount=Number.isInteger(target)?(target/100).toLocaleString("pt-BR",{minimumFractionDigits:2}):null
    console.log(engine.name(),test.document,n,{failed,sparse:await dialog.locator("[data-sparse]").count(),readings:options.length,negative:n===4?options.some(s=>/ne[gc]|recus|indefer|n[aã]o /i.test(s)):null,sourceAmount:n===4&&amount?options.some(s=>s.includes(amount)):null,
      unseenNumbers:n===5&&options.some(s=>/\d/.test(s))})
    await dialog.locator('.close-preview').click()
    await dialog.waitFor({state:'hidden'})
    assert.equal(await page.locator('[data-transcript]').count(),0)
    assert(await page.getByRole('button',{name:'Aprovar',exact:true}).isDisabled())
   }
   assert.deepEqual(denied,[])
   await page.close()
  }
 }finally{await browser.close()}
}
Promise.all([run(chromium),run(webkit)]).catch(e=>{console.error(e);process.exitCode=1})
