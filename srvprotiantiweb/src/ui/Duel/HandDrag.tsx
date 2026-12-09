import "./handDrag.css";

import { useEffect } from "react";

import { getCardStr, ygopro } from "@/api";
import { getUIContainer } from "@/container/compat";
import { cardStore, InteractType, isMe, matStore } from "@/stores";
import { isGoatEnvironment } from "@/variant/ruleEnvironment";

import { runActiveAction } from "./Message";
import { interactTypeToString } from "./utils";

const HOLD_DELAY_MS = 500;
const { HAND, MZONE, SZONE, GRAVE } = ygopro.CardZone;
const { SUMMON, SP_SUMMON, MSET, SSET, ACTIVATE } = InteractType;
type Card = (typeof cardStore.inner)[number];
type DragAction = Card["idleInteractivities"][number];
interface DropOption {
  action: DragAction;
  label: string;
  description: string;
  detail?: string;
  position?: ygopro.CardPosition;
}
interface Destination {
  controller: number;
  zone: ygopro.CardZone;
  sequence: number;
}

/** Only commands advertised by the current Core question can start a gesture. */
function actionsAt(card: Card, zone: ygopro.CardZone) {
  const monster = ((card.meta.data.type ?? 0) & 1) !== 0;
  return card.idleInteractivities.filter(({ interactType: action }) =>
    zone === MZONE
      ? monster && [SUMMON, SP_SUMMON, MSET].includes(action)
      : zone === GRAVE
      ? monster && action === ACTIVATE
      : zone === SZONE && !monster && [SSET, ACTIVATE].includes(action),
  );
}

function chooseNearDrop(
  options: DropOption[],
  signal: AbortSignal,
  point: { x: number; y: number },
  name: string,
  setCancel: (cancel: (() => void) | undefined) => void,
): Promise<DropOption | undefined> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(undefined);
      return;
    }
    const overlay = document.createElement("div");
    overlay.className = "duel-drop-overlay";
    const menu = document.createElement("div");
    menu.className = "duel-drop-menu";
    menu.dataset.testid = "duel-drop-menu";
    menu.setAttribute("role", "group");
    menu.setAttribute("aria-label", name);
    const cancel = () => finish();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        cancel();
      }
    };
    function finish(choice?: DropOption) {
      signal.removeEventListener("abort", cancel);
      document.removeEventListener("keydown", onKey, true);
      setCancel(undefined);
      overlay.remove();
      resolve(choice);
    }
    for (const option of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = option.label;
      button.title = option.description;
      button.setAttribute(
        "aria-label",
        `${option.label} · ${option.description}`,
      );
      if (option.detail) {
        const detail = document.createElement("small");
        detail.textContent = option.detail;
        button.append(detail);
      }
      button.addEventListener("click", () => finish(option));
      menu.append(button);
    }
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) cancel();
    });
    overlay.append(menu);
    document.body.append(overlay);
    const bounds = overlay.getBoundingClientRect();
    const { width, height } = menu.getBoundingClientRect();
    const x = point.x - bounds.left;
    const y = point.y - bounds.top;
    const above = y - height - 14;
    menu.style.left = `${Math.max(
      8,
      Math.min(x - width / 2, bounds.width - width - 8),
    )}px`;
    menu.style.top = `${Math.max(
      8,
      Math.min(above >= 8 ? above : y + 14, bounds.height - height - 8),
    )}px`;
    setCancel(cancel);
    signal.addEventListener("abort", cancel, { once: true });
    document.addEventListener("keydown", onKey, true);
  });
}

