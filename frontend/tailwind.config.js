/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f9',
          100: '#d7e0f2',
          200: '#b0c3e5',
          300: '#829fd4',
          400: '#5579c0',
          500: '#3559a4',
          600: '#274485',
          700: '#1e366b',
          800: '#162851',
          900: '#0f1c3a',
          950: '#091226',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
