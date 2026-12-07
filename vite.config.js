import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import apiPlugin from './scripts/vite-plugin-api.js'
import sitePlugin from './scripts/vite-plugin-site.js'
import { DEFAULT_SITE_URL } from './src/site/content.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [
      react(),
      // Builds every page in src/site/content.js; VITE_SITE_URL sets the domain
      // used in canonical URLs and the sitemap.
      sitePlugin({ siteUrl: env.VITE_SITE_URL || DEFAULT_SITE_URL }),
      // /api/ipo-status and /api/ipos, in `npm run dev` and `npm start`.
      apiPlugin(),
    ],
    test: {
      environment: 'node',
    },
  }
})
