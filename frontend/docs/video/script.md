# Demo video script

The narration of `breakglass-demo.mp4` (1 min 21 s), scene by scene. It shows the problem, the gate, an attack against the gate, and what the attacker gets away with. There are no captions. To record it in your own voice, read each scene while the video plays muted; the pauses match.

The MP4 itself is not committed (upload it, then link it in the README). It was made from the live site on demo data: headless Edge driven through each scene with a visible cursor, frames streamed at 2x and zoomed in the edit, Microsoft's neural voice (en-US-Andrew) through edge-tts, and ffmpeg for zooms and crossfades.

## 1. The problem (the overview, on the vault balance)

This protocol holds two million dollars in a vault on Solana. One bug, or one stolen key, and an attacker can drain all of it in a few transactions. It takes minutes. By the time the team wakes up, the money is gone for good.

## 2. The gate (the withdrawal window, hold threshold and pauses)

Breakglass puts a gate in front of the vault. Every withdrawal asks it first, and it answers: allow, hold, or deny. Only so much can leave each hour. Large withdrawals wait in public. And if the cap is crossed, withdrawals pause by themselves. Breakglass never holds the funds. It only decides what may leave.

## 3. The attack (the attack simulation, attempt by attempt)

Here's an attack. The attacker can withdraw money they never deposited. First they try four hundred thousand at once. It's held in public, not paid. So they switch to small withdrawals, just under the hold line. Four get through. The fifth crosses the hourly cap. The gate trips, withdrawals pause, and the next attempt is denied.

## 4. The result

The guardian freezes everything that's held. The attacker leaves with one hundred thousand. Five percent of the vault, instead of all two million.

## 5. Why it matters (the overview, paused; then the end card)

Nobody had to be awake for that. The loss was capped by design, and the team has hours, not seconds, to respond. Breakglass: the gate, never the custodian.
