import test from "node:test"
import assert from "node:assert/strict"
import {onlyPagination} from "../../ui/scanPages.ts"
import {documentProfile} from "../../ui/documentProfile.ts"

test("recognizes isolated page labels but keeps actual text and amounts",()=>{
  for (const text of ["Página 25 de 28","Pág. 1"," 26 / 26 ","fls. 7","Page 2 of 4","\nPAGINA 2\n"])
    assert.ok(onlyPagination(text),text)
  for (const text of ["","25","R$ 25,00","24/05/2024","Prazo de 2 dias","Página 1\nIndefiro.","Página 2 de 4\nValor da causa R$ 20,00"])
    assert.ok(!onlyPagination(text),text)
})

test("new action types require a filing act and reject indirect references",()=>{
  for (const type of ["indenizatória","de repetição de indébito","de resolução de contrato"]) {
    const act="propor ação "+type
    assert.equal(documentProfile("A requerente vem "+act,[]).type,"initial")
    for(const prefix of ["A autora não vem ","A autora vem dizer que pretende ","A terceira parte poderá ","A empresa vem esclarecer que o banco decidiu "])
      assert.equal(documentProfile(prefix+act,[]).type,"unknown")
    assert.equal(documentProfile("DECISÃO\nA autora vem "+act,[]).type,"decision")
  }
})

test("a filing of a revision differs from a reference to a loan dispute",()=>{
  for (const text of ["A requerente vem apresentar a presente ação revisional.",
    "A requerente vem propor ação de resolução do mútuo."])
    assert.equal(documentProfile(text,[]).type,"initial")
  for (const text of ["A autora vem informar que optou por apresentar ação revisional.",
    "O banco vem apresentar contestação à ação de resolução de mútuo."])
    assert.notEqual(documentProfile(text,[]).type,"initial")
})
