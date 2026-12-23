import React from "react"
import { ArrowDown, ArrowUpRight, FileUp } from "lucide-react"
import "./introduction.css"

const files = ["inicial-demo.pdf","defesa-demo.pdf","apelacao-demo.pdf","sentenca-demo.pdf","urgencia-demo.pdf","peticao-demo.pdf","contestacao-demo.pdf","blocos-demo.pdf","leitura-demo.pdf","conferencia-demo.pdf"] as const
export type Sample = typeof files[number] | "dossie-demo.pdf"
export type IntroProps = { heading: React.RefObject<HTMLHeadingElement | null>; enabled: boolean }
type Translate = (pt:string,en:string)=>string
const repo = "https://github.com/mbpaschoal/legal-workflow-automation"
const colors = ["#eb215c","#fc7115","#ffbb05","#03a366","#1665dc","#8037cd"]

function Petition({t}:{t:Translate}) {
  return <svg className="petition-art" viewBox="0 0 650 530" aria-hidden="true">
    {colors.map((color,i)=><path key={color} fill="none" stroke={color} strokeWidth="17"
      d={`M 695 ${78+i*16} H 256 A ${211-i*16} ${211-i*16} 0 0 0 256 ${500-i*16} H 300`}/>)}
    <g transform="rotate(8 375 240)" stroke="#18203a" strokeWidth="3">
      <rect x="235" y="57" width="308" height="388" rx="14" fill="#18203a"/>
      <rect x="224" y="48" width="308" height="388" rx="14" fill="#faf6e9"/>
    </g>
    <g transform="rotate(-8 356 221)">
      <rect x="182" y="23" width="330" height="401" rx="13" fill="#fffdf6" stroke="#18203a" strokeWidth="3"/>
      <g fill="#18203a" fontFamily="Georgia,serif">
        <text x="213" y="82" fontSize="32" fontWeight="bold">{t("Dos pedidos","Requests")}</text>
        <path d="M213 102H480" stroke="#18203a" strokeWidth="2"/>
        <path d="M213 133H478 M213 152H452 M213 171H370 M213 287H476 M213 305H429 M213 323H460" stroke="#bcbab2" strokeWidth="6"/>
        <rect x="208" y="198" width="282" height="33" fill="#ffe075"/>
        <text x="214" y="222" fontSize="22">{t("Requer a tutela de urgência","Requests urgent relief")}</text>
        <text x="214" y="252" fontSize="21">{t("para impedir novo débito.","to prevent another debit.")}</text>
        <text x="479" y="385" textAnchor="end" fontSize="20">{t("Pág. 2","Page 2")}</text>
      </g>
    </g>
    {colors.map((color,i)=><path key={color} fill="none" stroke={color} strokeWidth="17"
      d={`M ${45+i*16} 289 A ${211-i*16} ${211-i*16} 0 0 0 256 ${500-i*16} H 314 C 475 ${500-i*16} 458 ${348-i*16} 605 ${348-i*16} H 695`}/>)}
  </svg>
}

