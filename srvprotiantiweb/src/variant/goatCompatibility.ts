import pin from "./goat-resources.json";
import type { HostInfo } from "./hostInfo";

export function assertGoatHostInfo(host: HostInfo, sideOverride = false) {
  if (
    (host.lflist !== pin.lflistHash && !(sideOverride && host.lflist === 0)) ||
    host.rule !== 1 ||
    host.mode !== 1 ||
    host.duelRule !== 1 ||
    host.startLp !== 8000 ||
    host.startHand !== 5 ||
    host.drawCount !== 1 ||
    host.noCheckDeck ||
    host.noShuffleDeck
  ) {
    throw new Error("GOAT 规则或禁限表与网页资源不匹配，已停止连接。");
  }
}

const verifiedConnections = new WeakSet<object>();
const completedGames = new WeakSet<object>();

// Transfer eligibility only after the server accepts this specific recovery.
const pendingResumes = new WeakMap<
  object,
  { verified: boolean; completed: boolean }
>();
export function prepareGoatRoomResume(connection: object, previous: object) {
  pendingResumes.set(connection, {
    verified: verifiedConnections.has(previous),
    completed: completedGames.has(previous),
  });
}
export function acknowledgeGoatRoomResume(
  connection: object,
  accepted: boolean,
) {
  const previous = pendingResumes.get(connection);
  pendingResumes.delete(connection);
  if (!accepted || !previous?.verified) return;
  verifiedConnections.add(connection);
  if (previous.completed) completedGames.add(connection);
}

export function noteGoatGameEnded(connection: object) {
  completedGames.add(connection);
}

export function noteGoatGameStarted(connection: object) {
  completedGames.delete(connection);
}

export function acceptGoatRoomInfo(connection: object, host: HostInfo) {
  // The pinned server sends JOIN_GAME(hash=0) after MSG_WIN, then DUEL_START
  // and CHANGE_SIDE, to permit original-deck siding. Never allow this on a
  // unverified connection or during an active game.
  assertGoatHostInfo(
    host,
    verifiedConnections.has(connection) && completedGames.has(connection),
  );
  verifiedConnections.add(connection);
}

export function assertGoatServerResources(
  value: unknown,
  expectedLockSha256 = pin.serverLockSha256,
) {
  const server = value as {
    schemaVersion?: number;
    fixedNostalgia?: {
      schemaVersion?: number;
      lock?: { sha256?: string };
      formats?: {
        goat?: {
          cardPool?: { count?: number; cardIdsSha256?: string };
          lflist?: { hash?: number; sha256?: string };
        };
      };
    };
  } | null;
  const fixed = server?.fixedNostalgia,
    goat = fixed?.formats?.goat;
  if (
    server?.schemaVersion !== 1 ||
    fixed?.schemaVersion !== 1 ||
    fixed.lock?.sha256 !== expectedLockSha256 ||
    goat?.cardPool?.count !== pin.cardPool.count ||
    goat.cardPool.cardIdsSha256 !== pin.cardPool.cardIdsSha256 ||
    goat.lflist?.hash !== pin.lflistHash ||
    goat.lflist.sha256 !== pin.serverLflistSha256
  ) {
    throw new Error(
      "GOAT 服务器资源版本未知或与网页不一致，请联系站点管理员。",
    );
  }
}

export function goatResourceDigest(resource: string): string | undefined {
  const pathname = new URL(resource, document.baseURI).pathname;
  const marker = `/environment/${pin.revision}/`;
  const offset = pathname.lastIndexOf(marker);
  if (offset < 0) return undefined;
  const file = pathname.slice(offset + marker.length);
  return pin.files[file as keyof typeof pin.files]?.sha256;
}
