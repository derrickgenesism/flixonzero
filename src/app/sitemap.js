import { createAdminClient } from '@/utils/supabase/admin';
import { SITE_URL, VJ_HUBS, CURATED_TOPIC_HUBS } from '@/lib/seoCatalog';

// Genre category pages — always included in sitemap alongside clean /vj and /translated-movies hubs.
const GENRE_CATEGORIES = [
  'New', 'Action', 'Adventure', 'Drama', 'Comedy', 'Science Fiction', 'Horror',
  'Thriller', 'Romance', 'Family', 'Animation', 'Crime', 'Mystery',
  'Biography', 'History', 'Sport', 'War', 'Music', 'Documentary', 'Fantasy',
  'Free to Watch',
];

export default async function sitemap() {
  const baseUrl = SITE_URL;
  const now = new Date();

  const staticPages = [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/vj`, lastModified: now, changeFrequency: 'daily', priority: 0.98 },
    { url: `${baseUrl}/translated-movies`, lastModified: now, changeFrequency: 'daily', priority: 0.98 },
    { url: `${baseUrl}/downloads`, lastModified: now, changeFrequency: 'weekly', priority: 0.92 },
    { url: `${baseUrl}/movies`, lastModified: now, changeFrequency: 'daily', priority: 0.90 },
    { url: `${baseUrl}/series`, lastModified: now, changeFrequency: 'daily', priority: 0.85 },
    { url: `${baseUrl}/checkout`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/search`, lastModified: now, changeFrequency: 'weekly', priority: 0.70 },
  ];

  const vjUrls = VJ_HUBS.map(vj => ({
    url: `${baseUrl}/vj/${vj.slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.96,
  }));

  const topicUrls = CURATED_TOPIC_HUBS.map(topic => ({
    url: `${baseUrl}/translated-movies/${topic.slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.94,
  }));

  const categoryUrls = GENRE_CATEGORIES.map(slug => ({
    url: `${baseUrl}/category/${encodeURIComponent(slug)}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.82,
  }));

  let movieUrls = [];
  let seriesUrls = [];
  let collectionUrls = [];
  let appDownloadUrls = [];

  try {
    const supabase = createAdminClient();

    // 1. Fetch active non-quarantined movies
    const { data: movies } = await supabase
      .from('movies')
      .select('id, created_at')
      .neq('type', 'broken_quarantine')
      .order('created_at', { ascending: false });

    if (movies && movies.length > 0) {
      movieUrls = movies.map(m => ({
        url: `${baseUrl}/movie/${m.id}`,
        lastModified: new Date(m.created_at || now),
        changeFrequency: 'weekly',
        priority: 0.88,
      }));
    }

    // 2. Fetch series
    const { data: series } = await supabase
      .from('series')
      .select('id, created_at')
      .order('created_at', { ascending: false });

    if (series && series.length > 0) {
      seriesUrls = series.map(s => ({
        url: `${baseUrl}/series/${s.id}`,
        lastModified: new Date(s.created_at || now),
        changeFrequency: 'weekly',
        priority: 0.78,
      }));
    }

    // 3. Fetch collections
    const { data: collections } = await supabase
      .from('collections')
      .select('slug, created_at')
      .eq('is_active', true);

    if (collections && collections.length > 0) {
      collectionUrls = collections.map(c => ({
        url: `${baseUrl}/collection/${c.slug}`,
        lastModified: new Date(c.created_at || now),
        changeFrequency: 'weekly',
        priority: 0.75,
      }));
    }

    // 4. Fetch active shared APK app slugs
    const { data: appsSetting } = await supabase
      .from('admin_settings')
      .select('setting_value')
      .eq('setting_key', 'shared_apps_list')
      .maybeSingle();

    if (appsSetting?.setting_value) {
      try {
        const apps = JSON.parse(appsSetting.setting_value);
        appDownloadUrls = (apps || [])
          .filter(a => a?.id && a.is_active !== false)
          .map(a => ({
            url: `${baseUrl}/downloads/${encodeURIComponent(a.id)}`,
            lastModified: now,
            changeFrequency: 'weekly',
            priority: 0.85,
          }));
      } catch (_) {}
    }
  } catch (err) {
    console.error('Sitemap DB error (non-fatal):', err.message);
  }

  return [
    ...staticPages,
    ...vjUrls,
    ...topicUrls,
    ...categoryUrls,
    ...appDownloadUrls,
    ...movieUrls,
    ...seriesUrls,
    ...collectionUrls,
  ];
}
