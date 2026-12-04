"""Reconcile the local Live API with read-only, consistent snapshots of both configured sources."""

import argparse
import json
import os
import re
import subprocess
import time
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit, urlencode
from zoneinfo import ZoneInfo

from http_smoke import Browser

ROOT = Path(__file__).resolve().parents[1]


def output(command, **kwargs):
    return subprocess.check_output(command, cwd=ROOT, text=True, **kwargs).strip()


class SourceDatabase:
    def __init__(self, config, prefix, container):
        url = urlsplit(config[prefix + "_JDBC_URL"].removeprefix("jdbc:"))
        db_prefix = prefix if prefix.endswith("SNAPSHOT") else prefix + "_DB"
        self.reconnects = 0
        self.session_sql = (
            "SET SESSION time_zone='+00:00';\n" if prefix == "LEX_VTS" else ""
        )
        self.environment = dict(os.environ, MYSQL_PWD=config[db_prefix + "_PASSWORD"])
        self.command = [
            "docker",
            "exec",
            "-i",
            "-e",
            "MYSQL_PWD",
            container,
            "mysql",
            "--batch",
            "--skip-column-names",
            "--connect-timeout=15",
            "--protocol=TCP",
            "--host",
            url.hostname,
            "--port",
            str(url.port or 3306),
            "--user",
            config[db_prefix + "_USER"],
            "--database",
            url.path[1:],
        ]

    def read(self, sql):
        statement = (
            self.session_sql
            + "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;\n"
            + sql
            + ";\nCOMMIT;"
        )
        for attempt in range(3):
            result = subprocess.run(
                self.command,
                input=statement,
                env=self.environment,
                capture_output=True,
                text=True,
                timeout=100,
            )
            if not result.returncode:
                return [line.split("\t") for line in result.stdout.splitlines()]
            match = re.search(r"ERROR (\d+)", result.stderr)
            code = match[1] if match else "unknown"
            if (
                code not in {"2002", "2003", "2006", "2012", "2013", "2026"}
                or attempt == 2
            ):
                raise RuntimeError(
                    f"Read-only source query failed with MySQL error {code}"
                )
            self.reconnects += 1
            time.sleep(1 + attempt)


def canonical_time(raw, zone):
    # Java omits trailing zeroes; Python 3.9 expects exactly three or six fractional digits.
    value = re.sub(
        r"(?<=\d)\.(\d{1,9})", lambda match: "." + match[1][:6].ljust(6, "0"), raw
    )
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=zone)
    return parsed.astimezone(timezone.utc)


def reconcile(api, name, counts, latest, zone):
    date_field = "dealTime" if name == "mt5" else "timeUtc"
    for kind, expected in counts.items():
        page = api.request(f"/{name}/{kind}?mode=live&size=1")
        assert page["total"] == expected, (
            f"{name}/{kind} count differs (SQL {expected}, API {page['total']})"
        )
        if kind == "deals" and latest:
            row = page["rows"][0]
            ticket, symbol, lots, business_time = latest
            assert str(row["ticket"]) == ticket, f"{name} latest ticket differs"
            assert row["symbol"] == symbol and Decimal(str(row["lots"])) == Decimal(
                lots
            ), f"{name} latest execution differs"
            assert canonical_time(row[date_field], zone) == canonical_time(
                business_time, zone
            ), f"{name} latest time differs"
    return {
        "matchedCounts": counts,
        "latestDealUtc": canonical_time(latest[3], zone).isoformat()
        if latest
        else None,
    }


def reconcile_samples(api, platform, accounts, positions):
    checks = []
    if accounts:
        login, balance, margin = accounts[0]
        account = api.request(
            f"/{platform}/accounts?mode=live&size=1&login={int(login)}"
        )["rows"][0]
        assert account["login"] == login, f"{platform} sample account differs"
        for key, reference in (("balance", balance), ("margin", margin)):
            assert abs(Decimal(str(account[key])) - Decimal(reference)) <= Decimal(
                "0.00000001"
            ), f"{platform} {key} differs"
        checks.extend(["account.balance", "account.margin"])
    if positions:
        login, ticket, symbol, side, lots = positions[0]
        query = urlencode(dict(mode="live", login=login, symbol=symbol, size=1))
        position = api.request(f"/{platform}/positions?" + query)["rows"][0]
        assert str(position["positionId"]) == ticket and position["side"] == side, (
            f"{platform} position identity or direction differs"
        )
        assert Decimal(str(position["lots"])) == Decimal(lots), (
            f"{platform} position quantity differs"
        )
        checks.extend(["position.ticket", "position.side", "position.lots"])
    return checks


