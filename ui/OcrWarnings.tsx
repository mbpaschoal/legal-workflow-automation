import React, { useMemo } from "react"
import type { Reading } from "./ocr"
import { reviewWarnings } from "./ocrChecks"

type Props = { reading:Reading; t:(pt:string,en:string)=>string }

export function OcrWarnings({reading,t}:Props) {
  const warnings=useMemo(()=>reviewWarnings(reading.text,reading.second),[reading])
  if (!warnings.length) return null
  const labels={
    date:t("Data a conferir","Check date"),
    amount:t("Valor a conferir","Check amount"),
    dateMismatch:t("Datas diferentes","Different dates"),
    amountMismatch:t("Valores diferentes","Different amounts"),
    polarity:t("Possível mudança de sentido","Possible change in meaning")
  }
  return <details className="ocr-warnings" open>
    <summary>{t("Confira estes trechos","Check these passages")}</summary>
    <ul tabIndex={0}>{warnings.filter(w=>reading.text!==reading.second || w.pass===1).slice(0,6).map(({kind,line,pass,raw},i)=>
      <li key={i} data-check={kind}>
        <b>{labels[kind]}</b> · {t("leitura","reading")} {pass}, {t("linha","line")} {line}
        <span lang="pt-BR">{raw}</span>
      </li>)}</ul>
    <small>{t("Até seis avisos. A numeração inclui linhas em branco. Confira também os outros campos.",
      "Up to six warnings. Line numbers include OCR line breaks. Check other fields too.")}</small>
  </details>
}
