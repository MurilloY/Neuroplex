# Neuroplex docs

The documentation site, built with [Astro Starlight](https://starlight.astro.build). Pages live in
`src/content/docs/` as Markdown/MDX, so a change to the CLI and its docs can ship in the same pull request.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/, with search
```

Portuguese pages live in `src/content/docs/pt/`, with the same file names as the English ones; a page without one
shows the English text with a notice. When you change a page that has a Portuguese version, change both.

The art (demo, diagrams, benchmark, favicon) is copied from `../docs/assets/` on every dev or build, so the
README and the docs always show the same files. Brand colors and fonts are in `src/styles/theme.css`.

Deploy: Cloudflare Workers with static assets (`wrangler.jsonc`), live at
https://docs.neuroplex.dev (a custom domain attached to the Worker in the Cloudflare dashboard; deploys keep it). `.github/workflows/docs.yml` deploys every push to `main` that
touches `docs-site/` or `docs/assets/`, using the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` and
the repository variable `DOCS_SITE_URL` (canonical URLs and sitemap). By hand: `npm run build`, then `npx wrangler deploy`.
