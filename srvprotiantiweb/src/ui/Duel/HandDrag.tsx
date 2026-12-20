import "./handDrag.css";

import { useEffect } from "react";
import { subscribe } from "valtio";

import { getCardStr, ygopro } from "@/api";
import { getUIContainer } from "@/container/compat";
import { registerDropPreview } from "@/service/duel/dropPreview";
import { cardStore, InteractType, isMe, matStore } from "@/stores";
import { isGoatEnvironment } from "@/variant/ruleEnvironment";

import { runActiveAction } from "./Message";
import { interactTypeToString } from "./utils";

const HOLD_DELAY_MS = 200;
const ATTACK_DELAY_MS = 100;
const SNAP_DISTANCE = 14;
const MENU_CLEARANCE = 30;
const SLIDE_THRESHOLD = 12;
const { HAND, MZONE, SZONE, GRAVE } = ygopro.CardZone;
const { SUMMON, SP_SUMMON, MSET, SSET, ACTIVATE, ATTACK } = InteractType;
type Card = (typeof cardStore.inner)[number];
type DragAction = Card["idleInteractivities"][number];
interface DropOption {
  action: DragAction;
  label: string;
  description: string;
  detail?: string;
  position?: ygopro.CardPosition;
  directAttack?: boolean;
}
interface Point {
  x: number;
  y: number;
}
interface DropMenu {
  cancel: () => void;
  slide: (point: Point) => void;
  release: (point: Point) => boolean;
}
interface Destination {
  controller: number;
  zone: ygopro.CardZone;
  sequence: number;
  attackTargetUuid?: string;
  directAttack?: boolean;
}

