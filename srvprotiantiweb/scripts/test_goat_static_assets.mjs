import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import http from "node:http";
import { serveGoatStaticAsset } from "./support/goat_static_assets.mjs";
const original = Buffer.from(
  "SQLite format 3\0" + "fixed GOAT metadata;".repeat(5000),
);
const compressed = gzipSync(original);
const path = "/environment/goat-200504-v1/zh-CN/cards.cdb";
const mapping = { [path]: path + ".gz" };
let seen;
const env = {
  ASSETS: {
    fetch: async (request) => {
      seen = request;
      const encoded = new URL(request.url).pathname.endsWith(".gz");
      if (request.headers.get("If-None-Match") === "encoded-etag" && encoded)
        return new Response(null, {
          status: 304,
          headers: { ETag: "encoded-etag" },
        });
      return new Response(
        request.method === "HEAD" ? null : encoded ? compressed : original,
        {
          headers: {
            "Content-Length": String(
              encoded ? compressed.length : original.length,
            ),
            "Content-Type": encoded
              ? "application/gzip"
              : "application/octet-stream",
            Vary: "Origin",
          },
        },
      );
    },
  },
};
for (const encoding of ["gzip", "br, gzip", "gzip;q=0.5"]) {
  const response = await serveGoatStaticAsset(
    new Request("https://phone.example" + path, {
      headers: { "Accept-Encoding": encoding },
    }),
    env,
    mapping,
  );
  assert.equal(new URL(seen.url).pathname, path + ".gz");
  assert.equal(response.headers.get("Content-Encoding"), "gzip");
  assert.equal(response.headers.get("Vary"), "Origin, Accept-Encoding");
}
for (const encoding of ["br", "gzip;q=0", "gzip;q=nope", ""]) {
  const response = await serveGoatStaticAsset(
    new Request("https://phone.example" + path, {
      headers: { "Accept-Encoding": encoding },
    }),
    env,
    mapping,
  );
  assert.equal(new URL(seen.url).pathname, path);
  assert.equal(response.headers.get("Content-Encoding"), null);
}
const head = await serveGoatStaticAsset(
  new Request("https://phone.example" + path, {
    method: "HEAD",
    headers: { "Accept-Encoding": "gzip" },
  }),
  env,
  mapping,
);
assert.equal((await head.arrayBuffer()).byteLength, 0);
assert.equal(seen.method, "HEAD");
const unchanged = await serveGoatStaticAsset(
  new Request("https://phone.example" + path, {
    headers: { "Accept-Encoding": "gzip", "If-None-Match": "encoded-etag" },
  }),
  env,
  mapping,
);
assert.equal(unchanged.status, 304);
assert.equal((await unchanged.arrayBuffer()).byteLength, 0);
const fallback = await serveGoatStaticAsset(
  new Request("https://phone.example" + path, {
    headers: { "Accept-Encoding": "gzip" },
  }),
  {
    ASSETS: {
      fetch: async (r) =>
        new URL(r.url).pathname.endsWith(".gz")
          ? new Response("", { status: 404 })
          : new Response(original),
    },
  },
  mapping,
);
assert.deepEqual(Buffer.from(await fallback.arrayBuffer()), original);
const server = http.createServer(async (req, res) => {
  try {
    const response = await serveGoatStaticAsset(
      new Request("http://127.0.0.1" + req.url, {
        method: req.method,
        headers: req.headers,
      }),
      env,
      mapping,
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
try {
  const response = await fetch(
    "http://127.0.0.1:" + server.address().port + path,
    { headers: { "Accept-Encoding": "gzip" } },
  );
  assert.equal(
    response.headers.get("Content-Length"),
    String(compressed.length),
  );
  assert.deepEqual(
    Buffer.from(await response.arrayBuffer()),
    original,
    "Native HTTP gzip decoding preserves exact bytes for SHA-256 verification",
  );
} finally {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
console.log(
  "PASS precompressed assets: negotiated gzip, identity/q=0 fallback, HEAD/304, missing sidecar fallback and real HTTP byte identity",
);