async function dropCard(
  card: Card,
  destination: Destination,
  choose: (
    options: DropOption[],
    signal: AbortSignal,
    name: string,
  ) => Promise<DropOption | undefined>,
) {
  const container = getUIContainer();
  await runActiveAction(container, async (lease) => {
    const actions = actionsAt(card, destination.zone);
    if (!actions.length) return;
    const multipleEffects =
      actions.filter(({ interactType }) => interactType === ACTIVATE).length >
      1;
    const options = actions.flatMap((action): DropOption[] => {
      switch (action.interactType) {
        case SUMMON:
          return [{ action, label: "NS", description: "攻击表示 · 通常召唤" }];
        case MSET:
          return [{ action, label: "SET", description: "里侧守备表示 · 盖放" }];
        case SSET:
          return [{ action, label: "SET", description: "盖放" }];
        case SP_SUMMON:
          return [
            {
              action,
              label: "SS/ATK",
              description: "攻击表示 · 特殊召唤",
              position: ygopro.CardPosition.FACEUP_ATTACK,
            },
            {
              action,
              label: "SS/DEF",
              description: "守备表示 · 特殊召唤",
              position: ygopro.CardPosition.FACEUP_DEFENSE,
            },
          ];
        case ACTIVATE: {
          const detail = multipleEffects
            ? getCardStr(card.meta, (action.activateIndex ?? 0) & 0xf) ??
              `效果 ${actions.indexOf(action) + 1}`
            : undefined;
          return [
            {
              action,
              label: "EFFECT",
              description: detail ?? "发动效果",
              detail,
            },
          ];
        }
        default:
          return [];
      }
    });
    const choice = await choose(
      options,
      lease.signal,
      card.meta.text.name ?? String(card.code),
    );
    if (!choice || !lease.valid()) return;
    const { action, position } = choice;
    if (!card.idleInteractivities.includes(action)) return;
    return {
      response: action.response,
      responseSource: action.responseSource,
      positionPreference:
        position === undefined ? undefined : { code: card.code, position },
      placeZone: destination.zone === GRAVE ? undefined : destination.zone,
      placeSequence:
        destination.zone === GRAVE ? undefined : destination.sequence,
      label: `${interactTypeToString(action.interactType)} · ${
        card.meta.text.name
      }`,
    };
  });
}

