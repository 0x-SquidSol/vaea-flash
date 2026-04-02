/* ═══ VAEA Flash Docs — Navigation Registry ═══ */

export interface DocPage {
  slug: string;
  title: string;
  description: string;
  icon: string;
  headings: { id: string; label: string; level: 2 | 3 }[];
}

export interface NavGroup {
  title: string;
  pages: DocPage[];
}

export type DocTrack = 'sdk' | 'ctx';

/* ── SDK Track — Flash Loan Aggregator ── */
export const SDK_NAV: NavGroup[] = [
  {
    title: 'Getting Started',
    pages: [
      { slug: 'introduction', title: 'Introduction', description: 'What is VAEA Flash — overview, features, packages, audiences', icon: '📖',
        headings: [{ id: 'why', label: 'Why VAEA Flash', level: 2 }, { id: 'features', label: '11 SDK Features', level: 2 }, { id: 'packages', label: 'Packages', level: 2 }, { id: 'audiences', label: 'Who Is It For', level: 2 }, { id: 'status', label: 'Status & Roadmap', level: 2 }] },
      { slug: 'quickstart', title: 'Quick Start', description: 'Install, initialize, and execute your first flash loan in 5 minutes', icon: '🚀',
        headings: [{ id: 'install', label: 'Installation', level: 2 }, { id: 'init', label: 'Initialize Client', level: 2 }, { id: 'first-loan', label: 'First Flash Loan', level: 2 }, { id: 'under-hood', label: 'Under the Hood', level: 2 }, { id: 'modes', label: 'Execution Modes', level: 2 }, { id: 'devnet', label: 'Devnet Testing', level: 2 }] },
    ],
  },
  {
    title: 'Core Concepts',
    pages: [
      { slug: 'architecture', title: 'Architecture', description: 'Sandwich pattern, PDAs, multi-protocol routing, security model', icon: '🏗️',
        headings: [{ id: 'sandwich', label: 'Sandwich Pattern', level: 2 }, { id: 'pdas', label: 'Program Accounts', level: 2 }, { id: 'routing', label: 'Multi-Protocol Routing', level: 2 }, { id: 'alt', label: 'Address Lookup Tables', level: 2 }, { id: 'security', label: 'Security Model', level: 2 }] },
      { slug: 'supported-tokens', title: 'Supported Tokens', description: '60+ dynamically discovered tokens via 3 lending protocols', icon: '🪙',
        headings: [{ id: 'direct', label: 'Direct Route Tokens', level: 2 }] },
      { slug: 'routing', title: 'Routing & Routes', description: 'Protocol priority, multi-source routing, fallback behavior', icon: '🔀',
        headings: [{ id: 'how', label: 'How Routing Works', level: 2 }, { id: 'priority', label: 'Protocol Priority', level: 2 }, { id: 'fallback', label: 'Fallback Behavior', level: 2 }] },
      { slug: 'fees', title: 'Fees & Pricing', description: 'Flat 2 bps (0.02%) for all tiers — SDK, UI, Protocol', icon: '💰',
        headings: [{ id: 'tiers', label: 'Fee Tiers', level: 2 }, { id: 'on-chain', label: 'On-Chain Logic', level: 2 }, { id: 'calculator', label: 'Fee Calculator', level: 2 }, { id: 'direct-example', label: 'Direct Route Example', level: 2 }, { id: 'comparison', label: 'Fee Comparison', level: 2 }] },
    ],
  },
  {
    title: 'Features',
    pages: [
      { slug: 'turbo-mode', title: 'Turbo Mode', description: '~91µs local build, zero API calls, 2000× faster', icon: '⚡',
        headings: [{ id: 'comparison', label: 'Latency Comparison', level: 2 }, { id: 'code', label: 'Code Examples', level: 2 }, { id: 'how', label: 'How It Works', level: 2 }, { id: 'local-build', label: 'localBuild() API', level: 2 }, { id: 'when', label: 'When to Use', level: 2 }, { id: 'borrow-vs-execute', label: 'borrowLocal() vs executeLocal()', level: 2 }] },
      { slug: 'simulation', title: 'Simulation', description: 'Dry-run flash loans without spending SOL', icon: '🔬',
        headings: [{ id: 'real-time-fees', label: 'Real-Time Fee Calculation', level: 2 }, { id: 'code', label: 'Code Examples', level: 2 }, { id: 'response', label: 'Response Schema', level: 2 }, { id: 'use-cases', label: 'Use Cases', level: 2 }] },
      { slug: 'multi-token-flash', title: 'Multi-Token Flash', description: 'Borrow multiple tokens in a single atomic TX', icon: '🔗',
        headings: [{ id: 'pattern', label: 'Transaction Pattern', level: 2 }, { id: 'code', label: 'Code Examples', level: 2 }, { id: 'pda', label: 'PDA Isolation', level: 2 }, { id: 'limits', label: 'Limits', level: 2 }] },
      { slug: 'profitability-check', title: 'Profitability Check', description: 'Cost estimation and profit analysis before sending', icon: '📊',
        headings: [{ id: 'code', label: 'Usage', level: 2 }, { id: 'levels', label: 'Recommendation Levels', level: 2 }, { id: 'breakdown', label: 'Cost Breakdown', level: 2 }] },
      { slug: 'smart-retry', title: 'Smart Retry', description: 'Auto retry with priority fee escalation', icon: '🔄',
        headings: [{ id: 'how', label: 'How It Works', level: 2 }, { id: 'code', label: 'Code Examples', level: 2 }, { id: 'errors', label: 'Error Classification', level: 2 }, { id: 'config', label: 'Config Reference', level: 2 }] },
      { slug: 'jito-bundles', title: 'Jito Bundles', description: 'Private MEV-protected bundles via Block Engine', icon: '🛡️',
        headings: [{ id: 'code', label: 'Code Examples', level: 2 }, { id: 'tips', label: 'Tip Strategies', level: 2 }, { id: 'gives', label: 'What Jito Gives You', level: 2 }, { id: 'limits', label: 'Limitations', level: 2 }, { id: 'regions', label: 'Block Engine Regions', level: 2 }, { id: 'poll', label: 'pollBundleStatus()', level: 2 }] },
      { slug: 'warm-cache', title: 'Warm Cache', description: 'Pre-warm PDAs and lookup tables for instant TX', icon: '🔥',
        headings: [{ id: 'code', label: 'Usage', level: 2 }, { id: 'cached', label: 'What Gets Cached', level: 2 }, { id: 'api', label: 'Advanced API', level: 2 }] },
      { slug: 'fee-guard', title: 'Fee Guard', description: 'Max fee protection — auto-reject expensive TXs', icon: '🚧',
        headings: [{ id: 'code', label: 'Usage', level: 2 }, { id: 'recommended', label: 'Recommended Settings', level: 2 }] },
      { slug: 'auto-slippage', title: 'Auto Slippage', description: 'Dynamic slippage calculation per token', icon: '🎯',
        headings: [{ id: 'code', label: 'Usage', level: 2 }, { id: 'by-token', label: 'Slippage by Token', level: 2 }, { id: 'manual', label: 'Calculate Manually', level: 2 }] },
      { slug: 'execute-smart', title: 'executeSmart()', description: 'Auto-routed multi-source execution — splits across protocols', icon: '🧠',
        headings: [{ id: 'what', label: 'What is executeSmart', level: 2 }, { id: 'how', label: 'How It Works', level: 2 }, { id: 'code', label: 'Code Examples', level: 2 }, { id: 'vs-execute', label: 'vs execute()', level: 2 }] },
      { slug: 'read-flash-state', title: 'readFlashState()', description: 'Read on-chain FlashState PDA for composability', icon: '👁️',
        headings: [{ id: 'what', label: 'What is readFlashState', level: 2 }, { id: 'code', label: 'Code Examples', level: 2 }, { id: 'composability', label: 'Composability', level: 2 }, { id: 'use-cases', label: 'Use Cases', level: 2 }] },
    ],
  },
  {
    title: 'Developer Reference',
    pages: [
      { slug: 'rest-api', title: 'REST API', description: 'HTTP endpoints, parameters, response schemas', icon: '🌐',
        headings: [{ id: 'capacity', label: 'GET /v1/capacity', level: 2 }, { id: 'quote', label: 'GET /v1/quote', level: 2 }, { id: 'build', label: 'POST /v1/build', level: 2 }, { id: 'parse', label: 'parseApiInstruction()', level: 2 }, { id: 'health', label: 'GET /v1/health', level: 2 }, { id: 'matrix', label: 'GET /v1/matrix', level: 2 }, { id: 'vte', label: 'GET /v1/vte', level: 2 }, { id: 'sources', label: 'GET /v1/sources', level: 2 }, { id: 'discovery', label: 'GET /v1/discovery', level: 2 }, { id: 'aggregated', label: 'GET /v1/capacity/aggregated', level: 2 }, { id: 'limits', label: 'Rate Limits', level: 2 }] },
      { slug: 'sdk-utilities', title: 'SDK Utilities', description: 'Helper methods: getTokenCapacity, getHealth, getLiquidityMatrix, getRoute...', icon: '🔧',
        headings: [{ id: 'token-capacity', label: 'getTokenCapacity()', level: 2 }, { id: 'health', label: 'getHealth()', level: 2 }, { id: 'matrix', label: 'getLiquidityMatrix()', level: 2 }, { id: 'route', label: 'getRoute()', level: 2 }, { id: 'discovery', label: 'getDiscovery()', level: 2 }, { id: 'aggregated', label: 'getAggregatedCapacity()', level: 2 }] },
      { slug: 'error-codes', title: 'Error Codes', description: 'Complete error reference — codes, causes, fixes', icon: '🔴',
        headings: [{ id: 'sdk-errors', label: 'SDK Error Codes', level: 2 }, { id: 'onchain', label: 'On-Chain Errors (Anchor)', level: 2 }, { id: 'handling', label: 'Error Handling', level: 2 }] },
      { slug: 'faq', title: 'FAQ', description: 'Frequently asked questions', icon: '❓',
        headings: [{ id: 'what', label: 'What is a flash loan?', level: 2 }, { id: 'difference', label: 'How is VAEA different?', level: 2 }, { id: 'devnet', label: 'Can I use devnet?', level: 2 }, { id: 'cost', label: 'How much does it cost?', level: 2 }, { id: 'sdk', label: 'Which SDK?', level: 2 }] },
    ],
  },
  {
    title: 'R&D',
    pages: [
      { slug: 'vsol-v2', title: 'vSOL — Unlimited Flash', description: 'Unlimited flash loans via mint/burn mechanism — zero congestion', icon: '✨',
        headings: [{ id: 'vision', label: 'Vision', level: 2 }, { id: 'problem', label: 'The Problem Today', level: 2 }, { id: 'solution', label: 'How vSOL Works', level: 2 }, { id: 'congestion', label: 'Zero Congestion', level: 2 }, { id: 'security', label: 'Security Model', level: 2 }, { id: 'roadmap', label: 'Roadmap', level: 2 }] },
    ],
  },
];

