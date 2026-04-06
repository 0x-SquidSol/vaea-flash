import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'VAEA Flash — Flash Loan Infrastructure for Solana | AI Plugins, CTX, SDK',
  description: 'Flash loan infrastructure for AI agents (Agent Kit, GOAT, MCP), protocol developers (CTX), and bot builders (SDK). Aggregates Marginfi, Kamino & Jupiter Lend. 65+ tokens, 2 bps fee.',
  keywords: [
    'VAEA Flash', 'flash loan Solana', 'solana agent kit plugin', 'GOAT SDK flash loan',
    'AI agent flash loan', 'autonomous DeFi agent', 'flash loan plugin',
    'zero-cpi flash loan', 'flash loan aggregator', 'Solana DeFi',
    'SOL flash loan', 'USDC flash loan', 'JitoSOL flash loan', 'mSOL flash loan',
    'Marginfi flash loan', 'Kamino flash loan', 'Jupiter Lend flash loan',
    'flash loan SDK', 'flash loan 2 bps', 'CTX No-CPI',
  ],
  openGraph: {
    title: 'VAEA Flash — Flash Loan Infrastructure for Solana',
    description: 'AI plugins for agents. CTX for protocols. SDK for bot developers. Aggregates 3 protocols, 65+ tokens, 2 bps fee.',
    type: 'website',
    url: 'https://vaea.fi/flash',
  },
  alternates: { canonical: '/flash' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
