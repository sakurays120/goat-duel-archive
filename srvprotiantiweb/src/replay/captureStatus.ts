import { proxy } from "valtio";

/** Tiny status store shared by replay capture and the layout receipt banner. */
export const replayCaptureStatus = proxy({
  state: "idle" as
    | "idle"
    | "receiving"
    | "saved"
    | "temporary"
    | "missing"
    | "error",
  saved: 0,
  detail: "",
  notice: "Waiting",
});
