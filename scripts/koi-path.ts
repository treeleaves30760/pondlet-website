// Draws the site's koi, from the same geometry as the pond, into static files that cannot run
// script: the section openers' koi (public/koi-opener.svg) and the 404 page's koi (printed as
// JSON). Run: npx vite-node scripts/koi-path.ts
import { writeFileSync } from 'node:fs'
import { stillKoi } from '../src/pond/still'

const k = stillKoi(13, 'kohaku', 0.35)
console.log(JSON.stringify({ body: k.body, tail: k.tail, fins: k.fins, patches: k.patches, eyes: k.eyes, dorsal: k.dorsal }))

// The opener: one small koi heading right, with the faint rings of its wake behind it.
const o = stillKoi(9, 'kohaku', 0.3)
const patches = o.patches.map((d) => `<path d="${d}" fill="#d24426"/>`).join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-118 -24 130 48">
<g fill="none" stroke="#7cc6b9" stroke-opacity="0.55" stroke-width="1.2"><ellipse cx="-96" cy="0" rx="8" ry="3.5"/><ellipse cx="-106" cy="0" rx="11" ry="5" stroke-opacity="0.3"/></g>
<path d="${o.body}${o.tail}${o.fins}" fill="rgb(0 0 0 / 0.22)" transform="translate(4 6)"/>
<path d="${o.fins}${o.tail}" fill="rgb(247 245 239 / 0.62)" stroke="rgb(255 255 255 / 0.4)" stroke-width="0.6"/>
<clipPath id="b"><path d="${o.body}"/></clipPath>
<path d="${o.body}" fill="#f7f5ef" stroke="rgb(10 30 28 / 0.18)"/>
<g clip-path="url(#b)">${patches}</g>
<path d="${o.eyes}" fill="#1d2827"/>
</svg>
`
writeFileSync(new URL('../public/koi-opener.svg', import.meta.url), svg)
