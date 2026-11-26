import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import initSqlJs from "sql.js";
const SQL = await initSqlJs(),
  db = new SQL.Database(readFileSync("resources-staging/goat/cards.cdb"));
const rows = db.exec(
  "SELECT d.id,d.alias,d.type,t.name FROM datas d JOIN texts t ON d.id=t.id ORDER BY d.id",
)[0].values;
db.close();
const ids = [
  11091375, 41420027, 99597615, 16768387, 40619825, 70046172, 73915051,
  63749102,
];
const token = rows.filter((row) => [73915052, 73915055].includes(row[0]));
const alias = rows.find((row) => row[0] === 14898067);
for (const id of [...token.map((row) => row[0]), alias?.[0], alias?.[1]])
  if (id && !ids.includes(id)) ids.push(id);
const folder = ".audit-tmp/goat-image-samples";
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_BROWSER_EXECUTABLE ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 },
    deviceScaleFactor: 1,
  });
  const results = [];
  let html =
    '<html lang="zh"><meta charset="utf-8"><body style="margin:20px;background:#101827;color:white;font:15px sans-serif"><h1>GOAT 卡图内容样本核对</h1><p>仅为代表性样本，不代替逐卡内容验收。中文 / 英文图源；卡名来自固定服务端数据库。</p><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:14px">';
  for (const id of ids) {
    const row = rows.find((row) => row[0] === id);
    if (!row) continue;
    for (const locale of ["zh-CN", "en-US"]) {
      const url = `https://cdn02.moecube.com:444/images/ygopro-images-${locale}/${id}.jpg`;
      const response = await page.request.get(url, { timeout: 30000 });
      if (!response.ok())
        throw Error(`${id} ${locale} HTTP ${response.status()}`);
      const bytes = await response.body();
      results.push({
        id,
        name: row[3],
        alias: row[1],
        token: !!(row[2] & 0x4000),
        locale,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        bytes: bytes.length,
      });
      html += `<section><img data-card-id="${id}" data-locale="${locale}" style="width:100%;aspect-ratio:59/86;object-fit:contain" src="data:image/jpeg;base64,${bytes.toString(
        "base64",
      )}"><div>${id} · ${locale}</div><strong>${row[3]}</strong><div>${
        row[1] ? `异画原卡 ${row[1]}` : row[2] & 0x4000 ? "衍生物" : "普通编号"
      }</div></section>`;
    }
  }
  await page.setContent(html + "</div></body></html>");
  await page.locator("img").evaluateAll(async (images) => {
    for (const image of images) await image.decode();
  });
  const dimensions = await page
    .locator("img")
    .evaluateAll((images) =>
      images.map((image) => ({
        id: Number(image.dataset.cardId),
        locale: image.dataset.locale,
        width: image.naturalWidth,
        height: image.naturalHeight,
      })),
    );
  for (const result of results)
    Object.assign(
      result,
      dimensions.find(
        (row) => row.id === result.id && row.locale === result.locale,
      ),
    );
  await page.screenshot({
    path: folder + "/contact-sheet.png",
    fullPage: true,
  });
  writeFileSync(
    folder + "/result.json",
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        scope:
          "representative image decode and visual review samples; no full-pool art identity claim",
        results,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    `PASS ${results.length} images decoded; inspect ${folder}/contact-sheet.png`,
  );
} finally {
  await browser.close();
}
