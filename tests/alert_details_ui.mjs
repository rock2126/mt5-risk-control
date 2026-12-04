import assert from "node:assert/strict";

export async function verifyAlertDetails(
  page,
  origin,
  capture,
  allowDecisions,
) {
  for (const [mode, product, heading] of [
    ["demo", "HUB", "LP 告警"],
    ["demo", "RG", "触发规则快照"],
    ["live", "RG", "触发规则快照"],
  ]) {
    const path =
      "/api/alerts?status=&product=" + product + "&mode=" + mode + "&size=1";
    const result = await page.request.get(origin + path);
    assert.equal(result.status(), 200);
    const [row] = (await result.json()).rows;
    if (!row && mode === "live") continue; // Portable installations may have no trading feed.
    assert.ok(row);
    const target = "/?mode=" + mode + "#/alerts?status=&alertId=" + row.id;
    await page.goto(origin + target);
    const eye = page.getByRole("button", { name: "详情", exact: true });
    await eye.click();
    const detail = page.getByRole("dialog");
    await detail.getByRole("heading", { name: heading, exact: true }).waitFor();
    if (product === "RG")
      await detail
        .getByRole("heading", { name: "关联交易记录", exact: true })
        .waitFor();
    if (product === "HUB")
      await detail.getByText("Hub 告警 ID", { exact: true }).waitFor();
    await detail.getByText("触发维度", { exact: true }).waitFor();
    assert.ok((await detail.innerText()).includes(row.summary));
    const lookup =
      origin + "/api/alerts?status=&mode=" + mode + "&alertId=" + row.id;
    const readRow = async () =>
      (await (await page.request.get(lookup)).json()).rows[0];
    assert.equal((await readRow()).revision, row.revision);
    await capture(page, "alert-" + mode + "-" + product.toLowerCase());
    if (!allowDecisions || mode !== "demo" || product !== "RG") {
      await detail.locator(".ant-modal-close").click();
      continue;
    }
    for (const [i, [status, caption]] of [
      ["viewed", "标记已读"],
      ["ignored", "忽略"],
      ["handled", "标记已处理"],
    ].entries()) {
      if (i) await eye.click();
      const note = "Isolated UI check " + status;
      await detail.getByRole("textbox", { name: "处理备注" }).fill(note);
      const responsePromise = page.waitForResponse(
        (r) =>
          r.request().method() === "PUT" &&
          new URL(r.url()).pathname === "/api/alerts/" + row.id,
      );
      await detail
        .getByRole("button", {
          name: new RegExp(caption.split("").join("\\s*")),
        })
        .click();
      assert.equal((await responsePromise).status(), 200);
      await detail.waitFor({ state: "hidden" });
      const current = await readRow();
      assert.equal(current.status, status);
      assert.equal(current.note, note);
      assert.equal(current.revision, row.revision + i + 1);
    }
    const before = await readRow();
    for (const [i, [action, status]] of [
      ["忽略", "ignored"],
      ["处理", "handled"],
    ].entries()) {
      const saved = page.waitForResponse(
        (r) =>
          r.request().method() === "PUT" &&
          new URL(r.url()).pathname === "/api/alerts/" + row.id,
      );
      await page.getByRole("button", { name: action, exact: true }).click();
      assert.equal((await saved).status(), 200);
      assert.equal(await page.getByRole("dialog").count(), 0);
      const updated = await readRow();
      assert.equal(updated.status, status);
      assert.equal(updated.note, before.note);
      assert.equal(updated.revision, before.revision + i + 1);
    }
  }
}
