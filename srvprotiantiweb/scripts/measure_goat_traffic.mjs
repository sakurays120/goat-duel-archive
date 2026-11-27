import { spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync, symlinkSync } from "node:fs";
import { resolve } from "node:path";
import https from "node:https";
import http from "node:http";
import net from "node:net";
import { stopChild, waitForTcp } from "./tunnel_support.mjs";
const site = "https://goat-phone-test-sakurays120.vinouslark5.chatgpt.site";
for (const port of [17706, 14002, 17922, 14000, 14402])
  await new Promise((done, fail) => {
    const probe = net.connect(port, "127.0.0.1");
    probe.once("connect", () => {
      probe.destroy();
      fail(
        Error(
          `Port ${port} is occupied; do not run measurement alongside a live test service`,
        ),
      );
    });
    probe.once("error", (error) =>
      error.code === "ECONNREFUSED" ? done() : fail(error),
    );
  });
const runtime = resolve(".audit-tmp/goat-traffic/" + Date.now());
const root = resolve(".audit-tmp/goat-mobile-server");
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
  ALLOWED_ORIGINS: site,
});
const log = openSync(resolve(runtime, "server-private.log"), "a", 0o600);
const child = spawn(
  process.execPath,
  [resolve("scripts/goat_mobile_server.cjs")],
  { cwd: runtime, env, stdio: ["ignore", log, log] },
);
let proxy, qa;
const connections = new Set();
try {
  await waitForTcp(17922, child, 30000);
  await waitForTcp(14002, child);
  proxy = https.createServer(
    {
      key: readFileSync(".audit-tmp/goat-local-cert/key.pem"),
      cert: readFileSync(".audit-tmp/goat-local-cert/cert.pem"),
    },
    (req, res) => {
      if (req.url !== "/api/resources/version" || req.method !== "GET") {
        res.writeHead(404);
        res.end();
        return;
      }
      const r = http.get(
        "http://127.0.0.1:17922/api/resources/version",
        (up) => {
          res.writeHead(up.statusCode, {
            ...up.headers,
            "access-control-allow-origin": site,
          });
          up.pipe(res);
        },
      );
      r.on("error", () => {
        res.writeHead(502);
        res.end();
      });
    },
  );
  proxy.on("upgrade", (req, socket, head) => {
    if (req.url !== "/neos" || req.headers.origin !== site) {
      socket.destroy();
      return;
    }
    const up = net.connect(14002, "127.0.0.1");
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
  qa = spawn(
    process.execPath,
    [
      "scripts/goat_mobile_site_browser.mjs",
      "--public-site",
      "--native-ws",
      "--guest-first",
      "--measure-traffic",
      "--local-backend",
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  qa.stdin.end(JSON.stringify({ url: site, serviceToken: "" }) + "\n");
  const code = await new Promise((done, fail) => {
    qa.once("error", fail);
    qa.once("exit", done);
  });
  if (code !== 0) throw Error("Traffic scenario failed");
} finally {
  if (qa) await stopChild(qa);
  for (const s of connections) s.destroy();
  proxy?.closeAllConnections();
  proxy?.close();
  await stopChild(child);
}
