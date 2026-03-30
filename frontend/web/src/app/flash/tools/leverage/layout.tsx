import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'One-Click Leverage — Flash Loan Leverage on Solana | VAEA Flash',
  description: 'Up to 5x leveraged DeFi positions in one Solana TX. SOL, JitoSOL, mSOL \u2014 no manual looping, instant unwind. Powered by VAEA Flash.',
  keywords: 'leverage, flash loan leverage, Solana DeFi, one-click leverage, VAEA, loop leverage, 5x leverage, Marginfi leverage, Kamino leverage',
  openGraph: {
    title: 'One-Click Leverage — VAEA Flash',
    description: 'Create up to 5x leveraged DeFi positions in one atomic Solana transaction.',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
