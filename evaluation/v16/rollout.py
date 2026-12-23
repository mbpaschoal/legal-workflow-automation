"""Run reproducible, offline adoption, governance and value exercises for v16."""

import json
from decimal import Decimal
from fractions import Fraction

from evaluation.v14.economics import INITIAL_COSTS, MONTHLY_COSTS, scenarios, simulate


PROFILES = {
    "bank": {
        "buyer": "legal operations director",
        "budget_owner": "legal finance controller",
        "operation": "legal operations lead",
        "standard_task": "screen high-volume intake",
        "exception": "urgent request with incomplete source",
        "cohort_size": 8,
        "vendor_prices_brl": {"setup": 500, "subscription_monthly": 360},
    },
    "firm": {
        "buyer": "managing partner",
        "budget_owner": "practice administrator",
        "operation": "practice lead",
        "standard_task": "screen intake across mixed case types",
        "exception": "prior ruling cited as precedent in a new request",
        "cohort_size": 4,
        "vendor_prices_brl": {"setup": 250, "subscription_monthly": 25},
    },
}
LIMITS = {
    "training_min": Fraction(3, 4),
    "activation_min": Fraction(3, 4),
    "recurrence_min": Fraction(3, 4),
    "abandonment_max": Fraction(1, 4),
    "open_p0_or_p1_max": 0,
}
CHANGE_QUEUE = (
    {"id": "R-01", "severity": 0, "value": 1, "owner": "engineering", "work": "restore priority validation"},
    {"id": "R-02", "severity": 2, "value": 3, "owner": "support", "work": "repeat onboarding for resistant cohort"},
    {"id": "R-03", "severity": 2, "value": 1, "owner": "engineering", "work": "automate contract drift checks"},
)
TRAINING = {
    "analyst": {
        "pt": "Localize a fonte, classifique o pedido e encaminhe para revisão. Se falhar, registre na fila manual.",
        "en": "Find the source, classify the request and send it for review. On failure, use the manual queue.",
    },
    "reviewer": {
        "pt": "Compare fonte e prioridade, registre a divergência e vete a expansão enquanto a falha persistir.",
        "en": "Compare the source and priority, record discrepancies and veto expansion while the fault persists.",
    },
}
NOTICE = {
    "pt": "Operação assistida suspensa. Registre pedidos urgentes na fila manual e verifique a fonte.",
    "en": "Assisted operation is paused. Record urgent requests in the manual queue and verify the source.",
}


def adoption(eligible, trained, first_week, following_week, opted_out):
    eligible, trained, first_week, following_week, opted_out = map(
        set, (eligible, trained, first_week, following_week, opted_out)
    )
    if not following_week <= first_week <= trained <= eligible or not opted_out <= trained:
        raise ValueError("Cohort events must follow eligibility, training and activation")
    if opted_out & following_week:
        raise ValueError("A participant cannot opt out and recur in the same interval")
    counts = {
        "training": (len(trained), len(eligible)),
        "activation": (len(first_week), len(trained)),
        "recurrence": (len(following_week), len(first_week)),
        "abandonment": (len(first_week - following_week), len(first_week)),
    }
    rates = {
        name: {"numerator": numerator, "denominator": denominator,
               "ratio": str(Fraction(numerator, denominator)) if denominator else None}
        for name, (numerator, denominator) in counts.items()
    }
    return {"rates": rates, "opted_out_after_training": sorted(opted_out)}


def rollout_acceptance(adoption_result, open_p0_or_p1, service_mode, proposal, approved_by):
    if type(open_p0_or_p1) is not int or open_p0_or_p1 < 0:
        raise ValueError("Invalid critical-issue count")
    if proposal != "operation" or approved_by not in (None, "reviewer"):
        raise PermissionError("The operation proposes and the reviewer approves")
    if service_mode != "assisted" or open_p0_or_p1 > LIMITS["open_p0_or_p1_max"]:
        return "interrupt"
    rates = {
        name: Fraction(row["numerator"], row["denominator"]) if row["denominator"] else None
        for name, row in adoption_result["rates"].items()
    }
    if any(ratio is None for ratio in rates.values()) or approved_by is None:
        return "correct"
    if (rates["training"] < LIMITS["training_min"] or rates["activation"] < LIMITS["activation_min"]
            or rates["recurrence"] < LIMITS["recurrence_min"] or rates["abandonment"] > LIMITS["abandonment_max"]):
        return "correct"
    return "expand"


