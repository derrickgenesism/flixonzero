/** @type {import('next').NextConfig} */

// Payment / subscription-state routes must NEVER be cached by the browser,
// a CDN, or a service worker.
const noStore = [
  { key: 'Cache-Control', value: 'private, no-cache, no-store, max-age=0, must-revalidate' },
  { key: 'CDN-Cache-Control', value: 'no-store' },
  { key: 'Vercel-CDN-Cache-Control', value: 'no-store' },
];

const nextConfig = {
  turbopack: {},
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      }
    ],
  },
  async redirects() {
    return [
      // Legacy WordPress high-traffic URLs -> Clean Next.js SEO hubs (301/308 permanent)
      { source: '/free-movies', destination: '/translated-movies/free-translated-movies', permanent: true },
      { source: '/free-movie', destination: '/translated-movies/free-translated-movies', permanent: true },
      { source: '/category/free-movie', destination: '/translated-movies/free-translated-movies', permanent: true },
      { source: '/category/free-movie/page/:page*', destination: '/translated-movies/free-translated-movies', permanent: true },
      { source: '/allmovies', destination: '/movies', permanent: true },
      { source: '/download', destination: '/downloads', permanent: true },
      { source: '/new-movies', destination: '/translated-movies/new-translated-movies-2026', permanent: true },
      { source: '/video', destination: '/movies', permanent: true },
      { source: '/video/:slug/feed', destination: '/video/:slug', permanent: true },
      { source: '/free-movie/:slug/feed', destination: '/free-movie/:slug', permanent: true },
      { source: '/video_tag/:slug/feed', destination: '/video_tag/:slug', permanent: true },
      { source: '/video_tag/:slug/page/:page*', destination: '/video_tag/:slug', permanent: true },
      { source: '/tag/:slug', destination: '/video_tag/:slug', permanent: true },
      { source: '/author/:slug*', destination: '/', permanent: true },
      { source: '/feed', destination: '/', permanent: true },
      { source: '/comments/feed', destination: '/', permanent: true },
      { source: '/wp-content/uploads/:path*.apk', destination: '/downloads', permanent: true },
      { source: '/home', destination: '/', permanent: true },
      { source: '/home-4', destination: '/', permanent: true },
      { source: '/home-7', destination: '/', permanent: true },
      { source: '/choose-subscription', destination: '/checkout', permanent: true },
      { source: '/choose-subscription1', destination: '/checkout', permanent: true },
      { source: '/sub', destination: '/checkout', permanent: true },
      { source: '/product/:slug*', destination: '/checkout', permanent: true },
      { source: '/create-account', destination: '/login', permanent: true },
      { source: '/registration', destination: '/login', permanent: true },
      { source: '/register', destination: '/login', permanent: true },
      { source: '/login-2', destination: '/login', permanent: true },
      { source: '/login-3', destination: '/login', permanent: true },
      { source: '/password-reset', destination: '/reset-password', permanent: true },
      { source: '/lost-password', destination: '/reset-password', permanent: true },
      { source: '/my-account-2', destination: '/account', permanent: true },
      { source: '/liked', destination: '/my-list', permanent: true },
      { source: '/categories', destination: '/translated-movies', permanent: true },

      // Legacy WordPress genre pages -> Category pages
      { source: '/action', destination: '/category/Action', permanent: true },
      { source: '/categories/action', destination: '/category/Action', permanent: true },
      { source: '/horror', destination: '/category/Horror', permanent: true },
      { source: '/categories/horror', destination: '/category/Horror', permanent: true },
      { source: '/sci-fi', destination: '/category/Science%20Fiction', permanent: true },
      { source: '/categories/scifi', destination: '/category/Science%20Fiction', permanent: true },
      { source: '/adventure', destination: '/category/Adventure', permanent: true },
      { source: '/categories/adventure', destination: '/category/Adventure', permanent: true },
      { source: '/categories/romance', destination: '/category/Romance', permanent: true },
      { source: '/categories/drama', destination: '/category/Drama', permanent: true },
      { source: '/categories/comedy', destination: '/category/Comedy', permanent: true },
      { source: '/categories/animation', destination: '/category/Animation', permanent: true },
      { source: '/categories/mystery', destination: '/category/Mystery', permanent: true },
      { source: '/categories/:slug', destination: '/category/:slug', permanent: true },

      // Top legacy root-level movie slugs appearing in GSC
      { source: '/sarahs-oil-vj-junior', destination: '/video/sarahs-oil-vj-junior', permanent: true },
      { source: '/sarahs-oil-vj-junior-2', destination: '/video/sarahs-oil-vj-junior', permanent: true },
      { source: '/cold-storage-2026-vj-emmy', destination: '/video/cold-storage-2026-vj-emmy', permanent: true },
      { source: '/desperate-measures-vj-junior-2025', destination: '/video/desperate-measures-vj-junior', permanent: true },
      { source: '/the-owners-vj-jingo', destination: '/video/the-owners-vj-jingo', permanent: true },
      { source: '/search-and-destroy-ice-p', destination: '/video/search-and-destroy-ice-p', permanent: true },
      { source: '/dances-with-wolves-vj-mark', destination: '/video/dances-with-wolves-vj-mark', permanent: true },
      { source: '/we-live-in-time-vj-ulio', destination: '/video/we-live-in-time-vj-ulio', permanent: true },
      { source: '/hunting-grounds-vj-soul', destination: '/video/hunting-grounds-vj-soul', permanent: true },
    ];
  },
  async headers() {
    return [
      { source: '/sw.js', headers: noStore },
      { source: '/checkout/:path*', headers: noStore },
      { source: '/account/:path*', headers: noStore },
      { source: '/api/payment/:path*', headers: noStore },
      { source: '/api/ppv/:path*', headers: noStore },
      { source: '/api/webhooks/:path*', headers: noStore },
      { source: '/api/v1/me', headers: noStore },
    ];
  },
};

export default nextConfig;
