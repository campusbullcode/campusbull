// Runs after `vite build`: writes dist/<slug>/index.html for every SEO landing page, with that page's own
// <title>, description, canonical, social tags, structured data and visible content, so crawlers that do not
// run JavaScript still get real pages. React replaces the static content as soon as the app loads.
import fs from 'node:fs'
import path from 'node:path'
import { SEO_PAGES, SITE, renderSeoBodyHtml, faqJsonLd, breadcrumbJsonLd } from '../src/constants/seoPages.js'

const dist = path.resolve('dist')
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

function swap(html, pattern, replacement, label) {
  if (!pattern.test(html)) throw new Error(`prerender-seo: could not find ${label} in dist/index.html`)
  return html.replace(pattern, () => replacement)
}

for (const page of SEO_PAGES) {
  const url = `${SITE}/${page.slug}`
  let html = template
  html = swap(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`, '<title>')
  html = swap(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(page.description)}" />`, 'description')
  html = swap(html, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`, 'canonical')
  html = swap(html, /<link\s+rel="alternate"\s+hreflang="en-in"\s+href="[^"]*"\s*\/?>/, `<link rel="alternate" hreflang="en-in" href="${url}" />`, 'hreflang')
  html = swap(html, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(page.title)}" />`, 'og:title')
  html = swap(html, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(page.description)}" />`, 'og:description')
  html = swap(html, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${url}" />`, 'og:url')
  html = swap(html, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${esc(page.title)}" />`, 'twitter:title')
  html = swap(html, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${esc(page.description)}" />`, 'twitter:description')

  // The home page's structured data (FAQ, HowTo, ...) describes the home page, not this one.
  const ld = [faqJsonLd(page), breadcrumbJsonLd(page)]
    .map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '')
  html = swap(html, /<\/head>/, `${ld}\n</head>`, '</head>')

  html = swap(html, /<div id="root"><\/div>/, `<div id="root">${renderSeoBodyHtml(page)}</div>`, '#root')

  const dir = path.join(dist, page.slug)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.html'), html)
}
console.log(`prerender-seo: wrote ${SEO_PAGES.length} pages`)
