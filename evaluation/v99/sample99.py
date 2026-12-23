"""Gera lotes sintéticos reservados para avaliar o OCR v9.9."""

from argparse import ArgumentParser
from itertools import zip_longest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v98"))
from reserve98 import label, make_reserve_scan, write_gold, write_scan


# Gabaritos fixados antes de qualquer leitura dos lotes. O protocolo mantém
# escalas, margens e iluminação variadas do v9.8. Tesseract ImproveQuality
# e OCR-D são referências metodológicas sobre segmentação e métricas.
# As sombras incluem pares que diferem em um dígito, sem usar o valor que
# motivou a correção. Cada grupo alterna frases afirmativas e negativas.
SAMPLES = {
    "a": {
        "separador": (
            ("Revisão de válvulas", "29/02/2016", "37.216,83", "O técnico encerrou a revisão."),
            ("Ajuste de pinos", "08/01/2017", "6.310,08", "A oficina não regulou os pinos."),
            ("Remoção de adesivos", "11/03/2018", "83.660,38", "O setor removeu os adesivos."),
            ("Expedição de bujões", "30/04/2019", "8.806,61", "A fábrica não despachou os bujões."),
            ("Reserva de sala", "09/05/2016", "132.038,16", "A equipe reservou a sala."),
            ("Registro de juntas", "23/06/2017", "3.616,03", "O estoque não cadastrou as juntas."),
            ("Montagem de tirantes", "16/07/2018", "65.201,76", "A prestadora montou os tirantes."),
            ("Limpeza de vitrines", "27/08/2019", "2.308,30", "A unidade não limpou as vitrines."),
        ),
        "sombra": (
            ("Envio de calços", "06/09/2016", "12.386,53", "A expedição fechou o pacote."),
            ("Remessa de escovas", "18/09/2017", "35.186,06", "A empresa não enviou as escovas."),
            ("Reparo de colunas", "12/10/2018", "5.318,30", "A contratada reparou as colunas."),
            ("Instalação de guias", "10/11/2019", "8.683,88", "O instalador não conferiu as guias."),
            ("Devolução de chapas", "28/12/2016", "12.886,53", "A recepção recebeu as chapas."),
            ("Entrega de flanges", "23/01/2017", "35.188,06", "O fornecedor não entregou as flanges."),
            ("Abertura de portinholas", "28/02/2018", "5.818,30", "O zelador abriu as portinholas."),
            ("Conferência de alças", "18/03/2019", "8.683,86", "O fiscal não verificou as alças."),
            ("Separação de bobinas", "06/04/2016", "866,38", "A operadora separou as bobinas."),
            ("Reparo de trancas", "30/05/2017", "108.318,86", "A manutenção não trocou as trancas."),
        ),
        "invalid": (
            ("Encargo de solda", "16/06/2018", "9,368,61", "A tesouraria não aprovou a despesa."),
            ("Taxa de aferição", "04/07/2019", "33,686,81", "O laboratório anotou a taxa."),
            ("Despesa com esquadrias", "15/08/2016", "8,186,36", "A equipe não confirmou o encargo."),
        ),
        "controle": (
            ("Cadastro de conectores", "03/09/2017", None, "O responsável conferiu a lista."),
            ("Controle de acesso", "19/10/2018", None, "O porteiro não liberou a passagem."),
            ("Registro de circulação", "26/11/2019", None, "A portaria registrou a entrada."),
        ),
    },
    "b": {
        "separador": (
            ("Pintura de conduítes", "29/02/2020", "86.383,61", "O pintor não concluiu o serviço."),
            ("Conferência de vidros", "14/01/2021", "4.316,38", "A vistoria conferiu os vidros."),
            ("Limpeza de aeradores", "26/03/2022", "38.508,68", "O zelador não limpou os aeradores."),
            ("Aluguel de banquetas", "05/04/2023", "6.186,80", "A locadora liberou as banquetas."),
            ("Troca de monitores", "13/05/2020", "138.603,86", "O setor não substituiu os monitores."),
            ("Retorno de estrados", "22/06/2021", "8.683,16", "A expedição recebeu os estrados."),
            ("Revisão de matrizes", "30/07/2022", "26.830,63", "A oficina não aprovou as matrizes."),
            ("Inventário de moendas", "08/08/2023", "3.308,38", "A equipe finalizou o inventário."),
        ),
        "sombra": (
            ("Envio de arruelas", "11/09/2020", "21.348,16", "A transportadora não recolheu a carga."),
            ("Vistoria de tampas", "09/09/2021", "58.816,83", "O inspetor vistoriou as tampas."),
            ("Substituição de engrenagens", "13/10/2022", "3.836,60", "O mecânico não fez a substituição."),
            ("Disposição de toldos", "16/11/2023", "8.684,08", "A manutenção fixou os toldos."),
            ("Ajuste de correntes", "27/12/2020", "21.848,16", "A oficina não tensionou as correntes."),
            ("Conferência de funis", "07/01/2021", "58.818,83", "O almoxarife conferiu os funis."),
            ("Embalagem de espátulas", "17/02/2022", "3.886,60", "O estoque não embalou as espátulas."),
            ("Verificação de painéis", "06/03/2023", "8.684,03", "O eletricista verificou os painéis."),
            ("Retirada de forras", "21/04/2020", "683,68", "A contratante não aceitou a retirada."),
            ("Armazenagem de brocas", "18/05/2021", "116.838,31", "A unidade guardou as brocas."),
        ),
        "invalid": (
            ("Diária de empilhadeira", "24/06/2022", "6,316,08", "A locadora enviou o recibo."),
            ("Adicional de chapeamento", "13/07/2023", "83,186,38", "A produção não recebeu a ficha."),
            ("Cobrança por decalques", "31/08/2020", "3,868,60", "O gerente recebeu a nota."),
        ),
        "controle": (
            ("Protocolo de vistoria", "20/09/2021", None, "A secretaria não arquivou o protocolo."),
            ("Aferição de voltagem", "12/10/2022", None, "A inspeção aceitou a voltagem."),
            ("Termo de desobstrução", "25/11/2023", None, "A vistoria não aceitou o termo."),
        ),
    },
}


