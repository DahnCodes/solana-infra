# Demo video script

The narration of `breakglass-demo.mp4` (2 min 33 s), scene by scene, with what is on screen. To record it in your own voice, read each scene while the video plays muted; the pauses match.

The MP4 itself is not committed (upload it, then link it in the README). It was made from the live site: headless Edge for the footage, the Windows voice for the narration, ffmpeg for the edit.

## 1. Landing page (hero animation)

This is Breakglass, an emergency brake for Solana protocols. When a protocol gets drained, the money is usually gone in minutes. Breakglass sits in front of every withdrawal. It caps how fast funds can leave, holds large withdrawals in public, and never holds a single token itself.

## 2. How it works and the guarantee

Before paying out, the protected program asks Breakglass. The gate answers allow, hold, or deny, and the protocol moves its own funds. The guarantee: an attacker can take at most one window's cap before the gate trips by itself.

## 3. Overview dashboard

This is the live demo. It runs on demo data that follows the program's own rules. The overview shows this hour's USDC window: forty thousand five hundred, of a one hundred fifty thousand cap. Below are the scopes, held withdrawals, pending changes, and the guardian's pause budget.

## 4. Withdraw: 5,000 sent, 120,000 held

As a user, I withdraw five thousand USDC. Before I sign, the app shows what the gate will answer: sent at once. Now one hundred twenty thousand. That is above the hold threshold, so it waits six hours, in public.

## 5. Attack simulation

Now an attack. A bug lets an attacker withdraw money they never deposited. One big withdrawal: held. Then a burst of small ones, each under the threshold. They pass until the hour's cap is crossed. Withdrawals pause themselves, and the next attempt is denied. The attacker got one hundred thousand out of two million: one window's cap, and nothing more.

## 6. Guardian freezes the hold and vetoes the cap raise

Guardians can only slow things down. As the guardian, I freeze the held withdrawal for review. Anything that loosens protection, like this proposal to raise the cap, waits forty-eight hours in public, and the guardian can veto it.

## 7. Activity, then the devnet program address

Every action is recorded as an event. The Breakglass program is deployed on Solana devnet, and this app talks to it through one client. Breakglass: the gate, never the custodian.
