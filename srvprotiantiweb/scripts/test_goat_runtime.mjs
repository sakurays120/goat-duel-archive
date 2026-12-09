import assert from "node:assert/strict";
import {
  goatRuntimeValidator,
  defaultGoatRuntimeConfig,
} from "./goat_runtime_config.mjs";
const validate = await goatRuntimeValidator();
const valid = defaultGoatRuntimeConfig({
  VITE_DUEL_WS_URL: "wss://127.0.0.1:14402",
  VITE_GOAT_RESOURCE_VERSION_URL:
    "http://127.0.0.1:17922/api/resources/version",
});
assert.equal(
  validate(valid).instances[0].webSocketUrl,
  valid.instances[0].webSocketUrl,
);
const deploymentPin = "a".repeat(64);
assert.equal(
  validate({
    ...valid,
    instances: [{ ...valid.instances[0], serverLockSha256: deploymentPin }],
  }).instances[0].serverLockSha256,
  deploymentPin,
);
const { serverLockSha256, ...legacyInstance } = valid.instances[0];
assert.equal(
  validate({ ...valid, instances: [legacyInstance] }).instances[0]
    .serverLockSha256,
  serverLockSha256,
);
const invalids = [
  { instances: [{ ...valid.instances[0], serverLockSha256: "unknown" }] },
  { schemaVersion: 2 },
  { selectedInstanceId: "absent" },
  { environment: { ...valid.environment, databaseSha256: "wrong" } },
  { environment: { ...valid.environment, resourceRevision: "1103" } },
  {
    instances: [{ ...valid.instances[0], webSocketUrl: "ws://game.example/" }],
  },
  {
    instances: [
      {
        ...valid.instances[0],
        webSocketUrl: "wss://user:secret@game.example/",
      },
    ],
  },
  {
    instances: [
      { ...valid.instances[0], resourceVersionUrl: "http://game.example/api" },
    ],
  },
  { instances: [{ ...valid.instances[0], protocolVersion: 1 }] },
  {
    instances: [
      {
        ...valid.instances[0],
        features: { ...valid.instances[0].features, replays: true },
      },
    ],
  },
  { instances: [valid.instances[0], valid.instances[0]] },
];
for (const patch of invalids)
  assert.throws(() => validate({ ...valid, ...patch }));
const second = {
  ...valid.instances[0],
  id: "migration",
  webSocketUrl: "wss://new.example/duel",
  resourceVersionUrl: "https://new.example/api/resources/version",
};
assert.equal(
  validate({
    ...valid,
    selectedInstanceId: "migration",
    instances: [valid.instances[0], second],
  }).instances[1].id,
  "migration",
);
assert.equal(
  validate({
    ...valid,
    instances: [{ ...valid.instances[0], maintenance: true }],
  }).instances[0].maintenance,
  true,
);
console.log(
  "PASS GOAT runtime schema, resource pins, secure endpoints, feature gates and alternate instance selection",
);
