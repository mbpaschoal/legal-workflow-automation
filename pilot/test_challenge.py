"""Independent, synthetic v15 checks through the public ledger interface."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from pilot.ledger import Ledger, LedgerError


CASE = "pedreira-neblina-27"
ANALYST = "bank-analyst"
REVIEWER = "bank-reviewer"
AUDITOR = "bank-auditor"


def document(doc_id, kind, page, excerpt, *, version=1, finding=None, amount_cents=720_000):
    source = {"page": page, "excerpt": excerpt}
    return {
        "doc_id": doc_id,
        "version": version,
        "kind": kind,
        "source": source,
        "priority": "high",
        "findings": [] if finding is None else [{
            "request_id": "bomba-reserva",
            "outcome": finding,
            "source": source,
            "amount_cents": amount_cents,
        }],
    }


def review(doc_id, version=1):
    return {"doc_id": doc_id, "version": version, "decision": "approved",
            "reason": "Página e trecho confrontados com a peça sintética."}


class DossierChallenge(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.path = Path(temporary.name) / "challenge.sqlite"
        self.ledger = Ledger(self.path)
        self.apply("create", {}, 0)

    def apply(self, action, payload, revision, *, actor=ANALYST, org="bank",
              case_id=CASE, key=None):
        return self.ledger.apply(
            actor, org, case_id, action, payload,
            key=key or f"{action}-{revision}", expected_revision=revision,
        )

    def read(self):
        return self.ledger.read(ANALYST, "bank", CASE)

    def export(self):
        return self.ledger.export(AUDITOR, "bank", CASE)

    def assert_code(self, code, operation, *args, **kwargs):
        with self.assertRaises(LedgerError) as caught:
            operation(*args, **kwargs)
        self.assertEqual(caught.exception.code, code)

    def test_role_and_organization_are_enforced_on_reads_writes_and_export(self):
        bank_doc = document("bank-only", "initial", 3, "Pendência do reservatório leste.")
        firm_doc = document("firm-only", "initial", 5, "Inspeção exclusiva do galpão norte.")
        self.apply("submit", bank_doc, 1)
        self.apply("create", {}, 0, actor="firm-analyst", org="firm")
        self.apply("submit", firm_doc, 1, actor="firm-analyst", org="firm")

        for actor_org in ("bank", "firm"):
            for role in ("analyst", "reviewer", "auditor"):
                actor = f"{actor_org}-{role}"
                for target in ("bank", "firm"):
                    own_org = actor_org == target
                    target_doc = f"{target}-only"
                    candidate = document(f"{target}-appendix", "receipt", 10, "Anexo fictício.")
                    for operation, allowed, args in (
                        ("read", own_org, (actor, target, CASE)),
                        ("export", own_org and role in {"reviewer", "auditor"}, (actor, target, CASE)),
                        ("submit", own_org and role == "analyst", (candidate,)),
                        ("review", own_org and role == "reviewer", (review(target_doc),)),
                    ):
                        with self.subTest(actor=actor, target=target, operation=operation):
                            auditor = f"{target}-auditor"
                            before = self.ledger.export(auditor, target, CASE)
                            if operation in {"read", "export"}:
                                access = getattr(self.ledger, operation)
                                if allowed:
                                    expected = before["case"] if operation == "read" else before
                                    self.assertEqual(access(*args), expected)
                                else:
                                    self.assert_code("forbidden", access, *args)
                                continue
                            revision = before["case"]["revision"]
                            if allowed:
                                event = self.apply(operation, *args, revision, actor=actor, org=target)
                                self.assertEqual(event["actor"], actor)
                                self.assertEqual(event["revision"], revision + 1)
                            else:
                                self.assert_code("forbidden", self.apply, operation, *args, revision,
                                                 actor=actor, org=target)
                                self.assertEqual(self.ledger.export(auditor, target, CASE), before)

        self.assert_code("forbidden", self.ledger.read, "bank-visitor", "bank", CASE)

        bank_export = self.export()
        firm_export = self.ledger.export("firm-auditor", "firm", CASE)
        self.assertEqual(bank_export["case"]["revision"], 4)
        self.assertEqual(firm_export["case"]["revision"], 4)
        self.assertEqual(set(bank_export["case"]["documents"]), {"bank-only", "bank-appendix"})
        self.assertEqual(set(firm_export["case"]["documents"]), {"firm-only", "firm-appendix"})
        self.assertNotIn("firm-only", json.dumps(bank_export))
        self.assertNotIn("bank-only", json.dumps(firm_export))

    def test_retry_returns_original_event_and_stale_or_conflicting_writes_do_not_commit(self):
        first = document("manifesto", "initial", 3, "Requer instalação da bomba reserva.")
        second = document("manifesto", "initial", 6, "Retifica o ponto de instalação.", version=2)
        original = self.apply("submit", first, 1, key="protocolo-71")
        self.apply("submit", second, 2)
        self.ledger = Ledger(self.path)

        self.assertEqual(self.apply("submit", first, 1, key="protocolo-71"), original)
        self.assert_code("idempotency_conflict", self.apply, "submit", second, 1, key="protocolo-71")
        self.assert_code("stale_revision", self.apply, "submit", second, 2, key="protocolo-72")

        archive = self.export()
        self.assertEqual([event["revision"] for event in archive["events"]], [1, 2, 3])
        manifest = archive["case"]["documents"]["manifesto"]
        self.assertEqual(manifest["current_version"], 2)
        self.assertEqual(manifest["versions"]["1"]["source"], first["source"])
        self.assertEqual(manifest["versions"]["2"]["source"], second["source"])

    def test_human_approval_is_bound_to_the_case_document_and_version(self):
        first = document("manifesto", "initial", 3, "Requer instalação na galeria leste.")
        second = document("manifesto", "initial", 6, "Substitui a galeria leste pela oeste.", version=2)
        other = document("laudo", "initial", 9, "Inspeção técnica independente.")
        self.apply("submit", first, 1)
        decision = self.apply("review", review("manifesto"), 2, actor=REVIEWER, key="parecer-41")
        self.apply("submit", second, 3)
        self.apply("submit", other, 4)

        self.assertEqual(self.apply("review", review("manifesto"), 2, actor=REVIEWER, key="parecer-41"), decision)
        self.assert_code("idempotency_conflict", self.apply, "review", review("manifesto", 2),
                         5, actor=REVIEWER, key="parecer-41")
        self.assert_code("idempotency_conflict", self.apply, "review", review("laudo"),
                         5, actor=REVIEWER, key="parecer-41")
        self.assert_code("stale_version", self.apply, "review", review("manifesto"),
                         5, actor=REVIEWER, key="parecer-42")

        current = self.read()["documents"]
        self.assertEqual(current["manifesto"]["versions"]["1"]["status"], "approved")
        self.assertEqual(current["manifesto"]["versions"]["2"]["status"], "pending")
        self.assertEqual(current["laudo"]["versions"]["1"]["status"], "pending")
        decision_events = [event for event in self.export()["events"] if event["action"] == "review"]
        self.assertEqual(decision_events, [decision])
        self.assertEqual(decision["actor"], REVIEWER)

    def test_link_revocation_survives_reopening_and_needs_explicit_recovery(self):
        request = document("pedido", "initial", 2, "Requer retirada da comporta danificada.")
        response = document("resposta", "injunction", 7, "Defere a inspeção prévia da comporta.",
                            finding="granted")
        link = {"link_id": "cadeia-66", "from_doc": "pedido", "from_version": 1,
                "to_doc": "resposta", "to_version": 1}
        self.apply("submit", request, 1)
        self.apply("submit", response, 2)
        self.apply("link", link, 3, key="vinculo-66")
        before = self.read()["links"]["cadeia-66"]
        self.apply("unlink", {"link_id": "cadeia-66", "reason": "Relação contestada."}, 4)
        self.ledger = Ledger(self.path)
        revoked = self.export()

        self.apply("link", link, 3, key="vinculo-66")
        self.assertEqual(self.export(), revoked)
        self.assertEqual(before["status"], "linked")
        self.assertEqual(revoked["case"]["links"]["cadeia-66"]["status"], "unlinked")
        self.assertIn("cadeia-66", revoked["case"]["inactive_links"])
        self.assertEqual(revoked["case"]["linked_evidence"]["pedido"], [])
        self.assertEqual(revoked["case"]["documents"]["resposta"]["association"]["status"], "attached")
        self.assertEqual([item["doc_id"] for item in revoked["case"]["findings"]], ["resposta"])
        self.assertEqual(revoked["events"][-1]["action"], "unlink")

        self.apply("relink", {"link_id": "cadeia-66", "reason": "Correspondência reconferida."}, 5)
        recovered = Ledger(self.path).export(AUDITOR, "bank", CASE)
        self.assertEqual(recovered["case"]["links"]["cadeia-66"]["status"], "linked")
        self.assertEqual(recovered["events"][:-1], revoked["events"])
        self.assertEqual(recovered["events"][-1]["action"], "relink")

    def test_revoked_document_cannot_relink_and_resend_requires_new_human_review(self):
        request = document("inicial", "initial", 3, "Requer vedação do duto secundário.")
        proof = document("vistoria", "receipt", 9, "Foto simulada cita vistoria em outro processo.",
                         finding="precedent")
        link = {"link_id": "vistoria-inicial", "from_doc": "vistoria", "from_version": 1,
                "to_doc": "inicial", "to_version": 1}
        reason = {"doc_id": "vistoria", "version": 1, "reason": "Origem a reconferir."}
        self.apply("submit", request, 1)
        self.apply("submit", proof, 2)
        self.apply("link", link, 3)
        old_review = self.apply("review", review("vistoria"), 4, actor=REVIEWER, key="analise-1")
        self.apply("revoke", reason, 5)

        self.ledger = Ledger(self.path)
        revoked = self.export()
        self.assertEqual(revoked["case"]["links"]["vistoria-inicial"]["status"], "unlinked")
        self.assertIn("vistoria-inicial", revoked["case"]["inactive_links"])
        self.assertEqual(revoked["case"]["linked_evidence"]["inicial"], [])
        self.assertEqual(revoked["case"]["findings"], [])
        self.assertEqual(revoked["case"]["rejected_reviews"], [])
        self.assertEqual(revoked["case"]["documents"]["vistoria"]["versions"]["1"]["status"], "revoked")
        self.assertIn("receipt", revoked["case"]["missing"])
        self.assert_code("invalid_link", self.apply, "relink",
                         {"link_id": "vistoria-inicial", "reason": "Reconferência solicitada."}, 6)
        self.assertEqual(self.export(), revoked)

        self.apply("resend", reason, 6)
        self.assertEqual(self.apply("review", review("vistoria"), 4, actor=REVIEWER, key="analise-1"), old_review)
        pending = self.read()
        self.assertEqual(pending["documents"]["vistoria"]["versions"]["1"]["status"], "pending")
        self.assertEqual(pending["links"]["vistoria-inicial"]["status"], "unlinked")
        new_review = self.apply("review", review("vistoria"), 7, actor=REVIEWER, key="analise-2")
        self.apply("relink", {"link_id": "vistoria-inicial", "reason": "Origem reconferida."}, 8)
        recovered = Ledger(self.path).export(AUDITOR, "bank", CASE)
        final_proof = recovered["case"]["documents"]["vistoria"]["versions"]["1"]

        self.assertEqual(final_proof["status"], "approved")
        self.assertEqual(final_proof["review"]["revision"], new_review["revision"])
        self.assertEqual(final_proof["source"], proof["source"])
        self.assertEqual(recovered["case"]["links"]["vistoria-inicial"]["status"], "linked")
        self.assertEqual(recovered["events"][:6], revoked["events"])

    def test_rejected_version_is_auditable_and_excluded_from_active_evidence(self):
        request = document("requerimento", "initial", 2, "Requer vistoria da comporta.",
                           finding="requested")
        ruling = document("origem-incerta", "injunction", 8, "Trecho atribuído à decisão sintética.",
                          finding="granted")
        link = {"link_id": "vistoria-21", "from_doc": "origem-incerta", "from_version": 1,
                "to_doc": "requerimento", "to_version": 1}
        self.apply("submit", request, 1)
        self.apply("submit", ruling, 2)
        self.apply("link", link, 3)
        rejection = {**review("origem-incerta"), "decision": "rejected", "reason": "Origem não confirmada."}
        decision = self.apply("review", rejection, 4, actor=REVIEWER)
        self.ledger = Ledger(self.path)
        archive = self.export()
        case = archive["case"]

        self.assertEqual(case["linked_evidence"]["requerimento"], [])
        self.assertEqual(case["inactive_links"]["vistoria-21"]["reason"], "rejected_document")
        self.assertEqual([item["doc_id"] for item in case["findings"]], ["requerimento"])
        self.assertEqual(case["documents"]["origem-incerta"]["versions"]["1"]["source"], ruling["source"])
        self.assertEqual(len(case["rejected_reviews"]), 1)
        self.assertEqual(case["rejected_reviews"][0], {
            "doc_id": "origem-incerta", "version": 1, "actor": REVIEWER, "decision": "rejected",
            "reason": rejection["reason"], "revision": decision["revision"], "at": decision["at"],
        })
        self.assertEqual(archive["events"][-1], decision)
        self.assert_code("invalid_link", self.apply, "relink",
                         {"link_id": "vistoria-21", "reason": "Reativação indevida."}, 5)
        self.assertEqual(self.export(), archive)

    def test_source_conflict_keeps_request_precedent_and_current_decisions_distinct(self):
        request = document("inicial", "initial", 2, "Requer R$ 7.200 pela remoção da bomba.",
                           finding="requested")
        precedent = document("precedente", "injunction", 4, "No outro processo foi deferida a remoção.",
                             finding="precedent")
        injunction = document("liminar", "injunction", 6, "Defiro neste processo até R$ 3.800.",
                              finding="granted", amount_cents=380_000)
        judgment = document("sentenca", "judgment", 11, "Indefiro neste processo a remoção da bomba.",
                            finding="denied", amount_cents=0)
        self.apply("submit", request, 1)
        self.apply("submit", precedent, 2)
        before_decision = self.read()
        self.assertEqual(before_decision["conflicts"], [])

        self.apply("submit", injunction, 3)
        self.apply("submit", judgment, 4)
        restored = Ledger(self.path).export(AUDITOR, "bank", CASE)

        self.assertEqual(set(restored["case"]["documents"]), {"inicial", "precedente", "liminar", "sentenca"})
        conflicts = restored["case"]["conflicts"]
        ruling = [item for item in conflicts if item["type"] == "ruling_disagreement"]
        self.assertEqual(len(ruling), 1)
        self.assertEqual(ruling[0]["request_id"], "bomba-reserva")
        self.assertEqual({item["doc_id"]: item["source"] for item in ruling[0]["evidence"]},
                         {"liminar": injunction["source"], "sentenca": judgment["source"]})
        expected = [request, precedent, injunction, judgment]
        observed = [event["payload"] for event in restored["events"] if event["action"] == "submit"]
        self.assertEqual(observed, expected)

    def test_detached_piece_leaves_current_findings_and_reattach_keeps_history(self):
        request = document("requerimento", "initial", 3, "Pede substituição do painel auxiliar.",
                           finding="requested")
        ruling = document("decisao", "injunction", 8, "Defiro a troca do painel auxiliar.",
                          finding="granted")
        link = {"link_id": "painel-45", "from_doc": "decisao", "from_version": 1,
                "to_doc": "requerimento", "to_version": 1}
        association = {"doc_id": "decisao", "version": 1, "reason": "Conferência de juntada."}
        self.apply("submit", request, 1)
        self.apply("submit", ruling, 2)
        self.apply("link", link, 3)
        approved = self.apply("review", review("decisao"), 4, actor=REVIEWER)
        self.apply("detach", association, 5)

        self.ledger = Ledger(self.path)
        detached = self.export()
        case = detached["case"]
        self.assertEqual(case["links"]["painel-45"]["status"], "unlinked")
        self.assertEqual(case["inactive_links"]["painel-45"]["reason"], "detached_document")
        self.assertEqual(case["linked_evidence"]["requerimento"], [])
        self.assertEqual(case["documents"]["decisao"]["association"]["status"], "detached")
        self.assertIn("injunction", case["missing"])
        self.assertEqual({item["outcome"] for item in case["findings"]}, {"requested"})
        version = case["documents"]["decisao"]["versions"]["1"]
        self.assertEqual(version["source"], ruling["source"])
        self.assertEqual(detached["events"][-2], approved)
        self.assert_code("invalid_link", self.apply, "relink",
                         {"link_id": "painel-45", "reason": "Sem nova juntada."}, 6)
        self.assertEqual(self.export(), detached)

        self.apply("attach", association, 6)
        recovered = Ledger(self.path).export(AUDITOR, "bank", CASE)
        case = recovered["case"]
        self.assertNotIn("injunction", case["missing"])
        self.assertEqual(case["links"]["painel-45"]["status"], "unlinked")
        self.assertEqual(case["documents"]["decisao"]["association"]["status"], "attached")
        version = case["documents"]["decisao"]["versions"]["1"]
        self.assertEqual(version["status"], "pending")
        self.assertIsNone(version["review"])
        self.assertEqual(recovered["events"][:-1], detached["events"])

    def test_concurrent_writers_leave_one_committed_event_for_the_shared_revision(self):
        first = document("relato-leste", "initial", 8, "Vistoria do módulo leste.")
        second = document("relato-oeste", "initial", 9, "Vistoria do módulo oeste.")
        ready = Barrier(2, timeout=10)

        def submit(payload):
            ledger = Ledger(self.path)
            ready.wait()
            try:
                event = ledger.apply(
                    ANALYST, "bank", CASE, "submit", payload,
                    key=payload["doc_id"], expected_revision=1,
                )
            except LedgerError as error:
                return error.code, payload["doc_id"]
            return event["action"], payload["doc_id"]

        with ThreadPoolExecutor(max_workers=2) as pool:
            outcomes = dict(pool.map(submit, (first, second)))
        self.assertEqual(set(outcomes), {"submit", "stale_revision"})
        archive = Ledger(self.path).export(AUDITOR, "bank", CASE)
        self.assertEqual(archive["case"]["revision"], 2)
        self.assertEqual(set(archive["case"]["documents"]), {outcomes["submit"]})
        self.assertEqual([event["revision"] for event in archive["events"]], [1, 2])
        self.assertEqual(archive["events"][-1]["payload"]["doc_id"], outcomes["submit"])

    def test_audit_insert_failure_rolls_back_dossier_and_leaves_retry_available(self):
        receipt = document("recebimento", "receipt", 12, "Recebimento simulado da peça de reposição.")
        before = self.export()
        # The trigger belongs only to the temporary database used by this test.
        with closing(sqlite3.connect(self.path)) as database:
            database.execute("""
                CREATE TRIGGER challenge_audit_failure BEFORE INSERT ON dossier_event
                BEGIN SELECT RAISE(ABORT, 'synthetic audit write failure'); END
            """)
            database.commit()

        with self.assertRaisesRegex(sqlite3.IntegrityError, "synthetic audit write failure"):
            self.apply("submit", receipt, 1, key="reenvio-recibo-12")

        self.ledger = Ledger(self.path)
        self.assertEqual(self.export(), before)
        with closing(sqlite3.connect(self.path)) as database:
            database.execute("DROP TRIGGER challenge_audit_failure")
            database.commit()

        committed = self.apply("submit", receipt, 1, key="reenvio-recibo-12")
        reconciled = Ledger(self.path).export(AUDITOR, "bank", CASE)
        self.assertEqual(reconciled["events"], [*before["events"], committed])
        self.assertEqual(reconciled["case"]["revision"], committed["revision"])
        self.assertEqual(reconciled["case"]["documents"]["recebimento"]["versions"]["1"]["source"],
                         receipt["source"])


if __name__ == "__main__":
    unittest.main()
