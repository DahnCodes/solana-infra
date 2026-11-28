# Demo video script

The narration of `breakglass-demo.mp4` (1 min 53 s), scene by scene: the problem, the solution, the limits, the roles, and then the attack against the gate. There are no captions and no zooms: the whole screen stays in frame, and an outline marks what the cursor points at. Every click and pointer move is timed to the word that names it. To record it in your own voice, read each scene while the video plays muted.

The MP4 itself is not committed (upload it, then link it in the README). It was made from the live site on demo data: headless Edge driven through each scene, Microsoft's neural voice (en-US-Andrew) through edge-tts with word timings, one fixed gain to -14 LUFS with a peak limiter, and ffmpeg for the crossfades.

## 1. The problem (the overview, on the vault balance)

This protocol holds two million dollars on Solana. One bug, or one stolen key, and an attacker can drain it in a few transactions. It takes minutes, and it usually happens while the team is asleep.

## 2. The solution (the overview: the gate's state and the withdrawal window)

Breakglass puts a gate in front of the vault. Every withdrawal asks it first, and the gate answers: allow, hold, or deny. Right now the gate is open, and this meter shows what has left in the past hour. Breakglass never holds the money. The protocol still moves its own funds.

## 3. The limits (Pauses and rules: the token limits card)

These are the limits for USDC. At most one hundred fifty thousand can leave each hour. Anything from one hundred thousand up is held for six hours, in public. And if the hourly cap is crossed, withdrawals pause by themselves.

## 4. The roles (Pauses and rules, switching Acting as between admin, guardian and user)

There are three roles. The admin sets the rules. Anything that loosens them is proposed here, and waits two days in public before anyone can run it. The guardian can only slow things down. It can veto this change, or pause the protocol in an emergency. And users just withdraw, under the same rules as everyone else.

## 5. The attack (the attack simulation, attempt by attempt)

Now, an attack. A bug lets the attacker withdraw money they never deposited. First, four hundred thousand at once. It's held in public, not paid. So they switch to small withdrawals, just under the hold line. Four get through. The fifth crosses the hourly cap. The gate trips, withdrawals pause, and the next attempt is denied.

## 6. The result (the attack's result)

The guardian freezes everything that's held. The attacker leaves with one hundred thousand. Five percent of the vault, instead of all two million.

## 7. Why it matters (the overview, paused; then the end card)

Nobody had to be awake for that. Withdrawals paused themselves at the cap, and the team has hours, not seconds, to respond. Breakglass: the gate, never the custodian.
