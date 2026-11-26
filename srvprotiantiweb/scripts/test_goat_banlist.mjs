import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync } from "node:fs";

const compiled = await build({
  entryPoints: ["src/api/forbiddens.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { forbidden } = await import(
  `data:text/javascript;base64,${Buffer.from(
    compiled.outputFiles[0].text,
  ).toString("base64")}`
);
globalThis.location = { href: "http://localhost/" };
globalThis.fetch = async () =>
  new Response(readFileSync("resources-staging/goat/lflist.conf"));
await forbidden.init("/environment/goat-200504-v1/lflist.conf");
assert.equal(
  forbidden.time,
  "2005.4.1 W/O Exarion",
  "a title on the first line is retained",
);
assert.equal(
  forbidden.get({ id: 14898067, data: { alias: 14898066 }, text: {} }),
  0,
  "alternate art follows the canonical card's restriction",
);
assert.equal(
  forbidden.get({ id: 63749102, data: { alias: 0 }, text: {} }),
  0,
  "Exarion Universe remains prohibited",
);
assert.equal(
  forbidden.get({ id: 99999999, data: { alias: 0 }, text: {} }),
  0,
  "unknown IDs are prohibited by the whitelist",
);
assert.equal(forbidden.get({ id: 32864, data: { alias: 0 }, text: {} }), 3);
process.stdout.write(
  "PASS GOAT first-line title, canonical alias, excluded and unknown cards\n",
);
