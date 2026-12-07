import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import Navbar from '@/components/Navbar';
import LiveTvClient from './LiveTvClient';
import { getUgandaTvChannels } from './channels';

export const metadata = {
  title: 'Watch Television — Ugandan Live TV',
  description: 'Watch live Ugandan television stations directly inside your FlixOn app.',
};

export const dynamic = 'force-dynamic';

export default async function WatchTvPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const channels = await getUgandaTvChannels();

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <LiveTvClient initialChannels={channels} />
    </div>
  );
}
