import React from "react"
import type { Fact } from "./evidence"
import type { documentProfile } from "./documentProfile"
import { attributionLabel } from "./attribution"

type Translate=(pt:string,en:string)=>string
export function ReviewGuide({profile,facts,t,open,jump}:{
  profile:ReturnType<typeof documentProfile>; facts:Fact[]; t:Translate
  open:()=>void; jump:(index:number)=>void
}) {
  const labels={
    initial:t("Petição inicial","Initial petition"), defense:t("Contestação","Defense"),
    appeal:t("Apelação","Appeal"), judgment:t("Sentença","Judgment"),
    decision:t("Decisão judicial","Court ruling"), unknown:t("Tipo não identificado","Type undetermined")
  }
  return <section className="review-guide" aria-label={t("Leitura inicial","First look")}>
    <strong data-type={profile.type}>{labels[profile.type]}</strong>
    {profile.title && <button className="outline" onClick={open}>
      {profile.cuePage ? t("Indício na página ","Cue on page ")+profile.cuePage : t("Título na página 1","Heading on page 1")} · {profile.title}
    </button>}
    {profile.groups.length>0 && <details>
      <summary>{t("Quem pede ou menciona a tutela?","Who requests or mentions relief?")}</summary>
      {profile.groups.map(({indexes,speaker,stance})=>{
        const first=facts[indexes[0]]
        return <div key={speaker+"-"+stance}>
          <b>{attributionLabel({...first,speaker,stance},t).replace(/^ · /,"")}</b>
          <div className="pages">{indexes.map(i=><button type="button" className="outline" key={i}
            data-jump={i} onClick={()=>jump(i)}>
            {t("Pág.","Pg.")} {facts[i].page} · {t("trecho","excerpt")} {i+1}
          </button>)}</div>
        </div>
      })}
    </details>}
  </section>
}
