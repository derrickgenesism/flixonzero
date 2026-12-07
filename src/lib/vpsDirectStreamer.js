import { createAdminClient } from '@/utils/supabase/admin';
import { getStorageClient, getStoragePublicUrl } from '@/utils/storage';
import { Upload } from '@aws-sdk/lib-storage';
import { Readable } from 'stream';

const SETTINGS_KEY = 'vps_direct_stream_jobs';
const MAX_CONCURRENT_STREAMS = 3;
const MAX_STORED_JOBS = 40;

function getStore() {
  if (!globalThis.__flixonVpsStreamer) {
    globalThis.__flixonVpsStreamer = {
      jobs: new Map(), // id -> job object
      controllers: new Map(), // id -> { abortController, upload }
      hydrated: false,
      hydratingPromise: null,
      persistTimer: null,
      lastPersistAt: 0,
    };
  }
  return globalThis.__flixonVpsStreamer;
}

function sanitizeFilename(rawName) {
  let clean = (rawName || '').trim();
  try {
    clean = decodeURIComponent(clean);
  } catch (_) {}
  clean = clean.split('/').pop().split('\\').pop().split('?')[0] || '';
  clean = clean.replace(/\s+/g, '-');
  if (!clean || !clean.includes('.')) {
    clean = `video_${Date.now()}.mp4`;
  }
  return clean;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

async function persistJobs(force = false) {
  const store = getStore();
  const now = Date.now();
  if (!force && now - store.lastPersistAt < 6000) {
    return;
  }
  store.lastPersistAt = now;

  try {
    const admin = createAdminClient();
    const list = Array.from(store.jobs.values())
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
      .slice(0, MAX_STORED_JOBS);

    await admin.from('admin_settings').upsert(
      {
        setting_key: SETTINGS_KEY,
        setting_value: JSON.stringify(list),
      },
      { onConflict: 'setting_key' }
    );
  } catch (err) {
    console.warn('[VPS Streamer] Persist warning:', err?.message || err);
  }
}

export async function ensureHydrated() {
  const store = getStore();
  if (store.hydrated) return;
  if (store.hydratingPromise) return store.hydratingPromise;

  store.hydratingPromise = (async () => {
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from('admin_settings')
        .select('setting_value')
        .eq('setting_key', SETTINGS_KEY)
        .maybeSingle();

      if (data?.setting_value) {
        const parsed = JSON.parse(data.setting_value);
        if (Array.isArray(parsed)) {
          let dirty = false;
          for (const item of parsed) {
            if (!item?.id) continue;
            if (!store.jobs.has(item.id)) {
              // Any job marked active before server restart is no longer running in RAM
              if (item.status === 'streaming' || item.status === 'queued') {
                item.status = 'error';
                item.statusMsg = 'Server restarted during stream';
                item.error = 'Server restarted while this stream was running — click Retry or queue again.';
                item.speedText = '';
                item.etaText = '';
                dirty = true;
              }
              store.jobs.set(item.id, item);
            }
          }
          if (dirty) {
            persistJobs(true).catch(() => {});
          }
        }
      }
    } catch (err) {
      console.warn('[VPS Streamer] Hydrate warning:', err?.message || err);
    } finally {
      store.hydrated = true;
      store.hydratingPromise = null;
    }
  })();

  return store.hydratingPromise;
}

async function autoPublishMovie(job) {
  if (!job.autoPublish || !job.tmdb || !job.publicUrl) return;
  const store = getStore();
  const current = store.jobs.get(job.id);
  if (!current) return;

  current.publishing = true;
  await persistJobs(true);

  try {
    const admin = createAdminClient();
    const tmdbData = job.tmdb;
    const nonVjCategories = (tmdbData.categories || ['Action', 'Drama']).filter(
      (c) => !c || !c.toLowerCase().startsWith('vj ')
    );
    const finalCategories = [...nonVjCategories, ...(job.vjs || [])];

    let publicationDate = new Date().toISOString();
    if (tmdbData?.release_date) {
      try {
        publicationDate = new Date(tmdbData.release_date).toISOString();
      } catch (_) {}
    }

    const { data, error } = await admin
      .from('movies')
      .insert({
        id: Date.now(),
        title: tmdbData.title,
        description: tmdbData.description || 'Stream high-definition movies on FlixOn.',
        type: 'video',
        thumbnail_url: tmdbData.thumbnail_url || '',
        video_url: job.publicUrl,
        categories: finalCategories.length > 0 ? finalCategories : ['Action', 'Drama'],
        release_year: tmdbData.release_year || '',
        actors: tmdbData.actors || '',
        created_at: publicationDate,
      })
      .select()
      .single();

    if (error) throw error;

    current.publishing = false;
    current.published = true;
    current.publishedMovieId = data?.id || null;
    current.statusMsg = `Streamed to ${job.provider.toUpperCase()} & published live!`;
  } catch (err) {
    console.error(`[VPS Streamer] Auto-publish failed for job ${job.id}:`, err);
    current.publishing = false;
    current.publishError = err?.message || 'Auto-publish failed';
  }

  await persistJobs(true);
}

