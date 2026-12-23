"""Compare fictional manual and assisted triage costs in BRL.

Minutes include review and rework. Rates describe allocated labor by role.
Adoption and capacity conversion are constant assumptions for the horizon.
Capacity and its modeled conversion describe the same time and are never added.
There is no discounting, observed cash saving, or inference about task quality.

Method reference: HM Treasury, The Green Book (2026), Sensitivity analysis and switching values.
https://www.gov.uk/government/publications/the-green-book--2/the-green-book-2026
Runtime: Python standard library Decimal (3.12 reference, PSF License).
https://docs.python.org/3.12/library/decimal.html
"""

import argparse
import json
from decimal import Context, Decimal, InvalidOperation, ROUND_HALF_EVEN, localcontext


CENT = Decimal("0.01")
SIX_PLACES = Decimal("0.000001")
LIMIT = 10**12
INITIAL_COSTS = ("implementation", "integration", "training")
MONTHLY_COSTS = ("infrastructure", "maintenance", "supervision", "support")


def _whole(name, value, minimum):
    if type(value) is not int or not minimum <= value <= LIMIT:
        raise ValueError(f"{name} must be an integer from {minimum} to {LIMIT}")
    return value


def _amount(name, value, maximum=LIMIT, quantum=SIX_PLACES):
    if type(value) not in (Decimal, int, str) or (isinstance(value, str) and len(value) > 32):
        raise ValueError(f"{name} must be a decimal string, integer or Decimal")
    try:
        amount = Decimal(value)
    except InvalidOperation as error:
        raise ValueError(f"{name} must be a valid decimal") from error
    if not amount.is_finite() or not 0 <= amount <= maximum:
        raise ValueError(f"{name} must be finite and between 0 and {maximum}")
    canonical = amount.quantize(quantum)
    if amount != canonical:
        raise ValueError(f"{name} must be a multiple of {quantum:f}")
    return canonical.copy_abs() if canonical.is_zero() else canonical


def _costs(name, value, categories):
    if type(value) is not dict or value.keys() != set(categories):
        raise ValueError(f"{name} must contain exactly {', '.join(categories)}")
    return {
        category: _amount(f"{name}.{category}", value[category], quantum=CENT)
        for category in categories
    }


def _display(value, quantum=CENT):
    rounded = value.quantize(quantum)
    return format(rounded.copy_abs() if rounded.is_zero() else rounded, "f")


