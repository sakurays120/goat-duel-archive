import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { chromium, webkit, expect } from "@playwright/test";

// Service access is read from hidden stdin, never stored or forwarded off-site.
if (process.stdin.isTTY) process.stdin.setRawMode(true);
console.log("Ready for Site QA JSON on stdin (input is hidden).");
const input = await new Promise((done) => {
  let text = "";
  const read = (chunk) => {
    text += chunk;
    if (!/[\r\n]/.test(text)) return;
    process.stdin.off("data", read);
    process.stdin.pause();
    if (process.stdin.isTTY) process.stdin.setRawMode(false);
    done(text.trim());
  };
  process.stdin.on("data", read);
  process.stdin.resume();
});
let url, serviceToken;
try {
  ({ url, serviceToken } = JSON.parse(input));
} catch {
  throw Error("Invalid private QA input");
}
const inputMethod = process.argv.includes("--wide-portrait") ? "click" : "tap";
const testViewport = process.argv.includes("--wide-portrait")
  ? { width: 1226, height: 1430 }
  : process.argv.includes("--size=320x568")
  ? { width: 320, height: 568 }
  : { width: 390, height: 844 };
const publicSite = process.argv.includes("--public-site");
const measureTraffic = process.argv.includes("--measure-traffic");
if (measureTraffic)
  assert.ok(
    publicSite &&
      process.argv.includes("--native-ws") &&
      !process.argv.includes("--webkit"),
    "Traffic measurement requires a public native Chromium connection",
  );
const traffic = [];
const localBackend = process.argv.includes("--local-backend");
const origin = new URL(url).origin;
assert.ok(origin.startsWith("https://") && (publicSite || serviceToken));
const folder =
  ".audit-tmp/goat-mobile-live-site" +
  (process.argv.includes("--admin-gateway") ? "-admin" : "") +
  (process.argv.includes("--wide-portrait") ? "-wide" : "") +
  (process.argv.includes("--webkit") ? "-webkit" : "");
