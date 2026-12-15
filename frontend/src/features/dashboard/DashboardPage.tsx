import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAccount, useConnect, useDisconnect, useSwitchChain, useWalletClient } from 'wagmi';
import { formatUnits, parseUnits } from 'viem';
import { fetchBackendHealth, fetchIndexedActivity, fetchIndexedMetrics, type BackendHealth, type IndexedEvent, type IndexedMetrics, type IndexerSnapshot, verifyIndexedEvent } from '../../services/indexer';
import {
  assetAbi, governanceAbi, parseDeployment, publicClientFor, strategyAbi, vaultAbi,
  walletClientFor, type Deployment,
} from '../../services/contracts';
import '../../styles.css';

type Tx = { type: string; amount: number; shares: number; hash: string; time: string; indexed?: boolean };
type AuditDisplay = { title: string; details: string; fingerprint: string; transactionHash: string; outcome: 'verified' | 'mismatch' | 'unchecked' | 'local' | 'unavailable' };
type Mode = 'mock' | 'local' | 'wallet';
type VaultState = { wallet: number; walletRaw: bigint; shares: number; sharesRaw: bigint; totalShares: number; assets: number; strategy: number; yield: number; paused: boolean };
const MOCK_ACCOUNT = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
const EMPTY: VaultState = { wallet: 0, walletRaw: 0n, shares: 0, sharesRaw: 0n, totalShares: 0, assets: 0, strategy: 0, yield: 0, paused: false };
const fmt = (value: number, digits = 2) => new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
const short = (value: string) => `${value.slice(0, 7)}…${value.slice(-5)}`;
const human = (raw: bigint, decimals: number) => Number(formatUnits(raw, decimals));

