import type { WebSocketStream } from "@/infra/stream";
import { cardStore } from "@/stores/cardStore";
import { chatStore } from "@/stores/chatStore";
import { historyStore } from "@/stores/historyStore";
import { matStore } from "@/stores/matStore/store";
import { placeStore } from "@/stores/placeStore";
import { roomStore } from "@/stores/roomStore";
import { sideStore } from "@/stores/sideStore";

import { CONTAINERS } from ".";
import { Context } from "./context";
import { Container } from "./impl";

const UI_KEY = "NEOS_UI";

export const isUIContainer = (container: Container) =>
  CONTAINERS.get(UI_KEY) === container;

export const hasUIContainer = () => CONTAINERS.has(UI_KEY);

export function initUIContainer(conn: WebSocketStream) {
  const context = new Context({
    matStore,
    cardStore,
    placeStore,
    roomStore,
    chatStore,
    sideStore,
    historyStore,
  });
  const container = new Container(context, conn);

  CONTAINERS.set(UI_KEY, container);
}

export function getUIContainer(): Container {
  const container = CONTAINERS.get(UI_KEY);

  if (container) {
    return container;
  } else {
    throw Error("UI Container not initialized !!");
  }
}
