// Google Analytics 4. Does nothing until VITE_GA_ID (e.g. G-XXXXXXXXXX) is set in the build environment.
const GA_ID = import.meta.env.VITE_GA_ID

let started = false
const start = () => {
  if (started || !GA_ID || typeof document === 'undefined') return false
  started = true
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`
  document.head.appendChild(s)
  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() { window.dataLayer.push(arguments) }
  window.gtag('js', new Date())
  window.gtag('config', GA_ID, { send_page_view: false }) // page views are sent per route change below
  return true
}

// Called on every client-side route change (the app is a single-page app, so GA cannot see them on its own).
export const trackPageView = (path) => {
  if (!GA_ID) return
  start()
  window.gtag('event', 'page_view', { page_path: path, page_location: window.location.href, page_title: document.title })
}
