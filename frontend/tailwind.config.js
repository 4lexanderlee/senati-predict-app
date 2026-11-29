/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Azul primario derivado del logo SENATI (~#0B3BE6)
        primary: {
          50: '#EEF3FF',
          100: '#DCE6FF',
          200: '#BFD0FF',
          300: '#94B0FF',
          400: '#5E85FA',
          500: '#2D5CF0',
          600: '#0B3BE6',
          700: '#0A2FC0',
          800: '#0D2999',
          900: '#0F2778',
          950: '#0A1850',
        },
        // Semánticos: rendimiento Bajo / Medio / Alto (suaves, contraste AA en 700+)
        bajo: {
          50: '#FEF2F3', 100: '#FDE4E6', 200: '#FBCDD2', 300: '#F7A1AB', 400: '#F06B7C',
          500: '#E11D48', 600: '#CC1A41', 700: '#B4153A', 800: '#9B1233', 900: '#7F1029', 950: '#4C0716',
        },
        medio: {
          50: '#FFFAEB', 100: '#FEF1C7', 200: '#FDE08A', 300: '#FBCB4A', 400: '#F4A91C',
          500: '#D97706', 600: '#BF6A05', 700: '#9A5204', 800: '#7D4107', 900: '#663609', 950: '#3B1C03',
        },
        alto: {
          50: '#ECFDF3', 100: '#D3F8E1', 200: '#AAF0C6', 300: '#73E2A3', 400: '#3CCB7F',
          500: '#12B76A', 600: '#0A9356', 700: '#087A48', 800: '#085F3A', 900: '#074D31', 950: '#032B1B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15,23,42,0.04), 0 1px 3px rgba(15,23,42,0.05)',
      },
    },
  },
  plugins: [],
};
