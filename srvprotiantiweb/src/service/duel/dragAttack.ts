import { ygopro } from "@/api";
import { type Container } from "@/container";

const ATTACK_TARGET_HINT = 549;
const attacks = new WeakMap<
  Container,
  {
    conn: Container["conn"];
    targetUuid?: string;
    direct?: boolean;
    targetPrompt: boolean;
  }
>();

export function setDragAttack(
  container: Container,
  targetUuid?: string,
  direct?: boolean,
) {
  attacks.delete(container);
  if (targetUuid || direct !== undefined) {
    attacks.set(container, {
      conn: container.conn,
      targetUuid,
      direct,
      targetPrompt: false,
    });
  }
}

export function noteDragAttackHint(container: Container, hint: number) {
  const attack = attacks.get(container);
  if (attack) attack.targetPrompt = hint === ATTACK_TARGET_HINT;
}

export function takeDragAttackTarget(
  container: Container,
  selection: ygopro.StocGameMessage.MsgSelectCard,
) {
  const attack = attacks.get(container);
  attacks.delete(container);
  if (
    !attack?.targetPrompt ||
    attack.conn !== container.conn ||
    selection.min !== 1 ||
    selection.max !== 1
  )
    return;
  const { cardStore, matStore } = container.context;
  if (!matStore.isMe(selection.player)) return;
  const target = selection.cards.find(
    ({ location }) =>
      location.zone === ygopro.CardZone.MZONE &&
      !matStore.isMe(location.controller) &&
      cardStore.at(location.zone, location.controller, location.sequence)
        ?.uuid === attack.targetUuid,
  );
  return { target };
}

export function dragAttackDirectChoice(container: Container) {
  const attack = attacks.get(container);
  return attack?.conn === container.conn ? attack.direct : undefined;
}
