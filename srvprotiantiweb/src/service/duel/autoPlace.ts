import { ygopro } from "@/api/ocgcore/idl/ocgcore";
import { type Container } from "@/container";

// Only an explicitly submitted summon/set action permits automatic placement.
const preferredPlaces = new WeakMap<
  Container,
  { conn: Container["conn"]; zone: ygopro.CardZone; sequence: number }
>();
export function takePreferredPlace(container: Container) {
  const place = preferredPlaces.get(container);
  preferredPlaces.delete(container);
  return place?.conn === container.conn ? place : undefined;
}

const intents = new WeakMap<
  Container,
  { conn: Container["conn"]; zone: ygopro.CardZone }
>();
export function setPlacementIntent(
  container: Container,
  zone?: ygopro.CardZone,
  sequence?: number,
) {
  intents.delete(container);
  preferredPlaces.delete(container);
  if (zone !== undefined && sequence !== undefined)
    preferredPlaces.set(container, { conn: container.conn, zone, sequence });
  if (zone !== undefined)
    intents.set(container, { conn: container.conn, zone });
}
export function takePlacementIntent(container: Container) {
  const intent = intents.get(container);
  intents.delete(container);
  return intent?.conn === container.conn ? intent.zone : undefined;
}

/** Effects, opponent zones, mixed zones and multiple placements remain manual. */
export function automaticPlace(
  count: number,
  player: number,
  places: readonly {
    controller: number;
    zone: ygopro.CardZone;
    sequence: number;
  }[],
  zone: ygopro.CardZone | undefined,
) {
  if (
    count !== 1 ||
    zone === undefined ||
    !places.length ||
    !places.every(
      (place) =>
        place.controller === player &&
        place.zone === zone &&
        place.sequence >= 0 &&
        place.sequence < 5,
    )
  )
    return;
  return [...places].sort((a, b) => a.sequence - b.sequence)[0];
}

/** Scapegoat asks once for each of its four differently coloured tokens. */
export function sheepTokenPlace(
  code: number | undefined,
  count: number,
  player: number,
  places: Parameters<typeof automaticPlace>[2],
) {
  if (!code || code < 73915052 || code > 73915055) return;
  return automaticPlace(count, player, places, ygopro.CardZone.MZONE);
}

export interface PositionPreference {
  code: number;
  position: ygopro.CardPosition;
}

const preferredPositions = new WeakMap<
  Container,
  { conn: Container["conn"]; preference: PositionPreference }
>();

export function setPositionPreference(
  container: Container,
  preference?: PositionPreference,
) {
  preferredPositions.delete(container);
  if (preference)
    preferredPositions.set(container, { conn: container.conn, preference });
}

export function takePreferredPosition(
  container: Container,
  code: number,
  legal: readonly ygopro.CardPosition[],
) {
  const saved = preferredPositions.get(container);
  preferredPositions.delete(container);
  if (
    saved?.conn === container.conn &&
    saved.preference.code === code &&
    legal.includes(saved.preference.position)
  ) {
    return saved.preference.position;
  }
}
