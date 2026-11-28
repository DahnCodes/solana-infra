/**
 * Real Anchor encoding of Breakglass accounts, decoded and converted into
 * the frontend's data model, using the IDL the live client uses.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import anchor from "@coral-xyz/anchor";
import { PublicKey } from "@solana/web3.js";
import { camel, fromDefined, type IdlLike } from "./convert.ts";

const { BN, BorshAccountsCoder, BorshEventCoder } = anchor;
const idl = JSON.parse(
  readFileSync(new URL("../idl/breakglass.json", import.meta.url), "utf8"),
);
const key = (n: number) => new PublicKey(new Uint8Array(32).fill(n));

describe("IDL conversion", () => {
  it("camelCases names", () => {
    assert.equal(camel("paused_until"), "pausedUntil");
    assert.equal(camel("AutoTrip"), "autoTrip");
    assert.equal(camel("cap_bps_of_vault"), "capBpsOfVault");
  });

  it("decodes a FlowLimiter with u64 as bigint and i64 as number", async () => {
    const coder = new BorshAccountsCoder(idl);
    const data = await coder.encode("FlowLimiter", {
      bump: 254,
      config: key(1),
      mint: key(2),
      vault: key(3),
      scope: 1,
      window_secs: new BN(3600),
      cap_absolute: new BN("150000000000"),
      cap_bps_of_vault: 1500,
      buckets: Array.from({ length: 12 }, (_, i) => new BN(i)),
      bucket_start: new BN(1_795_000_000),
      large_threshold: new BN("100000000000"),
      large_threshold_bps: 0,
      hold_secs: new BN(300),
      auto_trip_secs: new BN(3600),
      instant_allowance: new BN("18446744073709551615"),
      screen_secs: new BN(60),
    });
    const decoded = coder.decode("FlowLimiter", data);
    const l = fromDefined(decoded, "FlowLimiter", idl as IdlLike) as Record<
      string,
      unknown
    >;
    assert.equal(l.config, key(1).toBase58());
    assert.equal(l.capAbsolute, BigInt(150_000_000_000));
    assert.equal(l.instantAllowance, BigInt("18446744073709551615"));
    assert.equal(l.windowSecs, 3600);
    assert.equal(l.bucketStart, 1_795_000_000);
    assert.equal(l.capBpsOfVault, 1500);
    assert.deepEqual((l.buckets as bigint[]).slice(0, 3), [
      BigInt(0),
      BigInt(1),
      BigInt(2),
    ]);
  });

  it("turns enums into string literals and ConfigAction into { kind }", async () => {
    const coder = new BorshAccountsCoder(idl);
    const hold = coder.decode(
      "PendingWithdrawal",
      await coder.encode("PendingWithdrawal", {
        bump: 1,
        config: key(1),
        owner: key(4),
        mint: key(2),
        amount: new BN(5),
        nonce: new BN(9),
        created_at: new BN(10),
        release_at: new BN(20),
        status: { Frozen: {} },
        scope: 1,
        kind: { Screen: {} },
      }),
    );
    const h = fromDefined(hold, "PendingWithdrawal", idl) as Record<
      string,
      unknown
    >;
    assert.equal(h.status, "frozen");
    assert.equal(h.kind, "screen");
    assert.equal(h.releaseAt, 20);

    const change = coder.decode(
      "PendingConfig",
      await coder.encode("PendingConfig", {
        bump: 1,
        config: key(1),
        id: new BN(3),
        action: { AddGuardian: { guardian: key(7) } },
        proposed_by: key(8),
        proposed_at: new BN(1),
        executable_at: new BN(2),
        vetoed: false,
        executed: false,
        cancelled: true,
      }),
    );
    const c = fromDefined(change, "PendingConfig", idl) as Record<
      string,
      unknown
    >;
    assert.deepEqual(c.action, {
      kind: "addGuardian",
      guardian: key(7).toBase58(),
    });
    assert.equal(c.id, BigInt(3));
    assert.equal(c.proposedBy, key(8).toBase58());
    assert.equal(c.cancelled, true);
  });

  it("decodes pause entries with their kind", async () => {
    const coder = new BorshAccountsCoder(idl);
    const state = coder.decode(
      "PauseState",
      await coder.encode("PauseState", {
        bump: 1,
        config: key(1),
        active: [
          {
            scope: 2,
            paused_until: new BN(99),
            paused_by: key(5),
            kind: { AutoTrip: {} },
            renewals: 0,
            reason: 1,
          },
        ],
      }),
    );
    const s = fromDefined(state, "PauseState", idl) as {
      active: Record<string, unknown>[];
    };
    assert.deepEqual(s.active[0], {
      scope: 2,
      pausedUntil: 99,
      pausedBy: key(5).toBase58(),
      kind: "autoTrip",
      renewals: 0,
      reason: 1,
    });
  });

  it("has an event coder for every event the frontend knows", () => {
    const coder = new BorshEventCoder(idl);
    assert.ok(coder);
    const names = (idl.events as { name: string }[]).map((e) => camel(e.name));
    for (const n of [
      "paused",
      "limitTripped",
      "configChangeCancelled",
      "limitsTightened",
    ]) {
      assert.ok(names.includes(n), n);
    }
  });
});