export function DashboardPage() {
  const [deployment, setDeployment] = useState<Deployment | null>(null);
  const [mode, setMode] = useState<Mode>('mock');
  const [previewMode, setPreviewMode] = useState(false);
  const [account, setAccount] = useState<`0x${string}` | null>(null);
  const [vault, setVault] = useState(EMPTY);
  const [mockTransactions, setMockTransactions] = useState<Tx[]>([]);
  const [indexedEvents, setIndexedEvents] = useState<IndexedEvent[]>([]);
  const [backendMetrics, setBackendMetrics] = useState<IndexedMetrics | null>(null);
  const [metricsError, setMetricsError] = useState('');
  const [indexer, setIndexer] = useState<IndexerSnapshot | null>(null);
  const [indexerError, setIndexerError] = useState('');
  const [backendHealth, setBackendHealth] = useState<BackendHealth | null>(null);
  const [backendHealthError, setBackendHealthError] = useState('');
  const [amount, setAmount] = useState('');
  const [toastText, setToastText] = useState('');
  const [noticeVisible, setNoticeVisible] = useState(true);
  const [auditDisplay, setAuditDisplay] = useState<AuditDisplay | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mockSequence, setMockSequence] = useState(1);
  const { address: walletAddress, chainId: walletChainId, isConnected: walletConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { data: connectedWalletClient } = useWalletClient();
  const local = mode === 'local';
  const connected = mode === 'mock' ? Boolean(account) : local || walletConnected;
  const currentAccount = local ? account : mode === 'wallet' ? walletAddress : account;
  const total = vault.assets + vault.yield;
  const price = vault.totalShares ? total / vault.totalShares : 1;
  const position = vault.shares * price;
  const operator = !local || Boolean(account && deployment && account.toLowerCase() === deployment.deployer.toLowerCase());
  const idle = Math.max(0, total - vault.strategy);
  const allocation = total ? Math.min(99, Math.round(vault.strategy / total * 100)) : 72;

  const notify = (message: string) => {
    setToastText(message);
    window.setTimeout(() => setToastText(''), 3000);
  };

  const refreshLocal = useCallback(async (activeDeployment: Deployment, activeAccount: `0x${string}`) => {
    const client = publicClientFor(activeDeployment);
    const [balance, shares, totalAssets, supply, shareDecimals, paused, strategyAssets] = await Promise.all([
      client.readContract({ address: activeDeployment.asset, abi: assetAbi, functionName: 'balanceOf', args: [activeAccount] }),
      client.readContract({ address: activeDeployment.vault, abi: vaultAbi, functionName: 'balanceOf', args: [activeAccount] }),
      client.readContract({ address: activeDeployment.vault, abi: vaultAbi, functionName: 'totalAssets' }),
      client.readContract({ address: activeDeployment.vault, abi: vaultAbi, functionName: 'totalSupply' }),
      client.readContract({ address: activeDeployment.vault, abi: vaultAbi, functionName: 'decimals' }),
      client.readContract({ address: activeDeployment.vault, abi: vaultAbi, functionName: 'paused' }),
      client.readContract({ address: activeDeployment.strategy, abi: strategyAbi, functionName: 'totalAssets' }),
    ]);
    const onChainAssets = human(totalAssets, 6);
    const nextState = {
      wallet: human(balance, 6), walletRaw: balance,
      shares: human(shares, Number(shareDecimals)), sharesRaw: shares,
      totalShares: human(supply, Number(shareDecimals)),
      assets: Math.max(0, onChainAssets - Math.min(vault.yield, onChainAssets)),
      strategy: human(strategyAssets, 6), yield: Math.min(vault.yield, onChainAssets), paused,
    };
    setVault(nextState);
    return nextState;
  }, [vault.yield]);

  useEffect(() => {
    let active = true;
    fetch('/contracts/deployments/anvil.json', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() as Promise<unknown> : null)
      .then(async (value) => {
        const config = parseDeployment(value);
        if (!active || !config) return;
        const client = publicClientFor(config);
        if (await client.getChainId() !== config.chainId) return;
        const code = await client.getCode({ address: config.vault });
        if (active && code && code !== '0x') setDeployment(config);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const refreshActivity = useCallback(async () => {
    if (!deployment) return;
    try {
      const result = await fetchIndexedActivity(deployment);
      setIndexer(result.status);
      setIndexedEvents(result.events);
      setIndexerError('');
    } catch (error) {
      setIndexer(null);
      setIndexedEvents([]);
      setIndexerError(error instanceof Error ? error.message : 'Indexer unavailable');
    }
  }, [deployment]);

  useEffect(() => {
    void refreshActivity();
    const timer = window.setInterval(() => void refreshActivity(), 2000);
    return () => window.clearInterval(timer);
  }, [refreshActivity]);

  useEffect(() => {
    if (mode !== 'wallet' || !walletConnected || !walletAddress) return;
    setAccount(walletAddress);
    if (deployment && walletChainId === deployment.chainId) void refreshLocal(deployment, walletAddress);
    else if (deployment && walletChainId !== undefined) notify('Switch your wallet to Anvil chain 31,337 to use these contracts');
  }, [mode, walletAddress, walletConnected, walletChainId, deployment, refreshLocal]);

  const indexedOnline = Boolean(deployment && indexer && ['CONNECTED', 'SYNCING', 'RETRYING'].includes(indexer.state));
  const showBackendStatus = Boolean(deployment && !previewMode);
  useEffect(() => {
    if (!deployment || !showBackendStatus) {
      setBackendHealth(null);
      setBackendHealthError('');
      return;
    }
    let active = true;
    const refresh = async () => {
      try {
        const health = await fetchBackendHealth(deployment);
        if (active) { setBackendHealth(health); setBackendHealthError(''); }
      } catch (error) {
        if (active) { setBackendHealth(null); setBackendHealthError(messageOf(error)); }
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [deployment, showBackendStatus]);
  const metricsWallet = mode === 'local' ? account ?? undefined : mode === 'wallet' && walletConnected ? walletAddress : undefined;
  useEffect(() => {
    if (!deployment || !indexedOnline || previewMode) {
      setBackendMetrics(null);
      setMetricsError('');
      return;
    }
    let active = true;
    const refresh = async () => {
      try {
        const metrics = await fetchIndexedMetrics(deployment, metricsWallet);
        if (active) { setBackendMetrics(metrics); setMetricsError(''); }
      } catch (error) {
        if (active) { setBackendMetrics(null); setMetricsError(messageOf(error)); }
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [deployment, indexedOnline, metricsWallet, previewMode]);
  const apiTransactions = indexedEvents.map((event) => toTransaction(event));
  const indexedHashes = new Set(apiTransactions.map((transaction) => transaction.hash));
  const transactions = indexedOnline
    ? [...mockTransactions.filter((transaction) => !indexedHashes.has(transaction.hash)), ...apiTransactions]
    : mockTransactions;

  async function connectDashboard() {
    if (mode === 'mock' && account) {
      setAccount(null); setVault(EMPTY); setMockTransactions([]);
      notify('Demo wallet disconnected');
      return;
    }
    if (local || walletConnected) {
      if (local) {
        setMode('mock'); setAccount(null); setVault(EMPTY); setMockTransactions([]);
        notify('Disconnected from local Anvil');
      } else { disconnect(); setMode('mock'); setPreviewMode(true); setAccount(null); setVault(EMPTY); }
      return;
    }
    if (deployment && !previewMode) {
      try {
        const response = await fetch(deployment.rpcUrl, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_accounts', params: [] }),
        });
        if (!response.ok) throw new Error(`Anvil RPC returned HTTP ${response.status}`);
        const payload = await response.json() as { result?: `0x${string}`[]; error?: { message?: string } };
        if (payload.error) throw new Error(payload.error.message || 'Anvil account request failed');
        const accounts = payload.result ?? [];
        if (!accounts.length) throw new Error('Anvil returned no unlocked development account');
        const localAccount = accounts[0] as `0x${string}`;
        setAccount(localAccount); setMode('local'); setPreviewMode(false); setVault(EMPTY);
        await refreshLocal(deployment, localAccount);
        notify(`Connected to local Anvil account ${short(localAccount)}`);
      } catch (error) { notify(`Could not connect to Anvil: ${messageOf(error)}`); }
      return;
    }
    setMode('mock'); setAccount(MOCK_ACCOUNT); setVault((current) => current.wallet ? current : { ...current, wallet: 2500 });
    notify('Demo wallet connected · Mock chain 31,337');
  }

  async function connectBrowserWallet() {
    if (!deployment) return;
    const injectedProvider = (window as Window & { ethereum?: unknown }).ethereum;
    const connector = connectors.find((candidate) => candidate.type === 'injected');
    if (!injectedProvider || !connector) { notify('No injected wallet was detected; use the local account or mock preview'); return; }
    try {
      await connect({ connector });
      setMode('wallet'); setPreviewMode(false);
      if (walletChainId !== deployment.chainId) {
        try {
          await switchChainAsync({ chainId: deployment.chainId });
        } catch {
          const provider = injectedProvider as { request: (request: { method: string; params?: unknown[] }) => Promise<unknown> };
          await provider.request({ method: 'wallet_addEthereumChain', params: [{
            chainId: `0x${deployment.chainId.toString(16)}`, chainName: 'Anvil Local',
            nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [deployment.rpcUrl],
          }] });
          await switchChainAsync({ chainId: deployment.chainId });
        }
      }
      notify('Wallet connected to the local Anvil network');
    } catch (error) { notify(`Wallet connection failed: ${messageOf(error)}`); }
  }

  async function localWrite<T extends 'mint' | 'approve' | 'deposit' | 'withdraw' | 'allocate' | 'harvest' | 'pause' | 'unpause'>(
    contract: 'asset' | 'vault' | 'governance', functionName: T, args: readonly unknown[],
  ) {
    if (!deployment || !account) throw new Error('Connect the local Anvil account first');
    const client = mode === 'wallet' && connectedWalletClient
      ? connectedWalletClient : walletClientFor(deployment, account);
    const addresses = { asset: deployment.asset, vault: deployment.vault, governance: deployment.governance };
    const abis = { asset: assetAbi, vault: vaultAbi, governance: governanceAbi };
    const hash = await client.writeContract({
      address: addresses[contract], abi: abis[contract], functionName, args,
    } as never);
    await publicClientFor(deployment).waitForTransactionReceipt({ hash });
    return hash;
  }

  function pushMock(type: string, txAmount: number, txShares = 0) {
    const hash = `0x${Array.from({ length: 64 }, (_, index) => ((index * 7 + mockSequence * 13 + Math.floor(Math.random() * 16)) % 16).toString(16)).join('')}`;
    setMockSequence((sequence) => sequence + 1);
    setMockTransactions((items) => [{ type, amount: txAmount, shares: txShares, hash, time: 'Just now' }, ...items].slice(0, 7));
    return hash;
  }

  function pushLocalReceipt(type: string, txAmount: number, txShares: number, hash: `0x${string}`) {
    setMockTransactions((items) => [{ type, amount: txAmount, shares: txShares, hash, time: 'Just now' }, ...items].slice(0, 7));
  }

  async function doFaucet() {
    if (local && deployment && account) {
      try {
        setBusy(true); await localWrite('asset', 'mint', [account, 2_500_000_000n]);
        await refreshLocal(deployment, account); notify('2,500 test USDC minted on local Anvil');
      } catch (error) { notify(`Token mint failed: ${messageOf(error)}`); } finally { setBusy(false); }
      return;
    }
    if (!connected) {
      setAccount(MOCK_ACCOUNT); setVault((current) => ({ ...current, wallet: 2500 }));
      notify('Demo wallet connected · 2,500 mock USDC added');
    } else {
      setVault((current) => ({ ...current, wallet: current.wallet + 2500 }));
      notify('2,500 mock USDC added to your wallet');
    }
  }

  async function doTransact(type: 'Deposit' | 'Withdraw') {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { notify('Enter an amount greater than zero'); return; }
    if (local && deployment && account) {
      try {
        setBusy(true);
        const units = parseUnits(amount, 6);
        if (type === 'Deposit') {
          if (units < 1_000_000n) throw new Error('Minimum deposit is 1 USDC');
          if (units > vault.walletRaw) throw new Error('Insufficient MockUSDC balance');
          const client = publicClientFor(deployment);
          const allowance = await client.readContract({ address: deployment.asset, abi: assetAbi, functionName: 'allowance', args: [account, deployment.vault] });
          if (allowance < units) await localWrite('asset', 'approve', [deployment.vault, units]);
          const before = vault.sharesRaw;
          const hash = await localWrite('vault', 'deposit', [units, account]);
          const next = await refreshLocal(deployment, account);
          pushLocalReceipt(type, value, human(next.sharesRaw - before, 9), hash);
        } else {
          if (value > position) throw new Error('Amount exceeds your available vault position');
          const before = vault.sharesRaw;
          const hash = await localWrite('vault', 'withdraw', [units, account, account]);
          const next = await refreshLocal(deployment, account);
          pushLocalReceipt(type, value, human(before - next.sharesRaw, 9), hash);
        }
        setAmount(''); notify(`${type} confirmed on local Anvil`); void refreshActivity();
      } catch (error) { notify(`${type} failed: ${messageOf(error)}`); } finally { setBusy(false); }
      return;
    }
    if (type === 'Deposit') {
      if (vault.paused) { notify('Vault deposits are paused'); return; }
      if (value < 1) { notify('Minimum deposit is 1 USDC'); return; }
      if (value > vault.wallet) { notify('Insufficient mock USDC balance'); return; }
      const shares = value / price;
      setVault((current) => ({ ...current, wallet: current.wallet - value, walletRaw: parseUnits(String(current.wallet - value), 6), assets: current.assets + value, strategy: current.strategy + value * 0.72, shares: current.shares + shares, totalShares: current.totalShares + shares, yield: current.yield + value * 0.00042 }));
      pushMock(type, value, shares);
    } else {
      const shares = value / price;
      if (value > position || shares > vault.shares) { notify('Amount exceeds your available vault position'); return; }
      setVault((current) => ({ ...current, wallet: current.wallet + value, walletRaw: parseUnits(String(current.wallet + value), 6), assets: Math.max(0, current.assets - value), shares: current.shares - shares, totalShares: current.totalShares - shares, yield: Math.max(0, current.yield * (1 - value / Math.max(total, 1))), strategy: Math.max(0, current.strategy - value * 0.72) }));
      pushMock(type, value, shares);
    }
    setAmount(''); notify(`${type} confirmed · Mock event indexed`);
  }

  async function doAllocate() {
    if (idle <= 0) { notify('No idle vault assets to allocate'); return; }
    if (local && deployment && account) {
      try { setBusy(true); const amount = Math.floor(idle * 0.72 * 1_000_000) / 1_000_000; const hash = await localWrite('governance', 'allocate', [parseUnits(amount.toFixed(6), 6)]); await refreshLocal(deployment, account); pushLocalReceipt('Allocate', amount, 0, hash); void refreshActivity(); notify('Assets allocated to the local strategy'); }
      catch (error) { notify(`Allocation failed: ${messageOf(error)}`); } finally { setBusy(false); }
    } else {
      const moved = idle * 0.72; setVault((current) => ({ ...current, strategy: current.strategy + moved })); pushMock('Allocate', moved); notify(`Allocated $${fmt(moved)} in the simulated strategy`);
    }
  }

  async function doHarvest() {
    if (total <= 0) { notify('Deposit mock USDC before simulating a harvest'); return; }
    const harvested = Math.max(0.000001, Math.floor(vault.assets * 0.0042 * 1_000_000) / 1_000_000);
    if (local && deployment && account) {
      try { setBusy(true); const hash = await localWrite('governance', 'harvest', [parseUnits(harvested.toFixed(6), 6)]); setVault((current) => ({ ...current, yield: current.yield + harvested })); await refreshLocal(deployment, account); pushLocalReceipt('Harvest', harvested, 0, hash); void refreshActivity(); notify(`Simulated harvest added $${fmt(harvested)}`); }
      catch (error) { notify(`Harvest failed: ${messageOf(error)}`); } finally { setBusy(false); }
    } else {
      setVault((current) => ({ ...current, yield: current.yield + harvested, strategy: current.strategy + harvested })); pushMock('Harvest', harvested); notify(`Simulated harvest added $${fmt(harvested)} · No real yield generated`);
    }
  }

  async function togglePause() {
    const paused = !vault.paused;
    if (local && deployment && account) {
      try { setBusy(true); const hash = await localWrite('governance', paused ? 'pause' : 'unpause', []); await refreshLocal(deployment, account); pushLocalReceipt(paused ? 'Pause' : 'Resume', 0, 0, hash); void refreshActivity(); notify(paused ? 'Deposits paused on local Anvil' : 'Deposits resumed on local Anvil'); }
      catch (error) { notify(`Governance action failed: ${messageOf(error)}`); } finally { setBusy(false); }
    } else { setVault((current) => ({ ...current, paused })); notify(paused ? 'Mock operator paused new deposits' : 'Mock operator resumed deposits'); }
  }

  async function showAudit(tx: Tx) {
    setModalOpen(true);
    setAuditDisplay(null);
    setAuditLoading(true);
    const source = `${tx.hash}|${tx.type}|${tx.amount.toFixed(2)}|${tx.shares.toFixed(6)}`;
    const localFingerprint = await sha256Hex(source);
    const indexedEvent = indexedEvents.find((event) => event.transactionHash.toLowerCase() === tx.hash.toLowerCase());
    if (indexedOnline && deployment?.apiUrl && indexedEvent) {
      try {
        const verification = await verifyIndexedEvent(deployment, indexedEvent);
        const matched = verification.checked && verification.matches;
        setAuditDisplay({
          title: matched ? 'Indexed fingerprint verified' : verification.checked ? 'Fingerprint mismatch' : 'Fingerprint not compared',
          details: matched
            ? 'The backend fingerprint matches the indexed event fields. This verifies the in-memory event record; the transaction hash remains the chain reference.'
            : verification.checked
              ? 'The backend fingerprint does not match the indexed event fields returned to the dashboard.'
              : 'The backend returned a fingerprint without comparing it to the submitted event data.',
          fingerprint: verification.calculatedFingerprint,
          transactionHash: verification.transactionHash,
          outcome: matched ? 'verified' : verification.checked ? 'mismatch' : 'unchecked',
        });
      } catch (error) {
        setAuditDisplay({
          title: 'Backend verification unavailable',
          details: `The browser could not verify this indexed event with the API (${messageOf(error)}). The displayed fingerprint is browser-calculated only.`,
          fingerprint: localFingerprint,
          transactionHash: tx.hash,
          outcome: 'unavailable',
        });
      }
    } else {
      setAuditDisplay({
        title: 'Local activity fingerprint',
        details: 'This SHA-256 fingerprint is calculated in the browser from the activity details shown here. It is not backend-verified or proof of chain inclusion.',
        fingerprint: localFingerprint,
        transactionHash: tx.hash,
        outcome: 'local',
      });
    }
    setAuditLoading(false);
  }

  const statusText = indexedOnline ? `API ${indexer!.state}` : local ? 'ANVIL RECEIPTS' : 'INDEXER SYNCED';
  const indexerStatusLabel = indexer?.state ?? (indexerError ? 'UNAVAILABLE' : 'CHECKING');
  const chainLabel = deployment ? `Anvil chain · ${deployment.chainId.toLocaleString('en-US')}` : 'Mock chain · 31,337';
  const networkLabel = local ? 'ANVIL · 31337' : deployment ? 'ANVIL READY' : 'LOCAL SIMULATION';
  const accountLabel = currentAccount ? short(currentAccount) : 'Connect wallet';
  const donutStyle = useMemo(() => ({ background: `conic-gradient(#25936f 0% ${allocation}%,#edf2ee ${allocation}% 100%)` }), [allocation]);

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="#overview" aria-label="NusaVault home"><span className="brand-mark">n</span><span>Nusa<span className="brand-light">Vault</span></span></a>
      <div className="network"><span className="pulse"/><span>{networkLabel}</span><span className="chevron">⌄</span></div>
      <div className="nav-label">WORKSPACE</div>
      <nav><a className="nav-item active" href="#overview"><span className="nav-icon">◫</span> Overview</a><a className="nav-item" href="#activity"><span className="nav-icon">↗</span> Activity</a><a className="nav-item" href="#strategy"><span className="nav-icon">◈</span> Strategy</a></nav>
      <div className="side-spacer"/><div className="help-card"><div className="help-icon">✳</div><strong>Built for clarity.</strong><p>A transparent view of your vault, from deposits to audit trail.</p><a href="/docs/arc42.md">Read architecture <span>↗</span></a></div>
      <div className="profile"><div className="avatar">NV</div><div><strong>Demo operator</strong><small>{local ? 'Local Anvil' : 'Local environment'}</small></div><span className="dots">•••</span></div>
    </aside>
    <main><header className="topbar"><div className="crumb">Workspace <span>/</span> <b>Overview</b></div><div className="top-actions"><span className="demo-pill" id="modePill"><i/> {local ? 'LOCAL ANVIL' : deployment ? 'ANVIL READY' : mode === 'wallet' ? 'WALLET CONNECTED' : 'DEMO MODE'}</span><button className="wallet-button" onClick={() => void connectDashboard()}>{connected ? <><span className="pulse inline-pulse"/> {accountLabel} <span>⌄</span></> : <>Connect {deployment && !previewMode ? 'local account' : 'wallet'} <span>↗</span></>}</button>{deployment && !previewMode && <button className="mini-button" onClick={() => { setPreviewMode(true); setMode('mock'); setAccount(null); setVault(EMPTY); setMockTransactions([]); }}>Use mock preview</button>}{deployment && !walletConnected && !local && <button className="mini-button" onClick={() => void connectBrowserWallet()}>Connect browser wallet</button>}</div></header>
      <div className="content" id="overview">
        <div className={`chain-banner ${deployment ? 'chain-banner-live' : ''}`}><span className="chain-banner-dot"/><div><strong>{deployment ? `LOCAL ANVIL ${local ? 'CONNECTED' : 'AVAILABLE'}` : 'MOCK PREVIEW'}</strong><span>{deployment ? `Chain ID ${deployment.chainId} · Local development network` : 'No blockchain connected · preview data is simulated'}</span></div></div>
        {showBackendStatus && <section className="backend-status-panel" aria-label="Backend and indexer status">
          <article className={`backend-status-card ${backendHealth?.status === 'UP' ? 'status-up' : backendHealthError ? 'status-down' : 'status-pending'}`}>
            <div className="section-kicker">BACKEND API</div><strong><i/>{backendHealth?.status ?? (backendHealthError ? 'UNAVAILABLE' : 'CHECKING')}</strong>
            <span>{backendHealth ? `${backendHealth.persistence} storage · batch ingestion ${backendHealth.batchIngestion.toLowerCase()} · checked ${new Date(backendHealth.checkedAt).toLocaleTimeString()}` : backendHealthError ? backendHealthError : 'Checking local API health…'}</span>
          </article>
          <article className={`backend-status-card ${['CONNECTED', 'SYNCING'].includes(indexerStatusLabel) ? 'status-up' : ['RETRYING', 'WAITING_FOR_DEPLOYMENT'].includes(indexerStatusLabel) ? 'status-pending' : indexerStatusLabel === 'UNAVAILABLE' ? 'status-down' : 'status-pending'}`}>
            <div className="section-kicker">ANVIL EVENT INDEXER</div><strong><i/>{indexerStatusLabel}</strong>
            <span>{indexer ? `${indexer.message} · block ${Math.max(0, indexer.lastIndexedBlock).toLocaleString('en-US')} of ${Math.max(0, indexer.chainHead).toLocaleString('en-US')} · ${indexer.consecutiveFailures} failures${indexer.lastSuccessfulPoll ? ` · last success ${new Date(indexer.lastSuccessfulPoll).toLocaleTimeString()}` : ''}` : indexerError || 'Waiting for indexer status…'}</span>
            {indexer?.nextRetryAt && <small>Next retry {new Date(indexer.nextRetryAt).toLocaleTimeString()}</small>}
          </article>
        </section>}
        <section className="page-heading"><div><div className="eyebrow">LOCAL DEVELOPMENT <span className="live"><i/> {local ? 'CONTRACTS CONNECTED' : 'LIVE SIMULATION'}</span></div><h1>Your vault, at a glance.</h1><p>A clear picture of your assets and how they’re working.</p></div><button className="button button-outline" onClick={() => void doFaucet()} disabled={busy}>＋ {local ? 'Mint test USDC' : 'Get mock USDC'}</button></section>
        {noticeVisible && <div className="notice"><span className="notice-icon">✳</span><div><strong>{local ? 'Local Anvil contracts connected' : deployment ? 'Local Anvil deployment available' : 'Simulation environment'}</strong><span>{local ? 'Transactions use Anvil’s unlocked development account. Test USDC and simulated harvests have no value outside this local node.' : deployment ? 'A local Anvil deployment is ready. Connect the local development account to use Solidity contracts, or stay in the in-memory preview.' : 'Balances, yield, wallet activity, and chain data are mock values held in memory. No real assets or external services are connected.'}</span></div><button className="notice-close" aria-label="Dismiss notice" onClick={() => setNoticeVisible(false)}>×</button></div>}
        <section className="metric-grid">
          <Metric title="TOTAL VALUE LOCKED" value={`$${fmt(total)}`} foot="Across all depositors" icon=""/>
          <Metric title="YOUR POSITION" value={`$${fmt(position)}`} foot={`${fmt(vault.shares)} nUSDC vault shares`} icon="◉"/>
          <Metric title="SHARE PRICE" value={`$${fmt(price, 4)}`} foot={`${total ? fmt(vault.yield / Math.max(vault.assets, 1) * 100) : '0.00'}% simulated strategy yield`} icon="↗"/>
          <article className="metric-card"><div className="metric-label">AVAILABLE BALANCE <span className="info" title="Mock USDC in your wallet">i</span></div><div className="metric-value">${fmt(vault.wallet)}</div><div className="metric-foot"><span>Mock USDC</span><button className="text-action" onClick={() => void doFaucet()}>Get tokens ↗</button></div><div className="coin-icon">$</div></article>
        </section>
        {indexedOnline && !previewMode && <section className="indexed-metrics">
          <div className="indexed-metrics-heading"><div><div className="section-kicker">BACKEND INDEXED METRICS</div><p>Event-derived flows from the local API; on-chain cards above remain the live contract balances.</p></div>{backendMetrics && <span>BLOCK {Math.max(0, backendMetrics.vault.lastIndexedBlock).toLocaleString('en-US')}</span>}</div>
          {backendMetrics ? <div className="metric-grid">
            <Metric title="TOTAL DEPOSITED" value={`$${fmt(human(BigInt(backendMetrics.vault.totalDepositedRaw), backendMetrics.vault.assetDecimals))}`} foot="Indexed deposit events" icon="↓"/>
            <Metric title="TOTAL WITHDRAWN" value={`$${fmt(human(BigInt(backendMetrics.vault.totalWithdrawnRaw), backendMetrics.vault.assetDecimals))}`} foot="Indexed withdrawal events" icon="↑"/>
            <Metric title="YOUR NET ASSET FLOW" value={backendMetrics.user ? `$${fmt(human(BigInt(backendMetrics.user.netAssetFlowRaw), backendMetrics.vault.assetDecimals))}` : 'Connect account'} foot={backendMetrics.user ? `${fmt(human(BigInt(backendMetrics.user.netShareFlowRaw), backendMetrics.vault.shareDecimals), 6)} nUSDC net shares · indexed events` : 'Wallet-specific event totals'} icon="◉"/>
            <Metric title="INDEXED EVENTS" value={backendMetrics.vault.eventCount.toLocaleString('en-US')} foot={backendMetrics.user ? `${backendMetrics.user.eventCount.toLocaleString('en-US')} for this wallet` : 'For this vault'} icon="↗"/>
          </div> : <div className="metrics-message">{metricsError ? `Backend metrics unavailable: ${metricsError}` : 'Loading backend metrics…'}</div>}
        </section>}
        <section className="main-grid">
          <article className="panel vault-panel"><div className="panel-head"><div><div className="section-kicker">YOUR VAULT</div><h2>Put your USDC to work.</h2></div><div className="token-badge"><span className="coin-small">$</span> USDC <span className="badge-caret">⌄</span></div></div>
            <div className="position-line"><span>Available to deposit</span><strong>{fmt(vault.wallet)} USDC</strong></div><div className="amount-box"><input type="number" min="0" step="0.01" placeholder="0.00" aria-label="Amount in USDC" value={amount} onChange={(event) => setAmount(event.target.value)}/><span>USDC</span><button onClick={() => setAmount(fmt(vault.wallet))}>MAX</button></div>
            <div className="amount-hint"><span>Minimum deposit: 1 USDC</span><span>≈ $<b>{fmt(Number(amount) || 0)}</b></span></div><div className="action-row"><button className="button button-primary" disabled={!connected || vault.paused || busy} onClick={() => void doTransact('Deposit')}>{vault.paused ? 'Deposits paused' : 'Deposit USDC'} <span>↗</span></button><button className="button button-secondary" disabled={!connected || position <= 0 || busy} onClick={() => void doTransact('Withdraw')}>Withdraw</button></div><div className="vault-foot"><span><i className="shield">✓</i> ERC-4626 vault shares</span><span><i className="lock">▣</i> Non-custodial design</span></div>
          </article>
          <article className="panel strategy-panel" id="strategy"><div className="panel-head"><div><div className="section-kicker">STRATEGY OVERVIEW <span className="sim-badge">SIMULATED</span></div><h2>Where assets are allocated</h2></div><div className="operator-controls"><button className="mini-button" title="Allocate idle vault assets" disabled={busy || idle <= 0 || !operator} onClick={() => void doAllocate()}>Allocate</button><button className="mini-button" title="Add a simulated yield harvest" disabled={busy || total <= 0 || !operator} onClick={() => void doHarvest()}>Harvest yield</button><button className={`icon-button ${vault.paused ? 'paused' : ''}`} title={vault.paused ? 'Resume deposits' : 'Pause deposits'} disabled={busy || !operator} onClick={() => void togglePause()}>{vault.paused ? '▶' : 'Ⅱ'}</button></div></div>
            <div className="strategy-visual"><div className="donut-wrap"><div className="donut" style={donutStyle}><div className="donut-inner"><strong>{allocation}%</strong><span>allocated</span></div></div></div><div className="strategy-legend"><div><i className="legend-dot green"/><span>Simulated strategy</span><strong>${fmt(vault.strategy)}</strong></div><div><i className="legend-dot gray"/><span>Available liquidity</span><strong>${fmt(Math.max(0, total - vault.strategy))}</strong></div></div></div>
            <div className="strategy-stats"><div><span>Strategy</span><strong>Steady Yield <span className="active-tag">ACTIVE</span></strong></div><div><span>Estimated APY <i className="info" title="Illustrative only; no real yield is generated">i</i></span><strong className="green-text">4.20%</strong></div><div><span>Assets deployed</span><strong>${fmt(vault.strategy)}</strong></div></div><div className="strategy-disclaimer">Yield is simulated for demonstration purposes only.</div>
          </article>
        </section>
        <section className="panel activity-panel" id="activity"><div className="panel-head activity-head"><div><div className="section-kicker">ON-CHAIN ACTIVITY <span className="indexed"><i/> {statusText}</span></div><h2>Recent transactions</h2></div><button className="view-all" onClick={() => notify(`${transactions.length} ${indexedOnline ? 'indexed Anvil events' : local ? 'local receipts' : 'mock events'} available`)}>View all <span>↗</span></button></div>
          <div className="table-wrap"><table><thead><tr><th>TYPE</th><th>AMOUNT</th><th>SHARES</th><th>TRANSACTION</th><th>TIME</th><th>STATUS</th></tr></thead><tbody>{transactions.length ? transactions.map((tx, index) => <ActivityRow key={`${tx.hash}-${index}`} tx={tx} indexed={tx.indexed === true} onAudit={() => void showAudit(tx)}/>) : <tr className="empty-row"><td colSpan={6}><span className="empty-icon">↗</span><strong>No transactions yet</strong><span>Your deposits and withdrawals will appear here.</span></td></tr>}</tbody></table></div>
          <div className="activity-bottom"><span>Showing <b>{transactions.length}</b> transactions <span className="muted">· {indexedOnline ? mockTransactions.some((transaction) => !indexedHashes.has(transaction.hash)) ? 'Backend events · recent receipts awaiting indexing' : 'Backend indexed Anvil events' : local ? indexerError ? 'Local receipts · API unavailable' : 'Local receipts · waiting for indexer' : 'Mock event indexer'}</span></span><span className="index-status"><i/> {indexedOnline ? `Indexed through block ${Math.max(0, indexer!.lastIndexedBlock).toLocaleString('en-US')}` : local ? 'Local chain connected' : 'All events indexed'}</span></div>
        </section>
        <footer><span>© 2026 NusaVault <i>·</i> A vault experience built for transparency.</span><span><a href="/docs/REQUIREMENT.md">Requirements</a><a href="/docs/arc42.md">Architecture</a><span className="footer-chain"><i/> {chainLabel}</span></span></footer>
      </div>
    </main>
    {toastText && <div className="toast show" role="status">{toastText}</div>}
    {modalOpen && <div className="modal-backdrop open" onClick={() => setModalOpen(false)}><div className="modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setModalOpen(false)}>×</button><div className={`modal-check ${auditDisplay && ['mismatch', 'unchecked', 'unavailable'].includes(auditDisplay.outcome) ? 'audit-warning' : ''}`}>{auditLoading ? '…' : auditDisplay?.outcome === 'verified' || auditDisplay?.outcome === 'local' ? '✓' : '!'}</div><div className="section-kicker">AUDIT FINGERPRINT</div><h2>{auditLoading ? 'Verifying indexed event…' : auditDisplay?.title ?? 'Activity fingerprint'}</h2><p>{auditLoading ? 'Checking the canonical event fingerprint with the local backend.' : auditDisplay?.details}</p>{auditDisplay && <><small className="audit-transaction">Transaction {short(auditDisplay.transactionHash)}</small><code>sha256: {auditDisplay.fingerprint}</code></>}<button className="button button-primary" onClick={() => setModalOpen(false)}>Done</button></div></div>}
  </div>;
}

function Metric({ title, value, foot, icon }: { title: string; value: string; foot: string; icon: string }) {
  return <article className="metric-card"><div className="metric-label">{title} <span className="info" title="Illustrative dashboard metric">i</span></div><div className="metric-value">{value}</div><div className="metric-foot"><span className="green-text">{foot}</span></div>{icon ? <div className="metric-symbol">{icon}</div> : <div className="sparkline"><svg viewBox="0 0 120 36" preserveAspectRatio="none"><path d="M0 29 C12 27 13 18 26 22 S42 28 53 16 S70 19 77 12 S91 18 103 7 S112 10 120 3"/></svg></div>}</article>;
}

function ActivityRow({ tx, indexed, onAudit }: { tx: Tx; indexed: boolean; onAudit: () => void }) {
  const isControl = tx.type === 'Pause' || tx.type === 'Resume';
  const icon = tx.type === 'Deposit' ? '↓' : tx.type === 'Harvest' ? '✳' : tx.type === 'Allocate' ? '⇢' : tx.type === 'Pause' ? 'Ⅱ' : tx.type === 'Resume' ? '▶' : '↑';
  return <tr><td><div className="tx-type"><span className={`tx-icon ${tx.type.toLowerCase()}`}>{icon}</span>{tx.type}</div></td><td>{isControl ? '—' : `${fmt(tx.amount)} USDC`}</td><td>{isControl ? '—' : `${fmt(tx.shares)} nUSDC`}</td><td><button className="tx-hash" onClick={onAudit}>{short(tx.hash)}</button></td><td>{tx.time}</td><td><span className="tx-status">✓ {indexed ? 'Indexed' : 'Confirmed'}</span></td></tr>;
}

function toTransaction(event: IndexedEvent): Tx {
  const type = ({ DEPOSIT: 'Deposit', WITHDRAW: 'Withdraw', ALLOCATE: 'Allocate', HARVEST: 'Harvest', PAUSE: 'Pause', UNPAUSE: 'Resume' } as Record<string, string>)[event.type] ?? event.type;
  return { type, amount: Number(event.assetAmount) / 1_000_000, shares: Number(event.shareAmount) / 1_000_000_000, hash: event.transactionHash, time: new Date(event.timestamp).toLocaleString(), indexed: true };
}

function messageOf(error: unknown) { return error instanceof Error ? error.message : String(error); }

async function sha256Hex(source: string) {
  if (window.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  return `simulated-${btoa(source).replace(/=/g, '').slice(0, 42)}`;
}
