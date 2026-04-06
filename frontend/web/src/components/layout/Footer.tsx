'use client';
import Image from 'next/image';
import Link from 'next/link';

const FOOTER_LINKS = [
  { label: 'Home', href: '/flash' },
  { label: 'AI Plugins', href: '/flash/docs/mcp-introduction' },
  { label: 'Docs', href: '/flash/docs' },
  { label: 'Tools', href: '/flash/tools' },
  { label: 'Learn', href: '/flash/learn' },
  { label: 'GitHub', href: 'https://github.com/vaea-protocol/vaea-flash' },
];

export default function Footer() {
  return (
    <footer
      id="site-footer"
      style={{
        padding: '40px 0 32px',
        borderTop: '1px solid rgba(0,0,0,0.04)',
        marginTop: 48,
      }}
    >
      <div className="mx" style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20,
      }}>
        {/* Signature — centered logo */}
        <Image
          src="/favi.png"
          alt="VAEA"
          width={48}
          height={48}
        />

        {/* Links row */}
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          {FOOTER_LINKS.map(l => (
            <Link
              key={l.label}
              href={l.href}
              target={l.href.startsWith('http') ? '_blank' : undefined}
              rel={l.href.startsWith('http') ? 'noopener noreferrer' : undefined}
              style={{
                color: 'var(--text-3)', fontSize: '0.78rem',
                textDecoration: 'none', fontWeight: 500,
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--text)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-3)')}
            >
              {l.label}
            </Link>
          ))}
        </div>

        {/* Copyright */}
        <span style={{ color: 'var(--text-3)', fontSize: '0.72rem', fontWeight: 500, opacity: 0.7 }}>
          © 2026 VAEA Protocol
        </span>
      </div>
    </footer>
  );
}
