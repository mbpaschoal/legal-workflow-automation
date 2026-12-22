"""Score browser exports without consulting the application or its extraction code."""
import hashlib
import json
import statistics
from collections import Counter
from pathlib import Path
from unicodedata import normalize

ROOT = Path(__file__).resolve().parent


def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def facts(row, with_labels=True):
    def key(e):
        quote = " ".join(normalize("NFC", e["quote"]).split())
        return (e["page"], quote, e["kind"], e.get("cents")) if with_labels else (e["page"], quote)
    return Counter(key(e) for e in row["evidence"])


def score(gold, run):
    targets = {g["id"] + ".pdf": g for g in gold}
    results = {r["source"]["name"]: r for r in run["rows"]}
    if len(results) != len(run["rows"]) or len(targets) != len(gold) or targets.keys() != results.keys():
        raise ValueError("Duplicate, missing or unexpected file")
    totals = Counter()
    cases = {}
    for name, g in targets.items():
        row = results[name]
        digest = hashlib.sha256((ROOT / "pdfs" / name).read_bytes()).hexdigest()
        if digest != row["source"]["sha256"]:
            raise ValueError("Different PDF bytes: " + name)
        expected, actual = facts(g), facts(row)
        totals["gold"] += expected.total()
        totals["found"] += actual.total()
        totals["hits"] += (actual & expected).total()
        totals["located"] += (facts(g, False) & facts(row, False)).total()
        totals["tp" if g["priority"] == 1 else "fp"] += row["priority"] == 1
        totals["urgent"] += g["priority"] == 1
        totals["review"] += row["priority"] in (1, 2)
        for k in ("priority", "cents", "conflict", "unreadable"):
            totals[k] += g[k] == row[k]
        group = "null" if g["cents"] is None else "numeric"
        totals[group] += 1
        totals[group + "_ok"] += g["cents"] == row["cents"]
        ok = row["source"]["pages"] == g["pages"]
        totals["pages"] += ok
        diffs = [k for k in ("priority","cents","conflict","unreadable") if g[k] != row[k]]
        if not ok:
            diffs.append("pages")
        if expected != actual:
            diffs.append("evidence")
        totals["exact"] += not diffs
        cases[g["id"]] = (row["priority"], ", ".join(diffs) or "OK")
    return totals, cases


def ratio(a, b):
    return f"{a}/{b} ({a/b:.1%})" if b else "n/a"


def report():
    gold = read("gold.json")
    runs = [read(name) for name in ("baseline.json","observed.json")]
    scores = [score(gold, run) for run in runs]
    n = len(gold)
    lines = ["# LegalFlow AI · avaliação v1", "",
             "A primeira coluna mede a versão 9586eff. A segunda reutiliza os mesmos casos após ajustar as regras. Mede regressão e não generalização.", "",
             "| Indicador | Inicial | Após ajuste |", "|---|---:|---:|"]
    def metric(title, fn):
        lines.append("| " + title + " | " + " | ".join(fn(t) for t,_ in scores) + " |")
    for title, key in [("Casos integralmente corretos","exact"),("Prioridade","priority"),
                       ("Valor incluindo abstenções","cents"),("Conflito","conflict"),
                       ("Lista de páginas ilegíveis","unreadable"),("Contagem de páginas","pages"),
                       ("Encaminhados à fila de revisão","review")]:
        metric(title, lambda t: ratio(t[key], n))
    metric("Valor definido correto", lambda t: ratio(t["numeric_ok"],t["numeric"]))
    metric("Abstenção correta", lambda t: ratio(t["null_ok"],t["null"]))
    metric("Precisão dos alertas de urgência",lambda t: ratio(t["tp"],t["tp"]+t["fp"]))
    metric("Sensibilidade a pedidos urgentes",lambda t: ratio(t["tp"],t["urgent"]))
    metric("Precisão das evidências",lambda t: ratio(t["hits"],t["found"]))
    metric("Cobertura das evidências",lambda t: ratio(t["hits"],t["gold"]))
    metric("Trecho e página localizados",lambda t: ratio(t["located"],t["gold"]))
    metric("Evidências sem trecho correspondente na página",lambda t: str(t["found"]-t["located"]))
    metric("Falsos alertas / urgências perdidas",lambda t: f'{t["fp"]} / {t["urgent"]-t["tp"]}')
    lines += ["", "## Casos", "", "P1 indica pedido atual de tutela. P2 indica conferência sem esse alerta. A categoria descreve o cenário sintético e não é uma classificação prevista pelo leitor.", "",
              "| PDF | Cenário | Gabarito | Inicial | Após ajuste | Divergências iniciais | Divergências atuais |",
              "|---|---|---|---|---|---|---|"]
    for g in gold:
        key = g["id"]
        (a,x),(b,y) = [cases[key] for _,cases in scores]
        lines.append(f'| [{key}](pdfs/{key}.pdf) | {g["category"]} | P{g["priority"]} | P{a} | P{b} | {x} | {y} |')
    lines += ["","## Execução", ""]
    for title, run in zip(["Inicial","Após ajuste"], runs):
        times = list(run["timesMs"].values())
        lines.append(f'- {title} · Chrome {run["chrome"]} · média de {statistics.mean(times):.1f} ms do envio à identificação do PDF na tela, {len(times)} arquivos locais. Reenvio de {run["repeat"]} sem duplicidade.')
    lines += ["", "Tempos incluem a automação. Uma execução por versão, sem inferência sobre ganho de desempenho. [Método e limites](README.md)."]
    (ROOT / "RESULTS.md").write_text("\n".join(lines)+"\n",encoding="utf-8")
    return scores[-1][0]["exact"] == n


if __name__ == "__main__":
    if not report():
        raise SystemExit("Differences found. See RESULTS.md.")
