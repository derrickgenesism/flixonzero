import { NextResponse } from 'next/server';
import { SITE_URL, findVjHubBySlug } from '@/lib/seoCatalog';

export async function GET(request, { params }) {
  const { slug } = await params;
  const decoded = decodeURIComponent(String(slug || '')).replace(/\/+$/, '').trim();

  const vj = findVjHubBySlug(decoded.replace(/-/g, ' ')) || findVjHubBySlug(decoded);
  if (vj) {
    return NextResponse.redirect(`${SITE_URL}/vj/${vj.slug}`, 301);
  }

  const normalizedTag = decoded
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

  if (normalizedTag) {
    return NextResponse.redirect(`${SITE_URL}/category/${encodeURIComponent(normalizedTag)}`, 301);
  }

  return NextResponse.redirect(`${SITE_URL}/vj`, 301);
}
