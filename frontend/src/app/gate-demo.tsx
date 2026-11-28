"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/badge";
import { cx } from "@/lib/cx";

const TICKS = 60;

type Attempt = {
  amount: string;
  answer: "Allow" | "Hold" | "Deny";
  why: string;
  /** Ticks of the window filled after this attempt. */
  fill: number;
};

/** An illustration on the demo's 150,000 USDC hourly cap. */
const ATTEMPTS: Attempt[] = [
  { amount: "12,000", answer: "Allow", why: "Paid out", fill: 5 },
  { amount: "48,000", answer: "Allow", why: "Paid out", fill: 24 },
  {
    amount: "250,000",
    answer: "Hold",
    why: "Large: waits 6 h in public",
    fill: 24,
  },
  { amount: "45,000", answer: "Allow", why: "Paid out", fill: 42 },
  {
    amount: "60,000",
    answer: "Hold",
    why: "Cap reached: withdrawals pause",
    fill: TICKS,
  },
  { amount: "5,000", answer: "Deny", why: "Paused", fill: TICKS },
];

const STATUS = { Allow: "open", Hold: "held", Deny: "tripped" } as const;

/** The hero's moment: withdrawals fill the window until the gate trips. */
export function GateDemo() {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);

  // One attempt at a time; with reduced motion, straight to the last frame.
  useEffect(() => {
    if (step >= ATTEMPTS.length) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const t = setTimeout(
      () => setStep(reduce ? ATTEMPTS.length : step + 1),
      reduce ? 0 : step === 0 ? 700 : 1100,
    );
    return () => clearTimeout(t);
  }, [step, run]);

  const shown = ATTEMPTS.slice(0, step);
  const fill = shown.at(-1)?.fill ?? 0;
  const tripped = fill >= TICKS;

  return (
    <figure className="flex flex-col gap-5 rounded-card bg-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <figcaption className="text-title2 font-medium">
          USDC leaving the vault, this hour
        </figcaption>
        {tripped ? (
          <Badge status="tripped">Cap hit</Badge>
        ) : (
          <Badge status="open">Open</Badge>
        )}
      </div>
      <div
        role="img"
        aria-label={`Window ${Math.round((fill / TICKS) * 100)}% used`}
        className="flex h-12 items-end justify-between"
      >
        {Array.from({ length: TICKS }, (_, i) => (
          <span
            key={i}
            className={cx(
              "w-[3px] rounded-full motion-safe:transition-all motion-safe:duration-500",
              i < fill ? "h-12 bg-primary" : "h-6 bg-line-strong",
            )}
          />
        ))}
      </div>
      <ol
        aria-live="polite"
        className="flex min-h-[15.5rem] flex-col divide-y divide-line"
      >
        {shown.map((a, i) => (
          <li
            key={i}
            className="grid grid-cols-[1fr_auto] items-center gap-3 py-2"
          >
            <span className="flex flex-col">
              <span className="text-body tabular-nums">{a.amount} USDC</span>
              <span className="text-body text-ink-secondary">{a.why}</span>
            </span>
            <Badge status={STATUS[a.answer]}>{a.answer}</Badge>
          </li>
        ))}
      </ol>
      <div className="flex items-center justify-between gap-3">
        <p className="font-label text-caption font-semibold text-ink-muted">
          Illustration on a 150,000 USDC hourly cap
        </p>
        <button
          type="button"
          onClick={() => {
            setStep(0);
            setRun((r) => r + 1);
          }}
          disabled={step < ATTEMPTS.length}
          className="inline-flex items-center gap-1.5 rounded-control px-2 py-1 text-body text-ink hover:bg-surface-inset disabled:invisible"
        >
          <RotateCcw aria-hidden className="size-4" />
          Replay
        </button>
      </div>
    </figure>
  );
}
