import { createAdminClient } from '@/utils/supabase/admin';
import { getCompressionPreset, DEFAULT_COMPRESSION_PRESET } from '@/lib/compressionPresets';

const JOB_META_KEY = 'compressor_job_meta';
const DEFAULT_PRESET_KEY = 'compressor_default_preset';
const LIVE_STATUS_KEY = 'compressor_live_status';
const WORKER_PING_KEY = 'compressor_worker_last_ping';

export async function readCompressionSettings(adminClient = createAdminClient()) {
  const { data: rows } = await adminClient
    .from('admin_settings')
    .select('setting_key, setting_value')
    .in('setting_key', [JOB_META_KEY, DEFAULT_PRESET_KEY, LIVE_STATUS_KEY, WORKER_PING_KEY]);

  const find = (k) => rows?.find(r => r.setting_key === k)?.setting_value || '';

  let jobMeta = {};
  try {
    if (find(JOB_META_KEY)) jobMeta = JSON.parse(find(JOB_META_KEY)) || {};
  } catch (_) {}

  let liveStatus = null;
  try {
    if (find(LIVE_STATUS_KEY)) liveStatus = JSON.parse(find(LIVE_STATUS_KEY));
  } catch (_) {}

  const lastPingRaw = find(WORKER_PING_KEY);
  const lastPing = lastPingRaw ? Number(lastPingRaw) : null;
  const workerOnline = Boolean(lastPing && (Date.now() - lastPing) < 30000);
  const defaultPreset = getCompressionPreset(find(DEFAULT_PRESET_KEY) || DEFAULT_COMPRESSION_PRESET).id;

  return { jobMeta, liveStatus, lastPing, workerOnline, defaultPreset };
}

export async function saveDefaultCompressionPreset(presetId, adminClient = createAdminClient()) {
  const preset = getCompressionPreset(presetId);
  await adminClient.from('admin_settings').upsert(
    { setting_key: DEFAULT_PRESET_KEY, setting_value: preset.id },
    { onConflict: 'setting_key' }
  );
  return preset.id;
}

async function saveJobMetaEntry(jobId, entry, adminClient) {
  const { jobMeta } = await readCompressionSettings(adminClient);
  // Keep latest 300 entries to prevent unbounded growth
  const pruned = {};
  const keys = Object.keys(jobMeta).slice(-299);
  for (const k of keys) pruned[k] = jobMeta[k];
  pruned[jobId] = entry;

  await adminClient.from('admin_settings').upsert(
    { setting_key: JOB_META_KEY, setting_value: JSON.stringify(pruned) },
    { onConflict: 'setting_key' }
  );
}

/**
 * Enqueues a single compression job (atomic DB record only; handled 24/7 by PM2 flixon-compressor).
 */
export async function enqueueCompressionJob({
  videoKey = '',
  sourceUrl = null,
  provider = 'b2',
  presetId = null,
}) {
  let targetKey = (videoKey || '').trim();
  if (sourceUrl && sourceUrl.trim()) {
    const cleanUrl = sourceUrl.trim();
    const fileName = targetKey || cleanUrl.split('/').pop().split('?')[0] || `video_${Date.now()}.mp4`;
    targetKey = `URL|${cleanUrl}|${fileName}`;
  }

  if (!targetKey) {
    throw new Error('Video key or source URL is required');
  }

  const adminClient = createAdminClient();
  const { defaultPreset } = await readCompressionSettings(adminClient);
  const resolvedPreset = getCompressionPreset(presetId || defaultPreset).id;

  const { data: existing } = await adminClient
    .from('compression_jobs')
    .select('id, status')
    .eq('video_key', targetKey)
    .in('status', ['pending', 'processing'])
    .maybeSingle();

  if (existing) {
    return {
      success: true,
      jobId: existing.id,
      alreadyActive: true,
      message: 'A compression job is already queued or running for this video.',
    };
  }

  const { data: newJob, error: insertError } = await adminClient
    .from('compression_jobs')
    .insert({
      video_key: targetKey,
      status: 'pending',
      progress: 0,
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (insertError) {
    throw new Error(insertError.message);
  }

  await saveJobMetaEntry(
    newJob.id,
    { provider: (provider || 'b2').toLowerCase(), preset: resolvedPreset },
    adminClient
  );

  return {
    success: true,
    job: newJob,
    preset: resolvedPreset,
    message: 'Video queued for 24/7 VPS Squeeze compression.',
  };
}
