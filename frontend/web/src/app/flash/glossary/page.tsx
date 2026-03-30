'use client';
import { useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';

// ═══════════════════════════════════════════
//  Glossary Data — 47 terms
// ═══════════════════════════════════════════

const GLOSSARY: Term[] = [
  {
    term: 'Flash Loan',
    category: 'Core',
    definition: 'A loan that is borrowed and repaid within a single blockchain transaction. If the borrower fails to repay, the entire transaction reverts as if it never happened. Flash loans require zero collateral because the protocol guarantees repayment at the smart contract level.',
    related: ['Atomic Transaction', 'Collateral', 'Transaction'],
    example: 'Borrow 10,000 USDC, use it to arbitrage between two DEXes, repay 10,002 USDC (with 0.02% fee) — all in one transaction.',
  },
  {
    term: 'Atomic Transaction',
    category: 'Core',
    definition: 'A transaction where all operations either succeed together or fail together. There is no partial execution. On Solana, a transaction can contain multiple instructions that all execute atomically — if any instruction fails, the entire transaction is rolled back.',
    related: ['Flash Loan', 'Transaction', 'Solana'],
  },
  {
    term: 'Transaction',
    category: 'Solana',
    definition: 'The fundamental unit of activity on Solana. A transaction contains one or more instructions that are executed sequentially. Transactions are signed by one or more keypairs and processed by validators. Flash loan transactions typically contain 4-20 instructions (begin, borrow, user logic, repay, end).',
    related: ['Atomic Transaction', 'Compute Units (CU)', 'Transaction Simulation'],
    example: 'A flash loan transaction: begin_flash → borrow SOL → swap SOL→USDC on Raydium → swap USDC→SOL on Orca → repay SOL + fee → end_flash.',
  },
  {
    term: 'Solana',
    category: 'Solana',
    definition: 'A high-performance Layer-1 blockchain known for sub-second finality and near-zero transaction fees (~$0.0001). Solana processes thousands of transactions per second using its Proof-of-History consensus mechanism. Its atomic transaction model makes it ideal for flash loans — all instructions in a transaction succeed or fail together.',
    related: ['Transaction', 'SPL Token', 'Compute Units (CU)'],
  },
  {
    term: 'Arbitrage',
    category: 'Strategy',
    definition: 'The practice of profiting from price differences of the same asset across different markets. In DeFi, this typically means buying a token cheaply on one DEX and selling it at a higher price on another, within the same atomic transaction using a flash loan.',
    related: ['Flash Loan', 'DEX (Decentralized Exchange)', 'MEV (Maximal Extractable Value)'],
    example: 'SOL trades at $140.00 on Raydium and $140.12 on Orca — borrow SOL via flash loan, buy on Raydium, sell on Orca, repay loan, keep the profit.',
  },
  {
    term: 'Liquidation',
    category: 'Strategy',
    definition: 'The process of closing an undercollateralized lending position. When a borrower\'s collateral value drops below the required threshold, anyone can "liquidate" the position by repaying the debt and receiving the collateral at a discount. Flash loans are commonly used to fund liquidations without needing upfront capital.',
    related: ['Collateral', 'Lending Protocol', 'Flash Loan'],
  },
  {
    term: 'Collateral',
    category: 'DeFi',
    definition: 'Assets deposited as security for a loan. In traditional DeFi lending, you must deposit collateral worth more than your loan (overcollateralization). Flash loans are unique because they require zero collateral — the atomic nature of the transaction guarantees repayment.',
    related: ['Liquidation', 'Lending Protocol', 'Overcollateralization'],
  },
  {
    term: 'Collateral Swap',
    category: 'Strategy',
    definition: 'Using a flash loan to change the collateral backing a lending position without closing it. For example, switching from SOL to USDC collateral: flash-borrow USDC, deposit as new collateral, withdraw SOL collateral, swap SOL to USDC, repay flash loan.',
    related: ['Flash Loan', 'Collateral', 'Lending Protocol'],
  },
  {
    term: 'DEX (Decentralized Exchange)',
    category: 'DeFi',
    definition: 'A peer-to-peer marketplace for trading tokens directly on the blockchain, without a centralized intermediary. Popular Solana DEXes include Raydium, Orca, and Jupiter. DEX liquidity is provided by liquidity pools rather than order books.',
    related: ['AMM (Automated Market Maker)', 'Liquidity Pool', 'Slippage'],
  },
  {
    term: 'AMM (Automated Market Maker)',
    category: 'DeFi',
    definition: 'A type of DEX that uses mathematical formulas (usually x*y=k) to price assets instead of an order book. Traders swap against a liquidity pool rather than matching with another trader. The price adjusts automatically based on supply and demand in the pool.',
    related: ['DEX (Decentralized Exchange)', 'Liquidity Pool', 'Price Impact'],
  },
  {
    term: 'Slippage',
    category: 'Trading',
    definition: 'The difference between the expected price of a trade and the actual execution price. Slippage occurs because prices can change between when you submit a transaction and when it executes. In flash loans, slippage affects the swap cost of synthetic routes.',
    related: ['Price Impact', 'Slippage Tolerance'],
    example: 'You expect to receive 1000 WIF for 1 SOL, but due to slippage you only receive 998 WIF.',
  },
  {
    term: 'Slippage Tolerance',
    category: 'Trading',
    definition: 'The maximum acceptable difference between expected and actual trade price, expressed in basis points (bps). If slippage exceeds this threshold, the transaction fails. VAEA Flash uses auto-slippage to dynamically calculate the optimal tolerance.',
    related: ['Slippage', 'Basis Points (bps)'],
  },
  {
    term: 'Price Impact',
    category: 'Trading',
    definition: 'The effect that a single trade has on the market price of a token. Larger trades cause greater price impact because they consume more liquidity from the pool. This is different from slippage — price impact is deterministic and can be calculated before the trade.',
    related: ['Slippage', 'Liquidity Pool', 'AMM (Automated Market Maker)'],
  },
  {
    term: 'MEV (Maximal Extractable Value)',
    category: 'Advanced',
    definition: 'The maximum value that can be extracted from block production beyond standard block rewards. MEV includes arbitrage, liquidations, and sandwich attacks. Flash loans are a key tool for MEV extraction because they provide risk-free capital for these strategies.',
    related: ['Arbitrage', 'Liquidation', 'Sandwich Attack'],
  },
  {
    term: 'Sandwich Attack',
    category: 'Advanced',
    definition: 'A form of MEV where an attacker places two transactions around a victim\'s trade — one before (front-running) and one after (back-running). The attacker buys before the victim\'s trade pushes the price up, then sells after for a profit. Flash loans can be used defensively to avoid sandwich attacks by executing entire strategies atomically.',
    related: ['MEV (Maximal Extractable Value)', 'Front-running'],
  },
  {
    term: 'Direct Route',
    category: 'VAEA',
    definition: 'A VAEA Flash route type where tokens are borrowed directly from a lending protocol (Marginfi, Kamino, or Jupiter Lend) without any swap. Direct routes have the lowest fee (0.02% SDK) because there is no swap cost. 120+ tokens are available via direct routes.',
    related: ['Synthetic Route', 'Lending Protocol', 'Fee'],
  },
  {
    term: 'Synthetic Route',
    category: 'VAEA',
    definition: 'A VAEA Flash route type where the target token is obtained by borrowing a base token (SOL or USDC) and swapping to the desired token via Jupiter or Sanctum. The fee includes the VAEA protocol fee (0.02%) plus the real-time swap cost. Any SPL token with Jupiter liquidity can use a synthetic route.',
    related: ['Direct Route', 'Jupiter', 'Sanctum'],
  },
  {
    term: 'Price-vs-Quote',
    category: 'VAEA',
    definition: 'VAEA\'s method for calculating real-time swap fees. The scanner compares the fair market price (from Jupiter Price API) against the actual execution price (from Jupiter Quote API) to derive the true cost of a synthetic swap. Formula: fee = 1 - (quote_rate / fair_rate). Updated every ~60 seconds.',
    related: ['Synthetic Route', 'Jupiter', 'Fee'],
  },
  {
    term: 'Fee',
    category: 'VAEA',
    definition: 'The cost charged for using a flash loan. VAEA charges a 3-tier fee: 0.02% (2 bps) via SDK, 0.03% (3 bps) via UI, or 0.05% (5 bps) for on-chain protocol integration. For synthetic routes, an additional swap fee is calculated in real-time using the Price-vs-Quote method. The total fee is deducted from the repayment amount.',
    related: ['Basis Points (bps)', 'Direct Route', 'Synthetic Route', 'Price-vs-Quote'],
    example: 'Flash loan 10,000 SOL via SDK direct route: fee = 10,000 × 0.02% = 2 SOL.',
  },
  {
    term: 'Basis Points (bps)',
    category: 'Finance',
    definition: 'A unit of measurement equal to 1/100th of a percentage point (0.01%). Used throughout DeFi to express fees and interest rates. For example, 2 bps = 0.02%, 50 bps = 0.50%. VAEA Flash charges 2 bps (SDK), 3 bps (UI), or 5 bps (Protocol).',
    related: ['Fee', 'Slippage Tolerance'],
    example: '2 bps on a 10,000 SOL flash loan = 2 SOL fee.',
  },
  {
    term: 'SPL Token',
    category: 'Solana',
    definition: 'The standard token format on Solana, similar to ERC-20 on Ethereum. SPL (Solana Program Library) tokens include USDC, USDT, JitoSOL, BONK, WIF, and thousands of other tokens. VAEA Flash supports 120+ direct SPL tokens for flash loans, and any SPL token via synthetic routing.',
    related: ['Solana', 'Token Mint'],
  },
  {
    term: 'Token Mint',
    category: 'Solana',
    definition: 'The unique on-chain address that identifies a specific SPL token. Each token has exactly one mint address. For example, SOL\'s wrapped mint is So11111111111111111111111111111111111111112. The mint is used to look up token balances and transfer tokens.',
    related: ['SPL Token', 'Solana'],
  },
  {
    term: 'Lending Protocol',
    category: 'DeFi',
    definition: 'A DeFi protocol that allows users to deposit tokens to earn yield and borrow tokens against collateral. VAEA Flash sources liquidity from three major Solana lending protocols: Marginfi, Kamino Finance, and Jupiter Lend. These protocols hold billions of dollars in deposits.',
    related: ['Marginfi', 'Kamino Finance', 'Collateral'],
  },
  {
    term: 'Marginfi',
    category: 'Protocol',
    definition: 'One of the largest lending and borrowing protocols on Solana. Marginfi holds billions in total deposits and is a primary liquidity source for VAEA Flash direct-route tokens. It supports lending for SOL, USDC, USDT, JitoSOL, and more.',
    related: ['Lending Protocol', 'Kamino Finance', 'Direct Route'],
  },
  {
    term: 'Kamino Finance',
    category: 'Protocol',
    definition: 'A DeFi protocol on Solana offering lending, borrowing, and automated liquidity strategies. Kamino is one of VAEA Flash\'s three liquidity sources, contributing deep pools for major tokens.',
    related: ['Lending Protocol', 'Marginfi', 'Direct Route'],
  },
  {
    term: 'Jupiter Lend',
    category: 'Protocol',
    definition: 'Jupiter\'s lending protocol on Solana, providing permissionless lending and borrowing across ~39 token pools. VAEA Flash uses Jupiter Lend as one of its three liquidity sources for direct-route flash loans.',
    related: ['Lending Protocol', 'Marginfi', 'Kamino Finance', 'Jupiter'],
  },
  {
    term: 'Jupiter',
    category: 'Protocol',
    definition: 'Solana\'s leading DEX aggregator, routing trades across all major pools for the best price. VAEA Flash uses Jupiter for synthetic route swaps (SOL → target token) and for real-time fee calculation via the Price V3 and Quote APIs.',
    related: ['DEX (Decentralized Exchange)', 'Synthetic Route', 'Price-vs-Quote'],
  },
  {
    term: 'Sanctum',
    category: 'Protocol',
    definition: 'A Solana protocol specializing in liquid staking token (LST) swaps. Sanctum enables near-zero-fee conversions between LSTs like JitoSOL, mSOL, bSOL, and INF. VAEA Flash routes LST synthetic swaps through Sanctum for minimal cost.',
    related: ['LST (Liquid Staking Token)', 'Synthetic Route', 'Jupiter'],
  },
  {
    term: 'LST (Liquid Staking Token)',
    category: 'Solana',
    definition: 'A token that represents staked SOL while remaining liquid and tradeable. Instead of locking SOL in a validator, you receive an LST (like JitoSOL, mSOL, bSOL) that appreciates in value as staking rewards accrue. LSTs can be used in DeFi while earning staking yield.',
    related: ['Sanctum', 'JitoSOL', 'mSOL'],
    example: 'Deposit 100 SOL into Jito → receive ~95 JitoSOL (which grows in value over time).',
  },
  {
    term: 'JitoSOL',
    category: 'Protocol',
    definition: 'Jito\'s liquid staking token, representing staked SOL with added MEV rewards. JitoSOL appreciates against SOL over time as staking + MEV rewards accrue. It is one of VAEA Flash\'s direct-route tokens and also a popular collateral asset in Solana lending protocols.',
    related: ['LST (Liquid Staking Token)', 'mSOL', 'Direct Route'],
    example: '1 JitoSOL ≈ 1.13 SOL (the ratio increases as staking rewards accumulate).',
  },
  {
    term: 'mSOL',
    category: 'Protocol',
    definition: 'Marinade Finance\'s liquid staking token. mSOL represents SOL staked across hundreds of validators for maximum decentralization. It accrues staking rewards over time, making 1 mSOL worth more than 1 SOL. Available via synthetic route on VAEA Flash.',
    related: ['LST (Liquid Staking Token)', 'JitoSOL', 'Sanctum'],
  },
  {
    term: 'Compute Units (CU)',
    category: 'Solana',
    definition: 'Solana\'s measure of computational resources consumed by a transaction. Each instruction uses a certain number of CU, and transactions have a maximum CU budget (default 200K, max 1.4M). Complex flash loan transactions may use 200K-800K CU. You can simulate to get the exact CU before submitting.',
    related: ['Transaction', 'Priority Fee'],
  },
  {
    term: 'Priority Fee',
    category: 'Solana',
    definition: 'An optional additional fee paid per compute unit to incentivize validators to prioritize your transaction. During high-congestion periods, higher priority fees increase the chance of transaction inclusion. MEV bots typically use dynamic priority fees based on expected profit.',
    related: ['Compute Units (CU)', 'Transaction', 'Jito Tips'],
  },
  {
    term: 'Jito Tips',
    category: 'Solana',
    definition: 'A payment to Jito-powered validators (via the Jito Block Engine) to guarantee transaction inclusion and ordering. Jito tips are standard in MEV on Solana, offering more reliable inclusion than standard priority fees. Tips are sent to one of Jito\'s tip accounts.',
    related: ['Priority Fee', 'MEV (Maximal Extractable Value)', 'JitoSOL'],
  },
  {
    term: 'Overcollateralization',
    category: 'DeFi',
    definition: 'The requirement to deposit more collateral than the value of the loan. Most DeFi lending protocols require 110-150% collateralization ratio. For example, to borrow $1000 USDC you might need $1500 worth of SOL. Flash loans bypass this requirement entirely.',
    related: ['Collateral', 'Lending Protocol', 'Flash Loan'],
  },
  {
    term: 'Liquidity Pool',
    category: 'DeFi',
    definition: 'A smart contract containing paired token reserves that enable decentralized trading. Traders swap against the pool rather than a counterparty. Liquidity providers (LPs) deposit tokens into pools and earn trading fees. Pool depth determines price impact for large trades.',
    related: ['AMM (Automated Market Maker)', 'DEX (Decentralized Exchange)', 'Price Impact'],
  },
  {
    term: 'TVL (Total Value Locked)',
    category: 'DeFi',
    definition: 'The total USD value of all assets deposited in a DeFi protocol. TVL is a key metric for measuring protocol adoption and available liquidity. VAEA Flash\'s available liquidity depends on the TVL of its source protocols (Marginfi, Kamino, Jupiter Lend).',
    related: ['Lending Protocol', 'Liquidity Pool'],
  },
  {
    term: 'Self-Liquidation',
    category: 'Strategy',
    definition: 'Using a flash loan to close your own leveraged or borrowed position safely. Instead of gradually unwinding (which risks further price drops), you flash-borrow the full repayment amount, close the position atomically, recover your collateral, and repay the flash loan.',
    related: ['Flash Loan', 'Liquidation', 'Collateral Swap'],
  },
  {
    term: 'Front-running',
    category: 'Advanced',
    definition: 'Placing a transaction ahead of another pending transaction to profit from the anticipated price movement. On Solana, front-running is less common than on Ethereum due to the different block production model, but it can still occur through validator-level ordering.',
    related: ['MEV (Maximal Extractable Value)', 'Sandwich Attack'],
  },
  {
    term: 'Transaction Simulation',
    category: 'Solana',
    definition: 'Running a transaction against the current blockchain state without actually submitting it. Simulation uses Solana\'s simulateTransaction RPC call with sigVerify: false, allowing you to test execution, check for errors, and measure compute units — all without spending SOL. VAEA SDK includes a built-in simulate() function.',
    related: ['Compute Units (CU)', 'Transaction'],
  },
  {
    term: 'Cross-Program Invocation (CPI)',
    category: 'Solana',
    definition: 'When one Solana program calls another program\'s instructions within the same transaction. VAEA Flash uses CPIs to interact with lending protocols (for borrowing/repaying) and DEX programs (for swapping). CPI depth is limited to 4 levels on Solana.',
    related: ['Solana', 'Transaction'],
  },
  {
    term: 'Leverage Looping',
    category: 'Strategy',
    definition: 'A technique to create leveraged positions by repeatedly depositing collateral and borrowing against it. With a flash loan, you can achieve 3-5x leverage in a single transaction instead of manually repeating the loop. Flash-borrow → deposit → borrow → deposit → ... → repay flash loan.',
    related: ['Flash Loan', 'Collateral', 'Lending Protocol'],
    example: 'Deposit 100 SOL, flash-borrow 400 SOL, deposit all 500, borrow 400 SOL, repay flash loan → you now have 5x leveraged SOL position.',
  },
  {
    term: 'Yield Farming',
    category: 'DeFi',
    definition: 'The practice of moving assets between DeFi protocols to maximize returns. Users deposit tokens into lending protocols, liquidity pools, or vaults to earn yield from trading fees, interest, or token rewards. Flash loans can be used to instantly rebalance yield farming positions.',
    related: ['Lending Protocol', 'Liquidity Pool', 'TVL (Total Value Locked)'],
  },
  {
    term: 'Oracle',
    category: 'DeFi',
    definition: 'A service that feeds real-world data (like token prices) to smart contracts on the blockchain. Popular Solana oracles include Pyth and Switchboard. Lending protocols rely on oracles to determine collateral values and trigger liquidations. Oracle delays can create MEV opportunities.',
    related: ['Lending Protocol', 'Liquidation', 'MEV (Maximal Extractable Value)'],
    example: 'Pyth reports SOL price at $140.50 → Marginfi uses this to calculate if a position is undercollateralized.',
  },
  {
    term: 'Validator',
    category: 'Solana',
    definition: 'A node that processes transactions and produces blocks on the Solana network. Validators stake SOL to participate in consensus and earn rewards. Jito-powered validators additionally accept tips for transaction ordering, which is widely used in MEV strategies.',
    related: ['Solana', 'Jito Tips', 'Priority Fee'],
  },
  {
    term: 'Idempotent Transaction',
    category: 'Advanced',
    definition: 'A transaction designed to produce the same result regardless of how many times it is submitted. In flash loan strategies, idempotent design prevents double-execution risks when transactions are retried due to network congestion. VAEA SDK builds transactions with unique nonces to ensure idempotency.',
    related: ['Transaction', 'Atomic Transaction'],
  },
];

interface Term {
  term: string;
  category: string;
  definition: string;
  related?: string[];
  example?: string;
}

const CATEGORIES = ['All', 'Core', 'VAEA', 'Strategy', 'DeFi', 'Trading', 'Solana', 'Protocol', 'Advanced', 'Finance'];

export default function GlossaryPage() {
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');

  const filtered = GLOSSARY
    .filter(t => filter === 'All' || t.category === filter)
    .filter(t =>
      !search ||
      t.term.toLowerCase().includes(search.toLowerCase()) ||
      t.definition.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => a.term.localeCompare(b.term));

  const alphabet = [...new Set(filtered.map(t => t.term[0].toUpperCase()))].sort();

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <div className="mx" style={{ paddingTop: 28, paddingBottom: 80 }}>
        <Link href="/flash" style={{ color: 'var(--text-3)', fontSize: '0.82rem', textDecoration: 'none', fontWeight: 600 }}>← Dashboard</Link>

        {/* ═══ Header ═══ */}
        <div className="fade-in" style={{ margin: '16px 0 28px' }}>
          <h1 style={{ fontSize: '2.2rem', fontWeight: 900, letterSpacing: '-0.03em', marginBottom: 6 }}>
            Flash Loan Glossary
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: '0.92rem', lineHeight: 1.7, maxWidth: 700 }}>
            {GLOSSARY.length} essential terms for understanding flash loans, DeFi, and Solana.
            From arbitrage to zero-knowledge — everything you need to build on VAEA Flash.
          </p>
        </div>

        {/* ═══ Search + Filters ═══ */}
        <div className="fade-in" style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', maxWidth: 280 }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                className="input-pill"
                type="text"
                placeholder="Search terms..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ width: '100%', paddingLeft: 42 }}
              />
            </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {CATEGORIES.map(cat => (
              <button key={cat} onClick={() => setFilter(cat)} style={{
                padding: '6px 14px', borderRadius: 20, border: '1px solid var(--border)',
                background: filter === cat ? 'var(--text)' : 'white',
                color: filter === cat ? 'white' : 'var(--text-2)',
                fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer',
                fontFamily: 'Outfit, sans-serif', transition: 'all 0.15s ease',
              }}>
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* ═══ Alphabet Jump ═══ */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
          {alphabet.map(letter => (
            <a key={letter} href={`#letter-${letter}`} style={{
              width: 32, height: 32, borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--bg)', fontWeight: 800, fontSize: '0.75rem',
              color: 'var(--text)', textDecoration: 'none', border: '1px solid var(--border)',
              transition: 'all 0.15s ease',
            }}>
              {letter}
            </a>
          ))}
          <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', alignSelf: 'center', marginLeft: 8 }}>
            {filtered.length} terms
          </span>
        </div>

        {/* ═══ Terms ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {alphabet.map(letter => (
            <div key={letter} id={`letter-${letter}`}>
              <div style={{
                fontSize: '1.4rem', fontWeight: 900, color: 'var(--emerald)',
                padding: '8px 0 4px', marginTop: 8,
              }}>
                {letter}
              </div>
              {filtered.filter(t => t.term[0].toUpperCase() === letter).map(t => (
                <div key={t.term} id={`term-${t.term.toLowerCase().replace(/\s+/g, '-').replace(/[()]/g, '')}`} style={{
                  background: 'white', borderRadius: 16, border: '1px solid var(--border)',
                  padding: '20px 24px', marginBottom: 8,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
                    <h2 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0 }}>{t.term}</h2>
                    <span style={{
                      padding: '3px 10px', borderRadius: 12, fontSize: '0.65rem', fontWeight: 700,
                      background: getCategoryColor(t.category) + '12',
                      color: getCategoryColor(t.category),
                      whiteSpace: 'nowrap',
                    }}>
                      {t.category}
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.75, margin: 0 }}>
                    {t.definition}
                  </p>
                  {t.example && (
                    <div style={{
                      marginTop: 12, padding: '10px 14px', background: '#29C1A208',
                      borderRadius: 10, border: '1px solid #29C1A215',
                      fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.6,
                    }}>
                      <strong style={{ color: '#29C1A2', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Example: </strong>
                      {t.example}
                    </div>
                  )}
                  {t.related && t.related.length > 0 && (
                    <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 700, alignSelf: 'center' }}>Related:</span>
                      {t.related.map(r => {
                        const exists = GLOSSARY.some(g => g.term === r);
                        return exists ? (
                          <a key={r} href={`#term-${r.toLowerCase().replace(/\s+/g, '-').replace(/[()]/g, '')}`} style={{
                            padding: '3px 10px', borderRadius: 12, background: 'var(--bg)',
                            fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-2)',
                            textDecoration: 'none', border: '1px solid var(--border)',
                          }}>
                            {r}
                          </a>
                        ) : (
                          <span key={r} style={{
                            padding: '3px 10px', borderRadius: 12, background: 'var(--bg)',
                            fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-3)',
                          }}>
                            {r}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* ═══ CTA ═══ */}
        <div className="fade-in" style={{
          marginTop: 40, padding: '32px', background: 'white', borderRadius: 20,
          border: '1px solid var(--border)', textAlign: 'center',
        }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 900, marginBottom: 8, letterSpacing: '-0.02em' }}>
            Ready to use flash loans?
          </h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', marginBottom: 20, maxWidth: 500, margin: '0 auto 20px' }}>
            Now that you know the terminology, start building with VAEA Flash. 120+ direct tokens, any SPL synthetic available, from 0.02% fee.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/flash" className="btn" style={{ padding: '12px 28px', borderRadius: 14 }}>
              View Dashboard
            </Link>
            <Link href="/flash/docs/quickstart" style={{
              padding: '12px 28px', borderRadius: 14, border: '1px solid var(--border)',
              background: 'var(--bg)', fontWeight: 700, fontSize: '0.88rem',
              textDecoration: 'none', color: 'var(--text)',
            }}>
              Quick Start Guide →
            </Link>
          </div>
        </div>

        {/* ═══ Footer ═══ */}
        <footer style={{ padding: '28px 0', borderTop: '1px solid rgba(0,0,0,0.04)', marginTop: 40 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: 500 }}>© 2026 VAEA Protocol</span>
            <div style={{ display: 'flex', gap: 20 }}>
              {[
                { label: 'Dashboard', href: '/flash' },
                { label: 'Docs', href: '/flash/docs' },
                { label: 'Tools', href: '/flash/tools' },
                { label: 'Glossary', href: '/flash/glossary' },
                { label: 'GitHub', href: 'https://github.com/vaea-protocol/vaea-flash' },
              ].map(l => (
                <a key={l.label} href={l.href} style={{ color: 'var(--text-3)', fontSize: '0.78rem', textDecoration: 'none', fontWeight: 500 }}>{l.label}</a>
              ))}
            </div>
          </div>
        </footer>

        {/* ═══ JSON-LD: DefinedTermSet ═══ */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'DefinedTermSet',
              name: 'Flash Loan Glossary',
              description: 'Complete glossary of flash loan, DeFi, and Solana terminology.',
              url: 'https://vaea.fi/flash/glossary',
              hasDefinedTerm: GLOSSARY.map(t => ({
                '@type': 'DefinedTerm',
                name: t.term,
                description: t.definition,
                inDefinedTermSet: 'https://vaea.fi/flash/glossary',
              })),
            }),
          }}
        />

        {/* ═══ JSON-LD: Breadcrumbs ═══ */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'VAEA Flash', item: 'https://vaea.fi' },
                { '@type': 'ListItem', position: 2, name: 'Flash Loans', item: 'https://vaea.fi/flash' },
                { '@type': 'ListItem', position: 3, name: 'Glossary', item: 'https://vaea.fi/flash/glossary' },
              ],
            }),
          }}
        />
      </div>
    </div>
  );
}

function getCategoryColor(cat: string): string {
  switch (cat) {
    case 'Core': return '#823FFF';
    case 'VAEA': return '#29C1A2';
    case 'Strategy': return '#FF718F';
    case 'DeFi': return '#FF9060';
    case 'Trading': return '#8ECAE6';
    case 'Solana': return '#9945FF';
    case 'Protocol': return '#14F195';
    case 'Advanced': return '#FF4560';
    case 'Finance': return '#008FFB';
    default: return '#666';
  }
}
