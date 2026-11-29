"use client";

import { RotateCcw, Swords } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Amount } from "@/components/amount";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { PageHeader } from "@/components/page-header";
import { InsetPanel, Panel } from "@/components/panel";
import { useMockControls } from "@/hooks/use-breakglass";
import type { AttackReport, AttackStep } from "@/lib/breakglass/mock/client";
import { cx } from "@/lib/cx";
import { tokenInfo } from "@/lib/tokens";

const OUTCOME: Record<
  AttackStep["outcome"],
  { label: string; status: "open" | "held" | "tripped" }
> = {
  sent: { label: "Paid out", status: "open" },
  held: { label: "Held", status: "held" },
  denied: { label: "Denied", status: "tripped" },
};

/** How long each attempt takes to appear, so the story reads in order. */
const STEP_MS = 450;

/** Step 7.1: the attack story, run on the mock chain under the real rules. */
export function AttackPanel() {
  const mock = useMockControls();
  const [report, setReport] = useState<AttackReport | null>(null);
  const [shown, setShown] = useState(0);
  const [running, setRunning] = useState(false);

  // Reveal the attempts one by one (all at once with reduced motion).
  useEffect(() => {
    if (!report || shown >= report.steps.length) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const t = setTimeout(
      () => setShown(reduce ? report.steps.length : shown + 1),
      reduce ? 0 : STEP_MS,
    );
    return () => clearTimeout(t);
  }, [report, shown]);

  const header = (
    <PageHeader
      title="Attack simulation"
      description="A bug lets an attacker withdraw money they never deposited. Watch what the gate lets through."
    />
  );

  if (!mock) {
    return (
      <>
        {header}
        <Panel title="Runs in the demo">
          <p className="text-body text-ink-secondary">
            On devnet, the attack runs from the backend&rsquo;s attack suite;
            what it does shows up on the Overview and in Activity. Switch to the
            demo data to run the story here.
          </p>
        </Panel>
      </>
    );
  }

  const token = tokenInfo(mock.testVault.mint);
  const done = report !== null && shown >= report.steps.length;

  const run = async () => {
    setRunning(true);
    setShown(0);
    setReport(await mock.simulateAttack());
    setRunning(false);
  };

  return (
    <>
      {header}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel
          title="What the attacker tries"
          description="The protocol is compromised, so its own checks don't help. Only the gate stands between the attacker and the vault."
          actions={
            report ? (
              <Button
                key="reset"
                variant="secondary"
                icon={<RotateCcw aria-hidden className="size-4" />}
                onClick={() => {
                  mock.reset();
                  setReport(null);
                  setShown(0);
                }}
                disabled={!done}
              >
                Reset the demo
              </Button>
            ) : (
              <Button
                key="run"
                variant="primary"
                icon={<Swords aria-hidden className="size-4" />}
                pending={running}
                onClick={run}
              >
                Run the attack
              </Button>
            )
          }
        >
          {!report ? (
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-body">
              <li>
                One big withdrawal of 400,000 {token.symbol}, hoping to get it
                all at once.
              </li>
              <li>
                Then a burst of 25,000 {token.symbol} withdrawals, each small
                enough to skip the hold.
              </li>
              <li>
                The monitor raises an alert and the guardian freezes whatever is
                held.
              </li>
            </ol>
          ) : (
            <ol
              className="flex flex-col divide-y divide-line"
              aria-live="polite"
            >
              {report.steps.slice(0, shown).map((step, i) => (
                <li
                  key={i}
                  className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:items-center"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-body">
                      {step.label}:{" "}
                      <Amount
                        value={step.amount}
                        decimals={token.decimals}
                        symbol={token.symbol}
                      />
                    </span>
                    <span className="text-body text-ink-secondary">
                      {step.note}
                      {step.outcome === "held" && " Frozen by the guardian."}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <Badge status={OUTCOME[step.outcome].status}>
                      {OUTCOME[step.outcome].label}
                    </Badge>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="Result">
          {!done ? (
            <p className="text-body text-ink-secondary">
              {report
                ? "Running…"
                : "Run the attack to see how much leaves the vault."}
            </p>
          ) : (
            <Result
              report={report}
              symbol={token.symbol}
              decimals={token.decimals}
            />
          )}
        </Panel>
      </div>
    </>
  );
}

function Result({
  report,
  symbol,
  decimals,
}: {
  report: AttackReport;
  symbol: string;
  decimals: number;
}) {
  const share =
    report.vaultBefore > BigInt(0)
      ? Number((report.taken * BigInt(10_000)) / report.vaultBefore) / 100
      : 0;
  const rows: { label: string; value: React.ReactNode; strong?: boolean }[] = [
    {
      label: "Taken",
      value: (
        <Amount value={report.taken} decimals={decimals} symbol={symbol} />
      ),
      strong: true,
    },
    {
      label: "Held in public, frozen",
      value: <Amount value={report.held} decimals={decimals} symbol={symbol} />,
    },
    {
      label: "Denied outright",
      value: `${report.denied} attempt${report.denied === 1 ? "" : "s"}`,
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col gap-3">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-0.5">
            <dt className="font-label text-caption font-semibold text-ink-secondary">
              {r.label}
            </dt>
            <dd
              className={cx("text-body", r.strong && "text-title1 font-medium")}
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      <InsetPanel className="text-body">
        The attacker got {share.toLocaleString("en-US")}% of the vault: at most
        one window&rsquo;s cap. Everything above the threshold waits in public,
        and withdrawals paused themselves until the team looks.
      </InsetPanel>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-body">
        <Link href="/dashboard" className="underline underline-offset-4">
          See the Overview
        </Link>
        <Link href="/holds" className="underline underline-offset-4">
          Held withdrawals
        </Link>
        <Link href="/activity" className="underline underline-offset-4">
          Activity
        </Link>
      </p>
    </div>
  );
}
