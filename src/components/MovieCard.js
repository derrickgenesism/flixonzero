import Link from 'next/link';
import Image from 'next/image';
import { firstCleanCategory } from '@/utils/categories';
import { detectMovieVJ } from '@/lib/seoCatalog';

export default function MovieCard({ id, title, type, thumbnail_url, categories, is_series }) {
  const thumb = thumbnail_url || 'https://via.placeholder.com/360x540/1a1a1a/444?text=No+Image';

  const isFree = type === 'genesis_free_movie' || (categories && (Array.isArray(categories) ? categories.includes('Free to Watch') : typeof categories === 'string' && categories.includes('Free to Watch')));
  const typeLabel = isFree ? 'Free'
    : (type === 'gsm_series' || is_series) ? 'Series'
    : 'Premium';

  const badgeClass = isFree ? 'gms-card-badge--free'
    : (type === 'gsm_series' || is_series) ? 'gms-card-badge--series'
    : 'gms-card-badge--premium';

  const firstCat = firstCleanCategory(categories);
  const vjInfo = detectMovieVJ({ title, categories });
  const href = is_series ? `/series/${id}` : `/movie/${id}`;
  const altText = vjInfo
    ? `Watch ${title} translated by ${vjInfo.name} in Luganda on FlixOn`
    : `Watch ${title} Luganda translated movie on FlixOn Uganda`;
  const subLabel = vjInfo && firstCat && !firstCat.toLowerCase().includes(vjInfo.name.toLowerCase())
    ? `${vjInfo.name} · ${firstCat}`
    : (vjInfo?.name || firstCat);

  return (
    <div className="gms-card">
      <Link href={href} className="gms-card-link" title={altText}>
        <div className="gms-card-thumb">
          <Image
            src={thumb}
            alt={altText}
            fill
            sizes="(max-width: 600px) 50vw, (max-width: 1024px) 33vw, 20vw"
            style={{ objectFit: 'cover' }}
            unoptimized
          />

          <div className="gms-card-overlay">
            <div className="gms-card-play">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="12" r="11" fill="rgba(229,9,20,0.9)" />
                <path d="M10 8L16 12L10 16V8Z" fill="white" />
              </svg>
            </div>
          </div>

          {type && (
            <div className={`gms-card-badge ${badgeClass}`}>
              {typeLabel}
            </div>
          )}
        </div>

        <div className="gms-card-info">
          <h3 className="gms-card-title">{title}</h3>
          {subLabel && (
            <p style={{ margin: '3px 0 0', fontSize: '11px', color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {subLabel}
            </p>
          )}
        </div>
      </Link>
    </div>
  );
}
