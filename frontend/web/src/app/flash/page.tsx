'use client';
import { useState, useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import TokenIcon from '@/components/TokenIcon';
import Navbar from '@/components/layout/Navbar';
import type { TokenCapacity } from '@/lib/api';
import { SUPPORTED_TOKENS, formatAmount, formatPct, formatUsd } from '@/lib/constants';
import { API_URL } from '@/lib/api';

const HeroScene = dynamic(() => import('@/components/three/HeroOrb'), { ssr: false });

const PALLETTE = ['#29C1A2', '#FF718F', '#823FFF', '#FF9060', '#8ECAE6', '#29C1A2', '#FF718F', '#823FFF'];
// Realistic fee estimates per swap provider (VAEA 3bps + swap fee)
const SYNTH_FEES: Record<string, number> = {
  // LSTs via Sanctum (~0.03% swap) → total ~0.06%
  mSOL: 0.06, bSOL: 0.06, INF: 0.06, laineSOL: 0.06,
  // Stablecoins via Jupiter (~0.01-0.05% swap) → total ~0.04-0.08%
  PYUSD: 0.04, USDS: 0.04, USD1: 0.05, USDG: 0.05, EURC: 0.08,
  // Majors via Jupiter (~0.05-0.10% swap) → total ~0.08-0.13%
  TRUMP: 0.10, PENGU: 0.12,
  // Mid-caps via Jupiter (~0.08-0.15% swap) → total ~0.11-0.18%
  BONK: 0.11, WIF: 0.11, RAY: 0.10, HNT: 0.14, RNDR: 0.13, JITO: 0.09, KMNO: 0.12,
  // Infrastructure via Jupiter (~0.05-0.15% swap) → total ~0.08-0.18%
  wETH: 0.10, PYTH: 0.14, W: 0.15, ORCA: 0.11,
};

const FALLBACK_TOKENS: TokenCapacity[] = SUPPORTED_TOKENS.map(t => {
  const totalPct = t.route === 'direct' ? 0.03 : (SYNTH_FEES[t.symbol] ?? 0.10);
  return {
    symbol: t.symbol, mint: '', name: t.name, decimals: t.decimals,
    route_type: t.route === 'direct' ? 'direct' as const : 'synthetic' as const,
    source_protocol: t.route === 'direct' ? 'marginfi' : 'marginfi',
    swap_protocol: t.route === 'synthetic' ? (['mSOL','bSOL','INF','laineSOL'].includes(t.symbol) ? 'sanctum' : 'jupiter') : undefined,
    max_amount: 0, max_amount_usd: 0,
    fee_sdk: { bps: 3, pct: 0.03, total_pct: totalPct },
    fee_ui: { bps: 5, pct: 0.05, total_pct: totalPct + 0.02 },
    status: 'available' as const, updated_at: Date.now()/1000,
  };
});

// CoinGecko IDs for free price API (no key needed)
const COINGECKO_MAP: Record<string, string> = {
  SOL: 'solana', USDC: 'usd-coin', USDT: 'tether',
  JitoSOL: 'jito-staked-sol', JupSOL: 'jupiter-staked-sol',
  JUP: 'jupiter-exchange-solana', JLP: 'jupiter-perpetuals-liquidity-provider-token',
  cbBTC: 'coinbase-wrapped-btc', mSOL: 'msol', bSOL: 'blazestake-staked-sol',
  INF: 'socean-staked-sol', laineSOL: 'solana', // laineSOL not on CoinGecko, use SOL ~1:1
  TRUMP: 'official-trump',
  PENGU: 'pudgy-penguins', BONK: 'bonk',
  WIF: 'dogwifcoin', RAY: 'raydium',
  HNT: 'helium', RNDR: 'render-token',
  JITO: 'jito-governance-token', KMNO: 'kamino',
  PYUSD: 'paypal-usd', USDS: 'usds',
  USD1: 'usd1', USDG: 'usdg',
  EURC: 'euro-coin',
  wETH: 'weth', PYTH: 'pyth-network',
  W: 'wormhole', ORCA: 'orca',
};

export default function FlashDashboard() {
  const [tokens, setTokens] = useState<TokenCapacity[]>(FALLBACK_TOKENS);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<'symbol' | 'fee' | 'capacity'>('symbol');
  const [filter, setFilter] = useState<'all' | 'direct' | 'synthetic'>('all');

  // Fetch capacity data from our API
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/v1/capacity`);
        if (res.ok) { const d = await res.json(); if (d.tokens?.length) setTokens(d.tokens); }
      } catch {}
    };
    load();
    const iv = setInterval(load, 10_000);
    return () => clearInterval(iv);
  }, []);

  // Fetch USD prices from CoinGecko (free, no API key, 1 call every 60s)
  useEffect(() => {
    const loadPrices = async () => {
      try {
        const ids = [...new Set(Object.values(COINGECKO_MAP))].join(',');
        const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`);
        if (!res.ok) return;
        const data = await res.json();
        const map: Record<string, number> = {};
        for (const [symbol, cgId] of Object.entries(COINGECKO_MAP)) {
          const p = data[cgId]?.usd;
          if (p) map[symbol] = Number(p);
        }
        setPrices(map);
      } catch {}
    };
    loadPrices();
    const iv = setInterval(loadPrices, 60_000);
    return () => clearInterval(iv);
  }, []);

  const filtered = tokens
    .filter(t => filter === 'all' || t.route_type === filter)
    .filter(t => !search || t.symbol.toLowerCase().includes(search.toLowerCase()) || t.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortKey === 'fee') return a.fee_sdk.total_pct - b.fee_sdk.total_pct;
      if (sortKey === 'capacity') return b.max_amount - a.max_amount;
      return a.symbol.localeCompare(b.symbol);
    });

  const directCount = tokens.filter(t => t.route_type === 'direct').length;
  const synthCount = tokens.filter(t => t.route_type === 'synthetic').length;

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />

      {/* ═══ Hero ═══ */}
      <section style={{ position: 'relative', overflow: 'hidden' }}>
        <div className="mx grid-hero" style={{ minHeight: 520, gap: 20 }}>
          <div className="fade-in">
            <div className="tag tag-emerald" style={{ marginBottom: 16 }}>Zero-CPI Flash Loan Standard</div>
            <h1 style={{ fontSize: 'clamp(2.8rem, 5.5vw, 4rem)', marginBottom: 16 }}>
              The Lightest<br />Flash Loan
            </h1>
            <p style={{ fontSize: '1.05rem', color: 'var(--text-2)', maxWidth: 420, marginBottom: 28, lineHeight: 1.7 }}>
              <strong style={{ color: 'var(--text)' }}>98 bytes</strong> of state.{' '}
              <strong style={{ color: 'var(--text)' }}>5 accounts</strong> per IX.{' '}
              From <strong style={{ color: 'var(--emerald)' }}>0.02%</strong> fee.{' '}
              The ERC-3156 of Solana — but better.
            </p>
            <div className="hero-buttons" style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
              <Link href="/flash/docs" className="btn btn-dark">Get Started</Link>
              <Link href="#why-zero-cpi" className="btn btn-ghost">Why Zero-CPI? ↓</Link>
            </div>
            <div className="hero-stats" style={{ display: 'flex', gap: 20, fontSize: '0.82rem', color: 'var(--text-3)' }}>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>90+</strong> direct tokens</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>1,300+</strong> synthetic</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>4</strong> lending protocols</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>0</strong> CPI consumed</span>
            </div>
          </div>
          <div className="fade-in fade-in-2">
            <Suspense fallback={<div style={{ height: 640 }} />}>
              <HeroScene />
            </Suspense>
          </div>
        </div>
      </section>

      {/* ═══ Flash Loan Simulator ═══ */}
      <section id="tokens" style={{ paddingBottom: 80 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div className="tag tag-emerald" style={{ marginBottom: 14 }}>Any SPL Token</div>
            <h2 style={{ fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', marginBottom: 12 }}>Flash Loan Simulator</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.8, maxWidth: 540, margin: '0 auto' }}>
              Type any token symbol. The Smart Router finds the cheapest path — direct from Marginfi, Kamino, Save or Jupiter Lend, or synthetic via Jupiter swap. <strong style={{ color: 'var(--text)' }}>90+ direct, 1,300+ synthetic</strong>.
            </p>
          </div>

          {/* Simulator Input */}
          <div style={{ maxWidth: 600, margin: '0 auto 24px' }}>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 20, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input
                className="input"
                placeholder="Search any token — SOL, BONK, JitoSOL, TRUMP, WIF..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: 52, fontSize: '1.05rem', borderRadius: 'var(--r-full)', border: '2px solid var(--border)', background: 'white', height: 56 }}
              />
            </div>
          </div>

          {/* Featured Tokens (Direct) */}
          {!search && (
            <div style={{ maxWidth: 600, margin: '0 auto 32px' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Featured — Direct Route (0.02% SDK)</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {tokens.filter(t => t.route_type === 'direct').map((t, i) => (
                  <button key={t.symbol} onClick={() => setSearch(t.symbol)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderRadius: 'var(--r-full)', border: '1.5px solid var(--border)', background: 'white', cursor: 'pointer', fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.85rem', transition: 'all 0.2s', color: 'var(--text)' }}
                    onMouseOver={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--emerald)'; (e.currentTarget as HTMLElement).style.background = 'var(--vaea-accent-light)'; }}
                    onMouseOut={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)'; (e.currentTarget as HTMLElement).style.background = 'white'; }}
                  >
                    <TokenIcon symbol={t.symbol} size={24} index={i} />
                    {t.symbol}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search Results */}
          {search && (
            <div style={{ maxWidth: 600, margin: '0 auto' }}>
              {filtered.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filtered.slice(0, 8).map((t, i) => {
                    const isDirect = t.route_type === 'direct';
                    const price = prices[t.symbol];
                    return (
                      <div key={t.symbol}
                        onClick={() => window.location.href = `/flash/${t.symbol}`}
                        style={{ background: 'white', borderRadius: 20, padding: '20px 24px', border: '1.5px solid var(--border)', cursor: 'pointer', transition: 'all 0.2s var(--ease)' }}
                        onMouseOver={e => { (e.currentTarget as HTMLElement).style.borderColor = isDirect ? 'var(--emerald)' : 'var(--purple)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-md)'; }}
                        onMouseOut={e => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; (e.currentTarget as HTMLElement).style.boxShadow = 'none'; }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <TokenIcon symbol={t.symbol} size={40} index={i} />
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '1rem' }}>{t.symbol}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>{t.name}</div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span className={`tag ${isDirect ? 'tag-emerald' : 'tag-purple'}`}>{isDirect ? 'Direct' : 'Synthetic'}</span>
                            <span className="tag tag-emerald">{isDirect ? '0.02%' : `~${formatPct(t.fee_sdk.total_pct)}`}</span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 16, fontSize: '0.78rem', color: 'var(--text-2)', flexWrap: 'wrap' }}>
                          <span>Route: <strong style={{ color: 'var(--text)' }}>{isDirect ? `Pool → ${t.source_protocol}` : `SOL → ${t.swap_protocol || 'Jupiter'} → ${t.symbol}`}</strong></span>
                          {t.max_amount > 0 && <span>Capacity: <strong style={{ color: 'var(--text)' }}>{formatAmount(t.max_amount)}</strong></span>}
                          {price && <span>Price: <strong style={{ color: 'var(--text)' }}>${price >= 1 ? price.toFixed(2) : price >= 0.01 ? price.toFixed(4) : price.toFixed(8)}</strong></span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Unknown token — still supported via Jupiter */
                <div style={{ background: 'white', borderRadius: 20, padding: '28px', border: '1.5px solid var(--purple)', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.4rem', marginBottom: 10 }}>🔗</div>
                  <div style={{ fontWeight: 800, fontSize: '1rem', marginBottom: 6 }}>
                    &quot;{search}&quot; — Synthetic Route via Jupiter
                  </div>
                  <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', lineHeight: 1.7, marginBottom: 16, maxWidth: 400, margin: '0 auto 16px' }}>
                    Any SPL token with Jupiter liquidity can be flash-loaned via synthetic routing. VAEA borrows SOL, swaps to your token, and swaps back to repay.
                  </p>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
                    <span className="tag tag-purple">Synthetic</span>
                    <span className="tag tag-default">Via Jupiter</span>
                    <span className="tag tag-default">~0.05-0.15% total</span>
                  </div>
                  <div className="code-block" style={{ fontSize: '0.75rem', lineHeight: 1.8, textAlign: 'left', maxWidth: 420, margin: '0 auto' }}>
                    <div style={{ color: 'var(--text-3)' }}>{'// Flash loan any token'}</div>
                    <div><span style={{ color: '#823FFF' }}>await</span> flash.<span style={{ color: '#29C1A2' }}>execute</span>({'{'}</div>
                    <div>&nbsp;&nbsp;token: <span style={{ color: '#FF9060' }}>{`'${search.toUpperCase()}'`}</span>,</div>
                    <div>&nbsp;&nbsp;amount: <span style={{ color: '#FF9060' }}>1000</span>,</div>
                    <div>&nbsp;&nbsp;onFunds: <span style={{ color: '#823FFF' }}>async</span> () {'=> ['}<span style={{ color: 'var(--text-3)' }}>yourIx</span>{']'}</div>
                    <div>{'}'});</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* All tokens link */}
          {!search && (
            <div style={{ textAlign: 'center', marginTop: 20 }}>
              <p style={{ color: 'var(--text-3)', fontSize: '0.82rem', marginBottom: 8 }}>
                + <strong style={{ color: 'var(--text-2)' }}>1,300+</strong> tokens via synthetic routing through Jupiter. Smart Router auto-selects cheapest path.
              </p>
              <button onClick={() => setSearch(' ')} style={{ background: 'none', border: 'none', color: 'var(--emerald)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'Outfit' }}>
                Browse all tokens →
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ═══ SEO CONTENT ═══ */}
      <section id="why-zero-cpi" style={{ padding: '64px 0 0' }}>
        <div className="mx">

          {/* — Why Zero-CPI — */}
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <div className="tag tag-emerald" style={{ marginBottom: 14 }}>Why VAEA Flash</div>
            <h2 style={{ fontSize: 'clamp(1.6rem, 4vw, 2.2rem)', marginBottom: 12 }}>The Zero-CPI Flash Loan Standard</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '1rem', lineHeight: 1.8, maxWidth: 620, margin: '0 auto' }}>
              On Ethereum, ERC-3156 standardized flash loans. On Solana, VAEA Flash does the same — but with zero CPI overhead, making it strictly superior.
            </p>
          </div>

          <div className="grid-3" style={{ gap: 14, marginBottom: 32 }}>
            {[
              { icon: '⚡', title: 'The Lightest', desc: '98 bytes of state — 15× smaller than Marginfi. 5 accounts per IX. ~25K CU. Mathematically the minimum possible on Solana.', color: '#FF9060' },
              { icon: '🔓', title: 'Zero CPI', desc: 'No CPI consumed. Programs verify via PDA read (~2K CU). You keep all 4 CPI depth levels for your own logic.', color: '#29C1A2' },
              { icon: '🏎️', title: 'The Fastest', desc: 'borrowLocal() builds instructions in 0.1ms — 2000× faster than HTTP. executeLocal() sends a full TX in ~100ms.', color: '#823FFF' },
            ].map((f, i) => (
              <div key={f.title} className="card fade-in" style={{ animationDelay: `${i * 0.08}s`, border: `1.5px solid ${f.color}20`, textAlign: 'center', padding: '32px 24px' }}>
                <div style={{ fontSize: '2rem', marginBottom: 14 }}>{f.icon}</div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 10 }}>{f.title}</h3>
                <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.75 }}>{f.desc}</p>
              </div>
            ))}
          </div>

          <div className="grid-2" style={{ gap: 14, marginBottom: 64 }}>
            {[
              { icon: '🔗', title: 'Multi-Source Aggregator', desc: 'Aggregates Marginfi, Kamino, Save, and Jupiter Lend in real-time. The Smart Router compares ALL routes — direct and synthetic — and picks the cheapest. Splits across protocols when needed.', color: '#FF718F' },
              { icon: '🛠️', title: '11 SDK Features', desc: 'Turbo Mode, Simulate, Jito Bundles, Smart Retry, Warm Cache, Fee Guard, Auto Slippage, readFlashState, executeSmart, Multi-Token — production-grade tools built in.', color: '#8ECAE6' },
            ].map((f, i) => (
              <div key={f.title} className="card fade-in" style={{ animationDelay: `${(i + 3) * 0.08}s`, border: `1.5px solid ${f.color}20`, textAlign: 'center', padding: '32px 24px' }}>
                <div style={{ fontSize: '2rem', marginBottom: 14 }}>{f.icon}</div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 10 }}>{f.title}</h3>
                <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.75 }}>{f.desc}</p>
              </div>
            ))}
          </div>

          {/* — Comparison Table — */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div className="tag tag-purple" style={{ marginBottom: 14 }}>Protocol Comparison</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 12 }}>How VAEA Compares</h2>
          </div>

          <div className="vtable-wrap" style={{ marginBottom: 64 }}>
            <table className="vtable">
              <thead>
                <tr>
                  <th style={{ width: 160 }}>Metric</th>
                  <th style={{ background: 'var(--vaea-accent-light)' }}>VAEA Flash</th>
                  <th>Marginfi</th>
                  <th>Kamino</th>
                  <th>Save</th>
                  <th>Jupiter Lend</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { metric: 'State Size', vaea: '98 B', marginfi: '~4,000 B', kamino: '~2,000 B', save: '~1,500 B', jup: '~1,200 B' },
                  { metric: 'Accounts / IX', vaea: '5', marginfi: '11', kamino: '11', save: '11', jup: '9' },
                  { metric: 'CU per IX', vaea: '~25K', marginfi: '~80K', kamino: '~60K', save: '~50K', jup: '~45K' },
                  { metric: 'CPI Consumed', vaea: '0 ✨', marginfi: '1-2', kamino: '1', save: '1', jup: '1' },
                  { metric: 'Multi-Source', vaea: '✅', marginfi: '❌', kamino: '❌', save: '❌', jup: '❌' },
                  { metric: 'SDK Features', vaea: '11', marginfi: '1', kamino: '1', save: '1', jup: '1' },
                  { metric: 'Flash Fee', vaea: '2 bps', marginfi: '0', kamino: '~5 bps', save: '~5 bps', jup: '0' },
                ].map(row => (
                  <tr key={row.metric} style={{ cursor: 'default' }}>
                    <td style={{ fontWeight: 700, fontSize: '0.82rem' }}>{row.metric}</td>
                    <td style={{ fontWeight: 800, color: 'var(--emerald)', background: 'var(--vaea-accent-light)' }}>{row.vaea}</td>
                    <td style={{ color: 'var(--text-2)' }}>{row.marginfi}</td>
                    <td style={{ color: 'var(--text-2)' }}>{row.kamino}</td>
                    <td style={{ color: 'var(--text-2)' }}>{row.save}</td>
                    <td style={{ color: 'var(--text-2)' }}>{row.jup}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* — How Flash Loans Work — */}
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 12 }}>How It Works</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.8, maxWidth: 560, margin: '0 auto' }}>
              A flash loan executes in a single atomic Solana transaction. Borrow, use, repay — all instant and trustless.
            </p>
          </div>

          <div className="grid-3" style={{ gap: 14, marginBottom: 64 }}>
            {[
              { n: '1', title: 'Borrow', desc: 'Request any amount of any token. The Smart Router evaluates all routes across Marginfi, Kamino, Save, and Jupiter Lend — zero collateral, zero approval.', color: '#29C1A2' },
              { n: '2', title: 'Execute', desc: 'Your logic runs: DEX arbitrage, self-liquidation, collateral swap, leverage looping — anything that fits in a Solana transaction.', color: '#FF9060' },
              { n: '3', title: 'Repay', desc: 'Return the borrowed amount + fee (from 0.02% SDK). If repayment fails, everything reverts atomically. Zero risk.', color: '#823FFF' },
            ].map((s, i) => (
              <div key={s.n} className="fade-in" style={{ animationDelay: `${i * 0.1}s` }}>
                <div style={{ background: `${s.color}08`, border: `1.5px solid ${s.color}25`, borderRadius: 20, padding: '28px 24px', height: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 12, background: `${s.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1rem', color: s.color }}>{s.n}</div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{s.title}</h3>
                  </div>
                  <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.75 }}>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* — Built for Developers — */}
          <div className="grid-2" style={{ gap: 24, marginBottom: 64, alignItems: 'center' }}>
            <div>
              <div className="tag tag-purple" style={{ marginBottom: 14 }}>Developer Experience</div>
              <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 14 }}>3 Lines. Zero Overhead.</h2>
              <p style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.8, marginBottom: 20 }}>
                TypeScript SDK with 11 built-in features. Local instruction building in 0.1ms. Multi-source routing. Jito bundles. Smart retry. Everything you need — zero external dependencies.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {['TypeScript SDK', 'Zero-CPI Crate', 'REST API', '11 Features', '0.1ms Build'].map(t => (
                  <span key={t} className="tag tag-default">{t}</span>
                ))}
              </div>
            </div>
            <div className="code-block" style={{ fontSize: '0.82rem', lineHeight: 1.8 }}>
              <div style={{ color: 'var(--text-3)', marginBottom: 4 }}>{'// Zero-CPI flash loan — 3 lines'}</div>
              <div><span style={{ color: '#823FFF' }}>{'const'}</span> flash = <span style={{ color: '#823FFF' }}>{'new'}</span> <span style={{ color: '#29C1A2' }}>VaeaFlash</span>(connection, wallet);</div>
              <div><span style={{ color: '#823FFF' }}>{'await'}</span> flash.<span style={{ color: '#29C1A2' }}>execute</span>({'{'}</div>
              <div>&nbsp;&nbsp;token: <span style={{ color: '#FF9060' }}>{"'SOL'"}</span>, amount: <span style={{ color: '#FF9060' }}>1000</span>,</div>
              <div>&nbsp;&nbsp;onFunds: <span style={{ color: '#823FFF' }}>{'async'}</span> () {'=> ['}<span style={{ color: 'var(--text-3)' }}>myArbIx</span>{']'}</div>
              <div>{'}'});</div>
              <div style={{ color: 'var(--text-3)', marginTop: 8, fontSize: '0.72rem' }}>{'// Fee: 2 bps SDK | 0 CPI consumed | ~25K CU'}</div>
            </div>
          </div>

          {/* — Fee Tiers — */}
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div className="tag tag-orange" style={{ marginBottom: 14 }}>Fee Tiers</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 12 }}>Simple, Transparent Pricing</h2>
          </div>

          <div className="grid-3" style={{ gap: 14, marginBottom: 64 }}>
            {[
              { tier: 'SDK', fee: '2 bps', pct: '0.02%', desc: 'Bots, scripts, CLI tools', color: '#29C1A2', icon: '⚡' },
              { tier: 'UI', fee: '3 bps', pct: '0.03%', desc: 'Frontend dApps, dashboards', color: '#823FFF', icon: '🖥️' },
              { tier: 'Protocol', fee: '5 bps', pct: '0.05%', desc: 'On-chain CPI (Zero-CPI)', color: '#FF9060', icon: '🔗' },
            ].map((t, i) => (
              <div key={t.tier} className="card fade-in" style={{ animationDelay: `${i * 0.08}s`, border: `1.5px solid ${t.color}20`, textAlign: 'center', padding: '32px 24px' }}>
                <div style={{ fontSize: '1.8rem', marginBottom: 10 }}>{t.icon}</div>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: t.color, marginBottom: 4 }}>{t.pct}</div>
                <div style={{ fontSize: '0.88rem', fontWeight: 800, marginBottom: 8 }}>{t.tier} Tier — {t.fee}</div>
                <p style={{ color: 'var(--text-2)', fontSize: '0.82rem', lineHeight: 1.6 }}>{t.desc}</p>
              </div>
            ))}
          </div>

          {/* — Stats Banner — */}
          <div style={{ background: 'white', borderRadius: 24, border: '1px solid var(--border)', padding: '36px 40px', marginBottom: 64 }}>
            <div className="grid-4" style={{ gap: 20, textAlign: 'center' }}>
              {[
                { value: '90+ / 1,300+', label: 'Direct / Synthetic Tokens' },
                { value: '0.02%', label: 'SDK Fee' },
                { value: '11', label: 'SDK Features' },
                { value: 'Zero-CPI', label: 'Flash Loan Standard' },
              ].map(s => (
                <div key={s.label}>
                  <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--text)', marginBottom: 4 }}>{s.value}</div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-3)' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* — SDK Features — */}
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <div className="tag tag-purple" style={{ marginBottom: 14 }}>SDK Features</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 12 }}>Everything You Need, Built In</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.8, maxWidth: 560, margin: '0 auto' }}>
              Production-grade tools for bots, liquidators, and DeFi protocols — zero external dependencies.
            </p>
          </div>

          <div className="grid-3" style={{ gap: 14, marginBottom: 64 }}>
            {[
              { icon: '⚡', title: 'Turbo Mode', desc: 'Build instructions 100% locally in 0.1ms. No API, no HTTP, no network. 2,000× faster than standard SDK round-trips.', color: '#FF9060', link: '/flash/docs/turbo-mode' },
              { icon: '🔬', title: 'Simulation', desc: 'Dry-run any flash loan without risking SOL. Get exact compute units, logs, and error details before sending.', color: '#29C1A2', link: '/flash/docs/simulation' },
              { icon: '🔗', title: 'Multi-Token Flash', desc: 'Borrow multiple tokens in a single atomic TX with nested sandwich patterns. Cross-token arbitrage made simple.', color: '#823FFF', link: '/flash/docs/multi-token-flash' },
              { icon: '📊', title: 'Profitability Check', desc: 'Estimate all costs — VAEA fee, swap fees, priority fee, Jito tip — and get a send/wait/abort recommendation.', color: '#29C1A2', link: '/flash/docs/profitability-check' },
              { icon: '🔄', title: 'Smart Retry', desc: 'Automatic retry with blockhash refresh and adaptive priority fee escalation. Only retries transient failures.', color: '#FF718F', link: '/flash/docs/smart-retry' },
              { icon: '🛡️', title: 'Jito Bundles', desc: 'Send flash loans as private bundles via Jito Block Engine. Your TX stays invisible to MEV bots — zero exposure.', color: '#8ECAE6', link: '/flash/docs/jito-bundles' },
              { icon: '🔥', title: 'Warm Cache', desc: 'Background poller keeps capacity data hot. Eliminates cold-start penalty — first call is instant.', color: '#FF9060', link: '/flash/docs/warm-cache' },
              { icon: '🚧', title: 'Fee Guard', desc: 'Set a max fee threshold with maxFeeBps. If the fee exceeds your limit, the SDK auto-rejects before sending.', color: '#823FFF', link: '/flash/docs/fee-guard' },
              { icon: '🎯', title: 'Auto Slippage', desc: 'Dynamic slippage per route type and price impact. Three modes: auto, aggressive, and safe — no manual tuning.', color: '#FF718F', link: '/flash/docs/auto-slippage' },
              { icon: '🔓', title: 'readFlashState', desc: 'Read the FlashState PDA on-chain to verify an active flash loan. Zero-CPI composability for any program or dApp.', color: '#29C1A2', link: '/flash/docs/zero-cpi-integration' },
              { icon: '🧠', title: 'executeSmart', desc: 'Smart Router evaluates ALL paths — direct borrows across 4 protocols + synthetic via SOL/USDC/USDT bridge — and picks the cheapest.', color: '#823FFF', link: '/flash/docs/routing' },
            ].map((f, i) => (
              <Link key={f.title} href={f.link} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="card fade-in" style={{ animationDelay: `${i * 0.06}s`, border: `1.5px solid ${f.color}20`, padding: '24px 22px', height: '100%', transition: 'border-color 0.2s, transform 0.2s', cursor: 'pointer' }}
                  onMouseOver={e => { (e.currentTarget as HTMLElement).style.borderColor = `${f.color}60`; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
                  onMouseOut={e => { (e.currentTarget as HTMLElement).style.borderColor = `${f.color}20`; (e.currentTarget as HTMLElement).style.transform = 'translateY(0)'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <span style={{ fontSize: '1.4rem' }}>{f.icon}</span>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: 800 }}>{f.title}</h3>
                  </div>
                  <p style={{ color: 'var(--text-2)', fontSize: '0.82rem', lineHeight: 1.7, margin: 0 }}>{f.desc}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* — Zero-CPI Standard — LIVE — */}
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full, 999px)', background: 'var(--vaea-accent-light)', color: 'var(--emerald)', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>Live on Devnet</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 12 }}>The Zero-CPI Primitive</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.8, maxWidth: 560, margin: '0 auto' }}>
              The FlashState PDA is a passive, trustless proof that a flash loan is active. Any program can read it — zero CPI, ~2K CU.
            </p>
          </div>

          <div className="grid-2" style={{ gap: 20, marginBottom: 64 }}>
            <div style={{ background: 'linear-gradient(135deg, #29C1A208 0%, #823FFF06 100%)', border: '1.5px solid #29C1A225', borderRadius: 24, padding: '32px 28px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 16, right: 20, padding: '3px 10px', borderRadius: 999, background: 'var(--vaea-accent-light)', color: 'var(--emerald)', fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>✅ Live</div>
              <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>🔓</div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 10 }}>For On-Chain Programs</h3>
              <div className="code-block" style={{ fontSize: '0.75rem', lineHeight: 1.8, marginBottom: 16 }}>
                <div style={{ color: 'var(--text-3)' }}>{'// 1 line — verify flash loan, zero CPI'}</div>
                <div><span style={{ color: '#823FFF' }}>let</span> loan = <span style={{ color: '#29C1A2' }}>FlashLoan</span>::verify(</div>
                <div>&nbsp;&nbsp;&ctx.accounts.<span style={{ color: '#FF9060' }}>flash_state</span>,</div>
                <div>&nbsp;&nbsp;&ctx.accounts.<span style={{ color: '#FF9060' }}>sysvar_ix</span></div>
                <div>)?;</div>
                <div style={{ color: 'var(--text-3)', marginTop: 4 }}>{'// loan.amount, loan.tier, loan.payer'}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag tag-emerald">~2K CU</span>
                <span className="tag tag-default">Zero CPI depth</span>
                <span className="tag tag-default">vaea-flash-ctx crate</span>
              </div>
            </div>

            <div style={{ background: 'linear-gradient(135deg, #823FFF06 0%, #FF906006 100%)', border: '1.5px solid #823FFF20', borderRadius: 24, padding: '32px 28px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 16, right: 20, padding: '3px 10px', borderRadius: 999, background: 'var(--vaea-accent-light)', color: 'var(--emerald)', fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>✅ Live</div>
              <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>📡</div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 10 }}>For SDK / Frontend</h3>
              <div className="code-block" style={{ fontSize: '0.75rem', lineHeight: 1.8, marginBottom: 16 }}>
                <div style={{ color: 'var(--text-3)' }}>{'// Read FlashState on-chain — 1 RPC call'}</div>
                <div><span style={{ color: '#823FFF' }}>const</span> state = <span style={{ color: '#823FFF' }}>await</span> flash.<span style={{ color: '#29C1A2' }}>readFlashState</span>(</div>
                <div>&nbsp;&nbsp;payer, tokenMint</div>
                <div>);</div>
                <div style={{ color: 'var(--text-3)', marginTop: 4 }}>{'// state.active, state.amount, state.tier'}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="tag tag-purple">TypeScript SDK</span>
                <span className="tag tag-default">~30ms</span>
                <span className="tag tag-default">readFlashState()</span>
              </div>
            </div>
          </div>

          {/* — R&D — vSOL — */}
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full, 999px)', background: '#823FFF10', color: '#823FFF', fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>R&D</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.9rem)', marginBottom: 12 }}>What&apos;s Next</h2>
          </div>

          <div style={{ maxWidth: 600, margin: '0 auto 64px', background: 'linear-gradient(135deg, #29C1A206 0%, #FF718F06 100%)', border: '1.5px solid #29C1A220', borderRadius: 24, padding: '32px 28px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 16, right: 20, padding: '3px 10px', borderRadius: 999, background: '#823FFF15', color: '#823FFF', fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Planned</div>
            <div style={{ fontSize: '1.6rem', marginBottom: 12 }}>✨</div>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 10 }}>vSOL — Unlimited Flash Loans</h3>
            <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', lineHeight: 1.8, marginBottom: 16 }}>
              Mint synthetic vSOL during a flash loan, burn at the end — net supply change = 0.
              No pool to drain, no congestion, unlimited capacity. VAEA becomes the source of liquidity, not just an aggregator.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="tag tag-emerald">Zero congestion</span>
              <span className="tag tag-default">Backwards compatible</span>
              <span className="tag tag-default">Yield-bearing LST</span>
            </div>
          </div>

          {/* — CTA — */}
          <div style={{ textAlign: 'center', padding: '0 0 64px' }}>
            <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: 12 }}>Build with the Zero-CPI Standard</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.8, maxWidth: 480, margin: '0 auto 24px' }}>
              98 bytes. 5 accounts. 2 bps. 11 SDK features. Start building the lightest flash loans on Solana.
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href="/flash/docs" className="btn btn-dark">Read the Docs</Link>
              <Link href="/flash/docs/zero-cpi-integration" className="btn btn-ghost">Zero-CPI Guide</Link>
            </div>
          </div>

        </div>
      </section>

      {/* ═══ Footer ═══ */}
      <footer style={{ padding: '28px 0', borderTop: '1px solid rgba(0,0,0,0.04)' }}>
        <div className="mx" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: 500 }}>© 2026 VAEA Protocol</span>
          <div style={{ display: 'flex', gap: 20 }}>
            {[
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
    </div>
  );
}
