import { useEffect, useRef } from 'react'

// "Pulse field": a restrained, interactive canvas backdrop.
//  • a dot grid whose dots swell and take the accent colour near the pointer
//  • an expanding ripple on every click / tap that lights the dots as the wave passes
//  • three large glow orbs drifting slowly, with a light parallax toward the pointer
// Colours come from CSS variables (--bg-orb-*, --bg-dot, --bg-accent), so it follows the light/dark theme.
// Cheap by design: DPR capped, one rAF loop, paused while the tab is hidden, static when the user prefers reduced motion.

const GRID = 36              // dot spacing in CSS px
const HOVER_R = 110          // pointer influence radius
const RIPPLE_SPEED = 420     // px / second
const RIPPLE_LIFE = 1.4      // seconds
const RIPPLE_BAND = 34       // width of the lit ring

const readVar = (name, fallback) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}
const rgbOf = (s) => s.split(',').map(n => parseFloat(n))

export default function AmbientBackground({ className = '', intensity = 1 }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia?.('(pointer: coarse)').matches

    let w = 0, h = 0, dpr = 1, raf = 0, last = performance.now(), t = 0, running = true
    const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false }
    const parallax = { x: 0, y: 0 }
    const ripples = []
    let colors = null

    const loadColors = () => {
      colors = {
        orbs: [rgbOf(readVar('--bg-orb-1', '211,47,47')), rgbOf(readVar('--bg-orb-2', '248,189,42')), rgbOf(readVar('--bg-orb-3', '99,102,241'))],
        orbAlpha: parseFloat(readVar('--bg-orb-alpha', '0.2')) * intensity,
        dot: rgbOf(readVar('--bg-dot', '229,226,227')),
        dotAlpha: parseFloat(readVar('--bg-dot-alpha', '0.16')),
        accent: rgbOf(readVar('--bg-accent', '255,179,172')),
      }
    }

    const resize = () => {
      const r = canvas.parentElement.getBoundingClientRect()
      w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height))
      dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (reduce) draw(0)
    }

    const orbDefs = [
      { fx: 0.18, fy: 0.22, r: 0.52, sx: 0.00004, sy: 0.00005, ph: 0.0, depth: 26 },
      { fx: 0.84, fy: 0.18, r: 0.44, sx: 0.00005, sy: 0.00004, ph: 2.1, depth: -34 },
      { fx: 0.55, fy: 0.92, r: 0.58, sx: 0.00004, sy: 0.00005, ph: 4.2, depth: 18 },
    ]

    function draw(dt) {
      t += dt * 1000
      ctx.clearRect(0, 0, w, h)
      if (!colors) loadColors()

      // pointer easing + parallax
      pointer.x += (pointer.tx - pointer.x) * 0.22; pointer.y += (pointer.ty - pointer.y) * 0.22
      const px = pointer.active ? (pointer.x / w - 0.5) : 0, py = pointer.active ? (pointer.y / h - 0.5) : 0
      parallax.x += (px - parallax.x) * 0.05; parallax.y += (py - parallax.y) * 0.05

      // 1) drifting glow orbs
      const base = Math.max(w, h)
      orbDefs.forEach((o, i) => {
        const cx = w * o.fx + Math.sin(t * o.sx + o.ph) * w * 0.07 + parallax.x * o.depth * 4
        const cy = h * o.fy + Math.cos(t * o.sy + o.ph) * h * 0.07 + parallax.y * o.depth * 4
        const rad = base * o.r
        const [r, g, b] = colors.orbs[i]
        const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad)
        grd.addColorStop(0, `rgba(${r},${g},${b},${colors.orbAlpha})`)
        grd.addColorStop(1, `rgba(${r},${g},${b},0)`)
        ctx.fillStyle = grd
        ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2)
      })

      // 2) soft glow under the pointer
      if (pointer.active && !coarse) {
        const [r, g, b] = colors.accent
        const grd = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 150)
        grd.addColorStop(0, `rgba(${r},${g},${b},${0.07 * intensity})`)
        grd.addColorStop(1, `rgba(${r},${g},${b},0)`)
        ctx.fillStyle = grd
        ctx.fillRect(pointer.x - 150, pointer.y - 150, 300, 300)
      }

      // 3) ripples (age them)
      for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].age += dt; if (ripples[i].age > RIPPLE_LIFE) ripples.splice(i, 1) }

      // 4) dot grid
      const [dr, dg, db] = colors.dot, [ar, ag, ab] = colors.accent
      const cols = Math.ceil(w / GRID) + 1, rows = Math.ceil(h / GRID) + 1
      const offX = (w - (cols - 1) * GRID) / 2, offY = (h - (rows - 1) * GRID) / 2
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = offX + i * GRID + parallax.x * -10, y = offY + j * GRID + parallax.y * -10
          let k = 0
          if (pointer.active && !coarse) {
            const d = Math.hypot(x - pointer.x, y - pointer.y)
            if (d < HOVER_R) { const f = 1 - d / HOVER_R; k = f * f }
          }
          for (let n = 0; n < ripples.length; n++) {
            const rp = ripples[n], radius = rp.age * RIPPLE_SPEED
            const delta = Math.abs(Math.hypot(x - rp.x, y - rp.y) - radius)
            if (delta < RIPPLE_BAND) k += (1 - delta / RIPPLE_BAND) * (1 - rp.age / RIPPLE_LIFE) * 0.7
          }
          k = Math.min(1, k)
          const alpha = colors.dotAlpha + k * (0.46 - colors.dotAlpha) * intensity
          const rad = 1.0 + k * 1.3
          const cr = Math.round(dr + (ar - dr) * k), cg = Math.round(dg + (ag - dg) * k), cb = Math.round(db + (ab - db) * k)
          ctx.fillStyle = `rgba(${cr},${cg},${cb},${alpha})`
          ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill()
        }
      }
    }

    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (!running) return
      draw(dt)
    }

    const onMove = (e) => { pointer.tx = e.clientX - canvas.getBoundingClientRect().left; pointer.ty = e.clientY - canvas.getBoundingClientRect().top; if (!pointer.active) { pointer.x = pointer.tx; pointer.y = pointer.ty } pointer.active = true }
    const onLeave = () => { pointer.active = false }
    const onDown = (e) => {
      const r = canvas.getBoundingClientRect()
      if (ripples.length > 5) ripples.shift()
      ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, age: 0 })
    }
    const onVis = () => { running = !document.hidden; last = performance.now() }

    loadColors()
    resize()
    const ro = new ResizeObserver(resize); ro.observe(canvas.parentElement)
    // re-read colours when the theme flips
    const mo = new MutationObserver(() => { loadColors(); if (reduce) draw(0) })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    if (!reduce) {
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown, { passive: true })
      document.documentElement.addEventListener('pointerleave', onLeave)
      document.addEventListener('visibilitychange', onVis)
      raf = requestAnimationFrame(loop)
    }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect()
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown)
      document.documentElement.removeEventListener('pointerleave', onLeave); document.removeEventListener('visibilitychange', onVis)
    }
  }, [intensity])

  return <canvas ref={ref} className={`ambient-bg ${className}`} aria-hidden="true" />
}
