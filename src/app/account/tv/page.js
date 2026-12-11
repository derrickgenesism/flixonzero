import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { redirect } from 'next/navigation';
import Navbar from '@/components/Navbar';
import LiveTvClient from './LiveTvClient';
import { getUgandaTvChannels, getUgandaRadioStations } from './channels';

export const metadata = {
  title: 'Watch TV & Radio — Ugandan Live Stations',
  description: 'Watch live Ugandan television stations and listen to Ugandan FM radio directly inside your FlixOn app.',
};

export const dynamic = 'force-dynamic';

export default async function WatchTvPage({ searchParams }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const resolvedParams = await searchParams;
  const initialMode = resolvedParams?.mode === 'radio' ? 'radio' : 'tv';

  const admin = createAdminClient();

  const { data: tvSetting } = await admin
    .from('admin_settings')
    .select('setting_value')
    .eq('setting_key', 'tv_enabled')
    .maybeSingle();

  if (tvSetting?.setting_value !== 'true') {
    redirect('/account');
  }

  const [channels, radios, moviesRes] = await Promise.all([
    getUgandaTvChannels(),
    getUgandaRadioStations(),
    admin
      .from('movies')
      .select('id, title, description, thumbnail_url, release_year, categories')
      .neq('type', 'broken_quarantine')
      .neq('is_coming_soon', true)
      .not('thumbnail_url', 'is', null)
      .order('created_at', { ascending: false })
      .limit(35),
  ]);

  const suggestedMovies = (moviesRes?.data || []).filter(
    (m) => m?.id && m?.title && m?.thumbnail_url
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <LiveTvClient
        initialChannels={channels}
        initialRadios={radios}
        initialMode={initialMode}
        suggestedMovies={suggestedMovies}
      />
    </div>
  );
}
