"""Independent rational-arithmetic reproduction from committed normalized states.

No network, credentials, or project metric imports. This does not authenticate
the original upstream RPC/API observations.
"""
import csv
import itertools
import json
import sys
from fractions import Fraction
from pathlib import Path

root = Path(__file__).resolve().parent.parent
index = json.loads((root / 'public/audits/index.json').read_text())
entry = next(e for e in index['audits'] if e['audit_id'] == index['default_audit_id'])
date = sys.argv[1] if len(sys.argv) > 1 else entry['audit_date_utc']
source = root / 'data/verified-audits' / date
rows = list(csv.DictReader((source / 'pool-horizon-states.csv').open()))
audit = json.loads((root / 'public/audits' / f'audit-{date}.json').read_text())

for horizon in (30, 60, 120):
    selected = [r for r in rows if int(r['horizon_seconds']) == horizon]
    active = [r for r in selected if r['active_through_horizon'] == 'true']
    observable = [r for r in active if r['board_a_observable'] == 'true']
    graduated = [r for r in selected if r['graduated_at_or_before_horizon'] == 'true']
    assert len(selected) == audit['cohort']['sealed_pools']
    assert len(active) + len(graduated) == len(selected)

    def top(field):
        ordered = sorted(observable, key=lambda r: (-Fraction(r[field]), r['pool_address']))
        return {r['pool_address'] for r in ordered[:20]}

    price, native, reserve = top('A_return'), top('B_return'), top('C_sol')
    ac, ab = len(price & reserve), len(price & native)
    overall = audit['overall'][str(horizon)]
    assert len(active) == overall['B_vs_C']['n']
    assert len(observable) == overall['A_vs_C']['n']
    assert ac == round(overall['A_vs_C']['top20_overlap'] * 20)
    assert ab == round(overall['A_vs_B']['top20_overlap'] * 20)
    counts = {'same': [0, 0], 'cross': [0, 0]}
    for left, right in itertools.combinations(active, 2):
        b = Fraction(left['B_return']) - Fraction(right['B_return'])
        c = Fraction(left['C_sol']) - Fraction(right['C_sol'])
        if b == 0 or c == 0:
            continue  # Tied pairs do not enter the inversion denominator.
        group = 'same' if left['economic_config_signature'] == right['economic_config_signature'] else 'cross'
        counts[group][0] += 1
        counts[group][1] += int(b * c < 0)
    mechanism = audit['mechanism'][str(horizon)]
    for group, prefix in [('same', 'within_config'), ('cross', 'cross_config')]:
        denominator, inversions = counts[group]
        assert denominator == mechanism[prefix + '_pairs']
        assert abs(inversions / denominator - mechanism[prefix + '_inversion_rate']) < 1e-11
    print(json.dumps(dict(date=date, horizon=horizon, selected=len(selected), active=len(active),
                         observable=len(observable), graduated=len(graduated),
                         price_to_reserve_changed=20-ac, native_price_overlap=ab,
                         comparable_pairs_and_inversions=counts)))
print('INDEPENDENT_NORMALIZED_STATE_ARITHMETIC=PASS; original upstream replay not claimed')
