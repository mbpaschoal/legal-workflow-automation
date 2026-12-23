import {useState,useEffect} from 'react'
import {calculate,canDecide,caps,documents,fields,metrics,record,setup,step,type Pilot,type Client,type Fault,type Role} from './pilot'
import './pilot.css'

const repo='https://github.com/mbpaschoal/legal-workflow-automation'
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
  conversion:t('Parcela do valor que gera economia (%)','Share of time savings turned into cost savings (%)'),minutes:t('Análise com a ferramenta por caso (min)','Analysis time with the tool (min per case)'),
  initial:t('Implantação (R$)','Setup (BRL)'),monthly:t('Operação por mês (R$)','Monthly running costs (BRL)')}
 const decisions={
  expand:t('Expandir','Expand'),fix:t('Corrigir','Fix'),stop:t('Interromper','Stop')}
 const event=p.events.at(-1)
 const status=!p.started?t('Lote pronto. Comece como analista.','Batch ready. Start as an analyst.'):
  !p.received?p.fault==='before'?t('A falha ocorreu antes de salvar U-01. Dois de três registros foram salvos. Reenvie o lote para recuperar U-01.','Delivery stopped before U-01 was saved. Two of three records were saved. Resend the batch to recover U-01.'):
    t('Os três registros foram salvos. A confirmação de U-01 se perdeu. Reenvie o lote para confirmar U-01 sem duplicar o registro.','All three records were saved, but the confirmation for U-01 was lost. Resend the batch to confirm U-01 without creating a duplicate.'):
  (event==='repeated'?t('Reenvio sem duplicação. ','Retry produced no duplicates. '):
    event==='recovered'?t('Registro recuperado. Os três estão salvos e confirmados. ','Missing record recovered. All three are saved and confirmed. '):
    event==='acknowledged'?t('Confirmação recuperada. Os três estão salvos e confirmados. ','Acknowledgement recovered. All three are saved and confirmed. '):'')+
  (p.checked?t('Prioridade e fontes conferidas.','Priority and sources reviewed.'):
   p.omission?t('U-01 chegou com prioridade normal. Troque para Advogado e confira se a página 2 pede suspensão imediata.','U-01 arrived with normal priority. Switch to Lawyer and check whether page 2 asks for immediate suspension.'):
   t('Os três registros estão confirmados. Troque para Advogado e confira a fonte na página 2.','All three records are confirmed. Switch to Lawyer and check the source on page 2.'))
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
 <b>{t('Simulação · v16.2','Simulation · v16.2')}</b>
 <button data-testid="lang" className="language" onClick={()=>language(!en)}>{en?'PT':'EN'}</button></header>
 <main className="pilot">
  <div className="pilot-title"><div><h1 tabIndex={-1}>{t('A urgência chegou','Did the urgent case arrive')}<em>?</em></h1>
   <p>{t('O LegalFlow AI ajuda equipes jurídicas a priorizar pedidos. Se o alerta se perder no envio, um pedido urgente para suspender uma cobrança pode esperar na fila comum.','LegalFlow AI helps legal teams prioritize requests. If an alert gets lost in transit, an urgent request to stop a charge could sit in the routine queue.')}</p>
   <p>{t('Como analista, envie três peças fictícias. Como advogado, confira a página 2 e decida se evitar atrasos e retrabalho justifica o custo estimado do piloto.','As the analyst, send three fictional filings. Switch to Lawyer, check page 2 and decide whether avoiding delays and rework would justify the estimated cost of the pilot.')}</p></div>
   <img src="./ribbon.svg" alt=""/></div>
  <div className="pilot-grid"><section>
   <h2>{t('1. Enviar o lote','1. Send the batch')}</h2>
   <div className="pilot-fields"><label>{t('Cenário','Scenario')}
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
   <p>{t('O analista pode reenviar o lote. Se um ID já estiver na lista, o reenvio mantém o registro existente. O advogado confere as fontes e decide.','The analyst can resend the batch. If an ID is already listed, resending keeps the existing record. The lawyer checks the sources and makes the decision.')}</p>
  </section>
  <section className="pilot-proof"><h2>{t('2. Conferir as fontes','2. Check the sources')}</h2>
    <div className="pilot-counts">{([['records',t('Gravados','Saved')],['pending',t('Sem confirmação','Unconfirmed')],['urgent',t('Urgentes','Urgent')],['duplicates',t('Duplicados','Duplicates')]] as const).map(([k,label])=><div key={k}><strong data-testid={k}>{m[k]}</strong> / 3<small>{label}</small></div>)}</div>
    {documents.map(d=>{
      const item=p.records.find(r=>r.id===d.id)
      return <article key={d.id} data-testid={'source-'+d.id}>
       <b>{d.id} · {t('Página','Page')} {d.page} · {d.kind==='request'?t('Pedido da parte','Party’s request'):d.kind==='precedent'?t('Precedente citado','Cited precedent'):t('Pedido de restituição','Request for repayment')}</b>
       <span>{!item?t('Pendente','Pending'):item.priority==='urgent'?t('Urgente','Urgent'):t('Normal','Normal')}</span>
       <p lang="pt-BR">{d.source}</p>
      </article>
    })}
    {p.started&&<p className="pilot-check">{t("No primeiro envio","First attempt")} · {p.fault==="before"?2:3}/3 {t("gravados","saved")} · {p.fault==="none"?0:1} {t("sem confirmação","unconfirmed")} · {p.omission||p.fault==="before"?0:1} {t("urgente","urgent")}</p>}
    <p>{t('Em U-01, a parte pede a suspensão imediata da cobrança na página 2. P-02 cita uma decisão de outro processo na página 3. O trecho de U-01 comprova o pedido de urgência. Um eventual deferimento depende da decisão neste processo.','In U-01, the party asks the court to suspend a charge immediately on page 2. P-02 cites a ruling from another case on page 3. The U-01 excerpt shows the request for urgent relief. To confirm that the court granted it, check the ruling in this case.')}</p>
    <label>{t('Justificativa da revisão','Review reason')}
    <select data-testid="reason" disabled={!lawyer||!p.received||p.checked} value={p.reason} onChange={x=>update({reason:x.target.value as Pilot['reason']})}>
     <option value="">{t('Selecione a evidência','Choose evidence')}</option>
     <option value="source">{t('U-01 · pedido de suspensão imediata na pág. 2','U-01 · request for immediate suspension on p. 2')}</option></select></label>
    <button className="primary" data-testid="correct" disabled={!lawyer||!p.received||p.checked||!p.reason} onClick={()=>run('correct')}>
    {p.checked?t('Conferido','Verified'):p.omission?t('Corrigir prioridade','Correct priority'):t('Confirmar prioridade','Verify priority')}</button>
  </section></div>
  <section className="pilot-value">
   <h2>{t('3. Estimar o saldo em 12 meses','3. Estimate the net benefit over 12 months')}</h2>
   <p>{t('Use números inteiros. O cenário supõe 12 minutos de análise manual a R$ 50/h e 4 minutos de revisão a R$ 120/h por caso, com ou sem a ferramenta. No tempo de análise com a ferramenta, inclua as correções que precisar fazer.','Use whole numbers. The model assumes 12 minutes for manual analysis at BRL 50/hour and 4 minutes of review at BRL 120/hour per case, with or without the tool. Include rework in the time you enter for analysis with the tool.')}</p>
   <div className="pilot-fields">{fields.map(k=><label key={k}>{labels[k]}
     <input data-testid={k} type="number" inputMode="numeric" min={0} max={caps[k]} value={p.inputs[k]} aria-invalid={invalid.includes(k)}
       aria-describedby={invalid.includes(k)?'pilot-error':undefined} onChange={x=>update({inputs:{...p.inputs,[k]:x.target.value},decision:null})}/></label>)}</div>
   {invalid.length>0&&<p id="pilot-error" className="pilot-msg" role="alert" data-testid="error">{t('Corrija os campos para recalcular o saldo e liberar a decisão. ','Correct these fields to recalculate the net benefit and enable the decision options. ')}{invalid.map(k=>labels[k]+' · '+t('inteiro de 0 a ','whole number from 0 to ')+caps[k]).join(' / ')}</p>}
   {!e&&<p data-testid="net">{t("Saldo indisponível","Net benefit unavailable")}</p>}
   {e&&low&&<><div className="pilot-values" aria-live="polite">
    <div>{t('Horas poupadas na estimativa','Estimated hours saved')}<strong data-testid="hours">{format(e.hours)} h</strong></div>
    <div>{t('Valor das horas poupadas','Value of time saved')}<strong data-testid="capacity">{money(e.capacity)}</strong></div>
    <div>{t('Economia estimada','Estimated savings')}<strong data-testid="benefit">{money(e.benefit)}</strong></div>
    <div>{t('Custo total','Total cost')}<strong data-testid="cost">{money(e.cost)}</strong></div>
    <div>{t('Saldo','Net benefit')}<strong data-testid="net">{money(e.net)}</strong></div>
    <div>ROI<strong data-testid="roi">{e.roi===null?t('Sem custo para comparar','No costs to compare'):format(e.roi)+'%'}</strong></div>
   </div>
   <p>{t('Equilíbrio','Break-even')} · {e.breakEven===null?t('não alcançado','not reached'):format(e.breakEven)+t(' meses',' months')}. {t('Saldo com 40% de adesão e 25% do valor convertido em economia','Net benefit if adoption is 40% and 25% of the time value turns into savings')} · {money(low.net)}.</p></>}
   <p>{t('As horas poupadas têm um valor estimado. Se esse valor for R$ 1.000 e 60% virarem economia, o cálculo usa R$ 600 antes de descontar os custos. Inclua integração, treinamento, infraestrutura, manutenção, supervisão e suporte. Os resultados dependem das hipóteses.','The model puts a value on the time saved. If that value is BRL 1,000 and 60% turns into cost savings, the model counts BRL 600 before subtracting costs. Include integration, training, infrastructure, maintenance, oversight and support. The results depend on the assumptions.')}</p>
  </section>
  <section><h2>{t('4. Decidir como advogado','4. Decide as the lawyer')}</h2>
   <p>{t('Para expandir, confirme o recebimento dos três registros, confira a prioridade de U-01 e verifique se o saldo estimado é positivo. Se alterar uma hipótese ou reenviar o lote, registre uma nova decisão.','To expand, confirm delivery of all three records, verify the priority of U-01 and check that the estimated net benefit is positive. If you change an assumption or resend the batch, record a new decision.')}</p>
   <div className="pilot-row">{(['expand','fix','stop'] as const).map(k=><button key={k} data-testid={k}
    className={p.decision===k?'primary':'outline'} aria-pressed={p.decision===k} disabled={!canDecide(p,k)} onClick={()=>run(k)}>{decisions[k]}</button>)}</div>
   <p role="status" className="pilot-msg" data-testid="decision">{p.decision?decisions[p.decision]+' · '+(p.decision==='expand'?t('Propor outro lote simulado.','Propose another simulated batch.'):p.decision==='fix'?t('Revisar a falha e repetir o teste.','Review the failure and retest.'):t('Voltar ao fluxo manual.','Return to manual intake.')):t('Decisão pendente.','Decision pending.')}
    {downloaded&&t(' Exportação solicitada. Confira os downloads do navegador.',' Export requested. Check your browser’s downloads.')}</p>
   <div className="pilot-row">
   <button className="primary" data-testid="export" disabled={!record(p)} onClick={exportFile}>{t('Exportar resumo JSON','Export JSON summary')}</button>
   <button className="outline" data-testid="reset" onClick={()=>{update(setup());window.scrollTo(0,0);document.querySelector<HTMLElement>('.pilot h1')?.focus()}}>{t('Reiniciar simulação','Reset simulation')}</button></div>
  </section>
  <p>{t('A simulação usa trechos fictícios e papéis de exemplo, sem login. Para monitorar uma pasta ou testar a recuperação com banco de dados, use a instalação local. Exporte o resumo para guardar sua decisão. Reiniciar ou recarregar apaga a sessão.','The simulation uses fictional excerpts and sample roles, with no sign-in. To monitor a folder or test database recovery, use the local installation. Export the summary to keep your decision. Resetting or reloading clears the session.')}</p>
  <div className="pilot-links"><a href="./">{t('Início','Home')}</a><a href={repo+'/tree/v16.2'}>{t('Código','Code')}</a><a href={repo+'/blob/v16.2/evaluation/v16/README.md'}>{t('Avaliação','Evaluation')}</a><a href={repo+'/blob/v16.2/pilot/README.md'}>{t('Instalação local','Local setup')}</a><a href={repo+'/blob/v16.2/docs/data-privacy.md'}>{t('Privacidade','Privacy')}</a><a href={repo+'/blob/v16.2/CREDITS.md'}>{t('Créditos','Credits')}</a><a href="../">v10.5</a></div>
 </main><footer><strong>Maria Beatriz Paschoal</strong>LegalFlow AI · {t('Simulação','Simulation')}</footer></>
}
