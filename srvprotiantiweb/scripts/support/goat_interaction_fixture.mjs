import { readFileSync } from "node:fs";
export function loadGoatInteractionFixture(sorting = false) {
  const fixture = JSON.parse(
    readFileSync("scripts/fixtures/goat/interactions.json"),
  );
  if (sorting) {
    const slots = fixture.openingInputIndices[0];
    fixture.decks[0].main[slots[0]] = 16768387;
    fixture.decks[0].main[slots[1]] = fixture.attacker;
    fixture.expectedOpeningHands[0][0] = 16768387;
    fixture.expectedOpeningHands[0][1] = fixture.attacker;
    fixture.secondMonster = 16768387;
  }
  return fixture;
}
