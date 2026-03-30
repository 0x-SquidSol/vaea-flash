import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Self-Liquidation — Save 5-15% on DeFi Liquidations | VAEA Flash',
  description: 'Avoid 5-15% liquidation penalties on Solana. Self-liquidate your Marginfi or Kamino position with VAEA Flash and pay only 0.02%. Atomic.',
  keywords: 'self-liquidation, DeFi liquidation, flash loan, Solana, avoid liquidation penalty, VAEA, Marginfi, Kamino, health factor',
  openGraph: {
    title: 'Self-Liquidation — VAEA Flash',
    description: 'Self-liquidate your DeFi position for 0.02% instead of 5-15%. Save thousands on Solana.',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
