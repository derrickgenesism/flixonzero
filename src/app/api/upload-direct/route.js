import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import {
  queueVpsStreamJob,
  cancelVpsStreamJob,
  removeVpsStreamJob,
  clearFinishedVpsStreamJobs,
  listVpsStreamJobs,
  retryVpsStreamJob,
} from '@/lib/vpsDirectStreamer';

export const dynamic = 'force-dynamic';

async function requireAdminOrEditor() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated', status: 401 };

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('email', user.email)
    .single();

  if (profile?.role !== 'administrator' && profile?.role !== 'editor') {
    return { error: 'Not authorized', status: 403 };
  }
  return { user };
}

/**
 * GET /api/upload-direct?origin=upload|batch
 * Lightweight status polling endpoint for VPS-side streaming jobs.
 */
export async function GET(req) {
  const auth = await requireAdminOrEditor();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(req.url);
  const origin = searchParams.get('origin') || null;
  const jobs = await listVpsStreamJobs(origin);

  return NextResponse.json({
    success: true,
    jobs,
  });
}

/**
 * POST /api/upload-direct
 * Fire-and-forget VPS background direct streaming (zero local internet usage).
 * Actions: queue (default), cancel, remove, clear, retry
 */
export async function POST(req) {
  const auth = await requireAdminOrEditor();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { action = 'queue' } = body || {};

  try {
    if (action === 'cancel') {
      const { jobId } = body;
      if (!jobId) return NextResponse.json({ error: 'Missing jobId' }, { status: 400 });
      const job = await cancelVpsStreamJob(jobId);
      return NextResponse.json({ success: true, job });
    }

    if (action === 'remove') {
      const { jobId } = body;
      if (!jobId) return NextResponse.json({ error: 'Missing jobId' }, { status: 400 });
      await removeVpsStreamJob(jobId);
      return NextResponse.json({ success: true });
    }

    if (action === 'clear') {
      await clearFinishedVpsStreamJobs(body.origin || null);
      return NextResponse.json({ success: true });
    }

    if (action === 'retry') {
      const { jobId } = body;
      if (!jobId) return NextResponse.json({ error: 'Missing jobId' }, { status: 400 });
      const job = await retryVpsStreamJob(jobId);
      if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
      return NextResponse.json({ success: true, job });
    }

    // Default: queue one or multiple URLs inside the VPS
    if (Array.isArray(body.items) && body.items.length > 0) {
      const created = [];
      for (const item of body.items) {
        if (!item?.url?.trim()) continue;
        const job = await queueVpsStreamJob({
          url: item.url,
          fileName: item.fileName || '',
          provider: item.provider || body.provider || 'b2',
          tmdb: item.tmdb || null,
          vjs: item.vjs || [],
          autoPublish: Boolean(item.autoPublish),
          origin: body.origin || 'batch',
        });
        created.push(job);
      }
      return NextResponse.json({ success: true, jobs: created });
    }

    const { url, key, provider = 'b2', tmdb = null, vjs = [], autoPublish = false, origin = 'upload' } = body;
    if (!url || !url.trim()) {
      return NextResponse.json({ error: 'Missing direct video URL' }, { status: 400 });
    }

    const job = await queueVpsStreamJob({
      url,
      fileName: key || '',
      provider,
      tmdb,
      vjs,
      autoPublish,
      origin,
    });

    return NextResponse.json({ success: true, job });
  } catch (err) {
    console.error('[Upload Direct API Error]:', err);
    return NextResponse.json({ error: err.message || 'VPS stream queue error' }, { status: 500 });
  }
}
