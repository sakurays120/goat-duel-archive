import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, expect } from "@playwright/test";

// Service access is read from hidden stdin, never stored or forwarded off-site.
if (process.stdin.isTTY) process.stdin.setRawMode(true);
console.log("Ready for private Site QA JSON on stdin (input is hidden).");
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
const origin = new URL(url).origin;
assert.ok(origin.startsWith("https://") && serviceToken);
const folder = ".audit-tmp/goat-mobile-live-site";
mkdirSync(folder, { recursive: true });
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.PLAYWRIGHT_BROWSER_EXECUTABLE ||
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  });
  const requireServer = createRequire(new URL("../../Nostalgia-duel-server/package.json", import.meta.url));
  const AuthenticatedSocket = requireServer("ws");
  const sockets = [];
  browser.on("disconnected",()=>{for(const socket of sockets)socket.terminate();});
  const pages = [],
    errors = [];
  const room = `goat#${Date.now()}`;
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await context.route(`${origin}/**`, async (route) => {
      assert.equal(new URL(route.request().url()).origin, origin);
      try {
        const response = await route.fetch({
          maxRedirects: 0,
          headers: {
            ...route.request().headers(),
            "OAI-Sites-Authorization": `Bearer ${serviceToken}`,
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
    // The real private Site requires service authorization on the WS handshake.
    // Bridge binary frames without changing game packets; credentials stay on-site.
    await context.routeWebSocket(origin.replace("https://", "wss://") + "/neos", (route) => {
      const socket = new AuthenticatedSocket(route.url(), {
        headers: { Origin: origin, "OAI-Sites-Authorization": `Bearer ${serviceToken}` },
        followRedirects: false,
      });
      sockets.push(socket);
      const pending=[];
      route.onMessage((message)=>socket.readyState===1 ? socket.send(message) : pending.push(message));
      socket.on("open",()=>{for(const message of pending)socket.send(message);pending.length=0;});
      socket.on("message",(message,binary)=>route.send(binary?message:message.toString()));
      socket.on("error",()=>{errors.push("Private Site WebSocket transport failed");void route.close();});
      socket.on("close",()=>void route.close());
      route.onClose(()=>socket.close());
    });
    await context.addInitScript(() => localStorage.setItem("language", "cn"));
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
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
    await page.getByRole("button", { name: "进入联机", exact: true }).tap();
    await page.locator("#player-nickname").fill(`Phone Site QA ${i}`);
    await page.locator("#room-name").fill(room);
    await page.getByTestId("connect-submit").tap();
    await expect(page.getByTestId("waitroom")).toBeVisible({ timeout: 30000 });
    await expect(page.getByTestId("room-host-info")).toContainText("MR: 1");
    await expect(page.getByTestId("room-host-info")).toContainText("LP: 8000");
    await page.getByTestId("waitroom-ready-toggle").tap();
    await expect(page.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
      "data-player-ready",
      "true",
    );
  }
  const [a, b] = pages;
  await a.getByTestId("waitroom-start").tap();
  await a.getByTestId("waitroom-mora-rock").tap();
  await b.getByTestId("waitroom-mora-scissors").tap();
  await a.getByTestId("waitroom-tp-first").tap();
  for (const page of pages) {
    await expect(page.getByTestId("goat-phase-badge")).toContainText("G1", {
      timeout: 30000,
    });
    await expect(page.getByTestId("duel-player-life").first()).toBeVisible();
  }
  await a.screenshot({ path: folder + "/duel.png", fullPage: true });
  await a.getByTestId("duel-surrender").tap();
  await a.getByTestId("duel-surrender-confirm").tap();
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
        viewport: { width: 390, height: 844 },
        browserVersion: browser.version(),
        tlsVerificationEnabled: true,
        privateSiteServiceAccess: true,
        serviceAccessRestrictedToSiteOrigin: true,
        actualPublishedPageLoaded: true,
        bothPlayersJoined: true,
        realCoreStarted: true,
        matchingResult: true,
        realDeviceVerified: false,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "PASS published private Site: real resources, two touch players, GOAT MR1/8000LP, real Core start and matching results; TLS validation enabled",
  );
} catch (error) {
  console.error(String(error.stack).replaceAll(serviceToken, "[redacted]"));
  process.exitCode = 1;
} finally {
  await browser?.close();
}
