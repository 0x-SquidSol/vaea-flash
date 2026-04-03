'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import TokenIcon from '@/components/TokenIcon';
import Navbar from '@/components/layout/Navbar';
import type { TokenCapacity, MatrixTokenEntry } from '@/lib/api';
import { API_URL } from '@/lib/api';
import { SUPPORTED_TOKENS, formatAmount, formatUsd } from '@/lib/constants';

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

// Protocol health state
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

export default function PoolLoanPage() {
  const [tokens, setTokens] = useState<TokenCapacity[]>(FALLBACK_TOKENS);
  const [matrix, setMatrix] = useState<MatrixTokenEntry[]>([]);
  const [search, setSearch] = useState('');
  const [showCount, setShowCount] = useState(24);
  const [sortKey, setSortKey] = useState<'symbol' | 'fee' | 'capacity' | 'price'>('capacity');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [health, setHealth] = useState<HealthData | null>(null);

  // Fetch capacity
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/v1/capacity`);
        if (res.ok) {
          const d = await res.json();
          if (d.tokens?.length) {
            const knownBySymbol = new Map(SUPPORTED_TOKENS.map(t => [t.symbol.toLowerCase(), t]));
            const enriched = d.tokens.map((t: TokenCapacity) => {
              const known = knownBySymbol.get(t.symbol.toLowerCase());
              if (known && (!t.name || t.name === 'Unknown Token')) {
                return { ...t, name: known.name };
              }
              return t;
            })
            .filter((t: TokenCapacity) => {
              if (knownBySymbol.has(t.symbol.toLowerCase())) return true;
              const hasName = t.name && t.name !== 'Unknown Token';
              const hasFriendlySymbol = t.symbol.length < 12 && !t.symbol.includes('...');
              const isSPLSinglePool = (t.name || '').startsWith('SPL Single Pool');
              const isKaminoLP = /^k[A-Z]+-[A-Z]+/.test(t.symbol);
              const blacklisted = ['EURCV', 'FBTC', 'USDCV', 'wstUSR'].includes(t.symbol);
              if (isSPLSinglePool || isKaminoLP || blacklisted) return false;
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
    const iv = setInterval(load, 30_000);
    return () => clearInterval(iv);
  }, []);

  // Stats
  const totalLiq = useMemo(() => tokens.reduce((s, t) => s + t.max_amount_usd, 0), [tokens]);
  const activeCount = tokens.filter(t => t.max_amount > 0).length;

  // Price map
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
        if (filter === 'direct') return true;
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
      <section style={{ padding: '48px 0 32px' }}>
        <div className="mx" style={{ textAlign: 'center', maxWidth: 640, marginInline: 'auto' }}>
          <div className="tag tag-purple fade-in" style={{ marginBottom: 16 }}>Live Data — {filtered.length} Tokens</div>
          <h1 className="fade-in" style={{ fontSize: 'clamp(1.8rem, 4.5vw, 2.6rem)', marginBottom: 12 }}>
            Flash Loan Pools
          </h1>
          <p className="fade-in fade-in-1" style={{ color: 'var(--text-2)', fontSize: '0.95rem', lineHeight: 1.7, maxWidth: 520, margin: '0 auto' }}>
            Browse every token available for flash loans across <strong style={{ color: 'var(--text)' }}>Marginfi, Kamino & Jupiter Lend</strong>. Real-time liquidity, pricing, and protocol routing.
          </p>
        </div>
      </section>

      {/* ═══ Live Stats Bar ═══ */}
      <section style={{ paddingBottom: 24 }}>
        <div className="mx">
          <div style={{ background: 'white', borderRadius: 20, border: '1px solid var(--border)', padding: '16px 24px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 14, textAlign: 'center' }}>
              {[
                { value: totalLiq > 0 ? formatUsd(totalLiq) : '—', label: 'Total Liquidity', color: 'var(--emerald)' },
                { value: `${activeCount}/${tokens.length}`, label: 'Active Tokens', color: 'var(--text)' },
                { value: '0.02%', label: 'Flash Fee', color: 'var(--emerald)' },
                { value: health ? `${health.active_protocols}/${health.total_protocols}` : '3/3', label: 'Active Protocols', color: health && health.active_protocols < 3 ? '#FF9060' : 'var(--emerald)' },
              ].map(s => (
                <div key={s.label}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 900, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ Protocol Status ═══ */}
      <section style={{ paddingBottom: 24 }}>
        <div className="mx">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {[
              { id: 'marginfi', name: 'Marginfi', logo: '/protocols/marginfi.png' },
              { id: 'kamino', name: 'Kamino', logo: '/protocols/kamino.webp' },
              { id: 'jupiter_lend', name: 'Jupiter Lend', logo: '/protocols/jupiter.png' },
            ].map(p => {
              const status = health?.protocols?.[p.id];
              const isPaused = status?.paused ?? false;
              const isActive = status?.status === 'active';
              const tokenCount = status?.token_count ?? 0;
              return (
                <div key={p.id} style={{
                  background: isPaused ? 'linear-gradient(135deg, #FF718F08, #FF718F12)' : 'white',
                  borderRadius: 14, padding: '12px 16px',
                  border: `1.5px solid ${isPaused ? '#FF718F30' : isActive ? '#29C1A215' : 'var(--border)'}`,
                  transition: 'all 0.3s ease',
                  opacity: isPaused ? 0.75 : 1,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <img src={p.logo} alt={p.name} style={{ width: 20, height: 20, borderRadius: 5, objectFit: 'contain' }} />
                      <span style={{ fontWeight: 800, fontSize: '0.82rem' }}>{p.name}</span>
                    </div>
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 4,
                      padding: '2px 8px', borderRadius: 16,
                      background: isPaused ? '#FF718F12' : isActive ? '#29C1A212' : '#FF906012',
                    }}>
                      <div style={{
                        width: 5, height: 5, borderRadius: '50%',
                        background: isPaused ? '#FF718F' : isActive ? '#29C1A2' : '#FF9060',
                        animation: isActive ? 'pulse 2s ease-in-out infinite' : 'none',
                      }} />
                      <span style={{
                        fontSize: '0.58rem', fontWeight: 800, textTransform: 'uppercase',
                        color: isPaused ? '#FF718F' : isActive ? '#29C1A2' : '#FF9060',
                      }}>
                        {isPaused ? 'Paused' : isActive ? 'Active' : 'Degraded'}
                      </span>
                    </div>
                  </div>
                  {tokenCount > 0 && (
                    <div style={{ fontSize: '0.6rem', color: 'var(--text-3)', fontWeight: 600, marginTop: 4 }}>
                      {tokenCount} tokens
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ Token Grid ═══ */}
      <section id="tokens" style={{ paddingBottom: 48 }}>
        <div className="mx">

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
                  style={{ width: 180, height: 34, borderRadius: 10, border: '1px solid var(--border)', paddingLeft: 32, fontSize: '0.78rem', fontFamily: 'Outfit', background: 'white' }} />
              </div>
            </div>
          </div>

          {/* Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
            {filtered.slice(0, showCount).map((t, i) => {
              const price = priceMap[t.symbol];
              const matrixEntry = matrix.find(m => m.symbol === t.symbol);
              const protocols = matrixEntry ? Object.entries(matrixEntry.liquidity).filter(([, v]) => v > 0) : [];

              return (
                <Link key={`${t.symbol}-${t.mint || i}`} href={`/flash/${t.symbol}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="fade-in" style={{
                    animationDelay: `${Math.min(i * 0.025, 0.5)}s`,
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
            <div style={{ textAlign: 'center', marginTop: 24 }}>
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

      {/* ═══ CTA ═══ */}
      <section style={{ paddingBottom: 48 }}>
        <div className="mx" style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: 'clamp(1.3rem, 3.5vw, 1.7rem)', marginBottom: 10 }}>Start Building with Flash Loans</h2>
          <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.7, maxWidth: 440, margin: '0 auto 18px' }}>
            Use our SDK to borrow any of these tokens in one line of code. Zero collateral. Atomic execution.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link href="/flash/docs" className="btn btn-dark">Read the Docs</Link>
            <Link href="/flash" className="btn btn-ghost">← Back to Dashboard</Link>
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
              { label: 'Learn', href: '/flash/learn' },
              { label: 'Dashboard', href: '/flash' },
              { label: 'GitHub', href: 'https://github.com/vaea-protocol/vaea-flash' },
            ].map(l => (
              <a key={l.label} href={l.href} style={{ color: 'var(--text-3)', fontSize: '0.78rem', textDecoration: 'none', fontWeight: 500 }}>{l.label}</a>
            ))}
          </div>
        </div>
      </footer>

      <style jsx>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>
    </div>
  );
}
