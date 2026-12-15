import type { Deployment } from './contracts';

export type IndexedEvent = {
  chainId: number;
  blockNumber: number;
  blockHash: string;
  transactionHash: `0x${string}`;
  logIndex: number;
  vaultAddress: string;
  type: string;
  actor: string;
  assetAmount: string;
  shareAmount: string;
  timestamp: string;
};

export type IndexerSnapshot = {
  state: string;
  chainId: number | null;
  lastIndexedBlock: number;
  chainHead: number;
  consecutiveFailures: number;
  lastSuccessfulPoll: string | null;
  nextRetryAt: string | null;
  message: string;
};

export type BackendHealth = {
  status: string;
  persistence: string;
  batchIngestion: string;
  anvilIndexerState: string;
  checkedAt: string;
};

export type AuditVerification = {
  transactionHash: string;
  calculatedFingerprint: string;
  checked: boolean;
  matches: boolean;
};

export type VaultMetrics = {
  chainId: number;
  vaultAddress: string;
  totalDepositedRaw: string;
  totalWithdrawnRaw: string;
  netAssetFlowRaw: string;
  netShareFlowRaw: string;
  assetDecimals: number;
  shareDecimals: number;
  eventCount: number;
  lastIndexedBlock: number;
};

export type UserMetrics = {
  chainId: number;
  vaultAddress: string;
  walletAddress: string;
  totalDepositedRaw: string;
  totalWithdrawnRaw: string;
  netAssetFlowRaw: string;
  netShareFlowRaw: string;
  eventCount: number;
};

export type IndexedMetrics = { vault: VaultMetrics; user: UserMetrics | null };

function apiBaseFor(deployment: Deployment) {
  if (!deployment.apiUrl) throw new Error('No local event API is configured');
  const base = new URL(deployment.apiUrl);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)) {
    throw new Error('The local event API must use loopback');
  }
  return base;
}

export async function fetchIndexedActivity(deployment: Deployment) {
  const base = apiBaseFor(deployment);
  const statusResponse = await fetch(new URL('/api/v1/indexer/status', base), { cache: 'no-store' });
  if (!statusResponse.ok) throw new Error(`Indexer status returned HTTP ${statusResponse.status}`);
  const status = (await statusResponse.json()) as IndexerSnapshot;
  if (status.chainId !== deployment.chainId || !['CONNECTED', 'SYNCING', 'RETRYING'].includes(status.state)) {
    return { status, events: [] as IndexedEvent[] };
  }
  const params = new URLSearchParams({
    chainId: String(deployment.chainId), vaultAddress: deployment.vault, page: '0', size: '50',
  });
  const response = await fetch(new URL(`/api/v1/transactions?${params}`, base), { cache: 'no-store' });
  if (!response.ok) throw new Error(`Transactions returned HTTP ${response.status}`);
  const page = (await response.json()) as { items: IndexedEvent[] };
  return { status, events: page.items ?? [] };
}

export async function fetchBackendHealth(deployment: Deployment): Promise<BackendHealth> {
  const base = apiBaseFor(deployment);
  const response = await fetch(new URL('/api/v1/health', base), { cache: 'no-store' });
  if (!response.ok) throw new Error(`Backend health returned HTTP ${response.status}`);
  return await response.json() as BackendHealth;
}

export async function fetchIndexedMetrics(deployment: Deployment, walletAddress?: string): Promise<IndexedMetrics> {
  const base = apiBaseFor(deployment);
  const params = new URLSearchParams({ chainId: String(deployment.chainId) });
  const vaultUrl = new URL(`/api/v1/vaults/${encodeURIComponent(deployment.vault)}/stats?${params}`, base);
  const vaultResponse = await fetch(vaultUrl, { cache: 'no-store' });
  if (!vaultResponse.ok) throw new Error(`Vault metrics returned HTTP ${vaultResponse.status}`);
  const vault = await vaultResponse.json() as VaultMetrics;
  if (!walletAddress) return { vault, user: null };

  const userUrl = new URL(`/api/v1/vaults/${encodeURIComponent(deployment.vault)}/users/${encodeURIComponent(walletAddress)}?${params}`, base);
  const userResponse = await fetch(userUrl, { cache: 'no-store' });
  if (!userResponse.ok) throw new Error(`User metrics returned HTTP ${userResponse.status}`);
  return { vault, user: await userResponse.json() as UserMetrics };
}

export async function verifyIndexedEvent(deployment: Deployment, event: IndexedEvent) {
  const canonical = [
    event.chainId.toString(),
    event.blockNumber.toString(),
    event.blockHash,
    event.transactionHash,
    event.logIndex.toString(),
    event.vaultAddress,
    event.type,
    event.actor,
    event.assetAmount,
    event.shareAmount,
    event.timestamp,
  ].join('|');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const base = apiBaseFor(deployment);
  const params = new URLSearchParams({ chainId: String(deployment.chainId), fingerprint });
  const url = new URL(`/api/v1/audit/${encodeURIComponent(event.transactionHash)}?${params}`, base);
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Audit verification returned HTTP ${response.status}`);
  return await response.json() as AuditVerification;
}
