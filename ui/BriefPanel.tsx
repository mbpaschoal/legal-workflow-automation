import React from "react"
import type { Analysis } from "./PdfTools"
import { workflow, type Context } from "./workflow"
import { amountForReview } from "./brief"
import "./brief.css"

export type ReviewState = Context & {confirmed:boolean; checked:number[]}
type Doc = Analysis & {id:number}
type T = (pt:string,en:string)=>string

export function Brief({pdf,docs,states,t,open,choose,save}:{
  pdf:Doc; docs:Doc[]; states:Record<number,ReviewState>; t:T
  open:(page:number)=>void; choose:(id:number)=>void; save:(state:ReviewState)=>void
}) {
  const s:ReviewState = states[pdf.id] ?? {type:pdf.profile.type,role:"unknown",origin:"unknown",
    event:"unknown",folder:0,confirmed:false,checked:[]}
  const task = workflow(s)
  const candidate = pdf.cents===null && !pdf.conflict ? amountForReview(pdf.excerpts) : null
  const folders = [...new Set(docs.map(d=>states[d.id]?.folder).filter(Boolean))]
  const related = docs.filter(d=>s.folder && d.id!==pdf.id && states[d.id]?.folder===s.folder)
  const folderName = (n:number)=>t("Processo ","Case ")+n
  const field = (key:keyof Context,label:string,options:Record<string,string>)=>
    <label>{label}<select value={s[key]} onChange={e=>{
      const value = e.target.value
      save({...s,[key]:key==="folder"?Number(value):value,confirmed:false,checked:[]})
    }}>{Object.entries(options).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label>
  const unknown=t("A conferir","To verify")
  const guides = {
    answer:[t("Preparar contestação","Prepare an answer"),
      t("Compare as alegações e os descontos com os extratos e os anexos da inicial.","Compare allegations and deductions with statements and exhibits."),
      t("Se houver contratação contestada, solicite contrato, registros de autenticação e comprovante de liberação.","For disputed agreements, request the contract, authentication records and proof of disbursement."),
      t("Separe danos materiais, danos morais e valor da causa. Confira se há decisão sobre a tutela.","Separate economic damages, non-economic damages and claim value. Look for a ruling on relief.")],
    reply:[t("Preparar réplica","Prepare a reply"),
      t("Compare cada impugnação com a inicial. Separe preliminares e fatos novos.","Compare each objection with the complaint. Identify procedural objections and new facts."),
      t("Confira os documentos apresentados pela defesa e identifique pontos sem prova.","Check defense exhibits and identify unsupported points."),
      t("Distinga o relato da inicial de pedidos próprios da defesa. Verifique a intimação e a manifestação cabível.","Distinguish reported claims from defense requests. Check the notice and whether a reply is appropriate.")],
    response:[t("Preparar contrarrazões","Respond to an appeal"),
      t("Confirme quem apelou e localize a sentença e a intimação nos autos.","Verify the appellant, judgment and notice in the court record."),
      t("Compare os capítulos impugnados com o dispositivo da sentença.","Match challenged issues to the operative part of the judgment."),
      t("Separe razões de reforma ou nulidade e localize provas para cada resposta.","Separate grounds for reversal or annulment and locate evidence for each response.")],
    ruling:[t("Conferir decisão","Review ruling"),t("Compare o dispositivo com os pedidos relatados. Confira eventuais ordens e a intimação nos autos.","Compare the operative part with reported requests. Check orders and notice in the court record.")],
    check:[t("Conferir contexto","Check context")]
  }
  const topics = {
    claim:t("Alegações","Allegations"), material:t("Danos materiais","Economic damages"), moral:t("Danos morais","Non-economic damages"),
    reliefReview:t("Conferir possível pedido urgente","Check possible urgent request"),
    valueReview:t("Conferir valor da causa","Check claim value"),
    argument:t("Argumentos","Arguments"), request:t("Pedidos","Requests"), proof:t("Provas mencionadas","Evidence mentioned"),
    ruling:t("Decisão ou relato","Ruling or report"),party:t("Partes","Parties")
  }
  const suggested = {
    initial:t("Defesa do réu · inicial da contraparte","Defendant · opposing complaint"),
    defense:t("Pela parte autora · contestação da contraparte","Plaintiff · opposing defense"),
    appeal:t("Pela parte apelada · apelação da contraparte","Appellee · opposing appeal")
  }
  const role = ({initial:"defendant",defense:"plaintiff",appeal:"appellee"} as Record<string,string>)[s.type]
  return <section className="brief" aria-label={t("Preparação","Preparation")}>
    <h3>{t("Quem você representa?","Who do you represent?")}</h3>
    {role && !s.confirmed && <button className="outline" onClick={()=>save({...s,role,origin:"other",checked:[]})}>
      {suggested[s.type as keyof typeof suggested]}</button>}
    <div className="context-grid">
      {field("type",t("Documento","Document"),{unknown,initial:t("Inicial","Complaint"),defense:t("Contestação","Defense"),appeal:t("Apelação","Appeal"),judgment:t("Sentença","Judgment"),decision:t("Decisão","Ruling"),notice:t("Comunicação","Notice"),attachment:t("Anexo","Exhibit")})}
      {field("role",t("Parte representada","Client"),{unknown,defendant:t("Réu","Defendant"),plaintiff:t("Autor","Plaintiff"),appellee:t("Apelado","Appellee"),appellant:t("Apelante","Appellant")})}
      {field("origin",t("Origem","Source"),{unknown,other:t("Contraparte","Other party"),own:t("Própria equipe","Our team"),court:t("Juízo","Court")})}
      {field("event",t("Evento","Event"),{unknown,service:t("Citação","Service"),notice:t("Intimação","Notice"),record:t("Consulta aos autos","Record review")})}
      {field("folder",t("Agrupar nesta aba","Group in this tab"),{"0":t("Sem vínculo","Unlinked"),...Object.fromEntries(folders.map(n=>[n,folderName(n)])),[Math.max(0,...folders)+1]:t("Novo processo","New case")})}
    </div>
    <p>{t("Agrupe apenas PDFs do mesmo processo. Cada documento tem contexto próprio. Recarregar apaga grupos e tarefas.","Group only PDFs from the same case. Each file has its own context. Reloading clears groups and tasks.")}</p>
    {s.folder>0 && <div className="pages">{related.length ? related.map(d=><button key={d.id} className="outline" onClick={()=>choose(d.id)}>#{d.id} · {d.source.name}</button>):t("Sem outro PDF vinculado.","No other linked PDF.")}</div>}
    {!s.confirmed && <button className="primary" onClick={()=>save({...s,confirmed:true})}>{t("Confirmar contexto","Confirm context")}</button>}
    <div role="status">{s.confirmed && <><h3>{guides[task][0]}</h3>
      {task==="check" && <p>{t("Dados insuficientes ou incompatíveis com os três fluxos. Verifique a peça, a parte e a origem nos autos.","Insufficient or incompatible context. Check the filing, client and source in the court record.")}</p>}
      {s.event==="unknown" && <p>{t("Evento pendente de conferência.","Event still to verify.")}</p>}
      {s.type!==pdf.profile.type && <p>{t("Tipo manual diferente da leitura inicial. Confira a abertura do documento.","Manual type differs from the initial reading. Check the opening pages.")}</p>}
      {task!=="check" && <p>{s.checked.length} / {guides[task].length-1} · {t("Conferência humana. Verifique ciência, prazos e peças faltantes nos autos.","Human review. Verify service, deadlines and missing documents in the court record.")}</p>}</>}</div>
    {s.confirmed && guides[task].slice(1).map((text,i)=><label className="task" key={i}>
      <input type="checkbox" checked={s.checked.includes(i)} onChange={e=>save({...s,checked:e.target.checked?[...s.checked,i]:s.checked.filter(k=>k!==i)})}/>{text}</label>)}
    <h3>{t("Mapa da peça","Document map")}</h3>
    <p>{t("Até quatro trechos por tema, em todas as páginas. Confira o original. Uma menção não comprova o fato nem a presença do anexo.","Up to four excerpts per topic across all pages. Verify the original. Mentions do not prove facts or confirm exhibits.")}</p>
    {pdf.excerpts.some(e=>e.kind==="reliefReview" || e.kind==="valueReview") &&
      <p>{t("Confira os trechos no original, mesmo quando a triagem não indicar urgência ou valor. O mapa não altera a fila.","Review the original passages even if triage shows no urgency or amount. The map does not change the queue.")}</p>}
    {candidate!==null && <p><strong>{t("Confira o valor sugerido no original","Check the suggested amount against the original")} {new Intl.NumberFormat(t("pt-BR","en-US"),{style:"currency",currency:"BRL"}).format(candidate/100)}</strong></p>}
    {Object.entries(topics).map(([kind,label])=>{
      const matches=pdf.excerpts.filter(e=>e.kind===kind)
      return matches.length ? <details key={kind}><summary>{label} · {matches.length}</summary>
        {matches.map(({quote,page},i)=><div className="citation" key={i}>
          <button className="outline" onClick={()=>open(page)}>{t("Pág.","Pg.")} {page}</button><span lang="pt-BR">{quote}</span></div>)}</details>:null
    })}
    <p>{t("Sem trecho localizado","No excerpt found")} · {Object.entries(topics).filter(([kind])=>!pdf.excerpts.some(e=>e.kind===kind)).map(([,label])=>label).join(", ") || "—"}</p>
  </section>
}
