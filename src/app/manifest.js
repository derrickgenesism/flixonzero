export default function manifest() {
  return {
    id: '/',
    name: 'FlixOn Uganda',
    short_name: 'FlixOn',
    description: 'FlixOn - Watch VJ translated movies, Live Ugandan TV & Radio',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#0a0a0a',
    theme_color: '#e50914',
    prefer_related_applications: false,
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable',
      },
    ],
  };
}
