// Run on the synthetic v12 Estufa demo and a loopback build only.
const { chromium, webkit }=require("playwright")
const assert=require("node:assert/strict")
const url=new URL(process.argv[2])
assert.equal(url.hostname,"127.0.0.1")
async function run(engine){
  const browser=await engine.launch()
  try{
    for(const width of [320,1280]) for(const lang of ["pt","en"]){
      const page=await browser.newPage({viewport:{width,height:740},serviceWorkers:"block"})
      const unexpected=[]
      await page.route("**/*",route=>{
        const req=route.request()
        if(req.method()==="GET" && new URL(req.url()).origin===url.origin)return route.continue()
        unexpected.push("unexpected request")
        return route.abort()
      })
      await page.goto(url.href)
      await page.locator(".welcome").waitFor()
      if(lang==="en")await page.getByRole("button",{name:/^(EN|English)$/}).click()
      await page.locator("input[type=file]").first().setInputFiles("ui/public/dossie-demo.pdf")
      const open=page.locator("[data-ocr-open]").first()
      await open.click()
      const dialog=page.locator("dialog.preview")
      const toggle=dialog.locator("[data-region-toggle]")
      await toggle.click()
      const box=dialog.locator("[data-mixed-mode]")
      assert.equal(await box.isChecked(),false)
      const key=engine===webkit && process.platform==="darwin"?"Alt+Tab":"Tab"
      for(let i=0;i<30 && !await box.evaluate(e=>e===document.activeElement);i++)await page.keyboard.press(key)
      assert.ok(await box.evaluate(e=>e===document.activeElement))
      await page.keyboard.press("Space")
      assert.ok(await box.isChecked())
      assert.ok(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1))
      await page.keyboard.press("Escape")
      await box.waitFor({state:"hidden"})
      assert.ok(await dialog.isVisible())
      await page.keyboard.press("Escape")
      await dialog.waitFor({state:"hidden"})
      await open.click()
      await toggle.click()
      assert.equal(await box.isChecked(),false)
      assert.deepEqual(unexpected,[])
      console.log(engine.name(),width,lang,"OK")
      await page.close()
    }
  }finally{await browser.close()}
}
Promise.all([run(chromium),run(webkit)]).catch(e=>{console.error(e);process.exitCode=1})
