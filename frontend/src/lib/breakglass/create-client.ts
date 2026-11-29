import { env } from "@/lib/env";
import type { BreakglassClient } from "./client.ts";
import { LiveClient } from "./live/client.ts";
import { MockClient, mockTestVault } from "./mock/client.ts";

let client: BreakglassClient | null = null;

/**
 * The app's one BreakglassClient, picked by NEXT_PUBLIC_DATA_MODE. Mock mode
 * runs the in-memory gate; live mode reads the deployed program on
 * NEXT_PUBLIC_RPC_URL (devnet) and the monitor API.
 */
export function getBreakglassClient(): BreakglassClient {
  if (client) return client;
  if (env.dataMode === "live") {
    client = new LiveClient({
      rpcUrl: env.rpcUrl,
      breakglassProgram: env.breakglassProgramId,
      protectedPrograms: [env.protectedProgramId],
      monitorApiUrl: env.monitorApiUrl,
    });
    return client;
  }
  client = new MockClient({
    breakglassProgram: env.breakglassProgramId,
    testVault: mockTestVault(env.protectedProgramId, env.usdcMint),
  });
  return client;
}

/** The mock client, for mock-only controls (clock, wallet switcher), or null. */
export function getMockClient(): MockClient | null {
  if (env.dataMode !== "mock") return null;
  const current = getBreakglassClient();
  return current instanceof MockClient ? current : null;
}

/** The live client, to hand it the wallet that signs, or null in mock mode. */
export function getLiveClient(): LiveClient | null {
  if (env.dataMode !== "live") return null;
  const current = getBreakglassClient();
  return current instanceof LiveClient ? current : null;
}
