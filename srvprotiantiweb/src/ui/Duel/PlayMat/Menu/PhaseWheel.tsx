import "./phaseWheel.css";

import { Button, Dropdown, type MenuProps, Modal } from "antd";
import { type ReactNode, useRef, useState } from "react";

import type { PhaseKey } from "@/variant/duelPhases";

interface Choice {
  target: PhaseKey;
  label: string;
  id: string;
}
interface Gesture {
  id: number;
  x: number;
  y: number;
  step: number;
  moved: boolean;
}

export function PhaseWheel({
  current,
  name,
  phaseId,
  turn,
  choices,
  extra,
  className,
  confirm,
  cancel,
  enter,
}: {
  current: string;
  name: string;
  phaseId: string;
  turn: string;
  choices: Choice[];
  extra: MenuProps["items"];
  className: string;
  confirm: ReactNode;
  cancel: ReactNode;
  enter: (target: PhaseKey, label: string) => void;
}) {
  const gesture = useRef<Gesture>();
  const suppressClick = useRef(false);
  const [step, setStep] = useState<number | null>(null);
  const [pending, setPending] = useState<Choice>();
  // Two exits at most. Swipe up for the next phase, down for the other exit.
  const rows = [choices[1]?.target, current, choices[0]?.target];
  const items: MenuProps["items"] = choices.map((choice) => ({
    key: choice.id,
    "data-testid": "duel-phase-" + choice.id,
    "data-phase": choice.id,
    label: (
      <span style={{ color: choice.target === "ep" ? "#ad500d" : undefined }}>
        {choice.label}
      </span>
    ),
    onClick: () => setPending(choice),
  }));
  const disabled = !choices.length && !extra?.length;
  const ep = pending?.target === "ep";
  return (
    <>
      <Dropdown
        trigger={["click"]}
        disabled={disabled}
        menu={{ items: [...items, ...(extra ?? [])] }}
      >
        <Button
          className={className + " phase-drum-button"}
          disabled={disabled}
          data-testid="duel-phase-select"
          data-current-phase={phaseId}
          aria-label={name}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            suppressClick.current = false;
            if (!choices.length) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            gesture.current = {
              id: e.pointerId,
              x: e.clientX,
              y: e.clientY,
              step: 0,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const g = gesture.current;
            if (!g || g.id !== e.pointerId) return;
            const dy = g.y - e.clientY;
            const outside = Math.abs(g.x - e.clientX) > 48;
            if (!g.moved && Math.abs(dy) < 7 && !outside) return;
            g.moved = true;
            suppressClick.current = true;
            const next = outside
              ? 0
              : dy >= (g.step === 1 ? 13 : 24)
              ? 1
              : dy <= -(g.step === -1 ? 13 : 24) && choices[1]
              ? -1
              : 0;
            g.step = next;
            setStep(next);
          }}
          onLostPointerCapture={(e) => {
            if (gesture.current?.id === e.pointerId) {
              gesture.current = undefined;
              setStep(null);
            }
          }}
          onPointerUp={(e) => {
            const g = gesture.current;
            if (!g || g.id !== e.pointerId) return;
            gesture.current = undefined;
            setStep(null);
            if (g.step && Math.abs(g.x - e.clientX) <= 48)
              setPending(choices[g.step === 1 ? 0 : 1]);
          }}
          onClickCapture={(e) => {
            if (suppressClick.current && e.detail) {
              e.preventDefault();
              e.stopPropagation();
            }
            suppressClick.current = false;
          }}
        >
          <small>{turn}</small>
          <strong style={{ color: current === "ep" ? "#ad500d" : undefined }}>
            {current.toUpperCase()}
          </strong>
          <span aria-hidden="true" className="phase-grip">
            <svg
              width="22"
              height="8"
              viewBox="0 0 22 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
            >
              <path d="M1 6l4-4 4 4M13 2l4 4 4-4" />
            </svg>
          </span>
          {step !== null && (
            <span
              className="phase-drum"
              aria-hidden="true"
              data-testid="phase-drum"
            >
              {rows.map(
                (row, i) =>
                  row && (
                    <span
                      key={row}
                      data-ep={row === "ep"}
                      data-center={i === step + 1}
                      style={{
                        transform:
                          "translateY(" +
                          (i - step - 1) * 40 +
                          "px) rotateX(" +
                          (i - step - 1) * 39 +
                          "deg)",
                      }}
                    >
                      {row.toUpperCase()}
                    </span>
                  ),
              )}
            </span>
          )}
        </Button>
      </Dropdown>
      <Modal
        open={!!pending}
        centered
        width={326}
        className="phase-confirm"
        styles={{ mask: { background: "rgba(25,48,51,.16)" } }}
        closable={false}
        title={
          <>
            <span aria-hidden="true" className="phase-preview" data-end={ep}>
              <span>{current.toUpperCase()}</span>
              <strong>{pending?.target.toUpperCase()}</strong>
              <span>
                {choices
                  .find((choice) => choice.target !== pending?.target)
                  ?.target.toUpperCase()}
              </span>
            </span>
            <span style={{ color: ep ? "#ad500d" : undefined }}>
              {current.toUpperCase()} → {pending?.target.toUpperCase()} ·{" "}
              {pending?.label}
            </span>
          </>
        }
        okText={confirm}
        cancelText={cancel}
        maskClosable
        onCancel={() => setPending(undefined)}
        okButtonProps={{
          ...{ "data-testid": "duel-phase-confirm" },
          style: ep ? { background: "#ba570d" } : undefined,
        }}
        onOk={() => {
          if (pending) {
            setPending(undefined);
            enter(pending.target, pending.label);
          }
        }}
      />
    </>
  );
}
