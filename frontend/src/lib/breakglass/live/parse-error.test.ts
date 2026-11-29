import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ANCHOR_ERRORS,
  BREAKGLASS_ERRORS,
  clientError,
  PROTOCOL_ERRORS,
} from "../errors.ts";
import {
  ANCHOR_MESSAGES,
  BREAKGLASS_MESSAGES,
  explainError,
  messageForFailure,
  PROTOCOL_MESSAGES,
} from "../messages.ts";
import { toClientError } from "./parse-error.ts";

const BG = "AiMhNgDgXLQ68FhZrYczUiGxDxDeDxNFDTurqNFPP5kB";
const TV = "2orgNn8kfHVQi8EMxa86zntq8BbwQefXPtpZiQTfgPyn";
const known = { breakglass: BG, protocols: [TV] };

describe("every error has a message", () => {
  it("covers each Breakglass, test-vault and Anchor error", () => {
    for (const name of Object.keys(BREAKGLASS_ERRORS))
      assert.ok(BREAKGLASS_MESSAGES[name as never], name);
    for (const name of Object.keys(PROTOCOL_ERRORS))
      assert.ok(PROTOCOL_MESSAGES[name as never], name);
    for (const name of Object.keys(ANCHOR_ERRORS))
      assert.ok(ANCHOR_MESSAGES[name as never], name);
  });

  it("finds each Breakglass error by code alone", () => {
    for (const [name, code] of Object.entries(BREAKGLASS_ERRORS)) {
      assert.equal(
        messageForFailure({ code, source: "breakglass" }),
        BREAKGLASS_MESSAGES[name as never],
      );
    }
  });

  it("reads 6000 against the program that failed", () => {
    assert.equal(
      messageForFailure({ code: 6000, source: "breakglass" }),
      "This action is temporarily paused for safety.",
    );
    assert.equal(
      messageForFailure({ code: 6000, source: "protocol" }),
      "That's more than you can withdraw.",
    );
    // The vault raises Breakglass's ScopePaused itself on a Deny.
    assert.equal(
      messageForFailure({ errorName: "ScopePaused", source: "protocol" }),
      "This action is temporarily paused for safety.",
    );
    // WrongHold exists in both, with the vault's wording for the vault.
    assert.notEqual(
      messageForFailure({ errorName: "WrongHold", source: "protocol" }),
      messageForFailure({ errorName: "WrongHold", source: "breakglass" }),
    );
  });

  it("falls back to the code and program, never a blank", () => {
    const e = clientError("boom", { code: 6999, source: "protocol" });
    assert.equal(
      explainError(e),
      "The transaction failed in the protocol (error 6999). Nothing changed.",
    );
    assert.match(explainError(new Error("x")), /Nothing changed/);
  });
});

describe("parsing devnet failures", () => {
  it("names the inner program from Anchor's logs", () => {
    const e = toClientError(
      {
        message: "Simulation failed",
        logs: [
          `Program ${TV} invoke [1]`,
          `Program ${BG} invoke [2]`,
          "Program log: AnchorError thrown in programs/breakglass/src/gate.rs:40. Error Code: ScopePaused. Error Number: 6000. Error Message: Scope is paused.",
          `Program ${BG} failed: custom program error: 0x1770`,
          `Program ${TV} failed: custom program error: 0x1770`,
        ],
      },
      known,
    );
    assert.equal(e.errorName, "ScopePaused");
    assert.equal(e.code, 6000);
    assert.equal(e.program, BG);
    assert.equal(e.source, "breakglass");
  });

  it("reads a vault error from a bare custom error code", () => {
    const e = toClientError(
      {
        message: "failed",
        logs: [`Program ${TV} failed: custom program error: 0x1770`],
      },
      known,
    );
    assert.equal(e.source, "protocol");
    assert.equal(explainError(e), "That's more than you can withdraw.");
  });

  it("reads an AnchorError object", () => {
    const e = toClientError(
      {
        error: { errorCode: { code: "NotTightening", number: 6026 } },
        program: { toBase58: () => BG },
        message: "AnchorError",
      },
      known,
    );
    assert.equal(
      explainError(e),
      "This loosens a limit: propose it through the timelock.",
    );
  });

  it("recognises wallet, fee, expiry and network failures", () => {
    const declined = toClientError(
      {
        name: "WalletSignTransactionError",
        message: "User rejected the request.",
      },
      known,
    );
    assert.equal(declined.errorName, "UserRejected");
    assert.equal(
      toClientError(
        {
          message:
            "Attempt to debit an account but found no record of a prior credit.",
        },
        known,
      ).errorName,
      "InsufficientSol",
    );
    assert.equal(
      toClientError({ message: "Blockhash not found" }, known).errorName,
      "TransactionExpired",
    );
    assert.equal(
      toClientError(new TypeError("Failed to fetch"), known).errorName,
      "NetworkUnavailable",
    );
  });
});
