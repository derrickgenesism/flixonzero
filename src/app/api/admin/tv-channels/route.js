import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { revalidatePath } from 'next/cache';
import {
  CURATED_UGANDA_CHANNELS,
  fetchFamelackUgandaExtras,
  getUgandaTvChannels,
} from '@/app/account/tv/channels';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized', status: 401 };

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('role')
    .eq('email', user.email)
    .single();

  if (profile?.role !== 'administrator' && profile?.role !== 'editor') {
    return { error: 'Forbidden', status: 403 };
  }
  return { user };
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createAdminClient();
  const [{ data: toggleSetting }, channels] = await Promise.all([
    admin.from('admin_settings').select('setting_value').eq('setting_key', 'tv_enabled').maybeSingle(),
    getUgandaTvChannels({ includeDisabled: true }),
  ]);

  return NextResponse.json({
    success: true,
    tvEnabled: toggleSetting?.setting_value === 'true',
    channels,
  });
}

export async function POST(req) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { action = 'save' } = body || {};

  try {
    if (action === 'toggle_platform') {
      const enabled = Boolean(body.enabled);
      const { error } = await admin.from('admin_settings').upsert(
        {
          setting_key: 'tv_enabled',
          setting_value: enabled ? 'true' : 'false',
        },
        { onConflict: 'setting_key' }
      );
      if (error) throw error;

      revalidatePath('/account');
      revalidatePath('/account/tv');
      revalidatePath('/account/profile');
      revalidatePath('/profiles');
      revalidatePath('/admin/settings');

      return NextResponse.json({ success: true, tvEnabled: enabled });
    }

    let channelsToSave;

    if (action === 'reset') {
      channelsToSave = await fetchFamelackUgandaExtras(
        CURATED_UGANDA_CHANNELS.map((c) => ({ ...c, enabled: true }))
      );
    } else if (action === 'sync_famelack') {
      const current = Array.isArray(body.channels)
        ? body.channels
        : await getUgandaTvChannels({ includeDisabled: true });
      channelsToSave = await fetchFamelackUgandaExtras(current);
    } else {
      if (!Array.isArray(body.channels)) {
        return NextResponse.json({ error: 'channels must be an array' }, { status: 400 });
      }
      channelsToSave = body.channels
        .filter((c) => c && String(c.name || '').trim() && String(c.url || '').trim())
        .map((c, idx) => {
          const name = String(c.name).trim();
          const url = String(c.url).trim();
          const initials = name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() || '')
            .join('');
          return {
            id: c.id || `tv_${Date.now()}_${idx}`,
            name,
            url: url.startsWith('http') ? url : `https://${url}`,
            category: String(c.category || 'Entertainment').trim(),
            tag: String(c.tag || c.category || 'Uganda · Live').trim(),
            color: String(c.color || '#e50914').trim(),
            short: String(c.short || initials || 'TV').trim().slice(0, 4).toUpperCase(),
            popular: Boolean(c.popular),
            enabled: c.enabled !== false,
          };
        });
    }

    const { error } = await admin.from('admin_settings').upsert(
      {
        setting_key: 'uganda_tv_channels',
        setting_value: JSON.stringify(channelsToSave),
      },
      { onConflict: 'setting_key' }
    );

    if (error) throw error;

    revalidatePath('/account');
    revalidatePath('/account/tv');
    revalidatePath('/admin/settings');

    return NextResponse.json({ success: true, channels: channelsToSave });
  } catch (err) {
    console.error('[Admin TV Channels Error]:', err);
    return NextResponse.json({ error: err.message || 'Failed to save TV channels' }, { status: 500 });
  }
}
