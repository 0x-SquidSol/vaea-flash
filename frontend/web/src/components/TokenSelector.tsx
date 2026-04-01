'use client';
import { useState, useRef, useEffect, useMemo } from 'react';
import TokenIcon from './TokenIcon';

interface TokenOption {
  symbol: string;
  name?: string;
  mint?: string;
  logo_uri?: string;
  total_liquidity?: number;
}

interface TokenSelectorProps {
  tokens: TokenOption[];
  value: string;
  onChange: (symbol: string) => void;
}

function formatLiq(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(0);
}

export default function TokenSelector({ tokens, value, onChange }: TokenSelectorProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Focus search when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSearch('');
    }
  }, [open]);

  // Deduplicate and filter
  const uniqueTokens = useMemo(() => {
    const seen = new Set<string>();
    return tokens.filter(t => {
      if (seen.has(t.symbol)) return false;
      seen.add(t.symbol);
      return true;
    });
  }, [tokens]);

  const filtered = useMemo(() => {
    if (!search) return uniqueTokens;
    const q = search.toLowerCase();
    return uniqueTokens.filter(t =>
      t.symbol.toLowerCase().includes(q) ||
      (t.name || '').toLowerCase().includes(q)
    );
  }, [uniqueTokens, search]);

  const selected = uniqueTokens.find(t => t.symbol === value);

  // Keyboard navigation
  const [activeIdx, setActiveIdx] = useState(0);
  useEffect(() => { setActiveIdx(0); }, [search]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      onChange(filtered[activeIdx].symbol);
      setOpen(false);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {/* ── Selected token button ── */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: '100%', height: 52, borderRadius: 14,
          border: open ? '1.5px solid #29C1A2' : '1.5px solid var(--border)',
          background: 'var(--bg)', display: 'flex', alignItems: 'center', gap: 10,
          padding: '0 14px', cursor: 'pointer', fontFamily: 'Outfit',
          transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
          boxShadow: open ? '0 0 0 3px #29C1A220' : 'none',
        }}
      >
        <TokenIcon symbol={value} size={26} logoUrl={selected?.logo_uri} mint={selected?.mint} />
        <div style={{ flex: 1, textAlign: 'left' }}>
          <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text)' }}>{value}</span>
          {selected?.name && (
            <span style={{ fontWeight: 500, fontSize: '0.72rem', color: 'var(--text-3)', marginLeft: 6 }}>
              {selected.name.length > 16 ? selected.name.slice(0, 16) + '…' : selected.name}
            </span>
          )}
        </div>
        <svg width="12" height="12" viewBox="0 0 12 12" style={{ color: 'var(--text-3)', transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'rotate(0)' }}>
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      </button>

      {/* ── Dropdown ── */}
      {open && (
        <div style={{
          position: 'absolute', top: 58, left: 0, right: 0, zIndex: 100,
          background: 'white', borderRadius: 16, border: '1.5px solid var(--border)',
          boxShadow: '0 12px 40px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.06)',
          overflow: 'hidden',
          animation: 'tokenDropIn 0.2s ease',
        }}>
          {/* Search */}
          <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ position: 'relative' }}>
              <svg width="14" height="14" viewBox="0 0 14 14" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)' }}>
                <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
                <path d="M9.5 9.5L13 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                ref={inputRef}
                type="text"
                placeholder="Search token..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={handleKeyDown}
                style={{
                  width: '100%', height: 38, borderRadius: 10,
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  paddingLeft: 32, paddingRight: 12,
                  fontFamily: 'Outfit', fontSize: '0.82rem', fontWeight: 500,
                  outline: 'none', color: 'var(--text)',
                }}
              />
            </div>
          </div>

          {/* Token list */}
          <div style={{ maxHeight: 280, overflowY: 'auto', padding: '4px 0' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '20px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.78rem' }}>
                No tokens found
              </div>
            ) : filtered.map((t, i) => (
              <button
                key={t.symbol}
                type="button"
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => { onChange(t.symbol); setOpen(false); }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 14px', border: 'none', cursor: 'pointer',
                  fontFamily: 'Outfit', textAlign: 'left',
                  background: i === activeIdx ? '#29C1A210' : t.symbol === value ? '#F7F8FA' : 'transparent',
                  transition: 'background 0.12s ease',
                }}
              >
                <TokenIcon symbol={t.symbol} size={30} logoUrl={t.logo_uri} mint={t.mint} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--text)' }}>{t.symbol}</span>
                    {t.symbol === value && (
                      <span style={{
                        fontSize: '0.48rem', fontWeight: 800, color: '#29C1A2',
                        padding: '1px 5px', borderRadius: 4, background: '#29C1A215',
                        textTransform: 'uppercase', letterSpacing: '0.04em',
                      }}>Selected</span>
                    )}
                  </div>
                  <div style={{
                    fontSize: '0.68rem', fontWeight: 500, color: 'var(--text-3)',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {t.name || 'Token'}
                  </div>
                </div>
                {t.total_liquidity !== undefined && t.total_liquidity > 0 && (
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-2)', fontVariantNumeric: 'tabular-nums' }}>
                      {formatLiq(t.total_liquidity)}
                    </div>
                    <div style={{ fontSize: '0.52rem', fontWeight: 600, color: 'var(--text-3)' }}>available</div>
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Footer */}
          <div style={{ padding: '6px 14px', borderTop: '1px solid var(--border)', background: 'var(--bg)' }}>
            <span style={{ fontSize: '0.58rem', fontWeight: 600, color: 'var(--text-3)' }}>
              {uniqueTokens.length} tokens available
            </span>
          </div>
        </div>
      )}

      {/* Animation keyframes */}
      <style>{`
        @keyframes tokenDropIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
