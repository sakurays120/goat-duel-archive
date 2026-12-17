import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import tls from "node:tls";
import { resolve } from "node:path";
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";

const portrait = process.argv.includes("--portrait");
const publicBackend = process.argv.includes("--public-backend");
if (publicBackend) {
  const config = JSON.parse(readFileSync("dist-goat/goat-config.json", "utf8"));
  const selected = config.instances.find(
    (item) => item.id === config.selectedInstanceId,
  );
  assert.ok(
    selected &&
      !["127.0.0.1", "localhost", "[::1]"].includes(
        new URL(selected.webSocketUrl).hostname,
      ),
  );
  assert.ok(selected.resourceVersionUrl.startsWith("https://"));
}
const viewport = portrait
  ? { width: 390, height: 844 }
  : { width: 1440, height: 900 };
const inputMethod = portrait ? "tap" : "click";
const sideExchanges = [];
const gameResults = [];

// Test-only loopback TLS termination. The certificate is never trusted globally.
const directory = resolve(
  publicBackend
    ? ".audit-tmp/goat-mobile-public"
    : portrait
    ? ".audit-tmp/goat-match-portrait"
    : ".audit-tmp/goat-browser",
);
mkdirSync(directory, { recursive: true });
const sockets = new Set();
const gateway = publicBackend
  ? undefined
  : tls.createServer(
      {
        key: readFileSync(".audit-tmp/goat-local-cert/key.pem"),
        cert: readFileSync(".audit-tmp/goat-local-cert/cert.pem"),
      },
      (socket) => {
        const upstream = net.connect(14002, "127.0.0.1");
        for (const peer of [socket, upstream]) {
          sockets.add(peer);
          peer.on("error", () => {
            socket.destroy();
            upstream.destroy();
          });
          peer.on("close", () => {
            sockets.delete(peer);
            socket.destroy();
            upstream.destroy();
          });
        }
        socket.pipe(upstream).pipe(socket);
      },
    );
if (gateway)
  await new Promise((done, reject) => {
    gateway.once("error", reject);
    gateway.listen(14402, "127.0.0.1", done);
  });