/** Only commands advertised by the current Core question can start a gesture. */
function actionsAt(card: Card, zone: ygopro.CardZone) {
  if (card.location.zone === MZONE)
    return card.idleInteractivities.filter(
      (action) =>
        action.interactType === ATTACK && action.responseSource === "battle",
    );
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
  point: Point,
  name: string,
  setMenu: (menu: DropMenu | undefined) => void,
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
    const optionsByButton = new Map<Element, DropOption>();
    let highlighted: Element | undefined;
    const buttonAt = ({ x, y }: Point) => {
      if (Math.hypot(x - point.x, y - point.y) < SLIDE_THRESHOLD) return;
      const button = document.elementFromPoint(x, y)?.closest("button");
      return button && optionsByButton.has(button) ? button : undefined;
    };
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
      setMenu(undefined);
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
      optionsByButton.set(button, option);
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
    const above = y - height - MENU_CLEARANCE;
    menu.style.left = `${Math.max(
      8,
      Math.min(x - width / 2, bounds.width - width - 8),
    )}px`;
    menu.style.top = `${Math.max(
      8,
      Math.min(
        above >= 8 ? above : y + MENU_CLEARANCE,
        bounds.height - height - 8,
      ),
    )}px`;
    setMenu({
      cancel,
      slide(point) {
        const button = buttonAt(point);
        if (button === highlighted) return;
        highlighted?.removeAttribute("data-slide-active");
        highlighted = button;
        highlighted?.setAttribute("data-slide-active", "true");
      },
      release(point) {
        const button = buttonAt(point);
        const choice =
          button && button === highlighted
            ? optionsByButton.get(button)
            : undefined;
        finish(choice);
        return choice !== undefined;
      },
    });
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
  return runActiveAction(container, async (lease) => {
    const actions = actionsAt(card, destination.zone);
    if (!actions.length) return;
    const multipleEffects =
      actions.filter(({ interactType }) => interactType === ACTIVATE).length >
      1;
    const orderedActions =
      destination.zone === SZONE && ((card.meta.data.type ?? 0) & 2) !== 0
        ? [
            ...actions.filter((action) => action.interactType === ACTIVATE),
            ...actions.filter((action) => action.interactType !== ACTIVATE),
          ]
        : actions;
    const options = orderedActions.flatMap((action): DropOption[] => {
      switch (action.interactType) {
        case ATTACK: {
          const options: DropOption[] = destination.attackTargetUuid
            ? [
                {
                  action,
                  label: "ATK",
                  description: "攻击目标怪兽",
                  directAttack: false,
                },
              ]
            : [];
          if (action.directAttackAble)
            options.push({
              action,
              label: "Dir. ATK",
              description: "直接攻击玩家",
              directAttack: true,
            });
          return options;
        }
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
      attackTargetUuid: choice.directAttack
        ? undefined
        : destination.attackTargetUuid,
      directAttack: choice.directAttack,
      placeZone:
        destination.zone === GRAVE || card.location.zone === MZONE
          ? undefined
          : destination.zone,
      placeSequence:
        destination.zone === GRAVE || card.location.zone === MZONE
          ? undefined
          : destination.sequence,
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
          sourceZone: ygopro.CardZone;
          menuOpened?: boolean;
          card: Card;
          element: HTMLElement;
          x: number;
          y: number;
          ghost?: HTMLElement;
          arrow?: HTMLElement;
          origin?: Point;
          finishPreview?: () => void;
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
    let menu: DropMenu | undefined;
    let pendingPreview: (() => void) | undefined;
    const highlighted = new Set<HTMLElement>();
    // Slots are stationary during a gesture. Read layout once after highlighting.
    const slots = new Map<HTMLElement, DOMRect>();
    const slotBounds = (element: HTMLElement) => {
      let rect = slots.get(element);
      if (!rect) {
        rect = element.getBoundingClientRect();
        slots.set(element, rect);
      }
      return rect;
    };
    const invalidateSlots = () => slots.clear();
    const clear = (keepPreview = false) => {
      drag?.arrow?.remove();
      window.clearTimeout(holdTimer);
      cancelAnimationFrame(frame);
      frame = 0;
      if (!keepPreview) {
        drag?.ghost?.remove();
        drag?.element.removeAttribute("data-hand-dragging");
      }
      highlighted.forEach((element) => {
        element.removeAttribute("data-drag-candidate");
        element.removeAttribute("data-drag-over");
      });
      slots.clear();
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
      drag.card.location.zone === drag.sourceZone &&
      drag.card.idleInteractivities.length > 0 &&
      drag.actions.every((action) =>
        drag!.card.idleInteractivities.includes(action),
      );
    const destinationOf = (element: HTMLElement): Destination => ({
      controller: Number(element.dataset.controller),
      zone: Number(element.dataset.zoneValue),
      sequence: Number(element.dataset.sequence ?? 0),
    });
    const opponentAt = (destination: Destination) =>
      cardStore.inner.find(
        ({ location }) =>
          !location.is_overlay &&
          location.zone === MZONE &&
          location.controller === destination.controller &&
          location.sequence === destination.sequence,
      );
    const eligible = (element: HTMLElement, card: Card) => {
      const destination = destinationOf(element);
      if (card.location.zone === MZONE) {
        if (destination.controller === card.location.controller) return false;
        if (destination.zone === MZONE && opponentAt(destination)) return true;
        return (
          [MZONE, SZONE].includes(destination.zone) &&
          destination.sequence < 5 &&
          card.idleInteractivities.some(
            (action) =>
              action.interactType === ATTACK && action.directAttackAble,
          )
        );
      }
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
    const keepPreviewUntilResolved = (gesture: NonNullable<typeof drag>) => {
      const { ghost, element, conn, card } = gesture;
      if (!ghost || !hovered) return;
      let claimed = false;
      const unregister = registerDropPreview(
        card,
        destinationOf(hovered),
        () => {
          claimed = true;
          return finish;
        },
      );
      ghost.classList.add("duel-hand-ghost-pending");
      // Scale after the translation so the preview stays centered on its slot.
      ghost.style.transform += " scale(var(--slot-scale, 1))";
      const finish = () => {
        if (!gesture.finishPreview) return;
        unregister();
        stopCards();
        stopMat();
        conn.signal.removeEventListener("abort", finish);
        conn.ws.removeEventListener("close", finish);
        ghost.remove();
        element.removeAttribute("data-hand-dragging");
        gesture.finishPreview = undefined;
        pendingPreview = undefined;
      };
      const check = () => {
        if (
          getUIContainer().conn !== conn ||
          conn.signal.aborted ||
          conn.resuming ||
          !cardStore.inner.includes(card) ||
          (!claimed && (card.location.zone !== HAND || matStore.phase.command))
        )
          finish();
      };
      const stopCards = subscribe(cardStore, check);
      const stopMat = subscribe(matStore, check);
      conn.signal.addEventListener("abort", finish, { once: true });
      conn.ws.addEventListener("close", finish, { once: true });
      gesture.finishPreview = pendingPreview = finish;
    };
    const openMenu = (
      card: Card,
      destination: Destination,
      releaseAttack = false,
    ) => {
      const anchor = { ...point };
      const gesture = drag;
      void dropCard(card, destination, (options, signal, name) => {
        if (releaseAttack)
          return Promise.resolve(options.length === 1 ? options[0] : undefined);
        if (gesture) gesture.menuOpened = true;
        return chooseNearDrop(options, signal, anchor, name, (nextMenu) => {
          menu = nextMenu;
        });
      }).then((submitted) => {
        if (submitted) return;
        gesture?.finishPreview?.();
        if (gesture?.menuOpened && drag === gesture) clear();
      });
    };
    const targetAtPoint = () => {
      let nearest: HTMLElement | undefined;
      let distance = SNAP_DISTANCE;
      for (const element of highlighted) {
        const { left, right, top, bottom } = slotBounds(element);
        const dx = Math.max(left - point.x, 0, point.x - right);
        const dy = Math.max(top - point.y, 0, point.y - bottom);
        const gap = Math.hypot(dx, dy);
        if (gap === 0) return element;
        if (gap < distance) {
          nearest = element;
          distance = gap;
        }
      }
      if (nearest || !drag?.touch) return nearest;
      if (drag.sourceZone === MZONE) {
        return [...highlighted].find((element) => {
          const rect = slotBounds(element);
          return (
            Number(element.dataset.zoneValue) === SZONE &&
            point.y < rect.top &&
            point.y >= 0 &&
            point.x >= rect.left &&
            point.x <= rect.right
          );
        });
      }
      // The preview floats above the thumb. Its center can catch a card slot
      // even if the finger is still just below the row.
      return [...highlighted].find((element) => {
        const { left, right, top, bottom } = slotBounds(element);
        const previewY = point.y - 32;
        return (
          point.x >= left &&
          point.x <= right &&
          previewY >= top &&
          previewY <= bottom
        );
      });
    };
    const updateArrow = () => {
      if (!drag?.arrow || !drag.origin) return;
      const dx = point.x - drag.origin.x;
      const dy = point.y - drag.origin.y;
      drag.arrow.style.width = `${Math.hypot(dx, dy)}px`;
      drag.arrow.style.transform = `translate(${drag.origin.x}px, ${
        drag.origin.y
      }px) rotate(${Math.atan2(dy, dx)}rad)`;
    };
    const paint = () => {
      frame = 0;
      if (drag?.menuOpened) return;
      if (!valid() || !drag || (!drag.ghost && !drag.arrow)) {
        clear();
        return;
      }
      updateArrow();
      const target = targetAtPoint();
      if (drag.ghost) {
        const rect = target ? slotBounds(target) : undefined;
        const x = point.x - 28;
        const y = point.y - 78;
        // Ease the preview toward the selected slot without moving the hit test.
        const snap = (delta: number) => Math.max(-8, Math.min(8, delta * 0.24));
        const dx = rect ? snap(rect.left + rect.width / 2 - x - 32) : 0;
        const dy = rect ? snap(rect.top + rect.height / 2 - y - 46) : 0;
        drag.ghost.style.transform = `translate3d(${x + dx}px, ${y + dy}px, 0)`;
      }
      if (target === hovered) return;
      window.clearTimeout(holdTimer);
      hovered?.removeAttribute("data-drag-over");
      hovered = target;
      if (!target) return;
      target.setAttribute("data-drag-over", "true");
      if (!drag.touch) return;
      holdTimer = window.setTimeout(
        () => {
          if (
            !drag ||
            !valid() ||
            targetAtPoint() !== target ||
            !target.isConnected ||
            !eligible(target, drag.card)
          )
            return;
          const bounds = slotBounds(target);
          const scale = Math.min(1, bounds.width / 64, bounds.height / 94);
          drag.ghost?.style.setProperty("--slot-scale", String(scale));
          drag.ghost?.style.setProperty(
            "transform",
            `translate3d(${bounds.x + bounds.width / 2 - 32}px, ${
              bounds.y + bounds.height / 2 - 46
            }px, 0)`,
          );
          const destination = destinationOf(target);
          if (drag.sourceZone === MZONE) {
            const opponent =
              destination.zone === MZONE ? opponentAt(destination) : undefined;
            destination.attackTargetUuid = opponent?.uuid;
            destination.directAttack = !opponent;
            const optionalDirect = drag.card.idleInteractivities.some(
              (action) =>
                action.interactType === ATTACK && action.directAttackAble,
            );
            if (!opponent || !optionalDirect) return;
          }
          openMenu(drag.card, destination);
        },
        drag.sourceZone === MZONE ? ATTACK_DELAY_MS : HOLD_DELAY_MS,
      );
    };
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClickUntil = 0;
      if (drag || menu || pendingPreview) return;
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
        (card.location.zone !== HAND &&
          (card.location.zone !== MZONE || event.pointerType === "mouse")) ||
        !isMe(card.location.controller) ||
        !matStore.phase.command ||
        ![MZONE, SZONE, GRAVE].some((zone) => actionsAt(card, zone).length)
      )
        return;
      drag = {
        id: event.pointerId,
        touch: event.pointerType !== "mouse",
        sourceZone: card.location.zone,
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
      if (!drag || event.pointerId !== drag.id) return;
      if ((drag.menuOpened || (!drag.arrow && !drag.ghost)) && !valid()) {
        menu?.cancel();
        clear();
        return;
      }
      if (drag.menuOpened) {
        event.preventDefault();
        point = { x: event.clientX, y: event.clientY };
        updateArrow();
        menu?.slide(point);
        return;
      }
      if (!drag.ghost && !drag.arrow) {
        const dx = event.clientX - drag.x,
          dy = event.clientY - drag.y;
        if (Math.hypot(dx, dy) < 10) return;
        if (drag.sourceZone === HAND && Math.abs(dx) > Math.abs(dy)) {
          clear();
          return;
        }
        if (drag.sourceZone === MZONE) {
          const rect = drag.element.getBoundingClientRect();
          const arrow = document.createElement("div");
          arrow.className = "duel-attack-drag-arrow";
          arrow.dataset.testid = "duel-attack-drag-arrow";
          document.body.append(arrow);
          drag.arrow = arrow;
          drag.origin = {
            x: rect.x + rect.width / 2,
            y: rect.y + rect.height / 2,
          };
        } else {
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
        }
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
      if (
        !drag ||
        event.pointerId !== drag.id ||
        (event.type === "lostpointercapture" && event.target !== drag.element)
      )
        return;
      const active = !!drag.ghost || !!drag.arrow;
      if (active) {
        point = { x: event.clientX, y: event.clientY };
        paint();
        suppressClickUntil = Date.now() + 400;
      }
      if (drag?.menuOpened) {
        const gesture = drag;
        const selected =
          event.type === "pointerup" && valid() && menu?.release(point);
        if (selected && gesture.sourceZone === HAND)
          keepPreviewUntilResolved(gesture);
        else menu?.cancel();
        clear(Boolean(selected) && gesture.sourceZone === HAND);
        return;
      }
      const card = drag?.card;
      const destination = hovered && destinationOf(hovered);
      if (drag?.sourceZone === MZONE) {
        const accepted =
          event.type === "pointerup" &&
          valid() &&
          active &&
          card &&
          destination &&
          hovered &&
          eligible(hovered, card);
        if (accepted) {
          const opponent =
            destination.zone === MZONE ? opponentAt(destination) : undefined;
          destination.attackTargetUuid = opponent?.uuid;
          destination.directAttack = !opponent;
        }
        clear();
        if (accepted) openMenu(card, destination, true);
        return;
      }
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
      if (event.detail > 0 && Date.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    const cancel = () => {
      menu?.cancel();
      pendingPreview?.();
      clear();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("scroll", invalidateSlots, true);
    document.addEventListener("pointermove", move, { passive: false });
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
    document.addEventListener("lostpointercapture", end);
    document.addEventListener("click", click, true);
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      cancel();
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("scroll", invalidateSlots, true);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
      document.removeEventListener("lostpointercapture", end);
      document.removeEventListener("click", click, true);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, []);
  return null;
}
