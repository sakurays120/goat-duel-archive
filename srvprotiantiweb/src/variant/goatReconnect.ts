const tokens = new WeakMap<object, string>();

export function goatReconnectFrame(token: string): Uint8Array {
  if (!/^[0-9a-f]{32}$/.test(token))
    throw new Error("Invalid GOAT reconnect token");
  const frame = new Uint8Array(35);
  frame.set([33, 0, 0xfd]);
  frame.set(new TextEncoder().encode(token), 3);
  return frame;
}

export function rememberGoatReconnectToken(
  connection: object,
  payload: Uint8Array,
) {
  if (payload.length !== 32) return;
  const token = new TextDecoder().decode(payload);
  if (!/^[0-9a-f]{32}$/.test(token))
    throw new Error("Invalid GOAT reconnect token");
  tokens.set(connection, token);
}

export function getGoatReconnectToken(connection: object): string | undefined {
  return tokens.get(connection);
}

export function readGoatReconnectMessage(
  connection: object,
  payload: Uint8Array,
): "token" | "accepted" | "rejected" {
  if (payload.length === 32) {
    rememberGoatReconnectToken(connection, payload);
    return "token";
  }
  if (payload.length === 1 && payload[0] <= 1)
    return payload[0] === 0 ? "accepted" : "rejected";
  throw new Error("Invalid GOAT reconnect acknowledgement");
}
