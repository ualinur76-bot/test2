export default function robots() {
  const base = process.env.SITE_URL || 'http://localhost:3000';
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/account', '/login', '/register', '/reset'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
