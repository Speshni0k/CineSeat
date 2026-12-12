// Draws the posters for the made-up demo movies as SVG files (no photos, no copyrighted art).
// Run: node scripts/make-posters.mjs
import { mkdirSync, writeFileSync } from 'node:fs'

const W = 500, H = 750
const out = new URL('../public/posters/', import.meta.url)
mkdirSync(out, { recursive: true })

const stars = (n, seed, h = H * 0.6, color = '#fff') => {
  let s = seed, d = ''
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < n; i++) d += `<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(r() * 1.6 + 0.3).toFixed(2)}" fill="${color}" opacity="${(r() * 0.6 + 0.3).toFixed(2)}"/>`
  return d
}

const title = (lines, { color = '#fff', size = 54, y = 560, font = 'Georgia, serif', weight = 700, spacing = 2 } = {}) =>
  lines.map((l, i) => `<text x="250" y="${y + i * size * 1.05}" text-anchor="middle" font-family="${font}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" fill="${color}">${l}</text>`).join('')

const credits = (tag, color = 'rgba(255,255,255,.75)') =>
  `<text x="250" y="${H - 64}" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" letter-spacing="3" fill="${color}">${tag}</text>` +
  `<text x="250" y="${H - 36}" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" letter-spacing="2" fill="${color}" opacity=".7">ONLY IN CINEMAS · A CINESEAT DEMO FILM</text>`

