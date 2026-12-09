import { getStrings, sendSelectEffectYnResponse, ygopro } from "@/api";
import type { Container } from "@/container";
import { displayYesNoModal } from "@/ui/Duel/Message";
import { duelResultSource } from "@/variant/duelResults";

import { dragAttackDirectChoice } from "./dragAttack";

type MsgSelectYesNo = ygopro.StocGameMessage.MsgSelectYesNo;

export default async (container: Container, selectYesNo: MsgSelectYesNo) => {
  const effect_description = selectYesNo.effect_description;

  const msg = getStrings(effect_description);
  const direct =
    effect_description === 31 ? dragAttackDirectChoice(container) : undefined;
  let accepted: boolean;
  if (direct !== undefined) {
    accepted = direct;
    sendSelectEffectYnResponse(container.conn, accepted);
  } else {
    accepted = await displayYesNoModal(msg);
  }
  const result = {
    kind: "yesNo",
    value: effect_description,
    accepted,
  } as const;
  container.context.historyStore.putResult(
    container.context,
    result,
    selectYesNo.player,
    duelResultSource(result),
    "response",
  );
};
