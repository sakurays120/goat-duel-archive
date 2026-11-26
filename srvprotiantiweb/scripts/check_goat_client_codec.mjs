import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { probeGoat } from "./goat_probe.mjs";

// Use the actual browser encoders; the independent probe alone cannot verify them.
const compiled = await build({
  stdin: {
    contents: `
    export {default as PlayerInfo} from './src/api/ocgcore/ocgAdapter/ctos/ctosPlayerInfo';
    export {default as JoinGame} from './src/api/ocgcore/ocgAdapter/ctos/ctosJoinGame';
  `,
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  tsconfig: "tsconfig.json",
  plugins: [
    {
      name: "protocol-only-api-barrel",
      setup(builder) {
        // common.ts needs the real generated protocol enums. Avoid the API
        // barrel's unrelated browser storage/config initialization in Node.
        builder.onResolve({ filter: /^@\/api$/ }, (args) => {
          if (args.importer.endsWith("/src/common.ts")) {
            return { path: resolve("src/api/ocgcore/idl/ocgcore.ts") };
          }
        });
      },
    },
  ],
});
const directory = resolve(".audit-tmp/goat-codec");
mkdirSync(directory, { recursive: true });
const output = resolve(directory, "client-codec.mjs");
writeFileSync(output, compiled.outputFiles[0].text);
const { PlayerInfo, JoinGame } = await import(pathToFileURL(output));
try {
  const result = await probeGoat(
    process.argv[2] ?? "ws://127.0.0.1:14002",
    process.argv[3] ?? "http://127.0.0.1:17922/api/resources/version",
    {
      codecName: "existing-browser-PlayerInfo-and-JoinGame",
      encodeJoin(name, room) {
        return Buffer.concat([
          Buffer.from(
            new PlayerInfo({ ctos_player_info: { name } }).serialize(),
          ),
          Buffer.from(
            new JoinGame({
              ctos_join_game: {
                version: 0x1362,
                gameid: 0,
                passwd: room,
              },
            }).serialize(),
          ),
        ]);
      },
    },
  );
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`GOAT client codec probe failed: ${error.message}\n`);
  process.exitCode = 1;
}
