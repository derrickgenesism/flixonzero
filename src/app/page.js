import { createClient } from '@/utils/supabase/server';
import { reconcileRecentPending } from '@/lib/payments';
import { getActiveProfile } from '@/app/profiles/actions';
import { fetchMoviesPage } from '@/app/actions/fetchMovies';
import { getCachedMovies, getCachedSettings, getCachedSeries } from '@/lib/cache';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import MovieRow from '@/components/MovieRow';
import PaginatedMovieGrid from '@/components/PaginatedMovieGrid';
import CategoryBar from '@/components/CategoryBar';
import FreeMoviesHero from '@/components/FreeMoviesHero';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { parseOfferSettings } from '@/lib/offer';
import { CURATED_TOPIC_HUBS, VJ_HUBS, findVjHubBySlug, buildFaqSchema, buildItemListSchema } from '@/lib/seoCatalog';

const HOME_METADATA = {
  title: 'FlixOn Uganda — New Luganda Translated Movies 2026 | VJ Junior, VJ Ice P & VJ Emmy',
  description: 'Watch and download the newest Luganda translated movies (2026) online in Uganda. Stream VJ Junior, VJ Ice P, VJ Emmy & VJ Jingo action, romance, high school & horror films on FlixOn.',
  keywords: [
    'translated movies by vj junior',
    'new translated movies 2026',
    'translated movies by vj junior 2026',
    'translated movies by vj ice p',
    'free translated movies in luganda',
    'best translated movies',
    'munowatch translated movies',
    'free translated movies app apk',
    'filimu enjogerere',
    'luganda translated movies',
    'FlixOn Uganda',
  ],
  openGraph: {
    title: 'FlixOn Uganda — New Luganda Translated Movies 2026 | VJ Junior & VJ Ice P',
    description: 'Watch hundreds of 2026 Luganda translated movies by VJ Junior, VJ Emmy, VJ Ice P & VJ Jingo. Fast streaming and download on FlixOn Uganda.',
    url: 'https://flixon.net',
    siteName: 'FlixOn Uganda',
    locale: 'en_UG',
    type: 'website',
  },
  alternates: {
    canonical: 'https://flixon.net',
    languages: {
      'en-UG': 'https://flixon.net',
      'lg': 'https://flixon.net',
      'x-default': 'https://flixon.net',
    },
  },
};

export async function generateMetadata({ searchParams }) {
  const params = await searchParams;
  const cat = params?.category;
  if (cat && cat !== 'All') {
    const vj = findVjHubBySlug(cat);
    const canonical = vj
      ? `https://flixon.net/vj/${vj.slug}`
      : cat === 'Free'
        ? 'https://flixon.net/translated-movies/free-translated-movies'
        : cat === 'Latest 2026'
          ? 'https://flixon.net/translated-movies/new-translated-movies-2026'
          : `https://flixon.net/category/${encodeURIComponent(cat)}`;
    return {
      ...HOME_METADATA,
      title: `${cat} Luganda Translated Movies (2026) | FlixOn Uganda`,
      robots: { index: false, follow: true },
      alternates: { canonical },
    };
  }
  return HOME_METADATA;
}

// Note: This page reads auth cookies so page-level ISR is not applied.
// Data-level caching is handled in src/lib/cache.js via unstable_cache

const POPULAR_CATEGORIES = [
  'VJ Junior', 'VJ Emmy', 'VJ ICE P', 'VJ Jingo', 'VJ Mark',
  'Action', 'Adventure', 'Drama', 'Comedy', 'Science Fiction', 'Horror',
  'Thriller', 'Romance', 'Family', 'Animation'
];

