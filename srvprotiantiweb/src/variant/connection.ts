import { proxy } from "valtio";

export const connectionStore = proxy<{
  state: "idle" | "connecting" | "connected" | "recovering" | "disconnected";
  detail: string;
  unexpectedObserver: boolean;
  pendingJoinMessage: string;
  epoch: number;
  resumeRoute?: string;
}>({
  unexpectedObserver: false,
  state: "idle",
  detail: "",
  pendingJoinMessage: "",
  epoch: 0,
});
