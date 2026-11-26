import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import initSqlJs from "sql.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function auditGoatResources(db, list, pin) {
  const rows = db.exec("SELECT id, type FROM datas ORDER BY id")[0].values;
  const texts = new Set(
    db
      .exec("SELECT id FROM texts WHERE length(name)>0 AND desc IS NOT NULL")[0]
      .values.flat(),
  );
  const cards = new Map(rows);
  const tokens = new Set(
    rows.filter(([, type]) => type & 0x4000).map(([id]) => id),
  );
  assert.equal(rows.length, pin.metadataCount, "GOAT metadata count changed");
  assert.equal(db.exec("PRAGMA quick_check")[0].values[0][0], "ok");
  const lines = list.trim().split(/\r?\n/);
  assert.deepEqual(lines.splice(0, 2), ["!2005.4.1 W/O Exarion", "$whitelist"]);
  const quantities = new Map();
  for (const line of lines) {
    const match = /^(\d+) (\d+)$/.exec(line);
    assert.ok(match, "invalid GOAT whitelist entry");
    const id = Number(match[1]),
      quantity = Number(match[2]);
    assert.ok(quantity >= 0 && quantity <= 3, "invalid GOAT quantity");
    assert.ok(!quantities.has(id), "duplicate GOAT card ID");
    assert.ok(
      cards.has(id) && !tokens.has(id),
      "unknown card or token in GOAT pool",
    );
    assert.ok(texts.has(id), `missing GOAT card text ${id}`);
    quantities.set(id, quantity);
  }
  assert.equal(
    quantities.get(63749102),
    0,
    "Exarion Universe must be prohibited",
  );
  assert.equal(quantities.size, pin.cardPool.count, "GOAT pool count changed");
  const poolSha256 = sha(
    [...quantities.keys()].sort((a, b) => a - b).join("\n") + "\n",
  );
  assert.equal(
    poolSha256,
    pin.cardPool.cardIdsSha256,
    "GOAT pool identity changed",
  );
  return {
    poolCount: quantities.size,
    playableCount: [...quantities.values()].filter((q) => q > 0).length,
    tokenCount: tokens.size,
    metadataCount: rows.length,
    poolSha256,
  };
}

export async function buildGoatAssets() {
  const pinBytes = readFileSync(
    resolve(root, "src/variant/goat-resources.json"),
  );
  const pin = JSON.parse(pinBytes);
  assert.equal(pin.schemaVersion, 1);
  assert.equal(pin.environment, "goat");
  const contents = new Map();
  for (const [path, record] of Object.entries(pin.files)) {
    assert.ok(
      /^(lflist\.conf|(?:zh-CN|en-US|ja-JP|ko-KR)\/(?:cards\.cdb|strings\.conf))$/.test(
        path,
      ),
    );
    const bytes = readFileSync(resolve(root, record.source));
    assert.equal(
      sha(bytes),
      record.sha256,
      `GOAT resource changed: ${record.source}`,
    );
    contents.set(path, bytes);
  }
  assert.equal(
    sha(
      readFileSync(resolve(root, "resources-staging/goat/source-lflist.conf")),
    ),
    pin.serverLflistSha256,
  );
  const SQL = await initSqlJs();
  const db = new SQL.Database(contents.get("zh-CN/cards.cdb"));
  let report;
  try {
    report = auditGoatResources(
      db,
      contents.get("lflist.conf").toString(),
      pin,
    );
  } finally {
    db.close();
  }
  // Validate every input before publishing any output. The source pin is also
  // the manifest the browser compares against its embedded resource identity.
  const output = resolve(root, "public/environment", pin.revision);
  for (const [path, bytes] of contents) {
    const target = resolve(output, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
  }
  writeFileSync(resolve(output, "manifest.json"), pinBytes);
  process.stdout.write(`Verified ${pin.revision}: ${JSON.stringify(report)}\n`);
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await buildGoatAssets();
