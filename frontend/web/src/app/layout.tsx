import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "VAEA Flash — Solana Flash Loans",
    template: "%s | VAEA Flash",
  },
  description:
    "Flash loan any SPL token on Solana in one atomic transaction. 90+ direct tokens, 1,300+ via synthetic routing. Zero-CPI standard. From 0.02% fee. 4 lending protocols aggregated.",
  keywords: [
    "solana flash loan",
    "flash loan",
    "defi",
    "solana lending",
    "VAEA",
    "universal flash loan",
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
  ],
  metadataBase: new URL("https://vaea.fi"),
  alternates: { canonical: "/flash" },
  openGraph: {
    title: "VAEA Flash — Solana Flash Loans",
    description:
      "Flash loan 90+ direct tokens and 1,300+ synthetic on Solana from 0.02% fee. Smart Router aggregates Marginfi, Kamino, Save, and Jupiter Lend. Zero-CPI standard.",
    siteName: "VAEA Flash",
    type: "website",
    url: "https://vaea.fi/flash",
    locale: "en_US",
    images: [
      {
        url: "/og-image.png",
        width: 1024,
        height: 1024,
        alt: "VAEA Flash — Solana Flash Loans",
      },
    ],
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
                "Universal flash loan protocol for Solana. Borrow any SPL token in one atomic transaction.",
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
              description: "Zero-CPI flash loan standard on Solana. 90+ direct, 1,300+ synthetic tokens. Smart Router across 4 lending protocols.",
              sameAs: [
                "https://github.com/vaea-protocol",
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
