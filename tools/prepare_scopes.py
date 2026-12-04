"""Package the captured report views with their original server, group and book selections."""

import argparse
import gzip
import json
import os
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

SECTIONS = {
    "risk": ("hub-risk", "totals-scoped"),
    "risk-history": ("hub-risk", "history-scoped"),
    "currency-exposure": ("hub-currency", "currency-scoped"),
    "daily": ("hub-daily", "daily-scoped"),
}


def rows(report, document):
    if report == "risk":
        return [document["totals"]]
    if report == "risk-history":
        series = document["series"]
        return [
            dict(
                {
                    key: metric["values"][i] if metric.get("values") else None
                    for key, metric in series.items()
                },
                date=date,
                snapshotDay=document["today"],
                settledLp=(document["trend"]["lp"][i] if document["trend"].get("lp") else None),
            )
            for i, date in enumerate(document["dates"])
        ]
    return document if isinstance(document, list) else document["rows"]


def prepare(source, output):
    captures = json.loads(source.read_text())["facts"]

    def scope_id(query):
        return json.dumps(
            [query.get(key, [""])[0] for key in ("server", "groups", "book")],
            separators=(",", ":"),
        )

    baselines = {}
    for endpoint, doc in captures.items():
        url = urlsplit(endpoint)
        if url.path == "/api/serving/risk-history":
            baselines[scope_id(parse_qs(url.query))] = {
                key: metric["base"] for key, metric in doc["series"].items()
            }

    def records():
        seen = set()
        for endpoint, doc in captures.items():
            url = urlsplit(endpoint)
            report = url.path.removeprefix("/api/serving/")
            if report not in SECTIONS:
                continue
            query = parse_qs(url.query)
            scope = {k: query.get(k, [""])[0] for k in ("server", "groups", "book")}
            scope_key = scope_id(query)
            identity = (report, scope_key)
            if identity in seen:
                raise ValueError(f"Duplicate capture for {identity}")
            seen.add(identity)
            dataset, section = SECTIONS[report]
            for row in rows(report, doc):
                record = {
                    "dataset": dataset,
                    "section": section,
                    "row": dict(
                        row,
                        server=scope["server"],
                        group=scope["groups"],
                        scopeBook=scope["book"],
                        scopeKey=scope_key,
                    ),
                }
                if report == "risk":
                    record["row"]["baseline"] = baselines[scope_key]
                    record["row"]["servers"] = doc["servers"]
                yield record
            if report == "risk":
                for row in doc["exposure"]:
                    yield {
                        "dataset": dataset,
                        "section": "exposure-scoped",
                        "row": dict(row, scopeKey=scope_key),
                    }

    write_records(output, records())


def write_records(output, records):
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        try:
            with gzip.GzipFile(filename="", mode="wb", fileobj=tmp, mtime=0) as stream:
                for record in records:
                    stream.write(
                        (
                            json.dumps(
                                record,
                                ensure_ascii=False,
                                separators=(",", ":"),
                                allow_nan=False,
                            )
                            + "\n"
                        ).encode()
                    )
            tmp.flush()
            os.replace(tmp.name, output)
        finally:
            Path(tmp.name).unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    prepare(args.source, args.output)
