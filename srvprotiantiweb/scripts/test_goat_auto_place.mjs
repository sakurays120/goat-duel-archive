import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { middlewareMode: true, watch: null },
  optimizeDeps: { disabled: true },
  logLevel: "error",
});
try {
  const {
    automaticPlace,
    sheepTokenPlace,
    setPlacementIntent,
    takePlacementIntent,
    takePreferredPlace,
    setPositionPreference,
    takePreferredPosition,
  } = await server.ssrLoadModule("/src/service/duel/autoPlace.ts");
  const { normalizeSetting } = await server.ssrLoadModule(
    "/src/stores/settingStore/config.ts",
  );
  assert.equal(normalizeSetting({}).autoPlace, true);
  assert.equal(normalizeSetting({}).peekOwnSets, true);
  assert.equal(normalizeSetting({ peekOwnSets: false }).peekOwnSets, false);
  assert.equal(normalizeSetting({ autoPlace: false }).autoPlace, false);
  const places = [3, 1, 4].map((sequence) => ({
    controller: 1,
    zone: 2,
    sequence,
  }));
  assert.equal(automaticPlace(1, 1, places, 2).sequence, 1);
  assert.equal(places[0].sequence, 3);
  const free = [...places, { controller: 1, zone: 2, sequence: 0 }];
  for (const [index, sequence] of [0, 1, 3, 4].entries()) {
    const chosen = sheepTokenPlace(73915052 + index, 1, 1, free);
    assert.equal(chosen.sequence, sequence);
    free.splice(
      free.findIndex((p) => p.sequence === sequence),
      1,
    );
  }
  assert.equal(sheepTokenPlace(73915051, 1, 1, places), undefined);
  assert.equal(sheepTokenPlace(73915056, 1, 1, places), undefined);
  assert.equal(sheepTokenPlace(73915052, 1, 0, places), undefined);
  assert.equal(sheepTokenPlace(73915052, 2, 1, places), undefined);
  for (const args of [
    [2, 1, places, 2],
    [1, 0, places, 2],
    [1, 1, places, undefined],
    [1, 1, places, 3],
    [1, 1, [...places, { controller: 1, zone: 2, sequence: 5 }], 2],
    [1, 1, [], 2],
  ])
    assert.equal(automaticPlace(...args), undefined);
  const c = { conn: {} };
  setPlacementIntent(c, 2);
  assert.equal(takePlacementIntent(c), 2);
  assert.equal(takePlacementIntent(c), undefined);
  setPlacementIntent(c, 2);
  c.conn = {};
  assert.equal(takePlacementIntent(c), undefined);
  setPlacementIntent(c, 2);
  setPlacementIntent(c);
  assert.equal(takePlacementIntent(c), undefined);
  setPlacementIntent(c, 2, 4);
  assert.equal(takePlacementIntent(c), 2);
  assert.equal(takePreferredPlace(c).sequence, 4);
  assert.equal(takePreferredPlace(c), undefined);
  setPlacementIntent(c, 2, 3);
  c.conn = {};
  assert.equal(takePreferredPlace(c), undefined);
  setPlacementIntent(c, 2, 3);
  setPlacementIntent(c);
  assert.equal(takePreferredPlace(c), undefined);
  const summon = { code: 72989439, position: 4 };
  setPositionPreference(c, summon);
  assert.equal(takePreferredPosition(c, summon.code, [1, 4]), 4);
  assert.equal(takePreferredPosition(c, summon.code, [1, 4]), undefined);
  setPositionPreference(c, summon);
  assert.equal(takePreferredPosition(c, summon.code, [1]), undefined);
  setPositionPreference(c, summon);
  assert.equal(takePreferredPosition(c, 1234, [1, 4]), undefined);
  setPositionPreference(c, summon);
  setPositionPreference(c);
  assert.equal(takePreferredPosition(c, summon.code, [1, 4]), undefined);
  setPositionPreference(c, summon);
  c.conn = {};
  assert.equal(takePreferredPosition(c, summon.code, [1, 4]), undefined);
  console.log(
    "PASS automatic placement: consent, allowed zones, single response, connection isolation and explicit manual preference",
  );
} finally {
  await server.close();
}
