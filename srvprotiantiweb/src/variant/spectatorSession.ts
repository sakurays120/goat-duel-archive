import type { WebSocketStream } from "@/infra";

// Intent belongs to the connection, so retries and old sockets cannot share it.
const pending = new WeakSet<WebSocketStream>();
const requested = new WeakSet<WebSocketStream>();
export const expectsSpectatorSeat = (conn: WebSocketStream) =>
  requested.has(conn);

export function requestSpectatorSeat(conn: WebSocketStream) {
  pending.add(conn);
  requested.add(conn);
}

export function consumeSpectatorSeatRequest(conn: WebSocketStream): boolean {
  return pending.delete(conn);
}
