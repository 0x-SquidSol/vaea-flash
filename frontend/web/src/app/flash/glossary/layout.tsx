import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Flash Loan Glossary — DeFi & Solana Terms Explained',
  description: 'Complete glossary of flash loan, DeFi, and Solana terminology. Learn what atomic transactions, liquidations, arbitrage, slippage, and more mean in the context of Solana flash loans.',
  keywords: [
    'flash loan glossary', 'DeFi glossary', 'Solana glossary', 'what is a flash loan',
    'atomic transaction definition', 'arbitrage definition', 'liquidation DeFi',
    'slippage meaning', 'Solana DeFi terms', 'flash loan terminology',
    'collateral swap', 'MEV definition', 'price impact meaning',
  ],
  openGraph: {
    title: 'Flash Loan Glossary — VAEA Flash',
    description: 'Complete DeFi and Solana flash loan glossary. 30+ terms explained.',
    type: 'website',
    url: 'https://vaea.fi/flash/glossary',
  },
  alternates: { canonical: '/flash/glossary' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
