import { serveGoatStaticAsset } from "./goat_static_assets.mjs";
export function createGoatMobileRelay({
  upstream,
  site,
  compressedAssets = {},
}) {
  const target = new URL(upstream);
  if (
    target.protocol !== "https:" ||
    !/^[a-z0-9-]+\.tunnl\.gg$/.test(target.hostname) ||
    target.origin !== upstream
  )
    throw Error("Invalid mobile upstream");
  if (new URL(site).origin !== site || !site.startsWith("https://"))
    throw Error("Invalid mobile frontend");
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (
        url.pathname !== "/neos" &&
        url.pathname !== "/api/resources/version"
      ) {
        if (!["GET", "HEAD"].includes(request.method))
          return new Response("", { status: 405 });
        return serveGoatStaticAsset(request, env, compressedAssets);
      }
      if (url.search || request.method !== "GET")
        return new Response("", { status: 400 });
      const ws = url.pathname === "/neos";
      if (
        ws &&
        (request.headers.get("Origin") !== site ||
          request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      )
        return new Response("", { status: 403 });
      const headers = new Headers({
        Origin: site,
        "User-Agent": "GOAT-Mobile-Test-Relay/1",
        "tunnl-skip-browser-warning": "1",
      });
      if (ws) {
        for (const key of [
          "Upgrade",
          "Connection",
          "Sec-WebSocket-Key",
          "Sec-WebSocket-Version",
          "Sec-WebSocket-Protocol",
        ])
          if (request.headers.has(key))
            headers.set(key, request.headers.get(key));
      }
      try {
        const response = await fetch(upstream + url.pathname, {
          method: "GET",
          headers,
          redirect: "manual",
        });
        if (ws && response.status === 101) return response;
        if (response.status !== 200)
          return new Response("测试连接暂时不可用", {
            status: 502,
            headers: { "Cache-Control": "no-store" },
          });
        return new Response(response.body, {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        });
      } catch {
        return new Response("测试连接暂时不可用", { status: 502 });
      }
    },
  };
}
