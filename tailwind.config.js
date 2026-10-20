/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Consolas', 'monospace'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        term: {
          bg: '#0d1117',
          panel: '#161b22',
          card: '#1c2128',
          border: '#30363d',
          hover: '#21262d',
          green: '#3fb950',
          cyan: '#58a6ff',
          amber: '#d29922',
          red: '#f85149',
          purple: '#bc8cff',
          text: '#c9d1d9',
          muted: '#8b949e',
        }
      },
      boxShadow: {
        'glow-green': '0 0 15px rgba(63, 185, 80, 0.25)',
        'glow-cyan': '0 0 15px rgba(88, 166, 255, 0.25)',
        'glow-amber': '0 0 15px rgba(210, 153, 34, 0.25)',
      }
    },
  },
  plugins: [],
}
