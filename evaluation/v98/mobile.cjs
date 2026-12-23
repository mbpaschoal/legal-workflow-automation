// Use two distinct synthetic scans in order. Never send either to the server.
const {chromium,webkit}=require("playwright")
const assert=require("node:assert/strict")
const [url,folder]=process.argv.slice(2)
const origin=new URL(url)
assert.ok(origin.hostname==="127.0.0.1" && origin.protocol==="http:")
;(async()=>{
  for(const [engine,width,en] of [[webkit,375,false],[chromium,390,true]]) {
    const browser=await engine.launch()
    try {
      const p=await browser.newPage({viewport:{width,height:800},hasTouch:true,serviceWorkers:"block"})
      const errors=[]
      p.on("pageerror",e=>errors.push(e.message))
      await p.route("**/*",r=>{
        const req=r.request(), u=new URL(req.url())
        if(req.method()!=="GET" || u.origin!==origin.origin || u.search || u.pathname.endsWith(".pdf")) {
          errors.push("Unexpected request")
          return r.abort()
        }
        return r.continue()
      })
      await p.goto(url)
      await p.locator(".welcome").waitFor()
      if(en) await p.locator(".language").press("Enter")
      await p.locator("input[type=file]").first().setInputFiles(folder+"/two.pdf")
      const open=p.locator("button[data-ocr-open]").nth(1)
      await open.tap()
      await p.locator("[data-ocr-run]:enabled").tap()
      const jump=p.locator("[data-to-source]"),back=p.locator("[data-to-text]")
      await jump.waitFor()
      assert.equal(await jump.innerText(),en?"View original · Page 2":"Ver original · Página 2")
      assert.match(await p.locator("[data-second]").innerText(),/recepção não localizou o pedido/)
      assert.doesNotMatch(await p.locator("dialog").innerText(),/3\.407,86/)
      await p.locator(".close-preview").focus()
      await p.keyboard.press(engine===webkit?"Alt+Tab":"Tab")
      assert.ok(await jump.evaluate(b=>b===document.activeElement))
      await p.keyboard.press(engine===webkit?"Alt+Shift+Tab":"Shift+Tab")
      assert.ok(await p.locator(".close-preview").evaluate(b=>b===document.activeElement))
      await jump.tap()
      assert.ok(await back.evaluate(b=>b===document.activeElement))
      assert.ok(await p.locator("dialog canvas").evaluate(c=>c.getBoundingClientRect().top<innerHeight*.75))
      await back.press("Enter")
      assert.ok(await jump.evaluate(b=>b===document.activeElement))
      await p.keyboard.press("Escape")
      await p.locator("dialog").waitFor({state:"hidden"})
      assert.equal(await p.locator("[data-second]").count(),0)
      assert.deepEqual(errors,[])
      console.log("OK",width,en?"EN":"PT")
    } finally {await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1})
