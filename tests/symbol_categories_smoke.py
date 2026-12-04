"""Exercise category mappings and their effect on new and historical events in an isolated stack."""
import sys
import subprocess
from datetime import datetime, timezone, timedelta
from http_smoke import Browser, setting


def verify(base, project):
    api = Browser(base)
    api.login(setting("ADMIN_USER", "admin"), setting("ADMIN_PASSWORD"))
    mappings = "/settings/category"
    resolve = lambda name: api.request(mappings + "/resolve?symbol=" + name)
    original = api.request(mappings)
    assert original == sorted(original, key=lambda r: (r["priority"], r["id"]))
    assert set(api.request(mappings + "/options")) == {"Forex", "Indices", "Metals"}
    categories = {r["pattern"]: r["category"] for r in original}
    assert categories == {"XAU*": "Metals", "XAG*": "Metals", "*JPY": "Forex", "BTC*": None}
    gold = resolve("xauusd.b")
    assert (gold["category"], gold["pattern"]) == ("Metals", "XAU*")
    assert resolve("USDJPY")["category"] == "Forex"
    direct = resolve("eurusd")
    assert (direct["category"], direct["mappingId"]) == ("Forex", None)
    assert resolve("BTCUSD")["category"] is None
    assert all(r["updatedAt"] for r in original)
    live = api.request(mappings + "?mode=live")
    assert api.request(mappings + "/options?mode=live") == []
    assert all(r["category"] is None for r in live)
    assert {r["id"] for r in live}.isdisjoint(r["id"] for r in original)
    draft = dict(pattern=" QA* ", category=" metals ", priority=0)
    for invalid in [-1, 100001, 4294967296]:
        api.request(mappings, "POST", dict(draft, priority=invalid), expected=400)
    for invalid in ["FX_JPY", "CRYPTO", "arbitrary"]:
        api.request(mappings, "POST", dict(draft, category=invalid), expected=400)
    api.request(mappings + "?mode=live", "POST", draft, expected=400)
    api.request(mappings, "POST", draft)
    api.request(mappings, "POST", dict(draft, pattern="*beta", category="Indices"))
    winner = resolve("qaBeta")
    assert (winner["category"], winner["pattern"], winner["priority"]) == ("Metals", "QA*", 0)
    assert api.request(mappings + "/resolve?mode=live&symbol=qaBeta")["mappingId"] is None
    source = api.request("/admin/sources", "POST", dict(name="Mapping regression", platform="MT5"))["id"]
    schema = next(r for r in api.request("/rules/schemas") if r["type"] == 3)
    params = {f["key"]: f["default"] for f in schema["fields"]}
    params.update(minOrderCount=2, aggregation="category", totalLotsThreshold=2)
    rule = dict(name="Mapping bucket regression", type=3, params=params, dataSourceId=source,
                priority="high", enabled=True, **schema["throttle"])
    rid = api.request("/rules", "POST", rule)["id"]
    now = datetime.now(timezone.utc)
    def trade(n, symbol, path):
        event = dict(eventId=f"mapped-{n}", kind="open", side="buy", lots=1, login="4321",
                     symbol=symbol, symbolPath=path, timeUtc=(now+timedelta(seconds=n)).isoformat())
        return api.request(f"/sources/{source}/events", "POST", [event])["alerts"]
    assert trade(1, "qaAlpha", r"Energy\Primary.prod\qaAlpha") == 0
    for path in ["Energy", r"Energy\Primary.prod"]:
        assert path in api.request(mappings + "/options")
        assert path not in api.request(mappings + "/options?mode=live")
    url = f"{mappings}/{winner['mappingId']}?revision=1"
    api.request(url, "PUT", dict(draft, category="FX_JPY"), expected=400)
    api.request(url, "PUT", dict(draft, category="Forex"))
    api.request(url, "PUT", draft, expected=409)
    assert trade(2, "qaBeta", r"Metals.prod\qaBeta") == 1
    recent = api.request(f"/alerts?source={source}")["rows"][0]
    assert api.request(f"/alerts/{recent['id']}")["dimension"] == "4321|Forex|1"
    api.request(f"{mappings}/{winner['mappingId']}?revision=2", "DELETE")
    other = resolve("qaBeta")
    assert other["category"] == "Indices"
    api.request(f"{mappings}/{other['mappingId']}?revision=1", "DELETE")
    assert resolve("qaBeta")["mappingId"] is None
    assert resolve("qaBeta")["category"] == "Metals.prod"
    assert trade(3, "untagged", r"Energy\Primary.prod\untagged") == 1
    hits = api.request(f"/alerts?source={source}")["rows"]
    assert any(api.request(f"/alerts/{a['id']}")["dimension"] == r"4321|Energy\Primary.prod|1" for a in hits)
    api.request(f"/rules/{rid}?revision=1", "DELETE")
    # The legacy *JPY mask becomes ambiguous when two matched symbols belong to different paths.
    trade(4, "EURJPY", r"Other\New\ForexCross\EURJPY")
    assert next(r for r in api.request(mappings) if r["pattern"] == "*JPY")["category"] is None
    assert resolve("USDJPY")["mappingId"] is None
    assert resolve("USDJPY")["category"] == "Forex"
    # If an explicitly chosen folder disappears, its mapping must not be reassigned by inference.
    api.request(mappings, "POST", dict(draft, pattern="EURUSD", category=r"Energy\Primary.prod"))
    saved = resolve("EURUSD")
    assert saved["category"] == r"Energy\Primary.prod"
    api.request(f"/admin/sources/{source}", "PUT", dict(name="Mapping regression", active=False, revision=1))
    retired = next(r for r in api.request(mappings) if r["id"] == saved["mappingId"])
    assert retired["category"] is None
    assert resolve("EURUSD")["category"] == "Forex"
    api.request(f"{mappings}/{retired['id']}?revision={retired['revision']}", "DELETE")
    # Only the disposable stack supplied by verify.py may be restarted or have its defaults cleared.
    for row in live:
        api.request(f"{mappings}/{row['id']}?mode=live&revision={row['revision']}", "DELETE")
    compose = ["docker", "compose", "--env-file", "/dev/null", "--project-name", project]
    subprocess.run(compose + ["restart", "api"], check=True, stdout=subprocess.DEVNULL)
    subprocess.run(compose + ["up", "-d", "--no-deps", "--wait", "api"], check=True, stdout=subprocess.DEVNULL)
    assert api.request(mappings + "?mode=live") == []
    assert api.request(mappings) == original
    print("Passed: catalog paths, legacy mappings, allowed values, revisions, mode isolation and engine regrouping after edit/delete")


if __name__ == "__main__":
    import re
    base, project = sys.argv[1:]
    if not re.fullmatch(r"lex-test-[0-9a-f]{12}", project):
        raise ValueError("Disposable verification stack required")
    port = subprocess.check_output(["docker", "port", project + "-web-1", "8080/tcp"], text=True).strip()
    if base != "http://" + port:
        raise ValueError("Target is not the disposable verification gateway")
    verify(base, project)
