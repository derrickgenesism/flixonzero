'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

export default function TvAnalyticsClient({ initialData }) {
  const [data, setData] = useState(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);

  const fetchLatest = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/tv-analytics', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) setData(json);
      }
    } catch (_) {}
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (!autoPoll) return;
    const interval = setInterval(fetchLatest, 15000);
    return () => clearInterval(interval);
  }, [autoPoll, fetchLatest]);

  const live = data?.live || {};
  const kpis = data?.kpis || {};
  const topTvStations = data?.topTvStations || [];
  const topRadioStations = data?.topRadioStations || [];
  const topSuggestedMovies = data?.topSuggestedMovies || [];
  const devices = data?.devices || [];
  const recentActivity = data?.recentActivity || [];

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: '900', margin: '0 0 6px', color: '#fff' }}>
            📺 Live TV &amp; Radio Audience Intelligence
          </h1>
          <p style={{ margin: 0, color: 'var(--text2)', fontSize: '13.5px' }}>
            Real-time TV watchers, radio listeners, active stations, visitor counts, and movie suggestion conversions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text2)', cursor: 'pointer', background: 'rgba(255,255,255,0.04)', padding: '7px 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <input
              type="checkbox"
              checked={autoPoll}
              onChange={(e) => setAutoPoll(e.target.checked)}
            />
            <span>Live Auto-Refresh (15s)</span>
          </label>
          <button
            type="button"
            onClick={fetchLatest}
            disabled={refreshing}
            className="gms-btn gms-btn--primary"
            style={{ padding: '8px 16px', fontSize: '13px' }}
          >
            {refreshing ? 'Refreshing...' : '🔄 Refresh'}
          </button>
          <Link
            href="/admin/settings#tv-settings"
            className="gms-btn gms-btn--ghost"
            style={{ padding: '8px 14px', fontSize: '13px' }}
          >
            ⚙ Manage Stations
          </Link>
        </div>
      </div>

      {/* Live Right Now Bar */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(20,20,24,0.95) 100%)',
          border: '1px solid rgba(16,185,129,0.35)',
          borderRadius: '14px',
          padding: '18px 22px',
          marginBottom: '24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: live.stationBreakdown?.length > 0 ? '14px' : '0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px #10b981', display: 'inline-block' }} />
            <strong style={{ fontSize: '15px', color: '#fff' }}>Live Right Now (Active within 75s)</strong>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', fontSize: '14px' }}>
            <span>
              📺 Watching TV Now: <strong style={{ color: '#4ade80', fontSize: '17px' }}>{live.watchingTvNow || 0}</strong>
            </span>
            <span>
              📻 Listening Radio Now: <strong style={{ color: '#38bdf8', fontSize: '17px' }}>{live.listeningRadioNow || 0}</strong>
            </span>
            <span>
              👥 Total Live: <strong style={{ color: '#fff', fontSize: '17px' }}>{live.totalNow || 0}</strong>
            </span>
          </div>
        </div>

        {live.stationBreakdown?.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            {live.stationBreakdown.map((item, idx) => (
              <span
                key={idx}
                style={{
                  fontSize: '12px',
                  fontWeight: '700',
                  padding: '5px 11px',
                  borderRadius: '999px',
                  background: item.mode === 'radio' ? 'rgba(56,189,248,0.14)' : 'rgba(229,9,20,0.16)',
                  border: `1px solid ${item.mode === 'radio' ? 'rgba(56,189,248,0.35)' : 'rgba(229,9,20,0.4)'}`,
                  color: '#fff',
                }}
              >
                {item.mode === 'radio' ? '📻' : '📺'} {item.station}: <strong>{item.count}</strong> live
              </span>
            ))}
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginBottom: '28px' }}>
        <div style={{ background: 'var(--bg2)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '11px', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '6px' }}>Broadcast Visits Today</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#fff' }}>{kpis.visitsToday || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '4px' }}>vs {kpis.visitsYesterday || 0} yesterday · {kpis.visitsWeek || 0} this week</div>
        </div>

        <div style={{ background: 'var(--bg2)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '11px', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '6px' }}>Unique People Today</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#4ade80' }}>{kpis.uniqueToday || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '4px' }}>{kpis.uniqueDevicesToday || 0} devices today · {kpis.uniqueWeek || 0} people this week</div>
        </div>

        <div style={{ background: 'var(--bg2)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '11px', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '6px' }}>📺 TV Tunings Today</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#f87171' }}>{kpis.tvPlaysToday || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '4px' }}>{kpis.tvPlaysAll || 0} total TV plays</div>
        </div>

        <div style={{ background: 'var(--bg2)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '11px', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '6px' }}>📻 Radio Tunings Today</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#38bdf8' }}>{kpis.radioPlaysToday || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '4px' }}>{kpis.radioPlaysAll || 0} total radio plays</div>
        </div>

        <div style={{ background: 'var(--bg2)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '11px', color: 'var(--text3)', textTransform: 'uppercase', marginBottom: '6px' }}>🎬 Suggested Movie Clicks</div>
          <div style={{ fontSize: '28px', fontWeight: '900', color: '#fbbf24' }}>{kpis.suggestionClicksToday || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text2)', marginTop: '4px' }}>{kpis.suggestionClicksAll || 0} all-time conversions</div>
        </div>
      </div>

      {/* Top Stations & Devices Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '28px' }}>
        {/* Top TV Stations */}
        <div style={{ background: 'var(--bg2)', padding: '20px', borderRadius: '14px', border: '1px solid var(--border)' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: '800', color: '#fff' }}>📺 Most Watched TV Stations</h3>
          {topTvStations.length === 0 ? (
            <div style={{ color: 'var(--text3)', fontSize: '13px', padding: '16px 0' }}>No TV tuning data yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topTvStations.map((st, idx) => (
                <div key={st.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '13px' }}>
                  <span><strong>#{idx + 1}</strong> {st.name}</span>
                  <span style={{ color: 'var(--text2)', fontSize: '12px' }}>
                    <strong style={{ color: '#fff' }}>{st.plays}</strong> plays ({st.playsToday} today) · {st.uniqueViewers} viewers
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Radio Stations */}
        <div style={{ background: 'var(--bg2)', padding: '20px', borderRadius: '14px', border: '1px solid var(--border)' }}>
          <h3 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: '800', color: '#fff' }}>📻 Most Listened Radio Stations</h3>
          {topRadioStations.length === 0 ? (
            <div style={{ color: 'var(--text3)', fontSize: '13px', padding: '16px 0' }}>No radio tuning data yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topRadioStations.map((st, idx) => (
                <div key={st.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px', fontSize: '13px' }}>
                  <span><strong>#{idx + 1}</strong> {st.name}</span>
                  <span style={{ color: 'var(--text2)', fontSize: '12px' }}>
                    <strong style={{ color: '#38bdf8' }}>{st.plays}</strong> plays ({st.playsToday} today) · {st.uniqueListeners} listeners
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Devices & Movie Suggestions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: 'var(--bg2)', padding: '20px', borderRadius: '14px', border: '1px solid var(--border)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: '800', color: '#fff' }}>📱 Unique Devices Used</h3>
            {devices.length === 0 ? (
              <div style={{ color: 'var(--text3)', fontSize: '13px' }}>No device data yet.</div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {devices.map((d) => (
                  <span key={d.name} style={{ padding: '6px 12px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', fontSize: '12.5px', fontWeight: '700' }}>
                    {d.name}: <span style={{ color: '#4ade80' }}>{d.count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ background: 'var(--bg2)', padding: '20px', borderRadius: '14px', border: '1px solid var(--border)' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: '800', color: '#fff' }}>🎬 Top Suggested Movie Clicks</h3>
            {topSuggestedMovies.length === 0 ? (
              <div style={{ color: 'var(--text3)', fontSize: '13px' }}>No suggested movie clicks yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {topSuggestedMovies.map((m) => (
                  <div key={m.title} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', padding: '6px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: '6px' }}>
                    <span>{m.title}</span>
                    <strong style={{ color: '#fbbf24' }}>{m.clicks} clicks</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live & Recent Activity Table */}
      <div style={{ background: 'var(--bg2)', borderRadius: '14px', border: '1px solid var(--border)', overflowX: 'auto' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#fff' }}>
            📡 Real-Time TV &amp; Radio Viewer Log
          </h3>
          <span style={{ fontSize: '12px', color: 'var(--text3)' }}>Latest {recentActivity.length} events</span>
        </div>

        {recentActivity.length === 0 ? (
          <div style={{ padding: '36px', textAlign: 'center', color: 'var(--text3)', fontSize: '14px' }}>
            No TV or Radio activity recorded yet.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px', minWidth: '620px' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)', color: 'var(--text3)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '12px 16px' }}>User / Visitor</th>
                <th style={{ padding: '12px 16px' }}>Mode</th>
                <th style={{ padding: '12px 16px' }}>Station / Movie</th>
                <th style={{ padding: '12px 16px' }}>Device</th>
                <th style={{ padding: '12px 16px' }}>Time (EAT)</th>
              </tr>
            </thead>
            <tbody>
              {recentActivity.map((ev) => (
                <tr key={ev.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <td style={{ padding: '11px 16px' }}>
                    <div style={{ fontWeight: '600', color: '#fff' }}>{ev.email}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text3)', fontFamily: 'monospace' }}>{ev.visitorId}</div>
                  </td>
                  <td style={{ padding: '11px 16px' }}>
                    {ev.event === 'movie_suggestion_click' ? (
                      <span style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>🎬 Movie Click</span>
                    ) : ev.mode === 'radio' ? (
                      <span style={{ background: 'rgba(56,189,248,0.15)', color: '#38bdf8', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>📻 Radio</span>
                    ) : (
                      <span style={{ background: 'rgba(229,9,20,0.16)', color: '#f87171', padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700' }}>📺 TV</span>
                    )}
                  </td>
                  <td style={{ padding: '11px 16px', fontWeight: '700', color: '#fff' }}>
                    {ev.station}
                  </td>
                  <td style={{ padding: '11px 16px', color: 'var(--text2)' }}>
                    {ev.device}
                  </td>
                  <td style={{ padding: '11px 16px', color: 'var(--text3)', fontSize: '12px', whiteSpace: 'nowrap' }}>
                    {new Date(ev.createdAt).toLocaleString('en-UG', {
                      timeZone: 'Africa/Kampala',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
