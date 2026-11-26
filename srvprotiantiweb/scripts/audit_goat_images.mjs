import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import initSqlJs from "sql.js";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const config = JSON.parse(readFileSync("neos.config.prod.json"));
const pin = JSON.parse(readFileSync("src/variant/goat-resources.json"));
const database = readFileSync("resources-staging/goat/cards.cdb");
const databaseSha256 = createHash("sha256").update(database).digest("hex");
assert.equal(databaseSha256, pin.files["zh-CN/cards.cdb"].sha256);
const SQL = await initSqlJs();
const db = new SQL.Database(database);
const ids = db.exec("SELECT id FROM datas ORDER BY id")[0].values.flat();
db.close();
const pool = new Set(
  readFileSync("resources-staging/goat/lflist.conf", "utf8")
    .split(/\r?\n/)
    .flatMap((line) =>
      /^\d+ [0-3]$/.test(line) ? [Number(line.split(" ")[0])] : [],
    ),
);
const folder = ".audit-tmp/goat-image-audit";
mkdirSync(folder, { recursive: true });
const report = {
  checkedAt: new Date().toISOString(),
  method:
    "HEAD, redirects followed; availability only, not image decode or art identity",
  totalMetadata: ids.length,
  databaseSha256,
  imageBase: config.releaseResource.img,
  poolCount: pool.size,
  complete: false,
  results: [],
};
const tasks = ["zh-CN", "en-US"].flatMap((locale) =>
  ids.map((code) => ({ locale, code })),
);
let next = 0;
const save = () =>
  writeFileSync(
    `${folder}/result.json`,
    JSON.stringify(report, null, 2) + "\n",
  );
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (next < tasks.length) {
      const { locale, code } = tasks[next++];
      const url = `${config.releaseResource.img.replace(
        "zh-CN",
        locale,
      )}/${code}.jpg`;
      let result;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch(url, {
            method: "HEAD",
            signal: AbortSignal.timeout(10000),
          });
          const contentType = response.headers.get("content-type") ?? "";
          result = {
            locale,
            code,
            inPool: pool.has(code),
            status: response.status,
            contentType,
            available: response.ok && contentType.startsWith("image/"),
          };
          if (response.status < 500) break;
        } catch (error) {
          result = {
            locale,
            code,
            inPool: pool.has(code),
            available: false,
            error: error.name,
          };
        }
      }
      report.results.push(result);
      if (report.results.length % 100 === 0) {
        save();
        console.log(`${report.results.length}/${tasks.length}`);
      }
    }
  }),
);
report.results.sort(
  (a, b) => a.locale.localeCompare(b.locale) || a.code - b.code,
);
report.complete = true;
report.summary = Object.fromEntries(
  ["zh-CN", "en-US"].map((locale) => {
    const rows = report.results.filter((row) => row.locale === locale);
    return [
      locale,
      {
        checked: rows.length,
        available: rows.filter((row) => row.available).length,
        unavailable: rows.filter((row) => !row.available).length,
        poolUnavailable: rows.filter((row) => row.inPool && !row.available)
          .length,
      },
    ];
  }),
);
save();
console.log(JSON.stringify(report.summary));
