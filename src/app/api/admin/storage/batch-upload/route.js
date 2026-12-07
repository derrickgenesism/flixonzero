import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { queueVpsStreamJob } from '@/lib/vpsDirectStreamer';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/storage/batch-upload
 * Queues one or many video URLs for fire-and-forget VPS direct streaming.
 * Returns immediately so slow/unstable local internet never interrupts the stream.
 */
export async function POST(request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('email', user.email)
    .single();

  if (profile?.role !== 'administrator' && profile?.role !== 'editor') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const provider = body.provider || 'b2';

    if (Array.isArray(body.items) && body.items.length > 0) {
      const jobs = [];
      for (const item of body.items) {
        if (!item?.videoUrl?.trim()) continue;
        const job = await queueVpsStreamJob({
          url: item.videoUrl,
          fileName: item.fileName || '',
          provider,
          origin: 'batch',
        });
        jobs.push(job);
      }
      return NextResponse.json({ success: true, jobs });
    }

    const { videoUrl, fileName } = body;
    if (!videoUrl) {
      return NextResponse.json({ error: 'Missing videoUrl' }, { status: 400 });
    }

    const job = await queueVpsStreamJob({
      url: videoUrl,
      fileName: fileName || '',
      provider,
      origin: 'batch',
    });

    return NextResponse.json({ success: true, job });
  } catch (err) {
    console.error('Batch upload queue error:', err);
    return NextResponse.json({ error: err.message || 'Failed to queue batch VPS stream' }, { status: 500 });
  }
}
