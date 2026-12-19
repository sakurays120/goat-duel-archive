export interface SettingProps {
  defaultKey?:
    | "audio"
    | "language"
    | "messages"
    | "animation"
    | "operations"
    | "replay"
    | "other";
}

/** Lightweight event request; the settings dialog itself is lazy-loaded. */
export function openSettingPanel(props: SettingProps) {
  window.dispatchEvent(
    new CustomEvent("neos:open-settings", { detail: props }),
  );
}
