import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
} from "node:fs";
import { resolve } from "node:path";

// Compile into client-local scratch space, never replace the server's own dist.
const source = resolve(
  process.env.GOAT_MOBILE_SOURCE_ROOT || "../Nostalgia-duel-server",
);
const destination = resolve(".audit-tmp/goat-mobile-server");
const current = resolve(".audit-tmp/goat-mobile-test/current.json");
if (existsSync(current)) {
  const { pid } = JSON.parse(readFileSync(current, "utf8"));
  let active = false;
  if (Number.isInteger(pid) && pid > 0) {
    try {
      process.kill(pid, 0);
      active = true;
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  }
  if (active)
    throw Error(
      "Stop the existing mobile test session before rebuilding its server",
    );
}
mkdirSync(destination, { recursive: true });
for (const name of [
  "node_modules",
  "vendor",
  "nostalgia-resources",
  "package.json",
]) {
  const target = resolve(source, name),
    link = resolve(destination, name);
  if (!existsSync(target))
    throw Error(`Missing server dependency or resource: ${name}`);
  if (existsSync(link)) {
    if (realpathSync(link) !== realpathSync(target))
      throw Error(`Unexpected mobile build link: ${name}`);
  } else symlinkSync(target, link, name === "package.json" ? "file" : "dir");
}
const python =
  process.env.PYTHON_EXECUTABLE ||
  (process.platform === "win32" ? "python" : "python3");
execFileSync(python, ["scripts/prepare_native_test_tools.py"], {
  stdio: "inherit",
});
execFileSync(
  process.execPath,
  [
    resolve(source, "node_modules/typescript/bin/tsc"),
    "--outDir",
    resolve(destination, "dist"),
  ],
  { cwd: source, stdio: "inherit" },
);
execFileSync(
  process.execPath,
  [
    resolve(source, "node_modules/tsc-alias/dist/bin/index.js"),
    "-p",
    "tsconfig.json",
    "--outDir",
    resolve(destination, "dist"),
  ],
  { cwd: source, stdio: "inherit" },
);
console.log("Prepared isolated GOAT mobile server: " + destination);
