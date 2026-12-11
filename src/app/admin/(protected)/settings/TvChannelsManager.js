'use client';

import { useState } from 'react';
import Link from 'next/link';

const CATEGORIES = ['Luganda', 'News & Talk', 'Entertainment', 'Regional', 'Faith & Family', 'Sports', 'Music'];

export default function TvChannelsManager({ initialChannels = [], initialTvEnabled = false }) {
  const [tvEnabled, setTvEnabled] = useState(Boolean(initialTvEnabled));
  const [togglingPlatform, setTogglingPlatform] = useState(false);
  const [channels, setChannels] = useState(initialChannels);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const handleTogglePlatform = async () => {
    const nextState = !tvEnabled;
    setTogglingPlatform(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/tv-channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_platform', enabled: nextState }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update TV status');
      setTvEnabled(Boolean(data.tvEnabled));
      setStatusMsg({
        ok: true,
        text: data.tvEnabled
          ? '📺 Live TV & Radio Platform is now ENABLED on user profiles.'
          : '🚫 Live TV & Radio Platform is now DISABLED and hidden from all users.',
      });
    } catch (err) {
      setStatusMsg({ ok: false, text: `❌ ${err.message}` });
    } finally {
      setTogglingPlatform(false);
    }
  };

  // Add new channel form state
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState('Luganda');
  const [newTag, setNewTag] = useState('');
  const [newColor, setNewColor] = useState('#e50914');

  const saveList = async (updatedList, msgText = '✅ TV channels saved & live on /account/tv!') => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/tv-channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', channels: updatedList }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      setChannels(data.channels || updatedList);
      setStatusMsg({ ok: true, text: msgText });
    } catch (err) {
      setStatusMsg({ ok: false, text: `❌ ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleAddChannel = async () => {
    if (!newName.trim() || !newUrl.trim()) return;
    const initials = newName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');

    const item = {
      id: `tv_${Date.now()}`,
      name: newName.trim(),
      url: newUrl.trim().startsWith('http') ? newUrl.trim() : `https://${newUrl.trim()}`,
      category: newCategory,
      tag: newTag.trim() || `${newCategory} · Live`,
      color: newColor || '#e50914',
      short: initials || 'TV',
      popular: true,
      enabled: true,
    };

    const next = [...channels, item];
    setNewName('');
    setNewUrl('');
    setNewTag('');
    await saveList(next, `✅ Added "${item.name}" and published to Watch TV!`);
  };

  const handleMove = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= channels.length) return;
    const next = [...channels];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setChannels(next);
  };

  const handleUpdateField = (id, field, value) => {
    setChannels((prev) =>
      prev.map((ch) => (ch.id === id ? { ...ch, [field]: value } : ch))
    );
  };

  const handleDelete = async (id) => {
    const target = channels.find((c) => c.id === id);
    if (!window.confirm(`Remove "${target?.name || 'this station'}" from Watch TV?`)) return;
    const next = channels.filter((c) => c.id !== id);
    await saveList(next, `🗑️ Removed "${target?.name}" from Watch TV.`);
  };

  const handleSyncFamelack = async () => {
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/tv-channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_famelack', channels }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      setChannels(data.channels || channels);
      setStatusMsg({ ok: true, text: `✅ Synced with Famelack (${(data.channels || []).length} total stations)!` });
    } catch (err) {
      setStatusMsg({ ok: false, text: `❌ ${err.message}` });
    } finally {
      setSyncing(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('Reset all Ugandan TV channels back to the default curated + Famelack list?')) return;
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/tv-channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');
      setChannels(data.channels || []);
      setStatusMsg({ ok: true, text: '✅ Reset TV stations to default Ugandan list.' });
    } catch (err) {
      setStatusMsg({ ok: false, text: `❌ ${err.message}` });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      id="tv-settings"
      style={{
        background: 'var(--bg2)',
        padding: '24px',
        borderRadius: '12px',
        maxWidth: '820px',
        marginTop: '28px',
        border: '1px solid rgba(229,9,20,0.25)',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
        <div>
          <h3 style={{ margin: '0 0 6px', color: '#fff', fontSize: '18px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>📺</span> Live TV Stations Manager (Profile &rarr; Watch TV)
          </h3>
          <p style={{ margin: 0, color: 'var(--text3)', fontSize: '13px', lineHeight: '1.5' }}>
            Add, edit, reorder, or hide Ugandan TV embed links shown to logged-in users at <code>/account/tv</code>. Station <strong>#1</strong> plays automatically when opened.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={handleTogglePlatform}
            disabled={togglingPlatform}
            style={{
              background: tvEnabled ? 'rgba(239,68,68,0.16)' : 'rgba(16,185,129,0.16)',
              border: `1px solid ${tvEnabled ? '#ef4444' : '#10b981'}`,
              color: tvEnabled ? '#fca5a5' : '#4ade80',
              padding: '8px 14px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: '800',
              cursor: togglingPlatform ? 'not-allowed' : 'pointer',
            }}
          >
            {togglingPlatform
              ? 'Updating...'
              : tvEnabled
                ? '🚫 Disable TV Platform'
                : '✅ Enable TV Platform'}
          </button>
          <Link
            href="/account/tv"
            target="_blank"
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              color: '#fff',
              padding: '7px 12px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: '600',
              textDecoration: 'none',
            }}
          >
            Preview Watch TV ↗
          </Link>
          <button
            type="button"
            onClick={handleSyncFamelack}
            disabled={syncing || saving}
            style={{
              background: 'rgba(56,189,248,0.12)',
              border: '1px solid rgba(56,189,248,0.35)',
              color: '#38bdf8',
              padding: '7px 12px',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            {syncing ? 'Syncing...' : '🔄 Sync Famelack Uganda'}
          </button>
        </div>
      </div>

      {/* Master Visibility Status Strip */}
      <div
        style={{
          marginBottom: '16px',
          padding: '12px 16px',
          borderRadius: '8px',
          background: tvEnabled ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
          border: `1px solid ${tvEnabled ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          fontSize: '13px',
        }}
      >
        <span style={{ color: tvEnabled ? '#4ade80' : '#fca5a5', fontWeight: '700' }}>
          {tvEnabled
            ? '● TV & Radio Status: ACTIVE — Visible on logged-in user profiles'
            : '○ TV & Radio Status: DISABLED (Default) — Hidden from all user pages'}
        </span>
      </div>

      {statusMsg && (
        <div
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: '600',
            background: statusMsg.ok ? 'rgba(74,222,128,0.12)' : 'rgba(239,68,68,0.12)',
            border: `1px solid ${statusMsg.ok ? 'rgba(74,222,128,0.35)' : 'rgba(239,68,68,0.35)'}`,
            color: statusMsg.ok ? '#4ade80' : '#f87171',
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Add New TV Station Box */}
      <div
        style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '10px',
          padding: '16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--acc)', marginBottom: '10px' }}>
          ➕ Add New TV Station
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', marginBottom: '10px' }}>
          <input
            type="text"
            placeholder="Station Name (e.g. Salt TV)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ padding: '9px 12px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '13px' }}
          />
          <input
            type="url"
            placeholder="Embed URL (https://famelack.com/tv/ug/...)"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            style={{ padding: '9px 12px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '13px' }}
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            style={{ padding: '9px 12px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '13px' }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Subtitle / Tag (optional)"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            style={{ padding: '9px 12px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '13px' }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text2)' }}>
            <span>Badge Color:</span>
            <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} style={{ background: 'none', border: 'none', width: '32px', height: '26px', cursor: 'pointer' }} />
          </label>
          <button
            type="button"
            disabled={saving || !newName.trim() || !newUrl.trim()}
            onClick={handleAddChannel}
            className="gms-btn gms-btn--primary"
            style={{ padding: '8px 18px', fontSize: '13px', opacity: (!newName.trim() || !newUrl.trim()) ? 0.5 : 1 }}
          >
            {saving ? 'Adding...' : '+ Add TV Station'}
          </button>
        </div>
      </div>

      {/* Existing Channels List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
        {channels.map((ch, idx) => {
          const isEditing = editingId === ch.id;
          return (
            <div
              key={ch.id}
              style={{
                background: 'rgba(255,255,255,0.02)',
                border: `1px solid ${ch.enabled === false ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)'}`,
                borderRadius: '10px',
                padding: '12px 14px',
                opacity: ch.enabled === false ? 0.55 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 260px', minWidth: 0 }}>
                  <span style={{ fontSize: '12px', fontWeight: '800', color: idx === 0 ? '#4ade80' : 'var(--text3)', width: '24px', flexShrink: 0 }}>
                    #{idx + 1}
                  </span>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: ch.color || '#e50914',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: '900',
                      fontSize: '11px',
                      color: '#fff',
                      flexShrink: 0,
                    }}
                  >
                    {ch.short || 'TV'}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ color: '#fff', fontSize: '14px' }}>{ch.name}</strong>
                      {idx === 0 && ch.enabled !== false && (
                        <span style={{ fontSize: '10px', fontWeight: '800', background: 'rgba(74,222,128,0.15)', color: '#4ade80', padding: '1px 7px', borderRadius: '999px' }}>
                          AUTO-PLAYS FIRST
                        </span>
                      )}
                      <span style={{ fontSize: '11px', color: 'var(--text3)' }}>{ch.category}</span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {ch.url}
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    style={{ padding: '4px 8px', borderRadius: '5px', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: '12px', cursor: idx === 0 ? 'default' : 'pointer', opacity: idx === 0 ? 0.35 : 1 }}
                    title="Move Up"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === channels.length - 1}
                    style={{ padding: '4px 8px', borderRadius: '5px', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: '12px', cursor: idx === channels.length - 1 ? 'default' : 'pointer', opacity: idx === channels.length - 1 ? 0.35 : 1 }}
                    title="Move Down"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateField(ch.id, 'enabled', ch.enabled === false)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: '5px',
                      background: ch.enabled === false ? 'rgba(255,255,255,0.06)' : 'rgba(74,222,128,0.14)',
                      color: ch.enabled === false ? 'var(--text3)' : '#4ade80',
                      fontSize: '11px',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {ch.enabled === false ? 'Hidden' : 'Visible'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : ch.id)}
                    style={{ padding: '4px 9px', borderRadius: '5px', background: 'rgba(255,255,255,0.08)', color: '#fff', fontSize: '11px', cursor: 'pointer' }}
                  >
                    {isEditing ? 'Close' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(ch.id)}
                    style={{ padding: '4px 9px', borderRadius: '5px', background: 'rgba(239,68,68,0.14)', color: '#f87171', fontSize: '11px', cursor: 'pointer' }}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {isEditing && (
                <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px' }}>
                  <input
                    type="text"
                    value={ch.name}
                    onChange={(e) => handleUpdateField(ch.id, 'name', e.target.value)}
                    placeholder="Station Name"
                    style={{ padding: '8px 10px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <input
                    type="url"
                    value={ch.url}
                    onChange={(e) => handleUpdateField(ch.id, 'url', e.target.value)}
                    placeholder="Embed URL"
                    style={{ padding: '8px 10px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <select
                    value={ch.category || 'Entertainment'}
                    onChange={(e) => handleUpdateField(ch.id, 'category', e.target.value)}
                    style={{ padding: '8px 10px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '12px' }}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={ch.tag || ''}
                    onChange={(e) => handleUpdateField(ch.id, 'tag', e.target.value)}
                    placeholder="Tag / Description"
                    style={{ padding: '8px 10px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <input
                    type="text"
                    value={ch.short || ''}
                    maxLength={4}
                    onChange={(e) => handleUpdateField(ch.id, 'short', e.target.value.toUpperCase())}
                    placeholder="Short Badge (e.g. NBS)"
                    style={{ padding: '8px 10px', background: '#111', border: '1px solid #333', color: '#fff', borderRadius: '6px', fontSize: '12px' }}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="color"
                      value={ch.color || '#e50914'}
                      onChange={(e) => handleUpdateField(ch.id, 'color', e.target.value)}
                      style={{ background: 'none', border: 'none', width: '32px', height: '28px', cursor: 'pointer' }}
                    />
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text2)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(ch.popular)}
                        onChange={(e) => handleUpdateField(ch.id, 'popular', e.target.checked)}
                      />
                      Popular
                    </label>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Save Order / Edits Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <button
          type="button"
          onClick={handleResetDefaults}
          disabled={syncing || saving}
          style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: '12px', textDecoration: 'underline', cursor: 'pointer' }}
        >
          Reset to Default Ugandan Stations
        </button>

        <button
          type="button"
          onClick={() => saveList(channels)}
          disabled={saving}
          className="gms-btn gms-btn--primary"
          style={{ padding: '10px 22px', fontSize: '13px', fontWeight: '800' }}
        >
          {saving ? 'Saving TV Stations...' : `Save All TV Stations (${channels.length})`}
        </button>
      </div>
    </div>
  );
}
