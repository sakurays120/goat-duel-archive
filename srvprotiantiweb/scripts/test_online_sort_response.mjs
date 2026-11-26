import assert from "node:assert/strict";
import { build } from "esbuild";
import { resolve } from "node:path";
const compiled = await build({
  entryPoints: [
    "src/api/ocgcore/ocgAdapter/ctos/ctosGameMsgResponse/sortCard.ts",
  ],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  plugins: [
    {
      name: "protocol-buffer-only",
      setup(builder) {
        builder.onResolve({ filter: /^@\/infra$/ }, () => ({
          path: resolve("src/infra/buffer.ts"),
        }));
      },
    },
  ],
});
const { default: encode } = await import(
  `data:text/javascript;base64,${Buffer.from(
    compiled.outputFiles[0].text,
  ).toString("base64")}`
);
// GOAT Core PROCESSOR_SORT_DECK assigns tc[response[i]] = original_card[i].
// A visual three-cycle distinguishes destination ranks from a direct list.
assert.deepEqual([...encode({ sorted_index: [1, 2, 0] })], [2, 0, 1]);
assert.deepEqual(
  [...encode({ sorted_index: [2, 0, 1, 4, 3] })],
  [1, 2, 0, 4, 3],
);
assert.deepEqual([...encode({ sorted_index: [0] })], [0]);
for (const invalid of [[0, 0], [1], [-1, 0], [0, 1.5], Array(256).fill(0)])
  assert.throws(() => encode({ sorted_index: invalid }), /sort/i);
process.stdout.write(
  "PASS online sort: native destination ranks, non-involutive permutations and invalid index rejection\n",
);
