import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// SITE_URL: the docs domain, once there is one (canonical URLs, sitemap, social preview).
export default defineConfig({
  site: process.env.SITE_URL,
  integrations: [
    starlight({
      title: 'Neuroplex',
      // Portuguese covers the first pages; the others show the English text with a notice.
      locales: {
        root: { label: 'English', lang: 'en' },
        pt: { label: 'Português', lang: 'pt-BR' },
      },
      description: 'Turn any codebase into a living knowledge graph and let your AI query it over MCP.',
      logo: {
        dark: './src/assets/neuroplex-logo-dark.svg',
        light: './src/assets/neuroplex-logo-light.svg',
        replacesTitle: true,
      },
      favicon: '/favicon/favicon.svg',
      head: [
        { tag: 'link', attrs: { rel: 'icon', href: '/favicon/favicon.ico', sizes: '32x32' } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/favicon/apple-touch-icon.png' } },
        { tag: 'meta', attrs: { name: 'theme-color', content: '#8B5CF6' } },
        { tag: 'meta', attrs: { property: 'og:image', content: '/assets/brand/neuroplex-social-preview.png' } },
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' } },
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: true } },
        {
          tag: 'link',
          attrs: {
            rel: 'stylesheet',
            href: 'https://fonts.googleapis.com/css2?family=Sora:wght@600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap',
          },
        },
      ],
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/MurilloY/Neuroplex' },
        { icon: 'npm', label: 'npm', href: 'https://www.npmjs.com/package/neuroplex' },
      ],
      customCss: ['./src/styles/theme.css'],
      components: {
        SiteTitle: './src/components/SiteTitle.astro',
        Footer: './src/components/Footer.astro',
      },
      sidebar: [
        {
          label: 'Get started',
          translations: { 'pt-BR': 'Comece aqui' },
          items: [
            { label: 'Overview', translations: { 'pt-BR': 'Visão geral' }, link: '/' },
            'start/quickstart',
            'start/install',
            'start/connect',
            'start/how-it-works',
          ],
        },
        {
          label: 'Guides',
          translations: { 'pt-BR': 'Guias' },
          items: ['guides/why-a-graph', 'guides/ask', 'guides/impact', 'guides/pull-requests', 'guides/multi-repo', 'guides/keep-fresh', 'guides/obsidian'],
        },
        {
          label: 'Reference',
          translations: { 'pt-BR': 'Referência' },
          items: ['reference/mcp-tools', 'reference/cli', 'reference/config', 'reference/languages'],
        },
        { label: 'Team', translations: { 'pt-BR': 'Time' }, items: ['team/shared-brain', 'team/cloud'] },
        { label: 'Benchmarks', items: ['benchmarks'] },
        {
          label: 'Project',
          translations: { 'pt-BR': 'Projeto' },
          items: [
            'project/faq',
            'project/troubleshooting',
            'project/changelog',
            'project/contributing',
            { label: 'Neuroplex Cloud', link: 'https://neuroplex.dev/#cloud', attrs: { target: '_blank' }, badge: { text: 'Beta', variant: 'tip' } },
          ],
        },
      ],
    }),
  ],
});
