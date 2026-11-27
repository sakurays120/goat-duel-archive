import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { probeGoat } from "../../srvprotiantiweb/scripts/goat_probe.mjs";
const require = createRequire(new URL("../../Nostalgia-duel-server/package.json", import.meta.url)),
  Ws = require("ws");
const origin = process.env.GOAT_PUBLIC_ORIGIN;
assert.ok(
  origin && new URL(origin).origin === origin && origin.startsWith("https://"),
  "GOAT_PUBLIC_ORIGIN must be an HTTPS origin",
);
globalThis.WebSocket = class extends Ws {
  constructor(url) {
    super(url, { origin, followRedirects: false });
  }
};
const result = await probeGoat(
  origin.replace("https://", "wss://") + "/neos",
  origin + "/api/resources/version",
);
assert.equal(
  result.resources.lockSha256,
  "0539ea6faa04ccbe934a5a938dcb4ea96d6c737200581fefed918a2826fe2a1f",
);
assert.equal(
  result.resources.cardPool.cardIdsSha256,
  "19113888697a2d780c231877adb76475225b283fd425692bdd7d66952a6c49af",
);
assert.equal(result.resources.lflistHash, 2979475014);
assert.equal(
  result.resources.lflistSha256,
  "09c792196c54ec6c93df5d067f000d42f59174b2c666253c3347a37a924b37ea",
);
for (const path of ["/admin", "/.env", "/config", "/api/rooms"])
  assert.equal(
    (
      await fetch(origin + path, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      })
    ).status,
    404,
  );
assert.equal(
  (
    await fetch(origin + "/api/resources/version?bad=1", {
      signal: AbortSignal.timeout(8000),
    })
  ).status,
  400,
);
assert.equal(
  (
    await fetch(origin + "/api/resources/version", {
      headers: { Origin: "https://wrong.example" },
      signal: AbortSignal.timeout(8000),
    })
  ).status,
  403,
);
console.log(
  "PASS HTTPS, resource pins, two distinct player seats, GOAT MR1/TCG/8000LP and private-route isolation. Full browser duel and real-device acceptance remain separate.",
);
