import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
const dir = mkdtempSync(join(tmpdir(), "goat-entry-"));
try {
  const fake = join(dir, "caddy");
  writeFileSync(fake, '#!/bin/sh\nprintf "%s\\n" "$GOAT_WS_ORIGIN" "$@"\n');
  chmodSync(fake, 0o755);
  const run = (overrides) =>
    spawnSync("sh", [resolve("deployment/goat-admin/web-entrypoint.sh")], {
      encoding: "utf8",
      env: {
        PATH: dir + ":" + process.env.PATH,
        GOAT_PUBLIC_ORIGIN: "https://goat.example.com",
        ...overrides,
      },
    });
  const valid = run({});
  assert.equal(valid.status, 0);
  assert.ok(valid.stdout.startsWith("wss://goat.example.com\n"));
  assert.ok(valid.stdout.includes("Caddyfile.proxy"));
  assert.ok(
    run({ GOAT_TLS_MODE: "standalone" }).stdout.includes(
      "Caddyfile.standalone",
    ),
  );
  for (const origin of [
    "http://goat.example.com",
    "https://user:pass@goat.example.com",
    "https://goat.example.com/path",
    "https://goat.example.com\n}\nmalicious",
    'https://goat.example.com"',
  ])
    assert.notEqual(run({ GOAT_PUBLIC_ORIGIN: origin }).status, 0);
  assert.notEqual(run({ GOAT_TLS_MODE: "../evil" }).status, 0);
  for (const proxies of ["0.0.0.0/0", "::/0", "127.0.0.1/32\n}"])
    assert.notEqual(run({ GOAT_TRUSTED_PROXY_CIDRS: proxies }).status, 0);
  console.log(
    "PASS administrator startup: fixed safe modes, HTTPS origin injection refusal and blanket-proxy refusal",
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
