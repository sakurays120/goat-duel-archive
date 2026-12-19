import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";

import {
  GOAT_LANDING_FAVICON,
  goatLandingMarkup,
  goatLandingScript,
  goatLandingStyle,
} from "./goat_landing.mjs";

const markup = goatLandingMarkup();
const style = goatLandingStyle();
const script = goatLandingScript();
const all = markup + style + script;

// The inline shell must paint without any network request beyond the document.
assert.doesNotMatch(
  markup,
  /<(?:img|script|link|iframe|object|embed|video|audio)\b/i,
);
assert.doesNotMatch(markup, /\bsrc\s*=/i);
assert.doesNotMatch(style, /@import|url\s*\(/i);
assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|WebSocket|import)\s*\(/);
assert.ok(GOAT_LANDING_FAVICON.startsWith("data:image/svg+xml,"));

// The shell is a real static page: copy, landmarks and both entry buttons exist.
for (const text of [
  "GOAT 网页决斗",
  "进入联机",
  "编辑卡组",
  "开源致谢",
  "版权声明",
])
  assert.ok(markup.includes(text), `missing static copy: ${text}`);
assert.match(markup, /data-goat-route="match"/);
assert.match(markup, /data-goat-route="build"/);
assert.equal(script.includes("正在加载完整客户端"), true);
assert.equal(script.includes("Loading the full client"), true);

// Syntax-check the inline script exactly as the browser receives it.
new Function(script);

// Keep the critical payload far below a 3-second transfer budget on the
// measured 50-100 KB/s Funnel path (compressed HTML in deployment is smaller).
const gzipBytes = gzipSync(all, { level: 9 }).length;
assert.ok(
  gzipBytes < 8 * 1024,
  `GOAT landing gzip grew to ${gzipBytes} bytes; revisit the 3s budget`,
);
assert.ok(all.length < 18 * 1024, `GOAT landing raw grew to ${all.length}`);

console.log(
  `PASS GOAT landing: ${all.length} raw bytes, ${gzipBytes} gzip bytes, zero subresources`,
);
