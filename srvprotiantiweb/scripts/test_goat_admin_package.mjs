import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { collectGoatAdminSources } from "./support/goat_admin_package.mjs";
const root = mkdtempSync(join(tmpdir(), "goat-package-"));
try {
  mkdirSync(join(root, "srvprotiantiweb"));
  mkdirSync(join(root, "Nostalgia-duel-server"));
  const bytes = Buffer.from("fixed source"),
    entry = {
      path: "srvprotiantiweb/package.json",
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    };
  writeFileSync(join(root, entry.path), bytes);
  const manifest = (entries) =>
    writeFileSync(
      join(root, "ARCHIVE_MANIFEST.json"),
      JSON.stringify({ files: entries }),
    );
  manifest([entry]);
  assert.equal(collectGoatAdminSources(root).entries.length, 1);
  for (const path of [
    "../secret",
    "srvprotiantiweb/../secret",
    "srvprotiantiweb/.env",
    "srvprotiantiweb/.env.production",
    "Nostalgia-duel-server/server.key",
    "srvprotiantiweb/.audit-tmp/private.json",
  ]) {
    manifest([{ ...entry, path }]);
    assert.throws(() => collectGoatAdminSources(root));
  }
  manifest([entry, entry]);
  assert.throws(() => collectGoatAdminSources(root), /Duplicate/);
  manifest([{ ...entry, sha256: "0".repeat(64) }]);
  assert.throws(() => collectGoatAdminSources(root), /checksum/);
  symlinkSync(join(root, entry.path), join(root, "srvprotiantiweb/link"));
  manifest([{ ...entry, path: "srvprotiantiweb/link" }]);
  assert.throws(() => collectGoatAdminSources(root), /escapes/);
  manifest([entry]);
  assert.equal(
    collectGoatAdminSources(root).fingerprint,
    collectGoatAdminSources(root).fingerprint,
  );
  console.log(
    "PASS administrator source archive: exact hashes, duplicate/traversal/private-file/symlink refusal and stable fingerprint",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
