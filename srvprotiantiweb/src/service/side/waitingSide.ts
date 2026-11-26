import { ygopro } from "@/api";
import { Container } from "@/container";
import { RoomStage, SideStage } from "@/stores";
export function handleWaitingSide(
  container: Container,
  _: ygopro.StocWaitingSide,
) {
  // WAITING_SIDE belongs to spectators; it must not close a player's editor.
  if (
    container.context.roomStore.selfType ===
    ygopro.StocTypeChange.SelfType.OBSERVER
  ) {
    const context = container.context;
    context.sideStore.stage = SideStage.WAITING;
    // A late spectator may join during Side without any MSG_START/history.
    // Enter the read-only duel wait directly, rather than stalling in lobby.
    context.matStore.selfType =
      ygopro.StocGameMessage.MsgStart.PlayerType.Observer;
    context.roomStore.stage = RoomStage.DUEL_START;
  }
}
