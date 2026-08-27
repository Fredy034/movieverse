import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('redesign stylesheet contract', () => {
  it('loads focused layers and exposes the approved theme tokens', async () => {
    const entry = await readFile('css/style.css', 'utf8');
    const tokens = await readFile('css/tokens.css', 'utf8');
    for (const layer of ['tokens', 'shell', 'components', 'pages', 'states']) {
      expect(entry).toContain(`@import url('./${layer}.css');`);
    }
    expect(tokens).toContain('--mv-bg: #08090b');
    expect(tokens).toContain('--mv-surface: #151518');
    expect(tokens).toContain('--mv-accent: #e50932');
    expect(tokens).toContain('[data-theme="light"]');
  });

  it('keeps movie previews vertically bounded and preserves their anchor when motion is reduced', async () => {
    const components = await readFile('css/components.css', 'utf8');

    expect(components).toContain('max-block-size: calc(100vh - 2rem);');
    expect(components).toContain('overflow-y: auto;');
    expect(components).toContain('@media (prefers-reduced-motion: reduce)');
    expect(components).toContain('.movie-preview {\n    transition: none;\n  }');
    expect(components).not.toContain('transition: opacity var(--mv-motion);\n    transform: none;');
  });
});
