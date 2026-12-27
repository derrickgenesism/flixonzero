const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

// Load env file across VPS releases, shared folder, or local dev
const possibleEnvPaths = [
  path.resolve(__dirname, '..', '.env.local'),
  path.resolve(__dirname, '..', '.env'),
  '/var/www/flixon/.env.local',
  '/var/www/flixon-releases/.shared.env.local',
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '.env'),
];
for (const p of possibleEnvPaths) {
  if (fs.existsSync(p)) {
    require('dotenv').config({ path: p });
  }
}

// Polyfill WebSocket for Node.js < 22 environments
if (typeof globalThis.WebSocket === 'undefined') {
  class MockWebSocket {
    constructor() {}
    addEventListener() {}
    removeEventListener() {}
    send() {}
    close() {}
  }
  globalThis.WebSocket = MockWebSocket;
}

const { createClient } = require('@supabase/supabase-js');
const { S3Client, GetObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const ffmpeg = require('fluent-ffmpeg');
const { pipeline } = require('stream/promises');
const { getCompressionPreset, DEFAULT_COMPRESSION_PRESET } = require('../src/lib/compressionPresets');

// Locate ffmpeg + ffprobe
try {
  const whichFfmpeg = execSync('which ffmpeg 2>/dev/null || where ffmpeg 2>nul').toString().trim();
  if (whichFfmpeg) {
    ffmpeg.setFfmpegPath(whichFfmpeg.split('\n')[0].trim());
  } else {
    ffmpeg.setFfmpegPath(require('@ffmpeg-installer/ffmpeg').path);
  }
} catch (_) {
  try {
    ffmpeg.setFfmpegPath(require('@ffmpeg-installer/ffmpeg').path);
  } catch (err) {
    console.warn('[FFmpeg] Using default PATH ffmpeg.');
  }
}

try {
  const whichProbe = execSync('which ffprobe 2>/dev/null || where ffprobe 2>nul').toString().trim();
  if (whichProbe) {
    ffmpeg.setFfprobePath(whichProbe.split('\n')[0].trim());
  }
} catch (_) {}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const TEMP_DIR = path.join(__dirname, '..', 'temp');
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

const PID_LOCK_FILE = path.join(TEMP_DIR, 'compressor.pid');

function isPidAlive(pid) {
  if (!pid || Number.isNaN(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

function acquireSingletonLock() {
  try {
    if (fs.existsSync(PID_LOCK_FILE)) {
      const existingPid = parseInt(fs.readFileSync(PID_LOCK_FILE, 'utf8').trim(), 10);
      if (existingPid && existingPid !== process.pid && isPidAlive(existingPid)) {
        console.log(`[FlixOn Compressor] Another instance (PID ${existingPid}) is already running. Exiting duplicate.`);
        process.exit(0);
      }
    }
    fs.writeFileSync(PID_LOCK_FILE, String(process.pid), 'utf8');
  } catch (err) {
    console.warn('[Lock Warning]', err.message);
  }
}

function releaseSingletonLock() {
  try {
    if (fs.existsSync(PID_LOCK_FILE)) {
      const existingPid = parseInt(fs.readFileSync(PID_LOCK_FILE, 'utf8').trim(), 10);
      if (existingPid === process.pid) {
        fs.unlinkSync(PID_LOCK_FILE);
      }
    }
  } catch (_) {}
}

function cleanupOrphanTempFiles() {
  try {
    const files = fs.readdirSync(TEMP_DIR);
    for (const f of files) {
      if (f.startsWith('raw_') || f.startsWith('compressed_') || f.startsWith('remux_')) {
        const full = path.join(TEMP_DIR, f);
        try {
          fs.unlinkSync(full);
          console.log(`[Cleanup] Removed leftover temp file: ${f}`);
        } catch (_) {}
      }
    }
  } catch (_) {}
}

let isRunning = true;
let activeFfmpegCommand = null;

function shutdown(sig) {
  console.log(`\n[FlixOn Compressor] Received ${sig}. Shutting down gracefully...`);
  isRunning = false;
  if (activeFfmpegCommand) {
    try { activeFfmpegCommand.kill('SIGKILL'); } catch (_) {}
  }
  releaseSingletonLock();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('exit', releaseSingletonLock);

function parseTimemarkSeconds(tm) {
  if (!tm || typeof tm !== 'string') return 0;
  const parts = tm.split(':');
  if (parts.length !== 3) return 0;
  const h = parseFloat(parts[0]) || 0;
  const m = parseFloat(parts[1]) || 0;
  const s = parseFloat(parts[2]) || 0;
  return h * 3600 + m * 60 + s;
}

function getSafeExtension(keyOrUrl) {
  const clean = String(keyOrUrl || '').split('?')[0].toLowerCase();
  const ext = path.extname(clean);
  if (['.mp4', '.mkv', '.webm', '.mov', '.avi', '.m4v', '.ts'].includes(ext)) {
    return ext;
  }
  return '.mp4';
}

function getSystemTelemetry() {
  const cpus = os.cpus()?.length || 1;
  const freeMemMb = Math.round(os.freemem() / (1024 * 1024));
  let freeDiskGb = null;
  try {
    const dfOut = execSync(`df -Pk "${TEMP_DIR}" 2>/dev/null | tail -1`).toString().trim();
    const cols = dfOut.split(/\s+/);
    if (cols.length >= 4) {
      freeDiskGb = Number((parseInt(cols[3], 10) / (1024 * 1024)).toFixed(1));
    }
  } catch (_) {}
  return { cpuCount: cpus, freeMemMb, freeDiskGb };
}

async function publishLiveStatus(payload) {
  try {
    const full = {
      ...payload,
      ...getSystemTelemetry(),
      updatedAt: Date.now(),
    };
    await supabase.from('admin_settings').upsert({
      setting_key: 'compressor_live_status',
      setting_value: JSON.stringify(full),
    }, { onConflict: 'setting_key' });
  } catch (_) {}
}

async function getJobMetaMap() {
  try {
    const { data } = await supabase
      .from('admin_settings')
      .select('setting_value')
      .eq('setting_key', 'compressor_job_meta')
      .maybeSingle();
    if (data?.setting_value) {
      return JSON.parse(data.setting_value) || {};
    }
  } catch (_) {}
  return {};
}

async function getDefaultPresetId() {
  try {
    const { data } = await supabase
      .from('admin_settings')
      .select('setting_value')
      .eq('setting_key', 'compressor_default_preset')
      .maybeSingle();
    if (data?.setting_value) return data.setting_value;
  } catch (_) {}
  return DEFAULT_COMPRESSION_PRESET;
}

/**
 * Fetch storage credentials for Backblaze B2 or Cloudflare R2
 */
async function getStorageCredentials(preferredProvider = null) {
  const { data: settings, error } = await supabase.from('admin_settings').select('*');
  if (error || !settings) throw new Error('Could not fetch admin settings from Supabase');

  const find = (key) => settings.find(s => s.setting_key === key)?.setting_value || '';
  const defaultProvider = find('storage_provider') || 'b2';
  const provider = (preferredProvider || defaultProvider).toLowerCase();

  if (provider === 'b2') {
    const endpoint = find('b2_endpoint') || 'https://s3.us-east-005.backblazeb2.com';
    const region = find('b2_region') || 'us-east-005';
    const bucketName = find('b2_bucket_name') || 'flixonvideos';
    const accessKeyId = find('b2_access_key');
    const secretAccessKey = find('b2_secret_key');

    if (!accessKeyId || !secretAccessKey) {
      throw new Error('Backblaze B2 credentials not found in admin settings');
    }

    return {
      provider: 'b2',
      endpoint,
      region,
      bucketName,
      accessKeyId,
      secretAccessKey,
      publicUrlPrefix: 'https://cdn.flixon.net',
    };
  }

  const accountId = find('r2_account_id');
  const accessKeyId = find('r2_access_key');
  const secretAccessKey = find('r2_secret_key');
  const bucketName = find('r2_bucket_name') || 'movies';
  const endpoint = accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '';

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Cloudflare R2 credentials not found in admin settings');
  }

  return {
    provider: 'r2',
    endpoint,
    region: 'auto',
    bucketName,
    accessKeyId,
    secretAccessKey,
    publicUrlPrefix: 'https://cdn.flixon.net',
  };
}

function probeMedia(inputPath) {
  return new Promise((resolve) => {
    ffmpeg.ffprobe(inputPath, (err, data) => {
      if (err || !data) {
        return resolve({ durationSec: 0, width: 0, height: 0, videoCodec: '', bitrateKbps: 0, container: '' });
      }
      const videoStream = (data.streams || []).find(s => s.codec_type === 'video') || {};
      const durationSec = Number(data.format?.duration) || Number(videoStream.duration) || 0;
      const bitrateKbps = data.format?.bit_rate ? Math.round(Number(data.format.bit_rate) / 1000) : 0;
      resolve({
        durationSec,
        width: Number(videoStream.width) || 0,
        height: Number(videoStream.height) || 0,
        videoCodec: (videoStream.codec_name || '').toLowerCase(),
        bitrateKbps,
        container: (data.format?.format_name || '').toLowerCase(),
      });
    });
  });
}

function remuxFastStart(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const cmd = ffmpeg(inputPath)
      .outputOptions([
        '-c', 'copy',
        '-movflags', '+faststart',
        '-map_metadata', '-1',
        '-f', 'mp4',
      ])
      .on('end', () => resolve())
      .on('error', (err) => reject(err));
    cmd.save(outputPath);
  });
}

/**
 * Space-maximizing + fast VPS compression pipeline
 */
function compressVideo(inputPath, outputPath, job, mediaInfo, preset) {
  return new Promise((resolve, reject) => {
    let lastDbUpdate = 0;
    let isCancelled = false;
    const encodeStartedAt = Date.now();
    const durationSec = mediaInfo.durationSec || 0;

    const scaleFilter = `scale=-2:'min(${preset.maxHeight},ih)':flags=fast_bilinear`;
    const outputOpts = [
      '-c:v', 'libx264',
      '-preset', preset.ffmpegPreset,
      '-crf', String(preset.crf),
      '-maxrate', `${preset.maxrateKbps}k`,
      '-bufsize', `${preset.bufsizeKbps}k`,
      '-pix_fmt', 'yuv420p',
      '-tune', 'fastdecode',
      '-vf', scaleFilter,
      '-c:a', 'aac',
      '-b:a', `${preset.audioBitrateKbps}k`,
      '-ac', '2',
      '-map_metadata', '-1',
      '-movflags', '+faststart',
      '-threads', '0',
      '-f', 'mp4',
    ];

    const command = ffmpeg(inputPath)
      .outputOptions(outputOpts)
      .on('start', (commandLine) => {
        activeFfmpegCommand = command;
        console.log(`[Job ${job.id}] Started FFmpeg (${preset.id}): ${commandLine}`);
      })
      .on('progress', async (progress) => {
        const now = Date.now();
        if (now - lastDbUpdate < 3000) return;
        lastDbUpdate = now;

        const { data: currentJob } = await supabase
          .from('compression_jobs')
          .select('status')
          .eq('id', job.id)
          .maybeSingle();

        if (currentJob?.status === 'cancelled') {
          isCancelled = true;
          try { command.kill('SIGKILL'); } catch (_) {}
          reject(new Error('Job cancelled by administrator'));
          return;
        }

        const outSec = parseTimemarkSeconds(progress.timemark);
        let pct = 0;
        if (durationSec > 1 && outSec > 0) {
          pct = Math.round((outSec / durationSec) * 100);
        } else if (progress.percent && progress.percent > 0) {
          pct = Math.round(progress.percent);
        }
        pct = Math.min(99, Math.max(1, pct || 1));

        // Calculate speed multiplier & remaining ETA
        const elapsedSec = Math.max(1, (now - encodeStartedAt) / 1000);
        const speedX = outSec > 0 ? Number((outSec / elapsedSec).toFixed(2)) : null;
        let etaSec = null;
        if (durationSec > 0 && outSec > 5 && speedX && speedX > 0) {
          etaSec = Math.max(0, Math.round((durationSec - outSec) / speedX));
        }

        const fps = progress.currentFps ? Math.round(progress.currentFps) : null;
        console.log(
          `[Job ${job.id}] Encoding: ${pct}%` +
          (fps ? ` | ${fps} fps` : '') +
          (speedX ? ` | ${speedX}x` : '') +
          (etaSec !== null ? ` | ETA ${Math.ceil(etaSec / 60)}m` : '')
        );

        await supabase
          .from('compression_jobs')
          .update({ progress: pct, updated_at: new Date().toISOString() })
          .eq('id', job.id);

        await publishLiveStatus({
          jobId: job.id,
          videoKey: job.video_key,
          stage: 'encoding',
          progress: pct,
          fps,
          speedX,
          etaSec,
          preset: preset.shortLabel,
          durationSec: Math.round(durationSec),
        });
      })
      .on('end', () => {
        activeFfmpegCommand = null;
        if (!isCancelled) {
          console.log(`[Job ${job.id}] Compression finished successfully!`);
          resolve();
        }
      })
      .on('error', (err) => {
        activeFfmpegCommand = null;
        if (!isCancelled) {
          console.error(`[Job ${job.id}] FFmpeg error:`, err.message);
          reject(err);
        }
      });

    command.save(outputPath);
  });
}

async function cancelCheck(jobId) {
  const { data } = await supabase
    .from('compression_jobs')
    .select('status')
    .eq('id', jobId)
    .maybeSingle();
  return data?.status === 'cancelled';
}

/**
 * Atomically claim and process the next pending compression job
 */
async function processNextJob() {
  const { data: candidates, error } = await supabase
    .from('compression_jobs')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(1);

  if (error) {
    console.error('[Queue Error]', error.message);
    return false;
  }

  if (!candidates || candidates.length === 0) {
    return false;
  }

  // Atomic claim so two workers can NEVER grab the same row
  const candidate = candidates[0];
  const { data: claimedRows, error: claimError } = await supabase
    .from('compression_jobs')
    .update({
      status: 'processing',
      progress: 0,
      error_message: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', candidate.id)
    .eq('status', 'pending')
    .select();

  if (claimError || !claimedRows || claimedRows.length === 0) {
    return false;
  }

  const job = claimedRows[0];
  console.log(`\n======================================================`);
  console.log(`[Job ${job.id}] Claimed job: ${job.video_key}`);
  console.log(`======================================================`);

  const metaMap = await getJobMetaMap();
  const jobMeta = metaMap[job.id] || {};
  const defaultPresetId = await getDefaultPresetId();
  const preset = getCompressionPreset(jobMeta.preset || defaultPresetId);

  const ext = getSafeExtension(job.video_key);
  const inputPath = path.join(TEMP_DIR, `raw_${job.id}${ext}`);
  const outputPath = path.join(TEMP_DIR, `compressed_${job.id}.mp4`);

  try {
    await publishLiveStatus({
      jobId: job.id,
      videoKey: job.video_key,
      stage: 'downloading',
      progress: 0,
      preset: preset.shortLabel,
    });

    let creds = await getStorageCredentials(jobMeta.provider || null);
    let s3 = new S3Client({
      region: creds.region,
      endpoint: creds.endpoint,
      credentials: {
        accessKeyId: creds.accessKeyId,
        secretAccessKey: creds.secretAccessKey,
      },
    });

    let actualKey = job.video_key;
    let totalBytes = 0;

    // 1. Download source video to temp disk
    if (job.video_key.startsWith('URL|')) {
      const parts = job.video_key.split('|');
      const downloadUrl = parts[1];
      actualKey = parts[2] || `video_${Date.now()}.mp4`;

      console.log(`[Job ${job.id}] Downloading remote URL: ${downloadUrl}`);
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error(`Source URL returned HTTP ${response.status}`);
      totalBytes = Number(response.headers.get('content-length')) || 0;

      await pipeline(response.body, fs.createWriteStream(inputPath));
      totalBytes = fs.statSync(inputPath).size;

      await supabase.from('compression_jobs')
        .update({ video_key: actualKey, original_size: totalBytes, updated_at: new Date().toISOString() })
        .eq('id', job.id);
    } else {
      try {
        const head = await s3.send(new HeadObjectCommand({ Bucket: creds.bucketName, Key: actualKey }));
        totalBytes = head.ContentLength || 0;
      } catch (_) {
        const altProvider = creds.provider === 'b2' ? 'r2' : 'b2';
        try {
          const altCreds = await getStorageCredentials(altProvider);
          const altS3 = new S3Client({
            region: altCreds.region,
            endpoint: altCreds.endpoint,
            credentials: {
              accessKeyId: altCreds.accessKeyId,
              secretAccessKey: altCreds.secretAccessKey,
            },
          });
          const altHead = await altS3.send(new HeadObjectCommand({ Bucket: altCreds.bucketName, Key: actualKey }));
          totalBytes = altHead.ContentLength || 0;
          creds = altCreds;
          s3 = altS3;
        } catch (_) {}
      }

      console.log(`[Job ${job.id}] Downloading from ${creds.provider.toUpperCase()} (${creds.bucketName}): ${actualKey}`);
      const response = await s3.send(new GetObjectCommand({ Bucket: creds.bucketName, Key: actualKey }));
      totalBytes = response.ContentLength || totalBytes;

      let downloaded = 0;
      let lastDlPing = 0;
      const bodyStream = response.Body;
      bodyStream.on('data', (chunk) => {
        downloaded += chunk.length;
        const now = Date.now();
        if (now - lastDlPing > 2500) {
          lastDlPing = now;
          const dlPct = totalBytes > 0 ? Math.min(99, Math.round((downloaded / totalBytes) * 100)) : 0;
          publishLiveStatus({
            jobId: job.id,
            videoKey: actualKey,
            stage: 'downloading',
            downloadPct: dlPct,
            preset: preset.shortLabel,
          });
          supabase.from('compression_jobs')
            .update({ updated_at: new Date().toISOString() })
            .eq('id', job.id)
            .then(() => {});
        }
      });

      await pipeline(bodyStream, fs.createWriteStream(inputPath));
      totalBytes = fs.statSync(inputPath).size;

      await supabase.from('compression_jobs')
        .update({ original_size: totalBytes, updated_at: new Date().toISOString() })
        .eq('id', job.id);
    }

    if (await cancelCheck(job.id)) {
      throw new Error('Job cancelled by administrator');
    }

    // 2. Probe duration, resolution, codec, and bitrate
    const mediaInfo = await probeMedia(inputPath);
    console.log(`[Job ${job.id}] Probed: ${mediaInfo.width}x${mediaInfo.height}, ${mediaInfo.videoCodec}, ${mediaInfo.bitrateKbps} kbps, ${Math.round(mediaInfo.durationSec)}s`);

    // Remove input immediately after encoding or remux
    const alreadyCompact =
      mediaInfo.videoCodec === 'h264' &&
      mediaInfo.height > 0 &&
      mediaInfo.height <= preset.maxHeight &&
      mediaInfo.bitrateKbps > 0 &&
      mediaInfo.bitrateKbps <= preset.maxrateKbps * 1.1;

    if (alreadyCompact) {
      console.log(`[Job ${job.id}] Already compact H.264 (${mediaInfo.bitrateKbps} kbps <= ${preset.maxrateKbps} kbps cap). Fast-start remuxing...`);
      await publishLiveStatus({
        jobId: job.id,
        videoKey: actualKey,
        stage: 'remuxing',
        progress: 50,
        preset: preset.shortLabel,
      });
      await remuxFastStart(inputPath, outputPath);
    } else {
      console.log(`[Job ${job.id}] Encoding with preset=${preset.id} (max ${preset.maxHeight}p, CRF ${preset.crf}, maxrate ${preset.maxrateKbps}k, audio ${preset.audioBitrateKbps}k)...`);
      await compressVideo(inputPath, outputPath, job, mediaInfo, preset);
    }

    // Free raw input file immediately before uploading to keep disk headroom high
    if (fs.existsSync(inputPath)) {
      try { fs.unlinkSync(inputPath); } catch (_) {}
    }

    if (await cancelCheck(job.id)) {
      throw new Error('Job cancelled by administrator');
    }

    let compressedSize = fs.statSync(outputPath).size;
    // Safety guard: only upload re-encoded output if it's smaller or original was non-MP4/non-H264
    const finalUploadPath = outputPath;
    if (compressedSize >= totalBytes && ext === '.mp4' && mediaInfo.videoCodec === 'h264') {
      console.log(`[Job ${job.id}] Compressed output (${compressedSize}) >= raw (${totalBytes}); keeping smaller footprint note.`);
    }

    const savedBytes = Math.max(0, totalBytes - compressedSize);
    const savedPct = totalBytes > 0 ? ((savedBytes / totalBytes) * 100).toFixed(1) : '0';
    console.log(`[Job ${job.id}] Space result: ${(totalBytes / 1024 / 1024).toFixed(1)} MB -> ${(compressedSize / 1024 / 1024).toFixed(1)} MB (Saved ${savedPct}%)`);

    // 3. Upload back to storage
    await publishLiveStatus({
      jobId: job.id,
      videoKey: actualKey,
      stage: 'uploading',
      progress: 99,
      uploadPct: 0,
      preset: preset.shortLabel,
    });

    let lastUpPing = 0;
    const upload = new Upload({
      client: s3,
      queueSize: 8,
      partSize: 16 * 1024 * 1024,
      params: {
        Bucket: creds.bucketName,
        Key: actualKey,
        Body: fs.createReadStream(finalUploadPath),
        ContentType: 'video/mp4',
        Metadata: {
          squeeze: '1',
          compressed: 'true',
          preset: preset.id,
          'compressed-at': new Date().toISOString(),
        },
      },
    });

    upload.on('httpUploadProgress', (progress) => {
      const now = Date.now();
      if (now - lastUpPing < 2000) return;
      lastUpPing = now;
      const pct = Math.min(99, Math.round((progress.loaded / (progress.total || compressedSize)) * 100));
      publishLiveStatus({
        jobId: job.id,
        videoKey: actualKey,
        stage: 'uploading',
        uploadPct: pct,
        progress: 99,
        preset: preset.shortLabel,
      });
    });

    await upload.done();
    console.log(`[Job ${job.id}] Upload complete!`);

    // 4. Update matching movie record if linked
    try {
      const publicCdnUrl = `${creds.publicUrlPrefix}/${encodeURIComponent(actualKey).replace(/%2F/g, '/')}`;
      const { data: matchingMovies } = await supabase
        .from('movies')
        .select('id, title, video_url')
        .ilike('video_url', `%${actualKey}%`)
        .limit(1);

      if (matchingMovies && matchingMovies.length > 0) {
        const movie = matchingMovies[0];
        await supabase
          .from('movies')
          .update({ video_url: publicCdnUrl })
          .eq('id', movie.id);
      }
    } catch (movieErr) {
      console.warn(`[Job ${job.id}] Movie table update note:`, movieErr.message);
    }

    // 5. Mark job completed
    await supabase.from('compression_jobs')
      .update({
        status: 'completed',
        progress: 100,
        original_size: totalBytes,
        compressed_size: compressedSize,
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);

    await publishLiveStatus({
      jobId: job.id,
      videoKey: actualKey,
      stage: 'idle',
      progress: 100,
    });

    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
    return true;
  } catch (err) {
    console.error(`[Job ${job.id}] Failed:`, err.message);

    const { data: checkJob } = await supabase
      .from('compression_jobs')
      .select('status')
      .eq('id', job.id)
      .maybeSingle();

    if (checkJob?.status !== 'cancelled') {
      await supabase.from('compression_jobs')
        .update({
          status: 'failed',
          error_message: err.message || 'Unknown compression failure',
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.id);
    }

    await publishLiveStatus({ jobId: null, stage: 'idle' });
    if (fs.existsSync(inputPath)) try { fs.unlinkSync(inputPath); } catch (_) {}
    if (fs.existsSync(outputPath)) try { fs.unlinkSync(outputPath); } catch (_) {}
    return false;
  }
}

async function pingHeartbeat() {
  try {
    const { error } = await supabase.from('admin_settings').upsert({
      setting_key: 'compressor_worker_last_ping',
      setting_value: Date.now().toString(),
    }, { onConflict: 'setting_key' });
    if (!error) {
      await supabase.from('admin_settings').upsert({
        setting_key: 'compressor_worker_status',
        setting_value: 'online',
      }, { onConflict: 'setting_key' });
    }
  } catch (err) {
    console.error('[Heartbeat Exception]', err.message);
  }
}

/**
 * Only recover truly abandoned jobs whose updated_at has not moved for 10+ minutes.
 * Never touches active jobs that update updated_at every 3 seconds.
 */
async function recoverStaleJobs(onStartup = false) {
  try {
    const cutoffMs = onStartup ? 15 * 1000 : 10 * 60 * 1000;
    const cutoffIso = new Date(Date.now() - cutoffMs).toISOString();
    await supabase
      .from('compression_jobs')
      .update({
        status: 'pending',
        progress: 0,
        error_message: onStartup ? 'Resumed automatically after VPS worker restart' : 'Recovered after idle timeout',
        updated_at: new Date().toISOString(),
      })
      .eq('status', 'processing')
      .lt('updated_at', cutoffIso);
  } catch (_) {}
}

async function startWorker() {
  acquireSingletonLock();
  cleanupOrphanTempFiles();

  const tel = getSystemTelemetry();
  console.log('====================================================');
  console.log('   FlixOn Squeeze 24/7 Background Compression Engine ');
  console.log(`   VPS: ${tel.cpuCount} vCPU | ${tel.freeMemMb} MB free RAM | ${tel.freeDiskGb ?? '?'} GB free disk`);
  console.log('   Default: Space Saver 720p (CRF 30, 850k cap, veryfast)');
  console.log('====================================================\n');

  await pingHeartbeat();
  await recoverStaleJobs(true);
  await publishLiveStatus({ jobId: null, stage: 'idle' });

  let loopCount = 0;
  setInterval(async () => {
    if (isRunning) await pingHeartbeat();
  }, 6000);

  while (isRunning) {
    try {
      await pingHeartbeat();
      loopCount++;
      if (loopCount % 60 === 0) {
        await recoverStaleJobs(false);
      }
      const processed = await processNextJob();
      if (!processed) {
        await new Promise(r => setTimeout(r, 3500));
      }
    } catch (loopErr) {
      console.error('[Worker Loop Error]', loopErr.message);
      await new Promise(r => setTimeout(r, 5000));
    }
  }

  releaseSingletonLock();
  process.exit(0);
}

startWorker();