export function Introduction({heading,enabled,t,run,open,busy,progress,message,cancel}:IntroProps & {
  t:Translate;run:(sample:Sample)=>void;open:()=>void;busy:boolean;progress:string;message:string;cancel:()=>void
}) {
  const how = React.useRef<HTMLHeadingElement>(null)
  const examples = [
    [t("Preparar contestação","Prepare an answer"),t("Pelo banco réu, confira a inicial, os descontos e os pedidos de indenização.","For the defendant bank, review the complaint, deductions and damages claims.")],
    [t("Preparar réplica","Prepare a reply"),t("Pela parte autora, confronte a contestação com os fatos da inicial.","For the plaintiff, compare the defense with the allegations in the complaint.")],
    [t("Preparar contrarrazões","Respond to an appeal"),t("Pela parte apelada, compare a apelação do banco com a sentença.","For the appellee, compare the bank’s appeal with the judgment.")],
    [t("Consultar sentença","Read the judgment"),t("Confira o que o juízo decidiu no mesmo processo fictício.","Check the court’s ruling in the same synthetic case.")],
    [t("Pedido urgente","Urgent request"), t("Encontre na página 2 o pedido para impedir uma nova cobrança.","Find the request to stop another debit on page 2.")],
    [t("Valores divergentes","Conflicting amounts"),t("Compare os valores das páginas 1 e 3 antes de decidir.","Compare the amounts on pages 1 and 3 before deciding.")],
    [t("Quem fez o pedido?","Who made the request?"),t("Diferencie o pedido do autor daquele feito pela defesa.","Distinguish the plaintiff’s reported request from the defense’s own request.")],
    [t("244 páginas","244 pages"),t("Siga o pedido da página 25 à 26 e confira a última página.","Follow a request across pages 25 and 26, then check the last page.")],
    [t("Leitura de imagem","Image reading"),t("Compare a transcrição com a imagem da página 2.","Compare the transcript with the image on page 2.")],
    [t("Conferência completa","Full review"),t("Veja os pedidos das partes e confira a data e o valor do recibo na página 3.","Review the parties’ requests and check the receipt date and amount on page 3.")]
  ]
  const steps = [
    [t("Abra","Open"),t("Abra um PDF fictício ou escolha um exemplo abaixo.","Open a synthetic PDF or choose an example below.")],
    [t("Identifique","Identify"),t("O leitor procura pedidos urgentes e o valor da causa.","The reader looks for urgent requests and the claim amount.")],
    [t("Organize","Prioritize"),t("Na Fila, veja quais casos merecem atenção primeiro.","Check the queue for cases that may need attention first.")],
    [t("Confira","Verify"),t("Use o botão do trecho para abrir a página original.","Use the excerpt’s button to open the original page.")],
    [t("Decida","Decide"),t("Confirme o valor, corrija ou encaminhe para análise.","Confirm the amount, correct it or refer the case for review.")]
  ]
  return <>
    <section className="welcome">
      <div>
        <h1 ref={heading} tabIndex={-1}>{t("Por onde","Where do")}<br/>{t("começar","I start")}<em>?</em></h1>
        <p>{t("Vai preparar uma contestação? Confira o que a parte autora alega, quanto pede e em que página está cada trecho. Explore também a réplica e as contrarrazões.","Preparing an answer? Check the plaintiff’s allegations, the amounts claimed and the source pages. Explore replies and appeal responses too.")}</p>
        <div className="welcome-actions">
          <button className="primary" disabled={busy} onClick={()=>run(files[0])}>{t("Analisar a inicial","Review the complaint")} <ArrowUpRight/></button>
          <a className="pilot-link" data-testid="launch" href="#pilot">{t("Simular interrupção no banco","Simulate a bank outage")} ↗</a>
          <button onClick={()=>{ how.current?.focus({preventScroll:true}); how.current?.scrollIntoView() }}>{t("Como funciona","How it works")} <ArrowDown/></button>
        </div>
      </div>
      <Petition t={t}/>
    </section>
    <div className="start-file">
      <button className="outline" disabled={busy} onClick={open}><FileUp/>{t("Abrir PDF","Open PDF")}</button>
      <span>{t("Use apenas PDFs fictícios. Leitura no navegador, até 250 páginas e 10 MiB.","Use only synthetic PDFs. Processed in your browser, up to 250 pages and 10 MiB.")}</span>
    </div>
    <section className="story">
      <h2 ref={how} tabIndex={-1}>{t("Da citação à defesa.","From service to defense.")}</h2>
      <p>{t("Após a citação do banco, a equipe consulta os autos e separa a inicial, os anexos e eventuais decisões. O LegalFlow ajuda a conferir cada PDF. Um pedido de liminar já foi concedido? Só a leitura da decisão pode confirmar.","Once the bank is served, its legal team checks the court record and retrieves the complaint, exhibits and any rulings. LegalFlow helps review each PDF. Was emergency relief granted? Check the ruling to find out.")}</p>
    </section>
    <ol className="steps">{steps.map(([label,text])=><li key={label}><strong>{label}</strong>{text}</li>)}</ol>
    <section className="examples">
      <h2>{t("Veja na prática","See it in action")}<em>.</em></h2>
      <p>{t("Escolha um caso fictício para abrir a revisão. Use o botão acima do trecho para conferir a página.","Choose a sample to review. Use the button above an excerpt to check its page. The PDFs are in Portuguese.")}</p>
      {examples.map(([name,tip],i)=><button key={files[i]} data-demo={files[i]} disabled={busy} onClick={()=>run(files[i])}>
        <strong>{name}</strong><span>{tip}</span><ArrowUpRight aria-hidden="true"/>
      </button>)}
      <button data-dossier disabled={busy} onClick={()=>run("dossie-demo.pdf")}>
        <strong>{t("Conferir duas tutelas","Check two requests for relief")}</strong>
        <span>{t("Separe três pedidos, confira a retificação e investigue as páginas digitalizadas.","Separate three claims, check the correction and inspect the scanned pages.")}</span><ArrowUpRight aria-hidden="true"/>
      </button>
    </section>
    <section className="office">
      <h2>{t("No escritório","At the office")}</h2>
      <p>{enabled ? t("Você está na instalação local. Com a automação ativa, o Node-RED verifica a pasta configurada a cada 15 segundos. A equipe confere os casos no Banco local.","This is the local installation. When enabled, Node-RED checks the configured folder every 15 seconds. Review cases in the local database.") :
        t("Esta demonstração lê um PDF por vez no navegador. Na instalação local, o Node-RED pode verificar uma pasta a cada 15 segundos e colocar até dez PDFs por lote na fila.","This demo reads one PDF at a time in your browser. In a local installation, Node-RED can check a folder every 15 seconds and queue up to ten PDFs per batch.")}</p>
      <ol>{[t("Pasta local","Local folder"),"Node-RED", "LegalFlow AI", t("Fila","Queue"), t("Revisão humana","Human review"),t("Histórico","History")].map(label=><li key={label}>{label}</li>)}</ol>
    </section>
    <section className="about">
      <div><h2>{t("Resultados dos testes","Test results")}</h2>
        <p>{t("Na v6.2, a prioridade coincidiu com a referência em 97 de 98 PDFs reais já conhecidos. Na v6.3, o leitor percorreu as 244 páginas de uma contestação e sinalizou uma página sem texto. A versão passou em 124 testes automatizados. São testes de desenvolvimento, sem garantia de acerto em casos novos.","In v6.2, priority matched the reference in 97 of 98 previously seen PDFs. In v6.3, the reader processed a 244-page defense and flagged a page without text. That release passed 124 automated tests. These development tests do not predict performance on new cases.")}</p>
        <a href={repo+"/blob/main/evaluation/defenses/V62.md"}>{t("Estudo da v6.2","v6.2 study")}</a>
        <a href={repo+"/blob/main/evaluation/defenses/V63.md"}>{t("Teste de 244 páginas","244-page test")}</a>
      </div>
      <div><h2>{t("Antes de decidir","Before you decide")}</h2>
        <p>{t("O leitor usa regras de texto e não determina prazos. Em páginas sem texto, você pode pedir uma transcrição da imagem. Ela pode conter erros. Um pedido urgente não significa que o juiz o concedeu. Confira sempre o original.","The reader uses text rules and does not determine deadlines. You can request a transcript for image-only pages. It may contain errors. A request for urgent relief is not a ruling. Always check the original.")}</p>
        <p>{t("Decisões e valores ficam no histórico do navegador. Não use dados pessoais ou sigilosos.","Decisions and amounts stay in browser history. Never use personal or confidential data.")}</p>
        <a href={repo}>{t("Código e tecnologias","Code and technology")}</a>
        <a href={repo+"/blob/main/SECURITY.md"}>{t("Segurança","Security")}</a>
      </div>
    </section>
    <div role="status" className="load-state">{busy ? <>{t("Lendo páginas… ","Reading pages… ")}{progress}<button onClick={cancel}>{t("Cancelar leitura","Cancel reading")}</button></> : message}</div>
  </>
}
