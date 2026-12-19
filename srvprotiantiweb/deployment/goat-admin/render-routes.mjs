import { readFileSync, writeFileSync } from "node:fs";
const config = JSON.parse(
  readFileSync(process.argv[2] || "dist-goat/goat-config.json", "utf8"),
);
config.revision = "goat-admin-v1";
config.instances[0].name = "GOAT";
config.instances[0].webSocketUrl = "{$GOAT_WS_ORIGIN}/neos";
config.instances[0].resourceVersionUrl =
  "{$GOAT_PUBLIC_ORIGIN}/api/resources/version";
config.instances[0].serverLockSha256 =
  `{$GOAT_SERVER_LOCK_SHA256:${config.instances[0].serverLockSha256}}`;
config.instances[0].maintenance = false;
const json = JSON.stringify(config, null, 2);
writeFileSync(
  process.argv[3] || "deployment/goat-admin/goat.routes",
  `@badMethod not method GET HEAD
respond @badMethod 405
@hidden path /.env* /.git* /admin* /api/rooms* /config* /leaderboards* /replays*
respond @hidden 404
@immutableAssets path /assets/* /environment/*
header @immutableAssets Cache-Control "public, max-age=31536000, immutable"
@staticArt path /neos-assets/*
header @staticArt Cache-Control "public, max-age=604800"
@noStoreStatic path /duel-config.js /assets-manifest.json /assets-manifest.json.gz /_headers
header @noStoreStatic Cache-Control "no-store"
@htmlDocument path / /index.html
header @htmlDocument Cache-Control "no-cache"
handle /goat-config.json {
 header Content-Type application/json
 header Cache-Control no-store
 respond <<GOATJSON
${json}
GOATJSON
}
handle /neos {
 @badQuery expression \`{http.request.uri.query} != ""\`
 respond @badQuery 400
 @allowed {
  method GET
  header Origin {$GOAT_PUBLIC_ORIGIN}
  header Upgrade websocket
 }
 handle @allowed {
  reverse_proxy {$GOAT_WS_UPSTREAM:duel:14002} {
   header_up X-Forwarded-For {client_ip}
  }
 }
 respond 403
}
handle /api/resources/version {
 @badQuery expression \`{http.request.uri.query} != ""\`
 respond @badQuery 400
 @foreign {
  header Origin *
  not header Origin {$GOAT_PUBLIC_ORIGIN}
 }
 respond @foreign 403
 header Cache-Control no-store
 header Access-Control-Allow-Origin {$GOAT_PUBLIC_ORIGIN}
 reverse_proxy {$GOAT_HTTP_UPSTREAM:duel:17922} {
  header_down -Access-Control-Allow-Origin
  header_up X-Forwarded-For {client_ip}
 }
}
handle /healthz {
 reverse_proxy {$GOAT_HTTP_UPSTREAM:duel:17922} {
  rewrite /api/resources/version
 }
}
handle {
 root * {$GOAT_STATIC_ROOT:/srv}
 file_server {
  precompressed br gzip
 }
}
`,
);
