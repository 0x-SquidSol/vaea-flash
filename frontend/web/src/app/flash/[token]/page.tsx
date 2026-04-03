'use client';
import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import TokenIcon from '@/components/TokenIcon';
import Navbar from '@/components/layout/Navbar';
import { API_URL, TokenCapacity, ResolvedRoute, MatrixTokenEntry } from '@/lib/api';
import { SUPPORTED_TOKENS, formatAmount, formatUsd } from '@/lib/constants';

const PALETTE = ['#29C1A2', '#FF718F', '#823FFF', '#FF9060', '#8ECAE6'];
const PROTO_COLORS: Record<string, string> = {
  marginfi: '#29C1A2', kamino: '#823FFF',
  jupiter_lend: '#8ECAE6', default: '#9B59B6',
};

const CODE = {
  typescript: (t: string, a: string) => `import { VaeaFlash } from '@vaea/flash';

const flash = new VaeaFlash({ source: 'sdk' });

// Smart Router auto-selects cheapest path
const sig = await flash.executeSmart({
  token: '${t}',
  amount: ${a || '1000'},
  onFunds: async (ixs) => {
    ixs.push(myArbitrageIx);
    return ixs;
  }
});`,
  rust: (t: string, a: string) => `use vaea_flash_sdk::{VaeaFlash, BorrowParams};

let flash = VaeaFlash::with_rpc(
    "https://api.vaea.fi",
    "https://api.mainnet-beta.solana.com",
    &payer
)?;

let sig = flash.execute(BorrowParams {
    token: "${t}".into(),
    amount: ${a || '1000'}.0,
    instructions: vec![my_arb_ix],
    slippage_bps: Some(50),
    max_fee_bps: None,
}).await?;`,
  python: (t: string, a: string) => `from vaea_flash import VaeaFlash, VaeaConfig

async with VaeaFlash(VaeaConfig(source="sdk")) as flash:
    # Smart Router resolves optimal route
    route = await flash.get_route("${t}", ${a || '1000'})
    print(f"Strategy: {route.strategy}")

    result = await flash.borrow(
        token="${t}",
        amount=${a || '1000'},
        user_pubkey=str(wallet.pubkey()),
        user_instructions=[my_arb_ix]
    )`,
};

