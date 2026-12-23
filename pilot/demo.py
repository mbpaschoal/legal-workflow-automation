"""Offline demonstration. Only generated facts are written to the chosen local ledger."""
import argparse
from pathlib import Path
from .ledger import Ledger

DOCUMENTS = (
    ('initial', 'requested', 120000, 2, 'A autora afirma ter pago R$ 1.200,00 pelo débito em discussão e pede a restituição integral desse valor.'),
    ('receipt', None, None, 1, 'Pagamento confirmado. Referência do débito: DEMO-15. Valor pago: R$ 900,00.'),
    ('injunction', 'granted', None, 1, 'Defiro a suspensão das cobranças futuras relativas ao débito DEMO-15. A restituição será apreciada na sentença.'),
    ('defense', 'challenged', 30000, 3, 'A ré sustenta que o pagamento foi de R$ 900,00 e impugna os R$ 300,00 remanescentes do pedido.'),
    ('reply', 'requested', 120000, 2, 'A autora reitera o pedido de R$ 1.200,00 e informa que apresentará um segundo comprovante de R$ 300,00.'),
    ('judgment', 'granted', 90000, 4, 'Julgo parcialmente procedente o pedido e condeno a ré a restituir R$ 900,00, valor do pagamento comprovado.'),
    ('appeal', 'requested', 30000, 2, 'A autora pede a reforma parcial da sentença para incluir os R$ 300,00 remanescentes na restituição.'),
)


def document(kind, outcome, amount, page, excerpt):
    source = {"page": page, "excerpt": excerpt}
    findings = [] if not outcome else [dict(request_id="REQ-1", outcome=outcome, source=source)]
    if amount is not None:
        findings[0]["amount_cents"] = amount
    return dict(doc_id=kind, version=1, kind=kind, source=source, findings=findings,
                priority="urgent" if kind == "initial" else "normal")


def seed(ledger):
    actions = [("create", {})]
    for row in DOCUMENTS:
        actions.append(("submit", document(*row)))
        if row[0] != "initial":
            actions.append(("link", dict(link_id="link-"+row[0], from_doc=row[0], from_version=1,
                                         to_doc="initial", to_version=1)))
    actions.extend([
        ("review", dict(doc_id="initial", version=1, decision="approved", reason="Conferência simulada da página 2.")),
        ("unlink", dict(link_id="link-receipt", reason="Confirmar a origem do comprovante.")),
        ("relink", dict(link_id="link-receipt", reason="Origem fictícia confirmada.")),
    ])
    for i, (op, payload) in enumerate(actions):
        actor="bank-reviewer" if op=="review" else "bank-analyst"
        ledger.apply(actor, "bank", "DEMO-15", op, payload, key=f"demo-{i:03}", expected_revision=i)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("seed", "read"))
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    if args.action=="read" and not args.path.is_file():
        parser.error("seed the synthetic ledger first")
    ledger=Ledger(args.path)
    if args.action=="seed":
        seed(ledger)
    result=ledger.export("bank-auditor","bank","DEMO-15")
    print("SIMULAÇÃO / SIMULATION", "DEMO-15", len(result["events"]), "eventos / events")
    for event in result["events"]:
        payload=event["payload"]
        print(event["revision"],event["action"],event["actor"],payload.get("doc_id",payload.get("link_id","")))
        if event["action"]=="submit":
            print("   p.",payload["source"]["page"],payload["source"]["excerpt"])
    print("Faltantes / Missing",result["case"]["missing"])
    print("Divergências / Differences",len(result["case"]["conflicts"]))


if __name__ == "__main__":
    main()
