'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';

export default function LiveTvClient({
  initialChannels = [],
  initialRadios = [],
  initialMode = 'tv',
}) {
  const [mediaMode, setMediaMode] = useState(initialMode === 'radio' ? 'radio' : 'tv');
  const [activeTv, setActiveTv] = useState(initialChannels[0] || null);
  const [activeRadio, setActiveRadio] = useState(initialRadios[0] || null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadSeed, setReloadSeed] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Global PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const playerContainerRef = useRef(null);

  const currentList = mediaMode === 'radio' ? initialRadios : initialChannels;
  const activeStation = mediaMode === 'radio' ? activeRadio : activeTv;

  // Read global PWA prompt captured at boot in ServiceWorkerRegistrar + listen for future events
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const standaloneMatch =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator?.standalone === true;
      setIsStandalone(Boolean(standaloneMatch));

      if (window.__flixonDeferredInstallPrompt) {
        setDeferredPrompt(window.__flixonDeferredInstallPrompt);
      }
    }

    const onReady = () => {
      if (window.__flixonDeferredInstallPrompt) {
        setDeferredPrompt(window.__flixonDeferredInstallPrompt);
      }
    };
    const onPrompt = (e) => {
      e.preventDefault();
      window.__flixonDeferredInstallPrompt = e;
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowInstallTip(false);
    };

    window.addEventListener('flixon-pwa-ready', onReady);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('flixon-pwa-installed', onInstalled);

    return () => {
      window.removeEventListener('flixon-pwa-ready', onReady);
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('flixon-pwa-installed', onInstalled);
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
    if (!activeStation) return;
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 1500);
    return () => clearTimeout(timer);
  }, [activeStation?.id, mediaMode, reloadSeed]);

  const categories = useMemo(() => {
    const set = new Set(['All', 'Popular']);
    currentList.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set);
  }, [currentList]);

  const filteredStations = useMemo(() => {
    return currentList.filter(
      (c) =>
        selectedCategory === 'All' ||
        (selectedCategory === 'Popular' && c.popular) ||
        c.category === selectedCategory
    );
  }, [currentList, selectedCategory]);

  const handleModeSwitch = (nextMode) => {
    if (nextMode === mediaMode) return;
    setMediaMode(nextMode);
    setSelectedCategory('All');
    setReloadSeed((s) => s + 1);
  };

  const handleSelectStation = (station) => {
    if (station.id === activeStation?.id) {
      setReloadSeed((s) => s + 1);
      return;
    }
    if (mediaMode === 'radio') {
      setActiveRadio(station);
    } else {
      setActiveTv(station);
    }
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
    const promptObj = deferredPrompt || (typeof window !== 'undefined' ? window.__flixonDeferredInstallPrompt : null);
    if (promptObj) {
      try {
        await promptObj.prompt();
        const { outcome } = await promptObj.userChoice;
        if (outcome === 'accepted') {
          window.__flixonDeferredInstallPrompt = null;
          setDeferredPrompt(null);
          setIsStandalone(true);
        }
      } catch (_) {}
      return;
    }
    setShowInstallTip((prev) => !prev);
  };

  if (!activeStation) {
    return (
      <div style={{ padding: '120px 20px', textAlign: 'center', color: 'var(--text2)' }}>
        No stations available right now.
      </div>
    );
  }

  return (
    <div className="flx-tv-page">
      {/* Compact Top Control Bar */}
      <div className="flx-tv-topbar">
        <div className="flx-tv-topbar-left">
          <Link href="/account" className="flx-tv-back-btn">
            <span>←</span>
            <span className="hide-on-mobile">Profile</span>
          </Link>

          {/* Easy TV / Radio Toggle */}
          <div className="flx-tv-mode-switch" role="tablist" aria-label="Switch between TV and Radio">
            <button
              type="button"
              role="tab"
              aria-selected={mediaMode === 'tv'}
              onClick={() => handleModeSwitch('tv')}
              className={`flx-tv-mode-btn${mediaMode === 'tv' ? ' flx-tv-mode-btn--active' : ''}`}
            >
              <span>📺</span>
              <span>TV</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mediaMode === 'radio'}
              onClick={() => handleModeSwitch('radio')}
              className={`flx-tv-mode-btn${mediaMode === 'radio' ? ' flx-tv-mode-btn--active' : ''}`}
            >
              <span>📻</span>
              <span>Radio</span>
            </button>
          </div>

          <div className="flx-tv-now-badge hide-on-mobile">
            <span className="flx-tv-live-dot" />
            <span className="flx-tv-now-name">{activeStation.name}</span>
          </div>
        </div>

        {/* Right: Slow-Ticking Watch Movies CTA + Controls + PWA Install */}
        <div className="flx-tv-topbar-actions">
          <Link href="/" className="flx-tv-movies-tick-btn" title="Go to Movies Homepage">
            <span className="flx-tv-movies-icon">🎬</span>
            <span>Watch Movies</span>
            <span className="flx-tv-movies-arrow">→</span>
          </Link>

          <button
            type="button"
            onClick={() => setReloadSeed((s) => s + 1)}
            className="flx-tv-icon-btn"
            title="Reload stream"
          >
            🔄
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="flx-tv-icon-btn hide-on-mobile"
            title="Fullscreen"
          >
            ⛶
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallApp}
              className="flx-tv-app-btn"
              title="Install FlixOn as an App"
            >
              <span>📲</span>
              <span>Install App</span>
            </button>
          )}
        </div>
      </div>

      {/* Fallback PWA Install Tip (shown only on browsers like iOS Safari without native beforeinstallprompt) */}
      {showInstallTip && (
        <div className="flx-tv-install-tip">
          <span>
            📲 <strong>Install FlixOn App:</strong> Open your browser menu (<strong>⋮</strong> on Android or <strong>Share ⎙</strong> on iPhone) and tap <strong>&quot;Install app&quot;</strong> / <strong>&quot;Add to Home screen&quot;</strong>.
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

      {/* Full-Width Embedded Stage (Famelack TV or Famelack Radio) */}
      <div
        ref={playerContainerRef}
        className={`flx-tv-stage${isFullscreen ? ' flx-tv-stage--fs' : ''}`}
      >
        {isLoading && (
          <div className="flx-tv-loader">
            <div
              className="flx-tv-loader-badge"
              style={{
                background: activeStation.color || '#e50914',
                boxShadow: `0 0 28px ${activeStation.color || '#e50914'}88`,
              }}
            >
              {activeStation.short || (mediaMode === 'radio' ? 'FM' : 'TV')}
            </div>
            <div style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>
              {mediaMode === 'radio'
                ? `Tuning into ${activeStation.name}...`
                : `Loading ${activeStation.name}...`}
            </div>
          </div>
        )}

        <iframe
          key={`${mediaMode}-${activeStation.id}-${reloadSeed}`}
          src={activeStation.url}
          title={activeStation.name}
          onLoad={() => setIsLoading(false)}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-forms"
          className="flx-tv-iframe"
        />
      </div>

      {/* Compact Horizontal Scrollable Station Switcher Dock */}
      <div className="flx-tv-dock">
        <div className="flx-tv-dock-top">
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
          {filteredStations.map((st) => {
            const isPlaying = st.id === activeStation.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => handleSelectStation(st)}
                className={`flx-tv-ch-chip${isPlaying ? ' flx-tv-ch-chip--active' : ''}`}
              >
                <span
                  className="flx-tv-ch-badge"
                  style={{ background: st.color || '#e50914' }}
                >
                  {st.short || (mediaMode === 'radio' ? 'FM' : 'TV')}
                </span>
                <span className="flx-tv-ch-name">{st.name}</span>
                {isPlaying && (
                  <span className="flx-tv-ch-live">
                    {mediaMode === 'radio' ? 'ON AIR' : 'LIVE'}
                  </span>
                )}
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

        /* Calm, noticeable slow tick every 4 seconds (not rapid) */
        @keyframes slowMovieTick {
          0%, 62%, 100% {
            transform: scale(1);
            box-shadow: 0 2px 10px rgba(229, 9, 20, 0.35);
          }
          72% {
            transform: scale(1.065);
            box-shadow: 0 0 0 4px rgba(229, 9, 20, 0.25), 0 6px 20px rgba(229, 9, 20, 0.65);
          }
          82% {
            transform: scale(1.02);
            box-shadow: 0 3px 12px rgba(229, 9, 20, 0.4);
          }
        }

        @keyframes slowArrowNudge {
          0%, 62%, 100% { transform: translateX(0); }
          72% { transform: translateX(3px); }
          82% { transform: translateX(0); }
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
          flex-wrap: wrap;
          gap: 6px 8px;
          padding: 7px 10px;
          background: rgba(16, 16, 20, 0.96);
          border-top: 1px solid rgba(255, 255, 255, 0.06);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .flx-tv-topbar-left {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }

        .flx-tv-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 6px 10px;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.07);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #fff;
          font-size: 12px;
          font-weight: 600;
          text-decoration: none;
          flex-shrink: 0;
        }

        .flx-tv-mode-switch {
          display: inline-flex;
          align-items: center;
          padding: 3px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.12);
          gap: 2px;
          flex-shrink: 0;
        }

        .flx-tv-mode-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 10px;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 700;
          color: var(--text2);
          cursor: pointer;
          transition: all 0.15s ease;
          white-space: nowrap;
        }

        .flx-tv-mode-btn--active {
          background: #e50914;
          color: #fff;
          box-shadow: 0 2px 10px rgba(229, 9, 20, 0.45);
        }

        .flx-tv-now-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          padding: 4px 10px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.12);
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
          font-weight: 700;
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

        .flx-tv-movies-tick-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 12px;
          border-radius: 999px;
          background: linear-gradient(135deg, #e50914 0%, #c90812 100%);
          border: 1px solid rgba(255, 255, 255, 0.25);
          color: #fff !important;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.2px;
          text-decoration: none !important;
          white-space: nowrap;
          animation: slowMovieTick 4s ease-in-out infinite;
        }

        .flx-tv-movies-arrow {
          display: inline-block;
          animation: slowArrowNudge 4s ease-in-out infinite;
        }

        .flx-tv-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 6px 9px;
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
          padding: 6px 10px;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.22);
          color: #fff;
          font-size: 11.5px;
          font-weight: 800;
          cursor: pointer;
          white-space: nowrap;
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

        .flx-tv-dock {
          padding: 10px 12px 6px;
          background: #0d0d10;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .flx-tv-dock-top {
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
          .flx-tv-movies-tick-btn {
            padding: 5px 10px;
            font-size: 11px;
          }
          .flx-tv-app-btn {
            padding: 5px 8px;
            font-size: 11px;
          }
        }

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
