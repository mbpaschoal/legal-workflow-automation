// Read synthetic fixtures only. The runner never opens a public host.
const { chromium, webkit } = require("playwright")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const [folder, port, suite="blind", engine="chromium"] = process.argv.slice(2)
assert.match(port,/^\d{4,5}$/)
assert.ok(["blind","skew","scan","footer","separators","receipts","stress"].includes(suite))
assert.ok(["chromium","webkit"].includes(engine))
const origin = new URL("http://127.0.0.1:"+port).origin
const measure = suite==="separators" || suite==="receipts"
const cases = measure || suite==="blind" || suite==="stress"
  ? Array.from({length:suite==="separators" || suite==="stress"?36:24},(_,i)=>({file:String(i+1).padStart(2,"0")+".pdf",pages:1}))
  : ["gold","holdout","reserve"].flatMap(set=>require("../v93/"+set+".json").map(({pages},i)=>({
      file:set+"/"+i+"-"+suite+".pdf",pages
    })))

async function run(){
  const browser=await ({chromium,webkit})[engine].launch()
  try {
    const context=await browser.newContext({serviceWorkers:"block",locale:"pt-BR"})
    const errors=[]
    await context.route("**/*",route=>{
      const req=route.request(), u=new URL(req.url())
      if(req.method()!=="GET" || u.origin!==origin || u.search || u.pathname.endsWith(".pdf")){
        errors.push(req.method())
        return route.abort()
      }
      return route.continue()
    })
    if (measure) await context.addInitScript(()=>{
      const NativeWorker=window.Worker
      window.Worker=class extends NativeWorker {
        constructor(...args) {
          super(...args)
          this.addEventListener("message",({data})=>{
            if(Array.isArray(data?.qaDimensions)) window.qaDimensions=data.qaDimensions
          })
        }
      }
    })
    const page=await context.newPage()
    page.setDefaultTimeout(40000)
    page.on("pageerror",e=>errors.push(e.message))
    const storage=()=>page.evaluate(async()=>[Object.entries(localStorage),Object.entries(sessionStorage),await caches.keys(),await indexedDB.databases()])
    for(const {file,pages} of cases){
      await page.goto(origin)
      await page.locator(".welcome").waitFor()
      const before=await storage()
      await page.locator("input[type=file]").first().setInputFiles(path.join(folder,file))
      await page.locator("button[data-ocr-open]").click()
      const dialog=page.locator("dialog")
      assert.ok((await dialog.locator(".close-preview").innerText()).endsWith("Página "+pages))
      const start=Date.now()
      await dialog.locator("[data-ocr-run]").click()
      await dialog.locator("[role=status]").filter({hasText:/Transcrição automática|Nenhum texto|Falha ao/}).waitFor()
      const ms=Date.now()-start
      const compared=dialog.locator("[data-comparison]")
      const state=await compared.count()?await compared.getAttribute("data-comparison"):"missing"
      const first=(await dialog.locator("[data-transcript]").allTextContents())[0]??""
      const second=state==="same"?first:(await dialog.locator("[data-second]").allTextContents())[0]??""
      const dimensions=measure ? await page.evaluate(()=>window.qaDimensions) : undefined
      if(measure) assert.equal(dimensions?.length,4,"Missing instrumented worker dimensions")
      await page.keyboard.press("Escape")
      await dialog.waitFor({state:"hidden"})
      assert.equal(await page.locator("[data-transcript]").count(),0)
      assert.ok(await page.getByRole("button",{name:"Aprovar",exact:true}).isDisabled())
      assert.deepEqual(await storage(),before)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({file,pages,first,second,ms,state,dimensions}))
    }
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
