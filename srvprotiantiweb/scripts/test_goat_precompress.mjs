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
import { gunzipSync } from "node:zlib";
import { precompressGoatAssets } from "./precompress_goat_assets.mjs";
const root = mkdtempSync(join(tmpdir(), "goat-gzip-"));
try {
  const bytes = Buffer.from("fixed metadata".repeat(1000));
  writeFileSync(join(root, "cards.cdb"), bytes);
  writeFileSync(join(root, "card.jpg"), bytes);
  writeFileSync(join(root, "small.json"), "{}");
  const report = precompressGoatAssets(root);
  assert.equal(report.files.length, 1);
  assert.deepEqual(readFileSync(join(root, "cards.cdb")), bytes);
  assert.deepEqual(gunzipSync(readFileSync(join(root, "cards.cdb.gz"))), bytes);
  assert.ok(!existsSync(join(root, "card.jpg.gz")));
  assert.ok(!existsSync(join(root, "small.json.gz")));
  symlinkSync(join(root, "cards.cdb"), join(root, "link.cdb"));
  assert.throws(() => precompressGoatAssets(root), /symlinks/);
  console.log(
    "PASS build-time gzip: source identity, transparent decode, image/tiny-file exclusion and symlink refusal",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
