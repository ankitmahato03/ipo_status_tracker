// Turns the pages listed in src/site/content.js into a multi-page build:
//   - fills each page's <head> (title, description, canonical, Open Graph,
//     JSON-LD) and the shared header/footer placeholders
//   - writes site/<page>/index.html to dist/<page>/index.html
//   - emits robots.txt and sitemap.xml
// Placeholders: <!--seo-head-->, <!--site-header-->, <!--site-footer-->, <!--faq-list-->.
import path from 'node:path'
import {
  FAQ_PAGE_FAQ,
  FOOTER_LINKS,
  HOME_FAQ,
  NAV_LINKS,
  PAGES,
  SITE_NAME,
} from '../src/site/content.js'

const SITE_DIR = 'site/'

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

function jsonLd(data) {
  // "<" is escaped so the JSON can never close the <script> element.
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
}

function faqPage(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }
}

function structuredData(page, siteUrl) {
  const url = siteUrl + page.path
  if (page.path === '/') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        url,
        inLanguage: 'en-IN',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url,
        description: page.description,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
      faqPage(HOME_FAQ),
    ]
  }
  const name = NAV_LINKS.concat(FOOTER_LINKS).find((link) => link.path === page.path)?.label ?? page.title
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl + '/' },
        { '@type': 'ListItem', position: 2, name, item: url },
      ],
    },
  ]
  if (page.path === '/faq/') data.push(faqPage(FAQ_PAGE_FAQ))
  return data
}

function headTags(page, siteUrl) {
  const url = siteUrl + page.path
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    page.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    '<meta name="theme-color" content="#1e3a8a" />',
  ]
  if (!page.noindex) {
    tags.push(
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
      `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
      `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
      `<meta property="og:url" content="${url}" />`,
      '<meta property="og:locale" content="en_IN" />',
      '<meta name="twitter:card" content="summary" />',
      ...structuredData(page, siteUrl).map(jsonLd),
    )
  }
  return tags.join('\n    ')
}

function navLink({ path: href, label }, current, className) {
  const active = href === current
  return `<a href="${href}" class="${className}${active ? ' font-semibold underline underline-offset-4' : ''}"${active ? ' aria-current="page"' : ''}>${escapeHtml(label)}</a>`
}

function headerHtml(page) {
  const links = NAV_LINKS.map((link) => navLink(link, page.path, 'rounded px-2 py-1 hover:bg-white/10')).join('\n          ')
  return `<header class="bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-800 text-white">
      <div class="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <a href="/" class="text-lg font-bold tracking-tight">${escapeHtml(SITE_NAME)}</a>
        <nav aria-label="Main" class="-mx-2 flex flex-wrap gap-x-1 gap-y-1 text-sm text-blue-50">
          ${links}
        </nav>
      </div>
    </header>`
}

function footerHtml(page) {
  const links = FOOTER_LINKS.map((link) => navLink(link, page.path, 'hover:text-slate-900 hover:underline')).join('\n          ')
  return `<footer class="border-t border-slate-200 bg-white">
      <div class="mx-auto max-w-4xl space-y-3 px-4 py-6 text-xs text-slate-500 sm:px-6">
        <nav aria-label="Footer" class="flex flex-wrap gap-x-4 gap-y-2">
          ${links}
        </nav>
        <p>Data comes directly from the selected registrar. PANs and results are not stored.</p>
        <p>Not affiliated with KFin Technologies, MUFG Intime, SEBI or any stock exchange.</p>
      </div>
    </footer>`
}

function faqListHtml() {
  return FAQ_PAGE_FAQ.map(
    ({ q, a }) => `<details class="faq-item">
          <summary>${escapeHtml(q)}</summary>
          <p>${escapeHtml(a)}</p>
        </details>`,
  ).join('\n        ')
}

function sitemapXml(siteUrl) {
  const today = new Date().toISOString().slice(0, 10)
  const urls = PAGES.filter((page) => !page.noindex).map(
    (page) => `  <url>
    <loc>${siteUrl}${page.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`,
  )
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`
}

function robotsTxt(siteUrl) {
  return `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${siteUrl}/sitemap.xml
`
}

export default function sitePlugin({ siteUrl }) {
  siteUrl = siteUrl.replace(/\/+$/, '')
  let root = process.cwd()

  function pageForFile(filename) {
    const rel = path.relative(root, filename).split(path.sep).join('/')
    return PAGES.find((page) => page.file === rel)
  }

  return {
    name: 'site-pages',

    config(config) {
      root = path.resolve(config.root ?? process.cwd())
      return {
        build: {
          rollupOptions: {
            // Keys name the JS chunks: index.html -> "index", site/faq/index.html -> "faq".
            input: Object.fromEntries(
              PAGES.map((page) => [
                page.file.replace(SITE_DIR, '').replace(/(\/index)?\.html$/, ''),
                path.resolve(root, page.file),
              ]),
            ),
          },
        },
      }
    },

    // Dev server: serve /faq/ from site/faq/index.html, as the build does.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url.split('?')[0]
        const page = PAGES.find((p) => p.file.startsWith(SITE_DIR) && (p.path === url || p.path === url + '/'))
        if (page) req.url = '/' + page.file
        next()
      })
    },

    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = pageForFile(ctx.filename)
        if (!page) return html
        return html
          .replace('<!--seo-head-->', headTags(page, siteUrl))
          .replace('<!--site-header-->', headerHtml(page))
          .replace('<!--site-footer-->', footerHtml(page))
          .replace('<!--faq-list-->', faqListHtml())
      },
    },

    generateBundle: {
      // After Vite's HTML plugin has added the pages to the bundle.
      order: 'post',
      handler(_options, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.fileName.startsWith(SITE_DIR) && file.fileName.endsWith('.html')) {
            file.fileName = file.fileName.slice(SITE_DIR.length)
          }
        }
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(siteUrl) })
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(siteUrl) })
      },
    },
  }
}
