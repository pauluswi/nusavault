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

export function publicClientFor(deployment: Deployment) {
  return createPublicClient({ chain: foundry, transport: http(deployment.rpcUrl) });
}

export function walletClientFor(deployment: Deployment, account: `0x${string}`) {
  return createWalletClient({ account, chain: foundry, transport: http(deployment.rpcUrl) });
}