def reconcile_closed_pnl(api, platform, reference):
    if not reference:
        return None
    day, symbol, currency, count, net = reference[0]
    query = urlencode(
        dict(mode="live", symbol=symbol, **{"from": day, "to": day, "size": "200"})
    )
    page = api.request(f"/{platform}/company-pnl?" + query)
    row = next(
        item
        for item in page["rows"]
        if item["symbol"] == symbol and item["currency"] == currency
    )
    assert int(row["deals"]) == int(count), (
        f"{platform} dated closed execution count differs"
    )
    assert abs(Decimal(str(row["companyClosedPnl"])) + Decimal(net)) <= Decimal(
        "0.000001"
    ), f"{platform} dated company P&L differs"
    if platform == "vts":
        assert page["feed"]["collectedAt"] and page["feed"]["latestTradeAt"]
    return {"tradingDate": day, "closedExecutionsInSample": int(count)}


def verify_margin_monitor(api, config, service):
    if not config.get("LEX_VTS_URL"):
        return None
    rows = []
    page = 1
    while True:
        part = api.request(f"/sources/102/snapshot?mode=live&size=200&page={page}")
        rows.extend(part["rows"])
        if len(rows) >= part["total"]:
            break
        page += 1
    counts = {}
    for endpoint, kind, key in [
        ("crossHighAccount", "cross-margin", "login"),
        ("isolatedHighBagOrder", "isolated-margin", "positionId"),
    ]:
        # The collector's network namespace resolves the same deployment-specific source URL.
        request_script = """
        if [ -n "$LEX_VTS_TOKEN" ]; then
          printf 'Authorization: Bearer %s\n' "$LEX_VTS_TOKEN" | curl -fsS --max-time 20 -H @- "${LEX_VTS_URL%/}/listenerFeign/highRisk/$1"
        else
          curl -fsS --max-time 20 "${LEX_VTS_URL%/}/listenerFeign/highRisk/$1"
        fi
        """
        response = json.loads(
            output(
                [
                    "docker",
                    "exec",
                    service,
                    "sh",
                    "-c",
                    request_script,
                    "probe",
                    endpoint,
                ]
            ),
            parse_float=Decimal,
        )
        assert response["success"] and isinstance(response["data"], dict), (
            "VTS margin monitor unavailable"
        )
        stored = {
            str(r["data"][key]): Decimal(str(r["data"]["marginLevel"]))
            for r in rows
            if r["kind"] == kind
        }
        assert response["data"] == stored, f"VTS {kind} list differs"
        counts[kind] = len(stored)
    return counts


def verify_products(api, source, records):
    directory = api.request(f"/reports/products/{source}/directory?mode=live")
    assert directory["origin"] == "catalog"
    def decimal(value):
        return None if value is None or value == "NULL" else Decimal(str(value))
    expected = sorted((symbol, bytes.fromhex(path).decode() if path != "NULL" else None,
                       decimal(digits), decimal(contract), None if currency == "NULL" else currency)
                      for symbol, path, digits, contract, currency in records)
    actual = sorted((r["symbol"], r["path"], decimal(r["digits"]), decimal(r["contractSize"]),
                     r["currencyProfit"]) for r in directory["products"])
    assert actual == expected, f"Source {source} product details differ"
    return len(expected)


