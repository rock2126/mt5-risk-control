"""Read back deployed templates and compare the new Live reports with their source ledgers."""

from collections import Counter
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo


def verify(api, mt5, vts, tables, zone):
    templates = api.request("/rules?mode=demo")
    live = api.request("/rules?mode=live")
    matched = {}
    fields = (
        "name",
        "type",
        "priority",
        "scopeGroups",
        "scopeSymbols",
        "scopeLogins",
        "scopeCurrencies",
        "reportIntervalSec",
        "maxRemindCount",
        "resetOnValueChange",
    )
    for source in (102, 103):
        missing = api.request(f"/rules/source-requirements?mode=live&source={source}")
        by_name = {r["name"]: r for r in live if r["dataSourceId"] == source}
        for t in templates:
            if t["type"] == 79 and source == 102:
                assert t["name"] not in by_name
                continue
            rule = by_name[t["name"]]
            assert all(rule[k] == t[k] for k in fields)
            assert all(rule["params"][k] == v for k, v in t["params"].items())
            assert rule["enabled"] == (t["enabled"] and str(t["type"]) not in missing)
        matched[str(source)] = {
            "matched": len(by_name),
            "enabled": sum(r["enabled"] for r in by_name.values()),
        }

    def count(endpoint, db, sql):
        n = int(db.read(sql)[0][0])
        assert api.request(endpoint + "?mode=live&size=1")["total"] == n
        return n

    allocations = count(
        "/vts/ledger/allocation",
        vts,
        "SELECT COUNT(*) FROM trade_hedge_lot l JOIN trade_records r ON r.id=l.fill_id",
    )
    hedges = count(
        "/vts/ledger/hedges",
        vts,
        "SELECT COUNT(*) FROM trade_hedge_leg l JOIN trade_records r ON r.id=l.fill_id",
    )
    close_allocations = count(
        "/vts/ledger/close-allocations",
        vts,
        "SELECT COUNT(*) FROM trade_hedge_allocation a JOIN trade_hedge_lot l ON l.fill_id=a.lot_id JOIN trade_records r ON r.id=a.close_fill_id",
    )
    reconciliation = count(
        "/vts/ledger/reconciliation",
        vts,
        "SELECT COUNT(*) FROM trade_hedge_lot l JOIN trade_records r ON r.id=l.fill_id WHERE l.source_code IS NOT NULL",
    )
    demo_routing = api.request("/routing-rules?mode=demo")
    live_routing = api.request("/routing-rules?mode=live")
    import json

    assert sorted(
        json.dumps(x["rule"], sort_keys=True) for x in demo_routing
    ) == sorted(json.dumps(x["rule"], sort_keys=True) for x in live_routing)
    eod = {}
    for platform, zone_name, path in (
        ("mt5", str(zone), "/mt5/eod"),
        ("vts", "UTC", "/vts/ledger/eod"),
    ):
        day = datetime.now(ZoneInfo(zone_name)).date() - timedelta(days=1)
        end = day + timedelta(days=1)
        # Build expected balances independently in Python using integer native units / Decimal.
        from decimal import Decimal

        balances = Counter()
        if platform == "mt5":
            rows = mt5.read(
                "SELECT Login,Position,Symbol,Action,VolumeExt FROM mt5_positions WHERE Action IN (0,1); "
                + " UNION ALL ".join(
                    f"SELECT Login,PositionID,Symbol,1-Action,VolumeExt FROM {tab} WHERE Action IN (0,1) AND PositionID>0 AND TimeMsc>='{end}'"
                    for tab in tables
                )
            )
            divisor = Decimal(100000000)
        else:
            joins = " JOIN trade_account a ON a.id=t.trade_account_id AND a.is_deleted=0 JOIN trade_account_group g ON g.id=a.account_group_id "
            rows = vts.read(
                "SELECT t.trade_account_id,t.id,t.symbol,t.buy_sell<>'10',t.order_volume FROM trade_bag_order t"
                + joins
                + " WHERE t.status='10'; SELECT t.trade_account_id,t.bag_order_id,t.symbol,t.buy_sell='10',t.trading_volume FROM trade_records t"
                + joins
                + f" WHERE t.in_out IN ('10','20') AND t.create_time>='{end}'"
            )
            divisor = 1
        for login, pos, symbol, side, lots in rows:
            balances[login, pos, symbol] += (
                (1 if side == "0" else -1) * Decimal(lots) / divisor
            )
        expected = {k: v for k, v in balances.items() if v}
        page = 1
        found = {}
        while True:
            result = api.request(f"{path}?mode=live&to={day}&size=200&page={page}")
            for r in result["rows"]:
                assert str(r["tradingDay"]) == str(day)
                found[str(r["login"]), str(r["positionId"]), r["symbol"]] = (
                    1 if r["side"] == "buy" else -1
                ) * Decimal(str(r["lots"]))
            if page * 200 >= result["total"]:
                break
            page += 1
        assert expected == found, f"{platform} end-of-day ledger differs"
        eod[platform] = {
            "day": str(day),
            "matchedPositions": len(found),
            "zone": zone_name,
        }
    return dict(
        markout=sampled_markout(api, mt5, tables, zone),
        templates=matched,
        matchedRoutingRules=len(live_routing),
        vtsCloseAllocations=close_allocations,
        vtsReconciliationLots=reconciliation,
        vtsOpeningAllocations=allocations,
        vtsHedgeLegs=hedges,
        eod=eod,
        vtsDailyStatements=verify_daily_statements(api, vts),
    )


