/**
 * The live BreakglassClient: reads the deployed program on the configured
 * cluster (devnet) and the monitor API. Accounts are decoded with Anchor's
 * Borsh coders from the IDL in ../idl (synced by `pnpm sync-idl`) and
 * converted to this folder's data model by ./convert.ts.
 *
 * Step 6.1 covers reads. Writes arrive in 6.2 and reject until then; the
 * test vault's own reads and writes wait for its IDL (checkpoint B).
 */
import {
  AnchorProvider,
  BN,
  BorshAccountsCoder,
  BorshEventCoder,
  Program,
  utils,
  type Idl,
} from "@coral-xyz/anchor";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
// Not a browser global: Next maps this import to its browser build.
import { Buffer } from "buffer";
import {
  Connection,
  PublicKey,
  SystemProgram,
  SYSVAR_CLOCK_PUBKEY,
  type Commitment,
  type GetProgramAccountsFilter,
  type VersionedTransactionResponse,
} from "@solana/web3.js";
import type {
  ConfigAction,
  FlowLimiter,
  GuardianLedger,
  HoldStatus,
  LimiterParams,
  PauseState,
  PendingConfig,
  PendingWithdrawal,
  ProtocolConfig,
} from "../accounts.ts";
import type {
  AccountRecord,
  BreakglassClient,
  ChangeArgs,
  HoldArgs,
  InitFlowLimiterArgs,
  InitializeConfigArgs,
  PageOptions,
  Paged,
  PauseArgs,
  ScopesArgs,
  TxResult,
} from "../client.ts";
import { clientError, isClientError } from "../errors.ts";
import type { BreakglassEvent, BreakglassEventRecord } from "../events.ts";
import idlJson from "../idl/breakglass.json";
import type {
  AckRequest,
  Incident,
  IncidentDetail,
  IncidentStatus,
} from "../monitor.ts";
import type { Address, U64, UnixSeconds } from "../primitives.ts";
import {
  camel,
  fromDefined,
  toIdl,
  type IdlLike,
  type IdlType,
} from "./convert.ts";
import { toClientError } from "./parse-error.ts";

const idl = idlJson as unknown as IdlLike & {
  accounts: { name: string; discriminator: number[] }[];
  events: { name: string }[];
  instructions: { name: string; args: { name: string; type: IdlType }[] }[];
};

/** PDA seeds (clients/ts/src/constants.ts). */
const SEEDS = {
  config: "config",
  pause: "pause",
  flow: "flow",
  configChange: "cfgchg",
  guardianLedger: "gledger",
} as const;

/** Account names in the IDL. */
type AccountName =
  | "ProtocolConfig"
  | "PauseState"
  | "FlowLimiter"
  | "PendingWithdrawal"
  | "PendingConfig"
  | "GuardianLedger";

/** Every account but ProtocolConfig starts with bump (1 byte), then config. */
const CONFIG_OFFSET = 8 + 1;
/** PendingWithdrawal: discriminator, bump, config, then owner. */
const HOLD_OWNER_OFFSET = 8 + 1 + 32;

const enc = (s: string) => new TextEncoder().encode(s);

/** Anchor's EVENT_IX_TAG (0x1d9acb512ea545e4) as little-endian bytes. */
const EVENT_IX_TAG_LE = Buffer.from([
  0xe4, 0x45, 0xa5, 0x2e, 0x51, 0xcb, 0x9a, 0x1d,
]);

const BPF_UPGRADEABLE_LOADER = new PublicKey(
  "BPFLoaderUpgradeab1e11111111111111111111111",
);

export type LiveClientOptions = {
  rpcUrl: string;
  breakglassProgram: Address;
  /** Protected programs, so their errors are read as theirs. */
  protectedPrograms: Address[];
  monitorApiUrl: string;
};

export class LiveClient implements BreakglassClient {
  readonly connection: Connection;
  private readonly program: PublicKey;
  private readonly accounts = new BorshAccountsCoder(idlJson as never);
  private readonly events = new BorshEventCoder(idlJson as never);
  private readonly options: LiveClientOptions;

