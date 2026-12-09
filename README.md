# Vishal V P — Portfolio

A framework-free, static portfolio built around three signature pieces:

1. **Particle identity** (`js/hero.js`): ~15,000 GPU points morph from a drifting cloud into the VP monogram, then into a flowing network of six disciplines. Driven by intro time and scroll; custom GLSL, one draw call for points and one for lines.
2. **Project showcase** (`js/work.js`, `js/archive.js`, `js/file.js`): six art-directed panels on a pinned horizontal gallery, a filterable archive of all sixteen projects with a cursor-following image reveal, and a full project file (dialog, deep-linkable as `#project-<id>`).
3. **Technology ecosystem** (`js/tech.js`): a draggable pseudo-3D constellation. Every technology is wired to the projects that use it; the links are derived from the project stacks in `js/data.js`, so they cannot drift.

Plus: capabilities, about, process, a live laboratory of four experiments, and a contact chapter.

## Run it

```bash
npm install        # only needed to rebuild (esbuild)
npm run build      # bundles js/ + css/ into dist/
npm start          # serves the folder on http://localhost:4173
```

The site is plain static files. GitHub Pages, Netlify or any static host works: **commit `dist/`** after building, because `index.html` loads `dist/app.js` and `dist/site.css`.

## Structure

```
index.html            semantic markup, SEO tags, all ten chapters
css/                  tokens (design system) · base · components · sections · index (bundle entry)
js/data.js            single source of truth: config, projects, technologies, disciplines, process
js/main.js            boot order and idle-time initialisation
js/hero.js            WebGL particle system (Three.js loaded lazily)
js/work.js …          one module per chapter
vendor/               GSAP, ScrollTrigger, Lenis, and a tree-shaken three.min.js (r187)
assets/projects/      optimised WebP screenshots + four original SVG illustrations
assets/fonts/         self-hosted Bricolage Grotesque, Instrument Serif, JetBrains Mono
dist/                 build output (committed)
```

## Things to edit

- **Contact email**: `CONFIG.email` in `js/data.js`. It is intentionally empty because the page is public. While empty, the form says so instead of pretending to send. Once set, the form composes a real `mailto:` message. Optional: `CONFIG.linkedin`.
- **Projects and technologies**: `js/data.js`. Add a project and the archive, ecosystem graph and project file all update.
- Run `npm run build` after any change in `js/` or `css/`.

## Design system

Deep ink backgrounds (`#0c0a13`), a violet signature (`#7c4dff`) with lavender highlights, ember (`#ff7a4d`) reserved for projects, and bone (`#ece8df`) for contrast chapters. Type: Bricolage Grotesque (display, variable weight), Instrument Serif italics (accent), JetBrains Mono (labels). See `css/tokens.css`.

## Accessibility and performance

Semantic landmarks, skip link, visible focus, keyboard-operable gallery (arrow keys), filters, ecosystem (via the legend chips) and dialog (focus trap, Esc). `prefers-reduced-motion` gives a static monogram, a native snap-scrolling gallery and no smooth-scroll. Without WebGL the hero falls back to a static canvas drawing. Particle count and pixel ratio adapt to the device and drop further if frame time is poor. All animation loops pause off-screen.

Lighthouse (local, gzip, Chrome): desktop 99 / 100 / 100 / 100, mobile (simulated slow 4G, 4× CPU) 98 / 100 / 100 / 100 for Performance / Accessibility / Best Practices / SEO.

## Honest labelling

Every project is marked live, showcase, prototype, concept, in progress or repository-only. Projects without a public deployment (FOX Apparels, DocShield, SoulLude, Ringo Music) use original illustrations, not invented screenshots.
