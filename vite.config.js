import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import sitePlugin from './scripts/vite-plugin-site.js'
import { DEFAULT_SITE_URL } from './src/site/content.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    // Builds every page in src/site/content.js; VITE_SITE_URL sets the domain
    // used in canonical URLs and the sitemap.
    plugins: [react(), sitePlugin({ siteUrl: env.VITE_SITE_URL || DEFAULT_SITE_URL })],
    server: {
      // Used in proxy mode and for registrars browsers can't call directly (MUFG Intime);
      // needs the Express proxy running (npm run server).
      proxy: {
        '/api': 'http://localhost:8787',
      },
    },
    test: {
      environment: 'node',
    },
  }
})
