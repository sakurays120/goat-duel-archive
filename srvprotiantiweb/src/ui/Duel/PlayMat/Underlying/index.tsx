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
    const theme = document.createElement("meta");
    theme.name = "theme-color";
    theme.content = getComputedStyle(root)
      .getPropertyValue("--duel-field-color")
      .trim();
    root.classList.add("goat-duel-theme");
    document.head.append(theme);
    return () => {
      theme.remove();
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
