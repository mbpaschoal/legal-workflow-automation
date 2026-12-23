// No human observations. The "manual" arm is an ideal reference, not an estimate.
import {readFileSync} from 'node:fs'
import {requests} from '../../ui/requests.ts'

export function differences(expected, actual) {
  return {
    missed: Number(expected.urgent && !actual.urgent),
    falseAlert: Number(!expected.urgent && actual.urgent),
    amountError: Number(expected.cents !== actual.cents),
  }
}

export function paired(cases, extractor=requests) {
  if(!Array.isArray(cases) || !cases.length || cases.length%2 ||
     new Set(cases.map(x=>x.id)).size!==cases.length) throw Error('invalid pairs')
  return cases.map(({id,text,urgent,cents},i)=>{
    if(typeof id!=='string'||!id.trim()||typeof text!=='string'||!text.trim()||
      typeof urgent!=='boolean'|| !(cents===null||Number.isSafeInteger(cents)&&cents>=0))
      throw Error('invalid reference')
    const expected={urgent,cents}
    const order=i%2 ? ['assisted','manual'] : ['manual','assisted']
    const row={id,order}
    for(const arm of order){
      let actual=expected, elapsedMs=null
      if(arm==='assisted'){
        const start=performance.now()
        const items=extractor(text,1)
        elapsedMs=performance.now()-start
        actual={urgent:items.some(x=>x.kind==='urgent'),cents:items.find(x=>x.kind==='merit'&&x.cents!==undefined)?.cents??null}
      }
      const errors=differences(expected,actual)
      const rework=Object.values(errors).some(Boolean)
      row[arm]={actual,errors,elapsedMs,rework,analystMinutes:(arm==='manual'?12:8)+(rework?4:0),reviewMinutes:4}
    }
    return row
  })
}

export function summary(rows) {
  if(!rows.length) throw Error('no pairs')
  const stats = {}
  for(const arm of ['manual','assisted']){
    const values=rows.map(row=>row[arm])
    const sum=f=>values.reduce((v,item)=>v+f(item),0)
    stats[arm]={cases:values.length,missed:sum(x=>x.errors.missed),falseAlert:sum(x=>x.errors.falseAlert),
      amountError:sum(x=>x.errors.amountError),rework:sum(x=>Number(x.rework)),
      analystMinutes:sum(x=>x.analystMinutes),reviewMinutes:sum(x=>x.reviewMinutes)}
  }
  return {...stats,decision:stats.assisted.rework?'HOLD':'HUMAN REVIEW'}
}

if(import.meta.main){
  const sample=process.argv[2]??'control'
  if(!['control','reserve','blind'].includes(sample))throw Error('unknown synthetic set')
  const rows=paired(JSON.parse(readFileSync(new URL('./'+sample+'.json',import.meta.url))))
  const report=summary(rows)
  const times=rows.map(r=>r.assisted.elapsedMs).sort((a,b)=>a-b)
  console.error(JSON.stringify({unit:'ms',scope:'requests only',n:times.length,
    median:(times[times.length/2-1]+times[times.length/2])/2,p95:times[Math.ceil(times.length*.95)-1]}))
  for(const row of rows)for(const key of row.order)delete row[key].elapsedMs
  console.log(JSON.stringify({sample,simulation:true,manual:'ideal reference',report,rows},null,2))
  if(report.decision==='HOLD')process.exitCode=1
}
