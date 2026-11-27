import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import http from "node:http";
import { resolve } from "node:path";
import { goatMobileGateway } from "./support/goat_mobile_gateway.mjs";
import { startNginxGateway, stopChild } from "./tunnel_support.mjs";

mkdirSync(".audit-tmp", { recursive: true });
const runtime = mkdtempSync(resolve(".audit-tmp/mobile-gateway-test-"));
const origin = "https://phone.example.com";
let gateway;
const api = http.createServer((request, response) => {
  assert.equal(request.url, "/api/resources/version");
  response.setHeader("Content-Type", "application/json");
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.end(JSON.stringify({ fixture: "read-only-resource-identity" }));
});
let forwarded;
api.on("upgrade", (request, socket) => {
  forwarded = request.headers["x-forwarded-for"];
  const accept = createHash("sha1")
    .update(
      request.headers["sec-websocket-key"] +
        "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
    )
    .digest("base64");
  socket.end(
    `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
});
const upgrade = (url, headers) =>
  new Promise((done, fail) => {
    const request = http.request(url, {
      headers: {
        Origin: origin,
        Upgrade: "websocket",
        Connection: "Upgrade",
        "Sec-WebSocket-Version": "13",
        "Sec-WebSocket-Key": Buffer.from("0123456789abcdef").toString("base64"),
        ...headers,
      },
    });
    request.setTimeout(10000, () =>
      request.destroy(Error("Upgrade timed out")),
    );
    request.on("error", fail);
    request.on("response", (response) => {
      response.resume();
      done(response.statusCode);
    });
    request.on("upgrade", (response, socket) => {
      socket.destroy();
      done(response.statusCode);
    });
    request.end();
  });
const listen = (server) =>
  new Promise((done) =>
    server.listen(0, "127.0.0.1", () => done(server.address().port)),
  );
try {
  const port = await listen(api);
  const reservation = http.createServer();
  const gatewayPort = await listen(reservation);
  await new Promise((done) => reservation.close(done));
  const configuration = goatMobileGateway({
    gatewayPort,
    webSocketPort: port,
    resourcePort: port,
    origins: [origin],
  });
  gateway = await startNginxGateway({
    runtime,
    gatewayPort,
    upstreamPort: port,
    configuration,
  });
  const base = `http://127.0.0.1:${gatewayPort}`;
  const resource = `${base}/api/resources/version`;
  const response = await fetch(resource, { headers: { Origin: origin } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    fixture: "read-only-resource-identity",
  });
  assert.equal((await fetch(resource)).status, 403);
  assert.equal(
    (
      await fetch(resource, {
        headers: { Origin: "https://untrusted.example" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await fetch(resource, {
        method: "POST",
        headers: { Origin: origin },
        body: "{}",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await fetch(resource + "?url=https://untrusted.example", {
        headers: { Origin: origin },
      })
    ).status,
    400,
  );
  for (const path of [
    "/",
    "/admin",
    "/api/rooms",
    "/api/resources/version/extra",
    "/.env",
    "/config",
  ])
    assert.equal(
      (await fetch(base + path, { headers: { Origin: origin } })).status,
      404,
      path,
    );
  for (const invalid of [
    "https://good.example/;",
    "https://name:secret@good.example",
    "http://public.example",
  ])
    assert.throws(() =>
      goatMobileGateway({
        gatewayPort,
        webSocketPort: port,
        resourcePort: port,
        origins: [invalid],
      }),
    );
  await stopChild(gateway);
  for (const connector of ["localhost-run", "tunnl"]) {
  gateway = await startNginxGateway({
    runtime,
    gatewayPort,
    upstreamPort: port,
    configuration: goatMobileGateway({
      gatewayPort,
      webSocketPort: port,
      resourcePort: port,
      origins: [origin],
      connector,
    }),
  });
  assert.equal(
    await upgrade(base + "/neos", {
      "X-Forwarded-For": "192.0.2.99, 198.51.100.44",
      "CF-Connecting-IP": "203.0.113.66",
    }),
    101,
  );
  assert.equal(
    forwarded,
    "198.51.100.44",
    "SSH connector trusts the edge-appended final source, not forged CF or earlier XFF",
  );
  assert.equal(
    await upgrade(base + "/neos", { "CF-Connecting-IP": "203.0.113.66" }),
    403,
  );
  assert.equal(
    await upgrade(base + "/neos", {
      "X-Forwarded-For": "198.51.100.44, invalid",
    }),
    403,
  );
  assert.equal(
    await upgrade(base + "/neos", {
      "X-Forwarded-For": "198.51.100.44",
      Origin: "https://untrusted.example",
    }),
    403,
  );
  assert.equal(
    (await fetch(resource, { headers: { Origin: origin } })).status,
    200,
  );
  console.log(
    "PASS SSH mobile connector: real upgrade, edge-appended source, forged headers and invalid origins rejected",
  );
  await stopChild(gateway);
  }
  console.log(
    "PASS real mobile Nginx: exact read-only resource route, exact CORS, no-store, wrong origin/method/query rejected; admin, room listing and private paths unavailable",
  );
} finally {
  await stopChild(gateway);
  api.closeAllConnections();
  await new Promise((done) => api.close(done));
  rmSync(runtime, { recursive: true, force: true });
}
