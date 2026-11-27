import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  cpSync,
  readFileSync,
  mkdirSync,
  openSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
import {
  defaultGoatRuntimeConfig,
  goatRuntimeValidator,
} from "./goat_runtime_config.mjs";
import {
  startNginxGateway,
  startQuickTunnel,
  stopChild,
  waitForTcp,
} from "./tunnel_support.mjs";
import { startMobileSshTunnel } from "./support/goat_mobile_tunnel.mjs";
import { prepareGoatMobileSite } from "./support/prepare_goat_mobile_site.mjs";
import { goatMobileGateway } from "./support/goat_mobile_gateway.mjs";

const connector = process.env.GOAT_MOBILE_CONNECTOR || "tunnl";
assert.ok(["cloudflare", "localhost-run", "tunnl"].includes(connector));
const origin = new URL(process.env.GOAT_MOBILE_FRONTEND_ORIGIN).origin;
assert.ok(
  origin.startsWith("https://"),
  "A secure frontend origin is required",
);
const serverRoot = resolve(
  process.env.GOAT_MOBILE_SERVER_ROOT || ".audit-tmp/goat-mobile-server",
);
const siteDirectory = resolve(
  process.env.GOAT_MOBILE_SITE_DIRECTORY || "../goat-phone-test",
);
const runtime = resolve(`.audit-tmp/goat-mobile-test/${Date.now()}`);
mkdirSync(runtime, { recursive: true, mode: 0o700 });
for (const name of ["vendor", "dist"])
  symlinkSync(resolve(serverRoot, name), resolve(runtime, name), "dir");
const children = [];
let stopping = false;
const stop = async () => {
  if (stopping) return;
  stopping = true;
  for (const child of [...children].reverse()) await stopChild(child);
};
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => void stop().then(() => process.exit(0)));

