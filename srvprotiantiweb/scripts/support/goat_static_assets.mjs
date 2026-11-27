/** Serve build-time gzip bytes; never spend duel-server CPU on compression. */
export async function serveGoatStaticAsset(
  request,
  env,
  compressedAssets = {},
) {
  const url = new URL(request.url);
  const compressed = compressedAssets[url.pathname];
  const acceptsGzip = (request.headers.get("Accept-Encoding") || "")
    .split(",")
    .some((entry) => {
      const [coding, ...params] = entry.trim().toLowerCase().split(";");
      const quality = params
        .map((p) => p.trim())
        .find((p) => p.startsWith("q="));
      return (
        coding === "gzip" &&
        (!quality ||
          (Number(quality.slice(2)) > 0 && Number(quality.slice(2)) <= 1))
      );
    });
  if (!compressed || !acceptsGzip || !["GET", "HEAD"].includes(request.method))
    return env.ASSETS.fetch(request);
  const encodedUrl = new URL(request.url);
  encodedUrl.pathname = compressed;
  const response = await env.ASSETS.fetch(new Request(encodedUrl, request));
  if (![200, 304].includes(response.status)) return env.ASSETS.fetch(request);
  const headers = new Headers(response.headers);
  headers.set("Content-Encoding", "gzip");
  headers.set("Content-Type", "application/vnd.sqlite3");
  const vary = headers.get("Vary");
  if (
    !vary?.split(",").some((x) => x.trim().toLowerCase() === "accept-encoding")
  )
    headers.set("Vary", vary ? vary + ", Accept-Encoding" : "Accept-Encoding");
  return new Response(
    request.method === "HEAD" || response.status === 304 ? null : response.body,
    { status: response.status, headers },
  );
}
