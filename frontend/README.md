# Breakglass frontend

The web app for Breakglass, an emergency brake for Solana protocols. Breakglass caps how fast money can leave a protocol, holds large withdrawals in public, and lets a guardian pause in seconds. It answers every withdrawal (Allow, Hold or Deny) and never holds a token: the protected protocol moves its own funds.

This app is where protocols, admins, guardians and users watch the gate and act on it. The backend (Anchor program, TypeScript client and monitor) lives in the rest of this repo; the app builds against its contract in `docs/FRONTEND.md` on the `backend` branch.

**Live demo:** https://breakglass-seven.vercel.app (demo data; no wallet or install needed)

![Landing page](docs/screenshots/landing.jpg)

## What you can do

| Screen                   | What it shows and does                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**             | Each token's withdrawal window against its cap, scopes and who paused them, held withdrawals, pending changes, guardians' pause budgets, open incidents                      |
| **Deposit and withdraw** | Deposit into the demo vault; withdraw with a preview of the gate's answer before you sign; claim your held withdrawals                                                       |
| **Held withdrawals**     | Every hold with its countdown and risk flags; freeze (guardian), reject (admin), release through the timelock, claim (owner)                                                 |
| **Pauses and rules**     | Pause, extend and lift scopes within the guardian's limits; tighten token limits at once; propose, veto, cancel and execute timelocked changes                               |
| **Activity**             | Every gate event as a sentence, with who acted and the transaction; the monitor's incidents                                                                                  |
| **Attack simulation**    | One click runs an attack under the gate's real rules: a big withdrawal is held, a burst of small ones is paid until the cap trips and pauses withdrawals, the rest is denied |
| **Register a protocol**  | Put a program behind the gate: guardians, always-open scopes, timelock, and a limiter per token                                                                              |

Every action shows what it will do before you sign, then its pending, confirmed or failed state, with an Explorer link on devnet. Each role sees only what it may do, and a disabled action says why.

| Overview                                        | Attack simulation                      |
| ----------------------------------------------- | -------------------------------------- |
| ![Overview](docs/screenshots/overview.jpg)      | ![Attack](docs/screenshots/attack.jpg) |
| **Held withdrawals**                            |                                        |
| ![Held withdrawals](docs/screenshots/holds.jpg) |                                        |

## Demo data or devnet

The app runs in one of two modes, set by `NEXT_PUBLIC_DATA_MODE`:

- **`mock` (default):** an in-memory chain that runs the program's own rules (ported from the Rust and tested), seeded with a day of history. The sidebar's demo box lets you act as the admin, the guardian or a user, move the clock forward, reset, and simulate an RPC outage. Connecting a real wallet makes it a fresh user in the demo. Nothing is sent anywhere.
- **`live`:** reads and writes the deployed program on devnet with your wallet (Phantom, Solflare or Backpack), and reads alerts from the monitor API.

