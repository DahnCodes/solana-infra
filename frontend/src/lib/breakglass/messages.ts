/**
 * What to tell people when a write fails, by error name. Breakglass errors
 * use docs/FRONTEND.md section 8's wording where it gives one; the rest are
 * the test vault's, Anchor's, the token program's, the wallet's and the
 * network's. Checked against the backend's errors.rs and the test vault's
 * error enum at 0d58e2c.
 */
import {
  ANCHOR_ERRORS,
  BREAKGLASS_ERRORS,
  isClientError,
  PROTOCOL_ERRORS,
  TOKEN_ERRORS,
  type BreakglassErrorName,
  type ErrorSource,
} from "./errors.ts";

export const BREAKGLASS_MESSAGES: Record<BreakglassErrorName, string> = {
  ScopePaused: "This action is temporarily paused for safety.",
  InvalidScope: "Pick at least one scope.",
  ScopeUnpausable: "This action can't be paused.",
  Unauthorized: "Your wallet isn't allowed to do this.",
  TooManyGuardians: "A protocol can have at most 5 guardians.",
  PauseTooLong: "Pause is longer than the guardian maximum.",
  RenewCapReached: "Renewal limit reached. Only the admin can extend.",
  GuardianCooldown: "Guardian is cooling down.",
  PauseBudgetExhausted: "Guardian has used its pause budget for this period.",
  TooManyActivePauses: "Too many pauses are running. Lift one first.",
  HoldNotReleased: "Not unlocked yet.",
  HoldFrozen: "Under review by the guardian.",
  HoldInvalidState: "This hold has already moved on.",
  InvalidCaller: "Only the protocol can call this.",
  TimelockActive: "Change is queued and still in the timelock.",
  InvalidTimelock: "The timelock must be between 24 and 48 hours.",
  Vetoed: "Change was vetoed by the guardian.",
  InvariantViolated:
    "Transaction blocked by a safety check. Don't retry; the protocol needs a look.",
  MathOverflow: "A number was too large.",
  NotExecutable: "This change can't be executed.",
  ScopeNotPaused: "Nothing to renew or lift: that scope isn't paused.",
  InvalidDuration: "Pause duration must be more than zero.",
  GuardianNotFound: "That key isn't a guardian.",
  InvalidLimiterConfig: "Limiter settings out of range.",
  WrongVault: "Wrong vault account for this limiter.",
  WrongHold: "Wrong held-withdrawal account.",
  NotTightening: "This loosens a limit: propose it through the timelock.",
  DuplicateGuardian: "Already a guardian.",
  ChangeClosed: "That change was already executed or cancelled.",
  WrongChangeAccounts: "Wrong or missing limiter or hold for this change.",
  InvalidPolicy: "Pause policy values out of range.",
};

/** The test vault's own errors (raised by the protocol, not Breakglass). */
export const PROTOCOL_MESSAGES: Record<keyof typeof PROTOCOL_ERRORS, string> = {
  InsufficientPosition: "That's more than you can withdraw.",
  WrongBreakglassConfig:
    "This vault isn't registered with that Breakglass config.",
  Math: "A number was out of range. Nothing changed.",
  WrongHold: "That held withdrawal isn't yours, or isn't for this vault.",
  InvariantsRequired: "The vault can't run without its safety checks.",
  SkimDisabled: "That action only exists in the attack-test build.",
};

/** Anchor's account checks: almost always a wrong or missing account. */
export const ANCHOR_MESSAGES: Record<keyof typeof ANCHOR_ERRORS, string> = {
  ConstraintMut: "An account the program must change was passed read-only.",
  ConstraintHasOne: "An account doesn't belong to this protocol.",
  ConstraintSigner: "A required signature is missing.",
  ConstraintRaw: "An account failed the program's checks.",
  ConstraintOwner: "An account is owned by the wrong program.",
  ConstraintSeeds: "An account isn't the one this protocol expects.",
  ConstraintAddress: "An account has the wrong address.",
  ConstraintTokenMint: "That token account is for a different token.",
  ConstraintTokenOwner: "That token account belongs to someone else.",
  AccountDiscriminatorMismatch: "An account has the wrong type.",
  AccountDidNotDeserialize: "An account couldn't be read.",
  AccountNotMutable: "An account the program must change was passed read-only.",
  AccountOwnedByWrongProgram: "An account is owned by the wrong program.",
  InvalidProgramId: "The transaction called the wrong program.",
  AccountNotSigner: "A required signature is missing.",
  AccountNotInitialized: "That account doesn't exist yet.",
  AccountNotProgramData:
    "That isn't the program's upgrade data. Is the address a deployed program?",
};

