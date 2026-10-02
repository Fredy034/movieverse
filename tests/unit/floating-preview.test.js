import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountFloatingPreview } from '../../js/components/floating-preview.js';

describe('floating preview', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('portals content to the body, clamps it to the viewport, and cleans up', () => {
    Object.defineProperties(window, {
      innerWidth: { configurable: true, value: 800 },
      innerHeight: { configurable: true, value: 600 },
    });
    const anchor = document.createElement('a');
    const preview = document.createElement('aside');
    const action = document.createElement('button');
    preview.append(action);
    document.body.append(anchor);
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({
      left: 700,
      right: 780,
      top: 520,
      bottom: 580,
      width: 80,
      height: 60,
    });
    vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      right: 420,
      top: 0,
      bottom: 300,
      width: 420,
      height: 300,
    });

    const controller = mountFloatingPreview({ anchor, preview, preferredWidth: 420, gutter: 16 });

    expect(preview.parentElement).toBe(document.querySelector('[data-preview-layer]'));
    expect(preview.style.position).toBe('fixed');
    expect(Number.parseFloat(preview.style.left)).toBeLessThanOrEqual(364);
    expect(Number.parseFloat(preview.style.top)).toBeLessThan(520);
    expect(controller.contains(action)).toBe(true);

    controller.close();
    expect(document.querySelector('[data-preview-layer]')).toBeNull();
  });
});
