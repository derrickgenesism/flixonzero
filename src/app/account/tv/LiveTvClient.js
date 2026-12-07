'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';

export default function LiveTvClient({ initialChannels = [] }) {
  const channels = initialChannels.length > 0 ? initialChannels : [];
  const [activeChannel, setActiveChannel] = useState(channels[0] || null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadSeed, setReloadSeed] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const playerContainerRef = useRef(null);

  // Capture PWA install prompt if browser hasn't installed yet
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

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Tuning overlay auto-clear fallback
  useEffect(() => {
    if (!activeChannel) return;
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 1800);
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
    const q = searchQuery.trim().toLowerCase();
    return channels.filter((c) => {
      const matchesCat =
        selectedCategory === 'All' ||
        (selectedCategory === 'Popular' && c.popular) ||
        c.category === selectedCategory;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.tag || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [channels, selectedCategory, searchQuery]);

  const handleSelectChannel = (ch) => {
    if (ch.id === activeChannel?.id) {
      setReloadSeed((s) => s + 1);
      return;
    }
    setActiveChannel(ch);
    if (typeof window !== 'undefined' && window.innerWidth < 960) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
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
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: '#fff', paddingTop: '72px', paddingBottom: '90px' }}>
      {/* Top Studio Header Bar */}
      <div
        style={{
          maxWidth: '1320px',
          margin: '0 auto',
          padding: '16px 20px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Link
            href="/account"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#fff',
              fontSize: '13px',
              fontWeight: '600',
              textDecoration: 'none',
            }}
          >
            <span>←</span>
            <span>My Profile</span>
          </Link>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: 'rgba(229,9,20,0.16)',
                  border: '1px solid rgba(229,9,20,0.4)',
                  color: '#ff4d57',
                  fontSize: '10px',
                  fontWeight: '800',
                  letterSpacing: '0.8px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#ff2d2d',
                    animation: 'tvPulse 1.4s infinite',
                  }}
                />
                LIVE TV
              </span>
              <h1 style={{ margin: 0, fontSize: '20px', fontWeight: '900', letterSpacing: '-0.3px' }}>
                Ugandan Television
              </h1>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text2)' }}>
              {channels.length} Ugandan stations streaming live 24/7 inside FlixOn
            </p>
          </div>
        </div>

        {/* Right Actions: Install App + Movies */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleInstallApp}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #e50914, #b91c1c)',
              color: '#fff',
              fontSize: '12px',
              fontWeight: '800',
              cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(229,9,20,0.35)',
            }}
          >
            <span>📲</span>
            <span>{deferredPrompt ? 'Install FlixOn App' : 'Get TV App'}</span>
          </button>

          <Link
            href="/movies"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: 'var(--text2)',
              fontSize: '12px',
              fontWeight: '600',
              textDecoration: 'none',
            }}
          >
            <span>🎬</span>
            <span>Movies</span>
          </Link>
        </div>
      </div>

      {/* Install App Tip Banner */}
      {showInstallTip && (
        <div
          style={{
            maxWidth: '1320px',
            margin: '0 auto 14px',
            padding: '0 20px',
          }}
        >
          <div
            style={{
              background: 'rgba(229,9,20,0.1)',
              border: '1px solid rgba(229,9,20,0.3)',
              borderRadius: '12px',
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              fontSize: '13px',
            }}
          >
            <span>
              📱 <strong>Watch Television Anytime:</strong> Tap your browser menu (<strong>⋮</strong> or <strong>Share</strong>) → <strong>&quot;Add to Home screen&quot;</strong> / <strong>&quot;Install app&quot;</strong> to keep FlixOn TV on your phone!
            </span>
            <button
              type="button"
              onClick={() => setShowInstallTip(false)}
              style={{ color: 'var(--text2)', fontSize: '16px', cursor: 'pointer', flexShrink: 0 }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Main Theater + Channel List Layout */}
      <div className="flx-tv-grid">
        {/* LEFT: Live Video Player */}
        <div className="flx-tv-player-col">
          <div
            ref={playerContainerRef}
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '16 / 9',
              minHeight: '250px',
              background: '#000',
              borderRadius: isFullscreen ? '0px' : '16px',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.12)',
              boxShadow: '0 20px 50px rgba(0,0,0,0.75)',
            }}
          >
            {isLoading && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'radial-gradient(circle at center, #18181b 0%, #050507 100%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 5,
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: activeChannel.color || '#e50914',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: '900',
                    fontSize: '16px',
                    color: '#fff',
                    boxShadow: `0 0 28px ${activeChannel.color || '#e50914'}88`,
                  }}
                >
                  {activeChannel.short}
                </div>
                <div style={{ fontSize: '14px', fontWeight: '700', color: '#fff' }}>
                  Tuning into {activeChannel.name}...
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text2)' }}>
                  Live broadcast starting automatically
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
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                border: 'none',
                background: '#000',
                zIndex: 2,
              }}
            />
          </div>

          {/* Now Playing Info Bar */}
          <div
            style={{
              marginTop: '14px',
              background: 'var(--bg2)',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: `linear-gradient(135deg, ${activeChannel.color}, ${activeChannel.color}aa)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '900',
                  fontSize: '13px',
                  color: '#fff',
                  flexShrink: 0,
                  boxShadow: `0 6px 16px ${activeChannel.color}44`,
                }}
              >
                {activeChannel.short}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#fff' }}>
                    {activeChannel.name}
                  </h2>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: '800',
                      color: '#4ade80',
                      background: 'rgba(74,222,128,0.12)',
                      border: '1px solid rgba(74,222,128,0.3)',
                      padding: '2px 7px',
                      borderRadius: '999px',
                    }}
                  >
                    ● PLAYING LIVE
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '2px' }}>
                  {activeChannel.tag || 'Uganda Live Television'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setReloadSeed((s) => s + 1)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
                title="Reload channel stream"
              >
                🔄 Reload
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                ⛶ Fullscreen
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT / BOTTOM: Channel Switcher */}
        <div className="flx-tv-channels-col">
          <div
            style={{
              background: 'var(--bg2)',
              border: '1px solid var(--border)',
              borderRadius: '16px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: '800', letterSpacing: '0.5px', textTransform: 'uppercase', color: '#fff' }}>
                📺 TV Stations ({filteredChannels.length})
              </h3>
              <span style={{ fontSize: '11px', color: 'var(--text3)' }}>Tap to switch</span>
            </div>

            {/* Search Station */}
            <input
              type="text"
              placeholder="Search TV station (e.g. Bukedde, NBS, Spark)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(0,0,0,0.4)',
                color: '#fff',
                fontSize: '13px',
                outline: 'none',
              }}
            />

            {/* Category Filter Pills */}
            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: '999px',
                      fontSize: '11px',
                      fontWeight: '700',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      border: active ? '1px solid #e50914' : '1px solid rgba(255,255,255,0.1)',
                      background: active ? '#e50914' : 'rgba(255,255,255,0.04)',
                      color: active ? '#fff' : 'var(--text2)',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Stations List / Grid */}
            <div className="flx-tv-list">
              {filteredChannels.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text3)', fontSize: '13px', gridColumn: '1 / -1' }}>
                  No TV station matched &quot;{searchQuery}&quot;
                </div>
              ) : (
                filteredChannels.map((ch) => {
                  const isPlaying = ch.id === activeChannel.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleSelectChannel(ch)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        width: '100%',
                        padding: '11px 12px',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.15s ease',
                        background: isPlaying
                          ? 'linear-gradient(135deg, rgba(229,9,20,0.22), rgba(229,9,20,0.08))'
                          : 'rgba(255,255,255,0.03)',
                        border: isPlaying
                          ? '1px solid rgba(229,9,20,0.65)'
                          : '1px solid rgba(255,255,255,0.07)',
                        boxShadow: isPlaying ? '0 6px 18px rgba(229,9,20,0.2)' : 'none',
                      }}
                    >
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '10px',
                          background: ch.color || '#e50914',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: '900',
                          fontSize: '12px',
                          color: '#fff',
                          flexShrink: 0,
                          boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                        }}
                      >
                        {ch.short || 'TV'}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '13.5px',
                            fontWeight: isPlaying ? '800' : '600',
                            color: '#fff',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {ch.name}
                        </div>
                        <div
                          style={{
                            fontSize: '11px',
                            color: isPlaying ? '#fca5a5' : 'var(--text3)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            marginTop: '2px',
                          }}
                        >
                          {ch.tag || ch.category}
                        </div>
                      </div>

                      {isPlaying ? (
                        <span
                          style={{
                            fontSize: '9.5px',
                            fontWeight: '800',
                            background: '#e50914',
                            color: '#fff',
                            padding: '3px 7px',
                            borderRadius: '999px',
                            flexShrink: 0,
                          }}
                        >
                          PLAYING
                        </span>
                      ) : (
                        <span style={{ fontSize: '13px', color: 'var(--text3)', flexShrink: 0 }}>▶</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes tvPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.25); }
        }

        .flx-tv-grid {
          max-width: 1320px;
          margin: 0 auto;
          padding: 0 20px;
          display: grid;
          grid-template-columns: 1fr;
          gap: 20px;
          align-items: start;
        }

        .flx-tv-player-col {
          position: sticky;
          top: 66px;
          z-index: 8;
          background: var(--bg);
          padding-bottom: 8px;
        }

        .flx-tv-list {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        @media (max-width: 560px) {
          .flx-tv-list {
            grid-template-columns: 1fr;
          }
        }

        @media (min-width: 960px) {
          .flx-tv-grid {
            grid-template-columns: minmax(0, 1.85fr) minmax(320px, 1fr);
            gap: 24px;
          }
          .flx-tv-player-col {
            top: 84px;
            background: transparent;
            padding-bottom: 0;
          }
          .flx-tv-list {
            grid-template-columns: 1fr;
            max-height: 62vh;
            overflow-y: auto;
            padding-right: 4px;
          }
        }
      `}</style>
    </div>
  );
}
