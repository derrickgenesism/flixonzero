import { Inter } from "next/font/google";
import "./globals.css";
import MobileBottomNav from "@/components/MobileBottomNav";
import NextTopLoader from 'nextjs-toploader';
import PWAInstallPrompt from "@/components/PWAInstallPrompt";
import ServiceWorkerRegistrar from "@/components/ServiceWorkerRegistrar";
import AffiliateTracker from "@/components/AffiliateTracker";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import Link from 'next/link';
import React from 'react';

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata = {
  metadataBase: new URL('https://flixon.net'),
  title: {
    default: 'FlixOn Uganda — New Luganda Translated Movies 2026 | VJ Junior, VJ Ice P & VJ Emmy',
    template: '%s | FlixOn Uganda',
  },
  description: 'FlixOn is Uganda\'s #1 streaming platform for Luganda translated movies (2026). Watch or download new Hollywood & Bollywood films translated by VJ Junior, VJ Ice P, VJ Emmy, and VJ Jingo.',
  verification: {
    google: 'google0d3c8de0c5c6f796',
  },
  keywords: [
    'translated movies by vj junior', 'new translated movies 2026', 'translated movies by vj junior 2026',
    'translated movies by vj ice p', 'movies translated in luganda by ice p', 'new translated movies by vj ice p',
    'free translated movies in luganda', 'best translated movies', 'munowatch translated movies',
    'munowatch movies by vj junior 2026', 'free translated movies app apk', 'vj luganda translated movies app',
    'action movies by vj junior 2026', 'best movies by vj junior 2026 romance', 'horror movies by vj junior 2026',
    'high school movies by vj junior 18 years', 'luganda translated movie serie',
    'VJ Junior movies', 'VJ Emmy movies', 'VJ Ice P movies', 'VJ Jingo movies',
    'VJ Mark movies', 'filimu enjogerere', 'luganda translated movies', 'download filimu enjogerere',
    'watch movies Uganda', 'FlixOn Uganda', 'FlixOn movies', 'Uganda movies online',
  ],
  alternates: {
    canonical: 'https://flixon.net',
    languages: {
      'en-UG': 'https://flixon.net',
      'lg': 'https://flixon.net',
      'x-default': 'https://flixon.net',
    },
  },
  openGraph: {
    type: 'website',
    siteName: 'FlixOn Uganda',
    locale: 'en_UG',
    title: 'FlixOn Uganda — New Luganda Translated Movies 2026 | VJ Junior & VJ Ice P',
    description: 'Uganda\'s #1 platform for Luganda translated movies. Stream or download new 2026 films voiced by VJ Junior, VJ Ice P, VJ Emmy & VJ Jingo.',
    images: [{ url: '/logo.png', width: 1200, height: 630, alt: 'FlixOn Uganda - Luganda Translated Movies 2026' }],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@FlixOnUganda',
    title: 'FlixOn Uganda — New Luganda Translated Movies 2026',
    description: 'Uganda\'s #1 platform for VJ translated movies in Luganda.',
    images: ['/logo.png'],
  },
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const VJ_CATEGORIES = [
  { name: 'VJ Junior', href: '/vj/vj-junior' },
  { name: 'VJ Ice P', href: '/vj/vj-ice-p' },
  { name: 'VJ Emmy', href: '/vj/vj-emmy' },
  { name: 'VJ Jingo', href: '/vj/vj-jingo' },
  { name: 'VJ Mark', href: '/vj/vj-mark' },
  { name: 'VJ Soul', href: '/vj/vj-soul' },
  { name: 'VJ Ulio', href: '/vj/vj-ulio' },
];

const GENRE_CATEGORIES = [
  { name: 'Action', slug: 'Action' },
  { name: 'Romance', slug: 'Romance' },
  { name: 'Horror', slug: 'Horror' },
  { name: 'Comedy', slug: 'Comedy' },
  { name: 'Drama', slug: 'Drama' },
  { name: 'Thriller', slug: 'Thriller' },
  { name: 'Adventure', slug: 'Adventure' },
  { name: 'Animation', slug: 'Animation' },
];

const GLOBAL_SEO_GRAPH = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://flixon.net/#organization',
      name: 'FlixOn Uganda',
      alternateName: ['FlixOn', 'FlixOn Movies Uganda', 'FlixOn TV'],
      url: 'https://flixon.net',
      logo: {
        '@type': 'ImageObject',
        url: 'https://flixon.net/logo.png',
      },
      areaServed: {
        '@type': 'Country',
        name: 'Uganda',
      },
    },
    {
      '@type': 'WebSite',
      '@id': 'https://flixon.net/#website',
      name: 'FlixOn Uganda — Luganda Translated Movies',
      alternateName: ['FlixOn', 'Filimu Enjogerere', 'FlixOn Luganda Movies'],
      url: 'https://flixon.net',
      inLanguage: 'en-UG',
      publisher: { '@id': 'https://flixon.net/#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: 'https://flixon.net/search?q={search_term_string}',
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en-UG"
      className={`${inter.variable} antialiased`}
    >
      <head>
        <meta name="theme-color" content="#0a0a0a" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="FlixOn Uganda" />
        <link rel="apple-touch-icon" href="/icon-192x192.png" />
        <meta name="geo.region" content="UG" />
        <meta name="geo.placename" content="Uganda" />
        <meta name="language" content="English" />
      </head>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(GLOBAL_SEO_GRAPH) }}
        />
        <ServiceWorkerRegistrar />
        <NextTopLoader
          color="#e50914"
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #e50914,0 0 5px #e50914"
        />
        <React.Suspense fallback={null}>
          <AffiliateTracker />
          <AnalyticsTracker />
        </React.Suspense>
        {children}
        {/* SEO Internal Linking Footer — Critical for Google authority passing */}
        <footer aria-label="Site navigation" style={{ background: 'var(--bg2)', borderTop: '1px solid rgba(255,255,255,0.07)', padding: '32px 40px 80px' }}>
          <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px 48px', marginBottom: '24px' }}>
              <div>
                <p style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--acc)', marginBottom: '12px', margin: '0 0 12px' }}>VJ Translators</p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {VJ_CATEGORIES.map(vj => (
                    <li key={vj.href}>
                      <Link href={vj.href} style={{ color: 'var(--text3)', fontSize: '13px', textDecoration: 'none' }}>
                        {vj.name} Translated Movies
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link href="/vj" style={{ color: 'var(--acc)', fontSize: '13px', fontWeight: '700', textDecoration: 'none' }}>
                      All Ugandan VJs →
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <p style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--acc)', margin: '0 0 12px' }}>Browse by Genre</p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {GENRE_CATEGORIES.map(g => (
                    <li key={g.slug}>
                      <Link href={`/category/${encodeURIComponent(g.slug)}`} style={{ color: 'var(--text3)', fontSize: '13px', textDecoration: 'none' }}>
                        {g.name} Movies
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--acc)', margin: '0 0 12px' }}>2026 Translated Hubs</p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[
                    { label: 'New Translated Movies 2026', href: '/translated-movies/new-translated-movies-2026' },
                    { label: 'Best Translated Movies', href: '/translated-movies/best-translated-movies' },
                    { label: 'Free Translated Movies', href: '/translated-movies/free-translated-movies' },
                    { label: 'VJ Junior Action 2026', href: '/translated-movies/action-movies-vj-junior-2026' },
                    { label: 'VJ Junior Romance 2026', href: '/translated-movies/romance-movies-vj-junior-2026' },
                    { label: 'VJ Junior High School 18+', href: '/translated-movies/high-school-movies-vj-junior' },
                    { label: 'Free Movies App APK', href: '/downloads' },
                  ].map(l => (
                    <li key={l.href}>
                      <Link href={l.href} style={{ color: 'var(--text3)', fontSize: '13px', textDecoration: 'none' }}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <p style={{ fontSize: '12px', color: 'var(--text3)', margin: 0 }}>
                © {new Date().getFullYear()} FlixOn Uganda — Uganda&apos;s #1 VJ Translated Movie Streaming Platform
              </p>
              <p style={{ fontSize: '12px', color: 'var(--text3)', margin: 0 }}>
                Luganda translated movies online • VJ Junior • VJ Ice P • VJ Emmy • VJ Jingo • VJ Mark
              </p>
            </div>
          </div>
        </footer>
        <PWAInstallPrompt />
        <MobileBottomNav />
      </body>
    </html>
  );
}
