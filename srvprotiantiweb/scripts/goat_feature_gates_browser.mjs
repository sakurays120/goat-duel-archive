import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { startGoatBrowserRuntime } from "./support/goat_browser_runtime.mjs";
const file = "dist-goat/goat-config.json",
  original = readFileSync(file),
  config = JSON.parse(original),
  folder = ".audit-tmp/goat-feature-gates";
mkdirSync(folder, { recursive: true });
const runtime = await startGoatBrowserRuntime(),
  actions = [];
try {
  const context = await runtime.browser.newContext({ ignoreHTTPSErrors: true });
  await context.addInitScript(() => {
    localStorage.setItem("language", "cn");
    window.__sockets = [];
    const Native = WebSocket;
    window.WebSocket = class extends Native {
      constructor(url, protocols) {
        super(url, protocols);
        window.__sockets.push(String(url));
      }
    };
  });
  config.instances.find(
    (item) => item.id === config.selectedInstanceId,
  ).features.spectating = false;
  writeFileSync(file, JSON.stringify(config));
  const page = await context.newPage();
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("http://127.0.0.1:4174/#/match?room=goat%231234&spectate=1", {
    waitUntil: "domcontentloaded",
  });
  await expect(
    page.getByText("当前实例暂未开放观战。", { exact: true }),
  ).toBeVisible({ timeout: 45000 });
  assert.deepEqual(await page.evaluate(() => window.__sockets), []);
  actions.push(
    "disabled spectating gives a clear error and opens no duel connection",
  );
  for (const route of ["practice", "replays", "replay-import", "entry"]) {
    requests.length = 0;
    await page.goto(`http://127.0.0.1:4174/#/${route}`, {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByTestId("page-load-error")).toContainText(
      "当前 GOAT 测试版暂未开放此功能",
      { timeout: 20000 },
    );
    assert.deepEqual(await page.evaluate(() => window.__sockets), []);
    assert.ok(
      !requests.some((url) =>
        /\/replay\/|\/ocgcore\.(js|wasm)|\/(cards|scripts)\.data/.test(url),
      ),
      `disabled route ${route} fetched an offline core`,
    );
    actions.push(
      `direct ${route} route blocked without duel connection or offline core download`,
    );
  }
  writeFileSync(
    folder + "/result.json",
    JSON.stringify({ actions, productionVerified: false }, null, 2) + "\n",
  );
  console.log("PASS " + actions.join("; "));
} catch (error) {
  console.error(error.stack);
  process.exitCode = 1;
} finally {
  writeFileSync(file, original);
  await runtime.close();
}
process.exit(process.exitCode ?? 0);