def simulate(
    scenario_id,
    *,
    volume_monthly,
    adoption,
    conversion,
    initial_costs_brl,
    monthly_costs_brl,
    horizon_months=12,
    analyst_hourly_brl=50,
    reviewer_hourly_brl=120,
    manual_analyst_minutes=12,
    manual_reviewer_minutes=4,
    assisted_analyst_minutes=8,
    assisted_reviewer_minutes=4,
):
    """Return one JSON-ready scenario with fixed-point decimal strings.

    A fraction of eligible cases may be modeled as assisted. Conversion applies
    to signed capacity value, including a modeled labor burden if slower. One-off
    and monthly costs must list every category, including zeros. Keep extra
    supervision distinct from review already counted in per-case labor.

    Round horizon benefits to cents before net benefit and ROI. Payback uses
    unrounded monthly net benefit and can extend beyond the modeled horizon.
    ROI and payback use six decimal places, as do hours.
    """
    if type(scenario_id) is not str or not scenario_id.strip():
        raise ValueError("scenario_id must be a nonempty string")
    volume = _whole("volume_monthly", volume_monthly, 0)
    months = _whole("horizon_months", horizon_months, 1)

    with localcontext(Context(prec=96, rounding=ROUND_HALF_EVEN)):
        adoption = _amount("adoption", adoption, 1)
        conversion = _amount("conversion", conversion, 1)
        analyst_rate = _amount("analyst_hourly_brl", analyst_hourly_brl)
        reviewer_rate = _amount("reviewer_hourly_brl", reviewer_hourly_brl)
        manual_analyst = _amount("manual_analyst_minutes", manual_analyst_minutes)
        manual_reviewer = _amount("manual_reviewer_minutes", manual_reviewer_minutes)
        assisted_analyst = _amount("assisted_analyst_minutes", assisted_analyst_minutes)
        assisted_reviewer = _amount("assisted_reviewer_minutes", assisted_reviewer_minutes)
        initial_costs = _costs("initial_costs_brl", initial_costs_brl, INITIAL_COSTS)
        monthly_costs = _costs("monthly_costs_brl", monthly_costs_brl, MONTHLY_COSTS)
        initial_cost = sum(initial_costs.values())
        monthly_cost = sum(monthly_costs.values())
        total_cost = initial_cost + monthly_cost * months

        adopted_monthly = volume * adoption
        analyst_saved = manual_analyst - assisted_analyst
        reviewer_saved = manual_reviewer - assisted_reviewer
        released_minutes = adopted_monthly * months * (analyst_saved + reviewer_saved)
        manual_weighted_minutes = manual_analyst * analyst_rate + manual_reviewer * reviewer_rate
        assisted_weighted_minutes = assisted_analyst * analyst_rate + assisted_reviewer * reviewer_rate
        capacity_numerator = adopted_monthly * (manual_weighted_minutes - assisted_weighted_minutes)
        benefit_numerator = capacity_numerator * conversion
        benefit = (benefit_numerator * months / 60).quantize(CENT)
        net_benefit = benefit - total_cost
        monthly_net_numerator = benefit_numerator - monthly_cost * 60
        break_even = None
        if monthly_net_numerator > 0:
            break_even = _display(initial_cost * 60 / monthly_net_numerator, SIX_PLACES)
        elif monthly_net_numerator == 0 and initial_cost == 0:
            break_even = "0.000000"

        return {
            "id": scenario_id,
            "kind": "simulation",
            "currency": "BRL",
            "assumptions": {
                "volume_monthly": volume,
                "adoption": _display(adoption, SIX_PLACES),
                "conversion": _display(conversion, SIX_PLACES),
                "horizon_months": months,
                "analyst_hourly_brl": _display(analyst_rate, SIX_PLACES),
                "reviewer_hourly_brl": _display(reviewer_rate, SIX_PLACES),
                "manual_analyst_minutes": _display(manual_analyst, SIX_PLACES),
                "manual_reviewer_minutes": _display(manual_reviewer, SIX_PLACES),
                "assisted_analyst_minutes": _display(assisted_analyst, SIX_PLACES),
                "assisted_reviewer_minutes": _display(assisted_reviewer, SIX_PLACES),
                "initial_costs_brl": {name: _display(cost) for name, cost in initial_costs.items()},
                "monthly_costs_brl": {name: _display(cost) for name, cost in monthly_costs.items()},
            },
            "manual_labor_per_case_brl": _display(manual_weighted_minutes / 60),
            "assisted_labor_per_case_brl": _display(assisted_weighted_minutes / 60),
            "released_hours": _display(released_minutes / 60, SIX_PLACES),
            "capacity_value_brl": _display(capacity_numerator * months / 60),
            "realizable_benefit_brl": _display(benefit),
            "total_cost_brl": _display(total_cost),
            "net_benefit_brl": _display(net_benefit),
            "roi": _display(net_benefit / total_cost, SIX_PLACES) if total_cost else None,
            "monthly_net_benefit_brl": _display(monthly_net_numerator / 60),
            "break_even_months": break_even,
        }


def scenarios():
    """Return the two buyer profiles and five adverse/boundary scenarios."""
    bank = {
        "volume_monthly": 300,
        "initial_costs_brl": {"implementation": 1000, "integration": 800, "training": 400},
        "monthly_costs_brl": {"infrastructure": 20, "maintenance": 50, "supervision": 100, "support": 50},
    }
    law_firm = {
        "volume_monthly": 100,
        "initial_costs_brl": {"implementation": 400, "integration": 200, "training": 200},
        "monthly_costs_brl": {"infrastructure": 10, "maintenance": 20, "supervision": 30, "support": 20},
    }
    sensitivity = (
        ("conservative", "0.40", "0.25"),
        ("base", "0.75", "0.60"),
        ("optimistic", "0.95", "0.80"),
    )
    result = [
        simulate(f"{profile}_{case}", adoption=adoption, conversion=conversion, **inputs)
        for profile, inputs in (("bank", bank), ("law_firm", law_firm))
        for case, adoption, conversion in sensitivity
    ]
    base = dict(bank, adoption="0.75", conversion="0.60")
    adverse = {
        "zero_volume": {"volume_monthly": 0},
        "zero_adoption": {"adoption": 0},
        "negative_gain": {"assisted_analyst_minutes": 16},
        "high_cost": {"monthly_costs_brl": dict(bank["monthly_costs_brl"], maintenance=5000)},
        "zero_cost": {
            "initial_costs_brl": dict.fromkeys(INITIAL_COSTS, 0),
            "monthly_costs_brl": dict.fromkeys(MONTHLY_COSTS, 0),
        },
    }
    result.extend(simulate(case, **(base | overrides)) for case, overrides in adverse.items())
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    results = scenarios()
    parser.add_argument("--scenario", choices=[result["id"] for result in results])
    args = parser.parse_args()
    if args.scenario:
        results = [result for result in results if result["id"] == args.scenario]
    print(json.dumps(results, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
