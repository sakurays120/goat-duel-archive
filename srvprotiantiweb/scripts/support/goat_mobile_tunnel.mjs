import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { stopChild } from "../tunnel_support.mjs";

// Published by https://localhost.run/docs/security; fail if the host key changes.
const providers = {
  "localhost-run": { host: "localhost.run", fingerprint: "SHA256:pG6qrBxubYfWa1Zadu/V0NUgjEDiBds/7e2xzte/QNM" },
  tunnl: { host: "proxy.tunnl.gg", fingerprint: "SHA256:5uQ6VobmUpY4wyMmm5jnAwFtt3aX06WYDDM4ER+2WUw" },
};
export async function startMobileSshTunnel({ runtime, gatewayPort, connector = "tunnl" }) {
  const provider = providers[connector];
  if (!provider) throw Error("Unsupported SSH connector");
  const scan = spawnSync(
    "ssh-keyscan",
    ["-T", "8", "-t", "ed25519", provider.host],
    { encoding: "utf8", timeout: 15000 },
  );
  const fingerprint = spawnSync("ssh-keygen", ["-lf", "-"], {
    input: scan.stdout,
    encoding: "utf8",
  });
  if (
    scan.status !== 0 ||
    fingerprint.status !== 0 ||
    !fingerprint.stdout.includes(provider.fingerprint)
  )
    throw Error(
      "Temporary tunnel host key does not match its published identity",
    );
  const knownHosts = join(runtime, "known-hosts");
  writeFileSync(knownHosts, scan.stdout, { mode: 0o600 });
  const child = spawn(
    "ssh",
    [
      "-T",
      "-o",
      "BatchMode=yes",
      "-o",
      "StrictHostKeyChecking=yes",
      "-o",
      `UserKnownHostsFile=${knownHosts}`,
      "-o",
      "PubkeyAuthentication=no",
      "-o",
      "ExitOnForwardFailure=yes",
      "-o",
      "ConnectTimeout=12",
      "-o",
      "ServerAliveInterval=30",
      "-o",
      "ServerAliveCountMax=3",
      "-R",
      `80:127.0.0.1:${gatewayPort}`,
      ...(connector === "tunnl"
        ? [provider.host, "output=json"]
        : ["nokey@localhost.run", "--", "--output", "json", "--inject-http-proxy-headers"]),
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "",
    failure;
  const record = (chunk) => {
    output = (output + chunk).slice(-32000);
    writeFileSync(join(runtime, "tunnel-private.log"), output, { mode: 0o600 });
  };
  child.stdout.on("data", record);
  child.stderr.on("data", record);
  child.on("error", (error) => {
    failure = error;
  });
  const deadline = Date.now() + 30000;
  try {
    while (Date.now() < deadline) {
      if (failure || child.exitCode != null)
        throw Error("Temporary SSH tunnel could not start");
      for (const line of output.split(/\r?\n/)) {
        let event;
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        if (connector === "tunnl" && event.event === "tunnel") {
          if (typeof event.url !== "string" || !/^https:\/\/[a-z0-9-]+\.tunnl\.gg$/.test(event.url))
            throw Error("Unexpected temporary tunnel address");
          return { child, url: event.url.replace("https://", "wss://") + "/neos" };
        }
        if (event.type === "run.localhost.tunnel.registered") {
          const hostname = event.data?.address;
          if (
            typeof hostname !== "string" ||
            !/^[a-z0-9.-]+\.(lhr\.life|localhost\.run)$/.test(hostname)
          )
            throw Error("Unexpected temporary tunnel address");
          return { child, url: `wss://${hostname}/neos` };
        }
      }
      await new Promise((done) => setTimeout(done, 100));
    }
    throw Error("Temporary SSH tunnel readiness timed out");
  } catch (error) {
    await stopChild(child);
    throw error;
  }
}
