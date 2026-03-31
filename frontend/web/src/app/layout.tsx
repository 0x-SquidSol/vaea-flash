import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "VAEA Flash — Solana Flash Loans",
    template: "%s | VAEA Flash",
  },
  description:
    "Flash loan 120+ tokens on Solana from 0.02% fee. Zero-CPI aggregator. Smart Router across Marginfi, Kamino & Jupiter Lend in one atomic TX.",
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
      "Flash loan 120+ tokens on Solana from 0.02%. Smart Router across Marginfi, Kamino & Jupiter Lend. Zero-CPI aggregator.",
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
    description: "Flash loan 120+ tokens on Solana from 0.02%. Zero-CPI. Smart Router across 3 protocols.",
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
                "Zero-CPI flash loan aggregator for Solana. Borrow 120+ tokens in one atomic transaction from 0.02% fee.",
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
              description: "Zero-CPI flash loan aggregator on Solana. 120+ direct tokens. Smart Router across 3 lending protocols.",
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