const poster = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>\n`

const posters = {
  'orbit-of-ash': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05010f"/><stop offset="1" stop-color="#2a0f3a"/></linearGradient>
     <radialGradient id="p" cx=".35" cy=".35"><stop offset="0" stop-color="#ffb36b"/><stop offset=".6" stop-color="#c2410c"/><stop offset="1" stop-color="#3b0a02"/></radialGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>${stars(140, 7)}
     <circle cx="250" cy="300" r="150" fill="url(#p)"/>
     <ellipse cx="250" cy="300" rx="235" ry="44" fill="none" stroke="#fcd9a8" stroke-width="5" opacity=".75" transform="rotate(-14 250 300)"/>
     <path d="M195 455l55-40 55 40-14 4-41-29-41 29z" fill="#e5e7eb"/><rect x="246" y="390" width="8" height="34" fill="#e5e7eb"/>
     ${title(['ORBIT', 'OF ASH'], { font: 'Arial, sans-serif', size: 64, weight: 900, spacing: 10, color: '#ffe8cc' })}${credits('THE LAST SIGNAL IS COMING FROM BELOW')}`),

  'lantern-keeper': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1d33"/><stop offset=".7" stop-color="#1e3a5f"/><stop offset="1" stop-color="#0b1d33"/></linearGradient>
     <linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fde68a" stop-opacity=".55"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>${stars(60, 3, 300)}
     <polygon points="262,170 500,90 500,250" fill="url(#b)"/>
     <path d="M215 430l14-240h42l14 240z" fill="#f5f5f4"/><path d="M219 370h62M222 310h56M226 250h48" stroke="#b91c1c" stroke-width="16"/>
     <rect x="228" y="150" width="44" height="40" fill="#fde68a"/><path d="M220 150l30-30 30 30z" fill="#1f2937"/>
     <path d="M0 470c60-30 120-30 180-5s130 20 190-10 100-20 130 0v295H0z" fill="#0f172a"/>
     <path d="M0 500c80-20 150 10 230 0s170-30 270-5" stroke="#38bdf8" stroke-width="2" fill="none" opacity=".4"/>
     ${title(['THE LANTERN', 'KEEPER'], { size: 50, y: 585, color: '#fef3c7' })}${credits('KEEP THE LIGHT ON')}`),

  'midnight-bakery': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e1b4b"/><stop offset="1" stop-color="#7c2d92"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>${stars(70, 11, 260)}
     <circle cx="370" cy="120" r="56" fill="#fef9c3"/><circle cx="395" cy="105" r="50" fill="#312e81"/>
     <rect x="90" y="250" width="320" height="230" rx="12" fill="#fbbf24"/><rect x="90" y="250" width="320" height="56" rx="12" fill="#f472b6"/>
     <path d="M90 306h320" stroke="#be185d" stroke-width="6" stroke-dasharray="20 12"/>
     <rect x="130" y="340" width="110" height="110" rx="8" fill="#fff7ed"/><rect x="270" y="340" width="100" height="140" rx="6" fill="#92400e"/>
     <ellipse cx="185" cy="420" rx="40" ry="22" fill="#d97706"/><path d="M160 412q25-14 50 0" stroke="#fde68a" stroke-width="4" fill="none"/>
     <text x="250" y="288" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#fff" letter-spacing="4">OPEN 00:00</text>
     ${title(['MIDNIGHT', 'BAKERY'], { font: 'Arial Rounded MT Bold, Arial, sans-serif', size: 58, y: 575, color: '#fde68a', weight: 900 })}${credits('FRESH LAUGHS. BAKED NIGHTLY.')}`),

  'glass-harbor': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#020617"/><stop offset=".55" stop-color="#0f3b46"/><stop offset="1" stop-color="#020617"/></linearGradient>
     <linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#94a3b8" stop-opacity="0"/><stop offset="1" stop-color="#94a3b8" stop-opacity=".35"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>
     <path d="M110 400h280l-30 50H140z" fill="#0b1120"/><rect x="200" y="330" width="80" height="70" fill="#0b1120"/><rect x="236" y="270" width="8" height="60" fill="#0b1120"/>
     <rect x="212" y="345" width="14" height="10" fill="#f87171"/><rect x="254" y="345" width="14" height="10" fill="#f87171"/>
     <rect x="0" y="300" width="500" height="180" fill="url(#f)"/>
     <path d="M110 450h280l-30 50H140z" fill="#0b1120" opacity=".35" transform="scale(1 -1) translate(0 -950)"/>
     <circle cx="250" cy="175" r="95" fill="none" stroke="#22d3ee" stroke-width="2" opacity=".6"/><circle cx="250" cy="175" r="60" fill="none" stroke="#22d3ee" stroke-width="1.5" opacity=".45"/>
     <path d="M250 175l70-50" stroke="#22d3ee" stroke-width="3"/><circle cx="300" cy="140" r="6" fill="#f87171"/>
     ${title(['GLASS', 'HARBOR'], { font: 'Arial, sans-serif', size: 62, y: 580, color: '#e0f2fe', weight: 300, spacing: 14 })}${credits('IT COMES CLOSER EVERY NIGHT')}`),

  'pip-paper-moon': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c4a6e"/><stop offset="1" stop-color="#38bdf8"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>${stars(50, 5, 300)}
     <circle cx="330" cy="190" r="90" fill="#fefce8"/><path d="M290 140l30 40-40 30 50 20" stroke="#e7e5e4" stroke-width="3" fill="none"/>
     <path d="M140 380l90-40 40 50-60 10z" fill="#fff"/><path d="M230 340l40 50 50-70z" fill="#e2e8f0"/><path d="M140 380l70 10-20 40z" fill="#cbd5e1"/>
     <circle cx="160" cy="378" r="4" fill="#0f172a"/><path d="M135 382l-16 4 14 6z" fill="#fb923c"/>
     <path d="M0 520q60-40 120 0t120 0 130 0 130 0v230H0z" fill="#e0f2fe"/><path d="M0 560q60-40 120 0t120 0 130 0 130 0v190H0z" fill="#bae6fd"/>
     ${title(['PIP AND THE', 'PAPER MOON'], { font: 'Trebuchet MS, Arial, sans-serif', size: 46, y: 618, color: '#0c4a6e', weight: 900, spacing: 1 })}${credits('A STORY FOLDED WITH LOVE', '#075985')}`),

  'northbound-wolves': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f172a"/><stop offset=".6" stop-color="#155e75"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient>
     <linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34d399" stop-opacity="0"/><stop offset=".5" stop-color="#34d399" stop-opacity=".6"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>${stars(80, 9, 250)}
     <path d="M0 140q125-60 250 0t250 0v40q-125 60-250 0T0 180z" fill="url(#a)"/>
     <path d="M0 420l90-120 70 80 90-150 110 140 60-60 80 110v60H0z" fill="#334155"/><path d="M160 380l90-150 30 40-40 20 30 20z" fill="#f8fafc" opacity=".8"/>
     <path d="M0 470h500v280H0z" fill="#f1f5f9"/>
     <g fill="#0f172a"><path d="M110 470l18-14 30 0 10-10 4 10-6 6-4 8h-6v-6h-24l-4 6h-6z"/><path d="M180 470l18-14 30 0 10-10 4 10-6 6-4 8h-6v-6h-24l-4 6h-6z"/><path d="M250 470l18-14 30 0 10-10 4 10-6 6-4 8h-6v-6h-24l-4 6h-6z"/>
     <path d="M330 452h70l-6 18h-58z"/><rect x="380" y="430" width="10" height="22"/><circle cx="385" cy="424" r="7"/><path d="M100 465H330" stroke="#0f172a" stroke-width="2"/></g>
     ${title(['NORTHBOUND', 'WOLVES'], { font: 'Impact, Arial Black, sans-serif', size: 60, y: 580, color: '#0f172a', weight: 400, spacing: 4 })}${credits('THE ROAD HOME IS FROZEN', '#334155')}`),

  'quiet-floor': poster(
    `<linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fef08a" stop-opacity=".5"/><stop offset="1" stop-color="#fef08a" stop-opacity="0"/></linearGradient>`,
    `<rect width="500" height="750" fill="#050505"/>
     <rect x="120" y="120" width="260" height="380" fill="#1c1917" stroke="#57534e" stroke-width="6"/>
     <rect x="135" y="135" width="112" height="350" fill="#292524"/><rect x="253" y="135" width="112" height="350" fill="#292524"/>
     <rect x="247" y="135" width="6" height="350" fill="#fef08a" opacity=".85"/><polygon points="247,485 253,485 330,640 170,640" fill="url(#l)"/>
     <rect x="215" y="70" width="70" height="36" rx="4" fill="#1c1917" stroke="#7f1d1d" stroke-width="2"/>
     <text x="250" y="97" text-anchor="middle" font-family="Courier New, monospace" font-size="26" font-weight="700" fill="#ef4444">13</text>
     ${title(['THE QUIET', 'FLOOR'], { font: 'Courier New, monospace', size: 54, y: 590, color: '#e7e5e4', weight: 700, spacing: 6 })}${credits('DO NOT GET OFF ON 13', '#a8a29e')}`),

  'letters-to-lisbon': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fb923c"/><stop offset=".5" stop-color="#f9a8d4"/><stop offset="1" stop-color="#fde68a"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>
     <circle cx="250" cy="250" r="80" fill="#fff7ed" opacity=".8"/>
     <g fill="#7c2d12" opacity=".85"><rect x="20" y="300" width="70" height="200"/><rect x="95" y="260" width="60" height="240"/><path d="M160 500V280l35-30 35 30v220z"/>
     <rect x="300" y="290" width="70" height="210"/><rect x="375" y="250" width="50" height="250"/><rect x="430" y="310" width="70" height="190"/></g>
     <rect x="170" y="420" width="160" height="70" rx="10" fill="#facc15"/><rect x="182" y="432" width="30" height="26" fill="#fef9c3"/><rect x="222" y="432" width="30" height="26" fill="#fef9c3"/><rect x="262" y="432" width="30" height="26" fill="#fef9c3"/>
     <path d="M250 420v-60" stroke="#422006" stroke-width="3"/><path d="M0 500h500" stroke="#7c2d12" stroke-width="6"/>
     <g transform="rotate(-10 120 170)"><rect x="70" y="140" width="100" height="64" fill="#fff" stroke="#9f1239" stroke-width="2"/><path d="M70 140l50 34 50-34" fill="none" stroke="#9f1239" stroke-width="2"/></g>
     ${title(['Letters', 'to Lisbon'], { font: 'Georgia, serif', size: 60, y: 590, color: '#7c2d12', weight: 400, spacing: 0 })}${credits('SOME LOVE ARRIVES LATE', '#7c2d12')}`),

  'ironclad-run': poster(
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111827"/><stop offset="1" stop-color="#7f1d1d"/></linearGradient>
     <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbbf24" stop-opacity=".9"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0"/></linearGradient>`,
    `<rect width="500" height="750" fill="url(#s)"/>
     <g fill="#030712">${[30, 90, 140, 320, 380, 440].map((x, i) => `<rect x="${x}" y="${120 + (i % 3) * 40}" width="50" height="${400 - (i % 3) * 40}"/>`).join('')}</g>
     <path d="M200 520L240 300h20l40 220z" fill="#1f2937"/><path d="M248 320h4v30h-4zM247 380h6v40h-6zM246 450h8v50h-8z" fill="#fbbf24"/>
     <rect x="180" y="330" width="140" height="110" rx="10" fill="#374151"/><rect x="196" y="345" width="108" height="40" rx="4" fill="#9ca3af"/>
     <circle cx="200" cy="420" r="12" fill="#fef3c7"/><circle cx="300" cy="420" r="12" fill="#fef3c7"/>
     <polygon points="188,430 212,430 260,620 120,620" fill="url(#r)" opacity=".5"/><polygon points="288,430 312,430 380,620 240,620" fill="url(#r)" opacity=".5"/>
     ${title(['IRONCLAD', 'RUN'], { font: 'Impact, Arial Black, sans-serif', size: 70, y: 590, color: '#fef3c7', weight: 400, spacing: 6 })}${credits('ONE NIGHT. ONE TRUCK. NO WAY OUT.')}`),
}

for (const [name, svg] of Object.entries(posters)) writeFileSync(new URL(name + '.svg', out), svg)
writeFileSync(new URL('../public/favicon.svg', import.meta.url),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="9" fill="#020700"/><rect x="4" y="8" width="32" height="24" rx="6" fill="#1de782"/><rect x="10" y="14" width="8" height="8" rx="2" fill="#020700"/><rect x="22" y="14" width="8" height="8" rx="2" fill="#020700"/><rect x="10" y="24" width="20" height="3" rx="1.5" fill="#020700"/></svg>\n')
console.log('Posters:', Object.keys(posters).length)