  constructor(options: LiveClientOptions) {
    this.options = options;
    this.connection = new Connection(options.rpcUrl, "confirmed");
    this.program = new PublicKey(options.breakglassProgram);
  }

  // Helpers ------------------------------------------------------------------------

  /** Runs an RPC read; network failures become a NetworkUnavailable ClientError. */
  private async rpc<T>(read: () => Promise<T>): Promise<T> {
    try {
      return await read();
    } catch (error) {
      if (isClientError(error)) throw error;
      throw clientError(
        `Couldn't reach the Solana RPC: ${error instanceof Error ? error.message : String(error)}`,
        { errorName: "NetworkUnavailable" },
      );
    }
  }

  private pda(...seeds: Uint8Array[]): PublicKey {
    return PublicKey.findProgramAddressSync(seeds, this.program)[0];
  }

  private configPda(protectedProgram: Address) {
    return this.pda(
      enc(SEEDS.config),
      new PublicKey(protectedProgram).toBytes(),
    );
  }

  private decode<T>(name: AccountName, data: Uint8Array): T {
    return fromDefined(
      this.accounts.decode(name, Buffer.from(data)),
      name,
      idl,
    ) as T;
  }

  private async fetch<T>(
    name: AccountName,
    address: PublicKey,
  ): Promise<AccountRecord<T> | null> {
    const info = await this.rpc(() => this.connection.getAccountInfo(address));
    if (!info || !info.owner.equals(this.program)) return null;
    return {
      address: address.toBase58(),
      account: this.decode<T>(name, info.data),
    };
  }

  /** Every account of one type, optionally for one config (and more filters). */
  private async all<T>(
    name: AccountName,
    config: Address | null,
    more: GetProgramAccountsFilter[] = [],
  ): Promise<AccountRecord<T>[]> {
    const disc = idl.accounts.find((a) => a.name === name)!.discriminator;
    const filters: GetProgramAccountsFilter[] = [
      {
        memcmp: {
          offset: 0,
          bytes: utils.bytes.bs58.encode(Buffer.from(disc)),
        },
      },
      ...(config ? [{ memcmp: { offset: CONFIG_OFFSET, bytes: config } }] : []),
      ...more,
    ];
    const found = await this.rpc(() =>
      this.connection.getProgramAccounts(this.program, { filters }),
    );
    return found.map(({ pubkey, account }) => ({
      address: pubkey.toBase58(),
      account: this.decode<T>(name, account.data),
    }));
  }

