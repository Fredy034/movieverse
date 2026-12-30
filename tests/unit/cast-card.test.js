import { describe, expect, it, vi } from 'vitest';

import { createCastCard, createPersonPreviewLoader } from '../../js/components/cast-card.js';

function hover(card) {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: vi.fn(() => ({ matches: true })) });
  card.dispatchEvent(new Event('pointerenter'));
}

describe('cast card', () => {
  it('renders actor and character labels as a direct profile link', () => {
    const card = createCastCard({
      id: 3,
      name: 'Test Actor',
      character: 'The Hero',
      profile_path: '/profile.jpg',
    });

    expect(card.querySelector('a').getAttribute('href')).toBe('./actor-detail.html?id=3');
    expect(card.textContent).toContain('Test Actor');
    expect(card.textContent).toContain('The Hero');
  });

  it('loads one normalized person preview on hover and restores focus after Escape', async () => {
    vi.useFakeTimers();
    const biography = 'A'.repeat(220);
    const client = {
      getPerson: vi.fn(async () => ({
        id: 3,
        name: 'Test Actor',
        biography,
        profile_path: '/profile.jpg',
      })),
    };
    const loadPerson = createPersonPreviewLoader(client);
    const card = createCastCard(
      { id: 3, name: 'Test Actor', character: 'The Hero', profile_path: '/credit.jpg' },
      { loadPerson },
    );
    document.body.append(card);
    const origin = card.querySelector('a');

    hover(card);
    await vi.runAllTimersAsync();

    const preview = document.querySelector('[data-person-preview]');
    expect(client.getPerson).toHaveBeenCalledTimes(1);
    expect(preview).not.toBeNull();
    expect(preview.textContent).toContain('Test Actor');
    expect(preview.textContent).toContain('The Hero');
    expect(preview.querySelector('.cast-preview__biography').textContent).toHaveLength(180);
    expect(preview.querySelector('a').textContent).toBe('View profile');
    preview.querySelector('a').focus();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await vi.runAllTimersAsync();

    expect(document.querySelector('[data-person-preview]')).toBeNull();
    expect(document.activeElement).toBe(origin);

    hover(card);
    await vi.runAllTimersAsync();
    expect(client.getPerson).toHaveBeenCalledTimes(1);
  });

  it('waits for fine-pointer intent before opening a preview', async () => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn(() => ({ matches: true })),
    });
    const loadPerson = vi.fn(async () => ({ id: 3, name: 'Test Actor', biography: 'Biography.' }));
    const card = createCastCard({ id: 3, name: 'Test Actor', character: 'Hero' }, { loadPerson });
    document.body.append(card);

    card.dispatchEvent(new Event('pointerenter'));
    await vi.advanceTimersByTimeAsync(1199);
    expect(loadPerson).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(loadPerson).toHaveBeenCalledTimes(1);
  });
});
