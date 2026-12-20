import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { startGoatBrowserRuntime } from "./support/goat_browser_runtime.mjs";
import { loadGoatInteractionFixture } from "./support/goat_interaction_fixture.mjs";

const engine = process.argv.includes("--webkit") ? "webkit" : "chromium";
const naturalWin = process.argv.includes("--natural-win");
const portrait = process.argv.includes("--portrait");
const size = /^--size=(\d+)x(\d+)$/.exec(
  process.argv.find((arg) => arg.startsWith("--size=")) || "",
);
const portraitSize = size
  ? { width: Number(size[1]), height: Number(size[2]) }
  : { width: 390, height: 844 };
const keyboard = process.argv.includes("--keyboard");
const keyboardHeight = Number(
  process.argv
    .find((arg) => arg.startsWith("--keyboard-height="))
    ?.split("=")[1] || 280,
);
const keyboardOffset = Number(
  process.argv
    .find((arg) => arg.startsWith("--keyboard-offset="))
    ?.split("=")[1] || 20,
);
const sorting = process.argv.includes("--sort");
const press = portrait ? "tap" : "click";
const missingArt = process.argv.includes("--missing-art");
const fixture = loadGoatInteractionFixture(sorting);
const outputFolder =
  size || keyboard
    ? `.audit-tmp/goat-mobile-${portraitSize.width}x${portraitSize.height}${
        keyboard ? "-keyboard" : ""
      }`
    : naturalWin
    ? ".audit-tmp/goat-natural-win"
    : portrait
    ? ".audit-tmp/goat-portrait"
    : sorting
    ? ".audit-tmp/goat-sorting"
    : ".audit-tmp/goat-interactions";
const folder = outputFolder + (engine === "webkit" ? "-webkit" : "");
mkdirSync(folder, { recursive: true });
const runtime = await startGoatBrowserRuntime({ engine }),
  pages = [],
  errors = [];
const card = (page, code, zone) =>
  page
    .locator(
      `[data-testid="duel-card"][data-card-code="${code}"][data-card-zone="${zone}"]`,
    )
    .first();
const modal = (page) =>
  page.locator('[data-testid="duel-select-cards-modal"]:visible');
const life = (page, who) =>
  page.locator(`[data-testid="duel-player-life"][data-player="${who}"]`);
