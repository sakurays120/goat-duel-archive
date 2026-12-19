import { readdirSync, readFileSync, writeFileSync, lstatSync } from "node:fs";
import { resolve, relative, extname, join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
export function precompressGoatAssets(directory) {
  const root = resolve(directory),
    files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry),
        stat = lstatSync(path);
      if (stat.isSymbolicLink()) throw Error("No symlinks in static output");
      if (stat.isDirectory()) walk(path);
      else if (
        stat.isFile() &&
        [".cdb", ".js", ".css", ".wasm", ".json", ".txt", ".html"].includes(
          extname(path),
        ) &&
        stat.size >= 4096
      ) {
        const bytes = readFileSync(path),
          encoded = gzipSync(bytes, { level: 9 }),
          brotli = brotliCompressSync(bytes, {
            params: {
              [constants.BROTLI_PARAM_QUALITY]: 11,
              [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length,
            },
          });
        if (encoded.length < bytes.length * 0.9) {
          writeFileSync(path + ".gz", encoded);
          const brotliSmaller = brotli.length < bytes.length * 0.9;
          if (brotliSmaller) writeFileSync(path + ".br", brotli);
          files.push({
            path: relative(root, path).replaceAll("\\", "/"),
            originalBytes: bytes.length,
            gzipBytes: encoded.length,
            brotliBytes: brotliSmaller ? brotli.length : null,
            sha256: createHash("sha256").update(bytes).digest("hex"),
          });
        }
      }
    }
  };
  walk(root);
  return {
    algorithm: "gzip+brotli",
    level: 9,
    brotliQuality: 11,
    files,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  console.log(
    JSON.stringify(
      precompressGoatAssets(process.argv[2] || "dist-goat"),
      null,
      2,
    ),
  );
