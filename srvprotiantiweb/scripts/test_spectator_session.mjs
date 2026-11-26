import assert from "node:assert/strict";
import { build } from "esbuild";
const result = await build({
  entryPoints: ["src/variant/spectatorSession.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const {
  requestSpectatorSeat,
  consumeSpectatorSeatRequest,
  expectsSpectatorSeat,
} = await import(
  `data:text/javascript;base64,${Buffer.from(
    result.outputFiles[0].text,
  ).toString("base64")}`
);
const observer = {},
  player = {},
  retry = {};
assert.equal(expectsSpectatorSeat(player), false);
requestSpectatorSeat(observer);
assert.equal(consumeSpectatorSeatRequest(observer), true);
assert.equal(
  consumeSpectatorSeatRequest(observer),
  false,
  "send the observer request once",
);
assert.equal(
  expectsSpectatorSeat(observer),
  true,
  "the confirmed role still belongs to an explicit spectator request",
);
assert.equal(expectsSpectatorSeat(player), false);
assert.equal(
  expectsSpectatorSeat(retry),
  false,
  "an unrelated new connection cannot inherit observer intent",
);
requestSpectatorSeat(retry);
assert.equal(expectsSpectatorSeat(retry), true);
console.log(
  "PASS spectator intent is per connection and survives one-shot request consumption",
);
