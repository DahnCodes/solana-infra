/**
 * Turns whatever a failed devnet write throws (a wallet adapter error, an
 * AnchorError, a SendTransactionError with logs, a raw RPC error) into a
 * ClientError that says which program failed and how. messages.ts then
 * picks the words. Pure, so it is unit-tested.
 */
import type { ClientError } from "../client.ts";
import { clientError, isClientError, type ErrorSource } from "../errors.ts";
import type { Address } from "../primitives.ts";

export const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
];
export const SYSTEM_PROGRAM = "11111111111111111111111111111111";

export type KnownPrograms = {
  breakglass: Address;
  /** Protected programs (the test vault). */
  protocols: Address[];
};

type Loose = {
  name?: unknown;
  message?: unknown;
  logs?: unknown;
  transactionLogs?: unknown;
  error?: {
    errorCode?: { code?: unknown; number?: unknown };
    origin?: unknown;
  };
  program?: { toBase58?: () => string };
  code?: unknown;
};

function logsOf(e: Loose): string[] {
  const logs = e.logs ?? e.transactionLogs;
  return Array.isArray(logs) ? logs.map(String) : [];
}

export function sourceOf(
  program: Address | null,
  known: KnownPrograms,
): ErrorSource | null {
  if (!program) return null;
  if (program === known.breakglass) return "breakglass";
  if (known.protocols.includes(program)) return "protocol";
  if (TOKEN_PROGRAMS.includes(program)) return "token";
  if (program === SYSTEM_PROGRAM) return "system";
  return null;
}

export function toClientError(
  error: unknown,
  known: KnownPrograms,
): ClientError {
  if (isClientError(error)) return error;
  const e = (typeof error === "object" && error !== null ? error : {}) as Loose;
  const message =
    typeof e.message === "string" ? e.message : String(error ?? "");
  const name = typeof e.name === "string" ? e.name : "";
  const logs = logsOf(e);
  const text = [message, ...logs].join("\n");

  // The wallet, before anything reached the network.
  if (
    /^Wallet/.test(name) ||
    /user rejected|rejected the request|denied/i.test(message)
  ) {
    const rejected = /reject|denied|cancel/i.test(message);
    return clientError(message, {
      errorName:
        name === "WalletNotConnectedError"
          ? "WalletNotConnected"
          : rejected
            ? "UserRejected"
            : "WalletError",
      source: "wallet",
    });
  }

  // The innermost program that failed: the first "Program X failed" line.
  const failedLine = logs.find((l) => /^Program \w+ failed/.test(l));
  let program =
    failedLine?.match(/^Program (\w+) failed/)?.[1] ??
    e.program?.toBase58?.() ??
    null;

  // Anchor logs "Error Code: Name. Error Number: 6000." from the program
  // that threw; AnchorError carries the same.
  const anchorLog = /Error Code: (\w+)\. Error Number: (\d+)/.exec(text);
  let errorName: string | null =
    typeof e.error?.errorCode?.code === "string"
      ? e.error.errorCode.code
      : (anchorLog?.[1] ?? null);
  let code: number | null =
    typeof e.error?.errorCode?.number === "number"
      ? e.error.errorCode.number
      : anchorLog
        ? Number(anchorLog[2])
        : null;

  if (code === null) {
    const hex = /custom program error: (0x[0-9a-fA-F]+)/.exec(text);
    if (hex) code = parseInt(hex[1], 16);
  }

  if (!errorName) {
    if (
      /no record of a prior credit|insufficient lamports|insufficient funds for (fee|rent)/i.test(
        text,
      )
    ) {
      errorName = "InsufficientSol";
      program ??= SYSTEM_PROGRAM;
    } else if (/already in use/i.test(text)) {
      errorName = "AccountAlreadyInUse";
    } else if (
      /blockhash not found|block height exceeded|expired/i.test(text)
    ) {
      errorName = "TransactionExpired";
    } else if (
      code === null &&
      /failed to fetch|network|429|timed? ?out|ECONN/i.test(text)
    ) {
      return clientError(message, {
        errorName: "NetworkUnavailable",
        source: "network",
      });
    }
  }

  return clientError(message, {
    code,
    errorName,
    program,
    source: sourceOf(program, known),
  });
}
