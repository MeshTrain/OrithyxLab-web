# ORITHYX LAB website

This public Next.js site presents the lab's research direction, architecture and development milestones. Its interactive topology is a browser simulation. Node activity and capacity figures are illustrative. Contact actions open an email draft in the visitor's mail client.

## Run locally

Use Node.js 20.9 or newer and npm. The [package manifest](package.json) pins Next.js 16.4.6 and React 19.3.0. Install the versions in [package-lock.json](package-lock.json).

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the development server before checking the production build.

## Verify a change

```sh
npm run lint
npm run build
npx playwright install chromium
npm run test:browser
```

The [browser suite](tests/browser.test.mjs) starts its own production server on an available loopback port. It requires a completed build. To use an existing compatible browser, set `CHROME_PATH` to its executable instead of installing Chromium. The tests cover playback, offscreen suspension, device selection, reduced motion, mobile keyboard navigation and clipboard denial. For a manual production preview, use `npm run start` after building.

## Where to edit

| Change | Files |
| --- | --- |
| Domain, email, navigation or milestones | [Site configuration](src/config/site.ts) and [roadmap](src/components/sections/DevelopmentRoadmap.tsx) |
| Page composition and metadata | [Home](src/app/page.tsx), [layout](src/app/layout.tsx), [robots](src/app/robots.ts) and [sitemap](src/app/sitemap.ts) |
| Typography, spacing or motion | [Global CSS](src/app/globals.css) and [layout components](src/components/layout) |
| Simulation and architecture diagram | [Canvas visualizer](src/components/visualizer/HeterogeneousComputeVisualizer.tsx) and [architecture stack](src/components/architecture/ArchitectureStack.tsx) |
| Inquiry flow | [Contact section](src/components/sections/ContactSection.tsx) |

When changing the domain, verify the canonical URL, social metadata and sitemap together. After changing the visualizer, check keyboard and touch behavior, reduced motion and background playback. See [AGENTS.md](AGENTS.md) for the local Next.js documentation location.

## License

Proprietary. All rights reserved by ORITHYX LAB.
