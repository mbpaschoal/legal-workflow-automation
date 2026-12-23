export const documents=[
  {id:'U-01',page:2,source:'Requer a suspensão imediata da cobrança.',kind:'request'},
  {id:'P-02',page:3,source:'Em outro processo, foi deferida a liminar.',kind:'precedent'},
  {id:'M-03',page:1,source:'Pede restituição de R$ 900,00.',kind:'merits'}
]
export type Client='bank'|'firm'
export type Role='analyst'|'lawyer'
export type Fault='before'|'after'|'none'
export type Choice='expand'|'fix'|'stop'
export type RecordItem=typeof documents[number]&{priority:'urgent'|'normal'}
export const defaults=(client:Client)=>({
  volume:client==='bank'?'300':'100',adoption:'75',conversion:'60',minutes:'8',
  initial:client==='bank'?'2200':'800',monthly:client==='bank'?'220':'80'
})
export type Inputs=ReturnType<typeof defaults>
export const caps={volume:10000,adoption:100,conversion:100,minutes:60,initial:1000000,monthly:100000}
export const fields=Object.keys(caps) as (keyof Inputs)[]
export function calculate(raw:Inputs){
  const invalid=fields.filter(k=>!/^\d{1,7}$/.test(raw[k]) || +raw[k]>caps[k])
  if(invalid.length) return {invalid}
  const assumptions={volume:+raw.volume,adoption:+raw.adoption,conversion:+raw.conversion,
    minutes:+raw.minutes,initial:+raw.initial,monthly:+raw.monthly}
  const {volume,adoption,conversion,minutes,initial,monthly}=assumptions
  // All inputs are bounded integers. Apply conversion before rounding the display.
  const units=volume*adoption*(12-minutes)
  // Exact tenths of a cent within the integer bounds, including negative savings.
  const tenths=units*conversion
  const whole=Math.floor(Math.abs(tenths)/10)
  const rem=Math.abs(tenths)%10
  const cents=Math.sign(tenths)*(whole+Number(rem>5||(rem===5&&whole%2===1)))
  const cost=initial+12*monthly
  const net=(cents-cost*100)/100
  const round=(n:number)=>Math.round(n*100)/100
  return {invalid,assumptions,economics:{hours:round(units/500),capacity:units/10,benefit:cents/100,
    cost,net,roi:cost?round(net*100/cost):null,
    breakEven:initial===0 && net>=0 ? 0 : tenths>12000*monthly ? round(initial*12000/(tenths-12000*monthly)):null}}
}
export type Pilot={
  client:Client,role:Role,fault:Fault,omission:boolean,corrected:boolean,checked:boolean,
  records:RecordItem[],events:string[],received:boolean,started:boolean,
  decision:Choice|null,inputs:Inputs,reason:''|'source'
}
export function setup(client:Client='bank'):Pilot{
  return {client,role:'analyst',fault:'before',omission:true,corrected:false,checked:false,records:[],
    events:[],received:false,started:false,decision:null,inputs:defaults(client),reason:''}
}
export function metrics(p:Pilot){
  return {records:p.records.length,pending:!p.started?3:p.received?0:1,
    urgent:p.records.filter(r=>r.priority==='urgent').length,
    duplicates:p.records.length-new Set(p.records.map(r=>r.id)).size}
}
export function consistent(p:Pilot){
  return p.received && p.records.length===documents.length && documents.every(d=>p.records.some(r=>
    r.id===d.id&&r.source===d.source&&r.page===d.page&&r.kind===d.kind&&r.priority===(d.kind==='request'?'urgent':'normal')))
}
export function canDecide(p:Pilot,choice:Choice){
  const e=calculate(p.inputs).economics
  return p.role==='lawyer' && p.started && !!e &&
    (choice!=='expand'||(consistent(p)&&p.checked&&e.net>0))
}
export function step(p:Pilot,action:'start'|'retry'|'correct'|Choice):Pilot{
  const add=(name:string)=>[...p.events,name].slice(-100)
  if(action==='start'||action==='retry'){
    if(p.role!=='analyst'||p.started!==(action==='retry'))return p
    const fault=action==='start'?p.fault:'none'
    const rows=new Map(p.records.map(r=>[r.id,r]))
    for(const d of documents){
      if((fault==='before'&&d.kind==='request')||rows.has(d.id))continue
      rows.set(d.id,{...d,priority:d.kind==='request'&&!p.omission?'urgent':'normal'})
    }
    const event=action==='start'?'start-'+fault:p.received?'repeated':rows.size>p.records.length?'recovered':'acknowledged'
    return {...p,started:true,records:[...rows.values()],received:fault==='none',decision:null,events:add(event)}
  }
  if(action==='correct'){
    if(p.role!=='lawyer'||!p.received||p.reason!=='source'||p.checked)return p
    return {...p,checked:true,corrected:p.omission,decision:null,
      records:p.records.map(r=>r.id==='U-01'?{...r,priority:'urgent'}:r),events:add(p.omission?'corrected':'verified')}
  }
  return canDecide(p,action)?{...p,decision:action,events:add(action)}:p
}
export function record(p:Pilot) {
  if(!p.decision||!canDecide(p,p.decision))return null
  const {assumptions,economics}=calculate(p.inputs)
  return {version:'v16',simulation:true,client:p.client,role:p.role,decision:p.decision,fault:p.fault,
    omission:p.omission,corrected:p.corrected,checked:p.checked,reason:p.checked?p.reason:null,
    records:p.records,sources:documents,metrics:metrics(p),assumptions,economics,events:p.events,
    limits:'Synthetic simulation. Last 100 actions. No authentication, court access, OCR or observed savings. BRL, 12 months, ROI in percent.'}
}
