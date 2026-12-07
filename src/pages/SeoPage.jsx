import { useEffect } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { SITE, seoPageBySlug, faqJsonLd, breadcrumbJsonLd } from '../constants/seoPages'
import ThemeToggle from '../components/ThemeToggle'
import './SeoPage.css'

// Sets <title>, description, canonical and social tags for the page, and restores the defaults on leave.
function useHead(page) {
  useEffect(() => {
    const url = `${SITE}/${page.slug}`
    const prevTitle = document.title
    const touched = []
    const setMeta = (selector, create, attr, value) => {
      let el = document.head.querySelector(selector)
      if (!el) { el = create(); document.head.appendChild(el); touched.push({ el, created: true }) }
      else touched.push({ el, attr, prev: el.getAttribute(attr) })
      el.setAttribute(attr, value)
    }
    const meta = (key, value, by = 'name') => setMeta(`meta[${by}="${key}"]`, () => { const m = document.createElement('meta'); m.setAttribute(by, key); return m }, 'content', value)

    document.title = page.title
    meta('description', page.description)
    meta('og:title', page.title, 'property')
    meta('og:description', page.description, 'property')
    meta('og:url', url, 'property')
    meta('twitter:title', page.title)
    meta('twitter:description', page.description)
    setMeta('link[rel="canonical"]', () => { const l = document.createElement('link'); l.rel = 'canonical'; return l }, 'href', url)

    const ld = [faqJsonLd(page), breadcrumbJsonLd(page)].map(obj => {
      const s = document.createElement('script')
      s.type = 'application/ld+json'
      s.dataset.seoPage = '1'
      s.textContent = JSON.stringify(obj)
      document.head.appendChild(s)
      return s
    })

    return () => {
      document.title = prevTitle
      ld.forEach(s => s.remove())
      touched.forEach(t => (t.created ? t.el.remove() : t.el.setAttribute(t.attr, t.prev ?? '')))
    }
  }, [page])
}

export default function SeoPage() {
  const slug = useLocation().pathname.replace(/^\/+|\/+$/g, '')
  const page = seoPageBySlug[slug]
  if (!page) return <Navigate to="/" replace />
  return <SeoPageView page={page} />
}

function SeoPageView({ page }) {
  useHead(page)
  return (
    <div className="seo-page">
      <header className="seo-head">
        <Link to="/" className="seo-brand">Campus <span>Bull</span></Link>
        <div className="seo-head-actions">
          <ThemeToggle />
          <Link to="/login" className="seo-btn">Sign in / Sign up</Link>
        </div>
      </header>

      <main className="seo-main">
        <h1>{page.h1}</h1>
        <p className="seo-intro">{page.intro}</p>
        <Link to="/login" className="seo-btn seo-btn-lg">Create a free account</Link>

        {page.sections.map(s => (
          <section key={s.h2}>
            <h2>{s.h2}</h2>
            <ul>{s.points.map(p => <li key={p}>{p}</li>)}</ul>
          </section>
        ))}

        <section>
          <h2>Frequently asked questions</h2>
          {page.faqs.map(f => (
            <div key={f.q} className="seo-faq">
              <h3>{f.q}</h3>
              <p>{f.a}</p>
            </div>
          ))}
        </section>

        <section>
          <h2>Explore more</h2>
          <ul className="seo-related">
            {page.related.map(r => (
              <li key={r}><Link to={`/${r}`}>{seoPageBySlug[r].h1}</Link></li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
