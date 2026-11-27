import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
export async function prepareGoatMobileSite({
  siteDirectory,
  origin,
  backendOrigin,
}) {
  const manifestPath = resolve(siteDirectory, ".openai/hosting.json");
  const hosting = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (!hosting.project_id) throw Error("Existing Site identity required");
  delete hosting.static;
  const dist = resolve(siteDirectory, "dist");
  rmSync(dist, { recursive: true, force: true });
  cpSync(resolve("dist-goat"), resolve(dist, "client"), { recursive: true });
  const path = resolve(dist, "client/goat-config.json");
  const config = JSON.parse(readFileSync(path, "utf8"));
  config.revision += "-relay";
  config.instances[0].webSocketUrl =
    origin.replace("https://", "wss://") + "/neos";
  config.instances[0].resourceVersionUrl = origin + "/api/resources/version";
  writeFileSync(path, JSON.stringify(config, null, 2) + "\n");
  const databasePath = "/environment/goat-200504-v1/zh-CN/cards.cdb";
  const bytes = readFileSync(resolve(dist, "client" + databasePath));
  if (
    createHash("sha256").update(bytes).digest("hex") !==
    config.environment.databaseSha256
  )
    throw Error("Pinned GOAT database differs from build");
  const compressed = gzipSync(bytes, { level: 9 });
  writeFileSync(resolve(dist, "client" + databasePath + ".gz"), compressed);
  const compressedAssets = { [databasePath]: databasePath + ".gz" };
  mkdirSync(resolve(dist, "server"), { recursive: true });
  mkdirSync(resolve(dist, ".openai"), { recursive: true });
  const entry = `import {createGoatMobileRelay} from ${JSON.stringify(
    resolve("scripts/support/goat_mobile_relay.mjs"),
  )}; export default createGoatMobileRelay(${JSON.stringify({
    upstream: backendOrigin,
    site: origin,
    compressedAssets,
  })});`;
  await build({
    stdin: { contents: entry, resolveDir: process.cwd() },
    bundle: true,
    platform: "browser",
    format: "esm",
    outfile: resolve(dist, "server/index.js"),
  });
  writeFileSync(manifestPath, JSON.stringify(hosting, null, 2) + "\n");
  writeFileSync(
    resolve(dist, ".openai/hosting.json"),
    JSON.stringify(hosting, null, 2) + "\n",
  );
  writeFileSync(
    resolve(dist, "server/wrangler.json"),
    JSON.stringify(
      {
        main: "index.js",
        compatibility_date: "2026-11-27",
        assets: {
          directory: "../client",
          binding: "ASSETS",
          run_worker_first: true,
        },
      },
      null,
      2,
    ) + "\n",
  );
  writeFileSync(
    resolve(dist, "client/robots.txt"),
    "User-agent: *\nDisallow: /\n",
  );
}
