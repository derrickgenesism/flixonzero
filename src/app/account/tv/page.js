import { createClient } from '@/utils/supabase/server';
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

  const [channels, radios] = await Promise.all([
    getUgandaTvChannels(),
    getUgandaRadioStations(),
  ]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <LiveTvClient
        initialChannels={channels}
        initialRadios={radios}
        initialMode={initialMode}
      />
    </div>
  );
}
