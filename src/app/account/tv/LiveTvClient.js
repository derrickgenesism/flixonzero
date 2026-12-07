'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';

const FIRST_FIVE_INTERVAL_MS = 90 * 1000; // 1.5 minutes for the first 5 suggestions
const AFTER_FIVE_INTERVAL_MS = 300 * 1000; // 5 minutes after 5 suggestions
const TOAST_VISIBLE_MS = 24 * 1000; // 24 seconds visible per suggestion

function getClientIds() {
  if (typeof window === 'undefined') return { visitorId: '', sessionId: '' };
  let visitorId = '';
  let sessionId = '';
  try {
    visitorId = window.localStorage.getItem('flx_vid') || '';
    sessionId = window.sessionStorage.getItem('flx_sid') || '';
  } catch (_) {}
  return { visitorId, sessionId };
}

export default function LiveTvClient({
  initialChannels = [],
  initialRadios = [],
  initialMode = 'tv',
  suggestedMovies = [],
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

  // Smart Movie Suggestion State
  const [activeSuggestion, setActiveSuggestion] = useState(null);
  const [suggestionHover, setSuggestionHover] = useState(false);
  const suggestionCountRef = useRef(0);
  const movieCursorRef = useRef(0);

  // Shuffle movies once on mount so suggestions feel varied per session
  const moviePool = useMemo(() => {
    const arr = [...(suggestedMovies || [])];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [suggestedMovies]);

  const currentList = mediaMode === 'radio' ? initialRadios : initialChannels;
  const activeStation = mediaMode === 'radio' ? activeRadio : activeTv;

  // Broadcast Analytics Tracker (play + 30s live heartbeat)
  const sendBroadcastPing = useCallback(
    (action, extra = {}) => {
      if (!activeStation) return;
      const { visitorId, sessionId } = getClientIds();
      fetch('/api/tv/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          action,
          mode: mediaMode,
          stationId: activeStation.id,
          stationName: activeStation.name,
          visitorId,
          sessionId,
          ...extra,
        }),
      }).catch(() => {});
    },
    [activeStation, mediaMode]
  );

  // Track station / mode change immediately
  useEffect(() => {
    if (!activeStation) return;
    sendBroadcastPing('play');
  }, [activeStation?.id, mediaMode, sendBroadcastPing]);

  // Live 30s heartbeat so admin dashboard knows exact live Watching TV / Listening Radio counts
  useEffect(() => {
    if (!activeStation) return;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      sendBroadcastPing('heartbeat');
    }, 30000);
    return () => clearInterval(interval);
  }, [activeStation, sendBroadcastPing]);

  // Smart Movie Suggestion Cadence:
  // Every 1.5 minutes (90s) for the first 5 suggestions, then every 5 minutes (300s) thereafter
  useEffect(() => {
    if (!moviePool || moviePool.length === 0) return;

    let nextTimer = null;
    let cancelled = false;

    const scheduleNext = () => {
      if (cancelled) return;
      const count = suggestionCountRef.current;
      const delay = count < 5 ? FIRST_FIVE_INTERVAL_MS : AFTER_FIVE_INTERVAL_MS;

      nextTimer = setTimeout(() => {
        if (cancelled) return;
        const idx = movieCursorRef.current % moviePool.length;
        movieCursorRef.current += 1;
        suggestionCountRef.current += 1;

        setActiveSuggestion(moviePool[idx]);
        scheduleNext();
      }, delay);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (nextTimer) clearTimeout(nextTimer);
    };
  }, [moviePool]);

  // Gently auto-hide the movie notification after 24s (pauses if hovered)
  useEffect(() => {
    if (!activeSuggestion || suggestionHover) return;
    const hideTimer = setTimeout(() => {
      setActiveSuggestion(null);
    }, TOAST_VISIBLE_MS);
    return () => clearTimeout(hideTimer);
  }, [activeSuggestion, suggestionHover]);

  // Global PWA prompt listener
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
    const promptObj =
      deferredPrompt ||
      (typeof window !== 'undefined' ? window.__flixonDeferredInstallPrompt : null);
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

  const handleSuggestionClick = (movie) => {
    sendBroadcastPing('movie_suggestion_click', {
      movieId: movie.id,
      movieTitle: movie.title,
    });
  };

  if (!activeStation) {
    return (
      <div style={{ padding: '120px 20px', textAlign: 'center', color: 'var(--text2)' }}>
        No stations available right now.
      </div>
    );
  }

  const suggestionVj = Array.isArray(activeSuggestion?.categories)
    ? activeSuggestion.categories.find((c) => typeof c === 'string' && c.toLowerCase().startsWith('vj '))
    : null;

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
            <span>🎬</span>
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

      {/* Fallback PWA Install Tip */}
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

      {/* Smart Movie Suggestion Notification Card */}
      {activeSuggestion && (
        <div
          className="flx-movie-suggest-toast"
          onMouseEnter={() => setSuggestionHover(true)}
          onMouseLeave={() => setSuggestionHover(false)}
          role="dialog"
          aria-label="Recommended Movie on FlixOn"
        >
          <button
            type="button"
            onClick={() => setActiveSuggestion(null)}
            className="flx-movie-suggest-close"
            title="Dismiss suggestion"
            aria-label="Close movie suggestion"
          >
            ✕
          </button>

          <Link
            href={`/movie/${activeSuggestion.id}`}
            onClick={() => handleSuggestionClick(activeSuggestion)}
            className="flx-movie-suggest-link"
          >
            <img
              src={activeSuggestion.thumbnail_url}
              alt={activeSuggestion.title}
              className="flx-movie-suggest-thumb"
            />
            <div className="flx-movie-suggest-body">
              <div className="flx-movie-suggest-eyebrow">
                <span>🎬 WATCH THIS MOVIE</span>
                {suggestionVj && <span className="flx-movie-suggest-vj">{suggestionVj}</span>}
              </div>
              <div className="flx-movie-suggest-title">
                {activeSuggestion.title}
                {activeSuggestion.release_year ? ` (${activeSuggestion.release_year})` : ''}
              </div>
              <p className="flx-movie-suggest-desc">
                {activeSuggestion.description || 'Stream this trending movie now on FlixOn.'}
              </p>
              <span className="flx-movie-suggest-cta">Watch Movie Now →</span>
            </div>
          </Link>
        </div>
      )}

      <style>{`
        @keyframes tvPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.25); }
        }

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

        @keyframes suggestSlideUp {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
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

        /* Smart Movie Suggestion Notification Toast */
        .flx-movie-suggest-toast {
          position: fixed;
          right: 16px;
          bottom: 20px;
          z-index: 9500;
          width: min(350px, calc(100vw - 24px));
          background: rgba(18, 18, 22, 0.96);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          border: 1px solid rgba(229, 9, 20, 0.55);
          border-radius: 14px;
          box-shadow: 0 18px 45px rgba(0, 0, 0, 0.75);
          padding: 10px;
          animation: suggestSlideUp 0.35s ease;
        }

        .flx-movie-suggest-close {
          position: absolute;
          top: 6px;
          right: 8px;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.08);
          color: #cbd5e1;
          font-size: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }

        .flx-movie-suggest-link {
          display: flex;
          gap: 11px;
          align-items: center;
          text-decoration: none;
          color: #fff;
          padding-right: 16px;
        }

        .flx-movie-suggest-thumb {
          width: 58px;
          height: 84px;
          object-fit: cover;
          border-radius: 8px;
          flex-shrink: 0;
          background: #222;
        }

        .flx-movie-suggest-body {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .flx-movie-suggest-eyebrow {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 9.5px;
          font-weight: 900;
          letter-spacing: 0.6px;
          color: #ff4d57;
        }

        .flx-movie-suggest-vj {
          background: rgba(56, 189, 248, 0.16);
          color: #38bdf8;
          padding: 1px 5px;
          border-radius: 4px;
          font-size: 9px;
          font-weight: 800;
        }

        .flx-movie-suggest-title {
          font-size: 13.5px;
          font-weight: 800;
          color: #fff;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .flx-movie-suggest-desc {
          margin: 0;
          font-size: 11px;
          color: #a1a1aa;
          line-height: 1.35;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .flx-movie-suggest-cta {
          font-size: 11px;
          font-weight: 800;
          color: #4ade80;
          margin-top: 2px;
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
          .flx-movie-suggest-toast {
            left: 12px;
            right: 12px;
            bottom: 72px;
            width: auto;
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
