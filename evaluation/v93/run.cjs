// Browser benchmark. Use only the local static build and generated synthetic files.
const {chromium} = require("playwright")
const fs = require("node:fs")
const path = require("node:path")
const assert = require("node:assert/strict")
const suite = process.argv[4] ?? "gold"
assert.ok(["gold","holdout","reserve"].includes(suite))
const gold = require("./"+suite+".json")
const [folder,port] = process.argv.slice(2)
assert.match(port,/^\d{4,5}$/)
const url = new URL("http://127.0.0.1:"+port+"/")
const expected = JSON.parse(fs.readFileSync(path.join(folder,"expected.json")))
const clean = s=>s.normalize("NFC").replace(/\s+/gu," ").trim()

function distance(a,b) {
  let row = Array.from({length:b.length+1},(_,j)=>j)
  for (let i=1;i<=a.length;i++) {
    const next=[i]
    for(let j=1;j<=b.length;j++)
      next.push(Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1])))
    row=next
  }
  return row[b.length]
}

async function run() {
  const browser=await chromium.launch()
  const stats={}
  try {
    const ctx=await browser.newContext({serviceWorkers:"block",locale:"pt-BR"})
    const violations=[]
    let failModel=false
    await ctx.route("**/*", route=>{
      const r=route.request(),u=new URL(r.url())
      if(r.method()!=="GET" || u.origin!==url.origin || u.search || u.pathname.endsWith(".pdf")){
        violations.push(r.method())
        return route.abort()
      }
      if(failModel && u.pathname.endsWith("por.traineddata"))return route.abort()
      return route.continue()
    })
    const page=await ctx.newPage()
    page.on("pageerror",e=>violations.push(e.message))
    page.setDefaultTimeout(40000)
    const storage=()=>page.evaluate(async()=>[
      Object.entries(localStorage),Object.entries(sessionStorage),await indexedDB.databases(),await caches.keys()
    ])
    const open=page.locator("button[data-ocr-open]")
    const dialog=page.locator("dialog")
    async function load(name) {
      await page.goto(url.href)
      await page.locator(".welcome").waitFor()
      const before=await storage()
      await page.locator('input[type=file]').first().setInputFiles(path.join(folder,name))
      await page.locator("main.review .source").filter({hasText:name}).waitFor()
      return before
    }
    async function read(n) {
      await open.press("Enter")
      assert.match(await dialog.locator(".close-preview").innerText(),new RegExp("Página "+n+"$"))
      await dialog.locator("[data-ocr-run]").click()
      const status=dialog.locator("[role=status]")
      await status.filter({hasText:/Transcrição automática|Nenhum texto|Falha ao/}).waitFor()
      return status
    }
    for (const mode of ["native","scan","skew","footer"]) {
      const rows=[]
      for (const [i,g] of gold.entries()) {
        const name=i+"-"+mode+".pdf"
        const before=await load(name)
        const n=g.pages
        const initial=await page.locator('[data-type="initial"]').count()===1
        const target=page.locator(".brief .citation").filter({hasText:g.request})
        const found=await target.count()>0 && await target.first().locator("button").textContent()==="Pág. "+n
        const row={initial,found}
        if(mode==="native")assert.equal(await open.count(),0)
        else {
          row.offered=await open.count()===1
          if(row.offered){
            const status=await read(n)
            const text=clean((await status.locator("[data-transcript]").allTextContents())[0]??"")
            const state=await status.locator("[data-comparison]").getAttribute("data-comparison")
            const second=state==="same"?text:clean((await status.locator("[data-second]").allTextContents())[0]??"")
            const reference=clean(expected[name])
            Object.assign(row,{
              edits:distance(reference,text),secondEdits:distance(reference,second),chars:reference.length,
              negation:(/\bnão\b/iu.test(text)===g.negative && /reconhece/iu.test(text)),
              secondNegation:(/\bnão\b/iu.test(second)===g.negative && /reconhece/iu.test(second)),
              date:text.includes(g.date),money:text.includes("R$ "+g.money),
              polarity:text.includes("A parte autora "+(g.negative?"não ":"")+"reconhece o débito."),
              request:text.includes(g.request),
              secondMoney:second.includes("R$ "+g.money),secondDate:second.includes(g.date),
              secondRequest:second.includes(g.request),
              secondPolarity:second.includes("A parte autora "+(g.negative?"não ":"")+"reconhece o débito.")
            })
            await page.keyboard.press("Escape")
            await dialog.waitFor({state:"hidden"})
            assert.equal(await page.locator("[data-transcript]").count(),0)
            assert.ok(await page.getByRole("button",{name:"Aprovar",exact:true}).isDisabled())
          }
        }
        assert.deepEqual(await storage(),before)
        rows.push(row)
      }
      stats[mode]=rows
      console.error(mode,Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((s,r)=>s+Number(r[k]),0)])))
    }
    for (const fault of [false,true]) {
      failModel=fault
      const before=await load(fault?"0-scan.pdf":"blank.pdf")
      const status=await read(fault?gold[0].pages:1)
      assert.match(await status.innerText(),fault?/Falha ao/:/Nenhum texto/)
      await page.keyboard.press("Escape")
      assert.deepEqual(await storage(),before)
    }
    assert.deepEqual(violations,[])
    console.log(JSON.stringify({browser:browser.version(),stats,blank:true,modelFailure:true},null,2))
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
