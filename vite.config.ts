/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { BUSINESS } from './src/config/business';

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Adds the details Google and WhatsApp read, using the values in src/config/business.ts. */
function pageMeta(siteUrl: string, demo: boolean): Plugin {
  return {
    name: 'efc-page-meta',
    transformIndexHtml(_html, ctx) {
      const admin = ctx.path.startsWith('/admin');
      const meta = (attrs: Record<string, string>) => ({ tag: 'meta', attrs, injectTo: 'head' as const });
      if (admin) return [meta({ name: 'robots', content: 'noindex, nofollow' })];

      const tags = [
        meta({ property: 'og:url', content: siteUrl }),
        meta({ property: 'og:image', content: `${siteUrl}share.png` }),
        meta({ name: 'twitter:image', content: `${siteUrl}share.png` }),
      ];
      if (demo) return [...tags, meta({ name: 'robots', content: 'noindex, nofollow' })];
      return [
        ...tags,
        { tag: 'link', attrs: { rel: 'canonical', href: siteUrl }, injectTo: 'head' as const },
        {
          tag: 'script',
          attrs: { type: 'application/ld+json' },
          injectTo: 'head' as const,
          children: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'LocalBusiness',
            name: BUSINESS.name,
            alternateName: BUSINESS.shortName,
            url: siteUrl,
            image: `${siteUrl}share.png`,
            telephone: `+${BUSINESS.phoneIntl}`,
            priceRange: 'R30 - R120',
            address: {
              '@type': 'PostalAddress',
              streetAddress: BUSINESS.street,
              addressLocality: BUSINESS.city,
              addressRegion: 'KwaZulu-Natal',
              addressCountry: 'ZA',
            },
            openingHoursSpecification: [
              { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '17:00' },
              { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '09:00', closes: '15:00' },
            ],
            sameAs: [BUSINESS.tiktokUrl],
          }),
        },
      ];
    },
  };
}

export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const demo = env.VITE_DEMO_MODE === 'true';
  if (command === 'build' && !isPreview && !demo && !(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY && env.VITE_SITE_URL)) {
    throw new Error('A live build needs VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_SITE_URL. See SETUP.md.');
  }
  const siteUrl = `${(env.VITE_SITE_URL || 'http://localhost:4173').replace(/\/+$/, '')}/`;
  return {
    base: './',
    plugins: [react(), pageMeta(siteUrl, demo)],
    resolve: { alias: { '@': at('./src') } },
    build: { rollupOptions: { input: { main: at('./index.html'), admin: at('./admin/index.html') } } },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
