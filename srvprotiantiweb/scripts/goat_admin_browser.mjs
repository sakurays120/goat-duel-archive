import { spawn, execFileSync } from "node:child_process";
import {
  mkdirSync,
  openSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { resolve } from "node:path";
import https from "node:https";
import http from "node:http";
import net from "node:net";
import assert from "node:assert/strict";
import { stopChild, waitForTcp } from "./tunnel_support.mjs";
const origin = "https://127.0.0.1:14402",
  runtime = resolve(".audit-tmp/goat-admin-browser/" + Date.now()),
  root = resolve(".audit-tmp/goat-mobile-server");
for (const port of [17706, 14002, 17922, 14000, 14402, 18400])
  await new Promise((done, fail) => {
    const s = net.connect(port, "127.0.0.1");
    s.on("connect", () => {
      s.destroy();
      fail(
        Error(`Port ${port} occupied; stop the separate test service first`),
      );
    });
    s.on("error", (e) => (e.code === "ECONNREFUSED" ? done() : fail(e)));
  });
mkdirSync(runtime, { recursive: true, mode: 0o700 });
for (const name of ["vendor", "dist"])
  symlinkSync(resolve(root, name), resolve(runtime, name), "dir");
const env = Object.fromEntries(
  ["PATH", "HOME", "TMPDIR", "LANG"]
    .filter((k) => process.env[k])
    .map((k) => [k, process.env[k]]),
);
Object.assign(env, {
  NODE_ENV: "production",
  USE_REDIS: "false",
  RANK_ENABLED: "false",
  NOSTALGIA_PROFILE: "goat",
  GOAT_MOBILE_SERVER_ROOT: root,
  RESOURCES_DIR: resolve("../Nostalgia-duel-server/nostalgia-resources"),
  YGOPRO_PORT: "17706",
  YGOPRO_WEBSOCKET_PORT: "14002",
  HTTP_PORT: "17922",
  WEBSOCKET_PORT: "14000",
  ALLOWED_ORIGINS: origin,
});
const log = openSync(resolve(runtime, "server-private.log"), "a", 0o600),
  children = [],
  connections = new Set();
let proxy;
try {
  const server = spawn(
    process.execPath,
    [resolve("scripts/goat_mobile_server.cjs")],
    { cwd: runtime, env, stdio: ["ignore", log, log] },
  );
  children.push(server);
  await waitForTcp(17922, server, 30000);
  await waitForTcp(14002, server);
  execFileSync(process.execPath, ["deployment/goat-admin/healthcheck.cjs"], {
    stdio: "pipe",
  });
  execFileSync(process.execPath, [
    "deployment/goat-admin/render-routes.mjs",
    "dist-goat/goat-config.json",
    resolve(runtime, "goat.routes"),
  ]);
  writeFileSync(
    resolve(runtime, "Caddyfile"),
    readFileSync("deployment/goat-admin/Caddyfile.proxy", "utf8").replace(
      "http://:8080",
      "http://127.0.0.1:18400",
    ),
  );
  const caddyEnv = {
    ...env,
    GOAT_PUBLIC_ORIGIN: origin,
    GOAT_WS_ORIGIN: origin.replace("https://", "wss://"),
    GOAT_STATIC_ROOT: resolve("dist-goat"),
    GOAT_WS_UPSTREAM: "127.0.0.1:14002",
    GOAT_HTTP_UPSTREAM: "127.0.0.1:17922",
    XDG_CONFIG_HOME: runtime,
    XDG_DATA_HOME: runtime,
  };
  const caddy = spawn(
    resolve(".audit-tmp/tools/caddy/caddy"),
    [
      "run",
      "--config",
      resolve(runtime, "Caddyfile"),
      "--adapter",
      "caddyfile",
    ],
    { env: caddyEnv, stdio: ["ignore", log, log] },
  );
  children.push(caddy);
  await waitForTcp(18400, caddy);
  for (const path of ["/admin", "/.env", "/config", "/api/rooms"])
    assert.equal((await fetch("http://127.0.0.1:18400" + path)).status, 404);
  assert.equal(
    (await fetch("http://127.0.0.1:18400/api/resources/version?bad=1")).status,
    400,
  );
  assert.equal(
    (
      await fetch("http://127.0.0.1:18400/api/resources/version", {
        headers: { Origin: "https://wrong.example" },
      })
    ).status,
    403,
  );
  const pin = JSON.parse(readFileSync("src/variant/goat-resources.json"));
  const resource = await fetch(
    "http://127.0.0.1:18400/environment/goat-200504-v1/zh-CN/cards.cdb",
  );
  assert.equal(resource.headers.get("Content-Encoding"), "gzip");
  const bytes = await resource.arrayBuffer();
  const { createHash } = await import("node:crypto");
  assert.equal(
    createHash("sha256").update(Buffer.from(bytes)).digest("hex"),
    pin.files["zh-CN/cards.cdb"].sha256,
  );
  const cssName = readdirSync("dist-goat/assets").find((name) =>
    name.endsWith(".css"),
  );
  const css = await fetch("http://127.0.0.1:18400/assets/" + cssName);
  console.log("CSS probe", css.status, css.headers.get("Content-Type"));
  console.log(
    "PASS real administrator gateway: resource pins, gzip HTTP byte identity, forbidden routes/query/origin",
  );
  proxy = https.createServer(
    {
      key: readFileSync(".audit-tmp/goat-local-cert/key.pem"),
      cert: readFileSync(".audit-tmp/goat-local-cert/cert.pem"),
    },
    (req, res) => {
      const up = http.request(
        {
          hostname: "127.0.0.1",
          port: 18400,
          path: req.url,
          method: req.method,
          headers: req.headers,
        },
        (response) => {
          res.writeHead(response.statusCode, response.headers);
          response.pipe(res);
        },
      );
      up.on("error", () => {
        res.writeHead(502);
        res.end();
      });
      req.pipe(up);
    },
  );
  proxy.on("upgrade", (req, socket, head) => {
    const up = net.connect(18400, "127.0.0.1");
    for (const s of [socket, up]) {
      connections.add(s);
      s.on("error", () => {
        socket.destroy();
        up.destroy();
      });
      s.on("close", () => {
        connections.delete(s);
        socket.destroy();
        up.destroy();
      });
    }
    up.on("connect", () => {
      up.write(
        `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n` +
          Object.entries(req.headers)
            .map(([k, v]) => `${k}: ${v}`)
            .join("\r\n") +
          "\r\n\r\n",
      );
      if (head.length) up.write(head);
      socket.pipe(up).pipe(socket);
    });
  });
  await new Promise((done, fail) => {
    proxy.once("error", fail);
    proxy.listen(14402, "127.0.0.1", done);
  });
  const qa = spawn(
    process.execPath,
    [
      "scripts/goat_mobile_site_browser.mjs",
      "--public-site",
      "--native-ws",
      "--guest-first",
      ...process.argv.filter(
        (arg) => arg === "--wide-portrait" || arg.startsWith("--size="),
      ),
      ...(process.argv.includes("--webkit")
        ? ["--webkit"]
        : ["--measure-traffic"]),
      "--test-certificate",
      "--admin-gateway",
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  children.push(qa);
  qa.stdin.end(JSON.stringify({ url: origin, serviceToken: "" }) + "\n");
  const code = await new Promise((done, fail) => {
    qa.once("error", fail);
    qa.once("exit", done);
  });
  if (code !== 0) throw Error("Administrator browser scenario failed");
} finally {
  for (const child of children.reverse()) await stopChild(child);
  for (const s of connections) s.destroy();
  proxy?.closeAllConnections();
  proxy?.close();
}