function scheduleQueuePump() {
  const store = getStore();
  const activeCount = Array.from(store.jobs.values()).filter(
    (j) => j.status === 'streaming'
  ).length;

  if (activeCount >= MAX_CONCURRENT_STREAMS) return;

  const availableSlots = MAX_CONCURRENT_STREAMS - activeCount;
  const queuedJobs = Array.from(store.jobs.values())
    .filter((j) => j.status === 'queued')
    .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0))
    .slice(0, availableSlots);

  for (const job of queuedJobs) {
    runStreamWorker(job.id).catch((err) => {
      console.error(`[VPS Streamer] Uncaught worker error for ${job.id}:`, err);
    });
  }
}

async function runStreamWorker(jobId) {
  const store = getStore();
  const job = store.jobs.get(jobId);
  if (!job || job.status === 'cancelled') return;

  const abortController = new AbortController();
  let uploadInstance = null;
  store.controllers.set(jobId, { abortController, upload: null });

  job.status = 'streaming';
  job.statusMsg = 'VPS connecting to source URL...';
  job.error = null;
  job.startedAtMs = Date.now();
  await persistJobs(true);

  try {
    const { client: s3, config } = await getStorageClient(job.provider || 'b2');

    const urlToFetch = job.source.startsWith('http') ? job.source : `https://${job.source}`;
    const response = await fetch(urlToFetch, {
      signal: abortController.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: '*/*',
        Referer: 'https://google.com/',
      },
    });

    if (!response.ok) {
      throw new Error(`Source server returned HTTP ${response.status} (${response.statusText})`);
    }
    if (!response.body) {
      throw new Error('No readable video stream returned from source URL');
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html') || contentType.includes('application/json')) {
      throw new Error(
        `Source URL returned "${contentType}" instead of a video file. Make sure the link is a direct .mp4/.mkv download link.`
      );
    }

    const totalBytes = Number(response.headers.get('content-length')) || 0;
    job.totalBytes = totalBytes;
    job.statusMsg = `VPS streaming direct to ${config.provider === 'b2' ? 'Backblaze B2' : 'Cloudflare R2'} (${config.bucketName})...`;
    await persistJobs(true);

    const nodeStream = Readable.fromWeb(response.body);

    uploadInstance = new Upload({
      client: s3,
      queueSize: 8, // 8 parallel multipart streams straight from VPS RAM
      partSize: 16 * 1024 * 1024, // 16 MB parts
      leavePartsOnError: false,
      params: {
        Bucket: config.bucketName,
        Key: job.filename,
        Body: nodeStream,
        ContentType: contentType.startsWith('video/') ? contentType : 'video/mp4',
      },
    });

    const controllerEntry = store.controllers.get(jobId);
    if (controllerEntry) {
      controllerEntry.upload = uploadInstance;
    }

    let lastSpeedTime = Date.now();
    let lastSpeedBytes = 0;
    let smoothedBps = 0;

    uploadInstance.on('httpUploadProgress', (progress) => {
      if (job.status === 'cancelled') return;

      const loaded = Number(progress.loaded) || 0;
      const knownTotal = Number(progress.total) || totalBytes;
      job.loadedBytes = loaded;
      if (knownTotal > 0) {
        job.totalBytes = knownTotal;
        job.progress = Math.min(99, Math.round((loaded / knownTotal) * 100));
      }

      const now = Date.now();
      const elapsedSec = (now - lastSpeedTime) / 1000;
      if (elapsedSec >= 0.75) {
        const deltaBytes = Math.max(0, loaded - lastSpeedBytes);
        const instantBps = deltaBytes / elapsedSec;
        smoothedBps = smoothedBps === 0 ? instantBps : smoothedBps * 0.65 + instantBps * 0.35;
        lastSpeedTime = now;
        lastSpeedBytes = loaded;

        const mbPerSec = smoothedBps / (1024 * 1024);
        job.speedMbps = Number(mbPerSec.toFixed(1));
        job.speedText = `${mbPerSec.toFixed(1)} MB/s`;

        if (knownTotal > 0 && smoothedBps > 1024) {
          const remainingSec = Math.max(1, Math.round((knownTotal - loaded) / smoothedBps));
          job.etaText =
            remainingSec >= 60
              ? `${Math.floor(remainingSec / 60)}m ${remainingSec % 60}s left`
              : `${remainingSec}s left`;
        }

        job.statusMsg =
          knownTotal > 0
            ? `VPS streaming ${formatBytes(loaded)} / ${formatBytes(knownTotal)} (${job.speedText})`
            : `VPS streaming ${formatBytes(loaded)} (${job.speedText})`;

        persistJobs(false).catch(() => {});
      }
    });

    await uploadInstance.done();

    if (job.status === 'cancelled') return;

    const finalUrl = getStoragePublicUrl(job.filename, config.provider);
    job.status = 'completed';
    job.progress = 100;
    job.publicUrl = finalUrl;
    job.etaText = '';
    job.completedAtMs = Date.now();
    job.statusMsg = `Streamed directly to ${config.provider === 'b2' ? 'Backblaze B2' : 'Cloudflare R2'} (${formatBytes(job.loadedBytes || job.totalBytes)})`;
    await persistJobs(true);

    if (job.autoPublish && job.tmdb) {
      await autoPublishMovie(job);
    }
  } catch (err) {
    if (job.status === 'cancelled' || err?.name === 'AbortError') {
      job.status = 'cancelled';
      job.statusMsg = 'Cancelled by admin';
      job.etaText = '';
    } else {
      console.error(`[VPS Streamer] Error in job ${jobId}:`, err);
      job.status = 'error';
      job.error = err?.message || 'VPS streaming failed';
      job.statusMsg = 'Streaming failed';
      job.etaText = '';
    }
    await persistJobs(true);
  } finally {
    store.controllers.delete(jobId);
    scheduleQueuePump();
  }
}

