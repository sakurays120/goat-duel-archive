import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import tls from "node:tls";
import { chromium, webkit } from "@playwright/test";
import { preview } from "vite";

export async function startGoatBrowserRuntime({
  basePath = "/",
  engine = "chromium",
} = {}) {
  const sockets = new Set();
  const pairs = [];
  const gateway = tls.createServer(
    {
      key: readFileSync(".audit-tmp/goat-local-cert/key.pem"),
      cert: readFileSync(".audit-tmp/goat-local-cert/cert.pem"),
    },
    (socket) => {
      const upstream = net.connect(14002, "127.0.0.1");
      pairs.push([socket, upstream]);
      for (const peer of [socket, upstream]) {
        sockets.add(peer);
        peer.on("error", () => {
          socket.destroy();
          upstream.destroy();
        });
        peer.on("close", () => {
          sockets.delete(peer);
          socket.destroy();
          upstream.destroy();
        });
      }
      socket.pipe(upstream).pipe(socket);
    },
  );
  let web, browser;
  const close = async () => {
    if (browser)
      await Promise.race([
        browser.close(),
        new Promise((r) => setTimeout(r, 5000)),
      ]);
    for (const socket of sockets) socket.destroy();
    gateway.close();
    web?.httpServer.closeAllConnections();
    web?.httpServer.close();
  };
  try {
    await new Promise((done, reject) => {
      gateway.once("error", reject);
      gateway.listen(14402, "127.0.0.1", done);
    });
    web = await preview({
      configFile: false,
      base: basePath,
      build: { outDir: "dist-goat" },
      preview: { host: "127.0.0.1", port: 4174, strictPort: true },
    });
    const chrome =
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
    if (!["chromium", "webkit"].includes(engine))
      throw Error("Unsupported browser test engine");
    browser =
      engine === "webkit"
        ? await webkit.launch({ headless: true })
        : await chromium.launch({
            headless: true,
            executablePath:
              process.env.PLAYWRIGHT_BROWSER_EXECUTABLE ||
              (existsSync(chrome) ? chrome : undefined),
            args: ["--ignore-certificate-errors"],
          });
    return {
      browser,
      close,
      dropClient(index) {
        for (const socket of pairs[index] ?? []) socket.destroy();
      },
      connectionCount: () => pairs.length,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