def verify():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", type=Path, default=ROOT / "data/live.env")
    args = parser.parse_args()
    compose = [
        "docker",
        "compose",
        "--env-file",
        str(ROOT / "data/risk-demo.env"),
        "--env-file",
        str(args.env_file),
    ]
    container = output(compose + ["ps", "-q", "db"])
    service = output(compose + ["ps", "-q", "api"])
    entries = json.loads(output(["docker", "inspect", service]))[0]["Config"]["Env"]
    config = dict(entry.split("=", 1) for entry in entries)
    address = output(compose + ["port", "web", "8080"])
    api = Browser("http://" + address)
    api.login(
        os.getenv("LEX_ACCEPTANCE_USER", config["LEX_ADMIN_USER"]),
        os.getenv("LEX_ACCEPTANCE_PASSWORD", config["LEX_ADMIN_PASSWORD"]),
    )
    mt5 = SourceDatabase(config, "LEX_MT5_SNAPSHOT", container)
    tables = [
        row[0]
        for row in mt5.read(
            "SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name LIKE 'mt5_deals_%'"
        )
        if re.fullmatch(r"mt5_deals_[0-9]{4}", row[0])
    ]
    if not tables:
        raise RuntimeError("No deal partitions in MT5 source")
    total = " + ".join(f"(SELECT COUNT(*) FROM {table})" for table in tables)
    newest = " UNION ALL ".join(
        f"(SELECT Deal,Symbol,VolumeExt,TimeMsc FROM {table} ORDER BY TimeMsc DESC,Deal DESC LIMIT 1)"
        for table in tables
    )
    rows = mt5.read(f"""
        SELECT (SELECT COUNT(*) FROM mt5_accounts),(SELECT COUNT(*) FROM mt5_positions),
               (SELECT COUNT(*) FROM mt5_orders),{total};
        SELECT Deal,Symbol,VolumeExt/100000000,TimeMsc FROM ({newest}) d ORDER BY TimeMsc DESC,Deal DESC LIMIT 1
        """)
    mt5_zone = ZoneInfo(config["LEX_MT5_SERVER_ZONE"])
    result = {
        "mt5": reconcile(
            api,
            "mt5",
            dict(zip(("accounts", "positions", "orders", "deals"), map(int, rows[0]))),
            next(iter(rows[1:]), None),
            mt5_zone,
        )
    }
    accounts = mt5.read(
        "SELECT Login,Balance,Margin FROM mt5_accounts ORDER BY Login LIMIT 1"
    )
    positions = mt5.read(
        "SELECT Login,Position,Symbol,IF(Action=0,'buy','sell'),VolumeExt/100000000 FROM mt5_positions ORDER BY TimeUpdateMsc DESC,Position DESC LIMIT 1"
    )
    result["mt5"]["matchedSampleFields"] = reconcile_samples(
        api, "mt5", accounts, positions
    )
    # Group raw closing legs on the most recent execution date using broker wall time.
    day = (
        canonical_time(result["mt5"]["latestDealUtc"], timezone.utc)
        .astimezone(mt5_zone)
        .date()
        .isoformat()
        if result["mt5"]["latestDealUtc"]
        else None
    )
    if day:
        legs = " UNION ALL ".join(
            f"SELECT Login,Symbol,Profit,Commission,Storage,Fee FROM {table} WHERE TimeMsc>='{day}' AND TimeMsc<DATE_ADD('{day}',INTERVAL 1 DAY) AND Action IN (0,1) AND Entry IN (1,2,3)"
            for table in tables
        )
        reference = mt5.read(
            f"SELECT '{day}',d.Symbol,g.Currency,COUNT(*),SUM(d.Profit+d.Commission+d.Storage+d.Fee) FROM ({legs}) d JOIN mt5_users u ON u.Login=d.Login JOIN mt5_groups g ON g.`Group`=u.`Group` GROUP BY d.Symbol,g.Currency ORDER BY COUNT(*) DESC,d.Symbol,g.Currency LIMIT 1"
        )
        result["mt5"]["matchedClosedPnl"] = reconcile_closed_pnl(api, "mt5", reference)
    vts = SourceDatabase(config, "LEX_VTS", container)
    # Compare to the stored history window exposed by the API, and check the newest source trade independently.
    oldest = api.request("/vts/deals?mode=live&size=1")["total"]
    start = None
    if oldest:
        record = api.request(f"/vts/deals?mode=live&size=1&page={oldest}")["rows"][0]
        start = canonical_time(record["timeUtc"], timezone.utc).strftime(
            "%Y-%m-%d %H:%M:%S.%f"
        )
    valid_accounts = "SELECT a.id FROM trade_account a JOIN trade_account_group g ON g.id=a.account_group_id WHERE a.is_deleted=0"
    eligible = f"trade_account_id IN ({valid_accounts})"
    since = f" AND create_time >= '{start}'" if start else ""
    rows = vts.read(f"""
        SELECT (SELECT COUNT(*) FROM ({valid_accounts}) accounts),
               (SELECT COUNT(*) FROM trade_bag_order WHERE status='10' AND {eligible}),
               (SELECT COUNT(*) FROM trade_records WHERE {eligible}{since});
        SELECT COUNT(*) FROM trade_records WHERE {eligible};
        SELECT id,symbol,trading_volume,create_time FROM trade_records WHERE {eligible} ORDER BY create_time DESC,CAST(id AS CHAR) DESC LIMIT 1
        """)
    result["vts"] = reconcile(
        api,
        "vts",
        dict(zip(("accounts", "positions", "deals"), map(int, rows[0]))),
        next(iter(rows[2:]), None),
        timezone.utc,
    )
    result["vts"]["eligibleSourceDealsAllTime"] = int(rows[1][0])
    result["vts"]["comparedHistoryFromUtc"] = start
    accounts = vts.read(
        f"SELECT id,money,margin FROM trade_account WHERE id IN ({valid_accounts}) ORDER BY id LIMIT 1"
    )
    positions = vts.read(
        f"SELECT trade_account_id,id,symbol,IF(buy_sell='10','buy','sell'),order_volume FROM trade_bag_order WHERE status='10' AND {eligible} ORDER BY CAST(id AS CHAR) LIMIT 1"
    )
    result["vts"]["matchedSampleFields"] = reconcile_samples(
        api, "vts", accounts, positions
    )
    last_close = vts.read(
        f"SELECT DATE(MAX(create_time)) FROM trade_records WHERE in_out='20' AND {eligible}"
    )[0][0]
    if last_close != "NULL":
        day = datetime.fromisoformat(last_close).date().isoformat()
        reference = vts.read(
            f"SELECT '{day}',r.symbol,a.currency_unit,COUNT(*),SUM(COALESCE(r.profit,0)+COALESCE(r.handling_fees,0)+COALESCE(r.interest_fees,0)) FROM trade_records r JOIN trade_account a ON r.trade_account_id=a.id WHERE r.in_out='20' AND r.create_time>='{day}' AND r.create_time<DATE_ADD('{day}',INTERVAL 1 DAY) AND r.{eligible} GROUP BY r.symbol,a.currency_unit ORDER BY COUNT(*) DESC,r.symbol,a.currency_unit LIMIT 1"
        )
        result["vts"]["matchedClosedPnl"] = reconcile_closed_pnl(api, "vts", reference)
    for source in api.request("/sources?mode=live"):
        if source["id"] not in (102, 103):
            continue
        assert (
            source["configured"] and source["lastSuccessAt"] and not source["lastError"]
        ), "Live source unhealthy"
        name = "mt5" if source["id"] == 103 else "vts"
        result[name]["lastCollectionUtc"] = source["lastSuccessAt"]
        result[name]["sourceAsOfUtc"] = source["sourceAsOf"]
        if name == "vts" and result[name]["latestDealUtc"]:
            assert canonical_time(source["sourceAsOf"], timezone.utc) == canonical_time(
                result[name]["latestDealUtc"], timezone.utc
            ), "VTS collector watermark differs"
    result["mt5"]["transportReconnects"] = mt5.reconnects
    result["vts"]["transportReconnects"] = vts.reconnects
    result["vts"]["matchedMarginRiskEntries"] = verify_margin_monitor(
        api, config, service
    )
    rules = api.request("/rules?mode=live")
    alerts = api.request("/alerts?mode=live&size=1")
    result["liveRisk"] = {
        "configuredRules": len(rules),
        "enabledRules": sum(bool(r["enabled"]) for r in rules),
        "alerts": alerts["total"],
    }
    from live_extensions import verify as verify_extensions

    result["mt5"]["matchedProducts"] = verify_products(api, 103, mt5.read(
        "SELECT Symbol,HEX(Path),Digits,ContractSize,CurrencyProfit FROM mt5_symbols"))
    result["vts"]["matchedProducts"] = verify_products(api, 102, vts.read("""
        WITH RECURSIVE paths AS (
            SELECT g.id, CAST(g.group_name AS CHAR(1000)) AS path FROM trade_symbol_group g
            WHERE NOT EXISTS (SELECT 1 FROM trade_symbol_group parent WHERE parent.id=g.parent_id)
            UNION ALL
            SELECT child.id, CONCAT(paths.path,CHAR(92),child.group_name)
            FROM trade_symbol_group child JOIN paths ON paths.id=child.parent_id
        )
        SELECT s.symbol,HEX(CONCAT_WS(CHAR(92),NULLIF(paths.path,''),s.symbol)),
               s.symbol_decimal,c.contract_size,c.profit_currency
        FROM trade_symbols s LEFT JOIN paths ON paths.id=s.symbol_group_id
        LEFT JOIN trade_symbol_conf c ON c.id=s.symbol_conf_id WHERE s.is_deleted=0"""))
    result["extendedReports"] = verify_extensions(
        api, mt5, vts, tables, config["LEX_MT5_SERVER_ZONE"]
    )
    result["checkedAtUtc"] = datetime.now(timezone.utc).isoformat()
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    verify()