export async function queueVpsStreamJob({
  url,
  fileName = '',
  provider = 'b2',
  tmdb = null,
  vjs = [],
  autoPublish = false,
  origin = 'upload',
}) {
  await ensureHydrated();
  const store = getStore();

  const rawUrl = (url || '').trim();
  if (!rawUrl) throw new Error('Missing video URL');

  const cleanFilename = sanitizeFilename(
    fileName || rawUrl.split('/').pop().split('?')[0] || `video_${Date.now()}.mp4`
  );

  const jobId = `vps_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const job = {
    id: jobId,
    type: 'url',
    origin,
    source: rawUrl,
    filename: cleanFilename,
    provider: provider || 'b2',
    progress: 0,
    loadedBytes: 0,
    totalBytes: 0,
    speedMbps: 0,
    speedText: '',
    etaText: '',
    status: 'queued', // queued | streaming | completed | error | cancelled
    statusMsg: 'Queued on VPS — starting momentarily...',
    error: null,
    publicUrl: null,
    tmdb: tmdb || null,
    vjs: Array.isArray(vjs) ? vjs : [],
    autoPublish: Boolean(autoPublish),
    published: false,
    publishing: false,
    publishError: null,
    publishedMovieId: null,
    createdAtMs: Date.now(),
    startedAtMs: null,
    completedAtMs: null,
  };

  store.jobs.set(jobId, job);
  await persistJobs(true);
  scheduleQueuePump();

  return store.jobs.get(jobId);
}

export async function cancelVpsStreamJob(jobId) {
  await ensureHydrated();
  const store = getStore();
  const job = store.jobs.get(jobId);
  if (!job) return null;

  job.status = 'cancelled';
  job.statusMsg = 'Cancelled by admin';
  job.etaText = '';

  const entry = store.controllers.get(jobId);
  if (entry) {
    try {
      entry.abortController?.abort();
    } catch (_) {}
    try {
      await entry.upload?.abort();
    } catch (_) {}
    store.controllers.delete(jobId);
  }

  await persistJobs(true);
  scheduleQueuePump();
  return job;
}

export async function removeVpsStreamJob(jobId) {
  await ensureHydrated();
  const store = getStore();
  const job = store.jobs.get(jobId);
  if (job && (job.status === 'streaming' || job.status === 'queued')) {
    await cancelVpsStreamJob(jobId);
  }
  store.jobs.delete(jobId);
  await persistJobs(true);
}

export async function clearFinishedVpsStreamJobs(origin = null) {
  await ensureHydrated();
  const store = getStore();
  for (const [id, job] of store.jobs.entries()) {
    const matchesOrigin = !origin || job.origin === origin;
    if (matchesOrigin && job.status !== 'streaming' && job.status !== 'queued') {
      store.jobs.delete(id);
    }
  }
  await persistJobs(true);
}

export async function listVpsStreamJobs(origin = null) {
  await ensureHydrated();
  const store = getStore();
  return Array.from(store.jobs.values())
    .filter((j) => !origin || j.origin === origin)
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

export async function retryVpsStreamJob(jobId) {
  await ensureHydrated();
  const store = getStore();
  const old = store.jobs.get(jobId);
  if (!old) return null;

  return queueVpsStreamJob({
    url: old.source,
    fileName: old.filename,
    provider: old.provider,
    tmdb: old.tmdb,
    vjs: old.vjs,
    autoPublish: old.autoPublish,
    origin: old.origin || 'upload',
  });
}
