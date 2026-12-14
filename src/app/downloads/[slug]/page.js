import { createAdminClient } from '@/utils/supabase/admin';
import PublicDownloadsClient from '../PublicDownloadsClient';
import { SITE_URL, buildBreadcrumbSchema } from '@/lib/seoCatalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const admin = createAdminClient();
  const { data: setting } = await admin
    .from('admin_settings')
    .select('setting_value')
    .eq('setting_key', 'shared_apps_list')
    .maybeSingle();

  let appName = 'Free Translated Movies App';
  if (setting?.setting_value) {
    try {
      const apps = JSON.parse(setting.setting_value);
      const found = apps.find(a => a.id === slug);
      if (found) appName = found.name;
    } catch (_) {}
  }

  return {
    title: `Download ${appName} APK (2026) — Free Translated Movies App | FlixOn`,
    description: `Download ${appName} clean Android APK with fast direct download, plus watch free Luganda translated movies by VJ Junior, VJ Emmy & VJ Ice P on FlixOn Uganda.`,
    keywords: [`${appName} apk`, `${appName} download`, 'free translated movies app apk', 'vj luganda translated movies app'],
    alternates: { canonical: `${SITE_URL}/downloads/${slug}` },
  };
}

export default async function DownloadSlugPage({ params }) {
  const { slug } = await params;
  const admin = createAdminClient();

  // 1. Fetch Shared Apps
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

  const activeApps = (apps || []).filter(a => a.is_active !== false);

  // 2. Fetch Free & Trending Movies
  const { data: freeDbMovies } = await admin
    .from('movies')
    .select('id, title, description, thumbnail_url, type, categories, release_year')
    .contains('categories', ['Free to Watch'])
    .limit(6);

  const { data: trendingMovies } = await admin
    .from('movies')
    .select('id, title, description, thumbnail_url, type, categories, release_year')
    .neq('type', 'broken_quarantine')
    .order('created_at', { ascending: false })
    .limit(8);

  const movieMap = new Map();
  (freeDbMovies || []).forEach(m => movieMap.set(m.id, { ...m, isFreeHighlight: true }));
  (trendingMovies || []).forEach(m => {
    if (!movieMap.has(m.id)) {
      movieMap.set(m.id, { ...m, isFreeHighlight: false });
    }
  });

  const displayMovies = Array.from(movieMap.values()).slice(0, 8);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Downloads', url: '/downloads' },
    { name: slug, url: `/downloads/${slug}` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <PublicDownloadsClient 
        apps={activeApps} 
        movies={displayMovies} 
        initialAppKey={slug} 
      />
    </>
  );
}
