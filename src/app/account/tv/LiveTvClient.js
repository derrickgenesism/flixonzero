'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';

export default function LiveTvClient({ initialChannels = [] }) {
  const channels = initialChannels.length > 0 ? initialChannels : [];
  const [activeChannel, setActiveChannel] = useState(channels[0] || null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadSeed, setReloadSeed] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const playerContainerRef = useRef(null);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setShowInstallTip(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!activeChannel) return;
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 1600);
    return () => clearTimeout(timer);
  }, [activeChannel?.id, reloadSeed]);

  const categories = useMemo(() => {
    const set = new Set(['All', 'Popular']);
    channels.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set);
  }, [channels]);

  const filteredChannels = useMemo(() => {
    return channels.filter(
      (c) =>
        selectedCategory === 'All' ||
        (selectedCategory === 'Popular' && c.popular) ||
        c.category === selectedCategory
    );
  }, [channels, selectedCategory]);

  const handleSelectChannel = (ch) => {
    if (ch.id === activeChannel?.id) {
      setReloadSeed((s) => s + 1);
      return;
    }
    setActiveChannel(ch);
  };

  const handleToggleFullscreen = async () => {
    const el = playerContainerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch (_) {}
  };

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setDeferredPrompt(null);
      return;
    }
    setShowInstallTip((prev) => !prev);
  };

  if (!activeChannel) {
    return (
      <div style={{ padding: '120px 20px', textAlign: 'center', color: 'var(--text2)' }}>
        No TV stations available right now.
      </div>
    );
  }

  return (
    <div className="flx-tv-page">
      {/* Compact Top Control Strip (starts cleanly right below the 80px Navbar) */}
      <div className="flx-tv-topbar">
        <div className="flx-tv-topbar-left">
          <Link href="/account" className="flx-tv-back-btn">
            <span>←</span>
            <span>Profile</span>
          </Link>

          <div className="flx-tv-now-badge">
            <span className="flx-tv-live-dot" />
            <span className="flx-tv-now-name">{activeChannel.name}</span>
          </div>
        </div>

        <div className="flx-tv-topbar-actions">
          <button
            type="button"
            onClick={() => setReloadSeed((s) => s + 1)}
            className="flx-tv-icon-btn"
            title="Reload stream"
          >
            🔄 <span className="hide-on-mobile">Reload</span>
          </button>
          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="flx-tv-icon-btn"
            title="Fullscreen"
          >
            ⛶ <span className="hide-on-mobile">Fullscreen</span>
          </button>
          <button
            type="button"
            onClick={handleInstallApp}
            className="flx-tv-app-btn"
          >
            📲 <span>{deferredPrompt ? 'Install App' : 'Get App'}</span>
          </button>
        </div>
      </div>

      {/* Install App Tip Banner */}
      {showInstallTip && (
        <div className="flx-tv-install-tip">
          <span>
            📱 Tap browser menu (<strong>⋮</strong> or <strong>Share</strong>) → <strong>&quot;Add to Home screen&quot;</strong> to keep FlixOn Live TV as an app!
          </span>
          <button
            type="button"
            onClick={() => setShowInstallTip(false)}
            style={{ color: 'var(--text2)', fontSize: '15px', cursor: 'pointer', flexShrink: 0 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Full-Width Embedded TV Stage (no competing desktop sidebar, zero side margins on mobile) */}
      <div
        ref={playerContainerRef}
        className={`flx-tv-stage${isFullscreen ? ' flx-tv-stage--fs' : ''}`}
      >
        {isLoading && (
          <div className="flx-tv-loader">
            <div
              className="flx-tv-loader-badge"
              style={{
                background: activeChannel.color || '#e50914',
                boxShadow: `0 0 28px ${activeChannel.color || '#e50914'}88`,
              }}
            >
              {activeChannel.short || 'TV'}
            </div>
            <div style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>
              Tuning into {activeChannel.name}...
            </div>
          </div>
        )}

        <iframe
          key={`${activeChannel.id}-${reloadSeed}`}
          src={activeChannel.url}
          title={activeChannel.name}
          onLoad={() => setIsLoading(false)}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-forms"
          className="flx-tv-iframe"
        />
      </div>

      {/* Compact Horizontal Scrollable Station Switcher (down & slim below player) */}
      <div className="flx-tv-dock">
        <div className="flx-tv-dock-header">
          <div className="flx-tv-cat-strip">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`flx-tv-cat-pill${active ? ' flx-tv-cat-pill--active' : ''}`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flx-tv-channel-strip">
          {filteredChannels.map((ch) => {
            const isPlaying = ch.id === activeChannel.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelectChannel(ch)}
                className={`flx-tv-ch-chip${isPlaying ? ' flx-tv-ch-chip--active' : ''}`}
              >
                <span
                  className="flx-tv-ch-badge"
                  style={{ background: ch.color || '#e50914' }}
                >
                  {ch.short || 'TV'}
                </span>
                <span className="flx-tv-ch-name">{ch.name}</span>
                {isPlaying && <span className="flx-tv-ch-live">LIVE</span>}
              </button>
            );
          })}
        </div>
      </div>

      <style>{`
        @keyframes tvPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.25); }
        }

        .flx-tv-page {
          min-height: 100dvh;
          background: var(--bg);
          color: #fff;
          padding-top: 80px;
          padding-bottom: 72px;
          display: flex;
          flex-direction: column;
        }

        .flx-tv-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 6px 12px;
          background: rgba(16, 16, 20, 0.96);
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .flx-tv-topbar-left {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }

        .flx-tv-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 10px;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #fff;
          font-size: 12px;
          font-weight: 600;
          text-decoration: none;
          flex-shrink: 0;
        }

        .flx-tv-now-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          padding: 4px 10px;
          border-radius: 999px;
          background: rgba(229, 9, 20, 0.14);
          border: 1px solid rgba(229, 9, 20, 0.35);
        }

        .flx-tv-live-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #ff2d2d;
          flex-shrink: 0;
          animation: tvPulse 1.4s infinite;
        }

        .flx-tv-now-name {
          font-size: 12px;
          font-weight: 800;
          color: #fff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .flx-tv-topbar-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .flx-tv-icon-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 9px;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #fff;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }

        .flx-tv-app-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 10px;
          border-radius: 8px;
          background: #e50914;
          color: #fff;
          font-size: 11.5px;
          font-weight: 800;
          cursor: pointer;
        }

        .flx-tv-install-tip {
          margin: 8px 12px;
          padding: 10px 14px;
          border-radius: 10px;
          background: rgba(229, 9, 20, 0.12);
          border: 1px solid rgba(229, 9, 20, 0.35);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          font-size: 12px;
        }

        /* Edge-to-edge on mobile, tall enough so embedded player & built-in navigation fit without clipping */
        .flx-tv-stage {
          position: relative;
          width: 100%;
          height: calc(100dvh - 285px);
          min-height: 410px;
          background: #000;
          overflow: hidden;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }

        .flx-tv-stage--fs {
          height: 100vh !important;
        }

        .flx-tv-loader {
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at center, #18181b 0%, #050507 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          z-index: 5;
          gap: 10px;
        }

        .flx-tv-loader-badge {
          width: 48px;
          height: 48px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 900;
          font-size: 14px;
          color: #fff;
        }

        .flx-tv-iframe {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          border: none;
          background: #000;
          z-index: 2;
        }

        /* Compact Scrollable TV Station Dock Below the Player */
        .flx-tv-dock {
          padding: 10px 12px 6px;
          background: #0d0d10;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .flx-tv-dock-header {
          margin-bottom: 8px;
        }

        .flx-tv-cat-strip {
          display: flex;
          gap: 6px;
          overflow-x: auto;
          scrollbar-width: none;
          padding-bottom: 2px;
        }
        .flx-tv-cat-strip::-webkit-scrollbar { display: none; }

        .flx-tv-cat-pill {
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(255, 255, 255, 0.04);
          color: var(--text2);
          flex-shrink: 0;
        }

        .flx-tv-cat-pill--active {
          border-color: #e50914;
          background: #e50914;
          color: #fff;
        }

        .flx-tv-channel-strip {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 6px;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: thin;
        }

        .flx-tv-ch-chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 7px 11px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.09);
          color: #e4e4e7;
          white-space: nowrap;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.15s ease;
        }

        .flx-tv-ch-chip--active {
          background: linear-gradient(135deg, rgba(229, 9, 20, 0.25), rgba(229, 9, 20, 0.1));
          border-color: rgba(229, 9, 20, 0.75);
          color: #fff;
          box-shadow: 0 4px 14px rgba(229, 9, 20, 0.25);
        }

        .flx-tv-ch-badge {
          width: 24px;
          height: 24px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 9.5px;
          font-weight: 900;
          color: #fff;
          flex-shrink: 0;
        }

        .flx-tv-ch-name {
          font-size: 12.5px;
          font-weight: 700;
        }

        .flx-tv-ch-live {
          font-size: 9px;
          font-weight: 900;
          background: #e50914;
          color: #fff;
          padding: 2px 5px;
          border-radius: 999px;
        }

        /* Edge-to-edge on mobile, pushed up to top (no wasted 80px navbar space) so embedded page & navigation are completely visible */
        @media (max-width: 959px) {
          .flx-nav {
            display: none !important;
          }
          .flx-tv-page {
            padding-top: 0;
            padding-bottom: 64px;
          }
          .flx-tv-stage {
            height: calc(100dvh - 190px);
            min-height: 440px;
          }
        }

        /* Desktop: full-width embedded screen inside viewport, slim bottom dock */
        @media (min-width: 960px) {
          .flx-tv-page {
            padding-bottom: 16px;
          }
          .flx-tv-topbar {
            padding: 8px clamp(20px, 4vw, 60px);
          }
          .flx-tv-stage {
            height: calc(100vh - 195px);
            min-height: 520px;
          }
          .flx-tv-dock {
            padding: 10px clamp(20px, 4vw, 60px);
          }
        }
      `}</style>
    </div>
  );
}
