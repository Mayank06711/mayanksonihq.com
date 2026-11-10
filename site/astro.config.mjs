import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://mayanksonihq.com',
  integrations: [sitemap()],
  trailingSlash: 'never',
  build: { inlineStylesheets: 'auto' },
});
