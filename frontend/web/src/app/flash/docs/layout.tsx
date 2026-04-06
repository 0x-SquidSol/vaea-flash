import type { Metadata } from 'next';
import DocsLayout from './DocsLayout';

export const metadata: Metadata = {
  title: { template: '%s — VAEA Flash Docs', default: 'Documentation — VAEA Flash' },
  description: 'VAEA Flash docs: AI agent plugins (Agent Kit, GOAT SDK, MCP), SDK reference (TypeScript, Rust), CTX No-CPI for protocols, REST API, routing, and code examples for Solana flash loans.',
  keywords: ['flash loan documentation', 'flash loan SDK', 'Solana flash loan API', 'VAEA Flash docs', 'solana agent kit plugin', 'GOAT SDK', 'AI agent flash loan', 'TypeScript flash loan', 'Rust flash loan', 'CTX No-CPI'],
  openGraph: {
    title: 'Documentation — VAEA Flash',
    description: 'AI plugins for agents. SDK for bot developers. CTX for protocols. Complete flash loan documentation.',
    type: 'website',
    url: 'https://vaea.fi/flash/docs',
  },
  alternates: { canonical: '/flash/docs' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <DocsLayout>{children}</DocsLayout>;
}
