'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { queueExistingJob } from './actions';
import { COMPRESSION_PRESETS, DEFAULT_COMPRESSION_PRESET } from '@/lib/compressionPresets';

const PAGE_SIZE = 50;

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatEta(sec) {
  if (sec === null || sec === undefined) return '';
  if (sec < 60) return `${sec}s left`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m}m ${s}s left`;
}

function getStageText(job, liveStatus) {
  const isLive = liveStatus && liveStatus.jobId === job?.id;
  if (!isLive) {
    return job?.progress ? `⚡ Compressing ${job.progress}%` : '📥 Downloading to VPS...';
  }
  switch (liveStatus.stage) {
    case 'downloading':
      return liveStatus.downloadPct ? `📥 Downloading to VPS (${liveStatus.downloadPct}%)` : '📥 Downloading to VPS...';
    case 'remuxing':
      return '⚡ Fast-Start Optimizing (Remux)...';
    case 'uploading':
      return liveStatus.uploadPct !== undefined ? `☁️ Uploading compressed (${liveStatus.uploadPct}%)` : '☁️ Uploading to storage...';
    case 'encoding': {
      const parts = [`⚡ Compressing ${liveStatus.progress || job.progress || 0}%`];
      if (liveStatus.fps) parts.push(`${liveStatus.fps} fps`);
      if (liveStatus.speedX) parts.push(`${liveStatus.speedX}x`);
      if (liveStatus.etaSec !== null && liveStatus.etaSec !== undefined) parts.push(formatEta(liveStatus.etaSec));
      return parts.join(' • ');
    }
    default:
      return job?.progress ? `⚡ Compressing ${job.progress}%` : '📥 Starting on VPS...';
  }
}

function StatusBadge({ status, progress, isTaggedName, liveStatus, jobId }) {
  const styles = {
    pending:    { bg: 'rgba(255,183,0,0.1)',    border: '#ffb700', color: '#ffb700',  label: '⏳ In Queue' },
    processing: { bg: 'rgba(99,102,241,0.1)',   border: '#6366f1', color: '#818cf8',  label: '⚡ Processing' },
    completed:  { bg: 'rgba(70,180,80,0.1)',    border: '#46b450', color: '#46b450',  label: '✅ Compressed' },
    failed:     { bg: 'rgba(229,9,20,0.1)',     border: '#e50914', color: '#e50914',  label: '❌ Failed' },
    cancelled:  { bg: 'rgba(150,150,150,0.1)',  border: '#888',    color: '#aaa',      label: '🚫 Cancelled' },
  };
  const s = styles[status];
  if (!s) {
    if (isTaggedName) {
      return (
        <span style={{
          background: 'rgba(70,180,80,0.1)', border: '1px solid #46b450', color: '#46b450',
          padding: '3px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap'
        }}>
          🏷️ Compressed (Tag)
        </span>
      );
    }
    return <span style={{ color: 'var(--text3)', fontSize: '12px' }}>🎞️ Raw File</span>;
  }
  if (status === 'processing') {
    const isLive = liveStatus && liveStatus.jobId === jobId;
    const stageLabel = isLive && liveStatus.stage === 'uploading'
      ? `☁️ Uploading ${liveStatus.uploadPct || 0}%`
      : isLive && liveStatus.stage === 'downloading'
      ? `📥 Downloading ${liveStatus.downloadPct || 0}%`
      : progress
      ? `⚡ Squeezing ${progress}%`
      : '📥 Downloading to VPS...';

    return (
      <span style={{
        background: s.bg, border: `1px solid ${s.border}`, color: s.color,
        padding: '3px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap'
      }}>
        {stageLabel}
      </span>
    );
  }
  return (
    <span style={{
      background: s.bg, border: `1px solid ${s.border}`, color: s.color,
      padding: '3px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap'
    }}>
      {s.label}
    </span>
  );
}

function ProgressBar({ job, workerOnline = true, liveStatus }) {
  const { status, progress, error_message } = job || {};
  if (status === 'pending') {
    return (
      <span style={{ color: workerOnline ? 'var(--text3)' : '#f59e0b', fontSize: '12px' }}>
        {workerOnline ? '⏳ Queued — VPS will process automatically' : '⏳ Waiting (VPS worker offline)'}
      </span>
    );
  }
  if (status === 'completed') return <span style={{ color: '#46b450', fontSize: '12px' }}>✅ Compression complete!</span>;
  if (status === 'failed') {
    return error_message ? (
      <span style={{ color: '#fca5a5', fontSize: '11px', maxWidth: '220px', display: 'inline-block' }}>
        {error_message}
      </span>
    ) : null;
  }
  if (status === 'cancelled') return null;

  const isLive = liveStatus && liveStatus.jobId === job?.id;
  const pct = isLive && liveStatus.stage === 'downloading'
    ? (liveStatus.downloadPct || 0)
    : isLive && liveStatus.stage === 'uploading'
    ? (liveStatus.uploadPct || 99)
    : (progress || 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '180px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ flex: 1, background: 'rgba(255,255,255,0.08)', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
          <div style={{
            width: `${pct}%`, height: '100%',
            background: isLive && liveStatus.stage === 'uploading' ? '#46b450' : 'linear-gradient(90deg, #6366f1, #818cf8)',
            transition: 'width 0.5s ease',
          }} />
        </div>
        <span style={{ fontSize: '12px', color: 'var(--text2)', minWidth: '34px' }}>{pct}%</span>
      </div>
      {isLive && (
        <span style={{ fontSize: '11px', color: '#a5b4fc' }}>
          {getStageText(job, liveStatus)}
        </span>
      )}
    </div>
  );
}

export default function ExistingClient({ initialVideos = [], currentProvider = 'b2', bucketName = '' }) {
  const [videos] = useState(initialVideos || []);
  const [jobs, setJobs] = useState({});
  const [rawJobs, setRawJobs] = useState([]);
  const [workerOnline, setWorkerOnline] = useState(false);
  const [liveStatus, setLiveStatus] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState(DEFAULT_COMPRESSION_PRESET);
  const [loadingKey, setLoadingKey] = useState(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [sortBy, setSortBy] = useState('largest');
  const [filterTab, setFilterTab] = useState('all');
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [toastMsg, setToastMsg] = useState(null);

  const [remoteUrl, setRemoteUrl] = useState('');
  const [remoteName, setRemoteName] = useState('');
  const [isQueueingRemote, setIsQueueingRemote] = useState(false);

  const presetList = useMemo(() => Object.values(COMPRESSION_PRESETS), []);

  const showToast = (type, text) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 6000);
  };

  const fetchJobs = useCallback(async () => {
    try {
      const res = await fetch(`/api/compression-jobs?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setWorkerOnline(Boolean(data.workerOnline));
      setLiveStatus(data.liveStatus || null);
      if (data.defaultPreset && COMPRESSION_PRESETS[data.defaultPreset]) {
        setSelectedPreset(data.defaultPreset);
      }
      setRawJobs(data.jobs || []);

      const map = {};
      for (const job of (data.jobs || [])) {
        if (!map[job.video_key] || new Date(job.created_at) > new Date(map[job.video_key].created_at)) {
          map[job.video_key] = job;
        }
      }
      setJobs(map);
    } catch (_) {}
  }, []);

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 3000);
    return () => clearInterval(interval);
  }, [fetchJobs]);

  const handlePresetChange = async (presetId) => {
    setSelectedPreset(presetId);
    try {
      await fetch('/api/compression-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_preset', preset: presetId }),
      });
      const p = COMPRESSION_PRESETS[presetId];
      showToast('info', `Compression profile updated to ${p.label}.`);
    } catch (_) {}
  };

  const isVideoCompressed = useCallback((video) => {
    const job = jobs[video.key];
    if (job?.status === 'completed') return true;
    const lower = (video.key || '').toLowerCase();
    if (lower.includes('_compressed') || lower.includes('.compressed') || lower.includes('-compressed') || lower.includes('.optimized') || lower.includes('_opt')) {
      return true;
    }
    return false;
  }, [jobs]);

  const activeQueueJobs = useMemo(() => {
    return (rawJobs || []).filter(j => j.status === 'pending' || j.status === 'processing');
  }, [rawJobs]);

  const stats = useMemo(() => {
    let compressedCount = 0;
    let uncompressedCount = 0;
    for (const v of videos) {
      if (isVideoCompressed(v)) compressedCount++;
      else uncompressedCount++;
    }
    return {
      compressedCount,
      uncompressedCount,
      queueCount: activeQueueJobs.length,
    };
  }, [videos, activeQueueJobs, isVideoCompressed]);

  const sortedVideos = useMemo(() => {
    let list = [...videos];
    if (search.trim()) {
      list = list.filter(v => (v.key || '').toLowerCase().includes(search.toLowerCase()));
    }
    switch (sortBy) {
      case 'largest':  list.sort((a, b) => (b.size || 0) - (a.size || 0)); break;
      case 'smallest': list.sort((a, b) => (a.size || 0) - (b.size || 0)); break;
      case 'newest':   list.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified)); break;
      case 'oldest':   list.sort((a, b) => new Date(a.lastModified) - new Date(b.lastModified)); break;
    }
    return list;
  }, [videos, sortBy, search]);

  const filteredVideos = useMemo(() => {
    return sortedVideos.filter(v => {
      const job = jobs[v.key];
      const isQueue = job?.status === 'pending' || job?.status === 'processing';
      const isComp = isVideoCompressed(v);
      if (filterTab === 'queue') return isQueue;
      if (filterTab === 'uncompressed') return !isComp && !isQueue;
      if (filterTab === 'compressed') return isComp;
      return true;
    });
  }, [sortedVideos, filterTab, jobs, isVideoCompressed]);

  const visibleVideos = filteredVideos.slice(0, visibleCount);

  const handleCancel = async (id) => {
    try {
      await fetch(`/api/compression-jobs/${id}/cancel`, { method: 'POST' });
      fetchJobs();
      showToast('info', 'Job cancelled.');
    } catch (err) {
      console.error('Failed to cancel', err);
    }
  };

  const handleCancelAll = async () => {
    if (!confirm('Cancel all active and queued compression jobs?')) return;
    try {
      const res = await fetch('/api/compression-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel_all' }),
      });
      const data = await res.json();
      fetchJobs();
      showToast('info', `Cancelled ${data.count || 0} queued/active jobs.`);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleRetry = async (id) => {
    try {
      const res = await fetch('/api/compression-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'retry', jobId: id }),
      });
      if (res.ok) {
        fetchJobs();
        showToast('success', 'Job re-queued for VPS compression.');
      }
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCompress = async (key) => {
    setLoadingKey(key);
    const res = await queueExistingJob(key, null, currentProvider, selectedPreset);
    if (res.error) {
      alert(res.error);
    } else {
      await fetchJobs();
      showToast('success', `⚡ "${key}" queued (${COMPRESSION_PRESETS[selectedPreset]?.shortLabel}). Safe to go offline — VPS will finish it automatically.`);
    }
    setLoadingKey(null);
  };

  const handleBatchTop10 = async () => {
    const candidates = videos
      .filter(v => !isVideoCompressed(v) && jobs[v.key]?.status !== 'pending' && jobs[v.key]?.status !== 'processing')
      .sort((a, b) => (b.size || 0) - (a.size || 0))
      .slice(0, 10)
      .map(v => v.key);

    if (candidates.length === 0) {
      showToast('info', 'No uncompressed videos left to queue.');
      return;
    }

    setBatchLoading(true);
    try {
      const res = await fetch('/api/compression-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch_queue',
          keys: candidates,
          provider: currentProvider,
          preset: selectedPreset,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Batch queue failed');
      fetchJobs();
      showToast('success', `🚀 Queued ${data.queued} largest videos (${COMPRESSION_PRESETS[selectedPreset]?.shortLabel}). You can close your browser now!`);
    } catch (err) {
      alert(err.message);
    }
    setBatchLoading(false);
  };

  const handleQueueRemote = async (e) => {
    e.preventDefault();
    if (!remoteUrl.trim()) return;

    setIsQueueingRemote(true);
    try {
      const res = await fetch('/api/compression-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceUrl: remoteUrl.trim(),
          videoKey: remoteName.trim() || undefined,
          provider: currentProvider,
          preset: selectedPreset,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to queue job');

      setRemoteUrl('');
      setRemoteName('');
      fetchJobs();
      showToast('success', '⚡ Link queued! VPS will download, squeeze, and upload it in the background.');
    } catch (err) {
      alert(`Error queueing job: ${err.message}`);
    }
    setIsQueueingRemote(false);
  };

  return (
    <div>
      {toastMsg && (
        <div style={{
          marginBottom: '20px',
          padding: '14px 20px',
          borderRadius: '8px',
          fontSize: '13px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: toastMsg.type === 'success' ? 'rgba(70,180,80,0.15)' : toastMsg.type === 'warning' ? 'rgba(255,152,0,0.15)' : 'rgba(99,102,241,0.15)',
          border: `1px solid ${toastMsg.type === 'success' ? '#46b450' : toastMsg.type === 'warning' ? '#ff9800' : '#6366f1'}`,
          color: '#fff',
        }}>
          <span>{toastMsg.text}</span>
          <button onClick={() => setToastMsg(null)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '16px' }}>✕</button>
        </div>
      )}

      {/* Worker Status, Compression Mode & Remote Link Queue Box */}
      <div style={{
        background: 'var(--bg2)',
        padding: '20px',
        borderRadius: '10px',
        border: '1px solid rgba(255,255,255,0.1)',
        marginBottom: '25px',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '16px',
          marginBottom: '16px',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          flexWrap: 'wrap',
          gap: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: workerOnline ? '#46b450' : '#f59e0b',
              boxShadow: workerOnline ? '0 0 10px #46b450' : '0 0 10px #f59e0b',
            }} />
            <span style={{ fontSize: '13px', fontWeight: '700', color: workerOnline ? '#46b450' : '#f59e0b' }}>
              {workerOnline ? '⚡ Squeeze VPS Engine: Online 24/7 (Single-Queue Safe Mode)' : '⚠️ Squeeze VPS Engine: Offline / Restarting'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {liveStatus?.cpuCount && (
              <span style={{
                fontSize: '11px',
                color: 'var(--text2)',
                background: 'rgba(255,255,255,0.05)',
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.08)',
              }}>
                🖥️ {liveStatus.cpuCount} vCPU • RAM free {liveStatus.freeMemMb} MB
                {liveStatus.freeDiskGb !== null && liveStatus.freeDiskGb !== undefined ? ` • Disk free ${liveStatus.freeDiskGb} GB` : ''}
              </span>
            )}
            <button
              type="button"
              onClick={handleBatchTop10}
              disabled={batchLoading}
              style={{
                padding: '6px 12px',
                background: 'rgba(70,180,80,0.18)',
                border: '1px solid rgba(70,180,80,0.5)',
                color: '#86efac',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: batchLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {batchLoading ? 'Queueing...' : '🚀 Queue Top 10 Largest Uncompressed'}
            </button>
            {activeQueueJobs.length > 0 && (
              <button
                type="button"
                onClick={handleCancelAll}
                style={{
                  padding: '6px 12px',
                  background: 'rgba(229,9,20,0.15)',
                  border: '1px solid rgba(229,9,20,0.5)',
                  color: '#fca5a5',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                🛑 Cancel All ({activeQueueJobs.length})
              </button>
            )}
          </div>
        </div>

        {/* Compression Profile Selector */}
        <div style={{ marginBottom: '18px' }}>
          <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text2)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Compression Profile (Saved for Offline Runs)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            {presetList.map((p) => {
              const active = selectedPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetChange(p.id)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    background: active ? 'rgba(229,9,20,0.12)' : 'rgba(0,0,0,0.25)',
                    border: active ? '1.5px solid var(--acc)' : '1px solid rgba(255,255,255,0.08)',
                    color: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '6px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '700' }}>{p.label}</span>
                    <span style={{ fontSize: '10px', padding: '2px 7px', borderRadius: '999px', background: active ? 'var(--acc)' : 'rgba(255,255,255,0.08)', color: '#fff', fontWeight: '700' }}>
                      {p.badge}
                    </span>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text3)', lineHeight: '1.4' }}>
                    {p.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <h3 style={{ margin: 0, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>⚡</span> Queue Remote Video URL for Background Compression
          </h3>
          <span style={{ fontSize: '12px', color: 'var(--text3)' }}>
            Target: <strong>{currentProvider.toUpperCase()}</strong> ({bucketName || 'active bucket'})
          </span>
        </div>
        <form onSubmit={handleQueueRemote} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            type="url"
            placeholder="Paste remote video direct URL (https://...)"
            value={remoteUrl}
            onChange={e => setRemoteUrl(e.target.value)}
            required
            style={{
              flex: '2 1 300px',
              padding: '10px 14px',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <input
            type="text"
            placeholder="Custom File Name (e.g. Inception.mp4 - optional)"
            value={remoteName}
            onChange={e => setRemoteName(e.target.value)}
            style={{
              flex: '1 1 200px',
              padding: '10px 14px',
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              color: '#fff',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={isQueueingRemote}
            style={{
              padding: '10px 20px',
              background: 'var(--acc)',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              fontSize: '13px',
              fontWeight: '700',
              cursor: isQueueingRemote ? 'not-allowed' : 'pointer',
              opacity: isQueueingRemote ? 0.7 : 1,
            }}
          >
            {isQueueingRemote ? 'Queueing...' : '🗜 Queue & Compress'}
          </button>
        </form>
      </div>

      {/* Active Processing / Queue Status Banner */}
      {activeQueueJobs.length > 0 && (
        <div style={{
          marginBottom: '20px', padding: '16px 20px',
          background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(129,140,248,0.08))',
          border: '1px solid rgba(99,102,241,0.4)', borderRadius: '8px',
          display: 'flex', alignItems: 'center', gap: '16px'
        }}>
          <div style={{ fontSize: '28px' }}>⚡</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: '700', color: '#fff', marginBottom: '6px', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span>VPS Squeeze Engine:</span>
              <span style={{ color: '#818cf8', wordBreak: 'break-all' }}>
                {activeQueueJobs[0].video_key.replace(/^URL\|[^|]+\|/, '')}
              </span>
              <span style={{
                background: activeQueueJobs[0].status === 'processing' ? 'rgba(99,102,241,0.3)' : 'rgba(255,183,0,0.2)',
                color: activeQueueJobs[0].status === 'processing' ? '#818cf8' : '#ffb700',
                padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold'
              }}>
                {activeQueueJobs[0].status === 'processing' ? 'Active' : 'Queued #1'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '180px', background: 'rgba(255,255,255,0.08)', height: '8px', borderRadius: '4px', overflow: 'hidden', maxWidth: '400px' }}>
                <div style={{
                  width: `${(liveStatus?.jobId === activeQueueJobs[0].id && liveStatus.stage === 'downloading' ? liveStatus.downloadPct : activeQueueJobs[0].progress) || (activeQueueJobs[0].status === 'processing' ? 5 : 0)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #6366f1, #a78bfa)',
                  transition: 'width 0.5s ease',
                  boxShadow: '0 0 8px rgba(99,102,241,0.6)'
                }} />
              </div>
              <span style={{ color: '#c7d2fe', fontWeight: '700', fontSize: '13px' }}>
                {activeQueueJobs[0].status === 'processing'
                  ? getStageText(activeQueueJobs[0], liveStatus)
                  : '⏳ In VPS Queue (#1)'}
              </span>
            </div>
            {activeQueueJobs.length > 1 && (
              <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--text2)' }}>
                +{activeQueueJobs.length - 1} more video{activeQueueJobs.length > 2 ? 's' : ''} waiting ({activeQueueJobs.slice(1, 4).map(j => j.video_key.replace(/^URL\|[^|]+\|/, '')).join(', ')}{activeQueueJobs.length > 4 ? '...' : ''}) — leave online or offline, VPS processes all sequentially.
              </div>
            )}
          </div>
          <button
            onClick={() => handleCancel(activeQueueJobs[0].id)}
            style={{
              padding: '6px 12px', background: 'rgba(229,9,20,0.2)', border: '1px solid #e50914',
              color: '#fff', borderRadius: '4px', fontSize: '12px', cursor: 'pointer'
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Filter Tabs Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '16px',
      }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All Videos (${videos.length})` },
            { id: 'uncompressed', label: `🎞️ Uncompressed (${stats.uncompressedCount})` },
            { id: 'compressed', label: `✅ Squeeze Compressed (${stats.compressedCount})` },
            { id: 'queue', label: `⏳ Queue (${stats.queueCount})` },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { setFilterTab(tab.id); setVisibleCount(PAGE_SIZE); }}
              style={{
                padding: '7px 14px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                border: '1px solid',
                background: filterTab === tab.id ? 'var(--acc)' : 'var(--bg2)',
                borderColor: filterTab === tab.id ? 'var(--acc)' : 'rgba(255,255,255,0.1)',
                color: filterTab === tab.id ? '#fff' : 'var(--text2)',
                transition: 'all 0.15s',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span style={{ color: 'var(--text3)', fontSize: '13px' }}>
          Showing {visibleVideos.length} of {filteredVideos.length} videos
        </span>
      </div>

      {/* Search & Sort Controls */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '14px', pointerEvents: 'none' }}>🔍</span>
          <input
            type="text"
            placeholder={`Search ${currentProvider.toUpperCase()} files by filename...`}
            value={search}
            onChange={e => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE); }}
            style={{
              width: '100%', padding: '9px 12px 9px 36px', boxSizing: 'border-box',
              background: 'var(--bg2)', border: '1px solid var(--border)',
              color: '#fff', borderRadius: '8px', fontSize: '13px', outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
          {[
            { key: 'largest',  label: '⬆️ Largest First' },
            { key: 'newest',   label: '🕐 Newest' },
            { key: 'oldest',   label: '🕰️ Oldest' },
            { key: 'smallest', label: '⬇️ Smallest' },
          ].map(opt => (
            <button
              key={opt.key}
              onClick={() => setSortBy(opt.key)}
              style={{
                padding: '8px 14px', borderRadius: '8px', fontSize: '12px', fontWeight: '600',
                cursor: 'pointer', border: '1px solid',
                background: sortBy === opt.key ? 'var(--acc)' : 'var(--bg2)',
                borderColor: sortBy === opt.key ? 'var(--acc)' : 'var(--border)',
                color: sortBy === opt.key ? '#fff' : 'var(--text2)',
                transition: 'all 0.15s',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--bg2)', borderRadius: '8px', overflowX: 'auto' }}>
        {filterTab === 'queue' ? (
          activeQueueJobs.length === 0 ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', color: 'var(--text2)' }}>
              <div style={{ fontSize: '32px', marginBottom: '10px' }}>🎉</div>
              <div style={{ fontWeight: '600', color: '#fff', marginBottom: '6px' }}>VPS Compression Queue is Empty!</div>
              <div style={{ fontSize: '13px', color: 'var(--text3)' }}>All queued videos have finished. Click &quot;🗜 Squeeze&quot; or &quot;🚀 Queue Top 10 Largest&quot; anytime.</div>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)' }}>
                  <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>POSITION</th>
                  <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>VIDEO / FILE NAME</th>
                  <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>QUEUED AT (EAT)</th>
                  <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>STATUS &amp; LIVE SPEED</th>
                  <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px', textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {activeQueueJobs.map((qJob, index) => {
                  const isProc = qJob.status === 'processing';
                  const cleanKey = (qJob.video_key || '').replace(/^URL\|[^|]+\|/, '');
                  const sourceLink = qJob.video_key?.startsWith('URL|') ? qJob.video_key.split('|')[1] : null;

                  return (
                    <tr key={qJob.id} style={{
                      borderTop: '1px solid var(--border)',
                      background: isProc ? 'rgba(99,102,241,0.08)' : 'transparent',
                    }}>
                      <td style={{ padding: '14px 18px', color: isProc ? '#818cf8' : 'var(--text3)', fontWeight: '700', fontSize: '13px' }}>
                        {isProc ? '⚡ ACTIVE' : `#${index + 1}`}
                      </td>
                      <td style={{ padding: '14px 18px', fontWeight: '500', maxWidth: '320px', wordBreak: 'break-all' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span>🎥</span>
                          <div>
                            <div style={{ color: '#fff' }}>{cleanKey}</div>
                            {sourceLink && (
                              <a href={sourceLink} target="_blank" rel="noreferrer" style={{ fontSize: '11px', color: 'var(--acc)', textDecoration: 'underline' }}>
                                Direct Source Link ↗
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', color: 'var(--text2)', fontSize: '12px', whiteSpace: 'nowrap' }}>
                        {qJob.created_at ? new Date(qJob.created_at).toLocaleString('en-UG', {
                          timeZone: 'Africa/Kampala',
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true
                        }) + ' EAT' : '—'}
                      </td>
                      <td style={{ padding: '14px 18px', minWidth: '220px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <StatusBadge status={qJob.status} progress={qJob.progress} liveStatus={liveStatus} jobId={qJob.id} />
                          <ProgressBar job={qJob} workerOnline={workerOnline} liveStatus={liveStatus} />
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          onClick={() => handleCancel(qJob.id)}
                          style={{
                            padding: '6px 14px', background: 'rgba(229,9,20,0.15)', border: '1px solid #e50914',
                            color: '#fff', borderRadius: '5px', fontSize: '12px', cursor: 'pointer', fontWeight: '600'
                          }}
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : videos.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text2)' }}>
            No video files found in {currentProvider.toUpperCase()} bucket ({bucketName}).
          </div>
        ) : filteredVideos.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text2)' }}>
            No videos match this filter. <button onClick={() => { setSearch(''); setFilterTab('all'); }} style={{ background: 'none', border: 'none', color: 'var(--acc)', cursor: 'pointer', textDecoration: 'underline' }}>Show all</button>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.05)' }}>
                <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>FILE NAME</th>
                <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px', cursor: 'pointer' }} onClick={() => setSortBy(sortBy === 'largest' ? 'smallest' : 'largest')}>SIZE {sortBy === 'largest' ? '▼' : sortBy === 'smallest' ? '▲' : ''}</th>
                <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>SAVINGS</th>
                <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px' }}>STATUS &amp; LIVE PROGRESS</th>
                <th style={{ padding: '14px 18px', color: 'var(--text3)', fontWeight: '600', fontSize: '12px', textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {visibleVideos.map((video) => {
                const job = jobs[video.key];
                const isProcessing = job?.status === 'processing';
                const isPending = job?.status === 'pending';
                const isDone = isVideoCompressed(video);
                const isTaggedName = (video.key || '').toLowerCase().includes('_compressed') || (video.key || '').toLowerCase().includes('.compressed') || (video.key || '').toLowerCase().includes('-compressed');

                return (
                  <tr key={video.key} style={{
                    borderTop: '1px solid var(--border)',
                    background: isProcessing ? 'rgba(99,102,241,0.05)' : 'transparent',
                    transition: 'background 0.3s'
                  }}>
                    <td style={{ padding: '14px 18px', fontWeight: '500', wordBreak: 'break-all', maxWidth: '300px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>🎥</span>
                        <span>{video.key}</span>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--text2)', whiteSpace: 'nowrap' }}>
                      {formatBytes(video.size)}
                    </td>
                    <td style={{ padding: '14px 18px', whiteSpace: 'nowrap' }}>
                      {job?.status === 'completed' && job?.original_size && job?.compressed_size ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ color: 'var(--text3)', fontSize: '11px', textDecoration: 'line-through' }}>{formatBytes(job.original_size)}</span>
                          <span style={{ color: '#46b450', fontSize: '12px', fontWeight: '700' }}>
                            ↓ {formatBytes(job.compressed_size)}
                          </span>
                          <span style={{ fontSize: '11px', fontWeight: '800', color: '#46b450' }}>
                            {Math.round((1 - job.compressed_size / job.original_size) * 100)}% saved
                          </span>
                        </div>
                      ) : isDone ? (
                        <span style={{ color: '#46b450', fontSize: '12px', fontWeight: '600' }}>✓ Optimized</span>
                      ) : (
                        <span style={{ color: 'var(--text3)', fontSize: '12px' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      {job ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <StatusBadge status={job.status} progress={job.progress} isTaggedName={isTaggedName} liveStatus={liveStatus} jobId={job.id} />
                          <ProgressBar job={job} workerOnline={workerOnline} liveStatus={liveStatus} />
                        </div>
                      ) : (
                        <StatusBadge status={isDone ? 'completed' : null} progress={null} isTaggedName={isTaggedName} />
                      )}
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button
                          onClick={() => setPreviewUrl(video.url)}
                          style={{
                            padding: '6px 12px',
                            background: 'rgba(255,255,255,0.06)',
                            border: '1px solid rgba(255,255,255,0.15)',
                            color: '#fff',
                            borderRadius: '5px',
                            fontSize: '12px',
                            cursor: 'pointer',
                          }}
                        >
                          👁 Preview
                        </button>

                        {isPending || isProcessing ? (
                          <button
                            onClick={() => handleCancel(job.id)}
                            style={{
                              padding: '6px 12px',
                              background: 'rgba(229,9,20,0.15)',
                              border: '1px solid #e50914',
                              color: '#fff',
                              borderRadius: '5px',
                              fontSize: '12px',
                              cursor: 'pointer',
                            }}
                          >
                            Cancel
                          </button>
                        ) : (
                          <>
                            {(job?.status === 'failed' || job?.status === 'cancelled') && (
                              <button
                                onClick={() => handleRetry(job.id)}
                                style={{
                                  padding: '6px 12px',
                                  background: 'rgba(245,158,11,0.15)',
                                  border: '1px solid #f59e0b',
                                  color: '#fbbf24',
                                  borderRadius: '5px',
                                  fontSize: '12px',
                                  fontWeight: '600',
                                  cursor: 'pointer',
                                }}
                              >
                                🔄 Retry
                              </button>
                            )}
                            <button
                              onClick={() => handleCompress(video.key)}
                              disabled={loadingKey === video.key}
                              style={{
                                padding: '6px 14px',
                                background: isDone ? 'rgba(70,180,80,0.15)' : 'var(--acc)',
                                border: isDone ? '1px solid #46b450' : 'none',
                                color: '#fff',
                                borderRadius: '5px',
                                fontSize: '12px',
                                fontWeight: '600',
                                cursor: loadingKey === video.key ? 'not-allowed' : 'pointer',
                                opacity: loadingKey === video.key ? 0.6 : 1,
                              }}
                            >
                              {loadingKey === video.key ? 'Queueing...' : isDone ? 'Re-compress' : '🗜 Squeeze'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {filteredVideos.length > visibleCount && (
          <div style={{ padding: '20px', textAlign: 'center', borderTop: '1px solid var(--border)' }}>
            <button
              onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
              style={{
                padding: '10px 24px', background: 'var(--bg3)', border: '1px solid var(--border)',
                color: '#fff', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: '600'
              }}
            >
              Load more ({filteredVideos.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>

      {/* Video Preview Modal */}
      {previewUrl && (
        <div
          onClick={() => setPreviewUrl(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: '#111',
              padding: '20px',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              boxShadow: '0 20px 60px rgba(0,0,0,0.8)',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h4 style={{ margin: 0, fontSize: '16px', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Video Preview
              </h4>
              <button
                onClick={() => setPreviewUrl(null)}
                style={{ background: 'none', border: 'none', color: '#fff', fontSize: '20px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <video
              src={previewUrl}
              controls
              autoPlay
              style={{ width: '100%', maxHeight: '480px', borderRadius: '8px', background: '#000' }}
            />
            <div style={{ marginTop: '12px', fontSize: '12px', color: 'var(--text2)', wordBreak: 'break-all' }}>
              <strong>URL:</strong> <a href={previewUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--acc)' }}>{previewUrl}</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
