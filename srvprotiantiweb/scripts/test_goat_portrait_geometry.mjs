import assert from "node:assert/strict";
import { build } from "esbuild";
const compiled = await build({
  stdin: {
    contents:
      "export {goatPortraitLayout} from './src/variant/goatPortraitLayout.ts'; export {cardPose,zoneRect} from './src/ui/Shared/DuelBoard/geometry.ts';",
    loader: "ts",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
});
const { goatPortraitLayout, cardPose, zoneRect } = await import(
  `data:text/javascript;base64,${Buffer.from(
    compiled.outputFiles[0].text,
  ).toString("base64")}`
);
for (const [width, height] of [
  [390, 684],
  [320, 400],
  [320, 300],
  [430, 740],
])
  for (const flipped of [false, true]) {
    const { geometry: g, scale } = goatPortraitLayout(width, height, flipped);
    const viewNear = !flipped,
      near = cardPose(g, {
        spot: { zone: "hand", near: viewNear, sequence: 0 },
        handCount: 6,
      });
    assert.ok(
      near.height * scale >= Math.min(95, height * 0.15),
      "hand remains legible relative to viewport",
    );
    for (const handCount of [1, 3, 6, 10, 15])
      for (const near of [true, false])
        for (let sequence = 0; sequence < handCount; sequence++) {
          const pose = cardPose(g, {
            spot: { zone: "hand", near, sequence },
            handCount,
          });
          assert.ok(
            Math.abs(pose.x) + (pose.height * g.CARD_RATIO) / 2 <=
              g.BOARD_WIDTH / 2,
            "overlapping hand stays within width",
          );
          assert.ok(
            Math.abs(pose.y) + pose.height / 2 <= g.BOARD_HEIGHT / 2,
            "hand stays within height",
          );
        }
    for (const near of [false, true])
      for (const zone of [
        "monster",
        "spell",
        "deck",
        "extra",
        "grave",
        "removed",
      ])
        for (const sequence of zone === "monster" || zone === "spell"
          ? [0, 1, 2, 3, 4]
          : [0]) {
          const rect = zoneRect(g, { zone, near, sequence });
          assert.ok(
            Math.abs(rect.x) + rect.width / 2 <= g.BOARD_WIDTH / 2,
            "field stays within width",
          );
          const pose = cardPose(g, {
            spot: { zone, near, sequence },
            defense: true,
          });
          if (zone === "monster")
            assert.ok(
              pose.height <= g.BLOCK_WIDTH,
              "defense card fits its column",
            );
        }
  }
const compact = goatPortraitLayout(320, 300);
assert.ok(
  (compact.geometry.portrait.nearMonsterY -
    compact.geometry.portrait.farMonsterY -
    compact.geometry.BLOCK_HEIGHT_M) *
    compact.scale >=
    80,
  "center phase and feedback clear the field rows on compact phones",
);
const tall = goatPortraitLayout(390, 684);
assert.ok(
  tall.geometry.portrait.nearHandHeight * tall.scale >= 120,
  "reference-size hand is at least 120px high",
);
console.log(
  "PASS GOAT portrait: reference-sized hands, full-width rows, 15-card hand compression, defense cards and spectator flip",
);
