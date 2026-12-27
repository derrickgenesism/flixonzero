import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  enqueueCompressionJob,
  readCompressionSettings,
  saveDefaultCompressionPreset,
} from '@/lib/compressionQueue';

export const dynamic = 'force-dynamic';

export async function GET() {
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const { data: jobs, error } = await supabase
    .from('compression_jobs')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(1000);

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500, headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0' } }
    );
  }

  const { workerOnline, lastPing, liveStatus, defaultPreset, jobMeta } =
    await readCompressionSettings(adminClient);

  return NextResponse.json(
    {
      jobs: jobs || [],
      workerOnline,
      lastPing,
      liveStatus,
      defaultPreset,
      jobMeta,
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
        Pragma: 'no-cache',
        Expires: '0',
        'CDN-Cache-Control': 'no-store',
        'Cloudflare-CDN-Cache-Control': 'no-store',
      },
    }
  );
}

export async function POST(request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { action = 'queue', videoKey, sourceUrl, provider = 'b2', preset } = body;
    const adminClient = createAdminClient();

    if (action === 'set_preset') {
      const saved = await saveDefaultCompressionPreset(preset, adminClient);
      return NextResponse.json({ success: true, defaultPreset: saved });
    }

    if (action === 'cancel_all') {
      const { data: cancelled, error } = await adminClient
        .from('compression_jobs')
        .update({ status: 'cancelled', error_message: 'Cancelled in batch by administrator', updated_at: new Date().toISOString() })
        .in('status', ['pending', 'processing'])
        .select('id');
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, count: cancelled?.length || 0 });
    }

    if (action === 'retry') {
      const { jobId } = body;
      if (!jobId) return NextResponse.json({ error: 'Missing jobId' }, { status: 400 });
      const { data: retried, error } = await adminClient
        .from('compression_jobs')
        .update({
          status: 'pending',
          progress: 0,
          error_message: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', jobId)
        .in('status', ['failed', 'cancelled'])
        .select()
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, job: retried });
    }

    if (action === 'batch_queue' && Array.isArray(body.keys)) {
      const results = [];
      for (const k of body.keys) {
        if (!k) continue;
        const r = await enqueueCompressionJob({
          videoKey: k,
          provider,
          presetId: preset,
        });
        results.push(r);
      }
      return NextResponse.json({
        success: true,
        queued: results.filter(r => !r.alreadyActive).length,
        skipped: results.filter(r => r.alreadyActive).length,
      });
    }

    const result = await enqueueCompressionJob({
      videoKey,
      sourceUrl,
      provider,
      presetId: preset,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error('Queue compression job error:', err);
    return NextResponse.json({ error: err.message || 'Failed to queue compression job' }, { status: 500 });
  }
}
