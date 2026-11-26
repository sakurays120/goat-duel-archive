export const isGoatEnvironment =
  import.meta.env?.VITE_RULE_ENVIRONMENT === "goat";
export const activeResourceRevision = isGoatEnvironment
  ? "goat-200504-v1"
  : "1103-201103-v2";

export function isValidGoatRoom(value: string): boolean {
  return /^goat#[0-9]+$/.test(value) && value.length <= 19;
}
