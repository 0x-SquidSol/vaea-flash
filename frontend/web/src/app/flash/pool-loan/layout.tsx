import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pool Loan — Flash Loan Pools | VAEA Flash',
  description: 'Browse 60+ flash loan pools across Marginfi, Kamino & Jupiter Lend on Solana. Real-time liquidity, pricing, and protocol distribution.',
  keywords: [
    'flash loan pools', 'Solana flash loan', 'flash loan liquidity',
    'VAEA Flash pools', 'Marginfi pools', 'Kamino pools', 'Jupiter Lend pools',
    'SOL flash loan', 'USDC flash loan', 'DeFi lending',
  ],
  openGraph: {
    title: 'Pool Loan — Flash Loan Pools | VAEA Flash',
    description: 'Browse 60+ flash loan pools on Solana. Real-time data across Marginfi, Kamino & Jupiter Lend.',
    type: 'website',
    url: 'https://vaea.fi/flash/pool-loan',
  },
  alternates: { canonical: '/flash/pool-loan' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