  private async monitor<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.options.monitorApiUrl}${path}`, init);
    } catch {
      throw clientError("Couldn't reach the monitor.", {
        errorName: "MonitorUnavailable",
      });
    }
    if (response.status === 404) return null as T;
    if (!response.ok) {
      throw clientError(`The monitor answered ${response.status}.`, {
        errorName: response.status === 401 ? "Unauthorized" : "MonitorError",
      });
    }
    return (await response.json()) as T;
  }

  /** The Breakglass events in a transaction (emit_cpi! self-CPIs). */
  private eventsIn(tx: VersionedTransactionResponse): BreakglassEvent[] {
    const keys = tx.transaction.message.getAccountKeys({
      accountKeysFromLookups: tx.meta?.loadedAddresses,
    });
    const out: BreakglassEvent[] = [];
    for (const group of tx.meta?.innerInstructions ?? []) {
      for (const ix of group.instructions) {
        if (!keys.get(ix.programIdIndex)?.equals(this.program)) continue;
        const raw = Buffer.from(utils.bytes.bs58.decode(ix.data));
        // Anchor's EVENT_IX_TAG, little-endian, then the event.
        if (raw.length < 16 || !raw.subarray(0, 8).equals(EVENT_IX_TAG_LE))
          continue;
        const decoded = this.events.decode(raw.subarray(8).toString("base64"));
        if (!decoded) continue;
        const typeName = idl.events.find(
          (e) => camel(e.name) === camel(decoded.name),
        )?.name;
        if (!typeName) continue;
        out.push({
          name: camel(typeName),
          data: fromDefined(decoded.data, typeName, idl),
        } as BreakglassEvent);
      }
    }
    return out;
  }

  // Reads: chain state ---------------------------------------------------------------

  async getClock(): Promise<UnixSeconds> {
    const info = await this.rpc(() =>
      this.connection.getAccountInfo(SYSVAR_CLOCK_PUBKEY),
    );
    if (!info)
      throw clientError("No clock sysvar.", {
        errorName: "NetworkUnavailable",
      });
    const view = new DataView(
      info.data.buffer,
      info.data.byteOffset,
      info.data.byteLength,
    );
    return Number(view.getBigInt64(32, true));
  }

  listConfigs() {
    return this.all<ProtocolConfig>("ProtocolConfig", null);
  }

  getConfig(protectedProgram: Address) {
    return this.fetch<ProtocolConfig>(
      "ProtocolConfig",
      this.configPda(protectedProgram),
    );
  }

  getPauseState(config: Address) {
    return this.fetch<PauseState>(
      "PauseState",
      this.pda(enc(SEEDS.pause), new PublicKey(config).toBytes()),
    );
  }

  listFlowLimiters(config: Address) {
    return this.all<FlowLimiter>("FlowLimiter", config);
  }

  async getTokenBalance(tokenAccount: Address): Promise<U64> {
    const result = await this.rpc(() =>
      this.connection.getTokenAccountBalance(new PublicKey(tokenAccount)),
    );
    return BigInt(result.value.amount);
  }

  async listHolds(
    config: Address,
    filter: { owner?: Address; status?: HoldStatus } = {},
  ) {
    const holds = await this.all<PendingWithdrawal>(
      "PendingWithdrawal",
      config,
      filter.owner
        ? [{ memcmp: { offset: HOLD_OWNER_OFFSET, bytes: filter.owner } }]
        : [],
    );
    return holds
      .filter((h) => !filter.status || h.account.status === filter.status)
      .sort((a, b) => b.account.createdAt - a.account.createdAt);
  }

  async listPendingChanges(config: Address) {
    const changes = await this.all<PendingConfig>("PendingConfig", config);
    return changes.sort((a, b) =>
      a.account.id < b.account.id ? 1 : a.account.id > b.account.id ? -1 : 0,
    );
  }

  getGuardianLedger(config: Address, guardian: Address) {
    return this.fetch<GuardianLedger>(
      "GuardianLedger",
      this.pda(
        enc(SEEDS.guardianLedger),
        new PublicKey(config).toBytes(),
        new PublicKey(guardian).toBytes(),
      ),
    );
  }

  async getPosition(): Promise<never> {
    throw clientError("The test vault isn't connected on devnet yet.", {
      errorName: "TestVaultNotConnected",
    });
  }

  /**
   * Events from the transactions that touched the config account, newest
   * first. `cursor` is the last signature of the previous page.
   */
  async listEvents(
    config: Address,
    options: PageOptions = {},
  ): Promise<Paged<BreakglassEventRecord>> {
    const limit = options.limit ?? 25;
    const sigs = await this.rpc(() =>
      this.connection.getSignaturesForAddress(new PublicKey(config), {
        limit,
        before: options.cursor ?? undefined,
      }),
    );
    const ok = sigs.filter((s) => !s.err).map((s) => s.signature);
    const txs = ok.length
      ? await this.rpc(() =>
          this.connection.getTransactions(ok, {
            commitment: "confirmed",
            maxSupportedTransactionVersion: 0,
          }),
        )
      : [];
    const items: BreakglassEventRecord[] = [];
    for (const tx of txs) {
      if (!tx) continue;
      const signer =
        tx.transaction.message.staticAccountKeys[0]?.toBase58() ?? null;
      // Events within a transaction, newest (last) first, like the mock.
      for (const event of this.eventsIn(tx).reverse()) {
        if ((event.data as { config?: Address }).config !== config) continue;
        items.push({
          event,
          signature: tx.transaction.signatures[0],
          slot: tx.slot,
          blockTime: tx.blockTime ?? 0,
          signer,
        });
      }
    }
    return {
      items,
      nextCursor:
        sigs.length === limit ? sigs[sigs.length - 1].signature : null,
    };
  }

  // Reads: monitor ---------------------------------------------------------------------

  async listIncidents(status?: IncidentStatus): Promise<Incident[]> {
    const page = await this.monitor<{ items: Incident[] } | Incident[]>(
      `/incidents${status ? `?status=${status}` : ""}`,
    );
    if (!page) return [];
    return Array.isArray(page) ? page : page.items;
  }

  getIncident(id: string): Promise<IncidentDetail | null> {
    return this.monitor<IncidentDetail | null>(
      `/incidents/${encodeURIComponent(id)}`,
    );
  }

  // Writes ------------------------------------------------------------------------------
  //
  // Every write names each account explicitly (accountsStrict), so nothing is
  // left to Anchor's account resolution, and decodes the events the
  // confirmed transaction emitted.

  private wallet: AnchorWallet | null = null;
  private readonly listeners = new Set<() => void>();

  /** The connected wallet that signs writes (set by SolanaProvider). */
  setWallet(wallet: AnchorWallet | null) {
    this.wallet = wallet;
  }

  private get known() {
    return {
      breakglass: this.options.breakglassProgram,
      protocols: this.options.protectedPrograms,
    };
  }

  private signer(): AnchorWallet {
    if (!this.wallet) {
      throw clientError("Connect a wallet first.", {
        errorName: "WalletNotConnected",
        source: "wallet",
      });
    }
    return this.wallet;
  }

  /** An instruction argument in the encoder's shape, typed from the IDL. */
  private arg(ix: string, name: string, value: unknown): unknown {
    const def = idl.instructions
      .find((i) => i.name === ix)!
      .args.find((a) => a.name === name)!;
    return toIdl(value, def.type, idl, {
      bn: (v) => new BN(v.toString()),
      key: (s) => new PublicKey(s),
    });
  }

  private async send(
    ix: string,
    args: unknown[],
    accounts: () => Record<string, PublicKey | null>,
  ): Promise<TxResult> {
    try {
      const wallet = this.signer();
      const provider = new AnchorProvider(this.connection, wallet, {
        commitment: "confirmed",
      });
      const program = new Program(idlJson as Idl, provider);
      const method = (
        program.methods as unknown as Record<
          string,
          (...a: unknown[]) => {
            accountsStrict(a: Record<string, PublicKey | null>): {
              rpc(o?: { commitment?: Commitment }): Promise<string>;
            };
          }
        >
      )[camel(ix)];
      const signature = await method(...args)
        .accountsStrict(accounts())
        .rpc({ commitment: "confirmed" });
      const events = await this.eventsOf(signature);
      this.listeners.forEach((l) => l());
      return { signature, events };
    } catch (error) {
      throw toClientError(error, this.known);
    }
  }

  /** The events of a confirmed transaction (the RPC may lag a moment). */
  private async eventsOf(signature: string): Promise<BreakglassEvent[]> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const tx = await this.connection
        .getTransaction(signature, {
          commitment: "confirmed",
          maxSupportedTransactionVersion: 0,
        })
        .catch(() => null);
      if (tx) return this.eventsIn(tx);
      await new Promise((r) => setTimeout(r, 600));
    }
    return [];
  }

  private pauseStatePda(config: PublicKey) {
    return this.pda(enc(SEEDS.pause), config.toBytes());
  }

  private flowPda(config: PublicKey, mint: Address) {
    return this.pda(
      enc(SEEDS.flow),
      config.toBytes(),
      new PublicKey(mint).toBytes(),
    );
  }

  private changePda(config: PublicKey, id: bigint) {
    const le = new Uint8Array(8);
    new DataView(le.buffer).setBigUint64(0, id, true);
    return this.pda(enc(SEEDS.configChange), config.toBytes(), le);
  }

  /** The two accounts every emit_cpi! instruction ends with. */
  private cpiEvents() {
    return {
      eventAuthority: this.pda(enc("__event_authority")),
      program: this.program,
    };
  }

  initializeConfig(args: InitializeConfigArgs) {
    return this.send(
      "initialize_config",
      [
        this.arg("initialize_config", "args", {
          guardians: args.guardians,
          unpausableMask: args.unpausableMask,
          timelockSecs: args.timelockSecs,
        }),
      ],
      () => {
        const wallet = this.signer().publicKey;
        const protectedProgram = new PublicKey(args.protectedProgram);
        const config = this.configPda(args.protectedProgram);
        return {
          payer: wallet,
          admin: new PublicKey(args.admin),
          upgradeAuthority: wallet,
          protectedProgram,
          protectedProgramData: PublicKey.findProgramAddressSync(
            [protectedProgram.toBytes()],
            BPF_UPGRADEABLE_LOADER,
          )[0],
          config,
          pauseState: this.pauseStatePda(config),
          systemProgram: SystemProgram.programId,
          ...this.cpiEvents(),
        };
      },
    );
  }

  /** pause and renew_pause: the signer's ledger is created on first use. */
  private pauseAccounts(configAddr: Address) {
    const authority = this.signer().publicKey;
    const config = new PublicKey(configAddr);
    return {
      authority,
      config,
      pauseState: this.pauseStatePda(config),
      guardianLedger: this.pda(
        enc(SEEDS.guardianLedger),
        config.toBytes(),
        authority.toBytes(),
      ),
      systemProgram: SystemProgram.programId,
      ...this.cpiEvents(),
    };
  }

  pause(args: PauseArgs) {
    return this.send(
      "pause",
      [
        this.arg("pause", "scopes", args.scopes),
        this.arg("pause", "duration", args.duration),
        args.reason,
      ],
      () => this.pauseAccounts(args.config),
    );
  }

  renewPause(args: ScopesArgs) {
    return this.send(
      "renew_pause",
      [this.arg("renew_pause", "scopes", args.scopes)],
      () => this.pauseAccounts(args.config),
    );
  }

  unpause(args: ScopesArgs) {
    return this.send(
      "unpause",
      [this.arg("unpause", "scopes", args.scopes)],
      () => {
        const config = new PublicKey(args.config);
        return {
          authority: this.signer().publicKey,
          config,
          pauseState: this.pauseStatePda(config),
          ...this.cpiEvents(),
        };
      },
    );
  }

  removeGuardian(args: { config: Address; guardian: Address }) {
    return this.send("remove_guardian", [new PublicKey(args.guardian)], () => ({
      admin: this.signer().publicKey,
      config: new PublicKey(args.config),
      ...this.cpiEvents(),
    }));
  }

  initFlowLimiter(args: InitFlowLimiterArgs) {
    return this.send(
      "init_flow_limiter",
      [this.arg("init_flow_limiter", "args", args)],
      () => {
        const config = new PublicKey(args.config);
        return {
          admin: this.signer().publicKey,
          config,
          mint: new PublicKey(args.mint),
          vault: new PublicKey(args.vault),
          flowLimiter: this.flowPda(config, args.mint),
          systemProgram: SystemProgram.programId,
        };
      },
    );
  }

  tightenLimits(args: {
    config: Address;
    mint: Address;
    params: LimiterParams;
  }) {
    return this.send(
      "tighten_limits",
      [this.arg("tighten_limits", "params", args.params)],
      () => {
        const config = new PublicKey(args.config);
        return {
          admin: this.signer().publicKey,
          config,
          flowLimiter: this.flowPda(config, args.mint),
          ...this.cpiEvents(),
        };
      },
    );
  }

  freezeHeld(args: HoldArgs) {
    return this.send("freeze_held", [], () => ({
      authority: this.signer().publicKey,
      config: new PublicKey(args.config),
      hold: new PublicKey(args.hold),
      ...this.cpiEvents(),
    }));
  }

  async proposeConfig(args: { config: Address; action: ConfigAction }) {
    const config = new PublicKey(args.config);
    const current = await this.fetch<ProtocolConfig>("ProtocolConfig", config);
    if (!current) {
      throw clientError("That protocol isn't registered.", {
        errorName: "AccountNotInitialized",
        source: "breakglass",
      });
    }
    return this.send(
      "propose_config",
      [this.arg("propose_config", "action", args.action)],
      () => {
        const wallet = this.signer().publicKey;
        return {
          payer: wallet,
          admin: wallet,
          config,
          pending: this.changePda(config, current.account.nextChangeId),
          systemProgram: SystemProgram.programId,
          ...this.cpiEvents(),
        };
      },
    );
  }

  /** No release_held instruction: it is a timelocked releaseHeld change. */
  releaseHeld(args: HoldArgs) {
    return this.proposeConfig({
      config: args.config,
      action: { kind: "releaseHeld", hold: args.hold },
    });
  }

  /** Anyone can execute; the signer only pays the fee. */
  async executeConfig(args: ChangeArgs) {
    const config = new PublicKey(args.config);
    const pending = new PublicKey(args.change);
    const change = await this.fetch<PendingConfig>("PendingConfig", pending);
    if (!change) {
      throw clientError("That change doesn't exist.", {
        errorName: "AccountNotInitialized",
        source: "breakglass",
      });
    }
    const action = change.account.action;
    return this.send("execute_config", [], () => ({
      config,
      pending,
      flowLimiter:
        action.kind === "raiseLimits"
          ? this.flowPda(config, action.mint)
          : null,
      hold: action.kind === "releaseHeld" ? new PublicKey(action.hold) : null,
      ...this.cpiEvents(),
    }));
  }

  vetoConfig(args: ChangeArgs) {
    return this.send("veto_config", [], () => ({
      guardian: this.signer().publicKey,
      config: new PublicKey(args.config),
      pending: new PublicKey(args.change),
      ...this.cpiEvents(),
    }));
  }

  cancelConfig(args: ChangeArgs) {
    return this.send("cancel_config", [], () => ({
      admin: this.signer().publicKey,
      config: new PublicKey(args.config),
      pending: new PublicKey(args.change),
      ...this.cpiEvents(),
    }));
  }

  // Through the test vault: these need its IDL (checkpoint B).

  private vaultNotConnected(): Promise<never> {
    return Promise.reject(
      clientError("The test vault isn't connected on devnet yet.", {
        errorName: "TestVaultNotConnected",
      }),
    );
  }

  rejectHeld = () => this.vaultNotConnected();
  claimHeld = () => this.vaultNotConnected();
  deposit = () => this.vaultNotConnected();
  withdraw = () => this.vaultNotConnected();

  /** Acks need the monitor's API token, which never goes in the browser bundle. */
  ackIncident(id: string, request: AckRequest): Promise<Incident> {
    void id;
    void request;
    return Promise.reject(
      clientError("Acknowledging needs the monitor's API token.", {
        errorName: "MonitorTokenMissing",
      }),
    );
  }

  // Changes ----------------------------------------------------------------------------

  /**
   * Notifies on every Breakglass transaction (logs subscription), and every
   * 30 s in case the websocket drops. Bursts are merged into one notice.
   */
  subscribe(onChange: () => void): () => void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const notify = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        onChange();
      }, 1500);
    };
    const id = this.connection.onLogs(this.program, notify, "confirmed");
    this.listeners.add(onChange);
    const poll = setInterval(notify, 30_000);
    return () => {
      clearInterval(poll);
      this.listeners.delete(onChange);
      if (timer) clearTimeout(timer);
      void this.connection.removeOnLogsListener(id).catch(() => {});
    };
  }
}
