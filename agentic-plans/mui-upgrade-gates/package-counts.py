"""Fail closed on incomplete or unexpected packed-consumer Vitest summaries."""
import json
import re
import sys
from pathlib import Path
# +2 per consumer: smoke/dev-warnings.test.tsx (consumer NODE_ENV decides Vanguard's dev warnings).
EXPECTED = {'default-declared': 36, 'default-mui': 36, 'wp-declared': 46, 'wp-mui': 46}

def validate(root):
    counts = {}
    for key, expected in EXPECTED.items():
        path = Path(root)/key/'smoke.log'
        if not path.is_file():
            raise ValueError(f'{key}: missing smoke.log')
        log = re.sub(r'\x1b\[[0-9;]*m', '', path.read_text())
        summaries = re.findall(r'^\s*Tests\s+([^\n]+)', log, re.M)
        if len(summaries) != 1:
            raise ValueError(f'{key}: expected exactly one final Tests summary')
        match = re.fullmatch(r'(\d+) passed \((\d+)\)\s*', summaries[0])
        if not match or int(match[1]) != expected or int(match[2]) != expected:
            raise ValueError(f'{key}: expected {expected} passed ({expected}), got {summaries[0]!r}')
        counts[key] = int(match[1])
    aggregate = sum(counts.values())
    expected_aggregate = sum(EXPECTED.values())
    if aggregate != expected_aggregate:
        raise ValueError(f'aggregate: expected {expected_aggregate}, got {aggregate}')
    return {'consumers': counts, 'aggregate': aggregate, 'expected_aggregate': expected_aggregate}

if __name__ == '__main__':
    result = validate(Path(sys.argv[1]))
    (Path(sys.argv[1])/'runtime-counts.json').write_text(json.dumps(result, indent=2)+'\n')
    print(json.dumps(result))
