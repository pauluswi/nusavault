(() => {
  const state = {connected:false, wallet:0, shares:0, assets:0, strategy:0, yield:0, paused:false, txs:[], seq:1};
  const $ = (id) => document.getElementById(id);
  const fmt = (value, digits=2) => new Intl.NumberFormat('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(value);
  const short = (value) => `${value.slice(0,7)}…${value.slice(-5)}`;
  function render(){
    const total = state.assets + state.yield;
    const price = state.shares ? total/state.shares : 1;
    const position = state.shares * price;
    $('tvl').textContent = `$${fmt(total)}`;
    $('position').textContent = `$${fmt(position)}`;
    $('shares').textContent = `${fmt(state.shares)} nUSDC`;
    $('sharePrice').textContent = `$${fmt(price,4)}`;
    $('yieldPct').textContent = `${total ? fmt(state.yield / Math.max(state.assets,1) * 100) : '0.00'}%`;
    $('walletBalance').textContent = `$${fmt(state.wallet)}`;
    $('available').textContent = `${fmt(state.wallet)} USDC`;
    $('deployedValue').textContent = `$${fmt(state.strategy)}`;
    $('strategyValue').textContent = `$${fmt(state.strategy)}`;
    $('liquidValue').textContent = `$${fmt(Math.max(0,total-state.strategy))}`;
    $('strategyAllocation').textContent = `${total ? Math.round(state.strategy/total*100) : 0}%`;
    $('pauseButton').textContent = state.paused ? '▶' : 'Ⅱ';
    $('pauseButton').title = state.paused ? 'Resume deposits' : 'Pause deposits';
    $('pauseButton').classList.toggle('paused', state.paused);
    $('harvestButton').disabled = state.assets <= 0;
    $('harvestButton').style.opacity = state.assets <= 0 ? '.5' : '1';
    const allocation = total ? Math.min(99,Math.round(state.strategy/total*100)) : 72;
    document.querySelector('.donut').style.background = `conic-gradient(#25936f 0% ${allocation}%,#edf2ee ${allocation}% 100%)`;
    $('walletButton').innerHTML = state.connected ? `<span class="pulse" style="display:inline-block;margin:0 8px 0 0"></span> ${short('0x71C7656EC7ab88b098defB751B7401B5f6d8976F')} <span>⌄</span>` : 'Connect wallet <span>↗</span>';
    $('depositButton').disabled = !state.connected || state.paused;
    $('depositButton').style.opacity = (!state.connected || state.paused) ? '.58' : '1';
    $('depositButton').title = state.paused ? 'Vault deposits are paused' : (!state.connected ? 'Connect the demo wallet first' : 'Deposit mock USDC');
    $('depositButton').innerHTML = state.paused ? 'Deposits paused' : 'Deposit USDC <span>↗</span>';
    $('withdrawButton').disabled = !state.connected || position <= 0;
    $('withdrawButton').style.opacity = (!state.connected || position <= 0) ? '.58' : '1';
    $('txCount').textContent = state.txs.length;
    $('transactions').innerHTML = state.txs.length ? state.txs.map(tx => `<tr><td><div class="tx-type"><span class="tx-icon ${tx.type==='Withdraw'?'withdraw':''} ${tx.type==='Harvest'?'harvest':''}">${tx.type==='Deposit'?'↓':tx.type==='Harvest'?'✳':'↑'}</span>${tx.type}</div></td><td>${fmt(tx.amount)} USDC</td><td>${fmt(tx.shares)} nUSDC</td><td><a class="tx-hash" href="#audit" data-audit="${tx.hash}">${short(tx.hash)}</a></td><td>${tx.time}</td><td><span class="tx-status">✓ Confirmed</span></td></tr>`).join('') : '<tr class="empty-row"><td colspan="6"><span class="empty-icon">↗</span><strong>No transactions yet</strong><span>Your deposits and withdrawals will appear here.</span></td></tr>';
    document.querySelectorAll('[data-audit]').forEach(el=>el.addEventListener('click', e=>{e.preventDefault();openAudit(el.dataset.audit)}));
  }
  let toastTimer;
  function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
  function connect(){state.connected=!state.connected;render();toast(state.connected?'Demo wallet connected · Mock chain 31,337':'Demo wallet disconnected')}
  function faucet(){if(!state.connected){state.connected=true;state.wallet=2500;toast('Demo wallet connected · 2,500 mock USDC added')}else{state.wallet+=2500;toast('2,500 mock USDC added to your wallet')}render()}
  function harvest(){
    if(state.assets<=0){toast('Deposit mock USDC before simulating a harvest');return}
    const amount=state.assets*.0042;
    state.yield+=amount;state.strategy+=amount;
    const tx={type:'Harvest',amount,shares:0,hash:`0x${Array.from({length:64},(_,i)=>((i*11+state.seq*17+Math.floor(Math.random()*16))%16).toString(16)).join('')}`,time:'Just now'};
    state.seq++;state.txs.unshift(tx);if(state.txs.length>7)state.txs.pop();render();toast(`Simulated harvest added $${fmt(amount)} · No real yield generated`)
  }
  function transact(type){
    if(!state.connected){toast('Connect the demo wallet to continue');return}
    const amount=Number($('amountInput').value);
    if(!Number.isFinite(amount)||amount<=0){toast('Enter an amount greater than zero');return}
    let shareChange=0;
    if(type==='Deposit'){
      if(state.paused){toast('Vault deposits are paused');return}
      if(amount<1){toast('Minimum deposit is 1 USDC');return}
      if(amount>state.wallet){toast('Insufficient mock USDC balance');return}
      const minted=amount/(state.shares ? (state.assets+state.yield)/state.shares : 1);
      shareChange=minted;
      state.wallet-=amount;state.assets+=amount;state.strategy+=amount*.72;state.shares+=minted;
      state.yield+=amount*.00042; // Clearly simulated yield; a small visible example value.
    }else{
      const total=state.assets+state.yield;const amountOut=amount;
      if(amountOut<=0){toast('No vault assets available to withdraw');return}
      if(amountOut>total){toast('Amount exceeds your available vault position');return}
      const burned=amountOut/(state.shares?total/state.shares:1);
      if(burned>state.shares){toast('Insufficient vault shares');return}
      shareChange=burned;
      state.shares-=burned;state.assets=Math.max(0,state.assets-amountOut);state.yield=Math.max(0,state.yield*(1-amountOut/Math.max(total,1)));state.strategy=Math.max(0,state.strategy-amountOut*.72);state.wallet+=amountOut;
    }
    const actual=Number($('amountInput').value);
    const tx={type,amount:actual,shares:shareChange,hash:`0x${Array.from({length:64},(_,i)=>((i*7+state.seq*13+Math.floor(Math.random()*16))%16).toString(16)).join('')}`,time:'Just now'};
    state.seq++;state.txs.unshift(tx);if(state.txs.length>7)state.txs.pop();$('amountInput').value='';$('amountUsd').textContent='0.00';render();toast(`${type} confirmed · Mock event indexed`)
  }
  async function openAudit(hash){const tx=state.txs.find(t=>t.hash===hash);if(!tx)return;const source=`${tx.hash}|${tx.type}|${tx.amount.toFixed(2)}|${tx.shares.toFixed(6)}`;let digest;
    if(window.crypto?.subtle){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source));digest=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
    else digest='simulated-'+btoa(source).replace(/=/g,'').slice(0,42);
    $('auditHash').textContent=`sha256: ${digest}`;$('modal').classList.add('open')
  }
  $('walletButton').addEventListener('click',connect);$('faucetButton').addEventListener('click',faucet);$('balanceFaucet').addEventListener('click',faucet);
  $('pauseButton').addEventListener('click',()=>{state.paused=!state.paused;render();toast(state.paused?'Mock operator paused new deposits':'Mock operator resumed deposits')});
  $('harvestButton').addEventListener('click',harvest);
  $('depositButton').addEventListener('click',()=>transact('Deposit'));$('withdrawButton').addEventListener('click',()=>transact('Withdraw'));
  $('maxButton').addEventListener('click',()=>{$('amountInput').value=fmt(state.wallet);$('amountUsd').textContent=fmt(state.wallet)});
  $('amountInput').addEventListener('input',()=>{$('amountUsd').textContent=fmt(Number($('amountInput').value)||0)});
  document.querySelector('.notice-close').addEventListener('click',()=>document.querySelector('.notice').remove());
  $('modalClose').addEventListener('click',()=>$('modal').classList.remove('open'));$('modalDone').addEventListener('click',()=>$('modal').classList.remove('open'));
  $('modal').addEventListener('click',e=>{if(e.target===$('modal'))$('modal').classList.remove('open')});
  $('viewAll').addEventListener('click',()=>toast(`${state.txs.length} mock event${state.txs.length===1?'':'s'} in local index`));
  render();
})();
