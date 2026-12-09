export const isGoatEnvironment =
  import.meta.env?.VITE_RULE_ENVIRONMENT === "goat";
export const activeResourceRevision = isGoatEnvironment
  ? "goat-200504-v1"
  : "1103-201103-v2";

export const goatRankedRoom = "goat#TT";

export function isValidGoatRankedIdentity(value: string): boolean {
  const parts = value.split("$");
  return (
    parts.length === 2 &&
    value.length <= 19 &&
    !!parts[0].trim() &&
    !/[:\0\r\n\\]/.test(parts[0]) &&
    /^[0-9A-Za-z]{4,6}$/.test(parts[1])
  );
}

export function isValidGoatRoom(value: string): boolean {
  return (
    value.length <= 19 &&
    (value === goatRankedRoom || /^goat#[0-9]+$/.test(value))
  );
}
