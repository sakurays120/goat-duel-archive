import assert from "node:assert/strict";
import { build } from "esbuild";
import { test } from "node:test";
const compiled = await build({
  entryPoints: ["src/variant/goatReconnect.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const api = await import(
  `data:text/javascript;base64,${Buffer.from(
    compiled.outputFiles[0].text,
  ).toString("base64")}`
);
test("encodes the fixed native reconnect packet and validates token format", () => {
  const token = "0123456789abcdef0123456789abcdef";
  assert.deepEqual(
    Buffer.from(api.goatReconnectFrame(token)),
    Buffer.from(
      "2100fd3031323334353637383961626364656630313233343536373839616263646566",
      "hex",
    ),
  );
  for (const invalid of ["", "not-a-token", "A".repeat(32)])
    assert.throws(() => api.goatReconnectFrame(invalid));
});
test("isolates and rotates in-memory tokens while distinguishing status bytes", () => {
  const a = {},
    b = {};
  assert.equal(
    api.readGoatReconnectMessage(a, Buffer.from("a".repeat(32))),
    "token",
  );
  assert.equal(api.getGoatReconnectToken(b), undefined);
  api.rememberGoatReconnectToken(a, Buffer.from("b".repeat(32)));
  assert.equal(api.getGoatReconnectToken(a), "b".repeat(32));
  assert.equal(api.readGoatReconnectMessage(a, Uint8Array.of(0)), "accepted");
  assert.equal(api.readGoatReconnectMessage(a, Uint8Array.of(1)), "rejected");
  for (const invalid of [[], [2], [0, 0]])
    assert.throws(() =>
      api.readGoatReconnectMessage(a, Uint8Array.from(invalid)),
    );
});
