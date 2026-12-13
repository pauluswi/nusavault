import type { Deployment } from './contracts';

export type IndexedEvent = {
  chainId: number;
  blockNumber: number;
  transactionHash: `0x${string}`;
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
  message: string;
};

export async function fetchIndexedActivity(deployment: Deployment) {
  if (!deployment.apiUrl) throw new Error('No local event API is configured');
  const base = new URL(deployment.apiUrl);
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)) {
    throw new Error('The local event API must use loopback');
  }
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
