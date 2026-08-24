import { describe, expect, it, vi } from 'vitest';

import { clear, element, safeExternalLink, setImageSource } from '../../js/dom.js';
import { renderEmpty, renderError, renderLoading } from '../../js/components/view-state.js';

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

describe('view states', () => {
  it('announces loading and empty states', () => {
    const loading = renderLoading('Loading movies…');
    expect(loading.getAttribute('role')).toBe('status');
    expect(loading.getAttribute('aria-live')).toBe('polite');
    expect(loading.textContent).toContain('Loading movies…');

    const empty = renderEmpty('No movies found.');
    expect(empty.getAttribute('role')).toBe('status');
    expect(empty.textContent).toBe('No movies found.');
  });

  it('renders a recoverable error action', () => {
    const retry = vi.fn();
    const error = renderError({ message: 'Movies could not be loaded.', onRetry: retry });
    error.querySelector('button').click();
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent).toContain('Movies could not be loaded.');
    expect(retry).toHaveBeenCalledOnce();
  });
});
