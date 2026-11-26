import {
  baseGeometry,
  type BoardGeometry,
  boardGeometry,
  geometryCssVars,
} from "@/ui/Shared/DuelBoard/geometry";
import { roomyStatsQuery } from "@/variant/cardStats";
import { goatPortraitLayout } from "@/variant/goatPortraitLayout";
import { isGoatEnvironment } from "@/variant/ruleEnvironment";

/** Live geometry of the online board. Only the online Mat updates it; offline
 * boards compute their own `boardGeometry` and never touch this object. */
export const matConfig: BoardGeometry = { ...baseGeometry };

const applyToBody = (g: BoardGeometry) => {
  for (const [key, value] of Object.entries(geometryCssVars(g)))
    document.body.style.setProperty(key, value);
};

/** Card and zone CSS outside a board (e.g. card images) read these defaults. */
export function setCssProperties() {
  applyToBody(matConfig);
}

/** CSS and online spring coordinates share the same responsive geometry. */
export function updateMatLayout(
  wide: boolean,
  masterRule: number,
  viewport?: { width: number; height: number; flipped: boolean },
) {
  const next =
    isGoatEnvironment &&
    !wide &&
    viewport &&
    window.matchMedia("(orientation: portrait)").matches
      ? goatPortraitLayout(viewport.width, viewport.height, viewport.flipped)
          .geometry
      : boardGeometry({
          wide,
          masterRule,
          roomy: window.matchMedia(roomyStatsQuery).matches,
        });
  const changed = JSON.stringify(next) !== JSON.stringify(matConfig);
  delete matConfig.portrait;
  Object.assign(matConfig, next);
  applyToBody(matConfig);
  return changed;
}
