import { describe, expect, it, vi } from 'vitest';

import { clear, element, safeExternalLink, setImageSource } from '../../js/dom.js';
import { renderError, renderSectionError } from '../../js/components/view-state.js';

describe('safe DOM helpers', () => {
  it('renders untrusted content as inert text', () => {
    const node = element('p', { text: '<img src=x onerror=alert(1)>' });
    expect(node.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(node.querySelector('img')).toBeNull();
  });

  it('creates attributes and child nodes without HTML interpolation', () => {
    const child = element('span', { text: 'MovieVerse' });
    const node = element('section', { className: 'panel', attrs: { 'aria-label': 'Movies' } }, [child]);
    expect(node.outerHTML).toBe('<section class="panel" aria-label="Movies"><span>MovieVerse</span></section>');
  });

  it('accepts only HTTPS external links', () => {
    expect(safeExternalLink('https://example.com/path')).toBe('https://example.com/path');
    expect(safeExternalLink('http://example.com')).toBeNull();
    expect(safeExternalLink('javascript:alert(1)')).toBeNull();
    expect(safeExternalLink('not a URL')).toBeNull();
  });

  it('falls back when an image fails', () => {
    const image = document.createElement('img');
    setImageSource(image, 'https://image.tmdb.org/t/p/w500/poster.jpg', './assets/poster-bg-icon.png');
    image.dispatchEvent(new Event('error'));
    expect(image.getAttribute('src')).toBe('./assets/poster-bg-icon.png');
  });

  it('removes every child from a container', () => {
    const container = element('div', {}, [element('span'), element('span')]);
    expect(clear(container)).toBe(container);
    expect(container.childElementCount).toBe(0);
  });
});

describe('error states', () => {
  it.each([
    [{ kind: 'network' }, 'Connection problem', 'We couldn’t load this movie', 'Try again'],
    [{ kind: 'http', status: 503 }, 'Service problem', 'We couldn’t load this movie', 'Try again'],
    [{ kind: 'http', status: 404 }, 'Not found', 'We couldn’t find this movie', 'Browse movies'],
    [{ kind: 'invalid-link' }, 'Broken link', 'This link doesn’t point to a movie', 'Browse movies'],
  ])('explains the cause and offers a way out: %o', (error, eyebrow, heading, action) => {
    const state = renderError({ error, subject: 'movie', level: 1 });
    expect(state.getAttribute('role')).toBe('alert');
    expect(state.querySelector('.eyebrow').textContent).toBe(eyebrow);
    expect(state.querySelector('h1').textContent).toBe(heading);
    expect(state.querySelector('.btn').textContent).toBe(action);
    expect(state.querySelectorAll('.btn')).toHaveLength(2);
  });

  it('retries a section on its own', () => {
    const onRetry = vi.fn();
    renderSectionError({ message: 'This list couldn’t be loaded.', onRetry }).querySelector('button').click();
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