const actions = [];
try {
  const room = `goat#${Date.now()}`;
  for (let player = 0; player < 2; player++) {
    const context = await runtime.browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: portrait ? portraitSize : { width: 1440, height: 900 },
      isMobile: portrait,
      hasTouch: portrait,
    });
    context.setDefaultTimeout(10000);
    context.setDefaultNavigationTimeout(45000);
    if (keyboard)
      await context.addInitScript(() => {
        const target = new EventTarget();
        let height,
          offset = 0;
        const viewport = {
          get height() {
            return height ?? window.innerHeight;
          },
          get width() {
            return window.innerWidth;
          },
          get offsetTop() {
            return offset;
          },
          offsetLeft: 0,
          scale: 1,
          addEventListener: target.addEventListener.bind(target),
          removeEventListener: target.removeEventListener.bind(target),
        };
        Object.defineProperty(window, "visualViewport", {
          configurable: true,
          value: viewport,
        });
        window.__setKeyboardViewport = (nextHeight, nextOffset = 0) => {
          height = nextHeight;
          offset = nextOffset;
          target.dispatchEvent(new Event("resize"));
        };
      });
    await context.addInitScript(
      ({ deck }) => {
        localStorage.setItem("language", "cn");
        localStorage.setItem(
          "__neo_setting_config__",
          JSON.stringify({ autoPlace: false }),
        );
        window.__goatSent = [];
        const send = WebSocket.prototype.send;
        WebSocket.prototype.send = function (data) {
          if (data instanceof Uint8Array && data[2] === 2) {
            const bytes = new Uint8Array(
                11 +
                  4 * (deck.main.length + deck.extra.length + deck.side.length),
              ),
              view = new DataView(bytes.buffer);
            view.setUint16(0, bytes.length - 2, true);
            bytes[2] = 2;
            view.setUint32(3, deck.main.length + deck.extra.length, true);
            view.setUint32(7, deck.side.length, true);
            [...deck.main, ...deck.extra, ...deck.side].forEach((id, i) =>
              view.setUint32(11 + 4 * i, id, true),
            );
            data = bytes;
          }
          if (data instanceof Uint8Array && data[2] === 1) {
            window.__goatSent.push(Array.from(data));
            if (window.__goatResponseDelay) {
              const delay = window.__goatResponseDelay;
              window.__goatResponseDelay = 0;
              window.setTimeout(() => send.call(this, data), delay);
              return;
            }
          }
          return send.call(this, data);
        };
      },
      { deck: fixture.decks[player] },
    );
    if (missingArt)
      await context.route(/https:\/\/.*moecube\.com.*\.jpg/, (route) =>
        route.abort(),
      );
    const page = await context.newPage();
    pages.push(page);
    page.on("pageerror", (e) => errors.push(e.message));
    const navigation = await page.goto("http://127.0.0.1:4174/", {
      waitUntil: "domcontentloaded",
    });
    assert.match(
      await navigation.text(),
      /<meta name="theme-color" content="#fff8e8"/,
    );
    assert.equal(
      await page
        .locator("html")
        .evaluate((root) => getComputedStyle(root).backgroundColor),
      "rgb(255, 248, 232)",
    );
    await expect(page.locator('main[data-ready="true"]')).toBeVisible({
      timeout: 45000,
    });
    if (portrait && !player) {
      await page.screenshot({ path: folder + "/home.png" });
      await page.evaluate(() => {
        location.hash = "/build";
      });
      await page.getByTestId("deck-tab-deck")[press]();
      const jumps = page.locator("[data-deck-jumps]");
      await expect(jumps.getByRole("button")).toHaveCount(3);
      await jumps.getByRole("button").last()[press]();
      await expect(page.getByTestId("deck-zone-side")).toBeInViewport();
      await jumps.getByRole("button").first()[press]();
      await expect(page.getByTestId("deck-zone-main")).toBeInViewport();
      if (!missingArt) {
        await page
          .waitForFunction(
            () =>
              [
                ...document.querySelectorAll(
                  '[data-testid="deck-zone-main"] img',
                ),
              ].filter((img) => img.naturalWidth > 0).length >= 28,
            null,
            { timeout: 6500 },
          )
          .catch(() => {});
      }
      await page.screenshot({ path: folder + "/deck.png" });
      const first = page
        .getByTestId("deck-zone-main")
        .getByTestId("deck-card")
        .first();
      if (engine === "chromium") {
        const session = await page.context().newCDPSession(page);
        const rect = await first.boundingBox();
        const point = {
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
        };
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [point],
        });
        await expect(page.getByRole("menuitem").first()).toBeVisible({
          timeout: 2000,
        });
        await session.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await page.screenshot({ path: folder + "/deck-menu.png" });
        await page.keyboard.press("Escape");
        await expect(page.getByRole("menuitem").first()).toBeHidden();
        await session.detach();
      }
      await page.getByTestId("deck-reorder-toggle").tap();
      await expect(page.getByTestId("deck-zone-main")).toHaveAttribute(
        "data-press-menu",
        "false",
      );
      await page.getByTestId("deck-reorder-toggle").tap();
      await page.locator("[data-deck-footer] button").first().tap();
      await expect(page.getByTestId("deck-search-panel")).toBeVisible();
      actions.push(
        "compact editor navigation, reorder mode and add-card entry",
      );
      await page.evaluate(() => {
        location.hash = "/";
      });
    }
    await page.getByRole("button", { name: "进入联机", exact: true })[press]();
    await page.locator("#player-nickname").fill(`GOAT Scenario ${player}`);
    await page.locator("#room-name").fill(room);
    if (portrait && !player)
      await page.screenshot({ path: folder + "/lobby.png" });
    await page.getByTestId("connect-submit")[press]();
    await expect(page.getByTestId("waitroom")).toBeVisible({ timeout: 20000 });
    await page.getByTestId("waitroom-ready-toggle")[press]();
    await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
      "data-player-ready",
      "true",
    );
  }
  const [a, b] = pages;
  let expectedTopCard;
  const phase = async (page, name) => {
    process.stdout.write(`phase ${name}\n`);
    await page.getByTestId("duel-phase-select")[press]();
    await page.getByTestId(`duel-phase-${name}`)[press]();
    if (await page.locator(".phase-drum-button").count())
      await page.getByTestId("duel-phase-confirm")[press]();
  };
  const cancelChain = async (page) => {
    await expect(modal(page)).toBeVisible({ timeout: 15000 });
    await page
      .locator('[data-testid="duel-select-card-cancel"]:visible')
      [press]();
  };
  const play = async (page, code, zone, action, selectPlace = true) => {
    process.stdout.write(`play ${code} ${action}\n`);
    await expect(card(page, code, zone)).toHaveAttribute(
      "data-card-idle-actions",
      new RegExp(action.toUpperCase()),
      { timeout: 20000 },
    );
    await card(page, code, zone)[press]();
    if (portrait && action === "sset" && zone === "HAND") {
      const entry = page.locator('[data-testid="duel-action-sset"]:visible');
      await expect(entry).toHaveCSS("color", "rgb(52, 70, 85)");
      await expect(entry.locator("xpath=ancestor::ul[1]")).toHaveCSS(
        "background-color",
        "rgb(255, 253, 245)",
      );
      await entry.tap({ trial: true });
      await page.waitForTimeout(250);
      await page.screenshot({ path: folder + "/hand-actions.png" });
    }
    await page
      .locator(`[data-testid="duel-action-${action}"]:visible`)
      [press]();
    if (selectPlace)
      await page
        .locator('[data-testid="duel-zone"][data-place-selectable="true"]')
        .first()
        [press]();
  };
  if (portrait) await a.screenshot({ path: folder + "/room.png" });
  await a.getByTestId("waitroom-start")[press]();
  await a.getByTestId("waitroom-mora-rock")[press]();
  await b.getByTestId("waitroom-mora-scissors")[press]();
  await a.getByTestId("waitroom-tp-first")[press]();
  const openingMonster = sorting ? fixture.secondMonster : fixture.attacker;
  await expect(card(a, openingMonster, "HAND")).toBeVisible({ timeout: 30000 });
  if (portrait) {
    const menu = await a.getByTestId("duel-menu").boundingBox();
    const controller = await a
      .getByTestId("duel-board-viewport")
      .getAttribute("data-view-controller");
    const nearRow = await a
      .locator(
        `[data-testid="duel-zone"][data-zone="MZONE"][data-controller="${controller}"][data-sequence="0"]`,
      )
      .boundingBox();
    assert.ok(
      menu && nearRow && menu.height <= 60 && menu.y + menu.height <= nearRow.y,
      `main-phase controls stay in one row without covering the near monster row (${JSON.stringify(
        { menu, nearRow },
      )})`,
    );
    const controls = await Promise.all(
      ["duel-chain-setting", "duel-history", "duel-more"].map((id) =>
        a.getByTestId(id).boundingBox(),
      ),
    );
    assert.ok(
      controls.every(
        ({ width, height }) =>
          Math.abs(width - controls[0].width) < 0.1 &&
          height === controls[0].height,
      ),
    );
    const banishZones = await a
      .locator('[data-testid="duel-zone"][data-zone="REMOVED"]')
      .all();
    assert.equal(banishZones.length, 2);
    for (const zone of banishZones) {
      const rect = await zone.boundingBox();
      const gap =
        rect.x < menu.x
          ? menu.x - rect.x - rect.width
          : rect.x - menu.x - menu.width;
      assert.ok(gap >= 5, "toolbar leaves space beside both Ban. zones");
    }
    await expect(a.locator('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      "#fff8e8",
    );
    assert.deepEqual(
      await a.evaluate(() => ({
        canvas: getComputedStyle(document.documentElement).backgroundColor,
        body: getComputedStyle(document.body).backgroundColor,
        field: getComputedStyle(
          document.querySelector('[data-testid="duel-background"]'),
        ).backgroundColor,
      })),
      {
        canvas: "rgb(255, 248, 232)",
        body: "rgb(255, 248, 232)",
        field: "rgb(255, 248, 232)",
      },
    );
    await a.getByTestId("duel-phase-select").tap();
    const shuffle = a.getByTestId("duel-shuffle-hand");
    await expect(shuffle).toBeVisible();
    const beforeShuffle = await a.evaluate(() => window.__goatSent.length);
    await shuffle.tap();
    await expect
      .poll(() => a.evaluate(() => window.__goatSent.length))
      .toBe(beforeShuffle + 1);
    const response = await a.evaluate(() => window.__goatSent.at(-1));
    assert.equal(
      new DataView(Uint8Array.from(response).buffer).getInt32(3, true),
      8,
      "compact shuffle sends the existing native idle response",
    );
    await expect(card(a, openingMonster, "HAND")).toHaveAttribute(
      "data-card-idle-actions",
      /MSET|SUMMON/,
    );
    actions.push(
      "main-phase toolbar stays one row; shuffle remains available in the phase menu and sends response 8 once",
    );
    await a.screenshot({ path: folder + "/opening.png", fullPage: true });
  }
  let checkSpellDragOrder;
  if (portrait && engine === "chromium" && !sorting) {
    const touch = await a.context().newCDPSession(a);
    const menu = a.getByTestId("duel-drop-menu");
    const handCard = card(a, openingMonster, "HAND");
    const controller = await a
      .getByTestId("duel-board-viewport")
      .getAttribute("data-view-controller");
    const zones = a.locator(
      `[data-testid="duel-zone"][data-zone="MZONE"][data-controller="${controller}"]`,
    );
    const center = async (locator) => {
      const { x, y, width, height } = await locator.boundingBox();
      return { x: x + width / 2, y: y + height / 2 };
    };
    const next = await center(zones.first());
    const target = await center(zones.last());
    const send = (type, ...touchPoints) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints });
    const dragTo = async (point, source = handCard) => {
      const start = await source.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        for (let x = rect.left + 4; x < rect.right - 4; x += 4) {
          const y = rect.top + rect.height / 2;
          if (element.contains(document.elementFromPoint(x, y)))
            return { x, y };
        }
        throw Error("Opening hand card has no touchable point");
      });
      await send("touchStart", start);
      await send("touchMove", { x: start.x, y: start.y - 22 });
      await send("touchMove", point);
    };
    const watchLanding = (source, slot) =>
      source.evaluate((element, slot) => {
        window.dropDistances = [];
        const watch = () => {
          if (!element.isConnected) return;
          if (
            !document.querySelector(".duel-hand-ghost") &&
            element.dataset.cardZone !== "HAND"
          ) {
            const box = element.getBoundingClientRect();
            window.dropDistances.push(
              Math.hypot(
                box.x + box.width / 2 - slot.x,
                box.y + box.height / 2 - slot.y,
              ),
            );
          }
          if (window.dropDistances.length < 8) requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
      }, slot);
    const verifyLanding = async () => {
      await a.waitForFunction(() => window.dropDistances.length >= 8, null, {
        timeout: 3500,
      });
      const distances = await a.evaluate(() => window.dropDistances);
      console.log("Landing distances (px)", distances.map(Math.round));
      assert.ok(
        Math.max(...distances) < 15,
        "the card must not fly from hand a second time",
      );
    };
    const responseCount = () => a.evaluate(() => window.__goatSent.length);
    checkSpellDragOrder = async () => {
      const zone = a.locator(
        `[data-testid="duel-zone"][data-zone="SZONE"][data-controller="${controller}"][data-sequence="0"]`,
      );
      const spell = card(a, fixture.equip, "HAND");
      await expect(spell).toHaveAttribute("data-card-idle-actions", /ACTIVATE/);
      await dragTo(await center(zone), spell);
      await expect(menu).toBeVisible();
      assert.deepEqual(await menu.getByRole("button").allTextContents(), [
        "EFFECT",
        "SET",
      ]);
      await send(
        "touchMove",
        await center(menu.getByRole("button", { name: /^EFFECT/ })),
      );
      await watchLanding(spell, await center(zone));
      await send("touchEnd");
      await expect(menu).toBeHidden();
      await verifyLanding();
      actions.push("spell drag shows EFFECT before SET and settles in place");
    };
    const before = await responseCount();
    await dragTo(next);
    await send("touchEnd");
    await expect(menu).toBeHidden();
    assert.equal(
      await responseCount(),
      before,
      "quick release sends no response",
    );

    await dragTo(next);
    await a.waitForTimeout(120);
    await expect(menu).toBeHidden();
    await send("touchMove", target);
    await a.waitForTimeout(120);
    await expect(menu).toBeHidden();
    await expect(menu).toBeVisible();
    const active = menu.locator('[data-slide-active="true"]');
    await expect(active).toHaveCount(0);
    const bounds = await menu.boundingBox();
    assert.ok(
      bounds.x >= 0 &&
        bounds.y >= 0 &&
        bounds.x + bounds.width <= portraitSize.width &&
        bounds.y + bounds.height <= portraitSize.height,
      "menu stays inside the viewport near the edge",
    );
    await a.screenshot({ path: folder + "/drop-menu.png" });
    await send("touchEnd");
    await expect(menu).toBeHidden();
    await expect(handCard).not.toHaveAttribute("data-hand-dragging");
    assert.equal(await responseCount(), before, "stationary release cancels");

    await dragTo(target);
    await expect(menu).toBeVisible();
    const set = menu.getByRole("button", { name: /^SET/ });
    await send("touchMove", await center(set));
    await expect(active).toHaveText("SET");
    await send("touchMove", target);
    await expect(active).toHaveCount(0);
    await send("touchEnd");
    await expect(menu).toBeHidden();
    assert.equal(await responseCount(), before, "release outside cancels");

    await dragTo(target);
    await expect(menu).toBeVisible();
    await send("touchCancel");
    await expect(menu).toBeHidden();
    await expect(a.locator(".duel-hand-ghost")).toHaveCount(0);
    assert.equal(
      await responseCount(),
      before,
      "system cancellation sends no response",
    );

    await a.evaluate(() => {
      window.__goatHoldDuration = undefined;
      const observer = new MutationObserver(() => {
        const now = performance.now();
        if (document.querySelector('[data-testid="duel-drop-menu"]')) {
          window.__goatHoldDuration = now - entered;
          observer.disconnect();
        } else if (document.querySelector('[data-drag-over="true"]')) {
          entered ??= now;
        }
      });
      let entered;
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["data-drag-over"],
      });
    });
    const zone = await zones.last().boundingBox();
    await dragTo({ x: zone.x + zone.width / 2, y: zone.y + zone.height + 7 });
    await expect(menu).toBeVisible();
    const holdDuration = await a.evaluate(() => window.__goatHoldDuration);
    assert.ok(
      holdDuration >= 180 && holdDuration < 290,
      `hold took ${holdDuration} ms`,
    );
    const buttons = menu.getByRole("button");
    assert.deepEqual(await buttons.allTextContents(), ["NS", "SET"]);
    for (const button of await buttons.all()) {
      const rect = await button.boundingBox();
      assert.ok(rect.width >= 52 && rect.height >= 52);
    }
    const ghost = a.locator(".duel-hand-ghost");
    const ghostPosition = await ghost.boundingBox();
    await send("touchMove", await center(set));
    await expect(active).toHaveText("SET");
    await send(
      "touchMove",
      await center(menu.getByRole("button", { name: /^NS/ })),
    );
    await expect(active).toHaveText("NS");
    await a.screenshot({ path: folder + "/drop-menu-slide.png" });
    assert.deepEqual(await ghost.boundingBox(), ghostPosition);
    assert.equal(
      await responseCount(),
      before,
      "sliding previews without submitting",
    );
    await watchLanding(handCard, target);
    await a.evaluate(() => {
      window.__goatResponseDelay = 900;
    });
    await send("touchEnd");
    await expect(menu).toBeHidden();
    await expect(ghost).toHaveClass(/duel-hand-ghost-pending/);
    await expect(handCard).toHaveAttribute("data-hand-dragging", "true");
    await expect
      .poll(async () => (await ghost.boundingBox())?.width, { timeout: 650 })
      .toBeLessThan(ghostPosition.width - 1);
    const pendingBox = await ghost.boundingBox();
    assert.ok(
      Math.abs(
        pendingBox.x +
          pendingBox.width / 2 -
          ghostPosition.x -
          ghostPosition.width / 2,
      ) < 1,
    );
    await a.screenshot({ path: folder + "/pending-drop.png" });
    assert.equal(
      await responseCount(),
      before + 1,
      "one response before the server replies",
    );
    const sequence = await zones.last().getAttribute("data-sequence");
    await expect(card(a, openingMonster, "MZONE")).toBeVisible();
    await expect(
      a.locator(
        `[data-testid="duel-card"][data-card-code="${openingMonster}"][data-card-zone="MZONE"][data-card-sequence="${sequence}"]`,
      ),
    ).toBeVisible();
    await expect(ghost).toHaveCount(0);
    await verifyLanding();
    actions.push(
      "touch drag waits at the target, resets on target change, cancels outside, and slides between options without lifting until the chosen slot is confirmed",
    );
  } else {
    await play(a, openingMonster, "HAND", sorting ? "mset" : "summon");
  }
  await expect(card(a, openingMonster, "MZONE")).toBeVisible();
  await phase(a, "end");
  await expect(card(b, fixture.counter, "HAND")).toBeVisible({
    timeout: 20000,
  });
  await play(b, fixture.defender, "HAND", "summon");
  await play(b, fixture.counter, "HAND", "sset");
  await expect(card(b, fixture.counter, "SZONE")).toBeVisible();
  if (portrait) {
    const peek = card(b, fixture.counter, "SZONE").getByTestId(
      "card-peek-back",
    );
    await expect(peek).toHaveCount(1);
    await expect(a.getByTestId("card-peek-back")).toHaveCount(0);
    await b.waitForTimeout(450);
    await b.screenshot({ path: folder + "/own-set.png" });
    await b.getByTestId("duel-more").tap();
    await b.getByTestId("duel-settings").tap();
    if (await b.getByTestId("settings-navigation").count())
      await b
        .getByTestId("settings-navigation")
        .getByRole("button")
        .first()
        .tap();
    const check = b.getByTestId("setting-peek-own-sets");
    await expect(check).toBeChecked();
    await check.tap();
    await expect(peek).toHaveCount(0);
    await check.tap();
    await expect(peek).toHaveCount(1);
    await b.getByTestId("settings-close").tap();
  }
  await phase(b, "end");
  if (sorting) {
    await play(a, fixture.secondMonster, "MZONE", "pos_change", false);
    await new Promise((done) => setTimeout(done, 600));
    const five = a.locator(
      '[data-testid="duel-option-item"][data-option-text="5"]:visible',
    );
    const flipDeadline = Date.now() + 15000;
    while (
      !(await a
        .locator('[data-testid="duel-option-modal"]:visible')
        .isVisible())
    ) {
      if (Date.now() > flipDeadline)
        throw Error("Big Eye did not reach its number selection");
      for (const page of pages)
        if (
          (await modal(page).isVisible()) &&
          (await modal(page).getAttribute("data-select-is-chain")) === "true"
        ) {
          await page
            .locator('[data-testid="duel-select-card-cancel"]:visible')
            [press]();
          await new Promise((done) => setTimeout(done, 350));
        }
      await new Promise((done) => setTimeout(done, 80));
    }
    await a
      .locator('[data-testid="duel-option-modal"]:visible .ant-segmented-item')
      .nth(1)
      [press]();
    await five.locator(".ant-pro-checkcard")[press]();
    await a.locator('[data-testid="duel-option-submit"]:visible')[press]();
    const items = a.locator('[data-testid="duel-sort-item"]:visible');
    await expect(items).toHaveCount(5);
    const codes = await items.evaluateAll((nodes) =>
      nodes.map((node) => Number(node.dataset.cardCode)),
    );
    if (missingArt) {
      await expect(items.getByTestId("card-fallback-name")).toHaveCount(5);
      assert.ok(
        (await items.getByTestId("card-fallback-name").allTextContents()).every(
          (name) => name.trim(),
        ),
      );
      actions.push(
        "five sort choices remain named with all external card art blocked",
      );
    }
    assert.notEqual(
      codes[1],
      codes[2],
      "fixture distinguishes inverse sort mappings",
    );
    expectedTopCard = codes[1];
    const order = () =>
      items.evaluateAll((nodes) =>
        nodes.map((node) => Number(node.dataset.sortResponse)),
      );
    const move = async () => {
      const item = a.locator(
        '[data-testid="duel-sort-item"][data-sort-response="0"]:visible',
      );
      if (portrait) {
        await item.getByTestId("duel-sort-down").tap();
        await item.getByTestId("duel-sort-down").tap();
        return;
      }
      await a.locator('[data-testid="duel-sort-reset"]:visible').focus();
      await item.focus();
      await a.waitForTimeout(150);
      await a.keyboard.press("Space");
      await a.waitForTimeout(150);
      await a.keyboard.press("ArrowDown");
      await a.waitForTimeout(150);
      await a.keyboard.press("ArrowDown");
      await a.waitForTimeout(150);
      await a.keyboard.press("Space");
    };
    const sent = await a.evaluate(() => window.__goatSent.length);
    await move();
    await expect.poll(async () => (await order())[0]).toBe(1);
    await a.locator('[data-testid="duel-sort-reset"]:visible')[press]();
    await expect.poll(order).toEqual([0, 1, 2, 3, 4]);
    assert.equal(
      await a.evaluate(() => window.__goatSent.length),
      sent,
      "sort reset sends no response",
    );
    await move();
    await a.waitForTimeout(300);
    const selectedOrder = await order();
    const ranks = Array(5);
    selectedOrder.forEach((original, rank) => {
      ranks[original] = rank;
    });
    assert.notDeepEqual(
      ranks,
      selectedOrder,
      "exercise a non-self-inverse permutation",
    );
    expectedTopCard = codes[selectedOrder[0]];
    await a.locator('[data-testid="duel-sort-submit"]:visible')[press]();
    const sortPacket = [6, 0, 1, ...ranks];
    await expect
      .poll(() =>
        a.evaluate(
          ({ sent, sortPacket }) =>
            window.__goatSent
              .slice(sent)
              .filter(
                (packet) =>
                  JSON.stringify(packet) === JSON.stringify(sortPacket),
              ).length,
          { sent, sortPacket },
        ),
      )
      .toBe(1);
    actions.push(
      `real Big Eye effect, five-card ${
        portrait ? "touch button" : "keyboard"
      } sort, reset and inverse native response`,
    );
    await play(a, fixture.attacker, "HAND", "summon");
    await cancelChain(b);
  } else {
    await play(a, fixture.secondMonster, "HAND", "summon");
    if (portrait) {
      await expect(b.getByTestId("duel-chain-cost")).toContainText(
        "8000 → 4000",
      );
      await b
        .locator('[data-testid="duel-select-card-cancel"]:visible')
        .tap({ trial: true });
      await b.waitForTimeout(260);
      await b.screenshot({ path: folder + "/chain.png" });
    }
    await cancelChain(b);
  }
  actions.push("decline optional counter-trap activation after summon");
  await expect(card(a, fixture.secondMonster, "MZONE")).toBeVisible();
  if (checkSpellDragOrder) await checkSpellDragOrder();
  else await play(a, fixture.equip, "HAND", "activate");
  await expect(modal(a)).toBeVisible();
  if (portrait) {
    const beforeRotate = await a.evaluate(() => window.__goatSent.length);
    await a.setViewportSize({ width: 844, height: 390 });
    await expect(modal(a)).toBeVisible();
    await a.setViewportSize(portraitSize);
    await expect(modal(a)).toBeVisible();
    assert.equal(
      await a.evaluate(() => window.__goatSent.length),
      beforeRotate,
      "rotation preserves the pending target without auto response",
    );
    actions.push(
      "portrait/landscape rotation preserves the pending target and sends no response",
    );
  }
  if (portrait) {
    const responseCount = await a.evaluate(() => window.__goatSent.length);
    const dialog = a
      .locator(".ant-modal:visible")
      .filter({ has: a.getByTestId("duel-select-cards-modal") });
    await dialog.locator(".ant-modal-close").tap();
    await a.getByTestId("duel-history").tap();
    await expect(a.getByTestId("duel-history-content")).toBeVisible();
    await a.getByTestId("duel-history-panel-close").tap();
    await a.getByTestId("duel-more").tap();
    await a.getByTestId("duel-settings").tap();
    await expect(a.getByTestId("settings-close")).toBeVisible();
    await a.getByTestId("settings-close").tap();
    await a.getByTestId("duel-more").tap();
    await a.getByTestId("duel-chat").tap();
    const message = "本地测试：选卡期间聊天";
    await a.getByTestId("duel-chat-input").fill(message);
    await a.getByTestId("duel-chat-send").tap();
    await expect(a.getByTestId("duel-chat-input")).toHaveValue("");
    await a.getByTestId("duel-chat-panel-close").tap();
    await b.getByTestId("duel-more").tap();
    await b.getByTestId("duel-chat").tap();
    await expect(b.getByTestId("duel-chat-panel")).toContainText(message);
    await b.getByTestId("duel-chat-panel-close").tap();
    await dialog.locator(".ant-modal-close").tap();
    await expect(modal(a)).toBeVisible();
    assert.equal(
      await a.evaluate(() => window.__goatSent.length),
      responseCount,
      "history, settings and actual chat preserve the unanswered target",
    );
    actions.push(
      "central history/settings/chat controls work by touch; chat reaches the other test player without answering the pending target",
    );
  }
  if (keyboard) {
    const responseCount = await a.evaluate(() => window.__goatSent.length);
    const dialog = a
      .locator(".ant-modal:visible")
      .filter({ has: a.getByTestId("duel-select-cards-modal") });
    await dialog.locator(".ant-modal-close").tap();
    await a.getByTestId("duel-more").tap();
    await a.getByTestId("duel-chat").tap();
    const input = a.getByTestId("duel-chat-input");
    await input.fill("键盘测试草稿\n".repeat(8));
    await input.focus();
    await a.evaluate(
      ({ height, offset }) => window.__setKeyboardViewport(height, offset),
      { height: keyboardHeight, offset: keyboardOffset },
    );
    await expect(a.getByTestId("duel-chat-commands")).toHaveCount(0);
    await expect
      .poll(async () => {
        const box = await a.getByTestId("duel-chat-send").boundingBox();
        return (
          box.x >= 0 &&
          box.x + box.width <= portraitSize.width + 1 &&
          box.y >= keyboardOffset &&
          box.y + box.height <= keyboardOffset + keyboardHeight
        );
      })
      .toBe(true);
    await expect
      .poll(async () => {
        const box = await input.boundingBox();
        return (
          box.x >= 0 &&
          box.x + box.width <= portraitSize.width + 1 &&
          box.y >= keyboardOffset &&
          box.y + box.height <= keyboardOffset + keyboardHeight
        );
      })
      .toBe(true);
    await input.evaluate((element) =>
      element.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          keyCode: 229,
          isComposing: true,
          bubbles: true,
        }),
      ),
    );
    await expect(input).toHaveValue("键盘测试草稿\n".repeat(8));
    await a.screenshot({ path: folder + "/keyboard.png", fullPage: true });
    await a.evaluate(() => window.__setKeyboardViewport(undefined, 0));
    await a.setViewportSize({ width: 844, height: 390 });
    await a.getByTestId("duel-chat-tab").tap();
    await expect(input).toHaveValue("键盘测试草稿\n".repeat(8));
    await input.focus();
    await a.evaluate(
      ({ height, offset }) => window.__setKeyboardViewport(height, offset),
      { height: keyboardHeight, offset: keyboardOffset },
    );
    await expect
      .poll(async () => {
        const box = await input.boundingBox();
        return (
          box.x >= 0 &&
          box.x + box.width <= 845 &&
          box.y >= keyboardOffset &&
          box.y + box.height <= keyboardOffset + keyboardHeight
        );
      })
      .toBe(true);
    await expect
      .poll(async () => {
        const box = await a.getByTestId("duel-chat-send").boundingBox();
        return (
          box.x >= 0 &&
          box.x + box.width <= 845 &&
          box.y >= keyboardOffset &&
          box.y + box.height <= keyboardOffset + keyboardHeight
        );
      })
      .toBe(true);
    await a.evaluate(() => window.__setKeyboardViewport(undefined, 0));
    await a.setViewportSize(portraitSize);
    await expect(input).toHaveValue("键盘测试草稿\n".repeat(8));
    await a.getByTestId("duel-chat-panel-close").tap();
    await a.getByTestId("duel-more").tap();
    await a.getByTestId("duel-chat").tap();
    await expect(input).toHaveValue("键盘测试草稿\n".repeat(8));
    await a.getByTestId("duel-chat-panel-close").tap();
    await dialog.locator(".ant-modal-close").tap();
    await expect(modal(a)).toBeVisible();
    assert.equal(
      await a.evaluate(() => window.__goatSent.length),
      responseCount,
      "keyboard/chat never answers a minimized target request",
    );
    actions.push(
      "simulated portrait/landscape keyboard keeps draft and send button fully in view; composing Enter and chat reopen preserve draft and pending target",
    );
  }
  const target = modal(a)
    .locator(
      `[data-testid="duel-select-card-option"][data-card-code="${fixture.attacker}"]`,
    )
    .first();
  const before = await a.evaluate(() => window.__goatSent.length);
  await target.locator(".ant-pro-checkcard")[press]();
  await a.locator('[data-testid="duel-select-card-reset"]:visible')[press]();
  assert.equal(
    await a.evaluate(() => window.__goatSent.length),
    before,
    "resetting target draft sends no response",
  );
  await target.locator(".ant-pro-checkcard")[press]();
  await a.locator('[data-testid="duel-select-card-submit"]:visible')[press]();
  actions.push("target choice, reset and single submission");
  await expect(modal(b)).toBeVisible();
  const beforeCounter = await b.evaluate(() => window.__goatSent.length);
  if (portrait) {
    await expect(modal(b).getByTestId("duel-select-card-reset")).toHaveCount(0);
    await expect(
      b.locator('[data-testid="duel-select-card-submit"]:visible'),
    ).toBeEnabled();
  } else
    await modal(b)
      .locator(
        `[data-testid="duel-select-card-option"][data-card-code="${fixture.counter}"] .ant-pro-checkcard`,
      )
      [press]();
  // A touch double-tap may legally take the existing quick-select path.
  // Only confirm if the request has not already submitted; never tap a closing dialog.
  await b.waitForTimeout(150);
  if ((await b.evaluate(() => window.__goatSent.length)) === beforeCounter) {
    try {
      await b
        .locator('[data-testid="duel-select-card-submit"]:visible')
        [press]({ timeout: 2000 });
    } catch (error) {
      if ((await b.evaluate(() => window.__goatSent.length)) === beforeCounter)
        throw error;
    }
  }
  for (const [page, who] of [
    [a, "op"],
    [b, "me"],
  ])
    await expect(life(page, who)).toHaveAttribute("data-life", "4000", {
      timeout: 20000,
    });
  if (portrait) {
    await expect(b.locator('[data-life-delta="loss"]')).toContainText("-4000");
    await b.screenshot({ path: folder + "/life-change.png" });
  }
  await expect(card(a, fixture.equip, "GRAVE")).toBeVisible({ timeout: 20000 });
  actions.push(
    "Solemn Judgment chain, spell negation and 4000 LP cost synchronized",
  );
  await a.evaluate(() => {
    window.__liftedAttackObserved = false;
    const observer = new MutationObserver(() => {
      const arrow = document.querySelector(".duel-attack-arrow-lifted");
      const toolbar = document.querySelector('[data-testid="duel-menu"]');
      if (arrow && toolbar) {
        const line = arrow.querySelector("line");
        const tip = arrow.querySelector(".duel-attack-tip");
        const shaftEnd = new DOMPoint(
          line.x2.baseVal.value,
          line.y2.baseVal.value,
        ).matrixTransform(line.getScreenCTM());
        const tipOrigin = new DOMPoint().matrixTransform(tip.getScreenCTM());
        window.__liftedAttackObserved =
          Math.hypot(shaftEnd.x - tipOrigin.x, shaftEnd.y - tipOrigin.y) < 1 &&
          arrow.parentElement === document.body &&
          Number(getComputedStyle(arrow).zIndex) >
            Number(getComputedStyle(toolbar).zIndex);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  if (portrait && engine === "chromium" && !sorting) {
    const button = a.getByTestId("duel-phase-select");
    await expect(button).toBeEnabled();
    const rect = await button.boundingBox();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    const session = await a.context().newCDPSession(a);
    const touch = (type, dy) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: dy === undefined ? [] : [{ x, y: y + dy }],
      });
    const before = await a.evaluate(() => window.__goatSent.length);
    const selected = a.locator('.phase-drum [data-center="true"]');
    await touch("touchStart", 0);
    await touch("touchMove", -30);
    await expect(selected).toHaveText("BP");
    await expect(a.locator(".phase-drum > span")).toHaveText([
      "MP1",
      "BP",
      "MP2",
    ]);
    await touch("touchMove", -78);
    await expect(selected).toHaveText("EP");
    await touch("touchMove", 0);
    await touch("touchEnd");
    await expect(a.getByTestId("duel-phase-confirm")).toBeHidden();
    await touch("touchStart", 0);
    await touch("touchMove", -12);
    await touch("touchMove", -125);
    await expect(selected).toHaveText("BP");
    await a.waitForTimeout(180);
    await a.screenshot({ path: folder + "/phase-wheel.png" });
    await touch("touchEnd");
    const confirm = a.getByTestId("duel-phase-confirm");
    await expect(confirm).toBeVisible();
    assert.equal(await a.evaluate(() => window.__goatSent.length), before);
    await expect(a.locator(".phase-confirm .ant-modal-content")).toHaveCSS(
      "opacity",
      "1",
    );
    await confirm.click({ trial: true });
    await a.screenshot({ path: folder + "/phase-confirm.png" });
    await confirm.tap();
    await session.detach();
    actions.push(
      "phase wheel cancels on return, stops at BP and waits for confirmation",
    );
  } else await phase(a, "battle");
  if (portrait && engine === "chromium" && !sorting) {
    const touch = await a.context().newCDPSession(a);
    const attacker = card(a, fixture.attacker, "MZONE");
    const defender = card(a, fixture.defender, "MZONE");
    await expect(attacker).toHaveAttribute("data-card-idle-actions", /ATTACK/);
    const center = async (locator) => {
      const { x, y, width, height } = await locator.boundingBox();
      return { x: x + width / 2, y: y + height / 2 };
    };
    const send = (type, ...touchPoints) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints });
    const start = await center(attacker);
    await send("touchStart", start);
    await send("touchMove", { x: start.x, y: start.y - 22 });
    await send("touchMove", await center(defender));
    await expect(a.locator('[data-drag-over="true"]')).toBeVisible();
    await expect(a.getByTestId("duel-drop-menu")).toBeHidden();
    await expect(a.getByTestId("duel-attack-drag-arrow")).toBeVisible();
    await expect(a.locator(".duel-hand-ghost")).toHaveCount(0);
    await expect(attacker).not.toHaveAttribute("data-hand-dragging");
    await a.screenshot({ path: folder + "/attack-arrow.png" });
    await send("touchEnd");
    actions.push(
      "touch release attacks the highlighted opponent monster without an option menu",
    );
  } else {
    await play(a, fixture.attacker, "MZONE", "attack", false);
  }
  const remaining = String(4000 - fixture.expectedDamage);
  // Rush Recklessly remains in A's hand, so the real core offers optional
  // attack/damage timing windows. Decline each displayed chain, without
  // sending speculative responses while no request is present.
  const deadline = Date.now() + 20000;
  let declined = 0;
  while ((await life(a, "op").getAttribute("data-life")) !== remaining) {
    if (Date.now() > deadline)
      throw Error("battle did not settle after optional chain windows");
    for (const page of pages) {
      if (await modal(page).isVisible()) {
        if (
          (await modal(page).getAttribute("data-select-is-chain")) === "true"
        ) {
          await page
            .locator('[data-testid="duel-select-card-cancel"]:visible')
            [press]();
          declined++;
          await new Promise((done) => setTimeout(done, 350));
        } else if (
          (await modal(page).getAttribute("data-select-cancelable")) === "true"
        ) {
          const target = modal(page)
            .locator(
              `[data-testid="duel-select-card-option"][data-card-code="${fixture.defender}"]`,
            )
            .first();
          if (await target.count()) {
            assert.ok(
              !(portrait && engine === "chromium" && !sorting),
              "drag attack must submit its selected monster without a second prompt",
            );
            if ((await target.getAttribute("data-field-selected")) !== "true")
              await target.locator(".ant-pro-checkcard")[press]();
            const submit = page.locator(
              '[data-testid="duel-select-card-submit"]:visible',
            );
            await expect(submit).toBeEnabled();
            await submit[press]();
            await new Promise((done) => setTimeout(done, 350));
          }
        }
      }
    }
    await new Promise((done) => setTimeout(done, 80));
  }
  assert.equal(
    await a.evaluate(() => window.__liftedAttackObserved),
    true,
    "actual attack arrow is portaled above the central toolbar",
  );
  actions.push(`declined ${declined} optional battle chain windows`);
  for (const [page, who] of [
    [a, "op"],
    [b, "me"],
  ])
    await expect(life(page, who)).toHaveAttribute("data-life", remaining, {
      timeout: 20000,
    });
  for (const [page, who] of [
    [a, "me"],
    [b, "op"],
  ])
    await expect(life(page, who)).toHaveAttribute("data-life", "8000");
  actions.push(
    `battle destruction and ${fixture.expectedDamage} damage synchronized`,
  );
  await expect(
    a.locator('[data-testid="duel-player-life-value"][data-player="op"]'),
  ).toHaveText(remaining);
  if (portrait) {
    const near = await life(a, "me").boundingBox(),
      far = await life(a, "op").boundingBox(),
      board = await a.getByTestId("duel-board-viewport").boundingBox(),
      menu = await a.getByTestId("duel-menu").boundingBox();
    const viewController = Number(
      await a
        .getByTestId("duel-board-viewport")
        .getAttribute("data-view-controller"),
    );
    const nearField = await a
      .locator(
        `[data-testid="duel-zone"][data-zone="MZONE"][data-controller="${viewController}"][data-sequence="0"]`,
      )
      .boundingBox();
    const farField = await a
      .locator(
        `[data-testid="duel-zone"][data-zone="MZONE"][data-controller="${
          1 - viewController
        }"][data-sequence="0"]`,
      )
      .boundingBox();
    assert.ok(
      Math.abs(near.y - far.y) < 4 &&
        Math.max(near.y + near.height, far.y + far.height) <= board.y,
      "top LP clears the field",
    );
    assert.ok(
      farField.y + farField.height <= menu.y &&
        menu.y + menu.height <= nearField.y &&
        menu.x >= 0 &&
        menu.x + menu.width <= portraitSize.width,
      "toolbar sits between both monster rows without blocking cards",
    );
    await expect(a.getByTestId("duel-hand-count")).toHaveCount(2);
    await expect(a.getByTestId("duel-phase-select")).toBeVisible();
    const hands = a.locator(
      '[data-testid="duel-card"][data-card-zone="HAND"]:not([data-card-code="0"])',
    );
    const boxes = await hands.evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    );
    assert.ok(
      boxes.every(
        (box) =>
          box.height >= Math.min(95, portraitSize.height * 0.1) &&
          box.x >= -1 &&
          box.x + box.width <= portraitSize.width + 1,
      ),
      "large overlapping own hand stays fully on screen",
    );
    actions.push(
      "reference portrait: top LP, full-height field rows, center phase and controls, enlarged overlapping hand",
    );
  }
  const backs = await a
    .locator('[data-testid="duel-card"][data-card-code="0"] [class*="back"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => getComputedStyle(node, "::after").backgroundImage),
    );
  assert.ok(backs.length > 0, "hidden cards include a card-back layer");
  await a.evaluate(async (images) => {
    for (const value of new Set(images)) {
      const match = /url\(["']?(.*?)["']?\)$/.exec(value);
      if (!match) throw Error("Missing card-back image");
      const image = new Image();
      image.src = match[1];
      await image.decode();
      if (!image.naturalWidth) throw Error("Card-back failed to decode");
    }
  }, backs);
  actions.push(
    "hidden hand and deck backs load correctly from the deployment asset path",
  );
  await a.screenshot({ path: folder + "/battle.png", fullPage: true });
  await a.bringToFront();
  const beforeResponses = await a.evaluate(() => window.__goatSent.length);
  runtime.dropClient(0);
  await expect
    .poll(() => runtime.connectionCount(), { timeout: 15000 })
    .toBeGreaterThan(2);
  await expect(a.getByTestId("connection-alert")).toHaveCount(0, {
    timeout: 20000,
  });
  await expect(life(a, "me")).toHaveAttribute("data-life", "8000");
  await expect(life(a, "op")).toHaveAttribute("data-life", remaining);
  await expect(card(a, fixture.attacker, "MZONE")).toBeVisible();
  assert.equal(
    await a.evaluate(() => window.__goatSent.length),
    beforeResponses,
    "recovery replays no old duel response",
  );
  assert.ok(
    (
      await a
        .locator(
          '[data-testid="duel-card"][data-card-zone="HAND"][data-card-controller="1"]',
        )
        .evaluateAll((cards) => cards.map((card) => card.dataset.cardCode))
    ).every((code) => code === "0"),
    "opponent hand remains hidden after recovery",
  );
  actions.push(
    "in-duel transport loss recovers authoritative LP and field without replaying old responses",
  );
  if (sorting) {
    const inHand = () =>
      a
        .locator(
          `[data-testid="duel-card"][data-card-zone="HAND"][data-card-code="${expectedTopCard}"]`,
        )
        .count();
    const before = await inHand();
    await phase(a, "end");
    await phase(b, "end");
    await expect.poll(inHand, { timeout: 20000 }).toBe(before + 1);
    actions.push(
      "next authoritative draw matches the first card of the chosen visual order after recovery",
    );
  } else {
    const hand = () =>
      a
        .locator(
          '[data-testid="duel-card"][data-card-zone="HAND"]:not([data-card-code="0"])',
        )
        .count();
    const before = await hand();
    await phase(a, "end");
    await phase(b, "end");
    await expect.poll(hand, { timeout: 20000 }).toBe(before + 1);
    actions.push(
      "recovered player continues the duel through the next authoritative draw",
    );
  }
  let resultLife = Number(remaining);
  if (naturalWin) {
    assert.equal(
      sorting,
      false,
      "natural win fixture uses the second 1800 ATK monster",
    );
    await phase(a, "battle");
    for (const [code, expected] of [
      [fixture.attacker, "600"],
      [fixture.secondMonster, "0"],
    ]) {
      await play(a, code, "MZONE", "attack", false);
      const end = Date.now() + 20000;
      while ((await life(a, "op").getAttribute("data-life")) !== expected) {
        if (Date.now() > end)
          throw Error(`Natural attack did not resolve to ${expected} LP`);
        for (const page of pages)
          if (
            (await modal(page).isVisible()) &&
            (await modal(page).getAttribute("data-select-is-chain")) === "true"
          ) {
            await page
              .locator('[data-testid="duel-select-card-cancel"]:visible')
              [press]();
            await page.waitForTimeout(350);
          }
        await a.waitForTimeout(80);
      }
    }
    await expect(a.getByTestId("duel-end-modal")).toHaveAttribute(
      "data-duel-result",
      "win",
      { timeout: 20000 },
    );
    await expect(b.getByTestId("duel-end-modal")).toHaveAttribute(
      "data-duel-result",
      "defeated",
      { timeout: 20000 },
    );
    actions.push(
      "natural battle damage reduces LP to zero and both browsers agree on the authoritative winner without surrender",
    );
    resultLife = 0;
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    folder + "/result.json",
    JSON.stringify(
      {
        seed: fixture.seed,
        browserEngine: engine,
        browserVersion: runtime.browser.version(),
        viewport: portrait ? portraitSize : { width: 1440, height: 900 },
        simulatedKeyboard: keyboard
          ? { height: keyboardHeight, offsetTop: keyboardOffset }
          : null,
        room,
        actions,
        lp: { a: 8000, b: resultLife },
        naturalWinVerified: naturalWin,
        productionVerified: false,
      },
      null,
      2,
    ) + "\n",
  );
  process.stdout.write("PASS " + actions.join("; ") + "\n");
} catch (error) {
  process.stderr.write(
    `${error.stack}\nCompleted: ${JSON.stringify(
      actions,
    )}\nPage errors: ${JSON.stringify(errors)}\n`,
  );
  process.exitCode = 1;
  for (const [i, page] of pages.entries())
    await page
      .screenshot({ path: `${folder}/failure-${i}.png`, fullPage: true })
      .catch(() => {});
} finally {
  await runtime.close();
}
process.exit(process.exitCode ?? 0);
