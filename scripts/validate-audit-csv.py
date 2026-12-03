"""Inspect downloaded reference CSV files without changing the reference service."""
import csv
import json
from decimal import Decimal
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'reference/live-audit'
previous = {x['file']: x for x in json.loads((root / 'csv-validation.json').read_text())}
results = []
for path in sorted(root.glob('*.csv')):
    raw = list(csv.reader(path.open(encoding='utf-8-sig')))
    sections = []
    current = None
    if raw and len(raw[0]) == 1:
        for row in raw:
            if not row:
                continue
            if len(row) == 1:
                current = {'title': row[0], 'headers': [], 'dataRows': 0}
                sections.append(current)
            elif current is not None:
                if not current['headers']:
                    current['headers'] = row
                else:
                    current['dataRows'] += 1
    result = previous.get(path.name, {}) | {
        'file': path.name,
        'dataRows': sum(x['dataRows'] for x in sections) if sections else max(0, len(raw) - 1),
        'columns': ' / '.join(str(len(x['headers'])) for x in sections) if sections else len(raw[0]),
        'headers': raw[0],
        'rowWidths': sorted(set(map(len, raw))),
        'note': 'Multi-section CSV; section labels and headers excluded from data row count.' if sections else 'Header excluded from data row count.',
    }
    if sections:
        result['sections'] = sections
    results.append(result)

def rows(name):
    return list(csv.DictReader((root / name).open(encoding='utf-8-sig')))

positions = rows('open-MT5-XAU-no-copy-test.csv')
account_rows = rows('open-MT5-XAU-by-account.csv')
clients = {(x['Server'], x['Account']) for x in rows('clients-all.csv')}
checks = {
    'openFilteredRows207': len(positions) == 207,
    'openFilterMatches': all('XAU' in x['Symbol'] and not any(s in x['Comment'].lower() for s in ['copy', 'test']) for x in positions),
    'openLots127_66': sum(Decimal(x['Lots']) for x in positions) == Decimal('127.66'),
    'accountUsdFloating3925_51': sum(Decimal(x['Floating P&L (USD)']) for x in account_rows) == Decimal('3925.51'),
    'hiddenCommentStillExported': 'Comment' in rows('open-hidden-comment.csv')[0],
    'countryThailandOnly': all(x['Country'] == 'Thailand' for x in rows('country-Thailand.csv')),
}
for board, sign in [('profit', 1), ('loss', -1)]:
    data = rows('clients-' + board + '.csv')
    checks[board + 'Board200'] = len(data) == 200
    checks[board + 'BoardSubset'] = all((x['Server'], x['Account']) in clients for x in data)
    checks[board + 'BoardCompanySign'] = all(Decimal(x['Interval P&L (company)']) * sign > 0 for x in data)

(root / 'csv-validation.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
(root / 'csv-semantic-checks.json').write_text(json.dumps(checks, ensure_ascii=False, indent=2))
print(json.dumps({'files': len(results), 'semanticChecks': checks}, indent=2))
assert all(checks.values()), 'A downloaded CSV does not match the recorded UI evidence.'
