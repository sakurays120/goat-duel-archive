import {
  type BoardGeometry,
  boardGeometry,
} from "@/ui/Shared/DuelBoard/geometry";
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
/** Reference portrait: four full-width field rows, compact far hand and large near hand. */
export function goatPortraitLayout(
  width: number,
  height: number,
  flipped = false,
) {
  const scale = Math.min(
    1.2,
    Math.max(1, width) / 860,
    Math.max(1, height) / 600,
  );
  const logicalHeight = Math.max(600, height / scale);
  const nearHand = clamp(logicalHeight * 0.23, 170, 278),
    farHand = clamp(logicalHeight * 0.07, 44, 92),
    gap = clamp(logicalHeight * 0.016, 10, 22);
  const row = clamp(
    (logicalHeight -
      nearHand -
      farHand -
      32 -
      16 -
      2 * gap -
      Math.max(70, 168 / scale)) /
      4,
    64,
    176,
  );
  const farHandY = -logicalHeight / 2 + 8 + farHand / 2,
    nearHandY = logicalHeight / 2 - 8 - nearHand / 2;
  const farSpellY = farHandY + farHand / 2 + 16 + row / 2,
    farMonsterY = farSpellY + row + gap;
  const nearSpellY = nearHandY - nearHand / 2 - 16 - row / 2,
    nearMonsterY = nearSpellY - row - gap;
  const phaseY = (farMonsterY + nearMonsterY) / 2 - 8 / scale;
  const geometry: BoardGeometry = {
    ...boardGeometry({ wide: false, masterRule: 1, roomy: false }),
    BOARD_WIDTH: 860,
    BOARD_HEIGHT: logicalHeight,
    BLOCK_WIDTH: 124,
    BLOCK_HEIGHT_M: row,
    BLOCK_HEIGHT_S: row,
    COL_GAP: 8,
    ROW_GAP: gap,
    CARD_HEIGHT_O: 104,
    DECK_CARD_HEIGHT: 104,
    DECK_OFFSET_X: 112,
    DECK_ROTATE_Z: 0,
    BLOCK_OUTSIDE_OFFSET_X: 12,
    portrait: {
      nearHandHeight: flipped ? farHand : nearHand,
      farHandHeight: flipped ? nearHand : farHand,
      nearHandY: flipped ? -farHandY : nearHandY,
      farHandY: flipped ? -nearHandY : farHandY,
      nearMonsterY: flipped ? -farMonsterY : nearMonsterY,
      farMonsterY: flipped ? -nearMonsterY : farMonsterY,
      nearSpellY: flipped ? -farSpellY : nearSpellY,
      farSpellY: flipped ? -nearSpellY : farSpellY,
      phaseY: flipped ? -phaseY : phaseY,
      banishY: flipped ? -(phaseY - 28 / scale) : phaseY - 28 / scale,
      handWidth: 804,
    },
  };
  return { geometry, scale, phaseTop: height / 2 + phaseY * scale };
}
