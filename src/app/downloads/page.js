import { createAdminClient } from '@/utils/supabase/admin';
import PublicDownloadsClient from './PublicDownloadsClient';
import { SITE_URL, buildBreadcrumbSchema, buildItemListSchema, buildFaqSchema } from '@/lib/seoCatalog';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Free Translated Movies App APK (2026) & Free Luganda Movies — FlixOn Uganda',
  description: 'Download clean VJ Luganda translated movies app APK, VidMate, BlackHole & fast video downloaders for Android. Plus watch free Luganda translated movies by VJ Junior & VJ Ice P.',
  keywords: [
    'free translated movies app apk',
    'vj luganda translated movies app',
    'luganda translated movies apk',
    'free translated movies in luganda',
    'download vj junior movies apk',
    'FlixOn Uganda APK',
  ],
  alternates: { canonical: `${SITE_URL}/downloads` },
  openGraph: {
    title: 'Free Translated Movies App APK & Free Luganda Movies — FlixOn Uganda',
    description: 'Verified clean Android APK downloads & 100% free Luganda translated movies online.',
    url: `${SITE_URL}/downloads`,
    type: 'website',
  },
};

export default async function DownloadsPublicPage({ searchParams }) {
  const admin = createAdminClient();
  const params = await searchParams;
  const initialAppKey = params?.app || '';

  // 1. Fetch Shared Apps from admin_settings
  const { data: setting } = await admin
    .from('admin_settings')
    .select('setting_value')
    .eq('setting_key', 'shared_apps_list')
    .maybeSingle();

  let apps = [];
  if (setting?.setting_value) {
    try {
      apps = JSON.parse(setting.setting_value);
    } catch (_) {}
  }

  // Filter only active apps
  const activeApps = (apps || []).filter(a => a.is_active !== false);

  // 2. Fetch Free Movies from database
  const { data: freeDbMovies } = await admin
    .from('movies')
    .select('id, title, description, thumbnail_url, type, categories, release_year')
    .contains('categories', ['Free to Watch'])
    .limit(6);

  // 3. Also fetch recent trending movies to ensure a full, rich 8-movie grid
  const { data: trendingMovies } = await admin
    .from('movies')
    .select('id, title, description, thumbnail_url, type, categories, release_year')
    .neq('type', 'broken_quarantine')
    .order('created_at', { ascending: false })
    .limit(8);

  // Merge and deduplicate by movie ID
  const movieMap = new Map();
  (freeDbMovies || []).forEach(m => movieMap.set(m.id, { ...m, isFreeHighlight: true }));
  (trendingMovies || []).forEach(m => {
    if (!movieMap.has(m.id)) {
      movieMap.set(m.id, { ...m, isFreeHighlight: false });
    }
  });

  const displayMovies = Array.from(movieMap.values()).slice(0, 8);

  const schemas = [
    buildBreadcrumbSchema([
      { name: 'Home', url: '/' },
      { name: 'Free Translated Movies App APK', url: '/downloads' },
    ]),
    buildItemListSchema({
      name: 'Free Translated Movies & Android APK Downloads — FlixOn',
      description: metadata.description,
      url: '/downloads',
      movies: displayMovies,
      total: displayMovies.length,
    }),
    buildFaqSchema([
      {
        q: 'Where can I download a Free Translated Movies App APK in Uganda?',
        a: 'Download clean verified Android downloader APKs and stream free Luganda translated movies directly from FlixOn Uganda (/downloads).',
      },
    ]),
  ].filter(Boolean);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas) }} />
      <PublicDownloadsClient 
        apps={activeApps} 
        movies={displayMovies} 
        initialAppKey={initialAppKey} 
      />
    </>
  );
}
