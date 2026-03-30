'use client';
import { useState } from 'react';

// Static images for known tokens (highest quality, in /public/tokens/)
const ICON_MAP: Record<string, string> = {
  SOL: '/tokens/s_sol.webp',
  USDC: '/tokens/s_usdc.webp',
  USDT: '/tokens/s_usdt.webp',
  JitoSOL: '/tokens/s_jitosol.webp',
  JupSOL: '/tokens/jupsol.png',
  JUP: '/tokens/s_jup.webp',
  JLP: '/tokens/jupiter_perps.png',
  cbBTC: '/tokens/cbbtc.webp',
  mSOL: '/tokens/msol.png',
  bSOL: '/tokens/blazesolana.png',
  INF: '/tokens/infSOL.png',
  laineSOL: '/tokens/lainesol.webp',
  TRUMP: '/tokens/s_trump.webp',
  PENGU: '/tokens/s_pengu.webp',
  BONK: '/tokens/s_bonk.webp',
  WIF: '/tokens/s_wif.webp',
  RAY: '/tokens/s_ray.webp',
  HNT: '/tokens/s_hnt.webp',
  RNDR: '/tokens/RNDR.png',
  JITO: '/tokens/s_jto.webp',
  KMNO: '/tokens/s_kmno.webp',
  PYUSD: '/tokens/s_pyusd.webp',
  USDS: '/tokens/s_usds.webp',
  USD1: '/tokens/s_usd1.webp',
  USDG: '/tokens/s_usdg.webp',
  EURC: '/tokens/s_eurc.webp',
  wETH: '/tokens/s_weth.png',
  PYTH: '/tokens/s_pyth.png',
  W: '/tokens/s_w.png',
  ORCA: '/tokens/s_orca.png',
};

// Known mint → Solana Token Registry CDN mapping for dynamic logos
const MINT_CDN_MAP: Record<string, string> = {
  'So11111111111111111111111111111111111111112': 'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB': 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
};

const FALLBACK_COLORS = [
  '#29C1A2', '#FF718F', '#823FFF', '#FF9060', '#8ECAE6',
  '#9B59B6', '#E74C3C', '#3498DB', '#2ECC71', '#F39C12',
  '#1ABC9C', '#E67E22', '#2980B9', '#8E44AD', '#D35400',
];

function symbolToColor(symbol: string): string {
  const hash = Math.abs(symbol.split('').reduce((a, c) => a + c.charCodeAt(0), 0));
  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
}

interface TokenIconProps {
  symbol: string;
  size?: number;
  index?: number;
  /** Optional external logo URL (e.g. from Jupiter Token List) */
  logoUrl?: string;
  /** Mint address for CDN fallback */
  mint?: string;
}

export default function TokenIcon({ symbol, size = 36, index = 0, logoUrl, mint }: TokenIconProps) {
  const [imgError, setImgError] = useState(false);
  const [cdnError, setCdnError] = useState(false);

  // Priority: 1) Static local icon, 2) External logoUrl, 3) CDN from mint, 4) Colored circle
  const staticSrc = ICON_MAP[symbol];

  // CDN fallback using mint address (Jupiter CDN — more reliable than GitHub)
  const cdnSrc = mint && !cdnError
    ? `https://cdn.jupiter.so/cdn-cgi/image/width=64/https://tokens.jup.ag/${mint}/logo.png`
    : null;

  const src = staticSrc || (logoUrl && !imgError ? logoUrl : null);
  const fallbackSrc = !src && cdnSrc ? cdnSrc : null;

  const color = symbolToColor(symbol);

  return (
    <div className="token-coin" style={{ width: size, height: size }}>
      <div className="token-coin-inner" style={{ width: size, height: size }}>
        {src ? (
          <img
            src={src}
            alt={symbol}
            width={size}
            height={size}
            style={{ borderRadius: '50%', objectFit: 'cover', display: 'block' }}
            onError={() => setImgError(true)}
          />
        ) : fallbackSrc ? (
          <img
            src={fallbackSrc}
            alt={symbol}
            width={size}
            height={size}
            style={{ borderRadius: '50%', objectFit: 'cover', display: 'block' }}
            onError={() => setCdnError(true)}
          />
        ) : (
          <div
            style={{
              width: size,
              height: size,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 800,
              fontSize: size * 0.36,
              background: `linear-gradient(135deg, ${color}, ${color}cc)`,
              boxShadow: `0 2px 8px ${color}30`,
            }}
          >
            {symbol.slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
}
