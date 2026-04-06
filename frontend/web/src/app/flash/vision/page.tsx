import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Vision — VAEA Flash',
  description: 'Why we\'re building VAEA. The story of flash loans, from Marble Protocol to Solana infrastructure.',
};

export default function VisionPage() {
  return (
    <>
      <Navbar />

      <article style={{ maxWidth: 640, margin: '0 auto', padding: 'clamp(60px, 10vw, 100px) 20px clamp(60px, 10vw, 80px)' }}>

        {/* Title */}
        <div style={{ marginBottom: 48 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 14px 4px 6px', borderRadius: 'var(--r-full)', background: 'var(--emerald-bg)', color: 'var(--emerald)', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
            <img src="/favi.png" alt="VAEA" style={{ width: 18, height: 18 }} />
            Vision
          </div>
          <h1 style={{ fontSize: 'clamp(1.8rem, 4.5vw, 2.6rem)', fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1.15, marginBottom: 16 }}>
            Why we{"'"}re building VAEA.
          </h1>
          <p style={{ color: 'var(--text-3)', fontSize: '0.82rem' }}>
            April 2026
          </p>
        </div>

        {/* --- Essay body --- */}
        <div style={{ color: 'var(--text-2)', fontSize: '0.94rem', lineHeight: 2 }}>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 0, marginBottom: 12, lineHeight: 1.3 }}>
            Where flash loans come from
          </h2>
          <p>
            In 2018, Max Wolff created Marble Protocol on Ethereum — an open-source "smart contract bank" that introduced a concept he called <strong>flash lending</strong>: borrow any amount of tokens without collateral, as long as you repay in the same transaction. If repayment fails, everything reverts. Zero risk for the lender, instant capital for the borrower.
          </p>
          <p>
            In January 2020, Aave launched its implementation of flash loans and turned the concept into a core DeFi primitive. That year — during what people now call "DeFi Summer" — flash loans became a powerful tool. By September 2020, Aave alone had issued nearly half a billion dollars in flash loans. EIP-3156 standardized the interface on Ethereum.
          </p>
          <p>
            The innovation was real. But so were the consequences.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            The dark side
          </h2>
          <p>
            Flash loans quickly became the weapon of choice for DeFi exploits. Not because the mechanism is flawed — but because the ecosystem around it lacked maturity.
          </p>
          <p>
            bZx was hit in February 2020 — one of the first flash loan attacks, exploiting a price oracle to extract $1M. Then came Harvest Finance ($34M), PancakeBunny ($45M), Cream Finance ($130M), Beanstalk ($182M via a governance flash loan attack), and Euler Finance ($197M in March 2023). The pattern was almost always the same: borrow massive capital instantly, manipulate an on-chain price feed or exploit a logic bug, extract value, repay the loan. All in one transaction. If it fails, the attacker loses nothing but gas.
          </p>
          <p>
            These attacks shaped flash loans{"'"} reputation. To most people today, "flash loan" still means exploit, hack, danger. And the association is understandable — hundreds of millions were stolen through this mechanism.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            But that{"'"}s only half the story
          </h2>
          <p>
            Flash loans are also essential infrastructure. Every day, they quietly power the mechanisms that keep DeFi healthy:
          </p>
          <p>
            <strong>Liquidations.</strong> When a lending position becomes under-collateralized, liquidators use flash loans to repay the borrower{"'"}s debt instantly and claim the collateral. Without flash loans, liquidators need their own capital — which means fewer liquidators, slower liquidations, and more bad debt accumulating in protocols.
          </p>
          <p>
            <strong>Arbitrage.</strong> Price discrepancies between DEXes get corrected by arbitrage bots that borrow, buy on one exchange, sell on another, and repay — all atomically. This keeps prices consistent across the ecosystem and reduces slippage for every trader.
          </p>
          <p>
            <strong>Collateral management.</strong> Users can swap their collateral from one token to another, or refinance debt from an expensive protocol to a cheaper one — in a single transaction, with no liquidation risk during the process.
          </p>
          <p>
            Flash loans make Solana DeFi more efficient, more liquid, and more resilient. The problem was never the tool. It was the lack of infrastructure around it.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            The maturity gap
          </h2>
          <p>
            The broader crypto ecosystem has matured considerably. Protocols get audited before launch. Teams are public. There{"'"}s regulatory clarity emerging. Institutional capital is entering Solana DeFi. The tooling has improved — Anchor, Squads multisig, Firedancer. The bar has moved.
          </p>
          <p>
            But flash loans haven{"'"}t kept up with this maturity.
          </p>
          <p>
            On Solana today, if you want to execute a flash loan, you need to pick a specific lending protocol (Marginfi? Kamino? Jupiter Lend?), learn its instruction format, manually construct the transaction, manage Address Lookup Tables, handle errors yourself, and understand the on-chain program{"'"}s internals. There{"'"}s no unified SDK. No way to query capacity across multiple protocols. No monitoring. No standard verification method.
          </p>
          <p>
            Flash loans remain deep, technical, and inaccessible. Tribal knowledge. Reserved for those who already understand Solana{"'"}s runtime. That{"'"}s not sustainable for an ecosystem that{"'"}s trying to be professional.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            What VAEA is building
          </h2>
          <p>
            VAEA is the infrastructure layer that makes flash loans actually usable — not just for hardcore Solana devs, but for anyone who needs instant capital.
          </p>
          <p>
            We aggregate liquidity from three lending protocols — Marginfi, Kamino, and Jupiter Lend — and expose it through a single SDK (TypeScript and Rust) and native plugins for AI agents. The Smart Router automatically selects the cheapest source with sufficient liquidity. Anyone can execute a flash loan in three lines of code.
          </p>
          <p>
            But the real innovation is <strong>CTX — our Zero-CPI verification standard</strong>. On Solana, verifying a flash loan from another program normally requires a cross-program invocation (CPI), which consumes one of the four available CPI depth levels. CTX eliminates this by letting your program read a PDA instead — zero CPI consumed. Your protocol can verify that a VAEA flash loan is active, see the exact amount and token borrowed, and even inspect transaction structure metadata (how many instructions, where borrow and repay sit in the TX) — all without calling our program.
          </p>
          <p>
            This makes flash loans <strong>composable</strong> with complex DeFi strategies that hit Solana{"'"}s CPI limit. And it makes them <strong>transparent</strong> — protocols can build security policies on top of this data, rejecting transactions that don{"'"}t match expected patterns.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            Making flash loans safer
          </h2>
          <p>
            VAEA doesn{"'"}t eliminate flash loan risk — no one can. As long as protocols have oracle vulnerabilities or logic bugs, flash loans will be used to exploit them. But what VAEA can do is give protocols visibility they don{"'"}t have today. Right now, when a protocol receives a flash loan, it{"'"}s blind — zero context on the transaction structure, the number of operations, or whether the pattern looks normal or suspicious.
          </p>
          <p>
            CTX changes that. A protocol can see the position of the borrow instruction, the gap between borrow and repay, the total instruction count. A normal liquidation is 4-5 instructions. An exploit setup might be 15+. For the first time, protocols can <strong>see the difference</strong> and define a <strong>FlashPolicy</strong> to reject what doesn{"'"}t match. It{"'"}s not perfect — but it{"'"}s a meaningful step up from having no information at all.
          </p>
          <p>
            The goal is to <strong>co-build with protocols</strong>. The more protocols integrate CTX, the better we all understand what "normal" flash loan usage looks like on Solana — and what doesn{"'"}t.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            When AI meets liquidity
          </h2>
          <p>
            AI agents are entering DeFi — systems that can reason, plan, and execute autonomously. They can spot arbitrage paths across 15 DEXes in milliseconds. But they have one critical limitation: <strong>they have no capital</strong>. A brain without hands.
          </p>
          <p>
            Flash loans are the perfect answer. They give AI agents instant access to capital with zero risk — borrow, execute, repay, atomically. That{"'"}s why we built <strong>native plugins for Solana Agent Kit and GOAT SDK</strong> — one line of code gives any AI agent access to aggregated flash loans. The agent discovers capacity, checks profitability, and builds an atomic transaction. It brings the intelligence. VAEA provides the capital.
          </p>
          <p>
            We believe DeFi is heading toward <strong>AI agents operating as autonomous economic actors</strong>, executing strategies at machine speed, with flash loans as their source of capital. That future needs plumbing. That{"'"}s what we{"'"}re building.
          </p>

          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', marginTop: 48, marginBottom: 12, lineHeight: 1.3 }}>
            The vision
          </h2>
          <p>
            We want flash loans to become boring infrastructure. Not something scary, underground, or associated with hacks — but something normal, documented, monitored, and professional. A tool that any developer can use safely, and that any protocol can integrate with confidence.
          </p>
          <p>
            Long-term, we{"'"}re working toward a <strong>native flash mint for wSOL</strong> — a modification to the Solana Token Program itself that would allow minting wSOL on-demand and burning it atomically within a transaction. No pool to drain. No congestion during market crashes. No dependency on any specific lending protocol. This is a SIMD proposal — it requires collaboration with the Solana Foundation, and we need to earn that credibility by proving VAEA{"'"}s infrastructure first.
          </p>
          <p>
            Build first. Propose second. In that order.
          </p>

          {/* Separator */}
          <div style={{ borderTop: '1px solid var(--border)', margin: '56px 0 40px' }} />

          <p style={{ fontStyle: 'italic', color: 'var(--text-3)' }}>
            Flash loans deserve real infrastructure. We{"'"}re building it.
          </p>

          {/* Author */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 40, paddingTop: 32, borderTop: '1px solid var(--border)' }}>
            <img
              src="/Alexis.jpg"
              alt="Alexis Javaux"
              style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>Alexis Javaux</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>Founder, VAEA</span>
                <a href="https://www.linkedin.com/in/javauxalexis/" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', color: 'var(--text-3)', transition: 'color 0.2s' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                </a>
              </div>
            </div>
          </div>

        </div>

        {/* CTA */}
        <div style={{ display: 'flex', gap: 12, marginTop: 40, flexWrap: 'wrap' }}>
          <Link href="/flash/docs" className="btn btn-dark" style={{ fontSize: '0.82rem' }}>Read the Docs</Link>
          <Link href="/flash/docs/vsol-v2" className="btn" style={{ background: 'white', border: '1px solid var(--border)', fontSize: '0.82rem' }}>Flash Mint SIMD →</Link>
        </div>

      </article>

      <Footer />
    </>
  );
}
