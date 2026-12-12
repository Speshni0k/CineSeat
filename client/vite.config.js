import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Content Security Policy for the built site: scripts, styles and fonts only from our own origin,
// API calls only to our API. Added at build time because the dev server needs inline scripts.
function csp(apiUrl) {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self' data:",
    "img-src 'self' https: data:",
    `connect-src 'self' ${new URL(apiUrl).origin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    base: '/CineSeat/',
    plugins: [react(), csp(env.VITE_API_URL || 'http://localhost:5080')],
  }
})
