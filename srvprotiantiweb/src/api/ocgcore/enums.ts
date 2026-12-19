/**
 * Runtime values of the small protobuf enum subset needed by the shared UI
 * stores. Keeping them here lets the initial shell stay free of the generated
 * protobuf IDL and the google-protobuf runtime; the numbers mirror ocgcore.proto.
 */
export const HandType = {
  UNKNOWN: 0,
  ROCK: 1,
  SCISSORS: 2,
  PAPER: 3,
} as const;

export const CardZone = {
  DECK: 0,
  HAND: 1,
  MZONE: 2,
  SZONE: 3,
  GRAVE: 4,
  REMOVED: 5,
  EXTRA: 6,
  ONFIELD: 7,
  FZONE: 8,
  PZONE: 9,
  TZONE: 10,
  EMPTY: 11,
} as const;

export const SelfType = {
  UNKNOWN: 0,
  PLAYER1: 1,
  PLAYER2: 2,
  PLAYER3: 3,
  PLAYER4: 4,
  PLAYER5: 5,
  PLAYER6: 6,
  OBSERVER: 100,
} as const;

export const PlayerChangeState = {
  UNKNOWN: 0,
  MOVE: 1,
  READY: 2,
  NO_READY: 3,
  LEAVE: 4,
  TO_OBSERVER: 5,
} as const;

export const PlayerType = {
  UNKNOWN: 0,
  FirstStrike: 1,
  SecondStrike: 2,
  Observer: 3,
} as const;

export const PhaseType = {
  UNKNOWN: 0,
  DRAW: 1,
  STANDBY: 2,
  MAIN1: 3,
  BATTLE_START: 4,
  BATTLE_STEP: 5,
  DAMAGE: 6,
  DAMAGE_GAL: 7,
  BATTLE: 8,
  MAIN2: 9,
  END: 10,
} as const;
