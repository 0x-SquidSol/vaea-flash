import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'VAEA Flash — Zero-CPI Flash Loan Standard for Solana',
  description: 'Lightest flash loan on Solana. 98-byte state, 5 accounts, 0.02% fee. Smart Router across Marginfi, Kamino & Jupiter Lend. 120+ tokens.',
  keywords: [
    'zero-cpi flash loan', 'Solana flash loan standard', 'flash loan aggregator',
    'ERC-3156 Solana', 'VAEA Flash', 'lightest flash loan', 'zero CPI',
    'SOL flash loan', 'USDC flash loan', 'JitoSOL flash loan', 'mSOL flash loan',
    'Marginfi flash loan', 'Kamino flash loan', 'Jupiter Lend flash loan',
    'flash loan SDK', 'Solana DeFi', 'flash loan 2 bps',
  ],
  openGraph: {
    title: 'VAEA Flash — Zero-CPI Flash Loan Standard',
    description: '98 bytes. 5 accounts. 2 bps. 11 SDK features. The lightest flash loan aggregator on Solana.',
    type: 'website',
    url: 'https://vaea.fi/flash',
  },
  alternates: { canonical: '/flash' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
