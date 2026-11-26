import { execFileSync } from "node:child_process";
import { rmSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  goatRuntimeValidator,
  defaultGoatRuntimeConfig,
} from "./goat_runtime_config.mjs";
import { buildGoatAssets } from "./build_goat_assets.mjs";

const validate = await goatRuntimeValidator();
const runtime = validate(
  process.env.GOAT_RUNTIME_CONFIG_PATH
    ? JSON.parse(readFileSync(process.env.GOAT_RUNTIME_CONFIG_PATH, "utf8"))
    : defaultGoatRuntimeConfig(),
);
await buildGoatAssets();
execFileSync(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "build",
    "--outDir",
    "dist-goat",
    "--base",
    process.env.GOAT_BASE_PATH ?? "./",
  ],
  {
    stdio: "inherit",
    env: { ...process.env, VITE_RULE_ENVIRONMENT: "goat" },
  },
);
execFileSync(process.execPath, ["scripts/copy_assets.mjs", "dist-goat"], {
  stdio: "inherit",
});
// This test build has no verified GOAT offline core. Publish only its pinned
// online resources, without the 1103/706 replay and environment payloads.
rmSync(resolve("dist-goat/replay"), { recursive: true, force: true });
for (const revision of readdirSync(resolve("dist-goat/environment"))) {
  if (revision !== "goat-200504-v1")
    rmSync(resolve("dist-goat/environment", revision), {
      recursive: true,
      force: true,
    });
}

writeFileSync(
  resolve("dist-goat/goat-config.json"),
  JSON.stringify(runtime, null, 2) + "\n",
);
