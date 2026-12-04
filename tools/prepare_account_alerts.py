"""Freeze each account's independently captured alert panel with only its display fields."""
import argparse
import json
from pathlib import Path
from prepare_scopes import write_records


def records(path):
    fields = {
        "id": "id", "ruleType": "ruleType", "ruleTypeName": "ruleTypeName",
        "symbol": "symbol", "valueText": "valueText", "triggerTimeUtc": "occurredAt",
        "serverTime": "serverTime", "tzLabel": "serverZone", "status": "status",
    }
    for endpoint, detail in json.loads(path.read_text()).items():
        if not endpoint.startswith("/api/account/") or "recentAlerts" not in detail:
            continue
        account = detail["account"]
        if account["dataSourceId"] == 1:
            continue
        alerts = [{new: row.get(old) for old, new in fields.items()} for row in detail["recentAlerts"]]
        yield dict(source=account["dataSourceId"], login=str(account["login"]),
                   pending=detail["pendingAlerts"], rows=alerts)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("capture", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    write_records(args.output, records(args.capture))
