// Browser-rendered palette probes, independent from natural-language content.
const {chromium,webkit}=require("playwright")
const assert=require("node:assert/strict")
const url=new URL(process.argv[2])
assert(["127.0.0.1","mbpaschoal.github.io"].includes(url.hostname))
async function run(engine){
 const b=await engine.launch()
 try{
  const p=await b.newPage()
  await p.goto(url.href)
  await p.locator(".welcome").waitFor()
  await p.keyboard.press("Tab")
  await p.locator("button.brand").focus()
  const values=await p.evaluate(()=>{
   const body=document.createElement("section")
   body.innerHTML='<div class="load-state"><button>Cancel</button></div><p class="warning">Warning</p><div class="queue-search"><input type="search" placeholder="Search"></div><div class="decision"><p role="alert">Error</p><button>Action</button><button disabled class="primary">Disabled</button></div><button class="primary" disabled>Disabled</button>'
   document.body.append(body)
   const css=sel=>getComputedStyle(document.querySelector(sel))
   const rgb=s=>s.match(/[\d.]+/g).map(Number)
   const paper=rgb(css("html").backgroundColor), ink=rgb(css(".decision").backgroundColor)
   const over=(fg,bg,a=1)=>bg.slice(0,3).map((x,i)=>x+(fg[i]-x)*(fg[3]??1)*a)
   const l=c=>c.map(x=>x/255).reduce((v,x,i)=>v+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),.05)
   const ratio=(a,b)=>Math.max(l(a),l(b))/Math.min(l(a),l(b))
   const field=css(".queue-search input")
   const results={}
   const measure=(name,fg,bg,limit)=>{const n=ratio(fg,bg);results[name]=[+n.toFixed(2),!limit||n>=limit]}
   measure("body",ink,paper,4.5)
   measure("secondary",rgb(css(".examples button span").color),paper,4.5)
   measure("border",over(rgb(field.borderTopColor),paper),paper,3)
   measure("focus",rgb(getComputedStyle(document.activeElement).outlineColor),paper,3)
   measure("warning",rgb(css("section:last-child .warning").color),rgb(css("section:last-child .warning").backgroundColor),4.5)
   measure("error",rgb(css(".decision [role=alert]").color),ink,4.5)
   for(const [sel,bg] of [[".decision button:disabled",ink],["body>section>button",paper]]){
    const c=css(sel)
    measure("inactive "+sel,over(rgb(c.color),bg,+c.opacity),over(rgb(c.backgroundColor),bg,+c.opacity),0)
   }
   const placeholder=getComputedStyle(body.querySelector("input"),"::placeholder")
   measure("placeholder",over(rgb(placeholder.color),[255,255,255],+placeholder.opacity),[255,255,255],4.5)
   for(const selector of [".load-state button",".decision button"]){
    const target=body.querySelector(selector)
    target.focus()
    const focus=getComputedStyle(target)
    measure(selector+" focus",rgb(focus.outlineColor),ink,3)
    if(focus.outlineStyle==="none")results[selector+" focus"][1]=false
   }
   return results
  })
  console.log(engine.name(),JSON.stringify(values))
  if(Object.values(values).some(x=>!x[1]))process.exitCode=1
 }finally{await b.close()}
}
Promise.all([run(chromium),run(webkit)]).catch(e=>{console.error(e);process.exitCode=1})