SAMPLES.update({
    "c": {
        "separador": (
            ("Acabamento de tampos", "29/02/2024", "18.356,09", "O marceneiro encerrou o acabamento."),
            ("Apoio de serralheria", "26/01/2025", "6.883,51", "A unidade não aprovou o reparo."),
            ("Expedição de resinas", "03/03/2026", "86.316,30", "A expedição liberou a remessa."),
            ("Remoção de módulos", "08/04/2027", "3.685,68", "A equipe não removeu os módulos."),
            ("Compra de esmeris", "31/05/2024", "138.036,81", "A contratante registrou a compra."),
            ("Reparo de cortadores", "12/06/2025", "2.613,38", "A produção não aceitou o conserto."),
            ("Armazenagem de gaxetas", "07/07/2026", "83.168,06", "O depósito recebeu as gaxetas."),
            ("Ajuste de ganchos", "28/08/2027", "9.838,83", "A vistoria não autorizou o ajuste."),
        ),
        "sombra": (
            ("Exame de soquetes", "15/09/2024", "62.316,18", "O eletricista examinou os soquetes."),
            ("Aferição de medidores", "16/09/2025", "7.416,83", "O laboratório não aferiu os medidores."),
            ("Liberação de carrinhos", "12/10/2026", "3.834,60", "A supervisora liberou os carrinhos."),
            ("Troca de lentes", "09/11/2027", "6.136,16", "O técnico não substituiu as lentes."),
            ("Cadastro de condutores", "17/12/2024", "62.816,18", "A secretaria cadastrou os condutores."),
            ("Manutenção de torradores", "06/01/2025", "7.418,83", "A oficina não consertou os torradores."),
            ("Aluguel de lixadeiras", "25/02/2026", "3.884,60", "A locadora confirmou o aluguel."),
            ("Fornecimento de cestos", "28/03/2027", "6.136,18", "O galpão não recebeu os cestos."),
            ("Checagem de aspiradores", "15/04/2024", "863,16", "A inspeção conferiu os aspiradores."),
            ("Limpeza de tanques", "21/05/2025", "108.633,88", "O operador não lavou os tanques."),
        ),
        "invalid": (
            ("Rateio de impermeáveis", "20/06/2026", "6,833,16", "A gerência não validou o rateio."),
            ("Diária de martelete", "13/07/2027", "83,681,30", "A oficina recebeu o recibo."),
            ("Taxa de zincagem", "06/08/2024", "3,386,80", "O fornecedor não apresentou a fatura."),
        ),
        "controle": (
            ("Inventário de trenas", "07/09/2025", None, "O estoque cadastrou as trenas."),
            ("Protocolo de telefonia", "03/10/2026", None, "A unidade não recebeu o protocolo."),
            ("Movimentação de molduras", "22/11/2027", None, "A portaria registrou a movimentação."),
        ),
    },
    "d": {
        "separador": (
            ("Montagem de placas", "29/02/2028", "39.613,80", "A equipe não encerrou a montagem."),
            ("Entrega de dosadores", "08/01/2029", "8.336,31", "O encarregado recebeu os dosadores."),
            ("Estocagem de lâminas", "23/03/2030", "16.363,68", "A produção não armazenou as lâminas."),
            ("Reparo de travas", "28/04/2031", "6.388,63", "O técnico consertou as travas."),
            ("Locação de macacos", "20/05/2028", "136.608,06", "A locadora não liberou os equipamentos."),
            ("Venda de malhas", "06/06/2029", "3.311,83", "O depósito despachou as malhas."),
            ("Revisão de tapumes", "14/07/2030", "68.103,36", "A vistoria não aprovou os tapumes."),
            ("Substituição de pistões", "27/08/2031", "8.066,38", "A oficina revisou os pistões."),
        ),
        "sombra": (
            ("Troca de reatores", "30/09/2028", "14.536,63", "A equipe não trocou os reatores."),
            ("Retirada de presilhas", "16/09/2029", "37.618,86", "A operadora recolheu as presilhas."),
            ("Instalação de puxadores", "13/10/2030", "6.783,30", "O montador não instalou os puxadores."),
            ("Controle de dobradeiras", "04/11/2031", "3.368,36", "A supervisora conferiu as dobradeiras."),
            ("Reparo de pavimento", "14/12/2028", "14.586,63", "A empresa não concluiu o pavimento."),
            ("Empréstimo de sopradores", "20/01/2029", "37.618,88", "A unidade recebeu os sopradores."),
            ("Conserto de redutores", "18/02/2030", "6.786,30", "A oficina não consertou os redutores."),
            ("Conferência de pallets", "21/03/2031", "3.868,36", "A expedição contou os pallets."),
            ("Vedação de caldeiras", "11/04/2028", "638,83", "A manutenção não vedou as caldeiras."),
            ("Limpeza de moegas", "09/05/2029", "118.386,18", "O galpão encerrou a limpeza."),
        ),
        "invalid": (
            ("Reembolso de isolamento", "30/06/2030", "8,318,63", "A tesouraria conferiu a solicitação."),
            ("Custo de brunimento", "09/07/2031", "6,388,38", "A contratante não concordou com o custo."),
            ("Taxa de drenagem", "30/08/2028", "36,818,60", "O setor registrou a nota."),
        ),
        "controle": (
            ("Cadastro de eletrodos", "25/09/2029", None, "O estoque não cadastrou os eletrodos."),
            ("Checklist de pinças", "06/10/2030", None, "A oficina organizou as pinças."),
            ("Lista de contrapesos", "28/11/2031", None, "A contratada não entregou a lista."),
        ),
    },
})

