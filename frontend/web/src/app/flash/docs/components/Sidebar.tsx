'use client';
import { usePathname, useRouter } from 'next/navigation';
import { SDK_NAV, CTX_NAV, MCP_NAV, getTrackForSlug } from '../nav';
import type { DocTrack, NavGroup } from '../nav';

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const current = pathname.split('/').pop() || 'introduction';
  const activeTrack = getTrackForSlug(current);

  const switchTrack = (track: DocTrack) => {
    const nav = track === 'mcp' ? MCP_NAV : track === 'ctx' ? CTX_NAV : SDK_NAV;
    const firstSlug = nav[0]?.pages[0]?.slug;
    if (firstSlug) {
      router.push(`/flash/docs/${firstSlug}`);
      onNavigate?.();
    }
  };

  const groups: NavGroup[] = activeTrack === 'mcp' ? MCP_NAV : activeTrack === 'ctx' ? CTX_NAV : SDK_NAV;

  return (
    <aside className="docs-no-scrollbar" style={{
      width: 260, flexShrink: 0, height: '100%',
      borderRight: '1px solid var(--border)', background: 'var(--bg)',
      overflowY: 'auto', display: 'flex', flexDirection: 'column',
    }}>

      {/* ── SDK / CTX Switcher ── */}
      <div style={{ padding: '16px 16px 12px', display: 'flex', gap: 6 }}>
        {([
          { key: 'mcp' as DocTrack, label: 'AI Plugins', desc: 'Agent Kit · GOAT · MCP', color: '#823FFF' },
          { key: 'sdk' as DocTrack, label: 'SDK', desc: 'Bot Devs', color: '#FF9060' },
          { key: 'ctx' as DocTrack, label: 'CTX', desc: 'Protocols', color: '#29C1A2' },
        ]).map(t => {
          const isActive = activeTrack === t.key;
          return (
            <button
              key={t.key}
              onClick={() => switchTrack(t.key)}
              style={{
                flex: 1, padding: '10px 8px', borderRadius: 12,
                border: isActive ? `1.5px solid ${t.color}` : '1.5px solid var(--border)',
                background: isActive ? 'white' : 'transparent',
                cursor: 'pointer', fontFamily: 'Outfit, sans-serif',
                transition: 'all 0.15s ease', textAlign: 'center',
              }}
            >
              <div style={{
                fontWeight: 800, fontSize: '0.78rem',
                color: isActive ? t.color : 'var(--text-2)',
              }}>{t.label}</div>
              <div style={{
                fontSize: '0.55rem', fontWeight: 600,
                color: isActive ? 'var(--text-2)' : 'var(--text-3)',
                marginTop: 1,
              }}>{t.desc}</div>
            </button>
          );
        })}
      </div>

      {/* ── Navigation ── */}
      <nav style={{ flex: 1, paddingBottom: 16 }}>
        {groups.map(group => (
          <div key={group.title} style={{ marginBottom: 18 }}>
            <div style={{
              fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.12em',
              color: 'var(--text-3)', padding: '0 20px', marginBottom: 4,
            }}>
              {group.title}
            </div>
            {group.pages.map(page => {
              const isActive = current === page.slug;
              return (
                <button
                  key={page.slug}
                  onClick={() => { router.push(`/flash/docs/${page.slug}`); onNavigate?.(); }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                    padding: '8px 20px', border: 'none', cursor: 'pointer',
                    background: isActive ? 'white' : 'transparent',
                    borderRight: isActive ? '2.5px solid var(--emerald)' : '2.5px solid transparent',
                    fontSize: '0.82rem', fontWeight: isActive ? 700 : 500,
                    color: isActive ? 'var(--text)' : 'var(--text-2)',
                    fontFamily: 'Outfit, sans-serif', borderRadius: 0,
                    transition: 'all 0.15s ease', textAlign: 'left',
                  }}
                  onMouseEnter={e => { if (!isActive) (e.currentTarget.style.background = 'rgba(255,255,255,0.6)'); }}
                  onMouseLeave={e => { if (!isActive) (e.currentTarget.style.background = 'transparent'); }}
                >
                  <span style={{ fontSize: '0.78rem', width: 20, textAlign: 'center' }}>{page.icon}</span>
                  {page.title}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* ── Footer ── */}
      <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', fontSize: '0.65rem', color: 'var(--text-3)' }}>
        <a href="https://github.com/vaea-protocol/vaea-flash" target="_blank" rel="noopener" style={{ color: 'var(--text-3)', textDecoration: 'none' }}>GitHub ↗</a>
        <span style={{ margin: '0 8px' }}>·</span>
        <a href="https://discord.gg/Ttp3epNM" target="_blank" rel="noopener" style={{ color: 'var(--text-3)', textDecoration: 'none' }}>Discord ↗</a>
        <span style={{ margin: '0 8px' }}>·</span>
        <a href="https://x.com/vaea_flash" target="_blank" rel="noopener" style={{ color: 'var(--text-3)', textDecoration: 'none' }}>Twitter ↗</a>
      </div>
    </aside>
  );
}
