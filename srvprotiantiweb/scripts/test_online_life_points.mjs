import assert from "node:assert/strict";
import { resolve } from "node:path";
import { build } from "esbuild";
const idl = resolve("src/api/ocgcore/idl/ocgcore.ts");
const result = await build({
  stdin: {
    contents: `export {default as updateHp} from './src/service/duel/updateHp.ts'; export {ygopro} from '${idl}';`,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  plugins: [
    {
      name: "browser-side-effects",
      setup(build) {
        build.onResolve(
          { filter: /^@\/(api|infra\/audio|stores)$/ },
          (args) => ({ path: args.path, namespace: "fixture" }),
        );
        build.onResolve({ filter: /^\.\/util$/ }, (args) =>
          args.importer.endsWith("/updateHp.ts")
            ? { path: "hints", namespace: "fixture" }
            : undefined,
        );
        build.onLoad({ filter: /.*/, namespace: "fixture" }, (args) => ({
          contents:
            args.path === "@/api"
              ? `export {ygopro} from '${idl}';`
              : args.path === "@/stores"
              ? "export const HistoryOp={DAMAGE:1,RECOVER:2};"
              : args.path === "hints"
              ? "export const fetchEsHintMeta=()=>{};"
              : "export const AudioActionType={};export const playEffect=()=>{};export const changeScene=()=>{};",
          resolveDir: process.cwd(),
          loader: "js",
        }));
      },
    },
  ],
});
const { updateHp, ygopro } = await import(
  `data:text/javascript;base64,${Buffer.from(
    result.outputFiles[0].text,
  ).toString("base64")}`
);
const type = ygopro.StocGameMessage.MsgUpdateHp.ActionType;
for (const [start, damage, expected] of [
  [8000, 1500, 6500],
  [600, 1800, 0],
  [1800, 1800, 0],
  [0, 700, 0],
  [2500, 0, 2500],
]) {
  const me = { life: 8000 },
    op = { life: start },
    history = [];
  const context = {
    matStore: { initInfo: { me, op, of: (player) => (player ? op : me) } },
    historyStore: {
      putLp: (_context, player, kind, amount) =>
        history.push({ player, kind, amount }),
    },
  };
  updateHp({ context }, { type_: type.DAMAGE, player: 1, value: damage });
  assert.equal(op.life, expected, `damage ${damage} from ${start}`);
  assert.equal(me.life, 8000);
  assert.equal(
    history[0].amount,
    damage,
    "keep full damage in history even when displayed LP reaches zero",
  );
  updateHp({ context }, { type_: type.RECOVER, player: 1, value: 500 });
  assert.equal(op.life, expected + 500);
}
console.log(
  "PASS real online HP handler: overkill and exact lethal stop at zero; full damage history and recovery preserved",
);
