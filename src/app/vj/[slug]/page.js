import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import PaginatedMovieGrid from '@/components/PaginatedMovieGrid';
import { fetchMoviesPage } from '@/app/actions/fetchMovies';
import { getCachedMovies } from '@/lib/cache';
import {
  SITE_URL,
  VJ_HUBS,
  CURATED_TOPIC_HUBS,
  findVjHubBySlug,
  filterMoviesByVj,
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildItemListSchema,
} from '@/lib/seoCatalog';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const vj = findVjHubBySlug(slug);
  if (!vj) return { title: 'VJ Not Found' };

  return {
    title: vj.metaTitle,
    description: vj.metaDescription,
    keywords: vj.keywords,
    alternates: { canonical: `${SITE_URL}/vj/${vj.slug}` },
    openGraph: {
      title: vj.metaTitle,
      description: vj.metaDescription,
      url: `${SITE_URL}/vj/${vj.slug}`,
      type: 'website',
      siteName: 'FlixOn Uganda',
    },
    twitter: {
      card: 'summary_large_image',
      title: vj.metaTitle,
      description: vj.metaDescription,
    },
  };
}

export default async function VjHubPage({ params }) {
  const { slug } = await params;
  const vj = findVjHubBySlug(slug);
  if (!vj) notFound();

  const allMovies = await getCachedMovies();
  const matchedMovies = filterMoviesByVj(allMovies, vj);
  const initialMovies = matchedMovies.slice(0, 24);
  const total = matchedMovies.length;

  const faqs = vj.faqs?.length
    ? vj.faqs
    : [
        {
          q: `Where can I watch ${vj.name} Luganda translated movies online?`,
          a: `You can watch and download all ${vj.name} Luganda translated movies directly on FlixOn Uganda in HD.`,
        },
        {
          q: `Are ${vj.name} movies updated for 2026?`,
          a: `Yes, FlixOn continuously updates its ${vj.name} catalog with new 2026 translated releases alongside fan classics.`,
        },
      ];

  const schemas = [
    buildItemListSchema({
      name: vj.h1,
      description: vj.metaDescription,
      url: `/vj/${vj.slug}`,
      movies: initialMovies,
      total,
    }),
    buildBreadcrumbSchema([
      { name: 'Home', url: '/' },
      { name: 'Ugandan VJs', url: '/vj' },
      { name: vj.name, url: `/vj/${vj.slug}` },
    ]),
    buildFaqSchema(faqs),
  ].filter(Boolean);

  const relatedTopics =
    vj.slug === 'vj-junior'
      ? CURATED_TOPIC_HUBS.filter((t) => t.slug.includes('vj-junior'))
      : CURATED_TOPIC_HUBS.slice(0, 6);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas) }} />

      <main style={{ paddingTop: '100px', paddingBottom: '60px' }}>
        <div style={{ padding: '0 40px 24px', maxWidth: '1150px', margin: '0 auto' }}>
          <nav aria-label="Breadcrumb" style={{ marginBottom: '12px' }}>
            <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <li><Link href="/" style={{ color: 'var(--text3)', fontSize: '13px', textDecoration: 'none' }}>Home</Link></li>
              <li style={{ color: 'var(--text3)', fontSize: '13px' }}>/</li>
              <li><Link href="/vj" style={{ color: 'var(--text3)', fontSize: '13px', textDecoration: 'none' }}>VJs</Link></li>
              <li style={{ color: 'var(--text3)', fontSize: '13px' }}>/</li>
              <li><span style={{ color: 'var(--text2)', fontSize: '13px' }}>{vj.name}</span></li>
            </ol>
          </nav>

          <h1 style={{ fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: '900', margin: '0 0 10px', color: '#fff', letterSpacing: '-0.5px' }}>
            {vj.h1}
          </h1>

          <p style={{ fontSize: '15px', color: 'var(--text2)', margin: '0 0 14px', maxWidth: '780px', lineHeight: '1.65' }}>
            {vj.subtitle} ({total} translated titles available on FlixOn Uganda).
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
            {relatedTopics.map((topic) => (
              <Link
                key={topic.slug}
                href={`/translated-movies/${topic.slug}`}
                style={{
                  background: 'rgba(229,9,20,0.12)',
                  border: '1px solid rgba(229,9,20,0.3)',
                  color: '#fff',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: '700',
                  textDecoration: 'none',
                }}
              >
                {topic.badge}: {topic.h1.replace(/ \(.*\)/, '')}
              </Link>
            ))}
          </div>
        </div>

        <PaginatedMovieGrid
          title=""
          initialMovies={initialMovies}
          totalCount={total}
          fetchAction={fetchMoviesPage}
          actionArg={vj.name}
        />

        {/* Other VJs cross-linking for internal SEO */}
        <section aria-label="Other Ugandan VJs" style={{ maxWidth: '1150px', margin: '40px auto 0', padding: '0 40px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '800', color: '#fff', margin: '0 0 14px' }}>
            Explore More Ugandan VJ Translators
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '32px' }}>
            {VJ_HUBS.filter((other) => other.slug !== vj.slug).map((other) => (
              <Link
                key={other.slug}
                href={`/vj/${other.slug}`}
                style={{
                  background: 'var(--bg2)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  color: 'var(--text2)',
                  padding: '7px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: '600',
                  textDecoration: 'none',
                }}
              >
                {other.name} Movies
              </Link>
            ))}
          </div>

          <div style={{ background: 'var(--bg2)', borderRadius: '12px', padding: '24px', border: '1px solid rgba(255,255,255,0.07)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#fff', margin: '0 0 16px' }}>
              Frequently Asked Questions: {vj.name} Luganda Movies
            </h2>
            {faqs.map((faq, idx) => (
              <div key={idx} style={{ marginBottom: idx === faqs.length - 1 ? 0 : '16px' }}>
                <h3 style={{ fontSize: '15px', color: '#fff', margin: '0 0 4px' }}>{faq.q}</h3>
                <p style={{ fontSize: '14px', color: 'var(--text2)', margin: 0, lineHeight: '1.6' }}>{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
