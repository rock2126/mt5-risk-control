import assert from "node:assert/strict";

export async function verifyDirectories(page, origin, capture) {
  for (const mode of ["demo", "live"]) {
    const sources = await (
      await page.request.get(origin + "/api/sources/options?mode=" + mode)
    ).json();
    await page.goto(origin + "/?mode=" + mode + "#/products");
    const directory = page.locator(".product-directory");
    const picker = directory.locator(".ant-select-selector");
    for (const source of sources) {
      const lookup = await page.request.get(
        origin +
          "/api/reports/products/" +
          source.id +
          "/directory?mode=" +
          mode,
      );
      assert.equal(lookup.status(), 200);
      const { products } = await lookup.json();
      await picker.click();
      await page
        .locator(".ant-select-dropdown:visible")
        .getByTitle(source.name + " (" + source.platform + ")", { exact: true })
        .click();
      await directory
        .getByRole("button", {
          name: new RegExp("^全部品种\\s*" + products.length + "$"),
        })
        .waitFor();
      if (mode === "demo" && source.id === 1) {
        for (const [name, count] of [
          ["Forex", 11],
          ["Majors", 7],
          ["Minors", 4],
          ["Crypto", 2],
        ]) {
          await directory
            .getByRole("button", {
              name: new RegExp("^" + name + "\\s*" + count + "$"),
            })
            .click();
          assert.equal(
            await directory.locator("tbody tr[data-row-key]").count(),
            count,
          );
        }
        await directory
          .getByRole("textbox", { name: "全局搜索产品名称" })
          .fill("EURUSD");
        await directory
          .getByRole("cell", { name: "Forex\\Majors\\EURUSD", exact: true })
          .waitFor();
        await directory.getByRole("button", { name: /全部品种/ }).click();
        await capture(page, "products-demo");
      }
    }

    await page.goto(origin + "/?mode=" + mode + "#/accounts");
    const row = page
      .locator(".trading-accounts tbody tr[data-row-key]")
      .first();
    const list = await (
      await page.request.get(
        origin + "/api/reports/trading-accounts?mode=" + mode,
      )
    ).json();
    if (!list.total && mode === "live") continue;
    if (mode === "demo") assert.ok(list.total >= 187);
    const sample = list.rows[0];
    await row.waitFor();
    if (mode === "demo") await capture(page, "trading-accounts");
    await row.getByRole("button", { name: /查\s*看/ }).click();
    const modal = page.getByRole("dialog");
    await modal
      .locator(".ant-modal-title")
      .filter({ hasText: "账户详情 · " + sample.login })
      .waitFor();
    await modal.getByRole("heading", { name: /最近告警/ }).waitFor();
    const expected = await (
      await page.request.get(
        origin +
          "/api/alerts/accounts/" +
          sample.dataSourceId +
          "/" +
          sample.login +
          "?mode=" +
          mode,
      )
    ).json();
    const href = await modal
      .getByRole("link", { name: "查看全部告警" })
      .getAttribute("href");
    const actual = new URLSearchParams(href.split("?")[1]);
    assert.equal(actual.get("source"), String(sample.dataSourceId));
    assert.equal(actual.get("login"), sample.login);
    await page.waitForFunction(
      (n) =>
        document.querySelectorAll(".account-dialog tbody tr[data-row-key]")
          .length === n,
      expected.rows.length,
    );
    assert.deepEqual(
      await modal
        .locator("tbody tr[data-row-key]")
        .evaluateAll((rs) => rs.map((r) => r.dataset.rowKey)),
      expected.rows.map((r) => String(r.id)),
    );
    if (mode === "demo") await capture(page, "trading-account");
    await modal.getByRole("link", { name: "查看全部告警" }).click();
    await page.locator(".console-alerts").waitFor();
    assert.equal(
      new URLSearchParams(page.url().split("#")[1].split("?")[1]).get("login"),
      sample.login,
    );
    await page.goto(origin + "/?mode=" + mode + "#/accounts");
    await page.getByLabel("账号 / 姓名 / 组").fill(sample.login);
    await page.getByRole("button", { name: /查\s*询/ }).click();
    await row.getByText(sample.login, { exact: true }).waitFor();
    if (mode === "demo") {
      const filters = page.locator(".account-filters");
      await filters.locator(".ant-select-selector").nth(0).click();
      await page
        .locator(".ant-select-dropdown:visible")
        .getByTitle(sample.dataSourceName + " (" + sample.platform + ")", {
          exact: true,
        })
        .click();
      await filters.locator(".ant-select-selector").nth(1).click();
      await page
        .locator(".ant-select-dropdown:visible")
        .getByTitle(sample.platform, { exact: true })
        .click();
      for (const keyword of [sample.name, sample.groupName].filter(Boolean)) {
        await page.getByLabel("账号 / 姓名 / 组").fill(keyword);
        const response = page.waitForResponse((res) => {
          const u = new URL(res.url());
          return (
            u.pathname === "/api/reports/trading-accounts" &&
            u.searchParams.get("keyword") === keyword &&
            u.searchParams.get("source") === String(sample.dataSourceId) &&
            u.searchParams.get("platform") === sample.platform
          );
        });
        await filters.getByRole("button", { name: /查\s*询/ }).click();
        const data = await (await response).json();
        assert.ok(data.total > 0);
        assert.ok(
          data.rows.every(
            (r) =>
              r.platform === sample.platform &&
              r.dataSourceId === sample.dataSourceId,
          ),
        );
      }
      const reset = page.waitForResponse((res) => {
        const u = new URL(res.url());
        return (
          u.pathname === "/api/reports/trading-accounts" &&
          !u.searchParams.has("source") &&
          !u.searchParams.has("platform") &&
          !u.searchParams.has("keyword")
        );
      });
      await filters.getByRole("button", { name: /重\s*置/ }).click();
      assert.equal((await (await reset).json()).total, list.total);
    }
  }
}
