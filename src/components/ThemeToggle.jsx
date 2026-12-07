import { useTheme } from '../context/ThemeContext'

// Light / dark switch. `variant="row"` renders a full-width labelled row (sidebars); default is a round icon button.
export default function ThemeToggle({ variant = 'icon', className = '' }) {
  const { isDark, toggle } = useTheme()
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button
      type="button"
      className={`theme-toggle ${variant === 'row' ? 'theme-toggle-row' : ''} ${className}`}
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={!isDark}
    >
      <span className="material-icons" aria-hidden="true">{isDark ? 'light_mode' : 'dark_mode'}</span>
      {variant === 'row' && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
    </button>
  )
}