export default async function Home({ searchParams }) {
  const params = await searchParams;
  if (params?.s) {
    redirect(`/search?q=${encodeURIComponent(params.s)}`);
  }
  const category = params?.category;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  let profile = null;
  let isSubscribed = false;

  if (user) {
    profile = await getActiveProfile();
    const { data: userProfile } = await supabase.from('user_profiles').select('subscription_end_date').eq('email', user.email).single();
    if (userProfile?.subscription_end_date && new Date(userProfile.subscription_end_date) > new Date()) {
      isSubscribed = true;
    }
    if (!isSubscribed && await reconcileRecentPending(user.id)) {
      isSubscribed = true;
    }
  }

  let safeMovies = [];
  let categoryMovies = [];
  let categoryTotal = 0;

  if (category && category !== 'All') {
    // Use the paginated fetch action which correctly handles virtual categories
    const res = await fetchMoviesPage(category, 0, 24);
    categoryMovies = res.movies;
    categoryTotal = res.total;
  } else {
    // Fetch all movies from cache
    safeMovies = await getCachedMovies();
  }

  // 2. Watch History (Continue Watching) - ONLY FOR SUBSCRIBED USERS
  let continueWatching = [];
  if (isSubscribed && profile && (!category || category === 'All')) {
    const { data: history } = await supabase
      .from('watch_history')
      .select('movie_id, progress_seconds, updated_at')
      .eq('profile_id', profile.id)
      .order('updated_at', { ascending: false })
      .limit(15);

    if (history?.length > 0) {
      const ids = history.map(h => h.movie_id);
      continueWatching = ids.map(id => safeMovies.find(m => m.id === id)).filter(Boolean);
    }
  }

  // 2.5 My List (Favorites) - ONLY FOR SUBSCRIBED USERS
  let myList = [];
  if (isSubscribed && profile && (!category || category === 'All')) {
    const { data: favorites } = await supabase
      .from('favorites')
      .select('movie_id')
      .eq('profile_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (favorites?.length > 0) {
      const ids = favorites.map(f => f.movie_id);
      myList = ids.map(id => safeMovies.find(m => m.id === id)).filter(Boolean);
    }
  }

  // 3. Admin Settings Cache
  const settings = await getCachedSettings();
  
  let dynamicCategories = ['Action', 'Adventure', 'Comedy'];
  const settingCats = settings.find(s => s.setting_key === 'homepage_categories');
  if (settingCats?.setting_value) {
    try { dynamicCategories = JSON.parse(settingCats.setting_value); } catch (e) {}
  }

  let hpSections = {};
  const settingSecs = settings.find(s => s.setting_key === 'homepage_sections');
  if (settingSecs?.setting_value) {
    try { hpSections = JSON.parse(settingSecs.setting_value); } catch (e) {}
  }

  const isSectionEnabled = (name) => {
    if (Object.keys(hpSections).length === 0) return true;
    return hpSections[name] !== false;
  };

  const settingAppUrl = settings.find(s => s.setting_key === 'app_download_url');
  const appDownloadUrl = settingAppUrl?.setting_value || '';

  const trending = isSectionEnabled('Trending') ? safeMovies.filter(m => m.is_trending && !m.is_coming_soon).slice(0, 15) : [];
  const latest2026 = isSectionEnabled('Latest 2026') ? safeMovies.filter(m => {
    if (m.is_coming_soon) return false;
    return Number(m.release_year) === 2026 || /\b2026\b/.test(m.title || '');
  }).slice(0, 18) : [];
  const freeMovies = isSectionEnabled('Free') ? safeMovies.filter(m => (m.type === 'genesis_free_movie' || m.categories?.includes('Free to Watch')) && !m.is_coming_soon).slice(0, 15) : [];
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const newArrivals = isSectionEnabled('New Arrivals') ? [...safeMovies].filter(m => !m.is_coming_soon).sort((a, b) => {
    const isANew = a.categories?.some(c => {
      if (c === 'New Arrival') return true;
      if (c.startsWith('NewArrival:')) {
        const ts = parseInt(c.split(':')[1], 10);
        return ts > now;
      }
      return false;
    }) ? 1 : 0;
    
    const isBNew = b.categories?.some(c => {
      if (c === 'New Arrival') return true;
      if (c.startsWith('NewArrival:')) {
        const ts = parseInt(c.split(':')[1], 10);
        return ts > now;
      }
      return false;
    }) ? 1 : 0;
    
    if (isBNew !== isANew) {
      return isBNew - isANew;
    }

    // Follow exact publication / release dates descending
    const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return dateB - dateA;
  }).slice(0, 15) : [];
  const topRated = isSectionEnabled('Top Rated') ? [...safeMovies].filter(m => !m.is_coming_soon).sort((a, b) => (b.imdb_rating || 0) - (a.imdb_rating || 0)).slice(0, 15) : [];
  const premium = isSectionEnabled('Premium Exclusives') ? safeMovies.filter(m => m.type === 'genesis_premium' && !m.is_coming_soon).slice(0, 15) : [];
  const comingSoon = isSectionEnabled('Coming Soon') ? safeMovies.filter(m => m.is_coming_soon).slice(0, 15) : [];

  // Series Fetching (Cached)
  let series = [];
  if (isSectionEnabled('Popular Series') && (!category || category === 'All')) {
    series = await getCachedSeries();
    series = series.slice(0, 15);
  }
  const heroMovies = safeMovies.filter(m => m.thumbnail_url).slice(0, 6);
  const homeFaqSchema = buildFaqSchema([
    {
      q: 'Where can I watch new translated movies 2026 in Luganda?',
      a: 'FlixOn Uganda streams the newest 2026 Luganda translated movies by VJ Junior, VJ Ice P, VJ Emmy, VJ Jingo, and VJ Mark online and offline on mobile and desktop.',
    },
    {
      q: 'Does FlixOn have free translated movies in Luganda and an Android APK?',
      a: 'Yes! Visit the Free Translated Movies hub or the Downloads APK Hub on FlixOn to watch free Luganda movies and install clean Android apps.',
    },
  ]);
  const homeItemListSchema = buildItemListSchema({
    name: 'Latest 2026 Luganda Translated Movies — FlixOn Uganda',
    description: HOME_METADATA.description,
    url: '/',
    movies: latest2026.length > 0 ? latest2026 : safeMovies.slice(0, 20),
    total: safeMovies.length,
  });

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([homeItemListSchema, homeFaqSchema].filter(Boolean)) }}
      />
      <Navbar />

      {/* Hero Slider */}
      {!category && <Hero movies={heroMovies} appDownloadUrl={appDownloadUrl} />}

      <main style={{
        marginTop: category ? '90px' : 0,
        position: 'relative',
        zIndex: 10,
        paddingBottom: '20px'
      }}>
        <div style={{ paddingTop: category ? '20px' : '36px' }}>
          <CategoryBar categories={POPULAR_CATEGORIES} />
        </div>

        {category && category !== 'All' ? (
          <>
          <PaginatedMovieGrid 
            title={category === 'Free' ? 'Free to Watch' : `${category} Movies`} 
            initialMovies={categoryMovies} 
            totalCount={categoryTotal} 
            fetchAction={fetchMoviesPage} 
            actionArg={category} 
          />
          {category === 'Free' && (
            <FreeMoviesHero offer={parseOfferSettings(settings)} showUpsell={!isSubscribed} />
          )}
          </>
        ) : (
          <>
            {isSectionEnabled('Continue Watching') && continueWatching.length > 0 && (
              <MovieRow title="Continue Watching" movies={continueWatching} />
            )}

            {isSectionEnabled('My List') && myList.length > 0 && (
              <MovieRow title="My List" movies={myList} href="/my-list" />
            )}

            {isSectionEnabled('Trending') && trending.length > 0 && (
              <MovieRow title="Trending" movies={trending} href="/category/New" />
            )}

            {isSectionEnabled('New Arrivals') && newArrivals.length > 0 && (
              <MovieRow title="New Arrivals" movies={newArrivals} href="/category/New" />
            )}

            {isSectionEnabled('Latest 2026') && latest2026.length > 0 && (
              <MovieRow title="Latest 2026" movies={latest2026} href="/translated-movies/new-translated-movies-2026" />
            )}

            {isSectionEnabled('Free') && freeMovies.length > 0 && (
              <MovieRow title="Free to Watch" movies={freeMovies} href="/translated-movies/free-translated-movies" accentColor="#4ade80" />
            )}

            {/* Top Ugandan VJ Rows directly on Homepage SSR (mirrors high-ranking #1-2 competitor link density) */}
            {VJ_HUBS.slice(0, 3).map(vj => {
              if (dynamicCategories.some(dc => dc.toLowerCase() === vj.name.toLowerCase())) return null;
              const vjMovies = safeMovies.filter(m => !m.is_coming_soon && vj.pattern.test(`${m.title || ''} ${Array.isArray(m.categories) ? m.categories.join(' ') : ''}`)).slice(0, 15);
              if (vjMovies.length === 0) return null;
              return <MovieRow key={vj.slug} title={`${vj.name} Translated Movies`} movies={vjMovies} href={`/vj/${vj.slug}`} />;
            })}

            {dynamicCategories.map(cat => {
              if (cat === 'All Movies') {
                return (
                  <PaginatedMovieGrid 
                    key={cat}
                    title="All Movies" 
                    initialMovies={safeMovies.slice(0, 24)} 
                    totalCount={safeMovies.length} 
                    fetchAction={fetchMoviesPage} 
                    actionArg="All" 
                  />
                );
              }
              const catMovies = safeMovies.filter(m => m.categories?.includes(cat) && !m.is_coming_soon).slice(0, 15);
              if (catMovies.length === 0) return null;
              return <MovieRow key={cat} title={cat} movies={catMovies} href={`/category/${encodeURIComponent(cat)}`} />;
            })}

            {isSectionEnabled('Top Rated') && topRated.length > 0 && (
              <MovieRow title="Top Rated" movies={topRated} href="/translated-movies/best-translated-movies" />
            )}

            {isSectionEnabled('Premium Exclusives') && premium.length > 0 && (
              <MovieRow title="Premium Exclusives" movies={premium} href="/movies" />
            )}

            {isSectionEnabled('Popular Series') && series.length > 0 && (
              <MovieRow title="Popular Series" movies={series} href="/series" />
            )}

            {isSectionEnabled('Coming Soon') && comingSoon.length > 0 && (
              <>
                <div style={{ padding: '0 40px', marginBottom: '8px' }}>
                  <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#fff', margin: 0 }}>
                    <span style={{ color: 'var(--acc)' }}>|</span> Coming Soon
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: '16px', padding: '0 40px', overflowX: 'auto', paddingBottom: '16px' }}>
                  {comingSoon.map(m => (
                    <div key={m.id} style={{ flexShrink: 0, width: '160px', position: 'relative' }}>
                      <div style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', aspectRatio: '2/3', background: 'var(--bg2)' }}>
                        {m.thumbnail_url && <img src={m.thumbnail_url} alt={m.title} style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.5)' }} />}
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '8px' }}>
                          <span style={{ fontSize: '28px' }}>ðŸŽ¬</span>
                          <span style={{ fontSize: '11px', fontWeight: '700', background: 'var(--acc)', padding: '3px 10px', borderRadius: '20px', color: '#fff' }}>COMING SOON</span>
                        </div>
                      </div>
                      <p style={{ fontSize: '12px', fontWeight: '600', color: '#fff', margin: '8px 0 2px', lineHeight: '1.3' }}>{m.title}</p>
                      {m.release_date && (
                        <p style={{ fontSize: '11px', color: 'var(--text3)', margin: 0 }}>
                          {new Date(m.release_date).toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* SEO Content Section — Uganda VJ keyword text & crawlable hub links for Google */}
        <section aria-label="About FlixOn Uganda" style={{ padding: '0 40px', maxWidth: '1100px', margin: '0 auto 40px' }}>
          <div style={{ background: 'var(--bg2)', borderRadius: '16px', padding: '32px', border: '1px solid rgba(255,255,255,0.07)' }}>
            <h1 style={{ fontSize: 'clamp(22px, 3.2vw, 30px)', fontWeight: '900', color: '#fff', margin: '0 0 12px', letterSpacing: '-0.4px' }}>
              Watch New Luganda Translated Movies (2026) — VJ Junior, VJ Ice P &amp; VJ Emmy
            </h1>
            <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: '1.85', margin: '0 0 14px', maxWidth: '840px' }}>
              FlixOn is Uganda&apos;s #1 streaming platform for <strong style={{ color: 'var(--text)' }}>Luganda translated movies (Filimu Enjogerere)</strong>. Watch and download the newest 2026 Hollywood, Nollywood, and Asian blockbusters voiced by Uganda&apos;s top Video Jockeys — <Link href="/vj/vj-junior" style={{ color: '#fff', fontWeight: '700', textDecoration: 'underline' }}>VJ Junior</Link>, <Link href="/vj/vj-ice-p" style={{ color: '#fff', fontWeight: '700', textDecoration: 'underline' }}>VJ Ice P</Link>, <Link href="/vj/vj-emmy" style={{ color: '#fff', fontWeight: '700', textDecoration: 'underline' }}>VJ Emmy</Link>, <Link href="/vj/vj-jingo" style={{ color: '#fff', fontWeight: '700', textDecoration: 'underline' }}>VJ Jingo</Link>, <Link href="/vj/vj-soul" style={{ color: '#fff', fontWeight: '700', textDecoration: 'underline' }}>VJ Soul</Link>, and <Link href="/vj/vj-ulio" style={{ color: '#fff', fontWeight: '700', textDecoration: 'underline' }}>VJ Ulio</Link>.
            </p>
            <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: '1.85', margin: '0 0 20px', maxWidth: '840px' }}>
              Explore <Link href="/translated-movies/action-movies-vj-junior-2026" style={{ color: 'var(--acc)', fontWeight: '700' }}>VJ Junior 2026 Action</Link>, <Link href="/translated-movies/romance-movies-vj-junior-2026" style={{ color: 'var(--acc)', fontWeight: '700' }}>VJ Junior Romance &amp; Love Stories</Link>, <Link href="/translated-movies/high-school-movies-vj-junior" style={{ color: 'var(--acc)', fontWeight: '700' }}>High School 18+ Movies</Link>, <Link href="/translated-movies/horror-movies-vj-junior-2026" style={{ color: 'var(--acc)', fontWeight: '700' }}>VJ Junior Horror</Link>, or <Link href="/translated-movies/free-translated-movies" style={{ color: '#4ade80', fontWeight: '700' }}>Free Translated Movies in Luganda</Link>.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {VJ_HUBS.slice(0, 6).map(vj => (
                <Link key={vj.slug} href={`/vj/${vj.slug}`} style={{ background: 'rgba(229,9,20,0.12)', border: '1px solid rgba(229,9,20,0.3)', padding: '5px 13px', borderRadius: '20px', fontSize: '12px', color: '#fff', fontWeight: '700', textDecoration: 'none' }}>
                  {vj.name} Movies
                </Link>
              ))}
              {CURATED_TOPIC_HUBS.slice(0, 8).map(hub => (
                <Link key={hub.slug} href={`/translated-movies/${hub.slug}`} style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', padding: '5px 13px', borderRadius: '20px', fontSize: '12px', color: 'var(--text2)', fontWeight: '600', textDecoration: 'none' }}>
                  {hub.h1.replace(/ \(.*\)/, '')}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Footer banner */}
        <div className="gms-app-banner">
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: '22px', fontWeight: '800' }}>Watch Anywhere, Anytime</h3>
            <p style={{ margin: '0 0 20px', color: 'var(--text2)', fontSize: '15px' }}>Stream on your phone, tablet, or desktop with a single subscription.</p>
            <a href={appDownloadUrl || '#'} className="gms-app-banner-btn" target="_blank" rel="noopener noreferrer">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.7 9.05 7.4c1.32.07 2.23.73 3 .77 1.13-.16 2.2-.82 3.43-.77 1.5.07 2.58.69 3.3 1.71-3 1.88-2.51 5.7.27 6.97-.57 1.53-1.32 3.04-2 4.2zM12.03 7.25C11.79 5.12 13.55 3.38 15.62 3c.26 2.26-2.03 4.07-3.59 4.25z"/>
              </svg>
              Get the App
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
