import { NextResponse } from 'next/server';
import { getCachedMovies } from '@/lib/cache';
import { SITE_URL, findMovieByLegacySlug, findVjHubBySlug } from '@/lib/seoCatalog';

export async function GET(request, { params }) {
  const { slug } = await params;
  const cleanSlug = decodeURIComponent(String(slug || '')).replace(/\/+$/, '').trim();

  try {
    const movies = await getCachedMovies();
    const matched = findMovieByLegacySlug(movies, cleanSlug);
    if (matched) {
      return NextResponse.redirect(`${SITE_URL}/movie/${matched.id}`, 301);
    }
  } catch (err) {
    console.error('[Legacy /video redirect]', err?.message);
  }

  // Fallback to matching VJ hub or clean movie search
  const vjMatch = cleanSlug.match(/(vj[-_\s]?[a-z0-9]+|ice[-_\s]?p)/i);
  if (vjMatch?.[1]) {
    const vj = findVjHubBySlug(vjMatch[1].replace(/[-_]+/g, ' '));
    if (vj) {
      return NextResponse.redirect(`${SITE_URL}/vj/${vj.slug}`, 301);
    }
  }

  const searchQuery = cleanSlug
    .replace(/\b(vj|jr|ice|p|emmy|jingo|ulio|soul|mark|1080p|2025|2026|1|2|3)\b/gi, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (searchQuery) {
    return NextResponse.redirect(`${SITE_URL}/search?q=${encodeURIComponent(searchQuery)}`, 301);
  }

  return NextResponse.redirect(`${SITE_URL}/movies`, 301);
}
