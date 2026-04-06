import type { Metadata } from 'next';
import DocsLayout from './DocsLayout';

export const metadata: Metadata = {
  title: { template: '%s — VAEA Flash Docs', default: 'Documentation — VAEA Flash' },
  description: 'VAEA Flash docs: MCP for AI agents, SDK reference (TypeScript, Rust), CTX No-CPI for protocols, REST API, routing, and code examples for Solana flash loans.',
  keywords: ['flash loan documentation', 'flash loan SDK', 'Solana flash loan API', 'VAEA Flash docs', 'MCP server', 'flash loan MCP', 'TypeScript flash loan', 'Rust flash loan', 'CTX No-CPI', 'AI agent flash loan'],
  openGraph: {
    title: 'Documentation — VAEA Flash',
    description: 'MCP for AI agents. SDK for bot developers. CTX for protocols. Complete flash loan documentation.',
    type: 'website',
    url: 'https://vaea.fi/flash/docs',
  },
  alternates: { canonical: '/flash/docs' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <DocsLayout>{children}</DocsLayout>;
}
