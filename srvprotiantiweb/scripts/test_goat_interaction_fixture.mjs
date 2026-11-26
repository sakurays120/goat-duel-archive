import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import initSqlJs from "sql.js";
import { loadGoatInteractionFixture } from "./support/goat_interaction_fixture.mjs";

const SQL = await initSqlJs(),
  db = new SQL.Database(readFileSync("resources-staging/goat/cards.cdb"));
try {
  const rows = new Map(
    db
      .exec("SELECT id, alias, type, ot, atk FROM datas")[0]
      .values.map(([id, ...rest]) => [id, rest]),
  );
  const limits = new Map(
    readFileSync("resources-staging/goat/lflist.conf", "utf8")
      .split(/\r?\n/)
      .flatMap((line) =>
        /^\d+ [0-3]$/.test(line) ? [line.split(" ").map(Number)] : [],
      ),
  );
  for (const fixture of [
    loadGoatInteractionFixture(),
    loadGoatInteractionFixture(true),
  ]) {
    assert.deepEqual(fixture.seed, [1, 2, 3, 4, 5, 6, 7, 8]);
    for (const [player, deck] of fixture.decks.entries()) {
      assert.equal(deck.main.length, 40);
      assert.equal(deck.extra.length, 0);
      assert.equal(deck.side.length, 15);
      const counts = new Map();
      for (const id of [...deck.main, ...deck.side]) {
        assert.ok(limits.has(id));
        const [alias, type, ot] = rows.get(id);
        assert.equal(type & 0x4000, 0);
        assert.ok(ot & 2);
        const canonical = alias || id;
        counts.set(canonical, (counts.get(canonical) || 0) + 1);
      }
      for (const [id, count] of counts)
        assert.ok(
          count <= (limits.get(id) ?? 0),
          `player ${player} exceeds canonical limit ${id}`,
        );
      assert.ok(
        fixture.expectedOpeningHands[player].every((id) =>
          deck.main.includes(id),
        ),
      );
    }
    assert.equal(
      rows.get(fixture.attacker)[3] - rows.get(fixture.defender)[3],
      fixture.expectedDamage,
    );
  }
  process.stdout.write(
    "PASS fixed GOAT scenario decks: real pool, canonical limits, 40/0/15 and expected battle damage\n",
  );
} finally {
  db.close();
}
