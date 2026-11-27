// Dedicated mobile-test process. No fixture seeds, dotenv, account DB or ranking.
const path = require("node:path");
const net = require("node:net");
const root = path.resolve(process.env.GOAT_MOBILE_SERVER_ROOT);
if (
  process.env.NOSTALGIA_PROFILE !== "goat" ||
  process.env.USE_REDIS !== "false" ||
  process.env.RANK_ENABLED !== "false"
)
  throw Error("Mobile test server must use isolated GOAT settings");

// The compiled server has no bind-host option. Confine every listener in this
// dedicated child to loopback; this does not modify server source or other processes.
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  if (typeof args[0] === "object" && args[0] && "port" in args[0]) {
    args[0] = { ...args[0], host: "127.0.0.1" };
  } else if (typeof args[0] === "number") {
    args.splice(1, typeof args[1] === "string" ? 1 : 0, "127.0.0.1");
  } else throw Error("Unsupported listener in isolated mobile server");
  return listen.apply(this, args);
};
require(path.join(root, "dist/src/index.js"))
  .start()
  .catch((error) => {
    process.stderr.write(
      `Isolated GOAT server failed to start: ${error.stack}\n`,
    );
    process.exitCode = 1;
  });
