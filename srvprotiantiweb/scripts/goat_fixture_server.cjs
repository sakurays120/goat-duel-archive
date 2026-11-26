// Isolated test process only. Production source, Math.random and crypto are untouched.
const path = require("node:path");
const root = path.resolve(
  process.env.GOAT_TEST_SERVER_ROOT || "../Nostalgia-duel-server",
);
process.chdir(root);
const offset = Number(process.env.GOAT_TEST_PORT_OFFSET || 0);
if (!Number.isInteger(offset) || offset < 0 || offset > 1000)
  throw Error("Invalid test port offset");
Object.assign(process.env, {
  USE_REDIS: "false",
  RANK_ENABLED: "false",
  NOSTALGIA_PROFILE: "goat",
  YGOPRO_PORT: String(17706 + offset),
  YGOPRO_WEBSOCKET_PORT: String(14002 + offset),
  HTTP_PORT: String(17922 + offset),
  WEBSOCKET_PORT: String(14000 + offset),
});
const seed = [1, 2, 3, 4, 5, 6, 7, 8];
require(path.join(
  root,
  "dist/src/ygopro/utils/generate-seed.js",
)).generateSeed = () => [...seed];
process.stdout.write(
  "GOAT fixture server: fixed duel seed, ranking and persistence disabled\n",
);
require(path.join(root, "dist/src/index.js"))
  .start()
  .catch((error) => {
    process.stderr.write(`${error.stack}\n`);
    process.exitCode = 1;
  });
