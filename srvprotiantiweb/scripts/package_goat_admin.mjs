import {
  cpSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  lstatSync,
  existsSync,
  realpathSync,
} from "node:fs";
import { resolve, join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { collectGoatAdminSources } from "./support/goat_admin_package.mjs";
const args = process.argv.slice(2),
  option = (name) => {
    const i = args.indexOf(name);
    if (i < 0) return undefined;
    if (!args[i + 1] || args[i + 1].startsWith("--"))
      throw Error("Missing " + name);
    return args[i + 1];
  };
for (let i = 0; i < args.length; i += 2)
  if (!["--source-root", "--output-root"].includes(args[i]))
    throw Error("Unknown package argument");
const source = resolve(
  option("--source-root") ||
    (existsSync("../ARCHIVE_MANIFEST.json") ? ".." : "../goat-duel-archive"),
);
const out = resolve(
  option("--output-root") ||
    (existsSync("../ARCHIVE_MANIFEST.json")
      ? "../../goat-admin-delivery"
      : "../goat-admin-delivery"),
);
mkdirSync(out, { recursive: true });
const relation = relative(realpathSync(source), realpathSync(out));
if (!relation || (!relation.startsWith(".." + sep) && relation !== ".."))
  throw Error("Administrator package output must be outside source archive");
const collected = collectGoatAdminSources(source);
for (const required of [
  "srvprotiantiweb/package.json",
  "srvprotiantiweb/package-lock.json",
  "srvprotiantiweb/src/variant/goat-resources.json",
  "Nostalgia-duel-server/package.json",
  "Nostalgia-duel-server/package-lock.json",
  "Nostalgia-duel-server/nostalgia-resources/lock.json",
])
  if (!collected.entries.some((e) => e.path === required))
    throw Error("Required build source missing: " + required);
const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z"),
  tag = collected.fingerprint.slice(0, 12),
  name = "goat-admin-" + stamp + "-" + tag,
  staging = join(out, name);
mkdirSync(staging);
for (const entry of collected.entries) {
  const destination = join(staging, entry.path);
  mkdirSync(resolve(destination, ".."), { recursive: true });
  cpSync(join(source, entry.path), destination);
}
const configDir = join(staging, "deployment/goat-admin");
mkdirSync(configDir, { recursive: true });
for (const entry of collected.entries.filter((e) =>
  e.path.startsWith("srvprotiantiweb/deployment/goat-admin/"),
)) {
  const destination = join(
    configDir,
    entry.path.slice("srvprotiantiweb/deployment/goat-admin/".length),
  );
  mkdirSync(resolve(destination, ".."), { recursive: true });
  cpSync(join(source, entry.path), destination);
}
cpSync(join(configDir, "context.dockerignore"), join(staging, ".dockerignore"));
const envPath = join(configDir, ".env.example");
writeFileSync(
  envPath,
  readFileSync(envPath, "utf8").replace(
    "GOAT_RELEASE_TAG=local",
    "GOAT_RELEASE_TAG=" + tag,
  ),
);
cpSync(join(configDir, "PROJECT_README.md"), join(staging, "README.md"));
const files = [];
const walk = (directory) => {
  for (const item of readdirSync(directory).sort()) {
    const path = join(directory, item),
      stat = lstatSync(path);
    if (stat.isDirectory()) walk(path);
    else if (stat.isFile()) {
      const bytes = readFileSync(path);
      files.push({
        path: relative(staging, path).replaceAll("\\", "/"),
        bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    } else throw Error("Special file in release");
  }
};
walk(staging);
let commit = null,
  dirty = null;
try {
  commit = execFileSync("git", ["-C", source, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  dirty = !!execFileSync("git", ["-C", source, "status", "--porcelain"], {
    encoding: "utf8",
  }).trim();
} catch {}
const manifest = {
  schemaVersion: 1,
  builtAt: new Date().toISOString(),
  sourceArchiveCommit: commit,
  sourceArchiveDirty: dirty,
  sourceFingerprint: collected.fingerprint,
  imageTag: tag,
  ruleRevision: "goat-200504-v1",
  productionVerified: false,
  dockerBuildVerified: false,
  realDeviceVerified: false,
  files,
};
const encoded = JSON.stringify(manifest, null, 2) + "\n";
writeFileSync(join(staging, "release-manifest.json"), encoded);
writeFileSync(
  join(staging, "SHA256SUMS"),
  [
    ...files.map((f) => f.sha256 + "  " + f.path),
    createHash("sha256").update(encoded).digest("hex") +
      "  release-manifest.json",
  ].join("\n") + "\n",
);
const archive = join(out, name + ".zip");
execFileSync(process.env.PYTHON_EXECUTABLE || "python3", [
  "-c",
  `import pathlib,sys,zipfile
root=pathlib.Path(sys.argv[1]);output=pathlib.Path(sys.argv[2])
with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file():z.write(p,root.name+'/'+p.relative_to(root).as_posix())
with zipfile.ZipFile(output) as z:
 assert z.testzip() is None
`,
  staging,
  archive,
]);
const digest = createHash("sha256").update(readFileSync(archive)).digest("hex");
writeFileSync(archive + ".sha256", digest + "  " + name + ".zip\n");
console.log(
  JSON.stringify({
    archive,
    directory: staging,
    sha256: digest,
    sourceArchiveCommit: commit,
    sourceArchiveDirty: dirty,
    files: files.length,
    dockerBuildVerified: false,
    productionVerified: false,
    realDeviceVerified: false,
  }),
);
