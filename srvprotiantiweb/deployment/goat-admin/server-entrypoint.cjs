const fs = require("node:fs");
if (
  process.env.NOSTALGIA_PROFILE !== "goat" ||
  process.env.USE_REDIS !== "false" ||
  process.env.RANK_ENABLED !== "false"
)
  throw Error(
    "Administrator candidate only supports anonymous GOAT, no database or ranking",
  );
const origin = new URL(process.env.GOAT_PUBLIC_ORIGIN);
if (
  origin.protocol !== "https:" ||
  origin.origin !== process.env.GOAT_PUBLIC_ORIGIN ||
  origin.username ||
  origin.password
)
  throw Error("A single HTTPS public origin is required");
process.env.ALLOWED_ORIGINS = origin.origin;
process.env.YGOPRO_PORT = "17706";
process.env.YGOPRO_WEBSOCKET_PORT = "14002";
process.env.HTTP_PORT = "17922";
process.env.WEBSOCKET_PORT = "14000";
fs.mkdirSync("/tmp/goat-runtime", { recursive: true });
process.chdir("/tmp/goat-runtime");
for (const name of ["vendor", "dist", "config", "nostalgia-resources"])
  if (!fs.existsSync(name)) fs.symlinkSync("/app/" + name, name, "dir");
require("/app/dist/src/index.js")
  .start()
  .catch((error) => {
    process.stderr.write("GOAT startup failed: " + error.message + "\n");
    process.exitCode = 1;
  });
