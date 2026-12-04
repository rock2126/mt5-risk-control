"""Check markout signs, timestamp precision, staleness, idempotency and atomic rollback in an isolated ledger."""

import sys
from datetime import datetime, timedelta, timezone
from http_smoke import Browser, setting


def run(base):
    api = Browser(base)
    api.login(setting("ADMIN_USER", "admin"), setting("ADMIN_PASSWORD"))
    # Use a current source watermark so this isolated trade follows earlier ingestion tests.
    at = datetime.now(timezone.utc) - timedelta(minutes=5)
    symbol = "MARKOUT-QA"
    login = "917777"

    def ts(seconds):
        return (at + timedelta(seconds=seconds)).isoformat()

    def tick(second, bid, ask, seq=0):
        return dict(symbol=symbol, at=ts(second), sequence=seq, bid=bid, ask=ask)

    api.request(
        "/sources/102/events?mode=live",
        "POST",
        [
            dict(
                kind="open",
                timeUtc=ts(0),
                eventId="markout-qa",
                login=login,
                symbol=symbol,
                ticket="900",
                side="sell",
                executionSide="sell",
                priceOpen=10,
                lots=1,
            )
        ],
    )
    endpoint = "/admin/quote-history/102?mode=live"
    quotes = dict(
        ticks=[
            tick(5, 8, 10),
            tick(30, 11, 13),
            tick(30, 12, 14, 1),
            tick(118, 19, 21),
            tick(120.01, 99, 101),
        ]
    )
    api.request(endpoint, "POST", quotes)
    assert api.request(endpoint, "POST", quotes) == {"inserted": 0, "duplicates": 5}
    api.request(
        endpoint, "POST", dict(ticks=[tick(120, 19, 21), tick(5, 9, 11)]), expected=409
    )
    url = "/analysis/markout/102"
    row = api.request(url + "?mode=live&login=" + login)["rows"][0]
    assert (
        row["markout5s"] == 1 and row["markout30s"] == -3 and row["markout120s"] is None
    )
    assert len(api.request(url + "/csv?mode=live&login=" + login)) == 2
    api.request(url + "?login=" + login, expected=404)
    print(
        "Passed: signed execution markout, same-microsecond ordering, stale and future quote exclusion, duplicate and conflicting batches"
    )


if __name__ == "__main__":
    run(sys.argv[1])
