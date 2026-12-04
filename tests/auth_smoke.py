"""Exercise the console user lifecycle in a disposable LEX risk database."""

import secrets
import sys
from urllib.parse import urlencode

from http_smoke import Browser, setting


def run(base):
    admin = Browser(base)
    admin.login(
        setting("ADMIN_USER", "admin"),
        setting("ADMIN_PASSWORD"),
    )
    username = "auth-test-" + secrets.token_hex(5)
    first, second, third = [secrets.token_urlsafe(24) for _ in range(3)]
    viewer = Browser(base)

    def account():
        return next(
            user for user in admin.request("/users") if user["username"] == username
        )

    def set_access(role, enabled):
        user = account()
        admin.request(
            f"/users/{user['id']}/access",
            "PUT",
            dict(role=role, enabled=enabled, revision=user["revision"]),
        )

    def reject_login(password):
        viewer.request(
            "/session/login",
            "POST",
            urlencode(dict(username=username, password=password)).encode(),
            expected=401,
        )

    viewer.request("/dashboard?mode=live", expected=401)
    admin.request(
        "/users", "POST", dict(username=username, password=first, role="VIEWER")
    )
    record = account()
    assert set(record) == {"id", "username", "role", "enabled", "revision"}
    viewer.login(username, first)
    viewer.request("/dashboard?mode=live")
    viewer.request("/users?mode=demo", expected=403)
    viewer.request("/rules?mode=live", "POST", {}, expected=403)
    viewer.request(
        "/session/password",
        "PUT",
        dict(currentPassword=first, newPassword=second),
        csrf=False,
        expected=403,
    )
    viewer.request(
        "/session/password",
        "PUT",
        dict(currentPassword=third, newPassword=second),
        expected=400,
    )
    viewer.request(
        "/session/password", "PUT", dict(currentPassword=first, newPassword=second)
    )
    viewer.request("/session", expected=401)
    reject_login(first)
    viewer.login(username, second)
    admin.request(
        f"/users/{record['id']}/access",
        "PUT",
        dict(role="ADMIN", enabled=True, revision=record["revision"]),
        expected=409,
    )
    set_access("ADMIN", True)
    viewer.request("/session", expected=401)
    viewer.login(username, second)
    viewer.request("/users")
    # Keep a notification connection open while another administrator revokes the account.
    with viewer.http.open(base + "/api/alerts/stream?mode=live", timeout=15) as stream:
        assert b"ready" in stream.readline()
        set_access("ADMIN", False)
        assert b"event:alert" not in stream.read()
    viewer.request("/dashboard?mode=live", expected=401)
    reject_login(second)
    set_access("VIEWER", True)
    viewer.login(username, second)
    user = account()
    admin.request(
        f"/users/{user['id']}/password",
        "PUT",
        dict(password=third, revision=user["revision"]),
    )
    viewer.request("/session", expected=401)
    reject_login(second)
    viewer.login(username, third)
    viewer.request("/session/logout", "POST", expected=200)
    viewer.request("/session", expected=401)
    set_access("VIEWER", False)
    role_key = "AUDITOR_" + secrets.token_hex(4).upper()
    role = dict(key=role_key, label="Audit reviewer", grants=["AUDIT_READ"])
    admin.request("/roles", "POST", dict(role, grants=["RULE_WRITE"]), expected=400)
    admin.request("/roles", "POST", role)
    admin.request("/roles", "POST", role, expected=409)
    set_access(role_key, True)
    viewer.login(username, third)
    viewer.request("/audit")
    viewer.request("/dashboard", expected=403)
    viewer.request("/reports", expected=403)
    viewer.request("/alerts/stream?mode=live", expected=403)
    viewer.request("/roles", expected=403)
    profile = viewer.request("/session/profile")
    viewer.request(
        "/session/profile",
        "PUT",
        dict(profile, displayName="Audit desk", alertSound=True),
    )
    viewer.request("/session/profile", "PUT", profile, expected=409)
    assert viewer.request("/session/profile")["displayName"] == "Audit desk"
    url = "/roles/" + role_key
    admin.request(url + "?revision=1", "DELETE", expected=409)
    admin.request(
        url, "PUT", dict(role, revision=1, grants=["ALERT_READ", "ALERT_WRITE"])
    )
    viewer.request("/audit", expected=401)
    viewer.login(username, third)
    viewer.request("/alerts")
    viewer.request("/alerts/mark-viewed?alertId=9223372036854775807", "POST")
    viewer.request("/audit", expected=403)
    viewer.request("/rules", "POST", {}, expected=403)
    admin.request(url, "PUT", dict(role, revision=1), expected=409)
    set_access("VIEWER", False)
    admin.request(url + "?revision=2", "DELETE")
    assert all(r["key"] != role_key for r in admin.request("/roles"))
    print(
        "Passed: custom role grants, direct API and SSE denial, role revocation, profile edit, optimistic locking"
    )
    print(
        "Passed: login, admin/viewer API permissions, CSRF, password change and reset, disabled accounts, stale updates, session and stream revocation, logout"
    )


if __name__ == "__main__":
    run(sys.argv[1].rstrip("/"))
