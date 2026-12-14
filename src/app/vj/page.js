import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { getCachedMovies } from '@/lib/cache';
import {
  SITE_URL,
  VJ_HUBS,
  CURATED_TOPIC_HUBS,
  filterMoviesByVj,
  buildBreadcrumbSchema,
  buildItemListSchema,
} from '@/lib/seoCatalog';

export const metadata = {
  title: 'All Ugandan VJ Translators | VJ Junior, VJ Ice P, VJ Emmy, VJ Jingo Movies (2026)',
  description:
    'Browse all Ugandan VJ translators on FlixOn: VJ Junior, VJ Ice P, VJ Emmy, VJ Jingo, VJ Mark, VJ Soul, VJ Ulio & VJ Ham. Stream or download Luganda translated movies online.',
  keywords: [
    'ugandan vj translators',
    'vj junior movies',
    'vj ice p movies',
    'vj emmy movies',
    'vj jingo movies',
    'luganda translated movies',
    'filimu enjogerere',
  ],
  alternates: { canonical: '/vj' },
  openGraph: {
    title: 'Ugandan VJ Translators Directory | Luganda Movies — FlixOn Uganda',
    description: 'Watch Luganda translated movies by VJ Junior, VJ Ice P, VJ Emmy, VJ Jingo & more on FlixOn.',
    url: `${SITE_URL}/vj`,
    type: 'website',
  },
};

export default async function VjDirectoryPage() {
  const allMovies = await getCachedMovies();
  const hubsWithCounts = VJ_HUBS.map((vj) => {
    const matched = filterMoviesByVj(allMovies, vj);
    return {
      ...vj,
      count: matched.length,
      previewThumb: matched.find((m) => m.thumbnail_url)?.thumbnail_url || null,
    };
  });

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: '/' },
    { name: 'Ugandan VJs', url: '/vj' },
  ]);

  const directorySchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Ugandan VJ Translators Directory — FlixOn',
    url: `${SITE_URL}/vj`,
    description: metadata.description,
    inLanguage: 'en-UG',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: hubsWithCounts.map((vj, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${SITE_URL}/vj/${vj.slug}`,
        name: `${vj.name} Translated Movies`,
      })),
    },
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbSchema, directorySchema]) }} />

      <main style={{ maxWidth: '1150px', margin: '0 auto', padding: '100px 24px 60px' }}>
        <nav aria-label="Breadcrumb" style={{ marginBottom: '12px', fontSize: '13px', color: 'var(--text3)' }}>
          <Link href="/" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Home</Link>
          <span style={{ margin: '0 8px' }}>/</span>
          <span style={{ color: 'var(--text2)' }}>Ugandan VJs</span>
        </nav>

        <h1 style={{ fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: '900', color: '#fff', margin: '0 0 12px', letterSpacing: '-0.5px' }}>
          Ugandan VJ Translators &amp; Luganda Movie Hubs (2026)
        </h1>
        <p style={{ fontSize: '15px', color: 'var(--text2)', maxWidth: '760px', lineHeight: '1.7', margin: '0 0 32px' }}>
          Choose your favorite Ugandan Video Jockey below to stream or download the latest 2026 and classic Hollywood, Nollywood, and Asian blockbusters narrated in Luganda.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '18px', marginBottom: '48px' }}>
          {hubsWithCounts.map((vj) => (
            <Link
              key={vj.slug}
              href={`/vj/${vj.slug}`}
              style={{
                display: 'block',
                background: 'var(--bg2)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '14px',
                overflow: 'hidden',
                textDecoration: 'none',
                transition: 'transform 0.2s, border-color 0.2s',
              }}
            >
              <div style={{ height: '130px', background: 'linear-gradient(135deg, #1b1b22 0%, #2a0d12 100%)', position: 'relative' }}>
                {vj.previewThumb && (
                  <img
                    src={vj.previewThumb}
                    alt={`${vj.name} Luganda translated movies`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.45 }}
                  />
                )}
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(10,10,14,0.95), transparent)' }} />
                <span style={{ position: 'absolute', top: '10px', right: '10px', background: 'rgba(229,9,20,0.9)', color: '#fff', fontSize: '11px', fontWeight: '800', padding: '3px 9px', borderRadius: '999px' }}>
                  {vj.count} Movies
                </span>
                <div style={{ position: 'absolute', bottom: '12px', left: '14px', right: '14px' }}>
                  <h2 style={{ fontSize: '19px', fontWeight: '800', color: '#fff', margin: 0 }}>{vj.name}</h2>
                </div>
              </div>
              <div style={{ padding: '14px' }}>
                <p style={{ fontSize: '13px', color: 'var(--text2)', margin: '0 0 10px', lineHeight: '1.5' }}>
                  {vj.subtitle}
                </p>
                <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--acc)' }}>
                  Watch {vj.name} Movies →
                </span>
              </div>
            </Link>
          ))}
        </div>

        <section aria-label="Popular Translated Movie Collections">
          <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#fff', margin: '0 0 16px' }}>
            Popular Luganda Translated Movie Collections (2026)
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            {CURATED_TOPIC_HUBS.map((topic) => (
              <Link
                key={topic.slug}
                href={`/translated-movies/${topic.slug}`}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '999px',
                  padding: '8px 16px',
                  fontSize: '13px',
                  fontWeight: '600',
                  color: '#fff',
                  textDecoration: 'none',
                }}
              >
                {topic.h1}
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
