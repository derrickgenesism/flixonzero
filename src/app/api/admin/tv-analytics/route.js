import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { getTvRadioAnalytics } from '@/lib/tvRadioAnalytics';

export const dynamic = 'force-dynamic';

export async function GET() {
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

  const data = await getTvRadioAnalytics();
  return NextResponse.json({ success: true, ...data });
}
