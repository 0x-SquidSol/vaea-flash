'use client';
import { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import TokenIcon from '@/components/TokenIcon';
import TokenSelector from '@/components/TokenSelector';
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
  route_type: 'direct' as TokenCapacity['route_type'],
  source_protocol: 'marginfi',
  max_amount: 0, max_amount_usd: 0,
  fee_sdk: { bps: 2, pct: 0.02, total_pct: 0.02 },
  fee_ui: { bps: 2, pct: 0.02, total_pct: 0.02 },
  status: 'available' as const, updated_at: Date.now() / 1000,
}));

type FilterMode = 'all' | 'direct' | 'lst' | 'stablecoin';
const LST_SYMBOLS = ['mSOL', 'JitoSOL', 'JupSOL', 'bSOL', 'BNSOL'];
const STABLE_SYMBOLS = ['USDC', 'USDT'];

// Protocol health state from /v1/health
interface ProtocolStatus {
  status: string;
  paused: boolean;
  token_count: number;
}
interface HealthData {
  protocols: Record<string, ProtocolStatus>;
  active_protocols: number;
  total_protocols: number;
}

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
  const [responseMs, setResponseMs] = useState<number>(0);
  const [health, setHealth] = useState<HealthData | null>(null);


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

  // Fetch protocol health
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/v1/health`);
        if (res.ok) {
          const d = await res.json();
          if (d.protocols) setHealth(d);
        }
      } catch {}
    };
    load();
    const iv = setInterval(load, 30_000); // Refresh health every 30s
    return () => clearInterval(iv);
  }, []);

  // Simulator — fetch route
  useEffect(() => {
    const amt = parseFloat(simAmount);
    if (!amt || amt <= 0 || !simToken) { setSimRoute(null); return; }
    setSimLoading(true);
    const t = setTimeout(async () => {
      try {
        const t0 = performance.now();
        const res = await fetch(`${API_URL}/v1/vte?token=${encodeURIComponent(simToken)}&amount=${amt}&source=sdk`);
        const elapsed = Math.round(performance.now() - t0);
        if (res.ok) {
          setSimRoute(await res.json());
          setResponseMs(elapsed);
        }
        else setSimRoute(null);
      } catch { setSimRoute(null); }
      setSimLoading(false);
    }, 500);
    return () => clearTimeout(t);
  }, [simToken, simAmount]);



  // Computed stats
  const totalLiq = useMemo(() => tokens.reduce((s, t) => s + t.max_amount_usd, 0), [tokens]);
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
        if (filter === 'direct') return true; // All tokens are direct now
        if (filter === 'lst') return LST_SYMBOLS.includes(t.symbol);
        if (filter === 'stablecoin') return STABLE_SYMBOLS.includes(t.symbol);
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
            <div className="tag tag-emerald" style={{ marginBottom: 16 }}>Zero-CPI Flash Loan Infrastructure</div>
            <h1 style={{ fontSize: 'clamp(2.8rem, 5.5vw, 4rem)', marginBottom: 16 }}>
              The Lightest<br />Flash Loan
            </h1>
            <p style={{ fontSize: '1rem', color: 'var(--text-2)', maxWidth: 460, marginBottom: 28, lineHeight: 1.8 }}>
              A <strong style={{ color: 'var(--text)' }}>Smart Router SDK</strong> that aggregates Marginfi, Kamino and Jupiter Lend in one line of code.
              An <strong style={{ color: 'var(--emerald)' }}>on-chain program</strong> that lets protocols verify a flash loan without consuming any CPI.
            </p>
            <div className="hero-buttons" style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
              <Link href="/flash/docs" className="btn btn-dark">Get Started</Link>
              <a href="#simulator" className="btn btn-ghost">Simulate ↓</a>
            </div>
            <div className="hero-stats" style={{ display: 'flex', gap: 20, fontSize: '0.82rem', color: 'var(--text-3)' }}>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>{activeCount}</strong> tokens</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>3</strong> lending protocols</span>
              <span><strong style={{ color: 'var(--emerald)', fontWeight: 800 }}>0</strong> CPI consumed</span>
              <span><strong style={{ color: 'var(--text)', fontWeight: 800 }}>~91µs</strong> turbo build</span>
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
                { value: '0 CPI', label: 'CPI Consumed', color: 'var(--emerald)' },
                { value: health ? `${health.active_protocols}/${health.total_protocols}` : '3/3', label: 'Active Protocols', color: health && health.active_protocols < 3 ? '#FF9060' : 'var(--emerald)' },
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

      {/* ═══ Protocol Health ═══ */}
      <section style={{ paddingBottom: 12 }}>
        <div className="mx">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
            {[
              { id: 'marginfi', name: 'Marginfi', icon: '🏦', desc: 'Lending protocol' },
              { id: 'kamino', name: 'Kamino', icon: '🔬', desc: 'KLend' },
              { id: 'jupiter_lend', name: 'Jupiter Lend', icon: '🪐', desc: 'Fluid architecture' },
            ].map(p => {
              const status = health?.protocols?.[p.id];
              const isPaused = status?.paused ?? false;
              const isActive = status?.status === 'active';
              const tokenCount = status?.token_count ?? 0;
              return (
                <div key={p.id} className="fade-in" style={{
                  background: 'white', borderRadius: 16, padding: '16px 20px',
                  border: `1.5px solid ${isPaused ? '#FF718F25' : isActive ? '#29C1A215' : 'var(--border)'}`,
                  transition: 'all 0.3s ease',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '1.2rem' }}>{p.icon}</span>
                      <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>{p.name}</span>
                    </div>
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 5,
                      padding: '3px 10px', borderRadius: 20,
                      background: isPaused ? '#FF718F12' : isActive ? '#29C1A212' : '#FF906012',
                      border: `1px solid ${isPaused ? '#FF718F30' : isActive ? '#29C1A230' : '#FF906030'}`,
                    }}>
                      <div style={{
                        width: 6, height: 6, borderRadius: '50%',
                        background: isPaused ? '#FF718F' : isActive ? '#29C1A2' : '#FF9060',
                        boxShadow: isPaused ? '0 0 6px #FF718F60' : isActive ? '0 0 6px #29C1A260' : 'none',
                        animation: isActive ? 'pulse 2s ease-in-out infinite' : 'none',
                      }} />
                      <span style={{
                        fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em',
                        color: isPaused ? '#FF718F' : isActive ? '#29C1A2' : '#FF9060',
                      }}>
                        {isPaused ? 'Paused' : isActive ? 'Active' : 'Degraded'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>{p.desc}</span>
                    {tokenCount > 0 && (
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)' }}>
                        {tokenCount} tokens
                      </span>
                    )}
                  </div>
                  {isPaused && (
                    <div style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, background: '#FF718F08', border: '1px solid #FF718F15' }}>
                      <span style={{ fontSize: '0.62rem', color: '#FF718F', fontWeight: 700 }}>
                        ⏸ Protocol paused — Smart Router auto-routes to alternatives
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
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
              The Smart Router evaluates every path across <strong>Marginfi, Kamino & Jupiter Lend</strong> and picks the cheapest route.
            </p>
          </div>

          <div style={{ maxWidth: 720, margin: '0 auto' }}>
            <div style={{ background: 'white', borderRadius: 24, border: '1.5px solid var(--border)', padding: '28px', boxShadow: 'var(--shadow-sm)' }}>
              {/* Token + Amount */}
              <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 14, marginBottom: 16 }}>
                <div>
                  <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Token</label>
                  <TokenSelector
                    tokens={tokens.filter((t, i, arr) => arr.findIndex(x => x.symbol === t.symbol) === i).map(t => ({
                      symbol: t.symbol,
                      name: t.name,
                      mint: t.mint,
                      logo_uri: (t as any).logo_uri,
                      total_liquidity: matrix.find(m => m.symbol === t.symbol)?.total_liquidity,
                    }))}
                    value={simToken}
                    onChange={setSimToken}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Amount</label>
                  <input className="input" type="number" value={simAmount} onChange={e => setSimAmount(e.target.value)}
                    style={{ fontSize: '1.2rem', fontWeight: 900, height: 52, borderRadius: 14 }} />
                </div>
              </div>

              {/* Capacity-aware quick amounts */}
              {(() => {
                // Use matrix total liquidity (all protocols combined) - the VTE handles multi-source splits
                const mEntry = matrix.find(m => m.symbol.toLowerCase() === simToken.toLowerCase());
                const cap = mEntry?.total_liquidity ?? 0;
                const amt = parseFloat(simAmount) || 0;
                const pct = cap > 0 ? Math.min(100, (amt / cap) * 100) : 0;
                const overCap = amt > cap && cap > 0;
                const presets = cap > 0
                  ? [
                      { label: '10%', value: Math.floor(cap * 0.1) },
                      { label: '25%', value: Math.floor(cap * 0.25) },
                      { label: '50%', value: Math.floor(cap * 0.5) },
                      { label: 'MAX', value: Math.floor(cap * 0.995) },
                    ]
                  : [
                      { label: '100', value: 100 },
                      { label: '1K', value: 1000 },
                      { label: '10K', value: 10000 },
                      { label: '100K', value: 100000 },
                    ];
                return (
                  <>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      {presets.map(p => (
                        <button key={p.label} onClick={() => setSimAmount(String(p.value))} style={{
                          flex: 1, padding: '7px 0', borderRadius: 10,
                          border: Number(simAmount) === p.value ? '1.5px solid var(--emerald)' : '1px solid var(--border)',
                          background: Number(simAmount) === p.value ? 'var(--vaea-accent-light)' : 'transparent',
                          color: Number(simAmount) === p.value ? 'var(--emerald)' : 'var(--text-2)',
                          fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer', fontFamily: 'Outfit', transition: 'all 0.15s',
                        }}>
                          {p.label}
                        </button>
                      ))}
                    </div>
                    {/* Capacity usage bar */}
                    {cap > 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase' }}>Capacity Usage</span>
                          <span style={{ fontSize: '0.65rem', fontWeight: 700, color: overCap ? '#FF718F' : 'var(--text-2)' }}>
                            {formatAmount(amt)} / {formatAmount(cap)} {simToken}
                          </span>
                        </div>
                        <div style={{ height: 4, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                          <div style={{
                            width: `${Math.min(pct, 100)}%`, height: '100%', borderRadius: 2,
                            background: overCap ? '#FF718F' : pct > 80 ? '#FF9060' : '#29C1A2',
                            transition: 'width 0.3s ease, background 0.3s ease',
                          }} />
                        </div>
                        {overCap && (
                          <div style={{ fontSize: '0.62rem', color: '#FF718F', fontWeight: 700, marginTop: 3 }}>
                            ⚠ Amount exceeds total available liquidity ({formatAmount(cap)} {simToken})
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}

              {/* ═══ Route Result ═══ */}
              {simLoading ? (
                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-3)' }}>
                  <div style={{ width: 28, height: 28, border: '3px solid var(--border)', borderTopColor: 'var(--emerald)', borderRadius: '50%', margin: '0 auto 10px', animation: 'spin 0.6s linear infinite' }} />
                  <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>Truth Engine analyzing 3 protocols…</div>
                </div>
              ) : simRoute ? (() => {
                const br = simRoute.best_route;
                const conf = br?.confidence?.score ?? 0;
                const isMulti = br?.strategy?.type === 'multi_source';
                const totalBps = br?.breakdown?.total_bps ?? 0;
                // Build protocol liquidity from matrix data (always available)
                const mEntry = matrix.find(m => m.symbol.toLowerCase() === simToken.toLowerCase());
                const protocols = mEntry?.liquidity
                  ? Object.entries(mEntry.liquidity).sort(([,a], [,b]) => b - a)
                  : [];
                const maxLiq = protocols.length > 0 ? Math.max(...protocols.map(([,v]) => v)) : 1;
                const selectedProto = br?.strategy?.protocol;
                const selectedLegs = br?.strategy?.legs as { protocol: string; amount: number }[] | undefined;

                return (
                <div style={{ borderRadius: 18, border: '1px solid var(--border)', overflow: 'hidden' }}>

                  {/* ── Header ── */}
                  <div style={{ padding: '12px 18px', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: '0.85rem' }}>🧠</span>
                      <span style={{ fontWeight: 800, fontSize: '0.78rem', letterSpacing: '-0.01em' }}>Truth Engine</span>
                      <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)' }}>
                        {simRoute.candidates_evaluated} routes compared
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', background: 'white', padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border)' }}>
                        ⚡ {responseMs}ms
                      </span>
                    </div>
                  </div>

                  {/* ── Main result ── */}
                  <div style={{ padding: '20px 18px' }}>

                    {/* Amount + cost summary */}
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 20 }}>
                      <div>
                        <div style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                          {isMulti ? 'Multi-Source' : 'Flash Loan'} — {simToken}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                          <span style={{ fontWeight: 900, fontSize: '1.6rem', letterSpacing: '-0.02em', lineHeight: 1 }}>{formatAmount(Number(simAmount))}</span>
                          <span style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-2)' }}>{simToken}</span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>≈ {formatUsd(simRoute.amount_usd)}</span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.52rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>Total Cost</div>
                        <div style={{ fontWeight: 900, fontSize: '1.8rem', color: '#29C1A2', lineHeight: 1, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                          {totalBps}<span style={{ fontSize: '0.7rem', fontWeight: 700, marginLeft: 2 }}>bps</span>
                        </div>
                      </div>
                    </div>

                    {/* ── Protocol comparison from matrix ── */}
                    {protocols.length > 0 && (
                    <div style={{ marginBottom: 16 }}>
                      <div style={{ fontSize: '0.55rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                        Protocol Liquidity
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {protocols.map(([proto, liq]) => {
                          const isUsed = isMulti
                            ? selectedLegs?.some(l => l.protocol === proto)
                            : selectedProto === proto;
                          const legAmt = isMulti ? selectedLegs?.find(l => l.protocol === proto)?.amount : (isUsed ? Number(simAmount) : undefined);
                          const barW = legAmt !== undefined && liq > 0 ? Math.max(3, (legAmt / liq) * 100) : (isUsed ? 100 : 3);
                          const hasEnough = liq >= Number(simAmount);
                          const isPaused = health?.protocols?.[proto]?.paused ?? false;

                          return (
                            <div key={proto} style={{ opacity: isPaused ? 0.35 : isUsed ? 1 : 0.55 }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <div style={{
                                    width: 8, height: 8, borderRadius: 3,
                                    background: isPaused ? '#FF718F' : isUsed ? '#29C1A2' : hasEnough ? 'var(--border)' : '#FF718F40',
                                  }} />
                                  <span style={{ fontWeight: 700, fontSize: '0.82rem', textDecoration: isPaused ? 'line-through' : 'none' }}>
                                    {proto.replace(/_/g, ' ')}
                                  </span>
                                  {isPaused && (
                                    <span style={{ fontSize: '0.55rem', fontWeight: 800, color: '#FF718F', textTransform: 'uppercase', background: '#FF718F12', padding: '1px 6px', borderRadius: 4, border: '1px solid #FF718F25' }}>⏸ Paused</span>
                                  )}
                                  {!isPaused && isUsed && (
                                    <span style={{ fontSize: '0.55rem', fontWeight: 800, color: '#29C1A2', textTransform: 'uppercase' }}>Selected</span>
                                  )}
                                  {!isPaused && !hasEnough && !isMulti && (
                                    <span style={{ fontSize: '0.55rem', fontWeight: 700, color: '#FF718F' }}>Insufficient</span>
                                  )}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  {!isPaused && isUsed && legAmt !== undefined && (
                                    <span style={{ fontWeight: 800, fontSize: '0.75rem', color: '#29C1A2', fontVariantNumeric: 'tabular-nums' }}>
                                      {formatAmount(legAmt)}
                                    </span>
                                  )}
                                  <span style={{ fontWeight: 700, fontSize: '0.72rem', color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
                                    {isPaused ? '—' : `${formatAmount(liq)} ${simToken}`}
                                  </span>
                                </div>
                              </div>
                              <div style={{ height: 6, borderRadius: 3, background: 'var(--bg)' }}>
                                <div style={{
                                  height: '100%', borderRadius: 3, width: isPaused ? '0%' : `${barW}%`,
                                  background: isUsed ? '#29C1A2' : hasEnough ? '#E0E0E4' : '#FF718F30',
                                  transition: 'width 0.4s ease',
                                }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    )}

                    {/* ── Footer: fees + confidence ── */}
                    <div style={{ display: 'flex', gap: 10, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                      {/* Fees */}
                      <div style={{ display: 'flex', gap: 16, flex: 1 }}>
                        {[
                          { label: 'Protocol Fee', val: br?.breakdown?.protocol_fee_bps ?? 0 },
                          { label: 'VAEA Fee', val: br?.breakdown?.vaea_fee_bps ?? 0 },
                          { label: 'Gas', val: br?.breakdown?.gas_bps ?? 0 },
                        ].map(f => (
                          <div key={f.label}>
                            <div style={{ fontSize: '0.5rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{f.label}</div>
                            <div style={{ fontWeight: 800, fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' }}>
                              {f.label === 'Gas' ? (
                                f.val === 0 ? <span style={{ color: 'var(--text-3)' }}>&lt; 1 bps</span> : <>{f.val} bps</>
                              ) : (
                                f.val === 0 ? <span style={{ color: '#29C1A2' }}>Free</span> : <>{f.val} bps</>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      {/* Confidence */}
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.5rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Confidence</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' }}>
                          <div style={{ width: 48, height: 4, borderRadius: 2, background: 'var(--bg)' }}>
                            <div style={{
                              width: `${conf * 100}%`, height: '100%', borderRadius: 2,
                              background: conf >= 0.8 ? '#29C1A2' : conf >= 0.5 ? '#FF9060' : '#FF718F',
                            }} />
                          </div>
                          <span style={{ fontWeight: 800, fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums', color: conf >= 0.8 ? '#29C1A2' : conf >= 0.5 ? '#FF9060' : '#FF718F' }}>
                            {(conf * 100).toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })() : (
                <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-3)', fontSize: '0.85rem', background: 'var(--bg)', borderRadius: 14 }}>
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
            <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: 8 }}>Flash Loan Tokens</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', maxWidth: 500, margin: '0 auto' }}>
              Tokens available from <strong>Marginfi, Kamino & Jupiter Lend</strong>. Real-time liquidity & pricing.
            </p>
          </div>

          {/* Filters + Search */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {([
                { key: 'all', label: 'All' },
                { key: 'lst', label: 'LSTs' },
                { key: 'stablecoin', label: 'Stables' },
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
                    onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--emerald)'; e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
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
                      <span className="tag tag-emerald" style={{ fontSize: '0.6rem' }}>
                        Flash Loan
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                      <div>
                        <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Fee</div>
                        <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--emerald)' }}>
                          0.02%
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
                      <div style={{ marginTop: 10, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {protocols.slice(0, 4).map(([proto]) => {
                          const isPaused = health?.protocols?.[proto]?.paused ?? false;
                          return (
                            <span key={proto} style={{
                              padding: '2px 8px', borderRadius: 6,
                              background: isPaused ? '#FF718F10' : 'var(--bg)',
                              border: isPaused ? '1px solid #FF718F20' : '1px solid transparent',
                              fontSize: '0.58rem', fontWeight: 700,
                              color: isPaused ? '#FF718F' : 'var(--text-3)',
                              textTransform: 'capitalize',
                              textDecoration: isPaused ? 'line-through' : 'none',
                              opacity: isPaused ? 0.6 : 1,
                            }}>
                              {isPaused ? `⏸ ${proto.replace('_', ' ')}` : proto.replace('_', ' ')}
                            </span>
                          );
                        })}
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


      {/* ═══ Why VAEA ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div className="tag tag-emerald" style={{ marginBottom: 12 }}>Why VAEA Flash</div>
            <h2 style={{ fontSize: 'clamp(1.4rem, 3.5vw, 1.8rem)', marginBottom: 8 }}>Built for Performance</h2>
          </div>

          <div className="grid-3" style={{ gap: 14, marginBottom: 24 }}>
            {[
              { icon: '⚡', title: 'Smart Router', desc: 'Aggregates Marginfi, Kamino & Jupiter Lend. Picks cheapest path. Auto-splits across protocols.', color: '#FF9060' },
              { icon: '🔓', title: 'Zero CPI (CTX)', desc: 'Protocols verify flash loans via PDA read — 102 bytes, ~2K CU, zero cross-program invocation.', color: '#29C1A2' },
              { icon: '🏎️', title: '~91µs Build', desc: 'TX built locally. No HTTP. No API call. 2,000× faster than RPC-based builders.', color: '#823FFF' },
            ].map((f, i) => (
              <div key={f.title} className="card fade-in" style={{ animationDelay: `${i * 0.08}s`, border: `1.5px solid ${f.color}20`, textAlign: 'center', padding: '24px 20px' }}>
                <div style={{ fontSize: '1.6rem', marginBottom: 10 }}>{f.icon}</div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: 6 }}>{f.title}</h3>
                <p style={{ color: 'var(--text-2)', fontSize: '0.8rem', lineHeight: 1.7 }}>{f.desc}</p>
              </div>
            ))}
          </div>

          {/* SDK + CTX side by side */}
          <div className="grid-2" style={{ gap: 20, alignItems: 'stretch' }}>
            {/* SDK */}
            <div className="card fade-in" style={{ padding: '24px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span className="tag tag-purple" style={{ fontSize: '0.6rem' }}>SDK</span>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}>Flash Loan Aggregator</span>
              </div>
              <p style={{ color: 'var(--text-2)', fontSize: '0.82rem', lineHeight: 1.7, marginBottom: 14 }}>
                3 SDKs. 11 features. Turbo Mode builds locally in ~91µs. Auto-routes to cheapest protocol.
              </p>
              <div className="code-block" style={{ fontSize: '0.78rem', lineHeight: 1.8 }}>
                <div style={{ color: 'var(--text-3)' }}>{'// 3 lines — zero API call'}</div>
                <div><span style={{ color: '#823FFF' }}>const</span> flash = <span style={{ color: '#823FFF' }}>new</span> <span style={{ color: '#29C1A2' }}>VaeaFlash</span>(connection, wallet);</div>
                <div><span style={{ color: '#823FFF' }}>await</span> flash.<span style={{ color: '#29C1A2' }}>executeLocal</span>{'({'}</div>
                <div>&nbsp;&nbsp;token: <span style={{ color: '#FF9060' }}>{"'SOL'"}</span>, amount: <span style={{ color: '#FF9060' }}>1000</span>,</div>
                <div>&nbsp;&nbsp;onFunds: <span style={{ color: '#823FFF' }}>async</span> () {'=> ['}<span style={{ color: 'var(--text-3)' }}>myArbIx</span>{']'}</div>
                <div>{'}'});</div>
              </div>
            </div>
            {/* CTX */}
            <div className="card fade-in fade-in-2" style={{ padding: '24px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span className="tag tag-emerald" style={{ fontSize: '0.6rem' }}>CTX No-CPI</span>
                <span style={{ fontWeight: 800, fontSize: '0.85rem' }}>On-Chain Verification</span>
              </div>
              <p style={{ color: 'var(--text-2)', fontSize: '0.82rem', lineHeight: 1.7, marginBottom: 14 }}>
              Verify a flash loan from your Solana program. Read a 102-byte PDA. Zero CPI consumed.
              </p>
              <div className="code-block" style={{ fontSize: '0.78rem', lineHeight: 1.8 }}>
                <div style={{ color: 'var(--text-3)' }}>{'// Anchor — zero CPI to VAEA'}</div>
                <div><span style={{ color: '#823FFF' }}>let</span> flash = vaea_flash_ctx::<span style={{ color: '#29C1A2' }}>verify</span>(</div>
                <div>&nbsp;&nbsp;&ctx.accounts.flash_state,</div>
                <div>&nbsp;&nbsp;&ctx.accounts.sysvar_ix,</div>
                <div>)?;</div>
                <div style={{ color: 'var(--text-3)' }}>{'// flash.amount, flash.token_mint — verified'}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Fee ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <h2 style={{ fontSize: 'clamp(1.2rem, 3vw, 1.6rem)', marginBottom: 8 }}>Transparent Pricing</h2>
          </div>
          <div style={{ maxWidth: 480, margin: '0 auto' }}>
            <div className="card" style={{ border: '1.5px solid var(--emerald)20', textAlign: 'center', padding: '28px 24px' }}>
              <div style={{ fontSize: '1.3rem', marginBottom: 8 }}>⚡</div>
              <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--emerald)', marginBottom: 4 }}>0.02%</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, marginBottom: 6 }}>Flat Fee — All Integrations</div>
              <p style={{ color: 'var(--text-2)', fontSize: '0.78rem', lineHeight: 1.7 }}>
                Same 2 bps fee whether you integrate via SDK, UI, or on-chain CPI. No hidden tiers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ CTA ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 'clamp(1.3rem, 3.5vw, 1.7rem)', marginBottom: 10 }}>Start Building with Zero-CPI</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.7, maxWidth: 420, margin: '0 auto 18px' }}>
            3 protocols. 60+ tokens. 11 features. 2 bps. Start building.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/flash/docs" className="btn btn-dark">Read the Docs</Link>
            <Link href="/flash/docs/zero-cpi-integration" className="btn btn-ghost">Zero-CPI Integration Guide</Link>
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

      <style jsx>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>
    </div>
  );
}
