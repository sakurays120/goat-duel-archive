import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import initSqlJs from "sql.js";
import { auditGoatResources } from "./build_goat_assets.mjs";

const pin = JSON.parse(
  readFileSync(new URL("../src/variant/goat-resources.json", import.meta.url)),
);
const SQL = await initSqlJs();
const dbBytes = readFileSync(
  new URL("../resources-staging/goat/cards.cdb", import.meta.url),
);
const list = readFileSync(
  new URL("../resources-staging/goat/lflist.conf", import.meta.url),
  "utf8",
);

test("matches the server pool, excludes tokens and prohibits Exarion Universe", () => {
  const db = new SQL.Database(dbBytes);
  try {
    const report = auditGoatResources(db, list, pin);
    assert.equal(report.poolCount, 1740);
    assert.equal(report.playableCount, 1718);
    assert.equal(report.tokenCount, 152);
    assert.equal(
      createHash("sha256").update(dbBytes).digest("hex"),
      pin.files["zh-CN/cards.cdb"].sha256,
    );
  } finally {
    db.close();
  }
});

test("rejects duplicate IDs, wrong quantities and missing text", () => {
  const db = new SQL.Database(dbBytes);
  try {
    assert.throws(
      () => auditGoatResources(db, list + "32864 3\n", pin),
      /duplicate/,
    );
    assert.throws(
      () => auditGoatResources(db, list.replace(/^(\d+) [0-3]$/m, "$1 4"), pin),
      /quantity/,
    );
    db.run("DELETE FROM texts WHERE id = 32864");
    assert.throws(() => auditGoatResources(db, list, pin), /text/);
  } finally {
    db.close();
  }
});