const web = await preview({
  configFile: false,
  build: { outDir: "dist-goat" },
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
});
let browser;
const pages = [];
const errors = [];
try {
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.PLAYWRIGHT_BROWSER_EXECUTABLE ||
      (existsSync(
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      )
        ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        : undefined),
    args: publicBackend ? [] : ["--ignore-certificate-errors"],
  });
  async function open() {
    const context = await browser.newContext({
      ignoreHTTPSErrors: !publicBackend,
      viewport,
      hasTouch: portrait,
      isMobile: portrait,
    });
    await context.addInitScript(() => {
      localStorage.setItem("language", "cn");
      localStorage.setItem(
        "__neo_setting_config__",
        JSON.stringify({ autoPlace: false }),
      );
    });
    await context.addInitScript(() => {
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (
          window.__goatInvalidDeck &&
          data instanceof Uint8Array &&
          data[2] === 2
        ) {
          const kind = window.__goatInvalidDeck;
          window.__goatInvalidDeck = false;
          let changed = data.slice();
          if (kind === "count") {
            changed = new Uint8Array(data.length - 4);
            changed.set(data.subarray(0, 11));
            changed.set(data.subarray(15), 11);
            const view = new DataView(changed.buffer);
            view.setUint16(0, changed.length - 2, true);
            view.setUint32(
              3,
              new DataView(
                data.buffer,
                data.byteOffset,
                data.byteLength,
              ).getUint32(3, true) - 1,
              true,
            );
          } else if (kind === "limit") {
            const view = new DataView(changed.buffer);
            view.setUint32(11, 55144522, true);
            view.setUint32(15, 55144522, true);
          } else new DataView(changed.buffer).setUint32(11, 63749102, true);
          return send.call(this, changed);
        }
        return send.call(this, data);
      };
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    pages.push(page);
    await page.goto("http://127.0.0.1:4174/", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator('main[data-ready="true"]')).toBeVisible({
      timeout: 45000,
    });
    await expect(
      page.getByRole("heading", { name: "GOAT 网页决斗" }),
    ).toBeVisible();
    await expect(page.locator('a[href="#/replays"]')).toHaveCount(0);
    return page;
  }
  const first = await open(),
    second = await open();
  // A checksum mismatch must stop loading before a player can enter a room.
  const invalidContext = await browser.newContext({
    ignoreHTTPSErrors: !publicBackend,
  });
  const invalid = await invalidContext.newPage();
  await invalid.route("**/cards.cdb*", async (route) => {
    const bytes = readFileSync("resources-staging/goat/cards.cdb");
    bytes[bytes.length - 1] ^= 1;
    await route.fulfill({
      body: bytes,
      contentType: "application/octet-stream",
    });
  });
  await invalid.goto("http://127.0.0.1:4174/", {
    waitUntil: "domcontentloaded",
  });
  await expect(invalid.getByTestId("page-load-error")).toContainText(
    "GOAT 资源校验失败",
    { timeout: 15000 },
  );
  await invalidContext.close();
  await first.screenshot({
    path: resolve(directory, "home.png"),
    fullPage: true,
  });
  const room = `goat#${Date.now()}`;
  for (const [page, nickname] of [
    [first, "GOAT Browser A"],
    [second, "GOAT Browser B"],
  ]) {
    await page
      .getByRole("button", { name: "进入联机", exact: true })
      [inputMethod]();
    await page.locator("#player-nickname").fill(nickname);
    await page.locator("#room-name").fill(room);
    await page.getByTestId("connect-submit")[inputMethod]();
    await expect(page.getByTestId("waitroom")).toBeVisible({ timeout: 20000 });
    await expect(page.getByTestId("room-host-info")).toContainText("MR: 1");
    await expect(page.getByTestId("room-host-info")).toContainText("LP: 8000");
    if (page === first) {
      for (const [kind, text] of [
        ["ban", "数量不符合禁限卡表"],
        ["limit", "数量不符合禁限卡表"],
        ["count", "主卡组"],
      ]) {
        await expect(page.locator(".ant-message-notice-content")).toHaveCount(
          0,
          { timeout: 5000 },
        );
        await page.evaluate((kind) => {
          window.__goatInvalidDeck = kind;
        }, kind);
        await page.getByTestId("waitroom-ready-toggle")[inputMethod]();
        await expect(
          page.locator(".ant-message-notice-content").filter({ hasText: text }),
        ).toBeVisible({ timeout: 10000 });
        await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
          "data-player-ready",
          "false",
        );
        console.log(`Rejected deck: ${kind}`);
      }
    }
    await page.getByTestId("waitroom-ready-toggle")[inputMethod]();
    await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
      "data-player-ready",
      "true",
      { timeout: 10000 },
    );
  }
  await first.getByTestId("waitroom-start")[inputMethod]();
  await first.getByTestId("waitroom-mora-rock")[inputMethod]();
  await second.getByTestId("waitroom-mora-scissors")[inputMethod]();
  await first.getByTestId("waitroom-tp-first")[inputMethod]();
  for (const page of [first, second]) {
    await expect.poll(() => page.url(), { timeout: 30000 }).toMatch(/#\/duel/);
    await expect(page.getByTestId("duel-player-life").first()).toBeVisible({
      timeout: 20000,
    });
  }
  const hand = (page) =>
    page.locator(
      '[data-testid="duel-card"][data-card-zone="HAND"]:not([data-card-code="0"])',
    );
  await expect.poll(() => hand(first).count(), { timeout: 20000 }).toBe(6);
  async function playMonster(page, action) {
    const monsters = page.locator(
      '[data-testid="duel-card"][data-card-zone="MZONE"]',
    );
    const before = await monsters.count();
    const playable = page
      .locator(
        `[data-testid="duel-card"][data-card-zone="HAND"][data-card-idle-actions*="${action.toUpperCase()}"]`,
      )
      .first();
    await expect(playable).toBeVisible({ timeout: 20000 });
    await playable[inputMethod]();
    console.log(`Card action: ${action}`);
    const choice = page.locator(
      `[data-testid="duel-action-${action}"]:visible`,
    );
    await choice[inputMethod]({ timeout: 10000 });
    await page
      .locator('[data-testid="duel-zone"][data-place-selectable="true"]')
      .first()
      [inputMethod]();
    await expect
      .poll(() => monsters.count(), { timeout: 10000 })
      .toBe(before + 1);
  }
  await playMonster(first, "summon");
  await first.getByTestId("duel-phase-select")[inputMethod]();
  await first.getByTestId("duel-phase-end")[inputMethod]();
  if (await first.locator(".phase-drum-button").count())
    await first.getByTestId("duel-phase-confirm")[inputMethod]();
  await expect.poll(() => hand(second).count(), { timeout: 20000 }).toBe(6);
  await playMonster(second, "mset");
  await first.screenshot({
    path: resolve(directory, "duel.png"),
    fullPage: true,
  });
  for (let game = 1; game <= 3; game++) {
    if (portrait)
      for (const page of [first, second])
        await expect(page.getByTestId("duel-phase-select")).toContainText(
          `G${game}`,
        );
    const loser = game === 2 ? second : first,
      winner = loser === first ? second : first;
    if (portrait) await loser.getByTestId("duel-more")[inputMethod]();
    await loser.getByTestId("duel-surrender")[inputMethod]();
    await loser.getByTestId("duel-surrender-confirm")[inputMethod]();
    await expect(loser.getByTestId("duel-end-modal")).toHaveAttribute(
      "data-duel-result",
      "defeated",
      { timeout: 30000 },
    );
    await expect(winner.getByTestId("duel-end-modal")).toHaveAttribute(
      "data-duel-result",
      "win",
      { timeout: 30000 },
    );
    gameResults.push({ game, winner: winner === first ? "A" : "B" });
    await loser.screenshot({
      path: resolve(directory, `game-${game}-result.png`),
    });
    for (const page of [first, second])
      await page.locator(".ant-modal-footer button").last()[inputMethod]();
    if (game < 3) {
      for (const page of [loser, winner]) {
        await expect(page.getByTestId("side-confirm")).toBeEnabled({
          timeout: 20000,
        });
        const before = await page
          .getByTestId("deck-zone-main")
          .getByTestId("deck-card")
          .evaluateAll((cards) => cards.map((card) => card.dataset.cardCode));
        await page
          .getByTestId("deck-zone-main")
          .getByTestId(portrait ? "deck-card-move" : "deck-card-move-action")
          .first()
          [inputMethod]();
        await page.getByTestId("side-confirm")[inputMethod]();
        await expect(page.getByTestId("side-feedback")).toBeVisible();
        await expect(page.getByTestId("side-confirm")).toBeEnabled();
        await page
          .getByTestId("deck-zone-side")
          .getByTestId(portrait ? "deck-card-move" : "deck-card-move-action")
          .first()
          [inputMethod]();
        const after = await page
          .getByTestId("deck-zone-main")
          .getByTestId("deck-card")
          .evaluateAll((cards) => cards.map((card) => card.dataset.cardCode));
        assert.equal(after.length, 40);
        assert.notDeepEqual(
          after,
          before,
          "side submission exchanges an actual card",
        );
        const confirm = await page.getByTestId("side-confirm").boundingBox();
        assert.ok(
          confirm &&
            confirm.x >= 0 &&
            confirm.y >= 0 &&
            confirm.x + confirm.width <= viewport.width + 1 &&
            confirm.y + confirm.height <= viewport.height + 1,
          "side confirmation remains fully inside the viewport",
        );
        sideExchanges.push({
          game,
          player: page === first ? "A" : "B",
          mainCount: after.length,
        });
        await page.screenshot({
          path: resolve(
            directory,
            `game-${game}-side-${page === first ? "a" : "b"}.png`,
          ),
        });
        await page.getByTestId("side-confirm")[inputMethod]();
      }
      await loser.getByTestId("side-tp-first")[inputMethod]();
      for (const page of [first, second])
        await expect(
          page.getByTestId(portrait ? "duel-more" : "duel-surrender"),
        ).toBeVisible({
          timeout: 30000,
        });
    }
    process.stdout.write(
      `GOAT browser game ${game}: matching results${
        game < 3 ? ", side decks accepted" : ""
      }\n`,
    );
  }
  for (const page of [first, second]) {
    await expect.poll(() => page.url(), { timeout: 20000 }).toMatch(/#\/match/);
    await expect(page.getByTestId("side-confirm")).toHaveCount(0);
  }
  assert.equal(sideExchanges.length, 4);
  assert.deepEqual(
    gameResults.map((result) => result.winner),
    ["B", "A", "B"],
  );
  assert.deepEqual(errors, []);
  writeFileSync(
    resolve(directory, "result.json"),
    JSON.stringify(
      {
        room,
        viewport,
        publicBackendVerified: publicBackend,
        tlsVerificationEnabled: publicBackend,
        inputMethod,
        browserVersion: browser.version(),
        gameResults,
        sideExchanges,
        matchLifecycleVerified: true,
        returnedToLobby: true,
        naturalBattleB03Verified: false,
        games: 3,
        results: "B wins 2-1",
        coverage:
          "real browser WSS admission, legal deck, MR1, RPS, real core start, surrender results and actual side exchanges",
        rejectedCases: [
          "corrupted CDB",
          "prohibited Exarion Universe deck",
          "two copies of limited Pot of Greed",
          "39-card main deck",
          "16-card side submission",
        ],
        verifiedCardActions: ["normal summon", "monster set", "end phase"],
        fullB03Verified: false,
        productionVerified: false,
      },
      null,
      2,
    ) + "\n",
  );
} catch (error) {
  process.stderr.write(`${error.stack}\n`);
  for (const [index, page] of pages.entries()) {
    try {
      await page.screenshot({
        path: resolve(directory, `failure-${index}.png`),
        fullPage: true,
      });
    } catch {}
  }
  process.stderr.write(`Page errors: ${JSON.stringify(errors)}\n`);
  process.exitCode = 1;
} finally {
  if (browser)
    await Promise.race([
      browser.close(),
      new Promise((done) => setTimeout(done, 5000)),
    ]);
  for (const socket of sockets) socket.destroy();
  gateway?.close();
  web.httpServer.closeAllConnections();
  web.httpServer.close();
}
process.exit(process.exitCode ?? 0);
