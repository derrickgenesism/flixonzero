export default function robots() {
  const baseUrl = 'https://flixon.net';

  const allowRoutes = [
    '/',
    '/vj',
    '/vj/',
    '/translated-movies',
    '/translated-movies/',
    '/downloads',
    '/downloads/',
    '/movie/',
    '/movies',
    '/category/',
    '/series/',
    '/series',
    '/collection/',
    '/search',
    '/checkout',
  ];

  const disallowRoutes = [
    '/admin/',
    '/api/',
    '/account/',
    '/profiles/',
    '/onboarding/',
    '/force-reset/',
    '/update-password/',
    '/ip-blocked',
    '/vpn-blocked',
    '/login',
    '/reset-password',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: allowRoutes,
        disallow: disallowRoutes,
      },
      {
        userAgent: 'Googlebot',
        allow: [
          ...allowRoutes,
          '/vj/vj-junior',
          '/vj/vj-ice-p',
          '/vj/vj-emmy',
          '/vj/vj-jingo',
          '/vj/vj-mark',
          '/translated-movies/new-translated-movies-2026',
          '/translated-movies/action-movies-vj-junior-2026',
          '/translated-movies/romance-movies-vj-junior-2026',
          '/translated-movies/high-school-movies-vj-junior',
          '/translated-movies/free-translated-movies',
        ],
        disallow: disallowRoutes,
        crawlDelay: 0,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
