import { readFileSync, lstatSync, realpathSync } from "node:fs";
import { resolve, relative, sep } from "node:path";
import { createHash } from "node:crypto";
export function collectGoatAdminSources(sourceRoot) {
  const root = realpathSync(sourceRoot),
    manifest = JSON.parse(
      readFileSync(resolve(root, "ARCHIVE_MANIFEST.json"), "utf8"),
    );
  if (!Array.isArray(manifest.files))
    throw Error("Archive file manifest required");
  const seen = new Set(),
    entries = [];
  for (const entry of manifest.files) {
    const path = entry.path;
    if (
      typeof path !== "string" ||
      !/^(srvprotiantiweb|Nostalgia-duel-server)\//.test(path) ||
      path.includes("\\") ||
      /[\x00-\x1f\x7f]/.test(path) ||
      path.split("/").some((x) => x === ".." || x === "." || !x)
    )
      throw Error("Unsafe archive path");
    if (seen.has(path)) throw Error("Duplicate archive path");
    seen.add(path);
    if (
      path
        .split("/")
        .some((x) =>
          [".git", "node_modules", ".audit-tmp", "private-fixtures"].includes(
            x,
          ),
        ) ||
      /(^|\/)\.env(?:$|\.(?!.*example$))/.test(path) ||
      /\.(pem|key|har|pcap|pcapng|log)$/i.test(path)
    )
      throw Error("Private or runtime file in administrator source");
    let cursor = root;
    for (const part of path.split("/")) {
      cursor = resolve(cursor, part);
      if (lstatSync(cursor).isSymbolicLink())
        throw Error("Archive path escapes source root through symlink");
    }
    const full = resolve(root, path),
      actual = realpathSync(full),
      rel = relative(root, actual);
    if (
      rel.startsWith(".." + sep) ||
      rel === ".." ||
      rel.startsWith(sep) ||
      lstatSync(full).isSymbolicLink() ||
      !lstatSync(full).isFile()
    )
      throw Error("Archive path escapes source root");
    const bytes = readFileSync(full);
    if (
      bytes.length !== entry.bytes ||
      createHash("sha256").update(bytes).digest("hex") !== entry.sha256
    )
      throw Error("Archive source checksum mismatch: " + path);
    entries.push({ path, bytes: entry.bytes, sha256: entry.sha256 });
  }
  return {
    entries,
    fingerprint: createHash("sha256")
      .update(JSON.stringify(entries))
      .digest("hex"),
  };
}
