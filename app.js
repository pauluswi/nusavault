(() => {
  const MOCK_CHAIN_ID = 31337;
  const MOCK_ASSET_DECIMALS = 6;
  const SELECTOR = {
    allowance: '0xdd62ed3e',
    allocate: '0x90ca796b',
    approve: '0x095ea7b3',
    balanceOf: '0x70a08231',
    convertToAssets: '0x07a2d13a',
    decimals: '0x313ce567',
    deposit: '0x6e553f65',
    harvest: '0xddc63262',
    mint: '0x40c10f19',
    pause: '0x8456cb59',
    paused: '0x5c975abb',
    redeem: '0xba087652',
    strategy: '0xa8c62e76',
    totalAssets: '0x01e1d114',
    totalSupply: '0x18160ddd',
    unpause: '0x3f4ba83a',
    withdraw: '0xb460af94'
  };
  const state = {
    connected: false,
    mode: 'mock',
    account: null,
    wallet: 0,
    walletRaw: 0n,
    shares: 0,
    sharesRaw: 0n,
    totalShares: 0,
    assets: 0,
    strategy: 0,
    yield: 0,
    paused: false,
    txs: [],
    seq: 1,
    localDeployment: null,
    indexedEvents: [],
    indexerState: null,
    indexerCheckpoint: -1,
    indexerError: null,
    rpcId: 0
  };
  const $ = (id) => document.getElementById(id);
  const fmt = (value, digits = 2) => new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value);
  const short = (value) => `${value.slice(0, 7)}…${value.slice(-5)}`;
  const toHuman = (raw, decimals) => Number(raw) / (10 ** decimals);
  const padWord = (value) => value.replace(/^0x/, '').toLowerCase().padStart(64, '0');

  function render() {
    const local = state.mode === 'local';
    const total = state.assets + state.yield;
    const price = state.totalShares ? total / state.totalShares : 1;
    const position = state.shares * price;
    $('tvl').textContent = `$${fmt(total)}`;
    $('position').textContent = `$${fmt(position)}`;
    $('shares').textContent = `${fmt(state.shares)} nUSDC`;
    $('sharePrice').textContent = `$${fmt(price, 4)}`;
    $('yieldPct').textContent = `${total ? fmt(state.yield / Math.max(state.assets, 1) * 100) : '0.00'}%`;
    $('walletBalance').textContent = `$${fmt(state.wallet)}`;
    $('available').textContent = `${fmt(state.wallet)} USDC`;
    $('deployedValue').textContent = `$${fmt(state.strategy)}`;
    $('strategyValue').textContent = `$${fmt(state.strategy)}`;
    $('liquidValue').textContent = `$${fmt(Math.max(0, total - state.strategy))}`;
    $('strategyAllocation').textContent = `${total ? Math.round(state.strategy / total * 100) : 0}%`;

    const allocation = total ? Math.min(99, Math.round(state.strategy / total * 100)) : 72;
    document.querySelector('.donut').style.background =
      `conic-gradient(#25936f 0% ${allocation}%,#edf2ee ${allocation}% 100%)`;
    $('networkLabel').textContent = local ? 'ANVIL · 31337' :
      (state.localDeployment ? 'ANVIL READY' : 'LOCAL SIMULATION');
    $('chainBanner').classList.toggle('chain-banner-live', Boolean(state.localDeployment));
    $('chainBannerTitle').textContent = state.localDeployment
      ? `LOCAL ANVIL ${local ? 'CONNECTED' : 'AVAILABLE'}`
      : 'MOCK PREVIEW';
    $('chainBannerDetail').textContent = state.localDeployment
      ? `Chain ID ${state.localDeployment.chainId} · Local development network`
      : 'No blockchain connected · preview data is simulated';
    $('modePill').innerHTML = `<i></i> ${local ? 'LOCAL ANVIL' : state.localDeployment ? 'ANVIL READY' : 'DEMO MODE'}`;
    $('modeDetail').innerHTML = `<i></i> ${local ? 'CONTRACTS CONNECTED' : 'LIVE SIMULATION'}`;
    $('noticeTitle').textContent = local ? 'Local Anvil contracts connected' :
      (state.localDeployment ? 'Local Anvil deployment available' : 'Simulation environment');
    $('noticeText').textContent = local
      ? 'Transactions use an unlocked Anvil development account on your local chain. Test USDC and simulated harvests have no value outside this local node.'
      : state.localDeployment
        ? 'A local Anvil deployment is ready. Connect the local development account to use Solidity contracts, or stay in the in-memory preview.'
        : 'Balances, yield, wallet activity, and chain data are mock values held in memory. No real assets or external services are connected.';

    const account = local ? state.account : '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
    $('walletButton').innerHTML = state.connected
      ? `<span class="pulse" style="display:inline-block;margin:0 8px 0 0"></span> ${short(account)} <span>⌄</span>`
      : `Connect ${state.localDeployment ? 'local account' : 'wallet'} <span>↗</span>`;
    $('faucetButton').textContent = `＋ ${local ? 'Mint test USDC' : 'Get mock USDC'}`;
    $('balanceFaucet').textContent = local ? 'Mint test tokens ↗' : 'Get tokens ↗';
    $('depositButton').disabled = !state.connected || state.paused;
    $('depositButton').style.opacity = (!state.connected || state.paused) ? '.58' : '1';
    $('depositButton').title = state.paused ? 'Vault deposits are paused' :
      (!state.connected ? 'Connect a wallet first' : 'Deposit mock USDC');
    $('depositButton').innerHTML = state.paused ? 'Deposits paused' : 'Deposit USDC <span>↗</span>';
    $('withdrawButton').disabled = !state.connected || position <= 0;
    $('withdrawButton').style.opacity = (!state.connected || position <= 0) ? '.58' : '1';
    $('pauseButton').textContent = state.paused ? '▶' : 'Ⅱ';
    $('pauseButton').title = state.paused ? 'Resume deposits' : 'Pause deposits';
    $('pauseButton').classList.toggle('paused', state.paused);
    const operator = !local || (state.connected && state.account.toLowerCase() === state.localDeployment.deployer.toLowerCase());
    const idle = Math.max(0, total - state.strategy);
    $('allocateButton').disabled = idle <= 0 || (local && !operator);
    $('allocateButton').style.opacity = $('allocateButton').disabled ? '.5' : '1';
    $('pauseButton').disabled = !operator;
    $('harvestButton').disabled = state.assets <= 0 || (local && !operator);
    $('harvestButton').style.opacity = $('harvestButton').disabled ? '.5' : '1';

    const indexerOnline = Boolean(state.localDeployment && state.indexerState &&
      ['CONNECTED', 'SYNCING', 'RETRYING'].includes(state.indexerState));
    const activityItems = indexerOnline ? state.indexedEvents : state.txs;
    const statusLabel = indexerOnline ? `API ${state.indexerState}` :
      local ? 'ANVIL RECEIPTS' : 'INDEXER SYNCED';
    $('indexStatus').innerHTML = `<i></i> ${statusLabel}`;
    $('activitySource').textContent = indexerOnline ? '· Backend indexed Anvil events' :
      local ? '· Local receipts · API unavailable' : '· Mock event indexer';
    $('activityHealth').innerHTML = `<i></i> ${indexerOnline
      ? `Indexed through block ${Math.max(0, state.indexerCheckpoint).toLocaleString('en-US')}`
      : local ? 'Local chain connected' : 'All events indexed'}`;
    const displayedChain = state.localDeployment
      ? `Anvil chain · ${Number(state.localDeployment.chainId).toLocaleString('en-US')}`
      : `Mock chain · ${MOCK_CHAIN_ID.toLocaleString('en-US')}`;
    $('chainFooter').innerHTML = `<i></i> ${displayedChain}`;
    $('txCount').textContent = activityItems.length;
    $('transactions').innerHTML = activityItems.length
      ? activityItems.map((tx) => renderActivityRow(tx, indexerOnline)).join('')
      : '<tr class="empty-row"><td colspan="6"><span class="empty-icon">↗</span><strong>No transactions yet</strong><span>Your deposits and withdrawals will appear here.</span></td></tr>';
    document.querySelectorAll('[data-audit]').forEach((el) => el.addEventListener('click', (event) => {
      event.preventDefault();
      openAudit(el.dataset.audit);
    }));
  }

  function renderActivityRow(tx, indexed) {
    const type = tx.type;
    const iconClass = type === 'Withdraw' ? 'withdraw' :
      type === 'Harvest' ? 'harvest' : type === 'Allocate' ? 'allocate' : '';
    const icon = type === 'Deposit' ? '↓' : type === 'Harvest' ? '✳' :
      type === 'Allocate' ? '⇢' : type === 'Pause' ? 'Ⅱ' : type === 'Resume' ? '▶' : '↑';
    const amount = indexed ? Number(BigInt(tx.assetAmount || '0')) / 1_000_000 : tx.amount;
    const shares = indexed ? Number(BigInt(tx.shareAmount || '0')) / 1_000_000_000 : tx.shares;
    const amountLabel = ['Pause', 'Resume'].includes(type) ? '—' : `${fmt(amount)} USDC`;
    const sharesLabel = ['Pause', 'Resume'].includes(type) ? '—' : `${fmt(shares)} nUSDC`;
    const time = indexed ? new Date(tx.timestamp).toLocaleString() : tx.time;
    const hash = tx.transactionHash || tx.hash;
    const status = indexed ? '✓ Indexed' : '✓ Confirmed';
    return `<tr><td><div class="tx-type"><span class="tx-icon ${iconClass}">${icon}</span>${type}</div></td><td>${amountLabel}</td><td>${sharesLabel}</td><td><a class="tx-hash" href="#audit" data-audit="${hash}">${short(hash)}</a></td><td>${time}</td><td><span class="tx-status">${status}</span></td></tr>`;
  }

  let toastTimer;
  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  async function rpcRequest(method, params = []) {
    if (!state.localDeployment) throw new Error('No local Anvil deployment is loaded');
    const response = await fetch(state.localDeployment.rpcUrl, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', id: ++state.rpcId, method, params})
    });
    if (!response.ok) throw new Error(`Anvil RPC returned HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || 'Anvil RPC request failed');
    return payload.result;
  }

  async function contractRead(address, selector, args = '') {
    return rpcRequest('eth_call', [{to: address, data: selector + args}, 'latest']);
  }

  async function contractUint(address, selector, args = '') {
    return BigInt(await contractRead(address, selector, args));
  }

  async function deploymentIsLive(config) {
    try {
      if (Number(config.chainId) !== MOCK_CHAIN_ID) return false;
      const rpc = new URL(config.rpcUrl);
      if (!['127.0.0.1', 'localhost', '::1'].includes(rpc.hostname)) return false;
      const chainId = await rpcRequestFor(config, 'eth_chainId');
      if (BigInt(chainId) !== BigInt(MOCK_CHAIN_ID)) return false;
      for (const address of [config.asset, config.vault, config.governance, config.strategy]) {
        const code = await rpcRequestFor(config, 'eth_getCode', [address, 'latest']);
        if (!code || code === '0x') return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  async function rpcRequestFor(config, method, params = []) {
    const response = await fetch(config.rpcUrl, {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({jsonrpc: '2.0', id: ++state.rpcId, method, params})
    });
    if (!response.ok) throw new Error(`Anvil RPC returned HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error.message || 'Anvil RPC request failed');
    return payload.result;
  }

  async function loadDeployment() {
    try {
      const response = await fetch('/contracts/deployments/anvil.json', {cache: 'no-store'});
      if (!response.ok) return;
      const config = await response.json();
      if (!config.asset || !config.vault || !config.governance || !config.strategy) return;
      if (await deploymentIsLive(config)) {
        state.localDeployment = config;
        await refreshIndexedEvents();
      }
    } catch {
      // Missing deployment file means the no-setup in-memory preview remains active.
    }
    render();
  }

  async function refreshIndexedEvents() {
    const deployment = state.localDeployment;
    if (!deployment?.apiUrl) return;
    try {
      const base = new URL(deployment.apiUrl);
      if (!['127.0.0.1', 'localhost', '::1'].includes(base.hostname)) throw new Error('API must use loopback');
      const statusResponse = await fetch(new URL('/api/v1/indexer/status', base), {cache: 'no-store'});
      if (!statusResponse.ok) throw new Error(`Indexer status returned HTTP ${statusResponse.status}`);
      const status = await statusResponse.json();
      if (Number(status.chainId) !== Number(deployment.chainId) ||
          !['CONNECTED', 'SYNCING', 'RETRYING'].includes(status.state)) {
        state.indexerState = status.state || 'WAITING';
        state.indexerCheckpoint = Number(status.lastIndexedBlock ?? -1);
        state.indexedEvents = [];
        state.indexerError = null;
        return;
      }
      const params = new URLSearchParams({
        chainId: String(deployment.chainId), vaultAddress: deployment.vault, page: '0', size: '50'
      });
      const eventsResponse = await fetch(new URL(`/api/v1/transactions?${params}`, base), {cache: 'no-store'});
      if (!eventsResponse.ok) throw new Error(`Transactions returned HTTP ${eventsResponse.status}`);
      const page = await eventsResponse.json();
      state.indexedEvents = (page.items || []).map((event) => ({
        ...event,
        type: ({WITHDRAW: 'Withdraw', DEPOSIT: 'Deposit', ALLOCATE: 'Allocate',
          HARVEST: 'Harvest', PAUSE: 'Pause', UNPAUSE: 'Resume'})[event.type] || event.type,
        time: new Date(event.timestamp).toLocaleString()
      }));
      state.indexerState = status.state;
      state.indexerCheckpoint = Number(status.lastIndexedBlock ?? -1);
      state.indexerError = null;
    } catch (error) {
      state.indexerState = null;
      state.indexerCheckpoint = -1;
      state.indexedEvents = [];
      state.indexerError = error.message;
    } finally {
      render();
    }
  }

  async function connect() {
    if (state.mode === 'local') {
      state.connected = false;
      state.mode = 'mock';
      state.account = null;
      state.wallet = 0;
      state.walletRaw = 0n;
      state.shares = 0;
      state.sharesRaw = 0n;
      state.totalShares = 0;
      state.assets = 0;
      state.strategy = 0;
      state.yield = 0;
      state.paused = false;
      state.txs = [];
      render();
      toast('Disconnected from local Anvil');
      return;
    }
    if (state.localDeployment) {
      try {
        const accounts = await rpcRequest('eth_accounts');
        if (!accounts.length) throw new Error('Anvil returned no unlocked development account');
        state.account = accounts[0];
        state.connected = true;
        state.mode = 'local';
        state.yield = 0;
        await refreshLocalState();
        toast(`Connected to local Anvil account ${short(state.account)}`);
      } catch (error) {
        toast(`Could not connect to Anvil: ${error.message}`);
      }
      render();
      return;
    }
    state.connected = !state.connected;
    state.mode = 'mock';
    render();
    toast(state.connected ? 'Demo wallet connected · Mock chain 31,337' : 'Demo wallet disconnected');
  }

  async function refreshLocalState() {
    const deployment = state.localDeployment;
    const accountArg = padWord(state.account);
    const [balance, shares, totalAssets, totalSupply, shareDecimals, paused, strategyBalance] = await Promise.all([
      contractUint(deployment.asset, SELECTOR.balanceOf, accountArg),
      contractUint(deployment.vault, SELECTOR.balanceOf, accountArg),
      contractUint(deployment.vault, SELECTOR.totalAssets),
      contractUint(deployment.vault, SELECTOR.totalSupply),
      contractUint(deployment.vault, SELECTOR.decimals),
      contractUint(deployment.vault, SELECTOR.paused),
      contractUint(deployment.strategy, SELECTOR.totalAssets)
    ]);
    const assets = toHuman(totalAssets, MOCK_ASSET_DECIMALS);
    state.walletRaw = balance;
    state.wallet = toHuman(balance, MOCK_ASSET_DECIMALS);
    state.sharesRaw = shares;
    state.shares = toHuman(shares, Number(shareDecimals));
    state.totalShares = toHuman(totalSupply, Number(shareDecimals));
    state.yield = Math.min(state.yield, assets);
    state.assets = Math.max(0, assets - state.yield);
    state.strategy = toHuman(strategyBalance, MOCK_ASSET_DECIMALS);
    state.paused = paused !== 0n;
    render();
  }

  function pushTransaction(type, amount, shares, hash) {
    state.txs.unshift({type, amount, shares, hash, time: 'Just now'});
    if (state.txs.length > 7) state.txs.pop();
  }

  async function sendLocalTransaction(to, data) {
    const hash = await rpcRequest('eth_sendTransaction', [{from: state.account, to, data}]);
    for (let attempt = 0; attempt < 40; attempt++) {
      const receipt = await rpcRequest('eth_getTransactionReceipt', [hash]);
      if (receipt) {
        if (BigInt(receipt.status) !== 1n) throw new Error(`Transaction reverted: ${hash}`);
        return hash;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(`Timed out waiting for local transaction ${hash}`);
  }

  function amountToUnits(value) {
    const text = String(value).trim();
    if (!/^\d+(\.\d{0,6})?$/.test(text)) throw new Error('Enter an amount with up to 6 decimal places');
    const [whole, fraction = ''] = text.split('.');
    return BigInt(whole) * 1_000_000n + BigInt((fraction + '000000').slice(0, 6));
  }

  async function localFaucet() {
    const amount = 2_500_000_000n;
    const data = SELECTOR.mint + padWord(state.account) + amount.toString(16).padStart(64, '0');
    await sendLocalTransaction(state.localDeployment.asset, data);
    await refreshLocalState();
    toast('2,500 mock USDC minted on local Anvil');
  }

  async function faucet() {
    if (state.mode === 'local') {
      try {
        await localFaucet();
      } catch (error) {
        toast(`Mock token mint failed: ${error.message}`);
      }
      return;
    }
    if (!state.connected) {
      state.connected = true;
      state.wallet = 2500;
      toast('Demo wallet connected · 2,500 mock USDC added');
    } else {
      state.wallet += 2500;
      toast('2,500 mock USDC added to your wallet');
    }
    render();
  }

  async function harvest() {
    if (state.assets <= 0) {
      toast('Deposit mock USDC before simulating a harvest');
      return;
    }
    if (state.mode === 'local') {
      try {
        const amount = BigInt(Math.max(1, Math.floor(state.assets * 0.0042 * 1_000_000)));
        const data = SELECTOR.harvest + amount.toString(16).padStart(64, '0');
        const hash = await sendLocalTransaction(state.localDeployment.governance, data);
        const harvested = toHuman(amount, MOCK_ASSET_DECIMALS);
        state.yield += harvested;
        await refreshLocalState();
        pushTransaction('Harvest', harvested, 0, hash);
        render();
        toast(`Simulated harvest added $${fmt(harvested)} · local MockUSDC only`);
      } catch (error) {
        toast(`Harvest failed: ${error.message}`);
      }
      return;
    }
    const amount = state.assets * 0.0042;
    state.yield += amount;
    state.strategy += amount;
    const hash = `0x${Array.from({length: 64}, (_, i) => ((i * 11 + state.seq * 17 + Math.floor(Math.random() * 16)) % 16).toString(16)).join('')}`;
    state.seq++;
    pushTransaction('Harvest', amount, 0, hash);
    render();
    toast(`Simulated harvest added $${fmt(amount)} · No real yield generated`);
  }

  async function allocate() {
    const idle = Math.max(0, state.assets + state.yield - state.strategy);
    if (idle <= 0) {
      toast('No idle vault assets to allocate');
      return;
    }
    if (state.mode === 'local') {
      try {
        const amount = BigInt(Math.floor(idle * 0.72 * 1_000_000));
        if (amount <= 0n) throw new Error('Allocation amount rounds to zero');
        const hash = await sendLocalTransaction(
          state.localDeployment.governance,
          SELECTOR.allocate + amount.toString(16).padStart(64, '0')
        );
        await refreshLocalState();
        pushTransaction('Allocate', toHuman(amount, MOCK_ASSET_DECIMALS), 0, hash);
        render();
        toast(`Allocated $${fmt(toHuman(amount, MOCK_ASSET_DECIMALS))} to the local strategy`);
      } catch (error) {
        toast(`Allocation failed: ${error.message}`);
      }
      return;
    }
    const amount = idle * 0.72;
    state.strategy += amount;
    const hash = `0x${Array.from({length: 64}, (_, i) => ((i * 5 + state.seq * 19 + Math.floor(Math.random() * 16)) % 16).toString(16)).join('')}`;
    state.seq++;
    pushTransaction('Allocate', amount, 0, hash);
    render();
    toast(`Allocated $${fmt(amount)} in the simulated strategy`);
  }

  async function localTransact(type, amount) {
    const amountRaw = amountToUnits($('amountInput').value);
    if (amountRaw <= 0n) throw new Error('Enter an amount greater than zero');
    if (type === 'Deposit') {
      if (amountRaw < 1_000_000n) throw new Error('Minimum deposit is 1 USDC');
      if (amountRaw > state.walletRaw) throw new Error('Insufficient MockUSDC balance');
      const allowance = await contractUint(
        state.localDeployment.asset,
        SELECTOR.allowance,
        padWord(state.account) + padWord(state.localDeployment.vault)
      );
      if (allowance < amountRaw) {
        const approval = SELECTOR.approve + padWord(state.localDeployment.vault) + amountRaw.toString(16).padStart(64, '0');
        await sendLocalTransaction(state.localDeployment.asset, approval);
      }
      const data = SELECTOR.deposit + amountRaw.toString(16).padStart(64, '0') + padWord(state.account);
      const beforeShares = state.sharesRaw;
      const hash = await sendLocalTransaction(state.localDeployment.vault, data);
      await refreshLocalState();
      const mintedShares = state.sharesRaw - beforeShares;
      pushTransaction(type, amount, toHuman(mintedShares, 9), hash);
    } else {
      if (amount > state.shares * (state.totalShares ? (state.assets + state.yield) / state.totalShares : 1)) {
        throw new Error('Amount exceeds your available vault position');
      }
      const data = SELECTOR.withdraw + amountRaw.toString(16).padStart(64, '0') +
        padWord(state.account) + padWord(state.account);
      const beforeShares = state.sharesRaw;
      const hash = await sendLocalTransaction(state.localDeployment.vault, data);
      await refreshLocalState();
      const burnedShares = beforeShares - state.sharesRaw;
      pushTransaction(type, amount, toHuman(burnedShares, 9), hash);
    }
    $('amountInput').value = '';
    $('amountUsd').textContent = '0.00';
    render();
    toast(`${type} confirmed on local Anvil`);
  }

  async function transact(type) {
    if (!state.connected) {
      toast('Connect the demo wallet to continue');
      return;
    }
    const amount = Number($('amountInput').value);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast('Enter an amount greater than zero');
      return;
    }
    if (state.mode === 'local') {
      try {
        await localTransact(type, amount);
      } catch (error) {
        toast(`${type} failed: ${error.message}`);
      }
      return;
    }

    let shareChange = 0;
    if (type === 'Deposit') {
      if (state.paused) {
        toast('Vault deposits are paused');
        return;
      }
      if (amount < 1) {
        toast('Minimum deposit is 1 USDC');
        return;
      }
      if (amount > state.wallet) {
        toast('Insufficient mock USDC balance');
        return;
      }
      const minted = amount / (state.totalShares ? (state.assets + state.yield) / state.totalShares : 1);
      shareChange = minted;
      state.wallet -= amount;
      state.assets += amount;
      state.strategy += amount * 0.72;
      state.totalShares += minted;
      state.shares += minted;
      state.yield += amount * 0.00042;
    } else {
      const total = state.assets + state.yield;
      const amountOut = amount;
      if (amountOut > total) {
        toast('Amount exceeds your available vault position');
        return;
      }
      const burned = amountOut / (state.totalShares ? total / state.totalShares : 1);
      if (burned > state.shares) {
        toast('Insufficient vault shares');
        return;
      }
      shareChange = burned;
      state.shares -= burned;
      state.totalShares -= burned;
      state.assets = Math.max(0, state.assets - amountOut);
      state.yield = Math.max(0, state.yield * (1 - amountOut / Math.max(total, 1)));
      state.strategy = Math.max(0, state.strategy - amountOut * 0.72);
      state.wallet += amountOut;
    }
    const hash = `0x${Array.from({length: 64}, (_, i) => ((i * 7 + state.seq * 13 + Math.floor(Math.random() * 16)) % 16).toString(16)).join('')}`;
    state.seq++;
    pushTransaction(type, amount, shareChange, hash);
    $('amountInput').value = '';
    $('amountUsd').textContent = '0.00';
    render();
    toast(`${type} confirmed · Mock event indexed`);
  }

  async function togglePause() {
    if (state.mode === 'local') {
      try {
        const wasPaused = state.paused;
        await sendLocalTransaction(
          state.localDeployment.governance,
          wasPaused ? SELECTOR.unpause : SELECTOR.pause
        );
        await refreshLocalState();
        toast(wasPaused ? 'Deposits resumed on local Anvil' : 'Deposits paused on local Anvil');
      } catch (error) {
        toast(`Governance action failed: ${error.message}`);
      }
      return;
    }
    state.paused = !state.paused;
    render();
    toast(state.paused ? 'Mock operator paused new deposits' : 'Mock operator resumed deposits');
  }

  async function openAudit(hash) {
    const indexed = state.indexedEvents.find((item) => item.transactionHash === hash);
    const tx = indexed || state.txs.find((item) => item.hash === hash);
    if (!tx) return;
    const amount = indexed ? Number(BigInt(tx.assetAmount || '0')) / 1_000_000 : tx.amount;
    const shares = indexed ? Number(BigInt(tx.shareAmount || '0')) / 1_000_000_000 : tx.shares;
    const source = `${hash}|${tx.type}|${amount.toFixed(2)}|${shares.toFixed(6)}`;
    let digest;
    if (window.crypto?.subtle) {
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
      digest = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
    } else {
      digest = `simulated-${btoa(source).replace(/=/g, '').slice(0, 42)}`;
    }
    $('auditHash').textContent = `sha256: ${digest}`;
    $('modal').classList.add('open');
  }

  $('walletButton').addEventListener('click', connect);
  $('faucetButton').addEventListener('click', faucet);
  $('balanceFaucet').addEventListener('click', faucet);
  $('pauseButton').addEventListener('click', togglePause);
  $('harvestButton').addEventListener('click', harvest);
  $('allocateButton').addEventListener('click', allocate);
  $('depositButton').addEventListener('click', () => transact('Deposit'));
  $('withdrawButton').addEventListener('click', () => transact('Withdraw'));
  $('maxButton').addEventListener('click', () => {
    $('amountInput').value = fmt(state.wallet);
    $('amountUsd').textContent = fmt(state.wallet);
  });
  $('amountInput').addEventListener('input', () => {
    $('amountUsd').textContent = fmt(Number($('amountInput').value) || 0);
  });
  document.querySelector('.notice-close').addEventListener('click', () => document.querySelector('.notice').remove());
  $('modalClose').addEventListener('click', () => $('modal').classList.remove('open'));
  $('modalDone').addEventListener('click', () => $('modal').classList.remove('open'));
  $('modal').addEventListener('click', (event) => {
    if (event.target === $('modal')) $('modal').classList.remove('open');
  });
  $('viewAll').addEventListener('click', () => {
    const count = state.indexerState && ['CONNECTED', 'SYNCING', 'RETRYING'].includes(state.indexerState)
      ? state.indexedEvents.length : state.txs.length;
    const source = state.indexerState && ['CONNECTED', 'SYNCING', 'RETRYING'].includes(state.indexerState)
      ? 'indexed Anvil event' : state.mode === 'local' ? 'local receipt' : 'mock event';
    toast(`${count} ${source}${count === 1 ? '' : 's'} available`);
  });

  render();
  loadDeployment();
  setInterval(refreshIndexedEvents, 2000);
})();
