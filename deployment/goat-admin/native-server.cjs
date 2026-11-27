const fs = require("node:fs");
const path = require("node:path");
const config = require(path.resolve(process.argv[2] || "deployment/goat-admin/native/config.json"));
const origin = new URL(config.origin);
if (origin.protocol !== "https:" || origin.origin !== config.origin) throw Error("Canonical HTTPS origin required");
const candidate = path.resolve(__dirname, "../..");
const root = fs.existsSync(path.join(candidate, "Nostalgia-duel-server")) ? candidate : path.resolve(candidate, "..");
const server = path.join(root, "Nostalgia-duel-server");
Object.assign(process.env, { NODE_ENV: "production", NOSTALGIA_PROFILE: "goat", USE_REDIS: "false", RANK_ENABLED: "false", ALLOWED_ORIGINS: origin.origin,
 YGOPRO_PORT: "17706", YGOPRO_WEBSOCKET_PORT: "14002", HTTP_PORT: "17922", WEBSOCKET_PORT: "14000", RATE_LIMIT_ENABLED: "true", RATE_LIMIT: "120", RATE_LIMIT_WINDOW: "60000", RESOURCES_DIR: path.join(server, "nostalgia-resources") });
// Keep runtime files separate and never load the original server's private .env.
const runtime = path.join(__dirname, "native/runtime");
fs.mkdirSync(runtime, { recursive: true, mode: 0o700 });
for (const name of ["vendor", "config", "nostalgia-resources"]) {
 const link = path.join(runtime, name);
 if (!fs.existsSync(link)) fs.symlinkSync(path.join(server, name), link, "dir");
}
process.chdir(runtime);
require(path.join(server, "dist/src/index.js")).start().catch(error => { console.error(error.message); process.exitCode = 1; });
