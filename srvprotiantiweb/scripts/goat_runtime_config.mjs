import { readFileSync } from "node:fs";
import { build } from "esbuild";
export async function goatRuntimeValidator() {
  const result = await build({
    entryPoints: ["src/variant/goatRuntime.ts"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
  });
  return (
    await import(
      `data:text/javascript;base64,${Buffer.from(
        result.outputFiles[0].text,
      ).toString("base64")}`
    )
  ).validateGoatRuntimeConfig;
}
export function defaultGoatRuntimeConfig(env = process.env) {
  const pin = JSON.parse(readFileSync("src/variant/goat-resources.json"));
  return {
    schemaVersion: 1,
    revision: "goat-runtime-v1",
    selectedInstanceId: "goat-main",
    environment: {
      id: "goat",
      name: "GOAT 2005.04",
      resourceRevision: pin.revision,
      cardPoolSha256: pin.cardPool.cardIdsSha256,
      databaseSha256: pin.files["zh-CN/cards.cdb"].sha256,
      lflistSha256: pin.files["lflist.conf"].sha256,
      images: {
        cn: "https://cdn02.moecube.com:444/images/ygopro-images-zh-CN",
        en: "https://cdn02.moecube.com:444/images/ygopro-images-en-US",
      },
    },
    instances: [
      {
        id: "goat-main",
        name: "GOAT",
        environmentId: "goat",
        protocol: "ygopro",
        protocolVersion: pin.protocolVersion,
        webSocketUrl: env.VITE_DUEL_WS_URL ?? "",
        resourceVersionUrl: env.VITE_GOAT_RESOURCE_VERSION_URL ?? "",
        serverLockSha256:
          env.VITE_GOAT_SERVER_LOCK_SHA256 ?? pin.serverLockSha256,
        maintenance: false,
        features: {
          match: true,
          spectating: true,
          replays: false,
          ladder: false,
          practice: false,
        },
      },
    ],
  };
}
