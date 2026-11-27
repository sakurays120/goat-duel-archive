import { readFileSync } from "node:fs";

export function goatMobileGateway({
  gatewayPort,
  webSocketPort,
  resourcePort,
  origins,
  connector = "cloudflare",
}) {
  if (!["cloudflare", "localhost-run", "tunnl"].includes(connector))
    throw Error("Unknown mobile connector");
  for (const port of [gatewayPort, webSocketPort, resourcePort])
    if (!Number.isInteger(port) || port < 1024 || port > 65535)
      throw Error("Invalid mobile test port");
  if (!Array.isArray(origins) || !origins.length)
    throw Error("Missing mobile test origins");
  const entries = origins.map((origin) => {
    const url = new URL(origin);
    if (
      url.origin !== origin ||
      url.username ||
      url.password ||
      !(
        url.protocol === "https:" ||
        (url.protocol === "http:" &&
          ["127.0.0.1", "localhost"].includes(url.hostname))
      )
    )
      throw Error("Invalid mobile test origin");
    return `    ${JSON.stringify(origin)} 1;`;
  });
  let configuration = readFileSync(
    new URL("../../deployment/windows/neos-tunnel.conf", import.meta.url),
    "utf8",
  )
    .replace(
      /map \$http_origin \$neos_tunnel_origin_allowed \{[^}]+\}/,
      `map $http_origin $neos_tunnel_origin_allowed {\n    default 0;\n${entries.join(
        "\n",
      )}\n}`,
    )
    .replaceAll("127.0.0.1:7977", `127.0.0.1:${webSocketPort}`)
    .replaceAll("127.0.0.1:7978", `127.0.0.1:${gatewayPort}`)
    .replace(
      "    location / { return 404; }",
      `    location = /api/resources/version {
        limit_except GET { deny all; }
        if ($args != "") { return 400; }
        proxy_pass http://127.0.0.1:${resourcePort};
        proxy_hide_header Access-Control-Allow-Origin;
        add_header Access-Control-Allow-Origin $http_origin always;
        add_header Cache-Control "no-store" always;
        if ($neos_tunnel_origin_allowed = 0) { return 403; }
    }
    location / { return 404; }`,
    );
  if (connector !== "cloudflare") {
    // Only for the SSH connector with edge proxy-header injection. The edge
    // appends its observed source to XFF; never trust caller-supplied CF headers.
    const forwardedMap = `map $http_x_forwarded_for $goat_mobile_source_ip {
    default "";
    "~(?:^|,)[ ]*(?<goat_mobile_last_ip>[0-9A-Fa-f:.]+)[ ]*$" $goat_mobile_last_ip;
}`;
    configuration = configuration
      .replace(
        "map_hash_bucket_size 128;",
        `map_hash_bucket_size 128;\n${forwardedMap}`,
      )
      .replaceAll("$http_cf_connecting_ip", "$goat_mobile_source_ip");
  }
  return configuration;
}
