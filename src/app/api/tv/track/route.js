import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { updateLivePresence } from '@/lib/tvRadioAnalytics';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ensureUuid = (val) => (val && UUID_REGEX.test(val) ? val : crypto.randomUUID());

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const {
    action = 'play', // 'play' | 'heartbeat' | 'movie_suggestion_click'
    mode = 'tv',
    stationId = '',
    stationName = '',
    movieId = '',
    movieTitle = '',
    visitorId = '',
    sessionId = '',
  } = body || {};

  let userId = null;
  let email = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data?.user) {
      userId = data.user.id;
      email = data.user.email;
    }
  } catch (_) {}

  const userAgent = req.headers.get('user-agent') || '';

  const safeVisitorId = ensureUuid(visitorId || userId);
  const safeSessionId = ensureUuid(sessionId);

  // Always update live in-memory presence
  updateLivePresence({
    sessionId: safeSessionId,
    visitorId: safeVisitorId,
    userId,
    email,
    mode,
    stationId,
    stationName,
    userAgent,
  });

  // Heartbeat only keeps live presence warm without flooding site_visits rows
  if (action === 'heartbeat') {
    return NextResponse.json({ success: true });
  }

  // Record persistent broadcast event into site_visits
  try {
    const admin = createAdminClient();
    let structuredPath = `/account/tv?mode=${encodeURIComponent(mode)}&station=${encodeURIComponent(stationName || 'Unknown')}`;
    if (action === 'movie_suggestion_click') {
      structuredPath = `/account/tv?event=movie_suggestion_click&mode=${encodeURIComponent(mode)}&movie=${encodeURIComponent(movieTitle || '')}&movieId=${encodeURIComponent(String(movieId || ''))}`;
    }

    await admin.from('site_visits').insert({
      visitor_id: safeVisitorId,
      session_id: safeSessionId,
      user_id: userId,
      path: structuredPath.slice(0, 500),
      referrer: '/account/tv',
      user_agent: userAgent.slice(0, 500),
    });
  } catch (err) {
    console.warn('[TV Track Insert Warning]:', err?.message || err);
  }

  return NextResponse.json({ success: true });
}
