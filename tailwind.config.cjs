/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        lindo: {
          bg: 'var(--shell-bg)',
          rail: 'var(--shell-rail)',
          panel: 'var(--shell-panel)',
          card: 'var(--shell-card)',
          hover: 'var(--shell-hover)',
          border: 'var(--shell-border)',
          accent: 'var(--shell-accent)',
          accentSoft: 'var(--shell-accent-soft)',
          accentFg: 'var(--shell-accent-fg)'
        }
      },
      fontFamily: {
        sans: ['"Microsoft YaHei UI"', '"Segoe UI"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
}
