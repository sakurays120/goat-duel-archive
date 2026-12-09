import { sendSelectMultiResponse, ygopro } from "@/api";
import MsgSelectCard = ygopro.StocGameMessage.MsgSelectCard;

import { Container } from "@/container";
import { displaySelectActionsModal } from "@/ui/Duel/Message/SelectActionsModal";

import { fetchCheckCardMeta } from "../utils";
import { takeDragAttackTarget } from "./dragAttack";

export default async (container: Container, selectCard: MsgSelectCard) => {
  const { cancelable, min, max, cards } = selectCard;
  const conn = container.conn;
  const context = container.context;

  const draggedAttack = takeDragAttackTarget(container, selectCard);
  if (draggedAttack?.target) {
    sendSelectMultiResponse(conn, [draggedAttack.target.response]);
    return;
  }

  // TODO: handle release_param

  if (
    !draggedAttack &&
    !cancelable &&
    min === 1 &&
    max === 1 &&
    cards.length === 1
  ) {
    // auto send
    sendSelectMultiResponse(conn, [cards[0].response]);
    return;
  }

  const { selecteds, mustSelects, selectables } = await fetchCheckCardMeta(
    context,
    cards,
  );
  await displaySelectActionsModal({
    cancelable,
    min,
    max,
    selecteds,
    mustSelects,
    selectables,
  });
};