SAMPLES.update({
    "e": {
        "separador": (
            ("Chegada de mastros", "29/02/1988", "13.867,08", "A unidade recebeu os mastros."),
            ("Troca de rodas", "16/01/1989", "6.631,86", "O mecânico não substituiu as rodas."),
            ("Coleta de anilhas", "05/03/1990", "38.633,83", "O estoque separou as anilhas."),
            ("Registro de longarinas", "15/04/1991", "3.186,60", "A equipe não cadastrou as longarinas."),
            ("Remessa de placas solares", "12/05/1988", "146.830,31", "O setor autorizou a remessa."),
            ("Aferição de multímetros", "21/06/1989", "8.136,63", "O técnico não calibrou os multímetros."),
            ("Fornecimento de cunhas", "30/07/1990", "63.188,08", "A contratada entregou as cunhas."),
            ("Instalação de respiros", "03/08/1991", "2.830,38", "A oficina não instalou os respiros."),
        ),
        "sombra": (
            ("Ajuste de encoders", "27/09/1988", "42.338,16", "A operadora alinhou os encoders."),
            ("Exame de gôndolas", "17/09/1989", "8.146,31", "A inspeção não liberou as gôndolas."),
            ("Expedição de frascos", "25/10/1990", "5.683,60", "A transportadora coletou os frascos."),
            ("Reparo de dobradiças", "13/11/1991", "3.861,88", "O técnico não corrigiu as dobradiças."),
            ("Alteração de divisórias", "23/12/1988", "42.838,16", "A produção aprovou as divisórias."),
            ("Realocação de tesouras", "07/01/1989", "8.148,31", "A equipe não deslocou as tesouras."),
            ("Devolução de terminais", "03/02/1990", "5.688,60", "A recepção aceitou os terminais."),
            ("Transporte de dínamos", "18/03/1991", "3.861,86", "O motorista não transportou os dínamos."),
            ("Estoque de cintas", "22/04/1988", "386,63", "O depósito conferiu as cintas."),
            ("Fabricação de matrizes", "09/05/1989", "106.686,31", "A fábrica não terminou as matrizes."),
        ),
        "invalid": (
            ("Cobrança por brunimento", "19/06/1990", "6,681,38", "A oficina não aceitou a cobrança."),
            ("Diária de esmerilhadeira", "16/07/1991", "38,863,81", "A locadora registrou a diária."),
            ("Rateio de tambores", "11/08/1988", "3,668,80", "A administração não confirmou o rateio."),
        ),
        "controle": (
            ("Ata de descarte", "08/09/1989", None, "A secretaria arquivou a ata de descarte."),
            ("Controle de chumbadores", "27/10/1990", None, "O fiscal não inspecionou os chumbadores."),
            ("Ficha de rodízios", "25/11/1991", None, "O almoxarife atualizou a ficha."),
        ),
    },
    "f": {
        "separador": (
            ("Entrega de porcas", "29/02/1992", "36.803,86", "A unidade não recebeu as porcas."),
            ("Reserva de empilhador", "18/01/1993", "3.863,06", "A operadora reservou o empilhador."),
            ("Controle de fitas", "01/03/1994", "83.603,83", "A expedição não conferiu as fitas."),
            ("Reparo de válvulas", "19/04/1995", "6.318,68", "A manutenção reparou as válvulas."),
            ("Aferição de calibradores", "31/05/1992", "131.638,36", "O laboratório não assinou a ficha."),
            ("Coleta de retalhos", "12/06/1993", "8.318,13", "A triagem recolheu os retalhos."),
            ("Fixação de varais", "23/07/1994", "63.086,81", "A prestadora não fixou os varais."),
            ("Revisão de gavetas", "15/08/1995", "2.863,38", "A oficina revisou as gavetas."),
        ),
        "sombra": (
            ("Separação de ancoragens", "18/09/1992", "27.365,08", "O depósito não separou as ancoragens."),
            ("Limpeza de sifões", "13/09/1993", "4.868,63", "A equipe limpou os sifões."),
            ("Envio de contramoldes", "30/10/1994", "6.686,36", "A fábrica não enviou os contramoldes."),
            ("Restauração de cavaletes", "23/11/1995", "8.613,08", "A oficina restaurou os cavaletes."),
            ("Ajuste de contraventamentos", "07/12/1992", "27.865,08", "A contratada não ajustou os reforços."),
            ("Movimentação de batoques", "17/01/1993", "4.866,63", "O operador movimentou os batoques."),
            ("Teste de disjuntores", "24/02/1994", "6.686,38", "O técnico não testou os disjuntores."),
            ("Aquisição de estrados", "06/03/1995", "8.618,08", "A administração confirmou a compra."),
            ("Controle de tensores", "08/04/1992", "683,16", "O estoque não liberou os tensores."),
            ("Aluguel de perfuradores", "25/05/1993", "118.683,36", "A locadora assinou o contrato."),
        ),
        "invalid": (
            ("Encargo de lixamento", "14/06/1994", "8,631,36", "A tesouraria registrou o encargo."),
            ("Diária de iluminação", "09/07/1995", "68,336,80", "O setor não aceitou a diária."),
            ("Cobrança por tirantes", "26/08/1992", "3,683,38", "A gerência arquivou o recibo."),
        ),
        "controle": (
            ("Protocolo de bandejamento", "01/09/1993", None, "A produção não assinou o protocolo."),
            ("Ronda de plataformas", "05/10/1994", None, "A inspetora concluiu a ronda."),
            ("Lista de carris", "12/11/1995", None, "A recepção não encontrou a lista."),
        ),
    },
})

START_INDEX = {"a": 0, "b": 10, "c": 20, "d": 30, "e": 40, "f": 50}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("sample", choices=SAMPLES)
    parser.add_argument("output", type=Path, help="diretório de destino ainda inexistente")
    args = parser.parse_args()
    try:
        args.output.mkdir()
    except FileExistsError:
        parser.error("o destino deve ser um diretório novo")

    selected = SAMPLES[args.sample]
    groups = tuple(selected)
    used = dict.fromkeys(groups, START_INDEX[args.sample])
    gold = []
    for index, row in enumerate(zip_longest(*selected.values())):
        entries = tuple(zip(groups, row, strict=True))
        offset = index % len(entries)
        for group, case in entries[offset:] + entries[:offset]:
            if case is None:
                continue
            _, date, printed, statement = case
            filename = f"{len(gold) + 1:02d}.pdf"
            paper, size, quality, label_group = make_reserve_scan(case, group, used[group])
            used[group] += 1
            write_scan(paper, args.output / filename, size, quality)
            money = None if group == "invalid" else printed
            gold.append(dict(label(filename, money, date, statement, label_group), statement=statement))
    write_gold(args.output, gold)


if __name__ == "__main__":
    main()
