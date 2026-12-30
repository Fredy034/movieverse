import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const sheets = ['base', 'components', 'shell', 'pages'];
const read = (name) => readFile(`css/${name}.css`, 'utf8');

async function sources(directory) {
  const entries = await readdir(directory, { recursive: true });
  return Promise.all(
    entries.filter((name) => name.endsWith('.js')).map((name) => readFile(`${directory}/${name}`, 'utf8')),
  );
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

describe('stylesheet contract', () => {
  it('defines every custom property it uses, and only in the tokens', async () => {
    const tokens = await read('tokens');
    const defined = new Set([...tokens.matchAll(/(--mv-[\w-]+):/g)].map((match) => match[1]));
    for (const sheet of sheets) {
      const css = await read(sheet);
      for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) expect(defined, `${sheet}: ${name}`).toContain(name);
      expect(css.match(/^\s*--[\w-]+:/gm), sheet).toBeNull();
      expect(
        css.match(/(rgb|hsl)a?\(|#(?!000\b)[0-9a-f]{3,8}\b/gi),
        `${sheet} has colors outside the tokens`,
      ).toBeNull();
    }
  });

  it('has no class that nothing uses', async () => {
    const pages = (await readdir('.')).filter((name) => name.endsWith('.html'));
    const code = [...(await sources('js')), ...(await Promise.all(pages.map((page) => readFile(page, 'utf8'))))].join(
      '\n',
    );
    for (const sheet of sheets) {
      const selectors = (await read(sheet)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');
      const unused = [...new Set([...selectors.matchAll(/\.([a-z][\w-]*)/g)].map((match) => match[1]))].filter(
        // View states build their modifier from a name.
        (name) => !code.includes(name) && !name.startsWith('view-state--'),
      );
      expect(unused, sheet).toEqual([]);
    }
  });

  it.each([
    ['dark', 0],
    ['light', 1],
  ])('keeps text, accents and focus readable on every surface: %s', async (_theme, block) => {
    const blocks = (await read('tokens')).split("[data-theme='light']");
    const values = (css) =>
      Object.fromEntries([...css.matchAll(/(--mv-[\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
    const theme = { ...values(blocks[0]), ...(block ? values(blocks[1]) : {}) };
    for (const surface of ['--mv-bg', '--mv-surface', '--mv-surface-raised']) {
      for (const text of ['--mv-text', '--mv-muted', '--mv-accent-text']) {
        expect(contrast(theme[text], theme[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const mark of ['--mv-focus', '--mv-star']) {
        expect(contrast(theme[mark], theme[surface]), `${mark} on ${surface}`).toBeGreaterThanOrEqual(3);
      }
    }
    expect(contrast('#ffffff', theme['--mv-accent'])).toBeGreaterThanOrEqual(4.5);
  });
});