The hosted demo and the demo video use demo data. The live client is written (every Breakglass read and write, decoded from the program's IDL, with registration checked against devnet by simulation), but no protocol is registered with the devnet program yet, so live mode shows each page as "not registered" until one is.

Devnet programs:

| Program                | Address                                        |
| ---------------------- | ---------------------------------------------- |
| Breakglass             | `AiMhNgDgXLQ68FhZrYczUiGxDxDeDxNFDTurqNFPP5kB` |
| Test vault (protected) | `2orgNn8kfHVQi8EMxa86zntq8BbwQefXPtpZiQTfgPyn` |

## Run it

Needs Node 20+ and pnpm.

```bash
cd frontend
pnpm install
pnpm dev        # http://localhost:3000
```

It runs with no setup, in mock mode. For devnet, set `NEXT_PUBLIC_DATA_MODE=live` (see below), connect a wallet set to devnet, and get devnet SOL from the wallet menu's faucet link.

## Configuration

The app reads its settings from `NEXT_PUBLIC_` environment variables, through `src/lib/env.ts`. Every one has a safe default. To change one, copy `.env.example` to `.env.local` and edit it (`.env.local` stays out of git), then restart `pnpm dev`. Never put a secret in a `NEXT_PUBLIC_` variable: it ends up in the browser.

| Variable                            | Default                                        | What it is                                          |
| ----------------------------------- | ---------------------------------------------- | --------------------------------------------------- |
| `NEXT_PUBLIC_DATA_MODE`             | `mock`                                         | `mock` uses the demo chain; `live` uses the cluster |
| `NEXT_PUBLIC_SOLANA_CLUSTER`        | `devnet`                                       | `localnet`, `devnet` or `mainnet-beta`              |
| `NEXT_PUBLIC_RPC_URL`               | `https://api.devnet.solana.com`                | RPC endpoint for that cluster                       |
| `NEXT_PUBLIC_BREAKGLASS_PROGRAM_ID` | `AiMhNgDgXLQ68FhZrYczUiGxDxDeDxNFDTurqNFPP5kB` | The Breakglass program                              |
| `NEXT_PUBLIC_PROTECTED_PROGRAM_ID`  | `2orgNn8kfHVQi8EMxa86zntq8BbwQefXPtpZiQTfgPyn` | The protocol Breakglass protects (the test vault)   |
| `NEXT_PUBLIC_USDC_MINT`             | not set                                        | Token mint of the demo vault                        |
| `NEXT_PUBLIC_MONITOR_API_URL`       | `http://127.0.0.1:8080`                        | Off-chain monitor API                               |

A value that is set but invalid (a typo in the cluster, a malformed address) stops the app with a message naming the variable. `/setup` shows the configuration the app is reading.

## Deploy (Vercel)

`vercel.json` pins pnpm 12.23.0 for the install and build. In Vercel:

1. **Add New Project** and import `DahnCodes/solana-infra`.
2. Set **Root Directory** to `frontend`. Vercel detects Next.js; leave the commands to `vercel.json`. Node.js 22 or later.
3. Set the production branch to `frontend` (or deploy that branch).
4. Environment variables: none are needed for the demo (it runs on demo data). For devnet, add `NEXT_PUBLIC_DATA_MODE=live`, and `NEXT_PUBLIC_MONITOR_API_URL` once the monitor is hosted.
5. Deploy, open the link with a fresh browser profile, and put the link at the top of this README.

Or from this folder with the CLI (how the live demo was deployed): `npx vercel@latest` (project name in lowercase), then `npx vercel@latest --prod`.

## Scripts

| Command          | What it does                                                   |
| ---------------- | -------------------------------------------------------------- |
| `pnpm dev`       | Starts the dev server                                          |
| `pnpm build`     | Builds for production                                          |
| `pnpm test`      | Runs the unit tests (Node's test runner)                       |
| `pnpm check`     | Lint, typecheck, format check and tests; run before committing |
| `pnpm sync-idl`  | Copies the Breakglass IDL from the `backend` branch            |
| `pnpm lint`      | Runs ESLint                                                    |
| `pnpm typecheck` | Runs the TypeScript compiler without emitting files            |
| `pnpm format`    | Formats every file with Prettier                               |

## How it's built

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 with the design tokens in `src/app/tokens.css` (see `DESIGN.md`).
- `src/lib/breakglass/client.ts` is the one interface every screen uses. `mock/` implements it on the demo chain; `live/` on devnet with `@coral-xyz/anchor` 0.31.1, decoding accounts and `emit_cpi!` events from the IDL.
- `src/lib/breakglass/rules/` ports the program's limiter, pause and config rules from Rust; the mock and the "what will the gate say" previews both use them.
- `src/lib/breakglass/messages.ts` turns every program, wallet and network error into plain words, reading each against the program that failed.

```
src/
  app/          routes and pages (App Router); (app)/ holds the dashboard screens
  components/   shared UI components
  hooks/        React hooks for reading and writing Breakglass data
  lib/          plain TypeScript: config, the Breakglass client, rules, formatting
```
