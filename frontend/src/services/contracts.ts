import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { foundry } from 'viem/chains';

export const assetAbi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function approve(address,uint256) returns (bool)',
  'function mint(address,uint256)',
]);

export const vaultAbi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function totalAssets() view returns (uint256)',
  'function totalSupply() view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function paused() view returns (bool)',
  'function deposit(uint256,address) returns (uint256)',
  'function withdraw(uint256,address,address) returns (uint256)',
]);

export const strategyAbi = parseAbi(['function totalAssets() view returns (uint256)']);
export const governanceAbi = parseAbi([
  'function allocate(uint256)',
  'function harvest(uint256)',
  'function pause()',
  'function unpause()',
]);

export type Deployment = {
  chainId: number;
  rpcUrl: string;
  apiUrl?: string;
  deployer: `0x${string}`;
  asset: `0x${string}`;
  vault: `0x${string}`;
  governance: `0x${string}`;
  strategy: `0x${string}`;
};

const ADDRESS_PATTERN = /^0x(?!0{40}$)[0-9a-fA-F]{40}$/;

function isLoopbackHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:'
      && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
      && url.port !== ''
      && url.username === ''
      && url.password === ''
      && url.pathname === '/'
      && url.search === ''
      && url.hash === '';
  } catch {
    return false;
  }
}

export function parseDeployment(value: unknown): Deployment | null {
  if (typeof value !== 'object' || value === null) return null;
  const config = value as Record<string, unknown>;
  if (config.chainId !== 31337 || !isLoopbackHttpUrl(config.rpcUrl)) return null;
  if (config.apiUrl !== undefined && !isLoopbackHttpUrl(config.apiUrl)) return null;

  for (const field of ['deployer', 'asset', 'vault', 'governance', 'strategy'] as const) {
    const address = config[field];
    if (typeof address !== 'string' || !ADDRESS_PATTERN.test(address)) return null;
  }

  return config as Deployment;
}

export function publicClientFor(deployment: Deployment) {
  return createPublicClient({ chain: foundry, transport: http(deployment.rpcUrl) });
}

export function walletClientFor(deployment: Deployment, account: `0x${string}`) {
  return createWalletClient({ account, chain: foundry, transport: http(deployment.rpcUrl) });
}
