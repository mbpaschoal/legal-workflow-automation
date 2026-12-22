import type { Fact } from "./evidence"

export function attributionLabel(fact: Fact, t: (pt:string,en:string)=>string) {
  if (!fact.speaker || !fact.stance) return ""
  const speakers = {
    author:t("Parte autora","Plaintiff"), defense:t("Defesa","Defense"),
    court:t("Juízo","Court"), opinion:t("Parecer","Opinion"), unknown:t("Autoria incerta","Unknown speaker")
  }
  const stances = {
    own:t("Pedido próprio","Own request"), reported:t("Relato","Reported"),
    opposition:t("Oposição ou negativa","Opposition or denial"), unclear:t("Conferir contexto","Check context")
  }
  return " · " + speakers[fact.speaker] + " · " + stances[fact.stance]
}
