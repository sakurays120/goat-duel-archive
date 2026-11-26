import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeHostInfo, verifyGoatResources } from "./goat_probe.mjs";

test("decodes an independently fixed GOAT HostInfo sample", () => {
  const bytes = Buffer.from("462e97b10101010000000000401f00000501b400", "hex");
  assert.deepEqual(decodeHostInfo(bytes), {
    lflist: 2979475014,
    rule: 1,
    mode: 1,
    duelRule: 1,
    startLp: 8000,
  });
  assert.throws(() => decodeHostInfo(bytes.subarray(0, 19)), /incomplete/);
});

test("rejects 1103 resources and unknown resource schema", () => {
  assert.throws(
    () =>
      verifyGoatResources({
        schemaVersion: 1,
        fixedNostalgia: {
          formats: { 1103: {} },
        },
      }),
    /GOAT/,
  );
  assert.throws(() => verifyGoatResources({ schemaVersion: 2 }), /schema/);
});

test("requires a lock digest, pool and banlist identity together", () => {
  const resources = {
    schemaVersion: 1,
    fixedNostalgia: {
      lock: { sha256: "a".repeat(64) },
      formats: {
        goat: {
          cardPool: { count: 1740, cardIdsSha256: "b".repeat(64) },
          lflist: { hash: 2979475014, sha256: "c".repeat(64) },
        },
      },
    },
  };
  assert.equal(verifyGoatResources(resources).lflistHash, 2979475014);
  delete resources.fixedNostalgia.lock;
  assert.throws(() => verifyGoatResources(resources), /digest/);
});
