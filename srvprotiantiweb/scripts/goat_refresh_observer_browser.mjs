import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { startGoatBrowserRuntime } from "./support/goat_browser_runtime.mjs";
const folder = ".audit-tmp/goat-refresh-observer";
mkdirSync(folder, { recursive: true });
const runtime = await startGoatBrowserRuntime(),
  pages = [],
  errors = [],
  actions = [];
const appendAction = actions.push.bind(actions);
actions.push = (...items) => {
  console.log(...items);
  return appendAction(...items);
};
const card = (page, code, zone) =>
  page
    .locator(
      `[data-testid="duel-card"][data-card-code="${code}"][data-card-zone="${zone}"]`,
    )
    .first();
try {
  const room = `goat#${Date.now()}`;
  for (let player = 0; player < 2; player++) {
    const context = await runtime.browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1440, height: 900 },
    });
    context.setDefaultTimeout(10000);
    context.setDefaultNavigationTimeout(45000);
    await context.addInitScript(() => {
      localStorage.setItem("language", "cn");
      window.__sent = [];
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (
          data instanceof Uint8Array &&
          data[2] === 0xfd &&
          window.__rejectResume
        ) {
          data = data.slice();
          data.fill(102, 3);
        }
        if (data instanceof Uint8Array && [1, 2, 3, 4, 0x22].includes(data[2]))
          window.__sent.push(data[2]);
        return send.call(this, data);
      };
    });
    await context.route(/https:\/\/.*moecube\.com.*\.jpg/, (route) =>
      route.abort(),
    );
    const page = await context.newPage();
    pages.push(page);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4174/", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator('main[data-ready="true"]')).toBeVisible({
      timeout: 45000,
    });
    await page.getByRole("button", { name: "进入联机", exact: true }).click();
    await page.locator("#player-nickname").fill(`GOAT Scenario ${player}`);
    await page.locator("#room-name").fill(room);
    await page.getByTestId("connect-submit").click();
    await expect(page.getByTestId("waitroom")).toBeVisible({ timeout: 20000 });
    await page.getByTestId("waitroom-ready-toggle").click();
    await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
      "data-player-ready",
      "true",
    );
  }

  const [a, b] = pages;
  await a.getByTestId("waitroom-start").click();
  await a.getByTestId("waitroom-mora-rock").click();
  await b.getByTestId("waitroom-mora-scissors").click();
  await a.getByTestId("waitroom-tp-first").click();
  await expect(a.getByTestId("duel-surrender")).toBeVisible({ timeout: 30000 });

  const playable = a
    .locator(
      '[data-testid="duel-card"][data-card-zone="HAND"][data-card-idle-actions*="SUMMON"]',
    )
    .first();
  await expect(playable).toBeVisible({ timeout: 20000 });
  const code = await playable.getAttribute("data-card-code");
  await expect(playable.getByTestId("card-fallback-name")).not.toHaveText("");
  await playable.click();
  await a.locator('[data-testid="duel-action-summon"]:visible').click();
  await a
    .locator('[data-testid="duel-zone"][data-place-selectable="true"]')
    .first()
    .click();
  await expect(card(a, code, "MZONE")).toBeVisible();
  actions.push(
    "all external card art blocked: named cards remain playable and summon succeeds",
  );
  const context = await runtime.browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
  });
  await context.addInitScript(() => {
    localStorage.setItem("language", "cn");
    window.__sent = [];
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (data instanceof Uint8Array) window.__sent.push(data[2]);
      return send.call(this, data);
    };
  });
  await context.route(/https:\/\/.*moecube\.com.*\.jpg/, (route) =>
    route.abort(),
  );
  const observer = await context.newPage();
  pages.push(observer);
  observer.on("pageerror", (error) => errors.push(error.message));
  const link = `http://127.0.0.1:4174/#/match?room=${encodeURIComponent(
    room,
  )}&spectate=1`;
  await observer.goto(link, { waitUntil: "domcontentloaded", timeout: 45000 });
  await expect(observer.getByTestId("duel-leave-spectating")).toBeVisible({
    timeout: 45000,
  });
  await expect(card(observer, code, "MZONE")).toBeVisible({ timeout: 20000 });
  const assertHidden = async (expectHands = true) => {
    const hands = observer.locator(
      '[data-testid="duel-card"][data-card-zone="HAND"]',
    );
    if (expectHands)
      await expect
        .poll(() => hands.count(), { timeout: 20000 })
        .toBeGreaterThan(0);
    assert.ok(
      (
        await hands.evaluateAll((nodes) =>
          nodes.map((node) => node.dataset.cardCode),
        )
      ).every((value) => value === "0"),
    );
    await expect(hands.getByTestId("card-fallback-name")).toHaveCount(0);
  };
  await assertHidden();
  actions.push(
    "late observer receives history and sees no private hand identities even without art",
  );
  await observer.bringToFront();
  runtime.dropClient(2);
  await expect
    .poll(() => runtime.connectionCount(), { timeout: 15000 })
    .toBe(4);
  await expect(observer.getByTestId("connection-alert")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect(card(observer, code, "MZONE")).toBeVisible({ timeout: 20000 });
  await assertHidden();
  assert.ok(
    !(await observer.evaluate(() => window.__sent)).some((proto) =>
      [1, 2, 3, 4, 0x22, 0xfd].includes(proto),
    ),
  );
  actions.push(
    "observer reconnect replays public history without deck uploads or duel responses",
  );
  // Invalid native acceptance must fail visibly, then an explicit retry uses the original session.
  await a.bringToFront();
  await a.evaluate(() => (window.__rejectResume = true));
  const before = await a.evaluate(() => window.__sent.length);
  runtime.dropClient(0);
  await expect(a.getByTestId("resume-connection")).toBeVisible({
    timeout: 20000,
  });
  assert.equal(await a.evaluate(() => window.__sent.length), before);
  await a.evaluate(() => (window.__rejectResume = false));
  await a.getByTestId("resume-connection").click();
  await expect(a.getByTestId("connection-alert")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect(card(a, code, "MZONE")).toBeVisible({ timeout: 20000 });
  actions.push(
    "rejected native recovery shows retry and retries the frozen session without replaying operations",
  );
  await a.getByTestId("duel-surrender").click();
  await a.getByTestId("duel-surrender-confirm").click();
  for (const page of [a, b]) {
    await expect(page.getByTestId("duel-end-modal")).toBeVisible({
      timeout: 20000,
    });
    await page.locator(".ant-modal-footer button").last().click();
    await expect(page.getByTestId("side-confirm")).toBeEnabled({
      timeout: 20000,
    });
  }
  await observer.bringToFront();
  await expect(observer.getByTestId("duel-observer-wait")).toBeVisible({
    timeout: 20000,
  });
  await observer.reload({ waitUntil: "domcontentloaded" });
  await expect(observer.locator("#player-nickname")).toBeVisible({
    timeout: 45000,
  });
  await observer.goto(link, { waitUntil: "domcontentloaded" });
  await observer.bringToFront();
  await expect(observer.getByTestId("duel-observer-wait")).toBeVisible({
    timeout: 45000,
  });
  await assertHidden(false);
  actions.push(
    "observer refresh returns to join form; original spectator link restores the read-only siding wait",
  );
  await a.getByTestId("side-confirm").click();
  await b.getByTestId("side-confirm").click();
  await a.getByTestId("side-tp-first").click();
  await expect(a.getByTestId("duel-surrender")).toBeVisible({ timeout: 30000 });
  await observer.bringToFront();
  await expect(observer.getByTestId("duel-observer-wait")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect(
    observer.locator('[data-testid="duel-card"][data-card-zone="HAND"]'),
  ).toHaveCount(11, { timeout: 20000 });
  await assertHidden();
  await expect(observer.getByTestId("goat-observer-notice")).toHaveCount(0);
  actions.push(
    "rejoined side observer continues into game 2 with both hands hidden",
  );
  await a.reload({ waitUntil: "domcontentloaded" });
  await expect(a.locator("#player-nickname")).toHaveValue("GOAT Scenario 0", {
    timeout: 45000,
  });
  await expect(a.locator("#room-name")).toHaveValue(room);
  await expect(a.getByTestId("goat-refresh-hint")).toBeVisible();
  assert.deepEqual(
    await a.evaluate(() => window.__sent),
    [],
    "refresh sends no deck or automatic ready",
  );
  await a.getByTestId("connect-submit").click();
  await expect(a.getByTestId("duel-leave-spectating")).toBeVisible({
    timeout: 20000,
  });
  await expect(a.getByTestId("goat-observer-notice")).toBeVisible();
  await expect(a.getByTestId("duel-surrender")).toHaveCount(0);
  assert.deepEqual(
    await a.evaluate(() => window.__sent),
    [],
    "nickname-only rejoin sends no private player operations",
  );
  const hands = a.locator('[data-testid="duel-card"][data-card-zone="HAND"]');
  assert.ok(
    (
      await hands.evaluateAll((nodes) =>
        nodes.map((node) => node.dataset.cardCode),
      )
    ).every((code) => code === "0"),
  );
  actions.push(
    "player refresh returns saved form with warning; nickname-only rejoin is clearly read-only without seat takeover",
  );
  assert.deepEqual(errors, []);
  writeFileSync(
    folder + "/result.json",
    JSON.stringify({ room, actions, productionVerified: false }, null, 2) +
      "\n",
  );
  console.log("PASS " + actions.join("; "));
} catch (error) {
  console.error(error.stack);
  console.error("Completed:", actions, "Page errors:", errors);
  process.exitCode = 1;
  for (const [i, page] of pages.entries())
    await page
      .screenshot({ path: `${folder}/failure-${i}.png`, fullPage: true })
      .catch(() => {});
} finally {
  await runtime.close();
}
process.exit(process.exitCode ?? 0);