def read_handoff(contract, record):
    """Normalize an internal training handoff in memory. Contracts v1 and v2 differ by field name."""
    if contract not in (1, 2):
        raise ValueError("Unsupported handoff version")
    priority_field = "priority" if contract == 1 else "triage_priority"
    if record.get(priority_field) not in ("urgent", "normal"):
        raise ValueError("Missing or invalid priority")
    return {key: record[key] for key in ("id", "source_ref", "source_page", "disposition")} | {
        "priority": record[priority_field],
    }


def recovery_check(contract, candidate, expected):
    try:
        matched = read_handoff(contract, candidate) == expected
    except (KeyError, ValueError):
        return False
    return matched


def contract_exercise(profile, cohort):
    original = {"id": f"{profile}-U01", "source_ref": "synthetic-urgent-case", "source_page": 2,
                "disposition": "requested", "priority": "urgent"}
    broken = {key: value for key, value in original.items() if key != "priority"}
    fixed = broken | {"triage_priority": "urgent"}
    if recovery_check(2, broken, original):
        raise AssertionError("The candidate discarded urgent priority without raising a stop")
    if not recovery_check(1, original, original):
        raise AssertionError("The manual handoff cannot preserve the source")
    incident = [
        {"step": 1, "actor": "analyst", "action": "candidate rejected", "contract": 2,
         "reason": "missing triage_priority"},
        {"step": 2, "actor": "operation", "action": "manual routing", "handoff": original},
        {"step": 3, "actor": "operation", "action": "communication drafted", "delivery": "local exercise only",
         "audience": ["analyst", "reviewer", "support"], "text": NOTICE},
        {"step": 4, "actor": "operation", "action": "expansion proposed"},
        {"step": 5, "actor": "reviewer", "action": "veto",
         "decision": rollout_acceptance(cohort, 1, "manual", "operation", None)},
        {"step": 6, "actor": "support", "action": "ticket opened", "ticket": f"{profile}-R-01",
         "severity": 0, "assigned_to": "engineering", "criterion": "Reject missing priority and preserve urgency"},
        {"step": 7, "actor": "engineering", "action": "corrected handoff", "candidate": fixed},
    ]
    for version, candidate, actor, step in (
        (2, fixed, "reviewer", "correction retest"),
        (1, original, "operation", "revert to prior contract"),
        (2, fixed, "reviewer", "validate return to revised contract"),
    ):
        succeeded = recovery_check(version, candidate, original)
        if not succeeded:
            raise AssertionError(f"{step} failed")
        incident.append({"step": len(incident) + 1, "actor": actor, "action": step,
                         "ticket": f"{profile}-R-01", "contract": version, "records_matched": 1, "records_checked": 1})
    incident.append({"step": len(incident) + 1, "actor": "reviewer", "action": "ticket closed",
                     "ticket": f"{profile}-R-01", "mode": "assisted"})
    return incident


def compare_options():
    profiles = ("bank", "law_firm")
    prior = {row["id"]: row for row in scenarios()}
    comparison = {}
    for profile, source in zip(PROFILES, profiles):
        by_case = {}
        prices = PROFILES[profile]["vendor_prices_brl"]
        for case in ("conservative", "base", "optimistic"):
            build = prior[f"{source}_{case}"]
            assumptions = build["assumptions"]
            shared = {name: value for name, value in assumptions.items() if not name.endswith("_costs_brl")}
            contract = simulate(
                "contract_hypothetical",
                **shared,
                initial_costs_brl=assumptions["initial_costs_brl"] | {"implementation": prices["setup"]},
                monthly_costs_brl=assumptions["monthly_costs_brl"] | {
                    "infrastructure": prices["subscription_monthly"], "maintenance": 0,
                },
            )
            keep = simulate(
                "keep_manual",
                **(shared | {"adoption": 0}),
                initial_costs_brl=dict.fromkeys(INITIAL_COSTS, 0),
                monthly_costs_brl=dict.fromkeys(MONTHLY_COSTS, 0),
            )
            options = {"keep": keep, "build": build, "contract_hypothetical": contract}
            basis = Decimal(keep["manual_labor_per_case_brl"]) * shared["volume_monthly"] * shared["horizon_months"]
            winner = max(options, key=lambda name: Decimal(options[name]["net_benefit_brl"]))
            by_case[case] = {"manual_baseline_labor_brl": f"{basis:.2f}", "options": options,
                             "best_modeled_net_benefit": winner}
        comparison[profile] = by_case
    return comparison