export default function TokenPage() {
  const params = useParams();
  const symbol = (params.token as string) || 'SOL';
  const info = SUPPORTED_TOKENS.find(t => t.symbol.toLowerCase() === symbol.toLowerCase());
  const colorIdx = Math.max(0, SUPPORTED_TOKENS.findIndex(t => t.symbol.toLowerCase() === symbol.toLowerCase()));
  const color = PALETTE[colorIdx % PALETTE.length];

  const [amount, setAmount] = useState('1000');
  const [lang, setLang] = useState<'typescript' | 'rust' | 'python'>('typescript');
  const [capacity, setCapacity] = useState<TokenCapacity | null>(null);
  const [allTokens, setAllTokens] = useState<TokenCapacity[]>([]);
  const [route, setRoute] = useState<ResolvedRoute | null>(null);
  const [matrixEntry, setMatrixEntry] = useState<MatrixTokenEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [responseMs, setResponseMs] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  // Protocol health state
  interface ProtocolStatus { status: string; paused: boolean; token_count: number; }
  interface HealthData { protocols: Record<string, ProtocolStatus>; active_protocols: number; total_protocols: number; }
  const [health, setHealth] = useState<HealthData | null>(null);

  const price = useMemo(() => {
    if (capacity && capacity.max_amount > 0 && capacity.max_amount_usd > 0) {
      return capacity.max_amount_usd / capacity.max_amount;
    }
    return null;
  }, [capacity]);

  // Fetch capacity
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${API_URL}/v1/capacity`);
        if (r.ok) {
          const data = await r.json();
          if (data.tokens?.length) setAllTokens(data.tokens);
          const tk = data.tokens?.find((t: TokenCapacity) => t.symbol.toLowerCase() === symbol.toLowerCase());
          if (tk) setCapacity(tk);
        }
      } catch {}
    })();
  }, [symbol]);

  // Fetch matrix
  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`${API_URL}/v1/matrix`);
        if (r.ok) {
          const data = await r.json();
          const entry = data.tokens?.find((t: MatrixTokenEntry) => t.symbol.toLowerCase() === symbol.toLowerCase());
          if (entry) setMatrixEntry(entry);
        }
      } catch {}
    })();
  }, [symbol]);

  // Fetch protocol health
  useEffect(() => {
    const load = async () => {
      try {
        const r = await fetch(`${API_URL}/v1/health`);
        if (r.ok) {
          const d = await r.json();
          if (d.protocols) setHealth(d);
        }
      } catch {}
    };
    load();
    const iv = setInterval(load, 30_000);
    return () => clearInterval(iv);
  }, []);

  // Fetch route when amount changes
  useEffect(() => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { setRoute(null); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const t0 = performance.now();
        const r = await fetch(`${API_URL}/v1/vte?token=${encodeURIComponent(symbol)}&amount=${amt}&source=sdk`);
        const elapsed = Math.round(performance.now() - t0);
        if (r.ok) {
          setRoute(await r.json());
          setResponseMs(elapsed);
        }
        else setRoute(null);
      } catch { setRoute(null); }
      setLoading(false);
    }, 400);
    return () => clearTimeout(t);
  }, [amount, symbol]);

  const copyCode = () => {
    navigator.clipboard.writeText(CODE[lang](symbol, amount));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isDirect = true; // All tokens are now direct-only
  const protocols = matrixEntry ? Object.entries(matrixEntry.liquidity).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]) : [];
  const maxProtoLiq = protocols.length > 0 ? Math.max(...protocols.map(([, v]) => v)) : 1;

  return (
    <div style={{ minHeight: '100vh' }}>
      <Navbar />
      <div className="mx" style={{ paddingTop: 28, paddingBottom: 80 }}>
        <Link href="/flash#tokens" style={{ color: 'var(--text-3)', fontSize: '0.82rem', textDecoration: 'none', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          ← All Tokens
        </Link>

        {/* ═══ Header ═══ */}
        <div className="fade-in" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '16px 0 24px', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <TokenIcon symbol={symbol} size={56} index={colorIdx} mint={capacity?.mint} logoUrl={capacity?.logo_uri} />
            <div>
              <h1 style={{ fontSize: '2rem', marginBottom: 4, letterSpacing: '-0.02em' }}>
                {info?.name || symbol}
              </h1>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="tag tag-default">{symbol}</span>
                <span className="tag tag-emerald">
                  Flash Loan
                </span>
                {capacity && (
                  <span className="tag tag-default">{capacity.source_protocol.replace('_', ' ')}</span>
                )}
              </div>
            </div>
          </div>
          {price && (
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '1.6rem', fontWeight: 900 }}>
                ${price >= 1 ? price.toFixed(2) : price >= 0.001 ? price.toFixed(4) : price.toExponential(2)}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontWeight: 600 }}>Live Price</div>
            </div>
          )}
        </div>

        {/* ═══ Stats ═══ */}
        <div className="fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 24 }}>
          {[
            { label: 'Max Available', value: capacity ? `${formatAmount(capacity.max_amount)}` : '—', sub: capacity?.max_amount_usd ? formatUsd(capacity.max_amount_usd) : '' },
            { label: 'Fee (SDK)', value: capacity ? `${capacity.fee_sdk.total_pct.toFixed(2)}%` : '—', sub: 'Flat fee — no swap cost', color: 'var(--emerald)' },
            { label: 'Route', value: 'Flash Loan', sub: capacity?.source_protocol?.replace('_', ' ') || '', color: '#29C1A2' },
            { label: 'Status', value: capacity?.status || 'Loading', sub: '', dot: capacity?.status === 'available' ? '#29C1A2' : '#FF718F' },
          ].map(s => (
            <div key={s.label} style={{ background: 'white', borderRadius: 18, padding: '16px 18px', border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>{s.label}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {(s as any).dot && <div style={{ width: 8, height: 8, borderRadius: '50%', background: (s as any).dot }} />}
                <div style={{ fontSize: '1.2rem', fontWeight: 900, color: (s as any).color || 'var(--text)' }}>{s.value}</div>
              </div>
              {s.sub && <div style={{ fontSize: '0.7rem', color: 'var(--text-3)', marginTop: 2 }}>{s.sub}</div>}
            </div>
          ))}
        </div>

        {/* ═══ Main Grid ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

          {/* ── Left: Simulator + Route ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Calculator */}
            <div className="card fade-in fade-in-1" style={{ border: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: '1.1rem' }}>⚡</span>
                <h3 style={{ fontSize: '1rem' }}>Flash Loan Simulator</h3>
              </div>

              <label style={{ fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>
                Borrow Amount ({symbol})
              </label>
              <input className="input" type="number" value={amount} onChange={e => setAmount(e.target.value)}
                placeholder={`e.g. 1000 ${symbol}`}
                style={{ fontSize: '1.3rem', fontWeight: 900, marginBottom: 14, padding: '14px 16px' }} />

              {/* Capacity-aware quick amounts */}
              {(() => {
                // Use matrix total liquidity (all protocols combined) - VTE handles multi-source
                const cap = matrixEntry?.total_liquidity ?? 0;
                const amt = parseFloat(amount) || 0;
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
                        <button key={p.label} onClick={() => setAmount(String(p.value))} style={{
                          flex: 1, padding: '6px 0', borderRadius: 8,
                          border: Number(amount) === p.value ? `1.5px solid ${color}` : '1px solid var(--border)',
                          background: Number(amount) === p.value ? `${color}10` : 'transparent',
                          color: Number(amount) === p.value ? color : 'var(--text-2)',
                          fontWeight: 700, fontSize: '0.68rem', cursor: 'pointer', fontFamily: 'Outfit',
                        }}>
                          {p.label}
                        </button>
                      ))}
                    </div>
                    {cap > 0 && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                          <span style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase' }}>Capacity</span>
                          <span style={{ fontSize: '0.62rem', fontWeight: 700, color: overCap ? '#FF718F' : 'var(--text-2)' }}>
                            {formatAmount(amt)} / {formatAmount(cap)} {symbol}
                          </span>
                        </div>
                        <div style={{ height: 3, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                          <div style={{
                            width: `${Math.min(pct, 100)}%`, height: '100%', borderRadius: 2,
                            background: overCap ? '#FF718F' : pct > 80 ? '#FF9060' : '#29C1A2',
                            transition: 'width 0.3s ease',
                          }} />
                        </div>
                        {overCap && (
                          <div style={{ fontSize: '0.58rem', color: '#FF718F', fontWeight: 700, marginTop: 2 }}>
                            ⚠ Exceeds available liquidity
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}

              {/* USD equivalent */}
              {route && (
                <div style={{ background: '#29C1A208', borderRadius: 14, padding: '14px 16px', border: '1px solid #29C1A215', marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#29C1A2' }}>You receive</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-3)', marginTop: 2 }}>Full amount in your wallet</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 900, fontSize: '1.15rem' }}>{formatAmount(Number(amount))} {symbol}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>≈ {formatUsd(route.amount_usd)}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Smart Router Visualization */}
            <div className="card fade-in fade-in-2" style={{ border: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span style={{ fontSize: '1.1rem' }}>🧠</span>
                <h3 style={{ fontSize: '1rem' }}>Smart Router Analysis</h3>
              </div>

              {loading ? (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-3)' }}>
                  <div style={{ width: 20, height: 20, border: '3px solid var(--border)', borderTopColor: color, borderRadius: '50%', margin: '0 auto 6px', animation: 'spin 0.6s linear infinite' }} />
                  <span style={{ fontSize: '0.82rem' }}>Evaluating routes...</span>
                </div>
              ) : route ? (
                (() => {
                  const br = route.best_route;
                  const conf = br?.confidence?.score ?? 0;
                  const confColor = conf >= 0.8 ? '#29C1A2' : conf >= 0.5 ? '#FF9060' : '#FF718F';
                  const isMulti = br?.strategy?.type === 'multi_source';
                  const totalBps = br?.breakdown?.total_bps ?? 0;
                  // Protocol liquidity from matrix (always available)
                  const protocols = matrixEntry?.liquidity
                    ? Object.entries(matrixEntry.liquidity).sort(([,a], [,b]) => b - a)
                    : [];
                  const maxLiq = protocols.length > 0 ? Math.max(...protocols.map(([,v]) => v)) : 1;
                  const selectedProto = br?.strategy?.protocol;
                  const selectedLegs = br?.strategy?.legs as { protocol: string; amount: number }[] | undefined;

                  return (
                  <div style={{ borderRadius: 16, border: '1px solid var(--border)', overflow: 'hidden' }}>
                    {/* Header */}
                    <div style={{ padding: '10px 14px', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: '0.8rem' }}>🧠</span>
                        <span style={{ fontWeight: 800, fontSize: '0.75rem' }}>Truth Engine</span>
                        <span style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-3)' }}>
                          {route.candidates_evaluated} routes
                        </span>
                      </div>
                      <span style={{ fontSize: '0.58rem', fontWeight: 700, color: 'var(--text-3)', background: 'white', padding: '2px 7px', borderRadius: 5, border: '1px solid var(--border)' }}>
                        ⚡ {responseMs}ms
                      </span>
                    </div>

                    <div style={{ padding: '16px 14px' }}>
                      {/* Amount + cost */}
                      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 16 }}>
                        <div>
                          <div style={{ fontSize: '0.52rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>
                            {isMulti ? 'Multi-Source' : 'Flash Loan'} — {symbol}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                            <span style={{ fontWeight: 900, fontSize: '1.4rem', letterSpacing: '-0.02em', lineHeight: 1 }}>{formatAmount(Number(amount))}</span>
                            <span style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--text-2)' }}>{symbol}</span>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-3)' }}>≈ {formatUsd(route.amount_usd)}</span>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.48rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>Total Cost</div>
                          <div style={{ fontWeight: 900, fontSize: '1.5rem', color: '#29C1A2', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                            {totalBps}<span style={{ fontSize: '0.65rem', fontWeight: 700, marginLeft: 2 }}>bps</span>
                          </div>
                        </div>
                      </div>

                      {/* Protocol comparison from matrix */}
                      {protocols.length > 0 && (
                      <div style={{ marginBottom: 14 }}>
                        <div style={{ fontSize: '0.5rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                          Protocol Liquidity
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {protocols.map(([proto, liq]) => {
                            const isUsed = isMulti
                              ? selectedLegs?.some(l => l.protocol === proto)
                              : selectedProto === proto;
                            const legAmt = isMulti ? selectedLegs?.find(l => l.protocol === proto)?.amount : (isUsed ? Number(amount) : undefined);
                            const barW = legAmt !== undefined && liq > 0 ? Math.max(3, (legAmt / liq) * 100) : (isUsed ? 100 : 3);
                            const hasEnough = liq >= Number(amount);

                            return (
                              <div key={proto} style={{ opacity: isUsed ? 1 : 0.55 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <div style={{ width: 7, height: 7, borderRadius: 2, background: isUsed ? '#29C1A2' : hasEnough ? 'var(--border)' : '#FF718F40' }} />
                                    <span style={{ fontWeight: 700, fontSize: '0.78rem' }}>{proto.replace(/_/g, ' ')}</span>
                                    {isUsed && <span style={{ fontSize: '0.5rem', fontWeight: 800, color: '#29C1A2', textTransform: 'uppercase' }}>Selected</span>}
                                    {!hasEnough && !isMulti && <span style={{ fontSize: '0.5rem', fontWeight: 700, color: '#FF718F' }}>Insufficient</span>}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    {isUsed && legAmt !== undefined && (
                                      <span style={{ fontWeight: 800, fontSize: '0.7rem', color: '#29C1A2', fontVariantNumeric: 'tabular-nums' }}>{formatAmount(legAmt)}</span>
                                    )}
                                    <span style={{ fontWeight: 700, fontSize: '0.68rem', color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>{formatAmount(liq)} {symbol}</span>
                                  </div>
                                </div>
                                <div style={{ height: 5, borderRadius: 3, background: 'var(--bg)' }}>
                                  <div style={{ height: '100%', borderRadius: 3, width: `${barW}%`, background: isUsed ? '#29C1A2' : hasEnough ? '#E0E0E4' : '#FF718F30', transition: 'width 0.4s ease' }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      )}

                      {/* Fee + confidence footer */}
                      <div style={{ display: 'flex', gap: 10, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', gap: 14, flex: 1 }}>
                          {[
                            { label: 'Protocol', val: br?.breakdown?.protocol_fee_bps ?? 0 },
                            { label: 'VAEA', val: br?.breakdown?.vaea_fee_bps ?? 0 },
                            { label: 'Gas', val: br?.breakdown?.gas_bps ?? 0 },
                          ].map(f => (
                            <div key={f.label}>
                              <div style={{ fontSize: '0.45rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase' }}>{f.label}</div>
                              <div style={{ fontWeight: 800, fontSize: '0.72rem', fontVariantNumeric: 'tabular-nums' }}>
                                {f.label === 'Gas' ? (
                                  f.val === 0 ? <span style={{ color: 'var(--text-3)' }}>&lt; 1 bps</span> : <>{f.val} bps</>
                                ) : (
                                  f.val === 0 ? <span style={{ color: '#29C1A2' }}>Free</span> : <>{f.val} bps</>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.45rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase' }}>Confidence</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, justifyContent: 'flex-end' }}>
                            <div style={{ width: 36, height: 3, borderRadius: 2, background: 'var(--bg)' }}>
                              <div style={{ width: `${conf * 100}%`, height: '100%', borderRadius: 2, background: confColor }} />
                            </div>
                            <span style={{ fontWeight: 800, fontSize: '0.72rem', color: confColor }}>{(conf * 100).toFixed(0)}%</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  );
                })()
              ) : (
                <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-3)', fontSize: '0.82rem' }}>
                  Enter an amount to see Smart Router analysis
                </div>
              )}
            </div>
          </div>

          {/* ── Right: Liquidity + Code ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Liquidity Matrix */}
            <div className="card fade-in fade-in-1" style={{ border: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span style={{ fontSize: '1.1rem' }}>📊</span>
                <h3 style={{ fontSize: '1rem' }}>Liquidity by Protocol</h3>
              </div>

              {protocols.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {protocols.map(([proto, liq]) => {
                    const pColor = PROTO_COLORS[proto] || PROTO_COLORS.default;
                    const pct = (liq / maxProtoLiq) * 100;
                    const usdVal = price ? liq * price : null;
                    const isPaused = health?.protocols?.[proto]?.paused ?? false;
                    return (
                      <div key={proto} style={{ opacity: isPaused ? 0.4 : 1, transition: 'opacity 0.3s' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.82rem', textTransform: 'capitalize', textDecoration: isPaused ? 'line-through' : 'none' }}>
                              {proto.replace('_', ' ')}
                            </span>
                            {isPaused && (
                              <span style={{ fontSize: '0.52rem', fontWeight: 800, color: '#FF718F', textTransform: 'uppercase', background: '#FF718F12', padding: '1px 5px', borderRadius: 4, border: '1px solid #FF718F25' }}>⏸ Paused</span>
                            )}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            {isPaused ? (
                              <span style={{ fontWeight: 700, fontSize: '0.78rem', color: '#FF718F' }}>—</span>
                            ) : (
                              <>
                                <span style={{ fontWeight: 800, fontSize: '0.85rem', fontVariantNumeric: 'tabular-nums' }}>
                                  {formatAmount(liq)}
                                </span>
                                {usdVal && (
                                  <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', marginLeft: 6 }}>
                                    {formatUsd(usdVal)}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        <div style={{ height: 8, borderRadius: 4, background: `${pColor}15`, overflow: 'hidden' }}>
                          <div style={{
                            height: '100%', borderRadius: 4, width: isPaused ? '0%' : `${pct}%`,
                            background: `linear-gradient(90deg, ${pColor}, ${pColor}90)`,
                            transition: 'width 0.5s var(--ease)',
                          }} />
                        </div>
                      </div>
                    );
                  })}
                  {matrixEntry && (
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4, display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.82rem' }}>Total</span>
                      <div>
                        <span style={{ fontWeight: 900, fontSize: '0.92rem' }}>{formatAmount(matrixEntry.total_liquidity)}</span>
                        {matrixEntry.total_liquidity_usd > 0 && (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', marginLeft: 6 }}>{formatUsd(matrixEntry.total_liquidity_usd)}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-3)', fontSize: '0.82rem' }}>
                  Loading liquidity data...
                </div>
              )}
            </div>

            {/* SDK Code */}
            <div className="card fade-in fade-in-2" style={{ border: 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '1.1rem' }}>📦</span>
                  <h3 style={{ fontSize: '1rem' }}>Quick Start</h3>
                </div>
                <div className="tabs">
                  <button className={`tab ${lang === 'typescript' ? 'active' : ''}`} onClick={() => setLang('typescript')}>TS</button>
                  <button className={`tab ${lang === 'rust' ? 'active' : ''}`} onClick={() => setLang('rust')}>Rust</button>
                  <button className={`tab ${lang === 'python' ? 'active' : ''}`} onClick={() => setLang('python')}>Py</button>
                </div>
              </div>

              <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(0,0,0,0.06)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 14px', background: '#1c1c1c', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ fontSize: '0.6rem', fontWeight: 700, color: 'rgba(255,255,255,0.35)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{lang}</span>
                  <button onClick={copyCode} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.62rem', fontWeight: 700, color: copied ? '#29C1A2' : 'rgba(255,255,255,0.4)' }}>
                    {copied ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
                <pre style={{ margin: 0, padding: '14px 18px', background: '#1a1a1a', overflowX: 'auto' }}>
                  <code style={{ fontFamily: "'SF Mono', 'Fira Code', monospace", fontSize: '0.75rem', lineHeight: 1.7, color: '#e0e0e0' }}>{CODE[lang](symbol, amount)}</code>
                </pre>
              </div>
              <div style={{ marginTop: 10, padding: '8px 14px', background: 'var(--bg)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', fontWeight: 600 }}>Install →</span>
                <code style={{ fontFamily: "'SF Mono', monospace", fontWeight: 700, fontSize: '0.75rem', color: 'var(--text)' }}>
                  {lang === 'typescript' ? 'npm i @vaea/flash' : lang === 'rust' ? 'cargo add vaea-flash-sdk' : 'pip install vaea-flash'}
                </code>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ FAQ ═══ */}
        <div className="fade-in" style={{ marginTop: 40 }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 900, marginBottom: 16, letterSpacing: '-0.02em' }}>
            FAQ — {symbol} Flash Loan
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {getFaq(symbol, info?.name || symbol, 'direct', capacity).map((faq, i) => (
              <details key={i} style={{ background: 'white', borderRadius: 14, border: '1px solid var(--border)', overflow: 'hidden' }}>
                <summary style={{ padding: '14px 18px', cursor: 'pointer', fontWeight: 700, fontSize: '0.88rem', listStyle: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {faq.q}
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-3)', flexShrink: 0, marginLeft: 12 }}>▼</span>
                </summary>
                <div style={{ padding: '0 18px 14px', fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.7, borderTop: '1px solid var(--border)' }}>
                  <p style={{ marginTop: 10 }}>{faq.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* ═══ Other Tokens ═══ */}
        <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
            Other Flash Loan Tokens
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(allTokens.length > 0 ? allTokens : SUPPORTED_TOKENS).filter(t => t.symbol.toLowerCase() !== symbol.toLowerCase()).slice(0, 14).map((t, i) => (
              <Link key={`${t.symbol}-${i}`} href={`/flash/${t.symbol}`} style={{
                padding: '4px 12px 4px 5px', borderRadius: 18, background: 'white',
                fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)',
                border: '1px solid var(--border)', textDecoration: 'none',
                transition: 'all 0.15s', display: 'inline-flex', alignItems: 'center', gap: 5,
              }}>
                <TokenIcon symbol={t.symbol} size={20} index={i} logoUrl={(t as TokenCapacity).logo_uri} mint={(t as TokenCapacity).mint} />
                {t.symbol}
              </Link>
            ))}
            <Link href="/flash#tokens" style={{
              padding: '5px 12px', borderRadius: 18, background: 'var(--bg)',
              fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-2)',
              border: '1px solid var(--border)', textDecoration: 'none',
            }}>
              All tokens →
            </Link>
          </div>
        </div>

        {/* JSON-LD */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org', '@type': 'FAQPage',
            mainEntity: getFaq(symbol, info?.name || symbol, 'direct', capacity).map(faq => ({
              '@type': 'Question', name: faq.q,
              acceptedAnswer: { '@type': 'Answer', text: faq.a },
            })),
          }),
        }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org', '@type': 'FinancialProduct',
            name: `${symbol} Flash Loan`,
            description: `Flash loan ${info?.name || symbol} (${symbol}) on Solana with VAEA Flash.`,
            provider: { '@type': 'Organization', name: 'VAEA Flash', url: 'https://vaea.fi' },
            url: `https://vaea.fi/flash/${symbol}`,
          }),
        }} />
      </div>

      <style jsx>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ═══════════════════════════════════════════
