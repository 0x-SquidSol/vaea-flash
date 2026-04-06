import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "VAEA Flash — Solana Flash Loans",
    template: "%s | VAEA Flash",
  },
  description:
    "Flash loan infrastructure for Solana. AI plugins for agents, CTX for protocols, SDK for bot developers. Aggregates Marginfi, Kamino & Jupiter Lend. 65+ tokens.",
  keywords: [
    "solana flash loan",
    "flash loan",
    "defi",
    "solana lending",
    "VAEA",
    "solana agent kit plugin",
    "GOAT SDK flash loan",
    "AI agent flash loan",
    "SPL token",
    "JitoSOL flash loan",
    "mSOL flash loan",
    "USDC flash loan",
    "solana defi protocol",
    "flash loan SDK",
    "atomic transaction",
    "solana arbitrage",
    "liquidation bot solana",
    "flash loan aggregator",
    "CTX No-CPI",
  ],
  metadataBase: new URL("https://vaea.fi"),
  alternates: { canonical: "/flash" },
  openGraph: {
    title: "VAEA Flash — Solana Flash Loans",
    description:
      "Flash loan infrastructure for Solana. AI plugins for agents, CTX for protocols, SDK for bot developers.",
    siteName: "VAEA Flash",
    type: "website",
    url: "https://vaea.fi/flash",
    locale: "en_US",
    images: [
      {
        url: "/og-image.png",
        width: 1024,
        height: 1024,
        alt: "VAEA Flash — Zero-CPI Flash Loans on Solana",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@vaea_flash",
    creator: "@vaea_flash",
    title: "VAEA Flash — Solana Flash Loans",
    description: "Flash loan infrastructure for Solana. AI plugins for agents, CTX for protocols, SDK for bot developers.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/favicon.png",
    apple: "/favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <meta name="theme-color" content="#FEF4EF" />
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: "VAEA Flash",
              description:
                "Flash loan infrastructure for Solana. AI plugins for agents, CTX for protocols, SDK for bot developers. Aggregates 3 lending protocols, 65+ tokens.",
              applicationCategory: "DeFi",
              operatingSystem: "Solana",
              url: "https://vaea.fi/flash",
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "USD",
                description: "Open protocol — pay only the flash loan fee",
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "VAEA Flash",
              url: "https://vaea.fi",
              logo: "https://vaea.fi/favicon.png",
              description: "Flash loan infrastructure on Solana. AI plugins for agents, CTX for protocols, SDK for bot developers.",
              sameAs: [
                "https://github.com/vaea-protocol",
                "https://x.com/vaea_flash",
                "https://discord.gg/Ttp3epNM",
              ],
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "VAEA Flash",
              url: "https://vaea.fi",
              potentialAction: {
                "@type": "SearchAction",
                target: "https://vaea.fi/flash/{search_term_string}",
                "query-input": "required name=search_term_string",
              },
            }),
          }}
        />
      </body>
    </html>
  );
}
