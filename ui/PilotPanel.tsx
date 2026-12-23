import {useState,useEffect} from 'react'
import {calculate,canDecide,caps,documents,fields,metrics,record,setup,step,type Pilot,type Client,type Fault,type Role} from './pilot'
import './pilot.css'

const repo='https://github.com/mbpaschoal/legal-workflow-automation/tree/evolution/v11-v16'
export function PilotPanel({initialEnglish}:{initialEnglish:boolean}){
 useEffect(()=>{document.querySelector<HTMLElement>(".pilot h1")?.focus({preventScroll:true})},[])
 const [en,language]=useState(initialEnglish)
 const [p,set]=useState(()=>setup())
 const [downloaded,download]=useState(false)
 const t=(a:string,b:string)=>en?b:a
 useEffect(()=>{document.documentElement.lang=en?'en':'pt-BR';document.title=t('LegalFlow AI · Piloto','LegalFlow AI · Pilot')},[en])
 const update=(changes:Partial<Pilot>)=>{download(false);set({...p,...changes})}
 const run=(action:Parameters<typeof step>[1])=>{download(false);set(step(p,action))}
 const lawyer=p.role==='lawyer'
 const m=metrics(p)
 const {economics:e,invalid}=calculate(p.inputs)
 const low=calculate({...p.inputs,adoption:'40',conversion:'25'}).economics
 const format=(n:number)=>n.toLocaleString(en?'en-US':'pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})
 const money=(n:number)=>'R$ '+format(n)
 const labels={
  volume:t('Casos por mês','Cases per month'),adoption:t('Adesão (%)','Adoption (%)'),
  conversion:t('Conversão em benefício (%)','Realizable share (%)'),minutes:t('Análise assistida (min)','Assisted analysis (min)'),
  initial:t('Implantação (R$)','Setup (BRL)'),monthly:t('Operação mensal (R$)','Monthly operation (BRL)')}
 const decisions={
  expand:t('Expandir','Expand'),fix:t('Corrigir','Fix'),stop:t('Interromper','Stop')}
 const event=p.events.at(-1)
 const status=!p.started?t('Lote pronto. Comece como analista.','Batch ready. Start as an analyst.'):
  !p.received?p.fault==='before'?t('Interrupção antes de gravar U-01. Reenvie o lote.','Interrupted before saving U-01. Resend the batch.'):
    t('U-01 foi gravado sem confirmação. Reenvie para reconciliar.','U-01 saved without acknowledgement. Resend to reconcile.'):
  (event==='repeated'?t('Reenvio sem duplicação. ','Retry produced no duplicates. '):
    event==='recovered'?t('Registro recuperado. ','Missing record recovered. '):
    event==='acknowledged'?t('Confirmação recuperada. ','Acknowledgement recovered. '):'')+
  (p.checked?t('Prioridade e fontes conferidas.','Priority and sources reviewed.'):
   p.omission?t('Urgência omitida em U-01. Troque para advogado e corrija a prioridade.','Urgency missed on U-01. Switch to lawyer and correct priority.'):
   t('Lote completo. Troque para advogado e confira a fonte.','Batch complete. Switch to lawyer and verify the source.'))
 function exportFile(){
   const report=record(p)
   if(!report)return
   const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
   const a=document.createElement('a')
   a.href=url;a.download='legalflow-v16.json';a.click()
   window.setTimeout(()=>URL.revokeObjectURL(url),1000)
   download(true)
 }
 const roleSelect=<label>{t('Seu papel fictício','Simulated role')}
   <select data-testid="role" value={p.role} onChange={x=>update({role:x.target.value as Role})}>
    <option value="analyst">{t('Analista','Analyst')}</option><option value="lawyer">{t('Advogado','Lawyer')}</option>
   </select></label>
 return <>
 <header className="pilot-top"><a className="brand" href="./"><img src="./mark.svg" alt=""/>LegalFlow AI</a>
 <b>{t('Simulação · v16','Simulation · v16')}</b>
 <button data-testid="lang" className="language" onClick={()=>language(!en)}>{en?'PT':'EN'}</button></header>
 <main className="pilot">
  <div className="pilot-title"><div><h1 tabIndex={-1}>{t('A urgência chegou','Did the urgent case arrive')}<em>?</em></h1>
   <p>{t('Envie três peças fictícias, investigue uma falha e decida se vale ampliar o piloto.','Send three synthetic filings, investigate a failure and decide whether to expand the pilot.')}</p></div>
   <img src="./ribbon.svg" alt=""/></div>
  <div className="pilot-grid"><section>
   <h2>{t('1. Enviar o lote','1. Send the batch')}</h2>
   <div className="pilot-fields"><label>{t('Operação','Operation')}
    <select data-testid="client" value={p.client} disabled={p.started} onChange={x=>update(setup(x.target.value as Client))}>
    <option value="bank">{t('Banco digital','Digital bank')}</option><option value="firm">{t('Escritório','Law firm')}</option></select></label>
    {roleSelect}</div>
   <label>{t('Interromper o envio de U-01','Interrupt U-01 delivery')}
    <select data-testid="fault" value={p.fault} disabled={p.started||lawyer} onChange={x=>update({fault:x.target.value as Fault})}>
    <option value="before">{t('Antes de gravar','Before saving')}</option><option value="after">{t('Após gravar, sem confirmação','After saving, before acknowledgement')}</option>
    <option value="none">{t('Sem interrupção','No interruption')}</option></select></label>
   <label className="test-omit"><input type="checkbox" data-testid="omit" checked={p.omission} disabled={p.started||lawyer} onChange={x=>update({omission:x.target.checked})}/>
   {t('Simular perda de prioridade','Simulate missed urgency')}</label>
   <div className="pilot-row">
   <button className="primary" data-testid="start" disabled={p.started||lawyer} onClick={()=>run('start')}>{t('Enviar lote','Send batch')}</button>
   <button className="outline" data-testid="retry" disabled={!p.started||lawyer} onClick={()=>run('retry')}>{t('Reenviar lote','Resend batch')}</button></div>
   <p className="pilot-msg" role="status" data-testid="status">{status}</p>
   <p>{t('O analista pode reenviar. O mesmo ID mantém um só registro. A revisão e a decisão cabem ao advogado.','Analysts can retry. The same ID keeps one record. Lawyers review and decide.')}</p>
  </section>
  <section className="pilot-proof"><h2>{t('2. Conferir as fontes','2. Check the sources')}</h2>
    <div className="pilot-counts">{([['records',t('Gravados','Saved')],['pending',t('Sem confirmação','Unconfirmed')],['urgent',t('Urgentes','Urgent')],['duplicates',t('Duplicados','Duplicates')]] as const).map(([k,label])=><div key={k}><strong data-testid={k}>{m[k]}</strong> / 3<small>{label}</small></div>)}</div>
    {documents.map(d=>{
      const item=p.records.find(r=>r.id===d.id)
      return <article key={d.id} data-testid={'source-'+d.id}>
       <b>{d.id} · {t('Página','Page')} {d.page} · {d.kind==='request'?t('Pedido atual','Current request'):d.kind==='precedent'?t('Precedente','Precedent'):t('Mérito','Merits')}</b>
       <span>{!item?t('Pendente','Pending'):item.priority==='urgent'?t('Urgente','Urgent'):t('Normal','Normal')}</span>
       <p lang="pt-BR">{d.source}</p>
      </article>
    })}
    {p.started&&<p className="pilot-check">{t("No primeiro envio","First attempt")} · {p.fault==="before"?2:3}/3 {t("gravados","saved")} · {p.fault==="none"?0:1} {t("sem confirmação","unconfirmed")} · {p.omission||p.fault==="before"?0:1} {t("urgente","urgent")}</p>}
    <p>{t('A suspensão imediata foi pedida neste caso. Uma decisão citada em outro processo não cria urgência aqui.','Immediate suspension was requested here. A ruling in another case does not create urgency here.')}</p>
    <label>{t('Justificativa da revisão','Review reason')}
    <select data-testid="reason" disabled={!lawyer||!p.received||p.checked} value={p.reason} onChange={x=>update({reason:x.target.value as Pilot['reason']})}>
     <option value="">{t('Selecione a evidência','Choose evidence')}</option>
     <option value="source">{t('U-01 · pedido imediato na pág. 2','U-01 · immediate relief on p. 2')}</option></select></label>
    <button className="primary" data-testid="correct" disabled={!lawyer||!p.received||p.checked||!p.reason} onClick={()=>run('correct')}>
    {p.checked?t('Conferido','Verified'):p.omission?t('Corrigir prioridade','Correct priority'):t('Confirmar prioridade','Verify priority')}</button>
  </section></div>
  <section className="pilot-value">
   <h2>{t('3. Testar o custo em 12 meses','3. Model 12 months of costs')}</h2>
   <p>{t('Hipóteses editáveis em números inteiros. A análise manual leva 12 min a R$ 50/h. Ambos os fluxos incluem 4 min de revisão a R$ 120/h. Inclua retrabalho no tempo assistido.','Editable whole-number assumptions. Manual analysis takes 12 min at BRL 50/h. Both flows include 4 min of review at BRL 120/h. Include rework in assisted time.')}</p>
   <div className="pilot-fields">{fields.map(k=><label key={k}>{labels[k]}
     <input data-testid={k} type="number" inputMode="numeric" min={0} max={caps[k]} value={p.inputs[k]} aria-invalid={invalid.includes(k)}
       aria-describedby={invalid.includes(k)?'pilot-error':undefined} onChange={x=>update({inputs:{...p.inputs,[k]:x.target.value},decision:null})}/></label>)}</div>
   {invalid.length>0&&<p id="pilot-error" className="pilot-msg" role="alert" data-testid="error">{invalid.map(k=>labels[k]+' · '+t('inteiro de 0 a ','whole number from 0 to ')+caps[k]).join(' / ')}</p>}
   {!e&&<p data-testid="net">{t("Saldo indisponível","Result unavailable")}</p>}
   {e&&low&&<><div className="pilot-values" aria-live="polite">
    <div>{t('Horas liberadas','Hours released')}<strong data-testid="hours">{format(e.hours)} h</strong></div>
    <div>{t('Capacidade','Capacity')}<strong data-testid="capacity">{money(e.capacity)}</strong></div>
    <div>{t('Benefício hipotético','Hypothetical benefit')}<strong data-testid="benefit">{money(e.benefit)}</strong></div>
    <div>{t('Custo total','Total cost')}<strong data-testid="cost">{money(e.cost)}</strong></div>
    <div>{t('Saldo','Net benefit')}<strong data-testid="net">{money(e.net)}</strong></div>
    <div>ROI<strong data-testid="roi">{e.roi===null?t('Indefinido','Undefined'):format(e.roi)+'%'}</strong></div>
   </div>
   <p>{t('Equilíbrio','Break-even')} · {e.breakEven===null?t('não alcançado','not reached'):format(e.breakEven)+t(' meses',' months')}. {t('Alternativa com 40% de adesão e 25% de conversão','Alternative at 40% adoption and 25% conversion')} · {money(low.net)}.</p></>}
   <p>{t('Só a parcela convertida da capacidade entra no saldo. Os custos incluem integração, treinamento, infraestrutura, manutenção, supervisão e suporte. Não há economia observada.','Only converted capacity counts toward net benefit. Costs include integration, training, infrastructure, maintenance, oversight and support. No observed savings.')}</p>
  </section>
  <section><h2>{t('4. Decidir como advogado','4. Decide as the lawyer')}</h2>
   <p>{t('Para expandir, confirme os três registros, confira a prioridade de U-01 e obtenha saldo positivo. Alterar premissas ou reenviar exige nova decisão.','Expansion requires three confirmed records, verified U-01 priority and positive net benefit. Changed inputs or retries require another decision.')}</p>
   <div className="pilot-row">{(['expand','fix','stop'] as const).map(k=><button key={k} data-testid={k}
    className={p.decision===k?'primary':'outline'} aria-pressed={p.decision===k} disabled={!canDecide(p,k)} onClick={()=>run(k)}>{decisions[k]}</button>)}</div>
   <p role="status" className="pilot-msg" data-testid="decision">{p.decision?decisions[p.decision]+' · '+(p.decision==='expand'?t('Propor outro lote simulado.','Propose another simulated batch.'):p.decision==='fix'?t('Revisar a falha e repetir o teste.','Review the failure and retest.'):t('Voltar ao fluxo manual.','Return to manual intake.')):t('Decisão pendente.','Decision pending.')}
    {downloaded&&t(' Exportação solicitada.',' Export requested.')}</p>
   <div className="pilot-row">
   <button className="primary" data-testid="export" disabled={!record(p)} onClick={exportFile}>{t('Exportar resumo JSON','Export JSON summary')}</button>
   <button className="outline" data-testid="reset" onClick={()=>{update(setup());window.scrollTo(0,0);document.querySelector<HTMLElement>('.pilot h1')?.focus()}}>{t('Reiniciar','Reset')}</button></div>
  </section>
  <p>{t('Simulação no navegador com trechos fictícios. Os papéis não autenticam pessoas. Não há OCR, conexão com tribunais ou restauração de servidor nesta tela. O banco persistente exige instalação local. Recarregar apaga esta sessão.','Browser simulation with fictional excerpts. Roles do not authenticate users. No OCR, court connection or server restore runs here. Persistent storage requires local installation. Reloading clears this session.')}</p>
  <div className="pilot-links"><a href="./">{t('Início','Home')}</a><a href={repo}>{t('Código','Code')}</a><a href={repo+'/evaluation/v16'}>{t('Método','Method')}</a><a href={repo+'/pilot'}>{t('Instalação','Setup')}</a><a href={repo+'/docs/data-privacy.md'}>{t('Privacidade','Privacy')}</a><a href={repo+'/CREDITS.md'}>{t('Créditos','Credits')}</a><a href="../">v10.5</a></div>
 </main><footer><strong>Maria Beatriz Paschoal</strong>LegalFlow AI · {t('Simulação','Simulation')}</footer></>
}
