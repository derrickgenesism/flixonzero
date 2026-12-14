'use server';

import { createClient } from '@/utils/supabase/server';
import { getCachedMovies } from '@/lib/cache';
import { findVjHubBySlug, filterMoviesByVj } from '@/lib/seoCatalog';

const PAGE_SIZE = 24;

export async function fetchMoviesPage(category, page = 0, pageSize = PAGE_SIZE) {
  const supabase = await createClient();
  const from = page * pageSize;
  const to = from + pageSize - 1;

  // VJ Translator match — searches across BOTH categories and titles case-insensitively
  const vjHub = category ? findVjHubBySlug(category) : null;
  if (vjHub) {
    const all = await getCachedMovies();
    const matched = filterMoviesByVj(all, vjHub);
    return {
      movies: matched.slice(from, to + 1),
      total: matched.length,
    };
  }

  let query = supabase
    .from('movies')
    .select('id, title, description, thumbnail_url, type, categories, release_year, created_at, actors, series_id, season_number, episode_number', { count: 'exact' })
    .neq('type', 'broken_quarantine');

  if (!category || category === 'All') {
    query = query.order('created_at', { ascending: false });
  } else if (category === 'Latest 2026' || category.toLowerCase() === 'new') {
    const all = await getCachedMovies();
    const sorted = [...all].sort((a, b) => {
      const aTagged = a.categories?.some(c => String(c).toLowerCase() === 'new') || Number(a.release_year) === 2026 ? 1 : 0;
      const bTagged = b.categories?.some(c => String(c).toLowerCase() === 'new') || Number(b.release_year) === 2026 ? 1 : 0;
      if (bTagged !== aTagged) return bTagged - aTagged;
      return (b.created_at ? new Date(b.created_at).getTime() : 0) - (a.created_at ? new Date(a.created_at).getTime() : 0);
    });
    const list = category === 'Latest 2026'
      ? sorted.filter(m => Number(m.release_year) === 2026 || /\b2026\b/.test(m.title || ''))
      : sorted;
    return {
      movies: list.slice(from, to + 1),
      total: list.length,
    };
  } else if (category === 'New Arrivals') {
    const all = await getCachedMovies();
    const now = Date.now();
    const sorted = [...all].filter(m => !m.is_coming_soon).sort((a, b) => {
      const isANew = a.categories?.some(c => c === 'New Arrival' || (c.startsWith('NewArrival:') && parseInt(c.split(':')[1], 10) > now)) ? 1 : 0;
      const isBNew = b.categories?.some(c => c === 'New Arrival' || (c.startsWith('NewArrival:') && parseInt(c.split(':')[1], 10) > now)) ? 1 : 0;
      if (isBNew !== isANew) return isBNew - isANew;
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });
    return {
      movies: sorted.slice(from, to + 1),
      total: sorted.length
    };
  } else if (category === 'Trending' || category === 'Latest' || category.includes('Latest')) {
    query = query.order('created_at', { ascending: false });
  } else if (category === 'Top Rated') {
    query = query.not('imdb_rating', 'is', null).order('imdb_rating', { ascending: false });
  } else if (category === 'Free') {
    const all = await getCachedMovies();
    const free = all.filter(m => m.type === 'genesis_free_movie' || m.categories?.includes('Free to Watch'));
    return {
      movies: free.slice(from, to + 1),
      total: free.length
    };
  } else if (category === 'Premium Exclusives') {
    query = query.eq('type', 'video').order('created_at', { ascending: false });
  } else if (category === 'Popular Series') {
    query = query.eq('type', 'gsm_series').order('created_at', { ascending: false });
  } else {
    // Real genre/VJ category
    query = query.contains('categories', [category]).order('created_at', { ascending: false });
  }

  const { data, count, error } = await query.range(from, to);
  if (error) {
    console.error('fetchMoviesPage error:', error.message);
    return { movies: [], total: 0 };
  }
  return { movies: data || [], total: count || 0 };
}

export async function searchMoviesPage(q, page = 0, pageSize = PAGE_SIZE) {
  const supabase = await createClient();
  const from = page * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await supabase
    .from('movies')
    .select('id, title, description, thumbnail_url, type, categories, release_year, created_at, actors, series_id, season_number, episode_number', { count: 'exact' })
    .neq('type', 'broken_quarantine')
    .or(`title.ilike.%${q}%,actors.ilike.%${q}%`)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    console.error('searchMoviesPage error:', error.message);
    return { movies: [], total: 0 };
  }
  return { movies: data || [], total: count || 0 };
}

export async function fetchFavoritesPage(profileId, page = 0, pageSize = PAGE_SIZE) {
  const supabase = await createClient();
  const from = page * pageSize;
  const to = from + pageSize - 1;

  const { data, count, error } = await supabase
    .from('favorites')
    .select('movie_id, created_at, movies(id, title, description, thumbnail_url, type, categories, release_year, created_at, actors, series_id, season_number, episode_number)', { count: 'exact' })
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    console.error('fetchFavoritesPage error:', error.message);
    return { movies: [], total: 0 };
  }
  
  const movies = (data || [])
    .map(f => f.movies)
    .filter(m => m && m.type !== 'broken_quarantine');
  return { movies, total: count || 0 };
}