/* ── CTX Track — Zero-CPI Protocol Verification ── */
export const CTX_NAV: NavGroup[] = [
  {
    title: 'Getting Started',
    pages: [
      { slug: 'ctx-introduction', title: 'Introduction', description: 'What is CTX No-CPI — zero-CPI flash loan verification for Solana protocols', icon: '📖',
        headings: [{ id: 'why', label: 'Why CTX Exists', level: 2 }, { id: 'how', label: 'How It Works', level: 2 }, { id: 'what-you-get', label: 'What verify() Returns', level: 2 }, { id: 'packages', label: 'Package', level: 2 }, { id: 'status', label: 'Status', level: 2 }] },
      { slug: 'ctx-quickstart', title: 'Quick Start', description: 'Add flash loan verification to your program in 3 steps', icon: '🚀',
        headings: [{ id: 'install', label: '1. Install', level: 2 }, { id: 'accounts', label: '2. Add Accounts', level: 2 }, { id: 'verify', label: '3. Call verify()', level: 2 }, { id: 'tx-layout', label: 'Transaction Layout', level: 2 }, { id: 'native', label: 'Native Program', level: 2 }, { id: 'test', label: 'Test on Devnet', level: 2 }] },
    ],
  },
  {
    title: 'Core Concepts',
    pages: [
      { slug: 'zero-cpi-integration', title: 'Integration Guide', description: 'Complete integration walkthrough — Anchor, native, CPI depth, use cases', icon: '🔌',
        headings: [{ id: 'problem', label: 'The Problem: CPI Depth', level: 2 }, { id: 'how-it-works', label: 'How It Works', level: 2 }, { id: 'install', label: '1. Install', level: 2 }, { id: 'tx-structure', label: '2. TX Structure', level: 2 }, { id: 'anchor-example', label: '3. Anchor Integration', level: 2 }, { id: 'native-example', label: '4. Native Program', level: 2 }, { id: 'flash-state', label: '5. FlashState PDA', level: 2 }, { id: 'exclusivity', label: '6. Why Only VAEA', level: 2 }, { id: 'security', label: '7. Security Model', level: 2 }, { id: 'costs', label: '8. Cost Breakdown', level: 2 }, { id: 'use-cases', label: '9. Use Cases', level: 2 }, { id: 'faq', label: 'FAQ', level: 2 }] },
      { slug: 'ctx-flash-state', title: 'FlashState PDA', description: '99-byte account layout, derivation, lifecycle, client-side reading', icon: '📦',
        headings: [{ id: 'layout', label: 'Account Layout', level: 2 }, { id: 'derivation', label: 'PDA Derivation', level: 2 }, { id: 'lifecycle', label: 'Lifecycle', level: 2 }, { id: 'size', label: 'Why 99 Bytes?', level: 2 }, { id: 'derive-client', label: 'Derive from Client', level: 2 }, { id: 'read-client', label: 'Read from Client', level: 2 }] },
    ],
  },
  {
    title: 'Security',
    pages: [
      { slug: 'ctx-security', title: 'Security Model', description: 'Forgery prevention, replay protection, instruction introspection', icon: '🛡️',
        headings: [{ id: 'guarantees', label: 'Guarantees', level: 2 }, { id: 'forgery', label: 'PDA Forgery', level: 2 }, { id: 'replay', label: 'Replay Prevention', level: 2 }, { id: 'introspection', label: 'Instruction Introspection', level: 2 }, { id: 'cpi-depth', label: 'CPI Depth Comparison', level: 2 }, { id: 'immutability', label: 'Program Immutability', level: 2 }] },
    ],
  },
  {
    title: 'Developer Reference',
    pages: [
      { slug: 'ctx-reference', title: 'API Reference', description: 'verify() API, FlashContext struct, error types, constants', icon: '🔧',
        headings: [{ id: 'verify-api', label: 'verify()', level: 2 }, { id: 'flash-context', label: 'FlashContext', level: 2 }, { id: 'errors', label: 'Error Types', level: 2 }, { id: 'constants', label: 'Constants', level: 2 }, { id: 'costs', label: 'Cost Breakdown', level: 2 }, { id: 'use-cases', label: 'Use Cases', level: 2 }, { id: 'faq', label: 'FAQ', level: 2 }] },
    ],
  },
];

/* ── Combined for slug resolution ── */
export const NAV = [...SDK_NAV, ...CTX_NAV];
export const ALL_PAGES = NAV.flatMap(g => g.pages);
export const SLUGS = ALL_PAGES.map(p => p.slug);

/* ── Track detection from slug ── */
const CTX_SLUGS = new Set(CTX_NAV.flatMap(g => g.pages.map(p => p.slug)));
export function getTrackForSlug(slug: string): DocTrack {
  return CTX_SLUGS.has(slug) ? 'ctx' : 'sdk';
}