//  SEO Helpers
// ═══════════════════════════════════════════

function getFaq(
  symbol: string, name: string, route: string,
  capacity: { fee_sdk?: { total_pct?: number }; max_amount?: number; source_protocol?: string } | null
) {
  const feePct = capacity?.fee_sdk?.total_pct?.toFixed(2) || '0.02';
  const maxAmt = capacity?.max_amount ? `up to ${capacity.max_amount.toLocaleString()} ${symbol}` : `large amounts of ${symbol}`;

  return [
    {
      q: `What is a ${symbol} flash loan?`,
      a: `A ${symbol} flash loan lets you borrow ${name} (${symbol}) with zero collateral in a single Solana transaction. You receive the full amount, execute your strategy (arbitrage, liquidation, collateral swap), and repay — all atomically. If repayment fails, the entire transaction reverts.`,
    },
    {
      q: `How much does a ${symbol} flash loan cost?`,
      a: `The current fee is ${feePct}%. This is the flat VAEA SDK fee (2 bps) — no swap costs since ${symbol} is borrowed directly from lending protocols.`,
    },
    {
      q: `How much ${symbol} can I borrow?`,
      a: `You can borrow ${maxAmt}. Liquidity is pulled from ${capacity?.source_protocol?.replace('_', ' ') || 'Solana lending protocols'} and updated every 10 seconds.`,
    },
    {
      q: `Which SDKs support ${symbol} flash loans?`,
      a: `TypeScript (npm i @vaea/flash), Rust (cargo add vaea-flash-sdk), and Python (pip install vaea-flash). All include simulation, fee estimation, and Smart Router.`,
    },
    {
      q: `Is it safe?`,
      a: `Yes. Flash loans are atomic — the entire transaction succeeds or reverts. You never lose funds.`,
    },
  ];
}
