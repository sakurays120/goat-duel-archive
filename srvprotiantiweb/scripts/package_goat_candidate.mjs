import {
  cpSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { resolve, join, relative } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { goatRuntimeValidator } from "./goat_runtime_config.mjs";
const root = resolve("dist-goat"),
  config = JSON.parse(readFileSync(join(root, "goat-config.json"))),
  validate = await goatRuntimeValidator();
validate(config);
const pin = JSON.parse(readFileSync("src/variant/goat-resources.json"));
if (
  existsSync(join(root, "replay")) ||
  readdirSync(join(root, "environment")).some((value) => value !== pin.revision)
)
  throw Error("Unexpected non-GOAT resources in package");
const files = {};
const scan = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) scan(path);
    else
      files[relative(root, path)] = {
        bytes: statSync(path).size,
        sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
      };
  }
};
scan(root);
const fingerprint = createHash("sha256")
  .update(JSON.stringify(files))
  .digest("hex");
const manifest = {
  schemaVersion: 1,
  builtAt: new Date().toISOString(),
  sourceCommit: execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim(),
  uncommittedChanges: !!execFileSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).trim(),
  ruleRevision: pin.revision,
  configRevision: config.revision,
  selectedInstanceId: config.selectedInstanceId,
  fingerprint,
  productionVerified: false,
  deviceVerified: false,
  files,
};
const output = resolve(".audit-tmp/goat-release");
mkdirSync(output, { recursive: true });
const staging = join(output, `candidate-${fingerprint.slice(0, 12)}`);
cpSync(root, staging, { recursive: true });
writeFileSync(
  join(staging, "candidate-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
const archive = join(
  output,
  `goat-candidate-${fingerprint.slice(0, 12)}.tar.gz`,
);
execFileSync("tar", ["-czf", archive, "-C", staging, "."]);
console.log(
  JSON.stringify({
    archive,
    fingerprint,
    configRevision: config.revision,
    productionVerified: false,
    deviceVerified: false,
  }),
);
