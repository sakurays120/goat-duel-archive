import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const dir = dirname(fileURLToPath(import.meta.url));
const root = resolve(dir, "../..");
const [origin, node] = process.argv.slice(2);
if (!/^https:\/\/[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?$/.test(origin || "") || !node?.startsWith("/") || /[\r\n]/.test(node)) throw Error("Invalid domain or Node path");
if (/[\r\n";$]/.test(root)) throw Error("Use an installation path without Nginx special characters");
const out = resolve(dir, "native");
if (existsSync(out)) throw Error("Existing native configuration; use a fresh release directory");
mkdirSync(out, { mode: 0o700 });
const save = (name, text) => writeFileSync(resolve(out, name), text, { mode: 0o600 });
save("config.json", JSON.stringify({ origin }, null, 2));
save("ecosystem.config.cjs", "module.exports = " + JSON.stringify({ apps: [{ name: "goat-platform", cwd: root, script: resolve(dir, "native-server.cjs"), args: [resolve(out, "config.json")], interpreter: node, instances: 1, exec_mode: "fork", autorestart: true, max_restarts: 10, min_uptime: "10s", restart_delay: 3000, time: true, env: { NODE_ENV: "production" } }] }, null, 2));
save("nginx-locations.conf", `# Include inside the existing HTTPS server block for ${new URL(origin).hostname}.
root "${root}/srvprotiantiweb/dist-goat";
index index.html;
client_max_body_size 1m;
location = /goat-config.json { add_header Cache-Control no-store always; try_files $uri =404; }
location = /neos {
 if ($request_method != GET) { return 405; }
 if ($args != "") { return 400; }
 if ($http_origin != "${origin}") { return 403; }
 proxy_pass http://127.0.0.1:14002;
 proxy_http_version 1.1;
 proxy_set_header Upgrade $http_upgrade;
 proxy_set_header Connection "upgrade";
 proxy_set_header Host $host;
 proxy_set_header X-Forwarded-For $remote_addr;
 proxy_read_timeout 3600s;
 proxy_buffering off;
}
location = /api/resources/version {
 if ($request_method !~ ^(GET|HEAD)$) { return 405; }
 if ($args != "") { return 400; }
 set $goat_origin_ok 0;
 if ($http_origin = "") { set $goat_origin_ok 1; }
 if ($http_origin = "${origin}") { set $goat_origin_ok 1; }
 if ($goat_origin_ok = 0) { return 403; }
 proxy_pass http://127.0.0.1:17922;
 proxy_set_header X-Forwarded-For $remote_addr;
 add_header Cache-Control no-store always;
}
location = /healthz { proxy_pass http://127.0.0.1:17922/api/resources/version; }
location ~ ^/(?:\\.|admin|api/|config|leaderboards|replays) { return 404; }
location / { try_files $uri $uri/ =404; }
`);
save("INSTALL.txt", `1. Block public ingress to TCP 17706, 14002, 17922, 14000 in cloud firewall AND host firewall. Backend currently listens on all interfaces; never expose these ports. Only Nginx 80/443 should be public. Do not start before this is configured.
2. In BaoTa Node project manager use interpreter ${node}, working directory ${root}, startup script ${resolve(dir,"native-server.cjs")}, argument ${resolve(out,"config.json")}. Or use an existing PM2: pm2 start ${resolve(out,"ecosystem.config.cjs")} (run as a dedicated non-root user with runtime write permission).
3. Configure the HTTPS domain ${origin} and certificate in Nginx/BaoTa. Include ${resolve(out,"nginx-locations.conf")} inside its server block, replacing conflicting location / and root directives. Do not append duplicate locations. Test nginx -t before reload.
4. From project root: GOAT_PUBLIC_ORIGIN=${origin} ${node} deployment/goat-admin/verify-native.mjs (see verify script argument instructions in README). Then run a real two-player match.
`);
console.log("Native configuration prepared: " + out);
