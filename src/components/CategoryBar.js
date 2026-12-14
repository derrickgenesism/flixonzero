'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { cleanCategories } from '@/utils/categories';

function CategoryList({ categories }) {
  const searchParams = useSearchParams();
  const currentCategory = searchParams.get('category') || 'All';
  
  const cleanCats = useMemo(() => cleanCategories(categories), [categories]);

  return (
    <div className="gms-category-bar">
      <div className="gms-category-scroll">
        <Link 
          href="/"
          className={`gms-cat-btn ${currentCategory === 'All' ? 'active' : ''}`}
          style={{ textDecoration: 'none' }}
        >
          All
        </Link>
        {cleanCats.map(cat => (
          <Link 
            key={cat}
            href={`/?category=${encodeURIComponent(cat)}`}
            className={`gms-cat-btn ${currentCategory === cat ? 'active' : ''}`}
            style={{ textDecoration: 'none' }}
          >
            {cat}
          </Link>
        ))}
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
