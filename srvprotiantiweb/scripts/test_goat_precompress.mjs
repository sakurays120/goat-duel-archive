import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
  rmSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { precompressGoatAssets } from "./precompress_goat_assets.mjs";
const root = mkdtempSync(join(tmpdir(), "goat-gzip-"));
try {
  const bytes = Buffer.from("fixed metadata".repeat(1000));
  writeFileSync(join(root, "cards.cdb"), bytes);
  const html = Buffer.from(
    "<!doctype html><title>GOAT</title>" + "static home ".repeat(1000),
  );
  writeFileSync(join(root, "index.html"), html);
  writeFileSync(join(root, "card.jpg"), bytes);
  writeFileSync(join(root, "small.json"), "{}");
  const report = precompressGoatAssets(root);
  assert.equal(report.files.length, 2);
  assert.deepEqual(readFileSync(join(root, "cards.cdb")), bytes);
  assert.deepEqual(gunzipSync(readFileSync(join(root, "cards.cdb.gz"))), bytes);
  assert.deepEqual(
    brotliDecompressSync(readFileSync(join(root, "cards.cdb.br"))),
    bytes,
  );
  assert.deepEqual(readFileSync(join(root, "index.html")), html);
  assert.deepEqual(gunzipSync(readFileSync(join(root, "index.html.gz"))), html);
  assert.deepEqual(
    brotliDecompressSync(readFileSync(join(root, "index.html.br"))),
    html,
  );
  assert.equal(
    report.files.find((file) => file.path === "cards.cdb").brotliBytes,
    readFileSync(join(root, "cards.cdb.br")).length,
  );
  assert.ok(!existsSync(join(root, "card.jpg.gz")));
  assert.ok(!existsSync(join(root, "card.jpg.br")));
  assert.ok(!existsSync(join(root, "small.json.gz")));
  assert.ok(!existsSync(join(root, "small.json.br")));
  symlinkSync(join(root, "cards.cdb"), join(root, "link.cdb"));
  assert.throws(() => precompressGoatAssets(root), /symlinks/);
  console.log(
    "PASS build-time gzip+brotli: source identity, transparent decode, image/tiny-file exclusion and symlink refusal",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
