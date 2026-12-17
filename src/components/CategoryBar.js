'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { cleanCategories } from '@/utils/categories';

const VJ_SLUG_MAP = {
  'vj junior': '/vj/vj-junior',
  'vj emmy': '/vj/vj-emmy',
  'vj ice p': '/vj/vj-ice-p',
  'vj jingo': '/vj/vj-jingo',
  'vj mark': '/vj/vj-mark',
  'vj soul': '/vj/vj-soul',
  'vj ulio': '/vj/vj-ulio',
  'vj ham': '/vj/vj-ham',
};

function getCategoryHref(cat) {
  const mapped = VJ_SLUG_MAP[String(cat || '').toLowerCase().trim()];
  if (mapped) return mapped;
  return `/category/${encodeURIComponent(cat)}`;
}

function CategoryList({ categories }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get('category') || 'All';
  
  const cleanCats = useMemo(() => cleanCategories(categories), [categories]);

  return (
    <div className="gms-category-bar">
      <div className="gms-category-scroll">
        <Link 
          href="/"
          className={`gms-cat-btn ${pathname === '/' && currentCategory === 'All' ? 'active' : ''}`}
          style={{ textDecoration: 'none' }}
        >
          All
        </Link>
        {cleanCats.map(cat => {
          const href = getCategoryHref(cat);
          const isActive = currentCategory === cat || pathname === href;
          return (
            <Link 
              key={cat}
              href={href}
              className={`gms-cat-btn ${isActive ? 'active' : ''}`}
              style={{ textDecoration: 'none' }}
            >
              {cat}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function CategoryBar({ categories }) {
  return (
    <Suspense fallback={<div className="gms-category-bar">Loading categories...</div>}>
      <CategoryList categories={categories} />
    </Suspense>
  );
}
