import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const compiled = await build({
  stdin: {
    contents: `
      export * from "./src/variant/goatCompatibility.ts";
      export { isRoomCommand } from "./src/variant/roomLink.ts";
      export { isValidGoatRankedIdentity, isValidGoatRoom } from "./src/variant/ruleEnvironment.ts";
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const {
  isValidGoatRoom,
  isValidGoatRankedIdentity,
  isRoomCommand,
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
test("accepts the GOAT ladder room and existing numeric friend rooms", () => {
  assert.equal(isRoomCommand("goat#TT"), true);
  assert.equal(isRoomCommand("goat#1001"), false);
  for (const room of ["goat#TT", "goat#1001", "goat#" + "1".repeat(14)])
    assert.equal(isValidGoatRoom(room), true, room);
  for (const room of [
    "",
    "TT",
    "goat#tt",
    "goat#TT1",
    "goat#TT ",
    "goat#" + "1".repeat(15),
  ])
    assert.equal(isValidGoatRoom(room), false, room);
});

test("validates the ranked identity within the browser's PlayerInfo limit", () => {
  for (const input of ["玩家$0123", "Name$A0b1Z2", "x".repeat(14) + "$0123"])
    assert.equal(isValidGoatRankedIdentity(input), true, input);
  for (const input of [
    "Solo",
    " $0123",
    "Name:Tag$0123",
    "Name$012",
    "Name$0123456",
    "Name$全角123",
    "Name$0123\n",
    "Name$$0123",
    "x".repeat(15) + "$0123",
  ])
    assert.equal(isValidGoatRankedIdentity(input), false, input);
});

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
  const ladderLock = "a".repeat(64);
  const ladder = structuredClone(server);
  ladder.fixedNostalgia.lock.sha256 = ladderLock;
  assert.doesNotThrow(() => assertGoatServerResources(ladder, ladderLock));
  assert.throws(() => assertGoatServerResources(ladder), /GOAT/);
  assert.throws(() => assertGoatServerResources(server, ladderLock), /GOAT/);
  ladder.fixedNostalgia.formats.goat.cardPool.count -= 1;
  assert.throws(() => assertGoatServerResources(ladder, ladderLock), /GOAT/);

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
