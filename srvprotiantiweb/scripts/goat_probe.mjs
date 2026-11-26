import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

export function decodeHostInfo(bytes) {
  if (bytes.length < 20) throw new Error("incomplete STOC_JOIN_GAME HostInfo");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    lflist: view.getUint32(0, true),
    rule: bytes[4],
    mode: bytes[5],
    duelRule: bytes[6],
    startLp: view.getUint32(12, true),
  };
}

export function verifyGoatResources(resources) {
  if (resources?.schemaVersion !== 1)
    throw new Error("unknown resource schema");
  const fixed = resources.fixedNostalgia;
  const goat = fixed?.formats?.goat;
  if (!goat) throw new Error("server does not declare GOAT resources");
  const digest = /^[a-f0-9]{64}$/;
  if (
    ![
      fixed.lock?.sha256,
      goat.cardPool?.cardIdsSha256,
      goat.lflist?.sha256,
    ].every((value) => typeof value === "string" && digest.test(value))
  ) {
    throw new Error("missing or invalid resource digest");
  }
  if (
    !Number.isInteger(goat.cardPool.count) ||
    goat.cardPool.count <= 0 ||
    !Number.isInteger(goat.lflist.hash) ||
    goat.lflist.hash < 0 ||
    goat.lflist.hash > 0xffffffff
  )
    throw new Error("invalid GOAT resource identity");
  return {
    lockSha256: fixed.lock.sha256,
    cardPool: goat.cardPool,
    lflistHash: goat.lflist.hash,
    lflistSha256: goat.lflist.sha256,
  };
}

function frame(command, payload = Buffer.alloc(0)) {
  const header = Buffer.alloc(3);
  header.writeUInt16LE(payload.length + 1);
  header[2] = command;
  return Buffer.concat([header, payload]);
}

function joinBytes(name, room) {
  const player = Buffer.alloc(40);
  player.write(name, 0, 38, "utf16le");
  const join = Buffer.alloc(48);
  join.writeUInt16LE(0x1362);
  join.writeUInt16LE(0xcccc, 2);
  join.write(room, 8, 38, "utf16le");
  return Buffer.concat([frame(0x10, player), frame(0x12, join)]);
}

async function joinPeer(url, name, room, sockets, encodeJoin) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    sockets.push(socket);
    socket.binaryType = "arraybuffer";
    let buffered = Buffer.alloc(0);
    let host;
    let seat;
    const finish = (error) => {
      clearTimeout(timer);
      socket.removeEventListener("message", receive);
      socket.removeEventListener("error", failed);
      socket.removeEventListener("close", closed);
      if (error) reject(error);
      else resolve({ host, seat });
    };
    const failed = () =>
      finish(new Error("WebSocket connection or TLS failed"));
    const closed = () =>
      finish(new Error("connection closed before room admission"));
    const timer = setTimeout(
      () => finish(new Error("room admission timeout")),
      8000,
    );
    const receive = (event) => {
      try {
        if (!(event.data instanceof ArrayBuffer))
          throw new Error("non-binary protocol message");
        buffered = Buffer.concat([buffered, Buffer.from(event.data)]);
        if (buffered.length > 65537)
          throw new Error("protocol buffer limit exceeded");
        while (buffered.length >= 2) {
          const length = buffered.readUInt16LE();
          if (length === 0) throw new Error("invalid zero-length frame");
          if (buffered.length < length + 2) break;
          const packet = buffered.subarray(0, length + 2);
          buffered = buffered.subarray(length + 2);
          if (packet[2] === 0x02)
            throw new Error("server rejected room admission");
          if (packet[2] === 0x12) host = decodeHostInfo(packet.subarray(3));
          if (packet[2] === 0x13 && length >= 2) seat = packet[3] & 0xf;
          if (host && seat !== undefined) return finish();
        }
      } catch (error) {
        finish(error);
      }
    };
    socket.addEventListener("open", () => socket.send(encodeJoin(name, room)), {
      once: true,
    });
    socket.addEventListener("message", receive);
    socket.addEventListener("error", failed);
    socket.addEventListener("close", closed);
  });
}

export async function probeGoat(wsUrl, resourcesUrl, options = {}) {
  const endpoint = new URL(wsUrl);
  if (!["ws:", "wss:"].includes(endpoint.protocol))
    throw new Error("expected WS or WSS URL");
  if (
    endpoint.protocol === "ws:" &&
    !["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname)
  ) {
    throw new Error("plaintext WS is allowed only for loopback probes");
  }
  const response = await fetch(resourcesUrl, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok)
    throw new Error(`resources API returned HTTP ${response.status}`);
  const resources = verifyGoatResources(await response.json());
  const sockets = [];
  const room = `goat#${Date.now()}`;
  try {
    const encodeJoin = options.encodeJoin ?? joinBytes;
    const host = await joinPeer(
      wsUrl,
      "GOAT Audit A",
      room,
      sockets,
      encodeJoin,
    );
    const guest = await joinPeer(
      wsUrl,
      "GOAT Audit B",
      room,
      sockets,
      encodeJoin,
    );
    assert.deepEqual(
      [host.seat, guest.seat],
      [0, 1],
      "two players must occupy distinct seats",
    );
    for (const peer of [host, guest]) {
      assert.deepEqual(
        peer.host,
        {
          lflist: resources.lflistHash,
          rule: 1,
          mode: 1,
          duelRule: 1,
          startLp: 8000,
        },
        "GOAT HostInfo differs from expected rules/resources",
      );
    }
    return {
      checkedAt: new Date().toISOString(),
      scope: "resource identity and two-player WS admission",
      room,
      protocolVersion: "0x1362",
      codec: options.codecName ?? "independent-probe",
      resources,
      players: [host, guest],
      fullBrowserDuelVerified: false,
    };
  } finally {
    for (const socket of sockets) socket.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const result = await probeGoat(
      process.argv[2] ?? "ws://127.0.0.1:14002",
      process.argv[3] ?? "http://127.0.0.1:17922/api/resources/version",
    );
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`GOAT probe failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