try {
  // Explicit allowlist: do not inherit dotenv, DB credentials or NODE_OPTIONS.
  const env = Object.fromEntries(
    ["PATH", "HOME", "TMPDIR", "LANG"]
      .filter((key) => process.env[key])
      .map((key) => [key, process.env[key]]),
  );
  Object.assign(env, {
    NODE_ENV: "production",
    USE_REDIS: "false",
    RANK_ENABLED: "false",
    NOSTALGIA_PROFILE: "goat",
    GOAT_MOBILE_SERVER_ROOT: serverRoot,
    RESOURCES_DIR: resolve(
      process.env.GOAT_MOBILE_RESOURCES_ROOT ||
        "../Nostalgia-duel-server/nostalgia-resources",
    ),
    YGOPRO_PORT: "17706",
    YGOPRO_WEBSOCKET_PORT: "14002",
    HTTP_PORT: "17922",
    WEBSOCKET_PORT: "14000",
    ALLOWED_ORIGINS: `${origin},http://127.0.0.1:4174`,
    RATE_LIMIT_ENABLED: "true",
    RATE_LIMIT: "120",
    RATE_LIMIT_WINDOW: "60000",
  });
  const serverLog = openSync(
    resolve(runtime, "server-private.log"),
    "a",
    0o600,
  );
  const server = spawn(
    process.execPath,
    [resolve("scripts/goat_mobile_server.cjs")],
    { cwd: runtime, env, stdio: ["ignore", serverLog, serverLog] },
  );
  children.push(server);
  server.on("error", () => {});
  await waitForTcp(17922, server, 30000);
  await waitForTcp(14002, server);
  const bundled = await build({
    entryPoints: ["src/variant/goatCompatibility.ts"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
  });
  const { assertGoatServerResources } = await import(
    `data:text/javascript;base64,${Buffer.from(
      bundled.outputFiles[0].text,
    ).toString("base64")}`
  );
  const resources = await (
    await fetch("http://127.0.0.1:17922/api/resources/version")
  ).json();
  assertGoatServerResources(resources);
  const gateway = await startNginxGateway({
    runtime,
    gatewayPort: 18400,
    upstreamPort: 14002,
    configuration: goatMobileGateway({
      gatewayPort: 18400,
      webSocketPort: 14002,
      resourcePort: 17922,
      origins: [origin, "http://127.0.0.1:4174"],
      connector,
    }),
  });
  children.push(gateway);
  console.log(
    "Isolated GOAT server ready on loopback; normal random shuffle, no account database or ranking.",
  );
  const tunnel = await (connector !== "cloudflare"
    ? startMobileSshTunnel
    : startQuickTunnel)({ runtime, gatewayPort: 18400, connector });
  children.push(tunnel.child);
  const publicOrigin = new URL(tunnel.url.replace("wss://", "https://")).origin;
  const response = await fetch(`${publicOrigin}/api/resources/version`, {
    headers: { Origin: origin },
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(
    response.status,
    200,
    "Public resource metadata must be reachable",
  );
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assertGoatServerResources(await response.json());
  const config = defaultGoatRuntimeConfig({
    VITE_DUEL_WS_URL: tunnel.url,
    VITE_GOAT_RESOURCE_VERSION_URL: `${publicOrigin}/api/resources/version`,
  });
  config.revision = `goat-mobile-${Date.now()}`;
  config.instances[0].name = "GOAT 手机测试服（临时）";
  const validate = await goatRuntimeValidator();
  const configPath = resolve(runtime, "goat-config.json");
  writeFileSync(configPath, JSON.stringify(validate(config), null, 2) + "\n");
  const log = openSync(resolve(runtime, "client-build.log"), "a", 0o600);
  const buildChild = spawn(
    process.execPath,
    ["scripts/build_goat_client.mjs"],
    {
      env: { ...process.env, GOAT_RUNTIME_CONFIG_PATH: configPath },
      stdio: ["ignore", log, log],
    },
  );
  children.push(buildChild);
  await new Promise((done, fail) => {
    buildChild.once("error", fail);
    buildChild.once("exit", (code) =>
      code === 0
        ? done()
        : fail(Error("Mobile client build failed; inspect private build log")),
    );
  });
  cpSync(resolve("dist-goat"), resolve(siteDirectory, "dist"), {
    recursive: true,
  });
  if (connector === "tunnl")
    await prepareGoatMobileSite({siteDirectory, origin, backendOrigin: publicOrigin});
  const state = {
    schemaVersion: 1,
    pid: process.pid,
    startedAt: new Date().toISOString(),
    frontendOrigin: origin,
    backendOrigin: publicOrigin,
    webSocketUrl: tunnel.url,
    runtimeDirectory: runtime,
    ruleRevision: config.environment.resourceRevision,
    configRevision: config.revision,
    temporary: true,
    connector,
    randomSeedOverride: false,
    ranking: false,
    persistence: false,
    deviceVerified: false,
    frontendRelay: connector === "tunnl",
  };
  writeFileSync(
    resolve(runtime, "state.json"),
    JSON.stringify(state, null, 2) + "\n",
  );
  writeFileSync(
    resolve(".audit-tmp/goat-mobile-test/current.json"),
    JSON.stringify(state, null, 2) + "\n",
  );
  for (const child of [server, gateway, tunnel.child]) {
    child.once("exit", () => {
      if (stopping) return;
      state.status = "offline";
      const currentPath = resolve(".audit-tmp/goat-mobile-test/current.json");
      if (JSON.parse(readFileSync(currentPath, "utf8")).pid === process.pid)
        writeFileSync(currentPath, JSON.stringify(state, null, 2) + "\n");
      console.error("Mobile test service stopped; restart and republish before use.");
      void stop().then(() => process.exit(1));
    });
  }
  console.log(
    JSON.stringify({ status: "ready-for-frontend-publication", ...state }),
  );
} catch (error) {
  console.error(error.message);
  await stop();
  process.exitCode = 1;
}
