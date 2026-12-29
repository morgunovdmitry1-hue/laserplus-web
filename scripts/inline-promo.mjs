// The Instagram landing page must render and register its form even when
// subsequent TLS connections stall. Only inline the assets of this page.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

/** @param {{dir: URL}} options */
export async function inlinePromo({ dir }) {
  const page = new URL('lp/podmyshki/index.html', dir);
  let html = await readFile(page, 'utf8');
  const css = /<link rel="stylesheet" href="\/(_astro\/[\w.-]+\.css)">/g;
  for (const [tag, asset] of html.matchAll(css)) {
    const styles = await readFile(new URL(asset, dir), 'utf8');
    if (/<\/style|@import\b|url\((?!['"]?(?:\/|data:|https?:))/i.test(styles)) {
      throw new Error('Promo stylesheet is not self-contained: ' + asset);
    }
    html = html.replace(tag, () => '<style>' + styles + '</style>');
  }

  // Bundle shared imports too, so tracking and form validation work offline.
  const scripts = /<script type="module" src="\/(_astro\/[\w.-]+\.js)"><\/script>/g;
  for (const [tag, asset] of html.matchAll(scripts)) {
    const result = await build({
      entryPoints: [fileURLToPath(new URL(asset, dir))],
      bundle: true,
      minify: true,
      write: false,
      format: 'iife',
      target: 'es2020',
    });
    html = html.replace(
      tag,
      () => '<script type="module">' + result.outputFiles[0].text + '</script>'
    );
  }
  if (
    /<link[^>]+rel="stylesheet"|<script[^>]+src="\/_astro/.test(html) ||
    !html.includes('lead_form_sent')
  ) {
    throw new Error('Check promo assets after Astro output change');
  }
  await writeFile(page, html);
}
