import type { Cluster } from "./env";

/**
 * A Solana Explorer link for a transaction on the given cluster. A local
 * validator is reached through Explorer's custom-cluster setting.
 */
export function explorerTxUrl(
  signature: string,
  cluster: Cluster,
  rpcUrl: string,
): string {
  return withCluster(
    `https://explorer.solana.com/tx/${encodeURIComponent(signature)}`,
    cluster,
    rpcUrl,
  );
}

/** A Solana Explorer link for an account or program. */
export function explorerAddressUrl(
  address: string,
  cluster: Cluster,
  rpcUrl: string,
): string {
  return withCluster(
    `https://explorer.solana.com/address/${encodeURIComponent(address)}`,
    cluster,
    rpcUrl,
  );
}

function withCluster(base: string, cluster: Cluster, rpcUrl: string): string {
  switch (cluster) {
    case "mainnet-beta":
      return base;
    case "devnet":
      return `${base}?cluster=devnet`;
    case "localnet":
      return `${base}?cluster=custom&customUrl=${encodeURIComponent(rpcUrl)}`;
  }
}
