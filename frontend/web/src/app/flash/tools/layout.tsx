import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DeFi Tools — Collateral Swap, Leverage, Self-Liq | VAEA Flash',
  description: 'Flash loan DeFi tools on Solana. Collateral Swap, Self-Liquidation (save 5-15%), One-Click Leverage. All atomic, from 0.02% fee.',
  keywords: 'flash loan tools, Solana DeFi tools, collateral swap, self-liquidation, leverage, VAEA Flash, atomic transactions, DeFi automation',
  openGraph: {
    title: 'Flash Loan DeFi Tools — VAEA Flash',
    description: 'Atomic DeFi tools powered by flash loans on Solana. Swap collateral, self-liquidate, leverage — all in one transaction.',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
