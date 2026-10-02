import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('redesign stylesheet contract', () => {
  it('loads focused layers and exposes the approved theme tokens', async () => {
    const entry = await readFile('css/style.css', 'utf8');
    const tokens = await readFile('css/tokens.css', 'utf8');
    const imports = [...entry.matchAll(/@import url\(['"](.+?)['"]\);/g)].map((match) => match[1]);
    expect(imports).toEqual([
      './tokens.css',
      './base.css',
      './shell.css',
      './components.css',
      './pages.css',
      './states.css',
    ]);
    expect(entry.replace(/@import[^;]+;|\/\*[\s\S]*?\*\//g, '').trim()).toBe('');
    expect(tokens).toContain('--mv-bg: #08090b');
    expect(tokens).toContain('--mv-surface: #151518');
    expect(tokens).toContain('--mv-accent: #e50932');
    expect(tokens).toContain('[data-theme="light"]');
  });

  it('keeps movie previews vertically bounded and preserves their anchor when motion is reduced', async () => {
    const components = await readFile('css/components.css', 'utf8');

    expect(components).toContain('max-block-size: calc(100dvh - 3.2rem);');
    expect(components).toContain('.floating-preview-layer {');
    expect(components).toContain('position: fixed;');
    expect(components).toContain('@media (prefers-reduced-motion: reduce)');
    expect(components).toMatch(/\.movie-preview \{\r?\n {4}transition: none;\r?\n {2}\}/);
    expect(components).not.toMatch(/transition: opacity var\(--mv-motion\);\r?\n {4}transform: none;/);
  });

  it('keeps featured carousel dots compact visually while exposing 44px focusable targets', async () => {
    const pages = await readFile('css/pages.css', 'utf8');

    expect(pages).toMatch(/\.featured-dot \{\r?\n {2}position: relative;/);
    expect(pages).toContain('inline-size: 4.4rem;');
    expect(pages).toContain('block-size: 4.4rem;');
    expect(pages).toContain('.featured-dot::before {');
    expect(pages).toContain('inline-size: 0.9rem;');
    expect(pages).toContain('block-size: 0.9rem;');
    expect(pages).toMatch(/\.featured-dot:focus-visible \{\r?\n {2}outline: 2px solid var\(--primary\);/);
    expect(pages).toMatch(/\.featured-dot\[aria-pressed='true'\]::before \{\r?\n {2}background: var\(--mv-text\);/);
  });
});
