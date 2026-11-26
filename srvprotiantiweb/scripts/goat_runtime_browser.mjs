import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import tls from "node:tls";
import net from "node:net";
import { expect } from "@playwright/test";
import { startGoatBrowserRuntime } from "./support/goat_browser_runtime.mjs";
const file = "dist-goat/goat-config.json",
  original = readFileSync(file),
  config = JSON.parse(original),
  folder = ".audit-tmp/goat-runtime";
mkdirSync(folder, { recursive: true });
const basePath = process.argv.includes("--subpath") ? "/goat-client/" : "/";
const siteUrl = `http://127.0.0.1:4174${basePath}`;
const runtime = await startGoatBrowserRuntime({ basePath }),
  sockets = new Set(),
  pages = [],
  actions = [];
const gateway = tls.createServer(
  {
    key: readFileSync(".audit-tmp/goat-local-cert/key.pem"),
    cert: readFileSync(".audit-tmp/goat-local-cert/cert.pem"),
  },
  (socket) => {
    const upstream = net.connect(14102, "127.0.0.1");
    for (const peer of [socket, upstream]) {
      sockets.add(peer);
      peer.on("error", () => {
        socket.destroy();
        upstream.destroy();
      });
      peer.on("close", () => sockets.delete(peer));
    }
    socket.pipe(upstream).pipe(socket);
  },
);
const save = (value) =>
  writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
async function page() {
  const context = await runtime.browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 1440, height: 900 },
  });
  await context.addInitScript(() => {
    localStorage.setItem("language", "cn");
    window.__socketUrls = [];
    const Original = window.WebSocket;
    window.WebSocket = class extends Original {
      constructor(url, protocols) {
        super(url, protocols);
        window.__socketUrls.push(String(url));
      }
    };
  });
  const p = await context.newPage();
  p.setDefaultTimeout(10000);
  pages.push(p);
  return p;
}
async function enter(p, name, room) {
  await p.goto(siteUrl, { waitUntil: "domcontentloaded" });
  await expect(p.locator('main[data-ready="true"]')).toBeVisible({
    timeout: 45000,
  });
  await p.getByRole("button", { name: "进入联机", exact: true }).click();
  await p.locator("#player-nickname").fill(name);
  await p.locator("#room-name").fill(room);
  await p.getByTestId("connect-submit").click();
  await expect(p.getByTestId("waitroom")).toBeVisible({ timeout: 20000 });
  await p.getByTestId("waitroom-ready-toggle").click();
  await expect(p.getByTestId("waitroom-ready-toggle")).toHaveAttribute(
    "data-player-ready",
    "true",
  );
}
try {
  await new Promise((done) => gateway.listen(14403, "127.0.0.1", done));
  save({ ...config, schemaVersion: 99 });
  const invalid = await page();
  await invalid.goto(siteUrl);
  await expect(invalid.locator('[data-config-error="true"]')).toBeVisible();
  assert.deepEqual(await invalid.evaluate(() => window.__socketUrls), []);
  actions.push("invalid runtime schema prevents app and WebSocket startup");
  save(config);
  const a = await page(),
    room = `goat#${Date.now()}`;
  await enter(a, "Runtime original", room);
  const next = structuredClone(config);
  next.revision = "migration-candidate-v1";
  const candidate = {
    ...next.instances[0],
    id: "candidate",
    name: "Local migration candidate",
    webSocketUrl: "wss://127.0.0.1:14403",
    resourceVersionUrl: "http://127.0.0.1:18022/api/resources/version",
  };
  next.instances.push(candidate);
  next.selectedInstanceId = "candidate";
  save(next);
  assert.deepEqual(await a.evaluate(() => window.__socketUrls), [
    "wss://127.0.0.1:14402",
  ]);
  assert.equal(
    await a.evaluate(() => {
      try {
        window.__GOAT_RUNTIME_CONFIG__.instances[0].webSocketUrl =
          "wss://wrong.example/";
      } catch {}
      return window.__GOAT_RUNTIME_CONFIG__.instances[0].webSocketUrl;
    }),
    config.instances[0].webSocketUrl,
  );
  const b = await page(),
    c = await page();
  await enter(b, "Runtime candidate B", room);
  await enter(c, "Runtime candidate C", room);
  assert.deepEqual(await b.evaluate(() => window.__socketUrls), [
    "wss://127.0.0.1:14403",
  ]);
  await expect(a.getByTestId("waitroom")).not.toContainText(
    "Runtime candidate B",
  );
  await b.getByTestId("waitroom-start").click();
  await b.getByTestId("waitroom-mora-rock").click();
  await c.getByTestId("waitroom-mora-scissors").click();
  await b.getByTestId("waitroom-tp-first").click();
  await expect(
    b.locator(
      '[data-testid="duel-card"][data-card-zone="HAND"]:not([data-card-code="0"])',
    ),
  ).toHaveCount(6, { timeout: 30000 });
  actions.push(
    "runtime update connects new pages to an independent GOAT process and starts a real duel without rebuilding",
  );
  await expect(a.getByTestId("waitroom")).toBeVisible();
  assert.deepEqual(await a.evaluate(() => window.__socketUrls), [
    "wss://127.0.0.1:14402",
  ]);
  actions.push(
    "original page keeps its frozen instance and ignores later config edits",
  );
  save(config);
  const d = await page();
  await enter(d, "Runtime rollback D", room);
  await expect(a.getByTestId("waitroom")).toContainText("Runtime rollback D");
  assert.deepEqual(await d.evaluate(() => window.__socketUrls), [
    "wss://127.0.0.1:14402",
  ]);
  actions.push(
    "restoring the previous config returns new pages to the original process without rebuilding",
  );
  const maintenance = structuredClone(config);
  maintenance.instances[0].maintenance = true;
  save(maintenance);
  const m = await page();
  await m.goto(siteUrl);
  await expect(m.locator('main[data-ready="true"]')).toBeVisible({
    timeout: 45000,
  });
  await m.getByRole("button", { name: "进入联机", exact: true }).click();
  await m.locator("#player-nickname").fill("Maintenance");
  await m.locator("#room-name").fill("goat#1234");
  await m.getByTestId("connect-submit").click();
  await expect(
    m.getByText("服务器正在维护，请稍后重新打开页面。", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(await m.evaluate(() => window.__socketUrls), []);
  actions.push("maintenance mode prevents joining without any duel connection");
  writeFileSync(
    folder + "/result.json",
    JSON.stringify(
      { actions, independentLocalProcesses: true, productionVerified: false },
      null,
      2,
    ) + "\n",
  );
  console.log("PASS " + actions.join("; "));
} catch (error) {
  console.error(error.stack);
  console.error("Completed:", actions);
  process.exitCode = 1;
  for (const [i, p] of pages.entries())
    await p
      .screenshot({ path: `${folder}/failure-${i}.png`, fullPage: true })
      .catch(() => {});
} finally {
  writeFileSync(file, original);
  for (const socket of sockets) socket.destroy();
  gateway.close();
  await runtime.close();
}
process.exit(process.exitCode ?? 0);
