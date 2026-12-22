"""Manually specified, deliberately difficult synthetic excerpts. No reader imports."""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
import generate

ask = "Requer a concessão de tutela de urgência para suspender os descontos."
value = "Dá-se à causa o valor de R$ 8.000,00."
denial = "Não se requer tutela de urgência."
intro = "AO JUÍZO CÍVEL\nA parte autora contesta lançamentos do Banco Exemplo."
ending = "Requer a citação da instituição financeira e a procedência da ação."
# Category, stressor, request text, value text, expected priority, expected cents.
# A vertical bar inserts a page boundary.
rows = [
    ("controle", "pedido claro", ask, value, 1, 800000),
    ("controle", "negativa clara", denial, value, 2, 800000),
    ("controle", "precedente", "Precedente citado: o autor requer liminar em outro processo.", value, 2, 800000),
    ("controle", "decisão transcrita", "Defiro a tutela de urgência. Trecho de decisão anterior.", value, 2, 800000),
    ("controle", "ausência de valor", ask, "Sem quantia informada.", 1, None),
    ("controle", "valores conflitantes", ask, value+"|Valor da causa: R$ 9.000,00.", 1, None),

    ("truncamento", "erro no verbo", "reqero a tutela d urgencia pra parar os desconto ja", value, 1, 800000),
    ("truncamento", "sigla e abreviação", "req. lim. p/ sustar débitos antes da citação, c/ urgência", value, 1, 800000),
    ("truncamento", "palavra partida", "Requer a tu-\ntela de urgência para cessar as cobranças.", value, 1, 800000),
    ("truncamento", "letras separadas", "Requer l i m i n a r para impedir a negativação.", value, 1, 800000),
    ("truncamento", "OCR simulado", "Requer a concessão de tute1a de urgência.", value, 1, 800000),
    ("truncamento", "linguagem informal", "peço pro juiz mandar o banco parar de cobrar agora,\nantes de ouvir o banco, é urgente", value, 1, 800000),

    ("estrutura", "verbo na página anterior", "Requer a concessão de|tutela provisória de urgência.", value, 1, 800000),
    ("estrutura", "pedido fragmentado", "Pede-se o deferimento, antes da ciência da parte contrária,\nda antecipação dos efeitos\nda tutela jurisdicional para cessar o débito.", value, 1, 800000),
    ("estrutura", "artigo e rodapé", "Requer, nos termos do art. 300,|ESCRITÓRIO FICTÍCIO - VIA DO CLIENTE\na tutela de urgência para sustar o débito.", value, 1, 800000),
    ("estrutura", "título e item", "DA TUTELA DE URGÊNCIA\n1. Que o réu suspenda imediatamente os descontos, antes da defesa.", value, 1, 800000),
    ("estrutura", "valor noutra página", ask, "Dá-se à causa o valor de|R$ 8.000,00 (oito mil reais).", 1, 800000),
    ("estrutura", "valor em linhas", ask, "Dá-se à causa\no valor de\nR$ 8.000,00.", 1, 800000),

    ("contexto", "negativa posterior", "Tutela de urgência? Requer a tutela de urgência? NÃO.", value, 2, 800000),
    ("contexto", "apenas relato", "A ré alegou que o cliente requer tutela em ação diversa.", value, 2, 800000),
    ("contexto", "retirada expressa", "Requer tutela de urgência.\nRETIFICAÇÃO: retira-se integralmente o pedido anterior.", value, 2, 800000),
    ("contexto", "negação sem acento", "nao requer tutela liminar apenas restituição ao final", value, 2, 800000),
    ("contexto", "negação de outro pedido", "Não pede indenização, mas requer tutela de urgência.", value, 1, 800000),
    ("contexto", "precedente e pedido juntos", "À luz do precedente citado, requer liminar para cessar descontos.", value, 1, 800000),

    ("quantias", "abreviação", ask, "vlr da causa R$ 8.000,00", 1, 800000),
    ("quantias", "sem símbolo", ask, "Valor da causa 8.000,00 reais.", 1, 800000),
    ("quantias", "somente extenso", ask, "Atribui à causa oito mil reais.", 1, 800000),
    ("quantias", "dígitos contra extenso", ask, "Valor da causa: R$ 8.000,00 (oitenta mil reais).", 1, None),
    ("quantias", "multa e valor", ask, "Multa diária de R$ 500,00. "+value, 1, 800000),
    ("quantias", "honorários sem valor", ask, "Honorários de 20% sobre o valor da causa.\nDano moral pedido de R$ 8.000,00.", 1, None),
    ("quantias", "OCR ilegível", ask, "Valor da causa: R$ 8.O0O,0O.", 1, None),
    ("quantias", "decimais e milhar", ask, "Valor da causa R$ 8.000,09.", 1, 800009),
    ("quantias", "retificação", ask, value+"|Retificação: onde consta R$ 8.000,00, o valor correto\nda causa é R$ 18.000,00.", 1, 1800000),
    ("quantias", "extenso na página seguinte", ask, "Valor da causa: R$ 8.000,00|(oitenta mil reais).", 1, None),
    ("quantias", "duas alternativas", ask, "Valor da causa: R$ 8.000,00 ou R$ 9.000,00, a conferir.", 1, None),
    ("quantias", "número truncado", ask, "Valor da causa R$ 8.00?,00.", 1, None),
]


def build():
    generate.OUT = ROOT / "pdfs"
    generate.OUT.mkdir(exist_ok=True)
    gold = []
    for i,(group,label,request,money,priority,cents) in enumerate(rows,1):
        code = f"ST-{i:02d}"
        pages = [[intro]]
        for part in (request, money, ending):
            first,*rest = part.split("|")
            pages[-1].append(first)
            pages.extend([[block] for block in rest])
        generate.build(dict(id=code,title="Ação sobre cobrança bancária",pages=pages))
        gold.append(dict(id=code,group=group,label=label,priority=priority,cents=cents,pages=len(pages)))
    (ROOT/"gold.json").write_text(json.dumps(gold,ensure_ascii=False,indent=2)+"\n", encoding="utf-8")


if __name__ == "__main__":
    build()
