import { useEffect } from "react";
import { useSnapshot } from "valtio";

import { ygopro } from "@/api";
import { isMe, matStore } from "@/stores";
import { DuelBackground } from "@/ui/Shared/DuelShell/DuelBackground";
import { isGoatEnvironment } from "@/variant/ruleEnvironment";

/** Online backdrop: near is the viewer's side (or the spectator's view). */
export const Underlying: React.FC = () => {
  useEffect(() => {
    if (!isGoatEnvironment) return;
    const root = document.documentElement;
    root.classList.add("goat-duel-theme");
    return () => {
      root.classList.remove("goat-duel-theme");
    };
  }, []);

  const { currentPlayer, selfType, observerView } = useSnapshot(matStore);
  const near =
    selfType === ygopro.StocGameMessage.MsgStart.PlayerType.Observer
      ? currentPlayer === observerView
      : isMe(currentPlayer);
  return <DuelBackground near={near} />;
};
