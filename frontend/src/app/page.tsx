import type { Metadata } from "next";
import Link from "next/link";
import { NetworkBadge } from "@/components/network/network-badge";
import { Logo } from "@/components/shell/logo";
import { WalletButton } from "@/components/wallet/wallet-button";
import { DEFAULTS } from "@/lib/breakglass/constants";
import { env } from "@/lib/env";
import { explorerAddressUrl } from "@/lib/explorer";
import { GateDemo } from "./gate-demo";

export const metadata: Metadata = {
  title: "Breakglass · An emergency brake for Solana protocols",
  description:
    "Breakglass caps how fast money can leave a Solana protocol, holds large withdrawals in public, and lets a guardian pause in seconds. It never holds funds.",
};

const REPO = "https://github.com/DahnCodes/solana-infra";
const H = 3600;

const primaryLink =
  "inline-flex h-11 items-center rounded-control bg-primary px-5 font-label text-body font-semibold text-on-primary hover:bg-primary-hover";
const secondaryLink =
  "inline-flex h-11 items-center rounded-control border border-line-strong bg-surface px-5 font-label text-body font-semibold text-ink hover:bg-surface-inset";

const STEPS = [
  {
    title: "The protocol asks",
    body: "Before any withdrawal, the protected program calls Breakglass with the amount, the token and the scope.",
  },
  {
    title: "The gate answers",
    body: "Allow, Hold or Deny. Allow if the hour's outflow stays under the cap. Hold if the amount is large or the cap is crossed. Deny if the scope is paused.",
  },
  {
    title: "The protocol pays, or doesn't",
    body: "The protocol moves its own funds on Allow. A held withdrawal waits in public until it unlocks; nobody else touches the money.",
  },
];

const ROLES: { role: string; can: string; never: string }[] = [
  {
    role: "Admin",
    can: "Proposes changes behind the timelock, tightens limits at once, lifts any pause, removes guardians, rejects holds.",
    never: "Move funds or skip the timelock.",
  },
  {
    role: "Guardian",
    can: "Pauses within a budget, freezes held withdrawals, vetoes pending changes.",
    never: "Lift an automatic or admin pause, change settings, move funds.",
  },
  {
    role: "User",
    can: "Withdraws through the protocol and claims a held withdrawal once it unlocks.",
    never: "Claim anyone else's.",
  },
  {
    role: "Anyone",
    can: "Executes a change once its timelock has passed without a veto.",
    never: "Execute it early.",
  },
];

const hours = (secs: number) => `${secs / H} hour${secs === H ? "" : "s"}`;

export default function Landing() {
  const program = env.breakglassProgramId;
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex w-full max-w-content items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <NetworkBadge />
          <Link href="/dashboard" className={secondaryLink}>
            Open demo
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-content items-center gap-10 px-4 pt-10 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
          <div className="flex flex-col gap-6">
            <h1 className="text-h3 font-semibold tracking-tight sm:text-h2 lg:text-h1">
              An emergency brake for Solana protocols.
            </h1>
            <p className="max-w-xl text-title1 text-ink-secondary">
              Breakglass caps how fast money can leave a protocol, holds large
              withdrawals in public, and lets a guardian pause in seconds. It
              answers every withdrawal and never holds a single token.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/dashboard" className={primaryLink}>
                Open demo
              </Link>
              <WalletButton />
            </div>
          </div>
          <GateDemo />
        </section>

        <section
          aria-labelledby="how"
          className="mx-auto w-full max-w-content px-4 py-16 sm:px-6"
        >
          <h2 id="how" className="text-h4 font-semibold tracking-tight">
            How it works
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="flex flex-col gap-2 border-t border-line-strong pt-5"
              >
                <span className="font-figure text-h4 font-light text-ink-muted tabular-nums">
                  {i + 1}
                </span>
                <h3 className="text-title1 font-medium">{s.title}</h3>
                <p className="text-body text-ink-secondary">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="guarantee"
          className="mx-auto w-full max-w-content px-4 py-16 sm:px-6"
        >
          <div className="rounded-card bg-surface p-6 sm:p-10">
            <h2 id="guarantee" className="sr-only">
              The guarantee
            </h2>
            <p className="max-w-3xl text-h5 font-medium tracking-tight sm:text-h4">
              An attacker can take at most one window&rsquo;s cap before the
              gate trips by itself. Anything over the threshold waits out a
              public hold.
            </p>
            <dl className="mt-8 grid gap-6 sm:grid-cols-3">
              {[
                [
                  "Window",
                  hours(DEFAULTS.windowSecs),
                  "Outflow is counted over a rolling hour.",
                ],
                [
                  "Hold",
                  hours(DEFAULTS.holdSecs),
                  "Large withdrawals wait this long, in public.",
                ],
                [
                  "Timelock",
                  hours(DEFAULTS.timelockSecs),
                  "Anything that loosens protection waits this long, and can be vetoed.",
                ],
              ].map(([k, v, d]) => (
                <div key={k} className="flex flex-col gap-1">
                  <dt className="font-label text-caption font-semibold text-ink-muted">
                    {k}
                  </dt>
                  <dd className="font-figure text-h4 font-light tabular-nums">
                    {v}
                  </dd>
                  <dd className="text-body text-ink-secondary">{d}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-body text-ink-muted">
              Defaults; each protocol sets its own within the program&rsquo;s
              limits.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="roles"
          className="mx-auto w-full max-w-content px-4 py-16 sm:px-6"
        >
          <h2 id="roles" className="text-h4 font-semibold tracking-tight">
            Who can do what
          </h2>
          <p className="mt-2 max-w-2xl text-title2 text-ink-secondary">
            Tightening applies at once. Loosening waits. Nobody can move the
            protocol&rsquo;s funds through Breakglass.
          </p>
          <dl className="mt-8 divide-y divide-line border-y border-line">
            {ROLES.map((r) => (
              <div
                key={r.role}
                className="grid gap-2 py-5 md:grid-cols-[10rem_1fr_1fr] md:gap-6"
              >
                <dt className="text-title1 font-medium">{r.role}</dt>
                <dd className="text-body">{r.can}</dd>
                <dd className="text-body text-ink-secondary">
                  Never: {r.never}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mx-auto w-full max-w-content px-4 py-20 sm:px-6">
          <div className="flex flex-col items-start gap-5">
            <h2 className="text-h4 font-semibold tracking-tight">
              Try it with demo data
            </h2>
            <p className="max-w-2xl text-title2 text-ink-secondary">
              Act as the admin, the guardian or a user, move the clock forward,
              and run the attack simulation. Nothing to install.
            </p>
            <Link href="/dashboard" className={primaryLink}>
              Open demo
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto grid w-full max-w-content gap-4 px-4 py-8 text-body text-ink-secondary sm:px-6 md:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-1">
            <span>
              Breakglass program on {env.cluster}:{" "}
              <a
                href={explorerAddressUrl(program, env.cluster, env.rpcUrl)}
                className="break-all text-ink underline underline-offset-4"
                target="_blank"
                rel="noreferrer"
              >
                {program}
              </a>
            </span>
            <span>Demo video: added after recording.</span>
          </div>
          <div className="flex flex-col gap-1 md:items-end">
            <a
              href={REPO}
              className="text-ink underline underline-offset-4"
              target="_blank"
              rel="noreferrer"
            >
              Source on GitHub
            </a>
            <span>Built for the Dev3pack Solana hackathon.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
