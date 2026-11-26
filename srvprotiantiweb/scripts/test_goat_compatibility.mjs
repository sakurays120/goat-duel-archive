import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const compiled = await build({
  entryPoints: ["src/variant/goatCompatibility.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const {
  assertGoatHostInfo,
  assertGoatServerResources,
  goatResourceDigest,
  acceptGoatRoomInfo,
  noteGoatGameEnded,
  noteGoatGameStarted,
  prepareGoatRoomResume,
  acknowledgeGoatRoomResume,
} = await import(
  `data:text/javascript;base64,${Buffer.from(
    compiled.outputFiles[0].text,
  ).toString("base64")}`
);
const pin = JSON.parse(readFileSync("src/variant/goat-resources.json"));
const host = {
  lflist: 2979475014,
  rule: 1,
  mode: 1,
  duelRule: 1,
  startLp: 8000,
  startHand: 5,
  drawCount: 1,
  noCheckDeck: false,
  noShuffleDeck: false,
  timeLimit: 180,
};
test("accepts the native siding override only after a verified game's result", () => {
  const connection = {},
    other = {};
  const side = { ...host, lflist: 0 };
  assert.throws(() => acceptGoatRoomInfo(connection, side), /GOAT/);
  acceptGoatRoomInfo(connection, host);
  assert.throws(() => acceptGoatRoomInfo(connection, side), /GOAT/);
  noteGoatGameEnded(connection);
  assert.doesNotThrow(() => acceptGoatRoomInfo(connection, side));
  assert.throws(() => acceptGoatRoomInfo(other, side), /GOAT/);
  assert.throws(
    () => acceptGoatRoomInfo(connection, { ...side, duelRule: 2 }),
    /GOAT/,
  );
  noteGoatGameStarted(connection);
  assert.throws(() => acceptGoatRoomInfo(connection, side), /GOAT/);
});
test("accepts GOAT HostInfo and rejects other rules or unchecked decks", () => {
  assert.doesNotThrow(() => assertGoatHostInfo(host));
  for (const change of [
    { lflist: 1944862801 },
    { duelRule: 2 },
    { mode: 0 },
    { rule: 0 },
    { startLp: 4000 },
    { noCheckDeck: true },
    { noShuffleDeck: true },
  ])
    assert.throws(() => assertGoatHostInfo({ ...host, ...change }), /GOAT/);
});
test("requires the pinned server deployment resources before connecting", () => {
  const server = {
    schemaVersion: 1,
    fixedNostalgia: {
      schemaVersion: 1,
      lock: { sha256: pin.serverLockSha256 },
      formats: {
        goat: {
          cardPool: pin.cardPool,
          lflist: { hash: pin.lflistHash, sha256: pin.serverLflistSha256 },
        },
      },
    },
  };
  assert.doesNotThrow(() => assertGoatServerResources(server));
  for (const invalid of [
    null,
    {},
    { ...server, schemaVersion: 2 },
    {
      ...server,
      fixedNostalgia: { ...server.fixedNostalgia, lock: { sha256: "unknown" } },
    },
  ])
    assert.throws(() => assertGoatServerResources(invalid), /GOAT/);
});
test("resolves pinned resource digests on root, subpath and relative deployments", () => {
  for (const base of [
    "https://test.example/",
    "https://test.example/client/",
    "https://test.example/client/index.html",
  ]) {
    globalThis.document = { baseURI: base };
    assert.equal(
      goatResourceDigest(`environment/${pin.revision}/zh-CN/cards.cdb`),
      pin.files["zh-CN/cards.cdb"].sha256,
    );
    assert.equal(
      goatResourceDigest("environment/1103-201103-v2/zh-CN/cards.cdb"),
      undefined,
    );
  }
});

test("siding override transfers only after native acceptance of a verified session", () => {
  const old = {},
    next = {},
    denied = {},
    fresh = {};
  const side = { ...host, lflist: 0 };
  acceptGoatRoomInfo(old, host);
  noteGoatGameEnded(old);
  prepareGoatRoomResume(next, old);
  assert.throws(() => acceptGoatRoomInfo(next, side), /GOAT/);
  acknowledgeGoatRoomResume(next, true);
  assert.doesNotThrow(() => acceptGoatRoomInfo(next, side));
  assert.throws(() => acceptGoatRoomInfo(next, { ...side, rule: 0 }), /GOAT/);
  prepareGoatRoomResume(denied, old);
  acknowledgeGoatRoomResume(denied, false);
  acknowledgeGoatRoomResume(denied, true);
  assert.throws(() => acceptGoatRoomInfo(denied, side), /GOAT/);
  prepareGoatRoomResume(fresh, {});
  acknowledgeGoatRoomResume(fresh, true);
  assert.throws(() => acceptGoatRoomInfo(fresh, side), /GOAT/);
  noteGoatGameStarted(next);
  assert.throws(() => acceptGoatRoomInfo(next, side), /GOAT/);
});
