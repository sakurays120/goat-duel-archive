import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const sample = readFileSync(
  "neos-assets/structure-decks/goat-sample-Starter.ydk",
  "utf8",
);
const main = sample
  .split("#main\n")[1]
  .split("#extra")[0]
  .trim()
  .split("\n")
  .map(Number);
const room = `goat#${Date.now()}`;
const peers = [];
function frame(command, body = Buffer.alloc(0)) {
  const b = Buffer.alloc(body.length + 3);
  b.writeUInt16LE(body.length + 1);
  b[2] = command;
  body.copy(b, 3);
  return b;
}
function open(index) {
  const socket = new WebSocket("ws://127.0.0.1:14002");
  socket.binaryType = "arraybuffer";
  const peer = {
    socket,
    index,
    draws: [],
    commands: [],
    buffer: Buffer.alloc(0),
  };
  peers.push(peer);
  socket.addEventListener("open", () => {
    const player = Buffer.alloc(40);
    player.write(`GOAT Seed ${index}`, "utf16le");
    const join = Buffer.alloc(48);
    join.writeUInt16LE(0x1362);
    join.writeUInt16LE(0xcccc, 2);
    join.write(room, 8, "utf16le");
    socket.send(Buffer.concat([frame(0x10, player), frame(0x12, join)]));
  });
  socket.addEventListener("message", (event) => {
    peer.buffer = Buffer.concat([peer.buffer, Buffer.from(event.data)]);
    while (peer.buffer.length >= 3) {
      const length = peer.buffer.readUInt16LE();
      if (peer.buffer.length < length + 2) break;
      const packet = peer.buffer.subarray(0, length + 2);
      peer.buffer = peer.buffer.subarray(length + 2);
      peer.commands.push(packet[2]);
      if (packet[2] === 3)
        socket.send(frame(3, Buffer.from([index === 0 ? 2 : 1])));
      if (packet[2] === 4) socket.send(frame(4, Buffer.from([1])));
      if (packet[2] === 0x18) socket.send(frame(0x16));
      if (packet[2] === 1 && packet[3] === 90) {
        for (let i = 0; i < packet[5]; i++) {
          const id = packet.readUInt32LE(6 + i * 4) & 0x7fffffff;
          if (id) peer.draws.push(id);
        }
      }
      if (
        packet[2] === 1 &&
        packet[3] === 11 &&
        index === 0 &&
        peer.draws.length === 6
      ) {
        const answer = Buffer.alloc(4);
        answer.writeInt32LE(7);
        socket.send(frame(1, answer));
      }
      if (packet[2] === 1 && packet[3] === 16) {
        const answer = Buffer.alloc(4, 0xff);
        socket.send(frame(1, answer));
      }
    }
  });
  return peer;
}
async function until(check) {
  const deadline = Date.now() + 12000;
  while (!check()) {
    if (Date.now() > deadline) throw Error("seed probe timeout");
    await new Promise((r) => setTimeout(r, 30));
  }
}
try {
  for (let index = 0; index < 2; index++) {
    const peer = open(index);
    await until(() => peer.commands.includes(0x13));
  }
  for (const peer of peers) {
    const deck = Buffer.alloc(8 + main.length * 4);
    deck.writeUInt32LE(main.length);
    main.forEach((id, i) => deck.writeUInt32LE(id, 8 + i * 4));
    peer.socket.send(frame(2, deck));
    peer.socket.send(frame(0x22));
  }
  await new Promise((r) => setTimeout(r, 100));
  peers[0].socket.send(frame(0x25));
  await until(() => peers.every((p) => p.draws.length >= 6));
  const result = {
    seed: [1, 2, 3, 4, 5, 6, 7, 8],
    input: main,
    draws: peers.map((p) => p.draws.slice(0, 6)),
    inputIndices: peers.map((p) =>
      p.draws.slice(0, 6).map((id) => main.indexOf(id)),
    ),
  };
  assert.ok(result.inputIndices.flat().every((i) => i >= 0));
  mkdirSync(".audit-tmp/goat-scenarios", { recursive: true });
  writeFileSync(
    ".audit-tmp/goat-scenarios/draw-order.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  process.stdout.write(
    JSON.stringify({ inputIndices: result.inputIndices }) + "\n",
  );
} finally {
  for (const peer of peers) peer.socket.close();
}
