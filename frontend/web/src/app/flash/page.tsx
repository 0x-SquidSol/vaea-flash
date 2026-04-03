'use client';
import { useState, useEffect, useMemo, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

import TokenSelector from '@/components/TokenSelector';
import Navbar from '@/components/layout/Navbar';
import type { TokenCapacity, ResolvedRoute, MatrixTokenEntry } from '@/lib/api';
import { API_URL } from '@/lib/api';
import { SUPPORTED_TOKENS, formatAmount, formatUsd } from '@/lib/constants';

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

  const [simToken, setSimToken] = useState('SOL');
  const [simAmount, setSimAmount] = useState('1000');
  const [simRoute, setSimRoute] = useState<ResolvedRoute | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [responseMs, setResponseMs] = useState<number>(0);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [codeLang, setCodeLang] = useState<'ts' | 'rust' | 'python'>('ts');
  const [copied, setCopied] = useState(false);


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

  // CU estimates per protocol
  const CU_MAP: Record<string, number> = { kamino: 78_000, marginfi: 97_000, jupiter_lend: 126_000 };
  const getCU = (proto?: string) => proto ? (CU_MAP[proto] || 100_000) : 100_000;


  // Code generation — generic flash loan SDK examples
  const generateCodeTS = () => `import { VaeaFlash } from '@vaea/flash';

const flash = new VaeaFlash(connection, wallet);

// Borrow ${formatAmount(Number(simAmount || '1000'))} ${simToken} via flash loan
await flash.executeLocal({
  token: '${simToken}',
  amount: ${simAmount || '1000'},
  onFunds: async (amount) => [
    // Your instructions here — the funds are yours
    // for the duration of this callback.
    // Return the instructions to execute atomically.
    myInstruction1(amount),
    myInstruction2(),
  ],
  // Repayment is handled automatically ✓
});`;

  const generateCodeRust = () => `use vaea_flash::Client;

let flash = Client::new(rpc_url, keypair);

// Borrow ${formatAmount(Number(simAmount || '1000'))} ${simToken} via flash loan
flash.execute_local(
    "${simToken}",
    ${simAmount || '1000'},
    |amount| vec![
        // Your instructions here — the funds are yours
        // for the duration of this closure.
        my_instruction_1(amount),
        my_instruction_2(),
    ],
    // Repayment is handled automatically ✓
).await?;`;

  const generateCodePython = () => `from vaea_flash import VaeaFlash

flash = VaeaFlash(rpc_url, wallet)

# Borrow ${formatAmount(Number(simAmount || '1000'))} ${simToken} via flash loan
await flash.execute(
    token="${simToken}",
    amount=${simAmount || '1000'},
    instructions=[
        # Your instructions here — the funds are yours
        # for the duration of this transaction.
        my_instruction_1(amount),
        my_instruction_2(),
    ],
    # Repayment is handled automatically ✓
)`;

  const getCode = () => {
    if (codeLang === 'rust') return generateCodeRust();
    if (codeLang === 'python') return generateCodePython();
    return generateCodeTS();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };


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
              { id: 'marginfi', name: 'Marginfi', logo: '/protocols/marginfi.png', desc: 'Lending protocol' },
              { id: 'kamino', name: 'Kamino', logo: '/protocols/kamino.webp', desc: 'KLend' },
              { id: 'jupiter_lend', name: 'Jupiter Lend', logo: '/protocols/jupiter.png', desc: 'Fluid architecture' },
            ].map(p => {
              const status = health?.protocols?.[p.id];
              const isPaused = status?.paused ?? false;
              const isActive = status?.status === 'active';
              const tokenCount = status?.token_count ?? 0;
              return (
                <div key={p.id} className="fade-in" style={{
                  background: isPaused ? 'linear-gradient(135deg, #FF718F08, #FF718F12)' : 'white',
                  borderRadius: 16, padding: '16px 20px',
                  border: `1.5px solid ${isPaused ? '#FF718F30' : isActive ? '#29C1A215' : 'var(--border)'}`,
                  transition: 'all 0.3s ease',
                  opacity: isPaused ? 0.75 : 1,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img src={p.logo} alt={p.name} style={{ width: 24, height: 24, borderRadius: 6, objectFit: 'contain' }} />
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

                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══ Strategy Playground ═══ */}
      <section id="playground" style={{ paddingTop: 48, paddingBottom: 48 }}>
        <div className="mx">
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div className="tag tag-purple" style={{ marginBottom: 12 }}>Strategy Playground</div>
            <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', marginBottom: 8 }}>Configure. Simulate. Ship.</h2>
            <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', maxWidth: 560, margin: '0 auto' }}>
              Pick a token, configure your strategy, and get production-ready code — all powered by the <strong>Truth Engine</strong> in real-time.
            </p>
          </div>

          <div className="playground-grid">

            {/* ══ Panel 1: Configure ══ */}
            <div className="pg-panel">
              <div className="pg-panel-header">
                <span style={{ fontSize: '0.85rem' }}>⚙️</span>
                <span style={{ fontWeight: 800, fontSize: '0.78rem' }}>Configure</span>
              </div>
              <div className="pg-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

                {/* Token */}
                <div>
                  <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Token</label>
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

                {/* Amount */}
                <div>
                  <label style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Amount</label>
                  <input className="input" type="number" value={simAmount} onChange={e => setSimAmount(e.target.value)}
                    style={{ fontSize: '1rem', fontWeight: 900, height: 44, borderRadius: 12 }} />
                </div>

                {/* Quick amounts */}
                {(() => {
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
                      <div style={{ display: 'flex', gap: 4 }}>
                        {presets.map(p => (
                          <button key={p.label} onClick={() => setSimAmount(String(p.value))} style={{
                            flex: 1, padding: '5px 0', borderRadius: 8,
                            border: Number(simAmount) === p.value ? '1.5px solid var(--emerald)' : '1px solid var(--border)',
                            background: Number(simAmount) === p.value ? 'var(--vaea-accent-light)' : 'transparent',
                            color: Number(simAmount) === p.value ? 'var(--emerald)' : 'var(--text-2)',
                            fontWeight: 700, fontSize: '0.65rem', cursor: 'pointer', fontFamily: 'Outfit', transition: 'all 0.15s',
                          }}>
                            {p.label}
                          </button>
                        ))}
                      </div>
                      {cap > 0 && (
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                            <span style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase' }}>Capacity</span>
                            <span style={{ fontSize: '0.6rem', fontWeight: 700, color: overCap ? '#FF718F' : 'var(--text-2)' }}>
                              {pct.toFixed(0)}%
                            </span>
                          </div>
                          <div style={{ height: 3, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                            <div style={{
                              width: `${Math.min(pct, 100)}%`, height: '100%', borderRadius: 2,
                              background: overCap ? '#FF718F' : pct > 80 ? '#FF9060' : '#29C1A2',
                              transition: 'width 0.3s ease',
                            }} />
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Protocol Liquidity */}
                {(() => {
                  const mEntry = matrix.find(m => m.symbol.toLowerCase() === simToken.toLowerCase());
                  const protocols = mEntry?.liquidity
                    ? Object.entries(mEntry.liquidity).sort(([,a], [,b]) => b - a)
                    : [];
                  const maxLiq = protocols.length > 0 ? Math.max(...protocols.map(([,v]) => v)) : 1;
                  const br = simRoute?.best_route;
                  const isMulti = br?.strategy?.type === 'multi_source';
                  const selectedProto = br?.strategy?.protocol;
                  const selectedLegs = br?.strategy?.legs as { protocol: string; amount: number }[] | undefined;

                  if (protocols.length === 0) return null;
                  return (
                    <>
                      <div className="pg-divider" />
                      <div>
                        <div className="pg-stat-label" style={{ marginBottom: 8 }}>Protocol Liquidity</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {protocols.map(([proto, liq]) => {
                            const isUsed = isMulti
                              ? selectedLegs?.some(l => l.protocol === proto)
                              : selectedProto === proto;
                            const isPaused = health?.protocols?.[proto]?.paused ?? false;
                            const barW = maxLiq > 0 ? Math.max(3, (liq / maxLiq) * 100) : 3;

                            return (
                              <div key={proto} style={{ opacity: isPaused ? 0.35 : isUsed ? 1 : 0.55 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <div style={{
                                      width: 6, height: 6, borderRadius: 2,
                                      background: isPaused ? '#FF718F' : isUsed ? '#29C1A2' : 'var(--border)',
                                    }} />
                                    <span style={{ fontWeight: 700, fontSize: '0.72rem', textDecoration: isPaused ? 'line-through' : 'none' }}>
                                      {proto.replace(/_/g, ' ')}
                                    </span>
                                    {isPaused && (
                                      <span style={{ fontSize: '0.5rem', fontWeight: 800, color: '#FF718F', textTransform: 'uppercase', background: '#FF718F12', padding: '1px 5px', borderRadius: 3 }}>⏸ Paused</span>
                                    )}
                                    {!isPaused && isUsed && (
                                      <span style={{ fontSize: '0.5rem', fontWeight: 800, color: '#29C1A2', textTransform: 'uppercase' }}>Selected</span>
                                    )}
                                  </div>
                                  <span style={{ fontWeight: 700, fontSize: '0.62rem', color: 'var(--text-3)' }}>
                                    {isPaused ? '—' : `${formatAmount(liq)} ${simToken}`}
                                  </span>
                                </div>
                                <div style={{ height: 4, borderRadius: 2, background: 'var(--bg)' }}>
                                  <div style={{
                                    height: '100%', borderRadius: 2,
                                    width: isPaused ? '0%' : `${barW}%`,
                                    background: isUsed ? '#29C1A2' : '#E0E0E4',
                                    transition: 'width 0.4s ease',
                                  }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  );
                })()}

              </div>
            </div>

            {/* ══ Panel 2: Results ══ */}
            <div className="pg-panel">
              <div className="pg-panel-header">
                <span style={{ fontSize: '0.85rem' }}>🧠</span>
                <span style={{ fontWeight: 800, fontSize: '0.78rem' }}>Truth Engine Results</span>
                {simRoute && (
                  <span style={{ marginLeft: 'auto', fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-3)', background: 'var(--bg)', padding: '2px 8px', borderRadius: 6, border: '1px solid var(--border)' }}>
                    ⚡ {responseMs}ms • {simRoute.candidates_evaluated} routes
                  </span>
                )}
              </div>
              <div className="pg-panel-body">
                {simLoading ? (
                  <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-3)' }}>
                    <div style={{ width: 24, height: 24, border: '3px solid var(--border)', borderTopColor: 'var(--emerald)', borderRadius: '50%', margin: '0 auto 10px', animation: 'spin 0.6s linear infinite' }} />
                    <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>Analyzing 3 protocols…</div>
                  </div>
                ) : simRoute ? (() => {
                  const br = simRoute.best_route;
                  const conf = br?.confidence?.score ?? 0;
                  const isMulti = br?.strategy?.type === 'multi_source';
                  const totalBps = br?.breakdown?.total_bps ?? 0;
                  const mEntry = matrix.find(m => m.symbol.toLowerCase() === simToken.toLowerCase());
                  const protocols = mEntry?.liquidity
                    ? Object.entries(mEntry.liquidity).sort(([,a], [,b]) => b - a)
                    : [];
                  const maxLiq = protocols.length > 0 ? Math.max(...protocols.map(([,v]) => v)) : 1;
                  const selectedProto = br?.strategy?.protocol;
                  const selectedLegs = br?.strategy?.legs as { protocol: string; amount: number }[] | undefined;
                  const cuEstimate = getCU(selectedProto);

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

                      {/* Route badge + total cost */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="tag tag-emerald" style={{ fontSize: '0.62rem', fontWeight: 800 }}>
                            {isMulti ? '⚡ MULTI-SOURCE' : `✓ ${(selectedProto || '').replace(/_/g, ' ').toUpperCase()}`}
                          </span>
                          {br?.strategy?.protocol && (
                            <span style={{ fontSize: '0.6rem', color: 'var(--text-3)', fontWeight: 600 }}>
                              {br?.confidence?.score >= 0.8 ? 'Best route' : 'Best available'}
                            </span>
                          )}
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 900, fontSize: '1.4rem', color: '#29C1A2', lineHeight: 1, letterSpacing: '-0.02em' }}>
                            {totalBps}<span style={{ fontSize: '0.6rem', fontWeight: 700, marginLeft: 2 }}>bps</span>
                          </div>
                          {simRoute.amount_usd > 0 && (
                            <div style={{ fontSize: '0.58rem', color: 'var(--text-3)', fontWeight: 600 }}>
                              ≈ ${(simRoute.amount_usd * totalBps / 10000).toFixed(2)} USD
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pg-divider" />

                      {/* Fee Breakdown */}
                      <div>
                        <div className="pg-stat-label" style={{ marginBottom: 8 }}>Fee Breakdown</div>
                        {[
                          { label: 'VAEA Fee', val: br?.breakdown?.vaea_fee_bps ?? 2, color: 'var(--text)' },
                          { label: 'Protocol Fee', val: br?.breakdown?.protocol_fee_bps ?? 0, color: 'var(--text)' },
                          { label: 'Gas Estimate', val: br?.breakdown?.gas_bps ?? 0, isGas: true, color: 'var(--text-3)' },
                        ].map(f => (
                          <div key={f.label} className="pg-stat-row">
                            <span className="pg-stat-label">{f.label}</span>
                            <span className="pg-stat-value" style={{ color: f.color }}>
                              {f.isGas ? (f.val === 0 ? '< 1 bps' : `${f.val} bps`) : (f.val === 0 ? <span style={{ color: '#29C1A2' }}>Free</span> : `${f.val} bps`)}
                            </span>
                          </div>
                        ))}
                      </div>



                      <div className="pg-divider" />

                      {/* Performance */}
                      <div>
                        <div className="pg-stat-label" style={{ marginBottom: 8 }}>Performance</div>
                        <div className="pg-stat-row">
                          <span className="pg-stat-label">CU Estimate</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div style={{ width: 48, height: 4, borderRadius: 2, background: 'var(--bg)' }}>
                              <div style={{ width: `${(cuEstimate / 400_000) * 100}%`, height: '100%', borderRadius: 2, background: cuEstimate > 200_000 ? '#FF9060' : '#29C1A2' }} />
                            </div>
                            <span className="pg-stat-value">{(cuEstimate / 1000).toFixed(0)}K<span style={{ color: 'var(--text-3)', fontWeight: 600, fontSize: '0.6rem' }}> / 400K</span></span>
                          </div>
                        </div>
                        <div className="pg-stat-row">
                          <span className="pg-stat-label">Build Latency</span>
                          <span className="pg-stat-value" style={{ color: '#29C1A2' }}>~91µs <span style={{ color: 'var(--text-3)', fontWeight: 600, fontSize: '0.6rem' }}>local</span></span>
                        </div>
                        <div className="pg-stat-row">
                          <span className="pg-stat-label">Confidence</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 48, height: 4, borderRadius: 2, background: 'var(--bg)' }}>
                              <div style={{
                                width: `${conf * 100}%`, height: '100%', borderRadius: 2,
                                background: conf >= 0.8 ? '#29C1A2' : conf >= 0.5 ? '#FF9060' : '#FF718F',
                              }} />
                            </div>
                            <span className="pg-stat-value" style={{ color: conf >= 0.8 ? '#29C1A2' : conf >= 0.5 ? '#FF9060' : '#FF718F' }}>
                              {(conf * 100).toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      </div>


                    </div>
                  );
                })() : (
                  <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-3)', fontSize: '0.82rem', background: 'var(--bg)', borderRadius: 14 }}>
                    Enter an amount to see the Truth Engine in action
                  </div>
                )}
              </div>
            </div>

            {/* ══ Panel 3: Code ══ */}
            <div className="pg-panel" style={{ overflow: 'hidden' }}>
              <div style={{ background: '#1E1E2E', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #2A2A3E' }}>
                <div className="pg-code-tabs">
                  {([['ts', 'TypeScript'], ['rust', 'Rust'], ['python', 'Python']] as const).map(([key, label]) => (
                    <button key={key} className={`pg-code-tab ${codeLang === key ? 'active' : ''}`} onClick={() => setCodeLang(key as any)}>
                      {label}
                    </button>
                  ))}
                </div>
                <button className="pg-copy-btn" onClick={handleCopy}>
                  {copied ? '✓ Copied!' : '📋 Copy'}
                </button>
              </div>
              <div style={{
                background: '#1E1E2E', padding: '16px 18px',
                fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace",
                fontSize: '0.72rem', lineHeight: 1.9, color: '#CDD6F4',
                overflow: 'auto', minHeight: 280,
              }}>
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                  {getCode().split('\n').map((line, i) => {
                    // Simple syntax colorization
                    let colored = line;
                    // Comments
                    if (line.trimStart().startsWith('//') || line.trimStart().startsWith('#')) {
                      return <div key={i} style={{ color: '#6C7086' }}>{line}</div>;
                    }
                    return (
                      <div key={i}>
                        {line.split(/('[^']*'|"[^"]*"|\b\d+\b|import|from|const|let|await|async|use|vec!|pub|fn|mut)/).map((part, j) => {
                          // Strings
                          if (/^['"]/.test(part)) return <span key={j} style={{ color: '#A6E3A1' }}>{part}</span>;
                          // Numbers
                          if (/^\d+$/.test(part)) return <span key={j} style={{ color: '#FAB387' }}>{part}</span>;
                          // Keywords
                          if (/^(import|from|const|let|await|async|use|pub|fn|mut)$/.test(part)) return <span key={j} style={{ color: '#CBA6F7' }}>{part}</span>;
                          // Macros
                          if (part === 'vec!') return <span key={j} style={{ color: '#89B4FA' }}>{part}</span>;
                          return <span key={j}>{part}</span>;
                        })}
                      </div>
                    );
                  })}
                </pre>
              </div>
              <div style={{
                background: '#16161E', padding: '10px 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                borderTop: '1px solid #2A2A3E',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.6rem', color: '#8888AA', fontWeight: 600 }}>
                    ⚡ Flash Loan • {simToken} • {formatAmount(Number(simAmount || '0'))}
                  </span>
                </div>
                <span style={{ fontSize: '0.55rem', color: '#555577', fontWeight: 600 }}>
                  {codeLang === 'ts' ? '@vaea/flash' : codeLang === 'rust' ? 'vaea_flash' : 'vaea_flash'} SDK
                </span>
              </div>
            </div>

          </div>
        </div>
      </section>



      {/* ═══ Pool Loan CTA ═══ */}
      <section id="tokens" style={{ paddingBottom: 48 }}>
        <div className="mx">
          <div style={{
            background: 'linear-gradient(135deg, #29C1A206, #823FFF04)',
            borderRadius: 24, padding: '36px 32px',
            border: '1.5px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: 24, flexWrap: 'wrap',
          }}>
            <div style={{ flex: 1, minWidth: 280 }}>
              <div className="tag tag-purple" style={{ marginBottom: 12 }}>Live Data — {activeCount} Tokens</div>
              <h2 style={{ fontSize: 'clamp(1.3rem, 3.5vw, 1.7rem)', marginBottom: 8 }}>Explore All Flash Loan Pools</h2>
              <p style={{ color: 'var(--text-2)', fontSize: '0.88rem', lineHeight: 1.7, maxWidth: 480 }}>
                Browse <strong>{activeCount}</strong> tokens across <strong>Marginfi, Kamino & Jupiter Lend</strong>. Real-time liquidity, pricing, and protocol distribution.
              </p>
            </div>
            <Link href="/flash/pool-loan" className="btn btn-dark" style={{ fontSize: '0.9rem', padding: '14px 32px', flexShrink: 0 }}>
              View All Pools →
            </Link>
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
              { label: 'Learn', href: '/flash/learn' },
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
