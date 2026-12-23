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
        <p>{t("O LegalFlow AI ajuda o jurídico a preparar a defesa. Na inicial fictícia, o cliente pede a suspensão de uma cobrança. Se a urgência passar despercebida, a análise pode atrasar. O advogado decide o que priorizar. Abrir o pedido na página certa pode poupar tempo de busca.","LegalFlow AI helps legal teams prepare a defense. In this sample complaint, a customer asks the court to stop a charge. Missing the urgency could delay review. The lawyer decides what to prioritize. Direct links to the source pages can save time finding each request.")}</p>
        <div className="welcome-actions">
          <button className="primary" disabled={busy} onClick={()=>run(files[0])}>{t("Analisar a inicial","Review the complaint")} <ArrowUpRight/></button>
          <a className="pilot-link" data-testid="launch" href={t("#pilot","#pilot-en")}>{t("Simular falha de envio","Simulate a delivery failure")} ↗</a>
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
      <p>{t("Quando o banco é citado, a equipe jurídica reúne a inicial, os anexos e as decisões nos autos. Se a parte autora pedir a suspensão de uma cobrança, o advogado abre a página indicada e procura a decisão neste processo para saber se o pedido foi deferido.","After the bank is served, its legal team retrieves the complaint, exhibits and rulings from the court record. If the plaintiff asks to suspend a charge, the lawyer checks the source page and looks for a ruling in this case to see whether the court granted relief.")}</p>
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
        t("Aqui você abre um PDF por vez ou simula o envio de um lote pronto. Para monitorar uma pasta, é preciso instalar e configurar o Node-RED. Ele pode verificar a pasta a cada 15 segundos e colocar até dez PDFs por lote na fila.","Here you can open one PDF at a time or simulate sending a prepared batch. To monitor a folder, install and configure Node-RED locally. It can check the folder every 15 seconds and queue up to ten PDFs per batch.")}</p>
      <ol>{[t("Pasta local","Local folder"),"Node-RED", "LegalFlow AI", t("Fila","Queue"), t("Revisão humana","Human review"),t("Histórico","History")].map(label=><li key={label}>{label}</li>)}</ol>
    </section>
    <section className="about">
      <div><h2>{t("Resultados dos testes","Test results")}</h2>
        <p>{t("Na v16, oito testes de navegador simularam a interrupção e o reenvio de três peças fictícias. Para conferir um resultado, compare o pedido de U-01 na página 2 com o precedente citado em P-02 na página 3. A avaliação explica o que foi medido e os limites da amostra.","In v16, eight browser tests simulated interrupted delivery and retry using three fictional filings. To check a result, compare the request in U-01 on page 2 with the cited precedent in P-02 on page 3. The evaluation explains what was measured and the limits of the sample.")}</p>
        <a href={repo+"/blob/v16.2/evaluation/v16/README.md"}>{t("Avaliação do piloto","Pilot evaluation")}</a>
        <a href={repo+"/blob/v16.2/evaluation/defenses/V63.md"}>{t("Teste de 244 páginas","244-page test")}</a>
      </div>
      <div><h2>{t("Antes de decidir","Before you decide")}</h2>
        <p>{t("Confira o PDF original antes de registrar a decisão. A transcrição de imagens pode trocar datas e valores. Para confirmar um deferimento, procure a decisão neste processo. A equipe continua responsável por conferir os prazos.","Check the original PDF before recording a decision. Image transcription can misread dates and amounts. To confirm that relief was granted, look for a ruling in this case. The legal team remains responsible for checking deadlines.")}</p>
        <p>{t("Na revisão de PDFs, o navegador pode guardar as decisões e os valores neste dispositivo. Use somente documentos fictícios.","When reviewing PDFs, your browser can store decisions and amounts on this device. Use fictional documents only.")}</p>
        <a href={repo+"/tree/v16.2"}>{t("Código da v16.2","v16.2 source code")}</a>
        <a href={repo+"/blob/v16.2/SECURITY.md"}>{t("Segurança","Security")}</a>
      </div>
    </section>
    <div role="status" className="load-state">{busy ? <>{t("Lendo páginas… ","Reading pages… ")}{progress}<button onClick={cancel}>{t("Cancelar leitura","Cancel reading")}</button></> : message}</div>
  </>
}
