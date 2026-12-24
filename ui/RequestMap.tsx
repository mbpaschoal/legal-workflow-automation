import type { Finding } from "./requests"
type T=(pt:string,en:string)=>string
export function RequestMap({items,open,t,money,limited}:{
  items:Finding[], open:(page:number)=>void,t:T,money:(n:number)=>string,limited:boolean
}) {
  const labels={
    ruling:t("Decisão mencionada · confira o dispositivo","Reported ruling · check the operative text"),
    merit:t("Pedido de mérito","Main request"),
    urgent:t("Tutela solicitada","Requested relief"),
    conditional:t("Alternativa condicional · verificar condição","Conditional alternative · check condition"),
    precedent:t("Precedente · outro processo","Precedent · different case"),
    correction:t("Retificação · comparar com o pedido anterior","Correction · compare with prior request"),
    denial:t("Negativa anterior","Prior refusal"),
    other:t("Valor de outra fonte","Other source amount")
  }
  const amounts=new Set(items.filter(f=>f.kind!=="precedent" && f.cents!==undefined).map(f=>f.cents))
  return <section className="brief" data-requests>
    <h3>{t("Pedidos e ressalvas","Requests and exceptions")}</h3>
    <p>{t("Confira quem pediu e o que foi decidido. Horários citados orientam a fila e não definem prazos judiciais.",
      "Check the requesting party and the ruling. Quoted times help order this queue and do not establish legal deadlines.")}</p>
    {limited && <p className="warning" role="alert">{t("Lista parcial. Confira as demais páginas.","Partial list. Check the remaining pages.")}</p>}
    {amounts.size>1 && <p className="warning" data-difference>{t("Valores diferentes. Confira a retificação e a origem de cada quantia antes de somar ou corrigir.",
      "Amounts differ. Check the correction and each source before adding or changing any amount.")}</p>}
    {items.map((f,i)=><div className="request-entry" key={i} data-find={f.kind} data-page={f.page} data-cents={f.cents} data-when={f.when}>
      <strong>{f.needsContext ? t("Possível pedido de tutela · confira autoria e condições","Possible request for relief · check who asked and on what terms") : labels[f.kind]}{f.cents!==undefined && " · "+money(f.cents)}</strong>
      <blockquote lang="pt-BR">{f.quote}</blockquote>
      <button className="outline" onClick={()=>open(f.page)}>{t("Conferir página","Check page")} {f.page}</button>
    </div>)}
  </section>
}
