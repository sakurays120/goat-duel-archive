import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { startGoatBrowserRuntime } from "./support/goat_browser_runtime.mjs";
const portrait = process.argv.includes("--portrait");
const engine = process.argv.includes("--webkit") ? "webkit" : "chromium";
const viewport = portrait
  ? { width: 390, height: 844 }
  : { width: 1440, height: 900 };
const press = portrait ? "tap" : "click";
const folder = `.audit-tmp/goat-side-recovery${portrait ? "-portrait" : ""}${
  engine === "webkit" ? "-webkit" : ""
}`;
mkdirSync(folder, { recursive: true });
const runtime = await startGoatBrowserRuntime({ engine }),
  pages = [],
  errors = [],
  actions = [];
const cards = (page, zone) =>
  page.getByTestId(`deck-zone-${zone}`).getByTestId("deck-card");
const deck = async (page) =>
  Promise.all(
    ["main", "side"].map((zone) =>
      cards(page, zone).evaluateAll((nodes) =>
        nodes.map((node) => node.dataset.cardCode),
      ),
    ),
  );
try {
  const room = `goat#${Date.now()}`;
  for (let player = 0; player < 2; player++) {
    const context = await runtime.browser.newContext({
      ignoreHTTPSErrors: true,
      viewport,
      hasTouch: portrait,
      isMobile: portrait,
    });
    context.setDefaultTimeout(10000);
    await context.addInitScript(() => {
      localStorage.setItem("language", "cn");
      window.__sent = [];
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (data instanceof Uint8Array && [1, 2, 3, 4, 0x22].includes(data[2]))
          window.__sent.push(data[2]);
        return send.call(this, data);
      };
    });
    const page = await context.newPage();
    pages.push(page);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4174/", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator('main[data-ready="true"]')).toBeVisible({
      timeout: 45000,
    });
    await page.getByRole("button", { name: "进入联机", exact: true })[press]();
    await page.locator("#player-nickname").fill(`GOAT Scenario ${player}`);
    await page.locator("#room-name").fill(room);
    await page.getByTestId("connect-submit")[press]();
    await expect(page.getByTestId("waitroom")).toBeVisible({ timeout: 20000 });
    await page.getByTestId("waitroom-ready-toggle")[press]();
    await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
      "data-player-ready",
      "true",
    );
  }

  const [a, b] = pages;
  await a.getByTestId("waitroom-start")[press]();
  await a.getByTestId("waitroom-mora-rock")[press]();
  await b.getByTestId("waitroom-mora-scissors")[press]();
  await a.getByTestId("waitroom-tp-first")[press]();
  await expect(a.getByTestId("duel-surrender")).toBeVisible({ timeout: 30000 });
  await a.getByTestId("duel-surrender")[press]();
  await a.getByTestId("duel-surrender-confirm")[press]();
  for (const page of pages) {
    await expect(page.getByTestId("duel-end-modal")).toBeVisible({
      timeout: 20000,
    });
    await page.locator(".ant-modal-footer button").last()[press]();
    await expect(page.getByTestId("side-confirm")).toBeEnabled({
      timeout: 20000,
    });
  }
  const original = await deck(a);
  await a
    .getByTestId("deck-zone-main")
    .getByTestId(portrait ? "deck-card-move" : "deck-card-move-action")
    .first()
    [press]();
  await a
    .getByTestId("deck-zone-side")
    .getByTestId(portrait ? "deck-card-move" : "deck-card-move-action")
    .first()
    [press]();
  const draft = await deck(a);
  assert.notDeepEqual(draft, original);
  if (portrait) {
    const sent = await a.evaluate(() => window.__sent.length);
    await a.setViewportSize({ width: 844, height: 390 });
    await expect(a.getByTestId("side-confirm")).toBeEnabled();
    await a.setViewportSize(viewport);
    assert.deepEqual(await deck(a), draft, "side draft survives rotation");
    assert.equal(
      await a.evaluate(() => window.__sent.length),
      sent,
      "side rotation sends no game response or deck",
    );
    await a.screenshot({ path: folder + "/draft.png", fullPage: true });
    actions.push(
      "portrait/landscape rotation preserves the side draft without submission",
    );
  }
  const sockets = [0, 1];
  const recover = async (index, submitted) => {
    const page = pages[index];
    await page.bringToFront();
    const before = await page.evaluate(() => window.__sent.length);
    const connections = runtime.connectionCount();
    runtime.dropClient(sockets[index]);
    sockets[index] = connections;
    await expect
      .poll(() => runtime.connectionCount(), { timeout: 15000 })
      .toBe(connections + 1);
    await expect(page.getByTestId("connection-alert")).toHaveCount(0, {
      timeout: 20000,
    });
    if (submitted)
      await expect(page.getByTestId("side-confirm")).toBeDisabled();
    else await expect(page.getByTestId("side-confirm")).toBeEnabled();
    assert.equal(
      await page.evaluate(() => window.__sent.length),
      before,
      "recovery sends no deck, READY or old response",
    );
  };
  await recover(0, false);
  assert.deepEqual(await deck(a), draft, "unsubmitted draft survives recovery");
  actions.push("unsubmitted side draft restored without automatic submission");
  await a.getByTestId("side-confirm")[press]();
  await expect(a.getByTestId("side-confirm")).toBeDisabled();
  await recover(0, true);
  assert.deepEqual(await deck(a), draft);
  actions.push("submitted side stays waiting without duplicate deck upload");
  await b.getByTestId("side-confirm")[press]();
  await expect(a.getByTestId("side-tp-first")).toBeVisible();
  await recover(0, true);
  await expect(a.getByTestId("side-tp-first")).toBeVisible();
  actions.push("turn-order chooser recovers without replaying a selection");
  await recover(1, true);
  actions.push(
    "opponent awaiting turn-order choice recovers without resubmission",
  );
  await a.getByTestId("side-tp-first")[press]();
  for (const page of pages)
    await expect(page.getByTestId("duel-surrender")).toBeVisible({
      timeout: 30000,
    });
  await expect(
    a.locator(
      '[data-testid="duel-card"][data-card-zone="HAND"]:not([data-card-code="0"])',
    ),
  ).toHaveCount(6, { timeout: 20000 });
  actions.push("both players enter game 2 after recovered side submission");
  assert.deepEqual(errors, []);
  writeFileSync(
    folder + "/result.json",
    JSON.stringify(
      {
        room,
        viewport,
        browserEngine: engine,
        browserVersion: runtime.browser.version(),
        inputMethod: press,
        actions,
        productionVerified: false,
        realDeviceVerified: false,
      },
      null,
      2,
    ) + "\n",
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
