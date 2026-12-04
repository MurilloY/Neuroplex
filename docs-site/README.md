# Neuroplex docs

The documentation site, built with [Astro Starlight](https://starlight.astro.build). Pages live in
`src/content/docs/` as Markdown/MDX, so a change to the CLI and its docs can ship in the same pull request.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/, with search
```

The art (demo, diagrams, benchmark, favicon) is copied from `../docs/assets/` on every dev or build, so the
README and the docs always show the same files. Brand colors and fonts are in `src/styles/theme.css`.

Deploy: any static host. Cloudflare Pages or Vercel with root `docs-site`, build `npm run build`, output `dist`.
Set `SITE_URL` to the docs domain for canonical URLs and the sitemap.
