'use client';
import { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import TokenIcon from '@/components/TokenIcon';
import Navbar from '@/components/layout/Navbar';
import type { TokenCapacity, ResolvedRoute, MatrixTokenEntry } from '@/lib/api';
import { API_URL } from '@/lib/api';
import { SUPPORTED_TOKENS, formatAmount, formatPct, formatUsd } from '@/lib/constants';

const HeroScene = dynamic(() => import('@/components/three/HeroOrb'), { ssr: false });

// ═══════════════════════════════════════════════════════════
//  Fallback data
// ═══════════════════════════════════════════════════════════
const FALLBACK_TOKENS: TokenCapacity[] = SUPPORTED_TOKENS.map(t => ({
  symbol: t.symbol, mint: '', name: t.name, decimals: t.decimals,
  route_type: t.route === 'direct' ? 'direct' as const : 'synthetic' as const,
  source_protocol: 'marginfi', swap_protocol: undefined,
  max_amount: 0, max_amount_usd: 0,
  fee_sdk: { bps: 2, pct: 0.02, total_pct: t.route === 'direct' ? 0.02 : 0.12 },
  fee_ui: { bps: 3, pct: 0.03, total_pct: t.route === 'direct' ? 0.03 : 0.13 },
  status: 'available' as const, updated_at: Date.now() / 1000,
}));

type FilterMode = 'all' | 'direct' | 'synthetic' | 'lst' | 'stablecoin' | 'meme';
const LST_SYMBOLS = ['mSOL', 'JitoSOL', 'JupSOL', 'bSOL', 'INF', 'laineSOL'];
const STABLE_SYMBOLS = ['USDC', 'USDT', 'PYUSD', 'USDS', 'USD1', 'USDG', 'EURC'];
const MEME_SYMBOLS = ['BONK', 'WIF', 'TRUMP', 'PENGU'];

export default function FlashDashboard() {
  const [tokens, setTokens] = useState<TokenCapacity[]>(FALLBACK_TOKENS);
  const [matrix, setMatrix] = useState<MatrixTokenEntry[]>([]);
  const [search, setSearch] = useState('');
  const [showCount, setShowCount] = useState(24);
  const [sortKey, setSortKey] = useState<'symbol' | 'fee' | 'capacity' | 'price'>('capacity');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [simToken, setSimToken] = useState('SOL');
  const [simAmount, setSimAmount] = useState('1000');
  const [simRoute, setSimRoute] = useState<ResolvedRoute | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  // Synthetic search
  const [synthSearch, setSynthSearch] = useState('');
  const [synthRoute, setSynthRoute] = useState<ResolvedRoute | null>(null);
  const [synthLoading, setSynthLoading] = useState(false);
  const [synthChecked, setSynthChecked] = useState(false);

  // Fetch capacity
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/v1/capacity`);
        if (res.ok) {
          const d = await res.json();
          if (d.tokens?.length) {
            // Keep ALL tokens from the API — both known & discovered
            const knownBySymbol = new Map(SUPPORTED_TOKENS.map(t => [t.symbol.toLowerCase(), t]));
            const enriched = d.tokens.map((t: TokenCapacity) => {
              const known = knownBySymbol.get(t.symbol.toLowerCase());
              if (known && (!t.name || t.name === 'Unknown Token')) {
                return { ...t, name: known.name };
              }
              return t;
            })
            // Filter out raw mint addresses as symbols (32+ chars) AND tokens with $0 liq AND no name
            .filter((t: TokenCapacity) => {
              // Always keep known tokens from our curated list
              if (knownBySymbol.has(t.symbol.toLowerCase())) return true;
              // Token must have a real name (not 'Unknown Token')
              const hasName = t.name && t.name !== 'Unknown Token';
              // Symbol must look human-readable (not a pubkey: short + no '...')
              const hasFriendlySymbol = t.symbol.length < 12 && !t.symbol.includes('...');
              // Exclude false positives: SPL Single Pool tokens, Kamino LPs, exotic zero-liq tokens
              const isSPLSinglePool = (t.name || '').startsWith('SPL Single Pool');
              const isKaminoLP = /^k[A-Z]+-[A-Z]+/.test(t.symbol);
              const blacklisted = ['EURCV', 'FBTC', 'USDCV', 'wstUSR'].includes(t.symbol);
              if (isSPLSinglePool || isKaminoLP || blacklisted) return false;
              // Must have both a name and a readable symbol
              return hasName && hasFriendlySymbol;
            });
            if (enriched.length) setTokens(enriched);
          }
        }
      } catch {}
    };
    load();
    const iv = setInterval(load, 10_000);
    return () => clearInterval(iv);
  }, []);

  // Fetch matrix
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/v1/matrix`);
        if (res.ok) { const d = await res.json(); if (d.tokens?.length) setMatrix(d.tokens); }
      } catch {}
    })();
  }, []);

  // Simulator — fetch route
  useEffect(() => {
    const amt = parseFloat(simAmount);
    if (!amt || amt <= 0 || !simToken) { setSimRoute(null); return; }
    setSimLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/v1/route?token=${encodeURIComponent(simToken)}&amount=${amt}&tier=sdk`);
        if (res.ok) setSimRoute(await res.json());
        else setSimRoute(null);
      } catch { setSimRoute(null); }
      setSimLoading(false);
    }, 500);
    return () => clearTimeout(t);
  }, [simToken, simAmount]);

  // Synthetic token search
  useEffect(() => {
    if (!synthSearch || synthSearch.length < 2) { setSynthRoute(null); setSynthChecked(false); return; }
    setSynthLoading(true);
    setSynthChecked(false);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/v1/route?token=${encodeURIComponent(synthSearch)}&amount=1000&tier=sdk`);
        if (res.ok) { setSynthRoute(await res.json()); }
        else { setSynthRoute(null); }
      } catch { setSynthRoute(null); }
      setSynthLoading(false);
      setSynthChecked(true);
    }, 600);
    return () => clearTimeout(t);
  }, [synthSearch]);

  // Computed stats
  const totalLiq = useMemo(() => tokens.reduce((s, t) => s + t.max_amount_usd, 0), [tokens]);
  const directCount = tokens.filter(t => t.route_type === 'direct').length;
  const activeCount = tokens.filter(t => t.max_amount > 0).length;

  // Compute price per token from capacity
  const priceMap = useMemo(() => {
    const m: Record<string, number> = {};
    for (const t of tokens) {
      if (t.max_amount > 0 && t.max_amount_usd > 0) m[t.symbol] = t.max_amount_usd / t.max_amount;
    }
    return m;
  }, [tokens]);

  // Filter & sort
  const filtered = useMemo(() => {
    return tokens
      .filter(t => {
        if (filter === 'direct') return t.route_type === 'direct';
        if (filter === 'synthetic') return t.route_type === 'synthetic';
        if (filter === 'lst') return LST_SYMBOLS.includes(t.symbol);
        if (filter === 'stablecoin') return STABLE_SYMBOLS.includes(t.symbol);
        if (filter === 'meme') return MEME_SYMBOLS.includes(t.symbol);
        return true;
      })
      .filter(t => !search || t.symbol.toLowerCase().includes(search.toLowerCase()) || (t.name || '').toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => {
        if (sortKey === 'fee') return a.fee_sdk.total_pct - b.fee_sdk.total_pct;
        if (sortKey === 'capacity') return b.max_amount_usd - a.max_amount_usd;
        if (sortKey === 'price') return (priceMap[b.symbol] || 0) - (priceMap[a.symbol] || 0);
        return a.symbol.localeCompare(b.symbol);
      });
  }, [tokens, filter, search, sortKey, priceMap]);

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />

      {/* ═══ Hero ═══ */}
      <section style={{ position: 'relative', overflow: 'hidden' }}>
        <div className="mx grid-hero" style={{ minHeight: 520, gap: 20 }}>
          <div className="fade-in">
            <div className="tag tag-emerald" style={{ marginBottom: 16 }}>Zero-CPI Flash Loan Aggregator</div>
            <h1 style={{ fontSize: 'clamp(2.8rem, 5.5vw, 4rem)', marginBottom: 16 }}>
              The Lightest<br />Flash Loan
            </h1>
            <p style={{ fontSize: '1.05rem', color: 'var(--text-2)', maxWidth: 420, marginBottom: 28, lineHeight: 1.7 }}>
              <strong style={{ color: 'var(--text)' }}>99 bytes</strong> of state.{' '}
              <strong style={{ color: 'var(--text)' }}>5 accounts</strong> per IX.{' '}
              From <strong style={{ color: 'var(--emerald)' }}>0.02%</strong> fee.{' '}
              Aggregates Marginfi, Kamino & Jupiter Lend in one atomic TX.
            </p>
            <div className="hero-buttons" style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
              <Link href="/flash/docs" className="btn btn-dark">Get Started</Link>
              <a href="#simulator" className="btn btn-ghost">Simulate ↓</a>
            </div>
            <div className="hero-stats" style={{ display: 'flex', gap: 20, fontSize: '0.82rem', color: 'var(--text-3)' }}>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>{activeCount}</strong> direct tokens</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>Any SPL</strong> synthetic</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>3</strong> lending protocols</span>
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

      {/* ═══ Live Stats ═══ */}
      <section style={{ paddingBottom: 12 }}>
        <div className="mx">
          <div style={{ background: 'white', borderRadius: 20, border: '1px solid var(--border)', padding: '20px 28px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, textAlign: 'center' }}>
              {[
                { value: totalLiq > 0 ? formatUsd(totalLiq) : '—', label: 'Total Liquidity', color: 'var(--emerald)' },
                { value: `${activeCount}/${tokens.length}`, label: 'Active Tokens', color: 'var(--text)' },
                { value: '0.02%', label: 'Min SDK Fee', color: 'var(--emerald)' },
                { value: 'Marginfi · Kamino · Jupiter Lend', label: 'Aggregated Protocols', color: 'var(--text)', small: true },
              ].map((s: any) => (
                <div key={s.label}>
                  <div style={{ fontSize: s.small ? '0.82rem' : '1.4rem', fontWeight: 900, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Smart Simulator ═══ */}
      <section id="simulator" style={{ paddingBottom: 40 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div className="tag tag-emerald" style={{ marginBottom: 12 }}>Smart Router</div>
            <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: 8 }}>Flash Loan Simulator</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', maxWidth: 520, margin: '0 auto' }}>
              The Smart Router evaluates every path across <strong>Marginfi, Kamino & Jupiter Lend</strong> — direct & synthetic — and picks the cheapest route.
            </p>
          </div>

          <div style={{ maxWidth: 720, margin: '0 auto' }}>
            <div style={{ background: 'white', borderRadius: 24, border: '1.5px solid var(--border)', padding: '28px', boxShadow: 'var(--shadow-sm)' }}>
              {/* Token + Amount */}
              <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 14, marginBottom: 16 }}>
                <div>
                  <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Token</label>
                  <div style={{ position: 'relative' }}>
                    <div style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
                      <TokenIcon symbol={simToken} size={24} index={0} logoUrl={tokens.find(t => t.symbol === simToken)?.logo_uri} mint={tokens.find(t => t.symbol === simToken)?.mint} />
                    </div>
                    <select value={simToken} onChange={e => setSimToken(e.target.value)} style={{
                      width: '100%', height: 52, borderRadius: 14, border: '1.5px solid var(--border)',
                      background: 'var(--bg)', paddingLeft: 44, paddingRight: 16,
                      fontFamily: 'Outfit', fontWeight: 700, fontSize: '1rem', cursor: 'pointer', appearance: 'none', color: 'var(--text)',
                    }}>
                      {tokens.filter((t, i, arr) => arr.findIndex(x => x.symbol === t.symbol) === i).map((t, i) => (
                        <option key={`${t.symbol}-${t.mint || i}`} value={t.symbol}>{t.symbol} — {t.name || 'Token'}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Amount</label>
                  <input className="input" type="number" value={simAmount} onChange={e => setSimAmount(e.target.value)}
                    style={{ fontSize: '1.2rem', fontWeight: 900, height: 52, borderRadius: 14 }} />
                </div>
              </div>

              {/* Quick amounts */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                {['100', '1000', '10000', '100000'].map(a => (
                  <button key={a} onClick={() => setSimAmount(a)} style={{
                    flex: 1, padding: '7px 0', borderRadius: 10,
                    border: simAmount === a ? '1.5px solid var(--emerald)' : '1px solid var(--border)',
                    background: simAmount === a ? 'var(--vaea-accent-light)' : 'transparent',
                    color: simAmount === a ? 'var(--emerald)' : 'var(--text-2)',
                    fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', fontFamily: 'Outfit', transition: 'all 0.15s',
                  }}>
                    {formatAmount(Number(a), 0)}
                  </button>
                ))}
              </div>

              {/* Route Result */}
              {simLoading ? (
                <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-3)' }}>
                  <div style={{ width: 24, height: 24, border: '3px solid var(--border)', borderTopColor: 'var(--emerald)', borderRadius: '50%', margin: '0 auto 8px', animation: 'spin 0.6s linear infinite' }} />
                  Analyzing routes across 3 protocols...
                </div>
              ) : simRoute ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <TokenIcon symbol={simToken} size={32} index={0} />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '1rem' }}>{formatAmount(Number(simAmount))} {simToken}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>≈ {formatUsd(simRoute.amount_usd)}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className={`tag ${Object.keys(simRoute.strategy)[0] === 'direct' ? 'tag-emerald' : 'tag-purple'}`}>
                        {Object.keys(simRoute.strategy)[0]}
                      </span>
                      <span className="tag tag-default">{simRoute.candidates.length} routes</span>
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg)', borderRadius: 14, padding: '14px 16px', marginBottom: 14, fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
                    💡 {simRoute.reasoning}
                  </div>

                  <div style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                    Top Routes
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {simRoute.candidates.slice(0, 5).map((c, i) => {
                      const isWinner = i === 0 && c.feasible;
                      return (
                        <div key={i} style={{
                          display: 'grid', gridTemplateColumns: '1fr auto auto auto',
                          gap: 12, alignItems: 'center', padding: '10px 14px', borderRadius: 12,
                          background: isWinner ? 'var(--vaea-accent-light)' : 'var(--bg)',
                          border: isWinner ? '1.5px solid var(--emerald)' : '1px solid transparent',
                          fontSize: '0.82rem',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {isWinner && <span style={{ color: 'var(--emerald)', fontWeight: 900 }}>★</span>}
                            <span style={{ fontWeight: 700 }}>{c.protocol.replace('_', ' ')}</span>
                            {c.bridge_token && <span style={{ color: 'var(--text-3)' }}>via {c.bridge_token}</span>}
                          </div>
                          <span className={`tag ${c.strategy_type === 'direct' ? 'tag-emerald' : 'tag-purple'}`} style={{ fontSize: '0.65rem' }}>
                            {c.strategy_type}
                          </span>
                          <span style={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{c.total_cost_bps} bps</span>
                          <span style={{ color: c.feasible ? 'var(--emerald)' : 'var(--text-3)', fontWeight: 700, fontSize: '0.75rem' }}>
                            {c.feasible ? '✓' : `${formatAmount(c.available_liquidity)} avail`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-3)', fontSize: '0.85rem', background: 'var(--bg)', borderRadius: 14 }}>
                  Enter an amount to simulate the Smart Router
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Token Grid ═══ */}
      <section id="tokens" style={{ paddingBottom: 48 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div className="tag tag-purple" style={{ marginBottom: 12 }}>Live Data — {filtered.length} Tokens</div>
            <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: 8 }}>Direct Flash Loan Tokens</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', maxWidth: 500, margin: '0 auto' }}>
              Tokens available directly from <strong>Marginfi, Kamino & Jupiter Lend</strong>. Real-time liquidity & pricing.
            </p>
          </div>

          {/* Filters + Search */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {([
                { key: 'all', label: 'All' },
                { key: 'direct', label: 'Direct' },
                { key: 'lst', label: 'LSTs' },
                { key: 'stablecoin', label: 'Stables' },
                { key: 'meme', label: 'Meme' },
              ] as { key: FilterMode; label: string }[]).map(f => (
                <button key={f.key} onClick={() => setFilter(f.key)} style={{
                  padding: '6px 14px', borderRadius: 20,
                  border: filter === f.key ? '1.5px solid var(--emerald)' : '1px solid var(--border)',
                  background: filter === f.key ? 'var(--vaea-accent-light)' : 'white',
                  color: filter === f.key ? 'var(--emerald)' : 'var(--text-2)',
                  fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer', fontFamily: 'Outfit', transition: 'all 0.15s',
                }}>
                  {f.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select value={sortKey} onChange={e => setSortKey(e.target.value as any)} style={{
                padding: '6px 12px', borderRadius: 10, border: '1px solid var(--border)',
                fontFamily: 'Outfit', fontWeight: 600, fontSize: '0.75rem', color: 'var(--text-2)', cursor: 'pointer', background: 'white',
              }}>
                <option value="capacity">↓ Liquidity</option>
                <option value="fee">↓ Fee</option>
                <option value="price">↓ Price</option>
                <option value="symbol">A → Z</option>
              </select>
              <div style={{ position: 'relative' }}>
                <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)}
                  style={{ width: 160, height: 32, borderRadius: 10, border: '1px solid var(--border)', paddingLeft: 32, fontSize: '0.78rem', fontFamily: 'Outfit', background: 'white' }} />
              </div>
            </div>
          </div>

          {/* Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {filtered.slice(0, showCount).map((t, i) => {
              const isDirect = t.route_type === 'direct';
              const price = priceMap[t.symbol];
              const matrixEntry = matrix.find(m => m.symbol === t.symbol);
              const protocols = matrixEntry ? Object.entries(matrixEntry.liquidity).filter(([, v]) => v > 0) : [];

              return (
                <Link key={`${t.symbol}-${t.mint || i}`} href={`/flash/${t.symbol}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="fade-in" style={{
                    animationDelay: `${Math.min(i * 0.03, 0.6)}s`,
                    background: 'white', borderRadius: 18, padding: '18px 20px',
                    border: '1.5px solid var(--border)', cursor: 'pointer',
                    transition: 'all 0.2s var(--ease)', height: '100%',
                  }}
                    onMouseOver={e => { e.currentTarget.style.borderColor = isDirect ? 'var(--emerald)' : '#823FFF'; e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                    onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <TokenIcon symbol={t.symbol} size={36} index={i} mint={t.mint} logoUrl={t.logo_uri} />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{t.symbol}</div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-3)' }}>{t.name || 'Token'}</div>
                        </div>
                      </div>
                      <span className={`tag ${isDirect ? 'tag-emerald' : 'tag-purple'}`} style={{ fontSize: '0.6rem' }}>
                        {isDirect ? 'Direct' : 'Synthetic'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Fee</div>
                        <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--emerald)' }}>
                          {isDirect ? '0.02%' : `~${t.fee_sdk.total_pct.toFixed(2)}%`}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Liquidity</div>
                        <div style={{ fontWeight: 800, fontSize: '0.85rem' }}>
                          {t.max_amount_usd > 0 ? formatUsd(t.max_amount_usd) : '—'}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Price</div>
                        <div style={{ fontWeight: 800, fontSize: '0.85rem' }}>
                          {price ? `$${price >= 1 ? price.toFixed(2) : price >= 0.001 ? price.toFixed(4) : price.toExponential(2)}` : '—'}
                        </div>
                      </div>
                    </div>

                    {protocols.length > 0 && (
                      <div style={{ marginTop: 10, display: 'flex', gap: 4 }}>
                        {protocols.slice(0, 4).map(([proto]) => (
                          <span key={proto} style={{
                            padding: '2px 8px', borderRadius: 6, background: 'var(--bg)',
                            fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-3)',
                            textTransform: 'capitalize',
                          }}>
                            {proto.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Show More / Show Less */}
          {filtered.length > 24 && (
            <div style={{ textAlign: 'center', marginTop: 20 }}>
              {showCount < filtered.length ? (
                <button onClick={() => setShowCount(c => Math.min(c + 24, filtered.length))} style={{
                  padding: '10px 32px', borderRadius: 14,
                  border: '1.5px solid var(--emerald)', background: 'var(--vaea-accent-light)',
                  color: 'var(--emerald)', fontWeight: 800, fontSize: '0.85rem',
                  cursor: 'pointer', fontFamily: 'Outfit', transition: 'all 0.2s',
                }}>
                  Show More ({filtered.length - showCount} remaining)
                </button>
              ) : (
                <button onClick={() => setShowCount(24)} style={{
                  padding: '10px 32px', borderRadius: 14,
                  border: '1px solid var(--border)', background: 'white',
                  color: 'var(--text-2)', fontWeight: 700, fontSize: '0.82rem',
                  cursor: 'pointer', fontFamily: 'Outfit', transition: 'all 0.2s',
                }}>
                  Show Less
                </button>
              )}
              <div style={{ fontSize: '0.72rem', color: 'var(--text-3)', marginTop: 6 }}>
                Showing {Math.min(showCount, filtered.length)} of {filtered.length} tokens
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ═══ Synthetic Token Search ═══ */}
      <section id="synthetic" style={{ paddingBottom: 64 }}>
        <div className="mx">
          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            <div style={{
              background: 'linear-gradient(135deg, #823FFF08 0%, #29C1A208 100%)',
              borderRadius: 24, border: '1.5px solid #823FFF20', padding: '32px 28px',
            }}>
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div className="tag tag-purple" style={{ marginBottom: 10 }}>Any SPL Token</div>
                <h2 style={{ fontSize: '1.4rem', marginBottom: 8 }}>Synthetic Flash Loans</h2>
                <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', lineHeight: 1.7, maxWidth: 480, margin: '0 auto' }}>
                  Can&apos;t find your token above? <strong>Any SPL token with Jupiter liquidity</strong> can be flash-loaned via synthetic routing. VAEA borrows SOL, swaps to your token, and swaps back to repay — all in one atomic transaction.
                </p>
              </div>

              {/* Search input */}
              <div style={{ position: 'relative', marginBottom: 16 }}>
                <svg style={{ position: 'absolute', left: 18, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                <input
                  placeholder="Search any SPL token — RENDER, PEPE, WEN, BOME..."
                  value={synthSearch}
                  onChange={e => setSynthSearch(e.target.value)}
                  style={{
                    width: '100%', height: 52, borderRadius: 16, border: '1.5px solid var(--border)',
                    paddingLeft: 48, fontSize: '1rem', fontFamily: 'Outfit', background: 'white',
                  }}
                />
              </div>

              {/* Result */}
              {synthLoading ? (
                <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-3)' }}>
                  <div style={{ width: 20, height: 20, border: '3px solid var(--border)', borderTopColor: '#823FFF', borderRadius: '50%', margin: '0 auto 6px', animation: 'spin 0.6s linear infinite' }} />
                  <span style={{ fontSize: '0.82rem' }}>Checking synthetic route for &quot;{synthSearch}&quot;...</span>
                </div>
              ) : synthChecked && synthSearch ? (
                synthRoute && synthRoute.candidates.length > 0 ? (
                  <div style={{ background: 'white', borderRadius: 16, padding: '20px', border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <TokenIcon symbol={synthRoute.token_symbol || synthSearch} size={36} index={0} />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: '1rem' }}>{synthRoute.token_symbol || synthSearch}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>≈ {formatUsd(synthRoute.amount_usd)} for 1K tokens</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <span className="tag tag-emerald">✓ Available</span>
                        <span className="tag tag-purple">Synthetic</span>
                      </div>
                    </div>
                    <div style={{ background: 'var(--bg)', borderRadius: 12, padding: '12px 14px', marginBottom: 12, fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.6 }}>
                      💡 {synthRoute.reasoning}
                    </div>
                    <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', marginBottom: 6 }}>Best Routes</div>
                    {synthRoute.candidates.slice(0, 3).map((c, i) => (
                      <div key={i} style={{
                        display: 'flex', justifyContent: 'space-between', padding: '6px 0',
                        borderBottom: i < 2 ? '1px solid var(--border)' : 'none', fontSize: '0.82rem',
                      }}>
                        <span><strong>{c.protocol.replace('_', ' ')}</strong> {c.bridge_token && <span style={{ color: 'var(--text-3)' }}>via {c.bridge_token}</span>}</span>
                        <span style={{ fontWeight: 800, color: c.feasible ? 'var(--emerald)' : 'var(--text-3)' }}>{c.total_cost_bps} bps {c.feasible ? '✓' : ''}</span>
                      </div>
                    ))}
                    <Link href={`/flash/${synthRoute.token_symbol || synthSearch}`} className="btn btn-dark" style={{ width: '100%', marginTop: 14, textAlign: 'center', display: 'block' }}>
                      View Full Details →
                    </Link>
                  </div>
                ) : (
                  <div style={{ background: 'white', borderRadius: 16, padding: '20px', border: '1px solid #FF718F30', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.3rem', marginBottom: 8 }}>🔗</div>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', marginBottom: 6 }}>
                      &quot;{synthSearch}&quot; — Synthetic Route via Jupiter
                    </div>
                    <p style={{ color: 'var(--text-2)', fontSize: '0.82rem', lineHeight: 1.7, maxWidth: 400, margin: '0 auto 12px' }}>
                      This token can be flash-loaned via synthetic routing if Jupiter has liquidity for it. The Smart Router will automatically find the best SOL → {synthSearch} swap path.
                    </p>
                    <div className="code-block" style={{ fontSize: '0.72rem', lineHeight: 1.8, textAlign: 'left', maxWidth: 380, margin: '0 auto' }}>
                      <div style={{ color: 'var(--text-3)' }}>{'// Flash loan any token'}</div>
                      <div><span style={{ color: '#823FFF' }}>await</span> flash.<span style={{ color: '#29C1A2' }}>execute</span>{'({'}</div>
                      <div>&nbsp;&nbsp;token: <span style={{ color: '#FF9060' }}>{`'${synthSearch.toUpperCase()}'`}</span>,</div>
                      <div>&nbsp;&nbsp;amount: <span style={{ color: '#FF9060' }}>1000</span>,</div>
                      <div>&nbsp;&nbsp;onFunds: <span style={{ color: '#823FFF' }}>async</span> () {'=> ['}<span style={{ color: 'var(--text-3)' }}>yourIx</span>{']'}</div>
                      <div>{'}'});</div>
                    </div>
                  </div>
                )
              ) : null}

              {!synthSearch && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {['RENDER', 'GALA', 'GRASS', 'WEN', 'BOME', 'POPCAT', 'MEW', 'SAMO', 'GMT', 'STEP'].map(s => (
                    <button key={s} onClick={() => setSynthSearch(s)} style={{
                      padding: '5px 14px', borderRadius: 20, border: '1px solid var(--border)',
                      background: 'white', fontFamily: 'Outfit', fontWeight: 700, fontSize: '0.75rem',
                      cursor: 'pointer', color: 'var(--text-2)', transition: 'all 0.15s',
                    }}
                      onMouseOver={e => { e.currentTarget.style.borderColor = '#823FFF'; e.currentTarget.style.color = '#823FFF'; }}
                      onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-2)'; }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Why VAEA ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div className="tag tag-emerald" style={{ marginBottom: 12 }}>Why VAEA Flash</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.8rem)', marginBottom: 8 }}>Built for Performance</h2>
          </div>

          <div className="grid-3" style={{ gap: 14, marginBottom: 24 }}>
            {[
              { icon: '⚡', title: 'Lightest On-Chain', desc: '99 bytes state · 5 accounts · ~25K CU. The mathematical minimum.', color: '#FF9060' },
              { icon: '🔓', title: 'Zero CPI', desc: 'Keeps all 4 CPI depth levels. Programs verify via PDA read (~2K CU).', color: '#29C1A2' },
              { icon: '🏎️', title: '0.1ms Build', desc: 'Local instruction building. No HTTP. 2,000× faster than API calls.', color: '#823FFF' },
            ].map((f, i) => (
              <div key={f.title} className="card fade-in" style={{ animationDelay: `${i * 0.08}s`, border: `1.5px solid ${f.color}20`, textAlign: 'center', padding: '24px 20px' }}>
                <div style={{ fontSize: '1.6rem', marginBottom: 10 }}>{f.icon}</div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: 6 }}>{f.title}</h3>
                <p style={{ color: 'var(--text-2)', fontSize: '0.8rem', lineHeight: 1.7 }}>{f.desc}</p>
              </div>
            ))}
          </div>

          {/* Quick code */}
          <div className="grid-2" style={{ gap: 20, alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 900, marginBottom: 10 }}>3 Lines. 3 SDKs.</h3>
              <p style={{ color: 'var(--text-2)', fontSize: '0.85rem', lineHeight: 1.7, marginBottom: 14 }}>
                TypeScript, Rust & Python. 11 features. Turbo Mode. Jito Bundles. Smart Retry.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {['TypeScript', 'Rust', 'Python', '11 Features'].map(t => (
                  <span key={t} className="tag tag-default">{t}</span>
                ))}
              </div>
            </div>
            <div className="code-block" style={{ fontSize: '0.82rem', lineHeight: 1.8 }}>
              <div style={{ color: 'var(--text-3)', marginBottom: 4 }}>{'// Flash loan — 3 lines'}</div>
              <div><span style={{ color: '#823FFF' }}>const</span> flash = <span style={{ color: '#823FFF' }}>new</span> <span style={{ color: '#29C1A2' }}>VaeaFlash</span>(connection, wallet);</div>
              <div><span style={{ color: '#823FFF' }}>await</span> flash.<span style={{ color: '#29C1A2' }}>execute</span>{'({'}</div>
              <div>&nbsp;&nbsp;token: <span style={{ color: '#FF9060' }}>{"'SOL'"}</span>, amount: <span style={{ color: '#FF9060' }}>1000</span>,</div>
              <div>&nbsp;&nbsp;onFunds: <span style={{ color: '#823FFF' }}>async</span> () {'=> ['}<span style={{ color: 'var(--text-3)' }}>myArbIx</span>{']'}</div>
              <div>{'}'});</div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Fee Tiers ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <h2 style={{ fontSize: 'clamp(1.2rem, 3vw, 1.6rem)', marginBottom: 8 }}>Transparent Pricing</h2>
          </div>
          <div className="grid-3" style={{ gap: 14 }}>
            {[
              { tier: 'SDK', pct: '0.02%', desc: 'Bots, scripts, CLI', color: '#29C1A2', icon: '⚡' },
              { tier: 'UI', pct: '0.03%', desc: 'Frontend dApps', color: '#823FFF', icon: '🖥️' },
              { tier: 'Protocol', pct: '0.05%', desc: 'On-chain CPI', color: '#FF9060', icon: '🔗' },
            ].map(t => (
              <div key={t.tier} className="card" style={{ border: `1.5px solid ${t.color}20`, textAlign: 'center', padding: '20px 18px' }}>
                <div style={{ fontSize: '1.3rem', marginBottom: 6 }}>{t.icon}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 900, color: t.color, marginBottom: 2 }}>{t.pct}</div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, marginBottom: 4 }}>{t.tier} Tier</div>
                <p style={{ color: 'var(--text-2)', fontSize: '0.72rem' }}>{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ CTA ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 'clamp(1.3rem, 3.5vw, 1.7rem)', marginBottom: 10 }}>Start Building with Zero-CPI</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.7, maxWidth: 420, margin: '0 auto 18px' }}>
            99 bytes. 5 accounts. 2 bps. 3 SDKs. Start building.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/flash/docs" className="btn btn-dark">Read the Docs</Link>
            <Link href="/flash/docs/zero-cpi-integration" className="btn btn-ghost">Zero-CPI Guide</Link>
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
              { label: 'GitHub', href: 'https://github.com/vaea-protocol/vaea-flash' },
            ].map(l => (
              <a key={l.label} href={l.href} style={{ color: 'var(--text-3)', fontSize: '0.78rem', textDecoration: 'none', fontWeight: 500 }}>{l.label}</a>
            ))}
          </div>
        </div>
      </footer>

      <style jsx>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