export function HandDrag() {
  useEffect(() => {
    if (!isGoatEnvironment) return;
    let drag:
      | {
          id: number;
          touch: boolean;
          menuOpened?: boolean;
          card: Card;
          element: HTMLElement;
          x: number;
          y: number;
          ghost?: HTMLElement;
          conn: ReturnType<typeof getUIContainer>["conn"];
          command: typeof matStore.phase.command;
          actions: Card["idleInteractivities"];
        }
      | undefined;
    let suppressClickUntil = 0;
    let frame = 0;
    let point = { x: 0, y: 0 };
    let hovered: HTMLElement | undefined;
    let holdTimer: number | undefined;
    let cancelMenu: (() => void) | undefined;
    const highlighted = new Set<HTMLElement>();
    const clear = () => {
      window.clearTimeout(holdTimer);
      cancelAnimationFrame(frame);
      frame = 0;
      drag?.ghost?.remove();
      drag?.element.removeAttribute("data-hand-dragging");
      highlighted.forEach((element) => {
        element.removeAttribute("data-drag-candidate");
        element.removeAttribute("data-drag-over");
      });
      highlighted.clear();
      hovered = undefined;
      drag = undefined;
    };
    const valid = () =>
      drag &&
      getUIContainer().conn === drag.conn &&
      !drag.conn.signal.aborted &&
      drag.conn.ws.readyState === 1 &&
      !drag.conn.resuming &&
      drag.command === matStore.phase.command &&
      cardStore.inner.includes(drag.card) &&
      drag.card.location.zone === HAND &&
      drag.card.idleInteractivities.length > 0 &&
      drag.actions.every((action) =>
        drag!.card.idleInteractivities.includes(action),
      );
    const destinationOf = (element: HTMLElement): Destination => ({
      controller: Number(element.dataset.controller),
      zone: Number(element.dataset.zoneValue),
      sequence: Number(element.dataset.sequence ?? 0),
    });
    const eligible = (element: HTMLElement, card: Card) => {
      const destination = destinationOf(element);
      if (destination.controller !== card.location.controller) return false;
      if (!actionsAt(card, destination.zone).length) return false;
      if (destination.zone === GRAVE) return true;
      const fieldSpell = ((card.meta.data.type ?? 0) & 0x80000) !== 0;
      const allowedSequence =
        destination.zone === SZONE && fieldSpell
          ? destination.sequence === 5
          : destination.sequence < 5;
      return (
        allowedSequence &&
        !cardStore.inner.some(
          (other) =>
            !other.location.is_overlay &&
            other.location.controller === destination.controller &&
            other.location.zone === destination.zone &&
            other.location.sequence === destination.sequence,
        )
      );
    };
    const openMenu = (card: Card, destination: Destination) => {
      const anchor = { ...point };
      void dropCard(card, destination, (options, signal, name) => {
        if (drag) drag.menuOpened = true;
        return chooseNearDrop(options, signal, anchor, name, (cancel) => {
          cancelMenu = cancel;
        });
      });
    };
    const paint = () => {
      frame = 0;
      if (drag?.menuOpened) return;
      if (!valid() || !drag?.ghost) {
        clear();
        return;
      }
      drag.ghost.style.transform = `translate3d(${point.x - 28}px, ${
        point.y - 78
      }px, 0)`;
      const target =
        document
          .elementsFromPoint(point.x, point.y)
          .map((element) =>
            element.closest<HTMLElement>('[data-testid="duel-zone"]'),
          )
          .find((element) => element && highlighted.has(element)) ?? undefined;
      if (target === hovered) return;
      window.clearTimeout(holdTimer);
      hovered?.removeAttribute("data-drag-over");
      hovered = target;
      if (!target) return;
      target.setAttribute("data-drag-over", "true");
      if (!drag.touch) return;
      holdTimer = window.setTimeout(() => {
        if (
          !drag ||
          !valid() ||
          hovered !== target ||
          !target.isConnected ||
          !eligible(target, drag.card)
        )
          return;
        openMenu(drag.card, destinationOf(target));
      }, HOLD_DELAY_MS);
    };
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || drag || cancelMenu) return;
      if (
        Array.from(document.querySelectorAll(".ant-modal-wrap")).some(
          (element) => element.getClientRects().length > 0,
        )
      )
        return;
      const element = (event.target as Element).closest<HTMLElement>(
        '[data-testid="duel-card"]',
      );
      const card = cardStore.inner.find(
        (item) => item.uuid === element?.dataset.cardUuid,
      );
      if (
        !element ||
        !card ||
        card.location.zone !== HAND ||
        !isMe(card.location.controller) ||
        !matStore.phase.command ||
        ![MZONE, SZONE, GRAVE].some((zone) => actionsAt(card, zone).length)
      )
        return;
      drag = {
        id: event.pointerId,
        touch: event.pointerType !== "mouse",
        card,
        element,
        x: event.clientX,
        y: event.clientY,
        conn: getUIContainer().conn,
        command: matStore.phase.command,
        actions: [...card.idleInteractivities],
      };
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id || drag.menuOpened) return;
      if (!valid()) {
        clear();
        return;
      }
      if (!drag.ghost) {
        const dx = event.clientX - drag.x,
          dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          clear();
          return;
        }
        const ghost = document.createElement("div");
        ghost.className = "duel-hand-ghost";
        const face =
          drag.element.querySelector<HTMLElement>('[style*="--src"]');
        if (face) {
          const clone = face.cloneNode(true) as HTMLElement;
          clone.style.position = "relative";
          clone.style.width = "100%";
          clone.style.height = "100%";
          clone.style.transform = "none";
          ghost.append(clone);
        } else ghost.textContent = drag.card.meta.text.name ?? "";
        document.body.append(ghost);
        drag.ghost = ghost;
        drag.element.setAttribute("data-hand-dragging", "true");
        drag.element.setPointerCapture(event.pointerId);
        document
          .querySelectorAll<HTMLElement>('[data-testid="duel-zone"]')
          .forEach((element) => {
            if (eligible(element, drag!.card)) {
              highlighted.add(element);
              element.setAttribute("data-drag-candidate", "true");
            }
          });
      }
      event.preventDefault();
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const end = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const active = !!drag.ghost;
      if (active) {
        point = { x: event.clientX, y: event.clientY };
        paint();
        suppressClickUntil = Date.now() + 400;
      }
      if (event.type === "pointercancel") cancelMenu?.();
      const card = drag?.card;
      const destination = hovered && destinationOf(hovered);
      const accepted =
        event.type === "pointerup" &&
        !drag?.touch &&
        valid() &&
        active &&
        card &&
        destination;
      clear();
      if (accepted) openMenu(card, destination);
    };
    const click = (event: MouseEvent) => {
      if (
        Date.now() < suppressClickUntil &&
        (event.target as Element).closest(
          '[data-testid="duel-card"], [data-testid="duel-zone"]',
        )
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const cancel = () => {
      cancelMenu?.();
      clear();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointermove", move, { passive: false });
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
    document.addEventListener("click", click, true);
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      cancel();
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
      document.removeEventListener("click", click, true);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, []);
  return null;
}