/** The token program's errors, by name. */
const TOKEN_MESSAGES: Record<string, string> = {
  InsufficientFunds: "That's more than your wallet holds.",
  MintMismatch: "That token account is for a different token.",
  OwnerMismatch: "That token account belongs to someone else.",
  AccountFrozen: "That token account is frozen.",
};

/** Wallet, network, system and app errors. */
const OTHER_MESSAGES: Record<string, string> = {
  InsufficientPosition: "That's more than you can withdraw.",
  InsufficientFunds: "That's more than your wallet holds.",
  InsufficientSol:
    "Your wallet has no SOL for the network fee. Get devnet SOL from the faucet.",
  AccountAlreadyInUse: "That already exists.",
  AccountNotInitialized: "That account doesn't exist.",
  WalletNotConnected: "Connect a wallet first.",
  UserRejected: "You declined in your wallet. Nothing was sent.",
  WalletError: "Your wallet couldn't sign. Unlock it and try again.",
  TransactionExpired:
    "The transaction took too long and expired. Nothing changed; try again.",
  NetworkUnavailable:
    "Couldn't reach the network. Check your connection and try again.",
  MonitorUnavailable:
    "Couldn't reach the monitor, so alerts can't be shown right now.",
  MonitorError: "The monitor couldn't answer. Try again in a moment.",
  MonitorTokenMissing:
    "Acknowledging alerts needs the monitor's access, which this demo doesn't have yet.",
  NotLiveYet: "This action isn't connected to devnet yet.",
  TestVaultNotConnected: "The demo vault isn't connected on devnet yet.",
  not_found: "That incident doesn't exist.",
};

const byCode = <T extends Record<string, number>>(table: T) =>
  new Map(Object.entries(table).map(([name, code]) => [code, name]));
const BREAKGLASS_BY_CODE = byCode(BREAKGLASS_ERRORS);
const PROTOCOL_BY_CODE = byCode(PROTOCOL_ERRORS);
const ANCHOR_BY_CODE = byCode(ANCHOR_ERRORS);

const lookup = (table: Record<string, string>, name: string | null) =>
  name !== null && Object.hasOwn(table, name) ? table[name] : null;

/**
 * The message for a failure, read against the program that failed: the
 * test vault and Breakglass both number their errors from 6000.
 */
export function messageForFailure(failure: {
  errorName?: string | null;
  code?: number | null;
  source?: ErrorSource | null;
}): string | null {
  const { source = null, code = null } = failure;
  let name = failure.errorName ?? null;
  if (!name && code !== null) {
    name =
      source === "protocol"
        ? (PROTOCOL_BY_CODE.get(code) ?? null)
        : source === "token"
          ? (TOKEN_ERRORS[code] ?? null)
          : code >= 6000
            ? (BREAKGLASS_BY_CODE.get(code) ?? null)
            : (ANCHOR_BY_CODE.get(code) ?? null);
  }
  if (!name) return null;
  const breakglass = lookup(BREAKGLASS_MESSAGES, name);
  const protocol = lookup(PROTOCOL_MESSAGES, name);
  const anchor = lookup(ANCHOR_MESSAGES, name);
  const other = lookup(OTHER_MESSAGES, name);
  switch (source) {
    case "protocol":
      // The vault also raises some Breakglass errors itself (ScopePaused on
      // a Deny, InvariantViolated through the SDK).
      return protocol ?? breakglass ?? anchor ?? other;
    case "token":
      return lookup(TOKEN_MESSAGES, name) ?? other;
    case "breakglass":
      return breakglass ?? anchor ?? other;
    default:
      return breakglass ?? other ?? anchor ?? protocol;
  }
}

/** The message for an error name, or null if it isn't known. */
export function messageFor(
  errorName: string | null | undefined,
): string | null {
  return messageForFailure({ errorName });
}

/** What a failure means, in words, for toasts and error notes. */
export function explainError(error: unknown): string {
  if (!isClientError(error)) {
    return "Something went wrong. Nothing changed; try again.";
  }
  const known = messageForFailure(error);
  if (known) return known;
  const where =
    error.source === "protocol"
      ? "the protocol"
      : error.source === "token"
        ? "the token program"
        : error.source === "breakglass"
          ? "Breakglass"
          : null;
  if (error.code !== null && where) {
    return `The transaction failed in ${where} (error ${error.code}). Nothing changed.`;
  }
  return error.message || "Something went wrong. Nothing changed; try again.";
}
