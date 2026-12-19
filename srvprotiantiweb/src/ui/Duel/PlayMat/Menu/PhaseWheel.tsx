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
  notch: number;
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
  const rows = ["mp1", "bp", "mp2", "ep"];
  const selected = step ? choices[step - 1]?.target : current;
  const center = rows.indexOf(selected);
  const preview = rows.indexOf(pending?.target ?? "");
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
              notch: 0,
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
            // Advance only one notch per movement, even after a long flick.
            let next = g.step;
            if (outside || dy < 13) next = 0;
            else if (!g.step && dy >= 24) {
              next = 1;
              g.notch = dy;
            } else if (g.step === 1 && choices[1] && dy >= g.notch + 40) {
              next = 2;
            } else if (g.step === 2 && dy < g.notch + 24) next = 1;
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
              setPending(choices[g.step - 1]);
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
                  Math.abs(i - center) <= 1 && (
                    <span
                      key={row}
                      data-disabled={
                        row !== current &&
                        !choices.some((c) => c.target === row)
                      }
                      data-ep={row === "ep"}
                      data-center={i === center}
                      style={{
                        transform:
                          "translateY(" +
                          (i - center) * 40 +
                          "px) rotateX(" +
                          (i - center) * 39 +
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
              <span>{rows[preview - 1]?.toUpperCase()}</span>
              <strong>{pending?.target.toUpperCase()}</strong>
              <span data-ep={rows[preview + 1] === "ep"}>
                {rows[preview + 1]?.toUpperCase()}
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
