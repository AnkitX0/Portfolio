# Two Worlds: Ankit Singh's portfolio

A scroll-driven 3D portfolio. Two worlds, Kernel and Ember, drift together, collide, and their wreckage forms one planet with six regions. Each region opens a section of the portfolio. A complete plain page is built in for reduced motion, missing WebGL, search engines and visitors without JavaScript.

## Run it

Needs Node 22.22.2 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173/Portfolio/
npm run build      # writes dist/, including the prerendered text version
npm run preview    # http://localhost:4173/Portfolio/
npm run check      # formatting, lint, types, unit tests
```

## Change the content

Every word, number and link is in `src/content.ts`. Nothing in the 3D code needs to change.

**Add the resume:** put the PDF in `public/`, then set `resume.file` in `src/content.ts` to its file name. Every resume button becomes a download. Check the PDF for a phone number first.

**Update "Now":** edit the `now` list. Each item has its own status and last-updated date.

## Deploy

`vite.config.ts` sets the base path to `/Portfolio/`. In the GitHub repository, set **Settings > Pages > Source** to **GitHub Actions**, then run **Deploy to GitHub Pages** from the Actions tab. It never runs on its own.

## Useful addresses

| Address                                                     | What it does                                |
| ----------------------------------------------------------- | ------------------------------------------- |
| `#about` `#projects` `#skills` `#journey` `#now` `#contact` | Opens that section directly                 |
| `?view=plain`                                               | The plain page                              |
| `?view=3d`                                                  | The 3D version, even with reduced motion on |
| `?quality=high`, `medium` or `low`                          | Forces a quality level                      |

## Browser tests

They drive installed Google Chrome against the production build. Start `npm run preview` first.

```bash
npm run qa:timeline -- desktop     # also: tablet, phone, narrow
npm run qa:interact -- desktop     # same four sizes
npm run qa:resize
npm run qa:extras
npm run qa:perf -- desktop size    # also: tiers, phone, leak. Run alone.
```

## How it is built

- `src/content.ts`: all words and links
- `src/scroll/`: page scroll to one `progress` value, and the scene ranges
- `src/scene/worlds/`: planets, fracture, collision motion, Ruinworld
- `src/scene/sky/`, `camera/`, `characters/`: stars and galaxies, camera path, companions
- `src/ui/`: cover, captions, panels, menu
- `src/fallback/`: the plain portfolio
- `src/audio/`: synthesised sound, loaded only when switched on

The collision is a pure function of `progress` (0 to 1), so scrolling up rewinds it exactly. Shard paths come from fixed seeds and are computed in the vertex shader. Terrain is generated on the visitor's GPU at load, so there are no planet textures to download.