def exercise_profile(profile, assumptions, economics):
    people = tuple(f"{profile}-T{number:02d}" for number in range(1, assumptions["cohort_size"] + 1))
    trained = people if profile == "bank" else people[:-1]
    first_week = trained[:-1]
    following_week = first_week[:-1]
    resistance = (trained[-1],)
    cohort = adoption(people, trained, first_week, following_week, resistance)
    incident = contract_exercise(profile, cohort)
    priority = sorted(CHANGE_QUEUE, key=lambda item: (item["severity"], -item["value"], item["id"]))
    if len({item["id"] for item in priority}) != len(priority) or any(
        type(item["severity"]) is not int or item["severity"] not in range(5) for item in priority
    ):
        raise ValueError("Invalid queue")
    resolved = set()
    progress = {}
    required = (
        ("correction retest", "reviewer", 2),
        ("revert to prior contract", "operation", 1),
        ("validate return to revised contract", "reviewer", 2),
    )
    for event in incident:
        ticket = event.get("ticket")
        action = event["action"]
        if action == "ticket opened":
            resolved.discard(ticket)
            progress[ticket] = 0
        elif ticket in progress:
            index = progress[ticket]
            if action == "ticket closed":
                if index == len(required) and event["actor"] == "reviewer":
                    resolved.add(ticket)
                del progress[ticket]
            elif action in {step[0] for step in required}:
                counts = (event.get("records_matched"), event.get("records_checked"))
                if (index < len(required) and (action, event["actor"], event.get("contract")) == required[index]
                        and all(type(n) is int and n == 1 for n in counts)):
                    progress[ticket] += 1
                else:
                    progress[ticket] = 0
    queue = [item | {"status": "closed" if profile+"-"+item["id"] in resolved else "next"} for item in priority]
    critical = sum(item["status"] != "closed" and item["severity"] <= 1 for item in queue)
    mode = "assisted" if resolved and not critical else "manual"
    outcome = rollout_acceptance(cohort, critical, mode, "operation", "reviewer")
    economic_choice = economics["base"]["best_modeled_net_benefit"]
    if outcome == "expand" and Decimal(economics["base"]["options"]["build"]["net_benefit_brl"]) <= 0:
        outcome = "correct"
    return {
        "profile": assumptions,
        "objectives": {"handoffs_preserve_source_priority_disposition": "100%",
                       "urgent_handoffs_without_human_review_max": 0,
                       "adoption": "see evaluation limits"},
        "actors": {
            "operation": assumptions["operation"], "security": "security lead",
            "engineering": "handoff maintainer", "support": "training coordinator",
            "analyst": f"{profile}-analyst", "reviewer": f"{profile}-reviewer",
        },
        "stages": [
            {"phase": "prepare", "owner": "operation", "depends_on": "defined cohort and signed limits"},
            {"phase": "train", "owner": "support", "depends_on": "prepare", "participants": list(trained),
             "instructions": TRAINING},
            {"phase": "limited activation, week 1", "owner": "analyst", "depends_on": "train",
             "participants": list(first_week)},
            {"phase": "observe recurrence, week 2", "owner": "support", "depends_on": "limited activation, week 1",
             "participants": list(following_week)},
            {"phase": "exercise interruption", "owner": "reviewer", "depends_on": "observe recurrence, week 2"},
            {"phase": "decide", "owner": "operation", "depends_on": "retest and reviewer decision"},
        ],
        "eligible": list(people),
        "cohort": cohort,
        "support": {"owner": "support", "signal": "duplicate intake effort", "actor": resistance[0],
                    "action": "offer assisted walkthrough and manual queue", "status": "follow-up pending"},
        "incident": incident,
        "maintenance": {"owner": "engineering", "check": "retest v1/v2 and urgent-source alignment on each revision",
                        "support_check": "review recurring use and manual backlog weekly", "queue": queue},
        "decision": {
            "operation": outcome, "reviewer": {"expand":"accept","interrupt":"veto","correct":"require correction"}[outcome],
            "critical_open": critical, "service_mode": mode,
            "conditions": ["adoption thresholds", "incident retest", "reviewer agreement", "base economics"],
            "scope": "next synthetic cohort", "economic_preference": economic_choice,
        },
        "economics": economics,
    }


def report():
    comparisons = compare_options()
    return {
        "version": "v16",
        "entry": "62f08e5",
        "kind": "synthetic simulation",
        "limits": {key: str(value) for key, value in LIMITS.items()},
        "profiles": {
            profile: exercise_profile(profile, assumptions, comparisons[profile])
            for profile, assumptions in PROFILES.items()
        },
    }


if __name__ == "__main__":
    print(json.dumps(report(), ensure_ascii=False, indent=2, allow_nan=False))
