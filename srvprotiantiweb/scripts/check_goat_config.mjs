import { readFileSync } from "node:fs";
import { goatRuntimeValidator } from "./goat_runtime_config.mjs";
const validate = await goatRuntimeValidator();
const config = validate(
  JSON.parse(
    readFileSync(process.argv[2] ?? "dist-goat/goat-config.json", "utf8"),
  ),
);
console.log(
  `PASS GOAT config ${config.revision}; selected ${config.selectedInstanceId}; ${config.instances.length} instance(s)`,
);
