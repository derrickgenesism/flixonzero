import Navbar from '@/components/Navbar';
import MoviesCatalog from './MoviesCatalog';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/server';
import { VJ_HUBS, CURATED_TOPIC_HUBS, buildItemListSchema, buildBreadcrumbSchema } from '@/lib/seoCatalog';

export const metadata = {
  title: 'All Luganda Translated Movies 2026 | VJ Junior, VJ Ice P & VJ Emmy — FlixOn',
  description: 'Browse all Luganda translated movies (2026) on FlixOn Uganda. Filter by VJ Junior, VJ Ice P, VJ Emmy, VJ Jingo, action, romance, horror, comedy & free downloads.',
  keywords: ['all luganda translated movies', 'translated movies 2026', 'vj junior movies catalog', 'vj ice p movies', 'filimu enjogerere'],
  alternates: { canonical: '/movies' },
  openGraph: {
    title: 'All Luganda Translated Movies 2026 — FlixOn Uganda',
    description: 'Browse hundreds of Luganda translated movies by VJ Junior, VJ Emmy, VJ Ice P & top Ugandan VJs.',
    url: 'https://flixon.net/movies',
    type: 'website',
  },
};

export default async function MoviesPage() {
  const supabase = await createClient();
  
  // Fetch all active movies initially to pass to the client component
  const { data: movies, error } = await supabase
    .from('movies')
    .select('*')
    .neq('type', 'broken_quarantine')
    .order('created_at', { ascending: false, nullsFirst: false });

  if (error) {
    console.error('Error fetching movies for catalog:', error);
  }

  const list = movies || [];
  const schemas = [
    buildBreadcrumbSchema([
      { name: 'Home', url: '/' },
      { name: 'All Movies', url: '/movies' },
    ]),
    buildItemListSchema({
      name: 'All Luganda Translated Movies — FlixOn Uganda',
      description: metadata.description,
      url: '/movies',
      movies: list.slice(0, 24),
      total: list.length,
    }),
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <Navbar />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas) }} />
      <main style={{ paddingTop: '100px', paddingBottom: '60px', maxWidth: '1200px', margin: '0 auto', padding: '100px 24px 60px' }}>
        <h1 style={{ fontSize: 'clamp(24px, 4vw, 34px)', fontWeight: '900', marginBottom: '10px', color: '#fff' }}>
          All Luganda Translated Movies ({list.length})
        </h1>
        <p style={{ color: 'var(--text2)', fontSize: '14px', marginBottom: '16px', maxWidth: '760px', lineHeight: '1.6' }}>
          Filter the full FlixOn catalog below or jump straight to a Ugandan VJ or 2026 topic collection:
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '24px' }}>
          {VJ_HUBS.slice(0, 6).map(vj => (
            <Link key={vj.slug} href={`/vj/${vj.slug}`} style={{ background: 'rgba(229,9,20,0.12)', border: '1px solid rgba(229,9,20,0.3)', color: '#fff', padding: '5px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '700', textDecoration: 'none' }}>
              {vj.name}
            </Link>
          ))}
          {CURATED_TOPIC_HUBS.slice(0, 5).map(t => (
            <Link key={t.slug} href={`/translated-movies/${t.slug}`} style={{ background: 'var(--bg2)', border: '1px solid rgba(255,255,255,0.12)', color: 'var(--text2)', padding: '5px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '600', textDecoration: 'none' }}>
              {t.badge}
            </Link>
          ))}
        </div>
        <MoviesCatalog initialMovies={list} />
      </main>
    </div>
  );
}
