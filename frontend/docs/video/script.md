# Demo video script

The narration of `breakglass-demo.mp4` (1 min 43 s), scene by scene: the problem, the solution, the limits, the roles, and then the attack against the gate. There are no captions. To record it in your own voice, read each scene while the video plays muted; the pauses match.

The MP4 itself is not committed (upload it, then link it in the README). It was made from the live site on demo data: headless Edge driven through each scene with a visible cursor, frames streamed at 2x and zoomed in the edit, Microsoft's neural voice (en-US-Andrew) through edge-tts, compressed and normalised to -14 LUFS, and ffmpeg for zooms and crossfades.

## 1. The problem (the overview, on the vault balance)

This protocol holds two million dollars in a vault on Solana. One bug, or one stolen key, and an attacker can drain it in a few transactions. It takes minutes, and it usually happens while the team is asleep.

## 2. The solution (the overview: the gate's state and the withdrawal window)

Breakglass puts a gate in front of the vault. Every withdrawal asks it first, and the gate answers: allow, hold, or deny. The protocol still moves its own money. Breakglass never holds a single token.

## 3. The limits (Pauses and rules: the token limits card)

The limits are set per token. Here, at most one hundred fifty thousand can leave each hour. Anything from one hundred thousand up waits six hours in public. And if the hourly cap is crossed, withdrawals pause by themselves.

## 4. The roles (Pauses and rules: config changes in the timelock, the guardian's pause)

Three roles keep it in check. The admin sets the rules, but anything that loosens them waits two days in public. The guardian can only slow things down: pause, freeze a held withdrawal, or veto a change. And users withdraw as normal, and claim large withdrawals when the hold ends.

## 5. The attack (the attack simulation, attempt by attempt)

Now the attack. A bug lets the attacker withdraw money they never deposited. First, four hundred thousand at once. It's held in public, not paid. So they switch to small withdrawals, just under the hold line. Four get through. The fifth crosses the hourly cap. The gate trips, withdrawals pause, and the next attempt is denied.

## 6. The result

The guardian freezes everything that's held. The attacker leaves with one hundred thousand. Five percent of the vault, instead of all two million.

## 7. Why it matters (the overview, paused; then the end card)

Nobody had to be awake for that. The loss was capped by design, and the team has hours, not seconds, to respond. Breakglass: the gate, never the custodian.
