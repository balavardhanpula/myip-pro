import { BRAND, ORIGIN, ROUTES, type Route } from './routes.ts'

/** Marks the block the build rewrites for each tool page. */
export const SEO_START = '<!-- seo -->'
export const SEO_END = '<!-- /seo -->'

const esc = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

/** Title, description, canonical, Open Graph and Twitter tags for a page. */
export function headTags(route: Route) {
  const url = ORIGIN + route.path
  const title = esc(route.title)
  const description = esc(route.description)
  return [
    SEO_START,
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${route.noindex ? 'noindex, follow' : 'index, follow'}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(BRAND)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${ORIGIN}/icon-512.png" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    SEO_END,
  ].join('\n    ')
}

/** Structured data describing the app, for search results. */
export function jsonLd() {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: BRAND,
    url: ORIGIN + '/',
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    description: ROUTES.overview.description,
    featureList: [
      'Public IPv4 and IPv6 address',
      'Internet speed test with bufferbloat and RPM',
      'WebRTC leak test',
      'VPN and proxy check',
      'DNS-over-HTTPS benchmark',
      'IPv6 readiness test',
    ],
  })
}

/** Replace the marked block in built HTML with the tags for a page. */
export function withRoute(html: string, route: Route) {
  const start = html.indexOf(SEO_START)
  const end = html.indexOf(SEO_END)
  if (start < 0 || end < start) throw Error('SEO markers missing')
  return (
    html.slice(0, start) + headTags(route) + html.slice(end + SEO_END.length)
  )
}

export function sitemap(lastmod: string) {
  const urls = Object.values(ROUTES)
    .filter((r) => !r.noindex)
    .map(
      (r) =>
        `  <url><loc>${ORIGIN + r.path}</loc><lastmod>${lastmod}</lastmod></url>`,
    )
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

export function robots() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
}
