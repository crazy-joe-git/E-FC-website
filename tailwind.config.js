/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './admin/index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2fb', 100: '#d6def5', 200: '#aab1e8', 300: '#7f86db', 400: '#4d56c9',
          500: '#2a35a8', 600: '#1d2780', 700: '#141c5c', 800: '#0c1238', 900: '#060a22', 950: '#03051a',
        },
        electric: {
          50: '#eaf6ff', 100: '#c9ecff', 200: '#86d7ff', 300: '#3bc1ff', 400: '#00a8ff',
          500: '#0084e6', 600: '#0066b8', 700: '#004d8c', 800: '#003359', 900: '#001d33',
        },
        ice: '#f4fbff',
        whatsapp: '#25D366',
      },
      fontFamily: { sans: ['"Archivo Variable"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
