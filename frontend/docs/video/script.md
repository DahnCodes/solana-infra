# Demo video script

The narration of `breakglass-demo.mp4` (2 min 28 s), scene by scene. To record it in your own voice, read each scene while the video plays muted; the pauses match.

The MP4 itself is not committed (upload it, then link it in the README). It was made from the live site: headless Edge driven through each flow with a visible cursor, frames streamed at 2x and zoomed in the edit, Microsoft's neural voice (en-US-Andrew) through edge-tts, and ffmpeg for zooms, captions and crossfades.

## 1. The problem

A protocol gets exploited at three in the morning. By the time anyone wakes up, the vault is empty. Breakglass is an emergency brake for Solana protocols. It caps how fast money can leave, and it never holds a single token.

## 2. How it works

Every withdrawal asks the gate first. Breakglass answers allow, hold, or deny, and the protocol moves its own funds. So the worst case is capped: one window's limit, and then the gate trips by itself. No one has to be awake for that to work.

## 3. The dashboard

Here's the live demo. It runs on demo data that follows the program's exact rules. This meter is the hour's withdrawal window: forty thousand used, of a one hundred fifty thousand cap. Holds, pauses, and the guardian's budget all live on one screen, and the switcher on the left lets you act as the admin, the guardian, or a user.

## 4. Withdraw

As a user, I withdraw five thousand USDC. Before I sign, the app shows the gate's answer: sent at once. I confirm, and it's in my wallet. Now one hundred twenty thousand. That's over the hold threshold, so the gate holds it in public for six hours. Anyone can see it, and the guardian can step in.

## 5. The attack

Now the attack. A bug lets an attacker withdraw money they never deposited. Watch the gate. The big withdrawal: held in public. Then a burst of small ones, each under the threshold. They slip through, until the hour's cap is crossed. Withdrawals pause themselves, and the next try is denied. The guardian freezes everything that's held. The attacker leaves with one hundred thousand, out of two million.

## 6. The guardian

The guardian can only slow things down. Acting as the guardian, I freeze the held withdrawal for review. Anything that loosens protection takes the slow path. This proposal to raise the cap waits forty-eight hours in public, and the guardian can veto it. Vetoed. Tightening a limit, by contrast, applies at once.

## 7. Close

Every step lands in the activity log, with who did it and when. Breakglass is deployed on Solana devnet, and the demo is live at the link below. Breakglass: the gate, never the custodian.
