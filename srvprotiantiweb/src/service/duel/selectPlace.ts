import { sendSelectPlaceResponse, ygopro } from "@/api";
import { Container } from "@/container";
import { InteractType } from "@/stores";
import { settingStore } from "@/stores/settingStore";
import { isGoatEnvironment } from "@/variant/ruleEnvironment";

import {
  automaticPlace,
  sheepTokenPlace,
  takePlacementIntent,
  takePreferredPlace,
} from "./autoPlace";

type MsgSelectPlace = ygopro.StocGameMessage.MsgSelectPlace;

export default async (container: Container, selectPlace: MsgSelectPlace) => {
  const conn = container.conn;
  const context = container.context;
  context.placeStore.clearAllInteractivity();
  context.placeStore.startPlaceSelection(selectPlace.count);

  const intent = takePlacementIntent(container);
  const candidates = selectPlace.places;
  const preferred = takePreferredPlace(container);
  const requested =
    selectPlace.count === 1 &&
    preferred &&
    candidates.find(
      (place) =>
        place.controller === selectPlace.player &&
        place.zone === preferred.zone &&
        place.sequence === preferred.sequence,
    );
  const automatic =
    (isGoatEnvironment &&
      sheepTokenPlace(
        context.matStore.hint.code,
        selectPlace.count,
        selectPlace.player,
        candidates,
      )) ||
    requested ||
    (isGoatEnvironment && settingStore.autoPlace
      ? automaticPlace(
          selectPlace.count,
          selectPlace.player,
          candidates,
          intent,
        )
      : undefined);
  if (
    selectPlace.count === 1 &&
    candidates.length > 0 &&
    (candidates.length === 1 || automatic)
  ) {
    const place = automatic || candidates[0];
    context.matStore.hint.msg = "";
    sendSelectPlaceResponse(conn, {
      controller: place.controller,
      zone: place.zone,
      sequence: place.sequence,
    });

    return;
  }

  for (const place of selectPlace.places) {
    switch (place.zone) {
      case ygopro.CardZone.MZONE:
      case ygopro.CardZone.SZONE:
        const block = context.placeStore.of(context, place);
        if (block) {
          block.interactivity = {
            interactType: InteractType.PLACE_SELECTABLE,
            response: {
              controller: place.controller,
              zone: place.zone,
              sequence: place.sequence,
            },
          };
        }
        break;
    }
  }
};
