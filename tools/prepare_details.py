"""Freeze successful drill-down responses, retaining the request dimensions of each observation."""

import argparse
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from prepare_scopes import write_records

REPORTS = {
    "hub-abadmin": (
        "stp-rules",
        "ab-events",
        "ab-daily",
        "ab-recon",
        "ab-snapshots",
        "ab-snapshot-positions",
    ),
    "hub-nop": ("nop-detail", "nop-history", "lp-accounts", "lp-map-status"),
    "hub-country": ("value-by-country", "country-daily", "country-symbol-pnl"),
    "hub-sympnl": ("symbol-pnl",),
    "hub-clients": ("client-leaderboard", "client-leaderboard-export"),
    "hub-recent": ("recent-pnl",),
    "hub-eodpos": ("eod-positions",),
    "hub-daily": ("daily",),
    "hub-symrisk": ("symbol-risk", "ab-pnl-history", "server-pnl-history"),
    "hub-account": ("client-risk", "client-alerts", "client-ab-snapshots"),
}
DATASET = {
    section: dataset for dataset, sections in REPORTS.items() for section in sections
}


def records(reference):
    captured = {}
    for filename in (
        "browser-api.json",
        "serving-cases.json",
        "query-cases.json",
        "live-audit/api.json",
        "client-risk-contracts.json",
    ):
        for endpoint, response in json.loads(
            (reference / filename).read_text()
        ).items():
            url = urlsplit(endpoint)
            section = url.path.removeprefix("/api/serving/")
            if section not in DATASET:
                continue
            if (
                isinstance(response, dict)
                and "body" in response
                and "status" in response
            ):
                if response["status"] != 200:
                    continue
                response = response["body"]
                if isinstance(response, str):
                    response = json.loads(response)
            if (
                not isinstance(response, (list, dict))
                or isinstance(response, dict)
                and response.get("error")
            ):
                continue
            query = {k: ",".join(v) for k, v in sorted(parse_qs(url.query).items())}
            subject = (
                query.get("logins") or query.get("core") or query.get("server") or ""
            )
            captured[(section, tuple(query.items()))] = dict(
                dataset=DATASET[section],
                section=section,
                query=query,
                subject=subject,
                data=response,
            )
    yield from captured.values()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    write_records(args.output, records(args.source))
