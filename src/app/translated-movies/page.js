import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { getCachedMovies } from '@/lib/cache';
import {
  SITE_URL,
  VJ_HUBS,
  CURATED_TOPIC_HUBS,
  buildBreadcrumbSchema,
  buildItemListSchema,
} from '@/lib/seoCatalog';

export const metadata = {
  title: 'New Luganda Translated Movies 2026 | Best VJ Movies & Free APK — FlixOn',
  description:
    'Browse all Luganda translated movie hubs on FlixOn Uganda: New 2026 releases, VJ Junior Action, Romance, High School & Horror, VJ Ice P, VJ Emmy, Free Movies & APK.',
  keywords: [
    'new translated movies 2026',
    'luganda translated movies',
    'best translated movies',
    'free translated movies in luganda',
    'translated movies by vj junior 2026',
    'translated movies by vj ice p',
    'munowatch translated movies',
  ],
  alternates: { canonical: '/translated-movies' },
  openGraph: {
    title: 'Luganda Translated Movies Directory 2026 — FlixOn Uganda',
    description: 'Explore every curated 2026 Luganda translated movie collection by VJ, genre, and free-to-watch status.',
    url: `${SITE_URL}/translated-movies`,
    type: 'website',
  },
};

export default async function TranslatedMoviesDirectoryPage() {
  const allMovies = await getCachedMovies();

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Translated Movies', url: '/translated-movies' },
  ]);

  const listSchema = buildItemListSchema({
    name: 'Luganda Translated Movies 2026 Directory',
    description: metadata.description,
    url: '/translated-movies',
    movies: allMovies.slice(0, 24),
    total: allMovies.length,
  });

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbSchema, listSchema]) }} />

      <main style={{ maxWidth: '1150px', margin: '0 auto', padding: '100px 24px 60px' }}>
        <nav aria-label="Breadcrumb" style={{ marginBottom: '12px', fontSize: '13px', color: 'var(--text3)' }}>
          <Link href="/" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Home</Link>
          <span style={{ margin: '0 8px' }}>/</span>
          <span style={{ color: 'var(--text2)' }}>Translated Movies</span>
        </nav>

        <h1 style={{ fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: '900', color: '#fff', margin: '0 0 12px' }}>
          Luganda Translated Movies 2026 — All Curated Collections
        </h1>
        <p style={{ fontSize: '15px', color: 'var(--text2)', maxWidth: '780px', lineHeight: '1.7', margin: '0 0 32px' }}>
          Stream and download {allMovies.length}+ Luganda translated movies (<em>Filimu Enjogerere</em>) organized by release year, genre, free-to-watch access, and top Ugandan VJs.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '18px', marginBottom: '48px' }}>
          {CURATED_TOPIC_HUBS.map((topic) => {
            const count = topic.filterMovies(allMovies).length;
            return (
              <Link
                key={topic.slug}
                href={`/translated-movies/${topic.slug}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: 'var(--bg2)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '14px',
                  padding: '20px',
                  textDecoration: 'none',
                }}
              >
                <div>
                  <span style={{ display: 'inline-block', background: 'rgba(229,9,20,0.16)', color: '#ff7078', fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px', marginBottom: '10px', textTransform: 'uppercase' }}>
                    {topic.badge} · {count} Titles
                  </span>
                  <h2 style={{ fontSize: '17px', fontWeight: '800', color: '#fff', margin: '0 0 8px', lineHeight: '1.35' }}>
                    {topic.h1}
                  </h2>
                  <p style={{ fontSize: '13px', color: 'var(--text2)', margin: '0 0 14px', lineHeight: '1.55' }}>
                    {topic.intro}
                  </p>
                </div>
                <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--acc)' }}>
                  Explore Collection →
                </span>
              </Link>
            );
          })}
        </div>

        <section>
          <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#fff', margin: '0 0 14px' }}>
            Browse by Ugandan VJ Translator
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {VJ_HUBS.map((vj) => (
              <Link
                key={vj.slug}
                href={`/vj/${vj.slug}`}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '999px',
                  padding: '8px 16px',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: '#fff',
                  textDecoration: 'none',
                }}
              >
                {vj.name} Movies
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
