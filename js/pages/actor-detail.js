'use strict';

import { createMovieCard } from '../components/movie-card.js';
import { createSocialIconLink } from '../components/social-link.js';
import { renderEmpty, renderError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { isFavorite, toggleFavorite } from '../favorites.js';
import { normalizeActor, normalizeMovieSummary } from '../normalizers.js';
import { movieUrl, readActorId } from '../url-state.js';
import { beginPage, connectShell, createPageRuntime, endPage } from './page-runtime.js';

export function calculateAge(birthday, today = new Date()) {
  if (!birthday) return null;
  const birth = new Date(`${birthday}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return null;
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  if (
    today.getUTCMonth() < birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate())
  )
    age -= 1;
  return age;
}

export async function renderActorDetail(runtime) {
  const id = readActorId(runtime.url);
  if (!id) {
    clear(runtime.content).append(renderError({ message: 'Choose a valid actor to view their details.' }));
    endPage(runtime);
    return;
  }

  beginPage(runtime, 'Loading actor details…');
  try {
    Promise.resolve(runtime.loadGenres()).catch(() => {});
    const actor = normalizeActor(await runtime.client.getPerson(id));
    clear(runtime.content);

    const portrait = element('figure', { className: 'actor-portrait' });
    const image = element('img', { className: 'img-cover', attrs: { alt: `Portrait of ${actor.name}` } });
    setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.png');
    portrait.append(image);

    const social = element('div', { className: 'social-links' });
    const links = [...actor.socialLinks];
    if (actor.homepage) links.unshift({ label: 'Official website', url: actor.homepage });
    for (const link of links) {
      const socialLink = createSocialIconLink(link.label, link.url);
      if (socialLink) social.append(socialLink);
    }

    const biography = element('div', { className: 'biography-copy', attrs: { 'data-collapsed': 'true' } });
    for (const paragraph of actor.biography.split(/\n+/).filter(Boolean))
      biography.append(element('p', { text: paragraph }));
    const disclosure = element('button', {
      className: 'biography-disclosure',
      text: 'Read full biography',
      attrs: { type: 'button', 'aria-expanded': 'false' },
    });
    disclosure.addEventListener('click', () => {
      const expanded = disclosure.getAttribute('aria-expanded') === 'true';
      disclosure.setAttribute('aria-expanded', String(!expanded));
      disclosure.textContent = expanded ? 'Read full biography' : 'Show less';
      biography.dataset.collapsed = String(expanded);
    });

    const facts = [
      ['Department', actor.knownFor],
      [
        'Birthday and age',
        actor.birthday ? `${actor.birthdayLabel} (${calculateAge(actor.birthday)} years old)` : actor.birthdayLabel,
      ],
      ['Birthplace', actor.placeOfBirth],
      ['Gender', actor.gender],
      ['Known credits', String(actor.cast.length)],
      ['Alternate names', actor.aliases.join(', ') || 'No alternate names available'],
    ];
    if (actor.popularityLabel !== 'Unavailable') facts.push(['TMDb popularity', actor.popularityLabel]);

    const profile = element('section', { className: 'actor-profile' }, [
      portrait,
      element('div', { className: 'actor-biography' }, [
        element('p', { className: 'actor-eyebrow', text: 'Actor' }),
        element('h1', { className: 'heading', text: actor.name }),
        social,
        biography,
        disclosure,
      ]),
      element(
        'dl',
        { className: 'personal-details' },
        facts.flatMap(([term, value]) => [element('dt', { text: term }), element('dd', { text: value })]),
      ),
    ]);

    const knownForCredits = [...actor.cast]
      .filter((credit) => Number(credit.id) > 0 && credit.title)
      .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
      .slice(0, 4)
      .map((credit) => ({ ...normalizeMovieSummary(credit), character: credit.character || '' }));
    const knownFor = element('div', { className: 'known-for', attrs: { 'aria-label': 'Known For movies' } });
    for (const movie of knownForCredits) {
      knownFor.append(
        createMovieCard(movie, {
          favorite: isFavorite(runtime.storage, movie.id),
          onToggleFavorite: (movieId) => toggleFavorite(runtime.storage, movieId).saved,
          loadPreview: runtime.loadMoviePreview,
          variant: 'landscape',
        }),
      );
    }
    const knownForSection = element('section', { className: 'known-for-section' }, [
      element('h2', { className: 'title-large', text: 'Known For' }),
      knownFor,
    ]);

    const credits = element('section', { className: 'credits-timeline' }, [
      element('h2', { className: 'title-large', text: 'Acting Credits' }),
    ]);
    if (!actor.cast.length) credits.append(renderEmpty('No acting credits available.'));
    else {
      const groups = groupedCredits(actor.cast);
      const columns = [
        element('div', { className: 'credits-timeline__column' }),
        element('div', { className: 'credits-timeline__column' }),
      ];
      const splitAt = Math.ceil(groups.length / 2);
      for (const [groupIndex, [year, yearCredits]] of groups.entries()) {
        const entries = element('div', { className: 'credits-timeline__entries' });
        for (const credit of yearCredits) {
          const entry = element('div', { className: 'credit-entry' }, [
            element('span', { className: 'credit-entry__marker', attrs: { 'aria-hidden': 'true' } }),
            element('time', { className: 'credit-entry__date', text: year, attrs: { datetime: year } }),
            element('a', { className: 'movie-title', text: credit.title, attrs: { href: movieUrl(credit.id) } }),
          ]);
          if (credit.character)
            entry.append(
              element('span', { className: 'credit-entry__as', text: 'As' }),
              element('span', { className: 'character', text: credit.character }),
            );
          entries.append(entry);
        }
        columns[groupIndex < splitAt ? 0 : 1].append(
          element('section', { className: 'credits-timeline__group', attrs: { 'data-year': year } }, [
            element('h3', { className: 'credits-timeline__year', text: year }),
            entries,
          ]),
        );
      }
      credits.append(element('div', { className: 'credits-timeline__columns' }, columns));
    }

    runtime.content.append(profile);
    if (knownForCredits.length) runtime.content.append(knownForSection);
    runtime.content.append(credits);
    runtime.setMetadata({ title: actor.name, description: actor.biography, path: `/actor-detail.html?id=${id}` });
  } catch {
    clear(runtime.content).append(
      renderError({ message: 'Actor details could not be loaded.', onRetry: () => renderActorDetail(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

function groupedCredits(credits) {
  const groups = new Map();
  for (const credit of credits) {
    if (!Number(credit.id) || !credit.title) continue;
    const year = /^\d{4}/.test(credit.release_date ?? '') ? credit.release_date.slice(0, 4) : 'Soon';
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(credit);
  }
  return [...groups.entries()].sort(([left], [right]) => {
    if (left === 'Soon') return -1;
    if (right === 'Soon') return 1;
    return Number(right) - Number(left);
  });
}

if (document.querySelector('[data-page="actor-detail"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderActorDetail(runtime);
}