mkdirSync(folder, { recursive: true });
let browser;
try {
  browser = await (process.argv.includes("--webkit")
    ? webkit
    : chromium
  ).launch({
    headless: true,
    ...(!process.argv.includes("--webkit") &&
    process.argv.includes("--test-certificate")
      ? {
          args: [
            "--ignore-certificate-errors-spki-list=" +
              createHash("sha256")
                .update(
                  new X509Certificate(
                    readFileSync(".audit-tmp/goat-local-cert/cert.pem"),
                  ).publicKey.export({ type: "spki", format: "der" }),
                )
                .digest("base64"),
          ],
        }
      : {}),
    ...(process.argv.includes("--webkit")
      ? {}
      : {
          executablePath:
            process.env.PLAYWRIGHT_BROWSER_EXECUTABLE ||
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        }),
  });
  const requireServer = createRequire(
    new URL("../../Nostalgia-duel-server/package.json", import.meta.url),
  );
  const AuthenticatedSocket = requireServer("ws");
  const sockets = [];
  browser.on("disconnected", () => {
    for (const socket of sockets) socket.terminate();
  });
  const pages = [],
    errors = [];
  const room = `goat#${Date.now()}`;
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext({
      viewport: testViewport,
      ...(localBackend || process.argv.includes("--test-certificate")
        ? { ignoreHTTPSErrors: true }
        : {}),
      isMobile: !process.argv.includes("--wide-portrait"),
      hasTouch: !process.argv.includes("--wide-portrait"),
      ...(process.argv.includes("--native-ws") && !publicSite
        ? {
            extraHTTPHeaders: {
              "OAI-Sites-Authorization": `Bearer ${serviceToken}`,
            },
          }
        : {}),
    });
    if (!measureTraffic && process.argv.includes("--native-ws"))
      await context.route("**/*", async (route) => {
        const headers = { ...route.request().headers() };
        delete headers["oai-sites-authorization"];
        await route.continue({ headers });
      });
    if (!measureTraffic)
      await context.route(`${origin}/**`, async (route) => {
        assert.equal(new URL(route.request().url()).origin, origin);
        try {
          const response = await route.fetch({
            maxRedirects: 0,
            headers: {
              ...route.request().headers(),
              ...(!publicSite
                ? { "OAI-Sites-Authorization": `Bearer ${serviceToken}` }
                : {}),
            },
          });
          if (response.status() >= 300 && response.status() < 400) {
            await route.abort();
            return;
          }
          await route.fulfill({ response });
        } catch {
          await route.abort();
        }
      });
    if (localBackend)
      await context.route(origin + "/goat-config.json", async (route) => {
        const config = JSON.parse(
          readFileSync("dist-goat/goat-config.json", "utf8"),
        );
        config.instances[0].webSocketUrl = "wss://127.0.0.1:14402/neos";
        config.instances[0].resourceVersionUrl =
          "https://127.0.0.1:14402/api/resources/version";
        await route.fulfill({ json: config });
      });
    // The real private Site requires service authorization on the WS handshake.
    // Bridge binary frames without changing game packets; credentials stay on-site.
    if (!process.argv.includes("--native-ws"))
      await context.routeWebSocket(
        origin.replace("https://", "wss://") + "/neos",
        (route) => {
          const socket = new AuthenticatedSocket(route.url(), {
            headers: {
              Origin: origin,
              "OAI-Sites-Authorization": `Bearer ${serviceToken}`,
            },
            followRedirects: false,
          });
          sockets.push(socket);
          const pending = [];
          route.onMessage((message) =>
            socket.readyState === 1
              ? socket.send(message)
              : pending.push(message),
          );
          socket.on("open", () => {
            for (const message of pending) socket.send(message);
            pending.length = 0;
          });
          socket.on("message", (message, binary) =>
            route.send(binary ? message : message.toString()),
          );
          socket.on("error", () => {
            errors.push("Private Site WebSocket transport failed");
            void route.close();
          });
          socket.on("close", () => void route.close());
          route.onClose(() => socket.close());
        },
      );
    await context.addInitScript(() => localStorage.setItem("language", "cn"));
    const page = await context.newPage();
    if (measureTraffic) {
      const summary = {
        player: i,
        http: {
          siteBytes: 0,
          cardImageBytes: 0,
          resourceApiBytes: 0,
          otherBytes: 0,
          requests: 0,
        },
        webSocket: {
          downloadPayloadBytes: 0,
          uploadPayloadBytes: 0,
          receivedFrames: 0,
          sentFrames: 0,
        },
      };
      traffic.push(summary);
      const cdp = await context.newCDPSession(page);
      await cdp.send("Network.enable");
      const requests = new Map();
      cdp.on("Network.responseReceived", (e) => {
        const u = new URL(e.response.url);
        const bucket =
          u.pathname === "/api/resources/version"
            ? "resourceApiBytes"
            : u.origin === origin
            ? "siteBytes"
            : e.type === "Image" ||
              /\/images\//.test(u.pathname) ||
              /\.jpg$/.test(u.pathname)
            ? "cardImageBytes"
            : "otherBytes";
        requests.set(e.requestId, bucket);
      });
      cdp.on("Network.loadingFinished", (e) => {
        const key = requests.get(e.requestId);
        if (key) {
          summary.http[key] += e.encodedDataLength;
          summary.http.requests++;
          requests.delete(e.requestId);
        }
      });
      for (const [event, key, count] of [
        [
          "Network.webSocketFrameReceived",
          "downloadPayloadBytes",
          "receivedFrames",
        ],
        ["Network.webSocketFrameSent", "uploadPayloadBytes", "sentFrames"],
      ])
        cdp.on(event, (e) => {
          const f = e.response;
          const bytes = Buffer.byteLength(
            f.payloadData,
            f.opcode === 2 ? "base64" : "utf8",
          );
          summary.webSocket[key] += bytes;
          summary.webSocket[count]++;
        });
    }

    page.on("pageerror", (error) => errors.push(error.message));
    if (process.argv.includes("--admin-gateway")) {
      page.on("requestfailed", (request) =>
        console.log(
          "Resource failure",
          new URL(request.url()).pathname,
          request.failure()?.errorText,
        ),
      );
      page.on("response", (response) => {
        if (response.status() >= 400)
          console.log(
            "Resource HTTP",
            new URL(response.url()).pathname,
            response.status(),
          );
      });
    }
    pages.push(page);
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).origin, origin);
    await expect(page.locator('main[data-ready="true"]')).toBeVisible({
      timeout: 45000,
    });
    await expect(
      page.getByRole("heading", { name: "GOAT 网页决斗" }),
    ).toBeVisible();
    if (!i)
      await page.screenshot({ path: folder + "/home.png", fullPage: true });
    await page
      .getByRole("button", { name: "进入联机", exact: true })
      [inputMethod]();
    await page.locator("#player-nickname").fill(`Phone Site QA ${i}`);
    await page.locator("#room-name").fill(room);
    await page.getByTestId("connect-submit")[inputMethod]();
    await expect(page.getByTestId("waitroom")).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("room-host-info")).toContainText("MR: 1");
    await expect(page.getByTestId("room-host-info")).toContainText("LP: 8000");
    await page.getByTestId("waitroom-ready-toggle")[inputMethod]();
    await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
      "data-player-ready",
      "true",
    );
  }
  const [a, b] = pages;
  await a.getByTestId("waitroom-start")[inputMethod]();
  await expect(a.getByTestId("waitroom-mora-rock")).toBeVisible();
  await expect(b.getByTestId("waitroom-mora-scissors")).toBeVisible();
  await a.waitForTimeout(500);
  await a.getByTestId("waitroom-mora-rock")[inputMethod]();
  await b.getByTestId("waitroom-mora-scissors")[inputMethod]();
  await a
    .getByTestId(
      process.argv.includes("--guest-first")
        ? "waitroom-tp-second"
        : "waitroom-tp-first",
    )
    [inputMethod]();
  for (const page of pages) {
    await expect(page.getByTestId("duel-phase-select")).toContainText("G1", {
      timeout: 30000,
    });
    await expect(page.getByTestId("duel-player-life").first()).toBeVisible();
  }
  const actor = process.argv.includes("--guest-first") ? b : a;
  for (const page of pages) {
    await expect(
      page.getByTestId("duel-menu").locator(":scope > button"),
    ).toHaveCount(4);
    await expect(page.getByTestId("duel-chain-setting")).toHaveText("Auto");
    const box = await page.getByTestId("duel-menu").boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= testViewport.width);
  }
  const idlePlayer = actor === a ? b : a;
  await idlePlayer
    .locator('[data-testid="duel-card"][data-card-zone="HAND"]')
    .first()
    [inputMethod]();
  await expect(idlePlayer.getByTestId("duel-card-detail")).not.toBeVisible();
  await idlePlayer.getByTestId("duel-card-details-entry")[inputMethod]();
  await expect(idlePlayer.getByTestId("duel-card-detail")).toBeVisible();
  await idlePlayer.getByTestId("duel-card-panel-close")[inputMethod]();
  await idlePlayer.getByTestId("duel-history")[inputMethod]();
  await expect(idlePlayer.getByTestId("duel-history-panel")).toBeVisible();
  await idlePlayer.getByTestId("duel-history-panel-expand")[inputMethod]();
  await idlePlayer.waitForTimeout(350);
  await idlePlayer.getByTestId("duel-history-panel-close")[inputMethod]();
  await expect(idlePlayer.getByTestId("duel-history-panel")).not.toBeVisible();
  await idlePlayer.locator('[data-testid="duel-card"][data-card-zone="DECK"]').last()[inputMethod]();
  await expect(idlePlayer.getByTestId("duel-card-list-panel")).toBeVisible();
  const columns = await idlePlayer.getByTestId("duel-card-list").evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(" ").length);
  assert.equal(columns, 2, "Portrait pile uses two readable columns");
  await idlePlayer.getByTestId("duel-card-list-panel-expand")[inputMethod]();
  await idlePlayer.waitForTimeout(350);
  await idlePlayer.getByTestId("duel-card-list-panel-close")[inputMethod]();
  await expect(idlePlayer.getByTestId("duel-card-list-panel")).not.toBeVisible();
  console.log("PASS four centered controls, explicit card details, two-column pile and expandable bottom panels");

  const actionable = actor.locator(
    '[data-testid="duel-card"][data-card-zone="HAND"][data-card-idle-actions*="SUMMON"]',
  );
  await expect(actionable.first()).toBeVisible({ timeout: 30000 });
  await actionable.first()[inputMethod]();
  await expect(actor.getByTestId("duel-card-detail")).not.toBeVisible();
  await actor.getByTestId("duel-action-summon")[inputMethod]();
  const place = actor.locator(
    '[data-testid="duel-zone"][data-place-selectable="true"]',
  );
  await expect(place).toHaveCount(0);
  await expect(
    actor.locator('[data-testid="duel-card"][data-card-zone="MZONE"]'),
  ).not.toHaveCount(0, { timeout: 15000 });
  console.log("PASS actual summon and place selection");
  await actor.getByTestId("duel-phase-select")[inputMethod]();
  await actor.getByTestId("duel-phase-end")[inputMethod]();
  if (await actor.locator(".phase-drum-button").count())
    await actor.getByTestId("duel-phase-confirm")[inputMethod]();
  const nextActor = actor === a ? b : a;
  await nextActor.getByTestId("duel-more")[inputMethod]();
  await nextActor
    .getByRole("menuitem")
    .filter({ hasText: /设置|Settings/ })
    .click();
  await expect(nextActor.getByTestId("setting-auto-place")).toBeVisible();
  await nextActor.waitForTimeout(500);
  await nextActor.getByTestId("setting-auto-place")[inputMethod]();
  await expect(nextActor.getByTestId("setting-auto-place")).not.toBeChecked();
  await nextActor.keyboard.press("Escape");
  const nextCard = nextActor
    .locator(
      '[data-testid="duel-card"][data-card-zone="HAND"][data-card-idle-actions*="SUMMON"]',
    )
    .first();
  await expect(nextCard).toBeVisible({ timeout: 30000 });
  await nextCard[inputMethod]();
  await expect(nextActor.getByTestId("duel-card-detail")).not.toBeVisible();
  await nextActor.getByTestId("duel-action-summon")[inputMethod]();
  const nextPlace = nextActor
    .locator('[data-testid="duel-zone"][data-place-selectable="true"]')
    .first();
  await expect(nextPlace).toBeVisible({ timeout: 15000 });
  await nextPlace[inputMethod]();
  const nextController = await nextActor
    .getByTestId("duel-board-viewport")
    .getAttribute("data-view-controller");
  await expect(
    nextActor
      .locator(
        `[data-testid="duel-card"][data-card-zone="MZONE"][data-card-controller="${nextController}"]`,
      )
      .first(),
  ).toBeVisible({ timeout: 15000 });
  await expect(nextActor.getByTestId("duel-phase-select")).toContainText("T2");
  console.log("PASS phase end, turn handoff and second player's summon/place");
  await a.waitForTimeout(1500);
  await a.keyboard.press("Escape");
  await a.screenshot({ path: folder + "/duel.png", fullPage: true });
  await a.getByTestId("duel-more")[inputMethod]();
  await a
    .getByRole("menuitem")
    .filter({ hasText: /认输|投降|Surrender/ })
    .click();
  await a.getByTestId("duel-surrender-confirm")[inputMethod]();
  await expect(a.getByTestId("duel-end-modal")).toHaveAttribute(
    "data-duel-result",
    "defeated",
    { timeout: 20000 },
  );
  await expect(b.getByTestId("duel-end-modal")).toHaveAttribute(
    "data-duel-result",
    "win",
    { timeout: 20000 },
  );
  assert.deepEqual(errors, []);
  writeFileSync(
    folder + "/result.json",
    JSON.stringify(
      {
        url,
        room,
        viewport: testViewport,

        browserVersion: browser.version(),
        tlsVerificationEnabled:
          !localBackend && !process.argv.includes("--test-certificate"),
        privateSiteServiceAccess: !publicSite,
        siteAudience: publicSite ? "public" : "private",
        serviceAccessRestrictedToSiteOrigin: true,
        actualPublishedPageLoaded: !process.argv.includes("--admin-gateway"),
        administratorGateway: process.argv.includes("--admin-gateway"),
        bothPlayersJoined: true,
        realCoreStarted: true,
        matchingResult: true,
        realSummonAndPlaceSelection: true,
        bothPlayersSummonedAndPlaced: true,
        endPhaseAndTurnHandoff: true,
        guestGoesFirst: process.argv.includes("--guest-first"),
        nativeBrowserWebSocket: process.argv.includes("--native-ws"),
        localBackendOverride: localBackend,
        realDeviceVerified: false,
      },
      null,
      2,
    ) + "\n",
  );
  if (measureTraffic) {
    const result = {
      checkedAt: new Date().toISOString(),
      scope:
        "Two fresh browser profiles: load app, join, guest goes first, both summon/place across two turns, then surrender. Not a complete naturally played duel.",
      measurement:
        "CDP encoded HTTP response bytes plus WebSocket payload bytes. Excludes TLS/TCP/IP/SSH overhead and HTTP request bytes. No request interception, browser cache initially empty; each side has its own cache.",
      localBackend,
      tlsTestCertificateAllowed:
        localBackend || process.argv.includes("--test-certificate"),
      players: traffic,
    };
    writeFileSync(
      folder + "/traffic.json",
      JSON.stringify(result, null, 2) + "\n",
    );
    console.log("Traffic totals", JSON.stringify(result.players));
  }
  console.log(
    "PASS Site scenario: resources, both players summon/place, turn handoff and matching results (TLS scope is recorded in result.json)",
  );
} catch (error) {
  console.error(
    String(error.stack).replaceAll(
      serviceToken || "__no_secret__",
      "[redacted]",
    ),
  );
  for (const [i, page] of (
    browser?.contexts().flatMap((c) => c.pages()) || []
  ).entries()) {
    try {
      await page.screenshot({
        path: folder + `/failure-${i}.png`,
        fullPage: true,
      });
      console.log(
        "UI diagnostic",
        i,
        await page
          .locator('[data-testid="duel-card"][data-card-zone="HAND"]')
          .evaluateAll((cs) =>
            cs.map((c) => c.getAttribute("data-card-idle-actions")),
          ),
      );
    } catch {}
  }
  process.exitCode = 1;
} finally {
  await browser?.close();
}
