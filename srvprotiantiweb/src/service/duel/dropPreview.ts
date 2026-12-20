import type { ygopro } from "@/api";

type Slot = Pick<ygopro.CardLocation, "controller" | "zone" | "sequence">;
const previews = new WeakMap<object, { slot: Slot; claim: () => () => void }>();

// Keep the preview until the real card's spring is anchored in the same slot.
export function registerDropPreview(
  card: object,
  slot: Slot,
  claim: () => () => void,
) {
  const entry = { slot, claim };
  previews.set(card, entry);
  return () => {
    if (previews.get(card) === entry) previews.delete(card);
  };
}

export function claimDropPreview(card: object, to: Slot) {
  const entry = previews.get(card);
  if (!entry) return;
  const { slot } = entry;
  if (
    slot.controller !== to.controller ||
    slot.zone !== to.zone ||
    slot.sequence !== to.sequence
  )
    return;
  previews.delete(card);
  return entry.claim();
}
