/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './site/**/*.html', './src/**/*.{js,jsx}', './scripts/vite-plugin-site.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
