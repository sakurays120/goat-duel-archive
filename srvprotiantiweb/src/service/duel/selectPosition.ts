import { sendSelectPositionResponse, ygopro } from "@/api";
import { type Container } from "@/container";
import { displayPositionModal } from "@/ui/Duel/Message";

import { takePreferredPosition } from "./autoPlace";

type MsgSelectPosition = ygopro.StocGameMessage.MsgSelectPosition;

export default async (
  container: Container,
  selectPosition: MsgSelectPosition,
) => {
  const positions = selectPosition.positions.map(
    (position) => position.position,
  );
  const preferred = takePreferredPosition(
    container,
    selectPosition.code,
    positions,
  );
  if (preferred !== undefined) {
    sendSelectPositionResponse(container.conn, preferred);
    container.context.matStore.hint.msg = "";
    return;
  }
  await displayPositionModal(positions);
};
