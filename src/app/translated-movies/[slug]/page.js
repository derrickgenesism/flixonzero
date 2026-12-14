import Link from 'next/link';
import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import PaginatedMovieGrid from '@/components/PaginatedMovieGrid';
import { getCachedMovies } from '@/lib/cache';
import {
  SITE_URL,
  CURATED_TOPIC_HUBS,
  VJ_HUBS,
  findTopicHubBySlug,
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildItemListSchema,
} from '@/lib/seoCatalog';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const topic = findTopicHubBySlug(slug);
  if (!topic) return { title: 'Collection Not Found' };

  return {
    title: topic.metaTitle,
    description: topic.metaDescription,
    keywords: topic.keywords,
    alternates: { canonical: `${SITE_URL}/translated-movies/${topic.slug}` },
    openGraph: {
      title: topic.metaTitle,
      description: topic.metaDescription,
      url: `${SITE_URL}/translated-movies/${topic.slug}`,
      type: 'website',
      siteName: 'FlixOn Uganda',
    },
    twitter: {
      card: 'summary_large_image',
      title: topic.metaTitle,
      description: topic.metaDescription,
    },
  };
}

export default async function TopicHubPage({ params }) {
  const { slug } = await params;
  const topic = findTopicHubBySlug(slug);
  if (!topic) notFound();

  const allMovies = await getCachedMovies();
  const movies = topic.filterMovies(allMovies);

  const faqs = topic.faqs?.length
    ? topic.faqs
    : [
        {
          q: `Where can I watch ${topic.h1}?`,
          a: `Stream or download ${topic.h1} directly in HD on FlixOn Uganda (flixon.net) with fast servers and Mobile Money access.`,
        },
      ];

  const schemas = [
    buildItemListSchema({
      name: topic.h1,
      description: topic.metaDescription,
      url: `/translated-movies/${topic.slug}`,
      movies,
      total: movies.length,
    }),
    buildBreadcrumbSchema([
      { name: 'Home', url: '/' },
      { name: 'Translated Movies', url: '/translated-movies' },
      { name: topic.h1, url: `/translated-movies/${topic.slug}` },
    ]),
    buildFaqSchema(faqs),
  ].filter(Boolean);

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
              <li><Link href="/translated-movies" style={{ color: 'var(--text3)', fontSize: '13px', textDecoration: 'none' }}>Translated Movies</Link></li>
              <li style={{ color: 'var(--text3)', fontSize: '13px' }}>/</li>
              <li><span style={{ color: 'var(--text2)', fontSize: '13px' }}>{topic.badge}</span></li>
            </ol>
          </nav>

          <span style={{ display: 'inline-block', background: 'rgba(229,9,20,0.18)', color: '#ff6b72', padding: '4px 12px', borderRadius: '999px', fontSize: '11px', fontWeight: '800', letterSpacing: '0.8px', textTransform: 'uppercase', marginBottom: '10px' }}>
            {topic.badge} · {movies.length} Titles
          </span>

          <h1 style={{ fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: '900', margin: '0 0 12px', color: '#fff', letterSpacing: '-0.5px' }}>
            {topic.h1}
          </h1>

          <p style={{ fontSize: '15px', color: 'var(--text2)', margin: '0 0 18px', maxWidth: '780px', lineHeight: '1.7' }}>
            {topic.intro}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
            {topic.ctaHref && (
              <Link href={topic.ctaHref} className="gms-btn gms-btn--primary" style={{ padding: '9px 18px', fontSize: '13px', fontWeight: '800' }}>
                {topic.ctaLabel}
              </Link>
            )}
            <Link href="/vj/vj-junior" className="gms-btn gms-btn--ghost" style={{ padding: '9px 16px', fontSize: '13px' }}>
              VJ Junior Hub
            </Link>
            <Link href="/vj/vj-ice-p" className="gms-btn gms-btn--ghost" style={{ padding: '9px 16px', fontSize: '13px' }}>
              VJ Ice P Hub
            </Link>
            <Link href="/downloads" className="gms-btn gms-btn--ghost" style={{ padding: '9px 16px', fontSize: '13px' }}>
              Free Movies &amp; APK
            </Link>
          </div>
        </div>

        <PaginatedMovieGrid title="" initialMovies={movies} totalCount={movies.length} />

        <section style={{ maxWidth: '1150px', margin: '40px auto 0', padding: '0 40px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '800', color: '#fff', margin: '0 0 14px' }}>
            More Popular Translated Movie Searches (2026)
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '28px' }}>
            {CURATED_TOPIC_HUBS.filter((other) => other.slug !== topic.slug).map((other) => (
              <Link
                key={other.slug}
                href={`/translated-movies/${other.slug}`}
                style={{
                  background: 'var(--bg2)',
                  border: '1px solid rgba(255,255,255,0.09)',
                  color: 'var(--text2)',
                  padding: '7px 13px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '600',
                  textDecoration: 'none',
                }}
              >
                {other.h1}
              </Link>
            ))}
            {VJ_HUBS.slice(0, 6).map((vj) => (
              <Link
                key={vj.slug}
                href={`/vj/${vj.slug}`}
                style={{
                  background: 'rgba(229,9,20,0.08)',
                  border: '1px solid rgba(229,9,20,0.22)',
                  color: '#fff',
                  padding: '7px 13px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: '600',
                  textDecoration: 'none',
                }}
              >
                {vj.name} Movies
              </Link>
            ))}
          </div>

          <div style={{ background: 'var(--bg2)', borderRadius: '12px', padding: '24px', border: '1px solid rgba(255,255,255,0.07)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: '700', color: '#fff', margin: '0 0 16px' }}>
              Frequently Asked Questions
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