def verify_daily_statements(api, vts):
    """Compare JSON and CSV to every posting in the latest 31 archive days."""
    from datetime import date

    reports = (
        (
            "daily-balances",
            "operation_user_daymoney",
            "day_str",
            "d.day_str,d.trade_account_id,d.money FROM operation_user_daymoney d",
            ("tradingDay", "login", "recordedBalance"),
        ),
        (
            "overnight-fees",
            "trade_inventory_fee_settlement",
            "settlement_date",
            "f.settlement_date,f.bag_order_id,p.trade_account_id,p.symbol,f.currency,f.native_fees,f.usd_fees "
            "FROM trade_inventory_fee_settlement f LEFT JOIN trade_bag_order p ON p.id=f.bag_order_id",
            (
                "tradingDay",
                "positionId",
                "login",
                "symbol",
                "currency",
                "nativeFees",
                "usdFees",
            ),
        ),
    )
    receipt = {}
    for kind, table, day, projection, fields in reports:
        endpoint = "/vts/ledger/" + kind
        count, latest = vts.read(f"SELECT COUNT(*),MAX({day}) FROM {table}")[0]
        assert api.request(endpoint + "?mode=live&size=1")["total"] == int(count)
        receipt[kind] = {"sourceRows": int(count), "matchedRows": 0}
        if not int(count):
            continue
        first = date.fromisoformat(latest) - timedelta(days=30)
        query = f"?mode=live&from={first}&to={latest}"
        expected = Counter(
            tuple(None if v == "NULL" else v for v in row)
            for row in vts.read(
                f"SELECT {projection} WHERE {day} BETWEEN '{first}' AND '{latest}'"
            )
        )
        actual = Counter()
        page = 1
        while True:
            result = api.request(endpoint + query + f"&page={page}&size=200")
            actual.update(tuple(row[f] for f in fields) for row in result["rows"])
            if page * 200 >= result["total"]:
                break
            page += 1
        assert expected == actual, f"{kind} JSON differs from source postings"
        header, *rows = api.request(endpoint + "/csv" + query)
        assert tuple(header) == fields
        assert Counter(tuple(v or None for v in row) for row in rows) == expected, (
            f"{kind} CSV differs from source postings"
        )
        receipt[kind].update(
            matchedRows=sum(expected.values()),
            firstMatchedDay=min(row[0] for row in expected),
            latestMatchedDay=latest,
        )
    return receipt


def sampled_markout(api, mt5, tables, zone):
    """Compare the portal's calculation against bid/ask at real MT5 executions."""
    from bisect import bisect_right
    from collections import defaultdict
    from decimal import Decimal

    series = defaultdict(list)
    fills = mt5.read(
        "SELECT * FROM ("
        + " UNION ALL ".join(
            f"SELECT Deal,Login,Symbol,TimeMsc,Action,Price,MarketBid,MarketAsk FROM {t} WHERE Action IN (0,1) AND MarketBid>0 AND MarketAsk>=MarketBid AND VolumeExt>0"
            for t in tables
        )
        + ") inventory ORDER BY TimeMsc DESC,Deal DESC LIMIT 3000"
    )

    def stamp(value):
        return (
            datetime.fromisoformat(value)
            .replace(tzinfo=ZoneInfo(str(zone)))
            .astimezone(timezone.utc)
        )

    for ticket, login, symbol, at, side, price, bid, ask in reversed(fills):
        series[symbol].append(
            (stamp(at), int(ticket), (Decimal(bid) + Decimal(ask)) / 2)
        )
    for ticket, login, symbol, when, side, price, *_ in fills[2:-1]:
        at = stamp(when)
        if at - stamp(fills[-1][3]) < timedelta(seconds=2):
            break
        quotes = series[symbol]
        expected = {}
        for h in (5, 30, 120):
            target = at + timedelta(seconds=h)
            ix = bisect_right(quotes, (target, 10**22, Decimal(0))) - 1
            if ix >= 0 and target - quotes[ix][0] <= timedelta(seconds=1):
                expected[h] = (quotes[ix][2] - Decimal(price)) * (
                    1 if side == "0" else -1
                )
        if expected:
            from urllib.parse import urlencode

            query = urlencode(
                dict(
                    mode="live",
                    login=login,
                    quotes="execution",
                    size=200,
                    **{"from": at.date().isoformat(), "to": at.date().isoformat()},
                )
            )
            endpoint = "/analysis/markout/103?" + query
            page = 1
            while True:
                result = api.request(endpoint + "&page=" + str(page))
                item = next(
                    (r for r in result["rows"] if str(r["ticket"]) == ticket), None
                )
                if item is not None:
                    break
                if page * 200 >= result["total"]:
                    raise AssertionError(
                        "MT5 history has not reached the sampled execution"
                    )
                page += 1
            for h in (5, 30, 120):
                actual = item[f"markout{h}s"]
                if h in expected:
                    assert abs(Decimal(str(actual)) - expected[h]) < Decimal(
                        "0.00000001"
                    )
                else:
                    assert actual is None
            return dict(
                source="MT5 execution-time bid/ask",
                verifiedHorizons=[5, 30, 120],
                coveredHorizons=sorted(expected),
                executionUtc=at.isoformat(),
            )
    raise AssertionError(
        "No execution quote in a markout window in the latest 3000 fills"
    )
