import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Collateral Swap — Atomic Collateral Change | VAEA Flash',
  description: 'Swap DeFi collateral in one atomic Solana TX. SOL to JitoSOL, USDC to USDT — without closing your position. Zero liquidation risk. VAEA Flash.',
  keywords: 'collateral swap, flash loan, Solana DeFi, atomic swap, VAEA, change collateral, Marginfi, Kamino',
  openGraph: {
    title: 'Collateral Swap — VAEA Flash',
    description: 'Swap DeFi collateral atomically in one Solana transaction. No position close needed.',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
