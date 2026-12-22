import { FolderOpen } from "lucide-react"

export type FolderStatus = {
  running: boolean
  report: null | {at:number; error:true} | {
    at:number; error?:false; pending:number; created:number; duplicates:number; failed:number
    issues:{name:string;reason:string}[]
  }
}

export function FolderReport({folder,t}: {folder:FolderStatus; t:(pt:string,en:string)=>string}) {
  const {running,report} = folder
  const reasons:Record<string,string> = {
    size:t("Acima de 10 MiB","Over 10 MiB"), pages:t("Mais de 250 páginas","Over 250 pages"),
    text:t("Limite de texto excedido","Text limit exceeded"),
    password:t("Protegido por senha","Password protected"), access:t("Sem acesso","Access denied"),
    timeout:t("Tempo de leitura excedido","Reader timeout"), invalid:t("PDF inválido ou incompatível","Invalid or unsupported PDF")
  }
  return <aside className="folder-report">
    <strong><FolderOpen/>{t("Pasta de entrada","Inbox")}</strong>
    <span>{running ? t("Processando lote…","Processing batch…") : report ?
      t("Última verificação","Last check")+" · "+new Date(report.at*1000).toLocaleTimeString(t("pt-BR","en-US")) :
      t("Aguardando a automação","Waiting for automation")}</span>
    {report?.error ? <p role="alert">{t("Verifique a pasta, o leitor e o banco local.","Check the folder, reader and database.")}</p>
      : report && <>
        <p>{t("Na pasta","In folder")} · {report.created} {t("novos registros","new records")} · {report.duplicates} {t("já cadastrados","already saved")} · {report.pending} {t("aguardando leitura","waiting to be read")}</p>
        {report.failed > 0 && <details>
          <summary>{t("Arquivos com falha","Failed files")} · {report.failed}</summary>
          {report.issues.map(issue => <p key={issue.name}>{issue.name} — {reasons[issue.reason]}</p>)}
          <small>{t("Até 20 falhas exibidas. Substitua o arquivo para tentar novamente.","Up to 20 failures shown. Replace a file to retry.")}</small>
        </details>}
      </>}
    {report && !running && Date.now()/1000-report.at>60 &&
      <p role="alert">{t("Verificação atrasada. Confira a automação e atualize.","Overdue check. Check automation and refresh.")}</p>}
  </aside>
}
