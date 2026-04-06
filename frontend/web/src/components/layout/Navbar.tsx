'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/flash', label: 'Home' },
  { href: '/flash/vision', label: 'Vision' },
  { href: '/flash/tools', label: 'Tools' },
  { href: '/flash/pool-loan', label: 'Pools Loan' },
  { href: '/flash/docs', label: 'Docs', dropdown: [
    { href: '/flash/docs/mcp-introduction', label: 'AI Plugins', desc: 'Agent Kit · GOAT · MCP', icon: '🤖', color: '#823FFF' },
    { href: '/flash/docs/ctx-introduction', label: 'CTX', desc: 'Protocols', icon: '🔐', color: '#29C1A2' },
    { href: '/flash/docs/introduction', label: 'SDK', desc: 'Developers', icon: '🛠️', color: '#FF9060' },
  ]},
  { href: 'https://github.com/vaea-protocol/vaea-flash', label: 'GitHub', external: true },
  { href: 'https://discord.gg/Ttp3epNM', label: 'Discord', external: true },
];

const ICON_GITHUB = <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>;
const ICON_DISCORD = <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.947 2.418-2.157 2.418z"/></svg>;

function getExternalIcon(label: string) {
  return label === 'Discord' ? ICON_DISCORD : ICON_GITHUB;
}

export default function Navbar() {
  const path = usePathname();
  const [showModal, setShowModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);

  return (
    <>
      <header style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(254,244,239,0.85)',
        backdropFilter: 'blur(20px) saturate(180%)',
        borderBottom: '1px solid rgba(0,0,0,0.04)',
      }}>
        <div className="mx" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          height: 64,
        }}>
          <Link href="/flash" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 }}>
            <Image src="/Logo_noire.png" alt="VAEA" width={80} height={28} style={{ objectFit: 'contain' }} priority />
          </Link>

          {/* Desktop nav */}
          <nav className="pill-nav desktop-only" style={{ flexDirection: 'row' }}>
            {NAV.map(item => {
              const active = !item.external && (path === item.href || (item.href !== '/flash' && path.startsWith(item.href)));
              if (item.external) {
                return (
                  <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" title={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {getExternalIcon(item.label)}
                  </a>
                );
              }
              if (item.dropdown) {
                return (
                  <div
                    key={item.href}
                    style={{ position: 'relative' }}
                    onMouseEnter={() => setDocsOpen(true)}
                    onMouseLeave={() => setDocsOpen(false)}
                  >
                    <Link href={item.href} className={active ? 'active' : ''} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                      {item.label}
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ opacity: 0.5, transform: docsOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </Link>
                    {docsOpen && (
                      <div style={{
                        position: 'absolute', top: '100%', left: '50%', transform: 'translateX(-50%)',
                        paddingTop: 8, zIndex: 200,
                      }}>
                        <div style={{
                          background: 'white', borderRadius: 16, padding: '8px',
                          boxShadow: '0 12px 48px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.06)',
                          border: '1px solid rgba(0,0,0,0.06)',
                          minWidth: 200, display: 'flex', flexDirection: 'column', gap: 2,
                        }}>
                          {item.dropdown.map(sub => (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              onClick={() => setDocsOpen(false)}
                              style={{
                                display: 'flex', alignItems: 'center', gap: 10,
                                padding: '10px 14px', borderRadius: 10,
                                textDecoration: 'none', transition: 'background 0.15s',
                              }}
                              onMouseEnter={e => (e.currentTarget.style.background = `${sub.color}08`)}
                              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                            >
                              <span style={{ fontSize: '1rem' }}>{sub.icon}</span>
                              <div>
                                <div style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--text)' }}>{sub.label}</div>
                                <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-3)' }}>{sub.desc}</div>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <Link key={item.href} href={item.href} className={active ? 'active' : ''}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop connect */}
          <button className="btn btn-dark desktop-only" style={{ fontSize: '0.8rem', padding: '9px 22px', flexDirection: 'row' }} onClick={() => setShowModal(true)}>
            Connect
          </button>

          {/* Mobile hamburger */}
          <button
            className="mobile-only"
            onClick={() => setMenuOpen(!menuOpen)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              padding: 8, flexDirection: 'column', gap: 5,
              display: 'none', /* overridden by mobile-only */
            }}
            aria-label="Menu"
          >
            <span style={{
              display: 'block', width: 22, height: 2, borderRadius: 2,
              background: 'var(--text)', transition: 'all 0.3s',
              transform: menuOpen ? 'rotate(45deg) translate(4px, 4px)' : 'none',
            }} />
            <span style={{
              display: 'block', width: 22, height: 2, borderRadius: 2,
              background: 'var(--text)', transition: 'all 0.3s',
              opacity: menuOpen ? 0 : 1,
            }} />
            <span style={{
              display: 'block', width: 22, height: 2, borderRadius: 2,
              background: 'var(--text)', transition: 'all 0.3s',
              transform: menuOpen ? 'rotate(-45deg) translate(4px, -4px)' : 'none',
            }} />
          </button>
        </div>

        {/* Mobile menu dropdown */}
        {menuOpen && (
          <div
            className="mobile-only"
            style={{
              flexDirection: 'column',
              padding: '8px 16px 16px',
              borderTop: '1px solid var(--border)',
              background: 'rgba(254,244,239,0.98)',
              backdropFilter: 'blur(20px)',
              display: 'none', /* overridden by mobile-only */
            }}
          >
            {NAV.map(item => {
              const active = !item.external && (path === item.href || (item.href !== '/flash' && path.startsWith(item.href)));
              if (item.external) {
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '14px 12px', borderRadius: 14,
                      fontSize: '0.95rem', fontWeight: 600,
                      color: 'var(--text-2)', textDecoration: 'none',
                      transition: 'all 0.2s',
                    }}
                  >
                    {getExternalIcon(item.label)}
                    {item.label}
                  </a>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '14px 12px',
                    borderRadius: 14,
                    fontSize: '0.95rem',
                    fontWeight: active ? 800 : 600,
                    color: active ? 'var(--text)' : 'var(--text-2)',
                    textDecoration: 'none',
                    background: active ? 'white' : 'transparent',
                    boxShadow: active ? 'var(--shadow-sm)' : 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              className="btn btn-dark"
              onClick={() => { setShowModal(true); setMenuOpen(false); }}
              style={{ marginTop: 8, width: '100%', justifyContent: 'center', padding: '12px 0', fontSize: '0.88rem' }}
            >
              Connect Wallet
            </button>
          </div>
        )}
      </header>

      {/* Coming Soon Modal */}
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 200,
            background: 'rgba(0,0,0,0.35)',
            backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="fade-in"
            style={{
              background: 'white',
              borderRadius: 24,
              padding: '40px 44px',
              maxWidth: 380,
              width: '90%',
              textAlign: 'center',
              boxShadow: '0 24px 80px rgba(0,0,0,0.15)',
            }}
          >
            <div style={{ fontSize: '2.5rem', marginBottom: 16 }}>🔌</div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 900, marginBottom: 8 }}>Wallet Connect</h3>
            <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', lineHeight: 1.7, marginBottom: 24 }}>
              Wallet connection is coming soon.<br />
              In the meantime, explore the dashboard and documentation.
            </p>
            <div style={{ display: 'inline-flex', padding: '5px 16px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 20 }}>
              Coming Soon
            </div>
            <br />
            <button className="btn btn-dark" onClick={() => setShowModal(false)} style={{ fontSize: '0.82rem', padding: '10px 28px' }}>
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}
