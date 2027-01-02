'use strict';

import { personSkeleton } from '../components/skeleton.js';
import { createSocialIconLink } from '../components/social-link.js';
import { renderEmpty, renderError } from '../components/view-state.js';
import { clear, element, setImageSource } from '../dom.js';
import { mediaFor } from '../media.js';
import { normalizeActor } from '../normalizers.js';
import { readActorId, titleUrl } from '../url-state.js';
import { beginPage, connectShell, createPageRuntime, endPage, movieCard } from './page-runtime.js';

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

const PROFESSIONS = {
  Acting: 'Actor',
  Directing: 'Director',
  Writing: 'Writer',
  Production: 'Producer',
  Sound: 'Sound',
  Camera: 'Camera',
  Editing: 'Editor',
  Art: 'Art',
};
const LONG_BIOGRAPHY = 600;
const KNOWN_FOR_CARDS = 4;
const LEADING_ROLES = 10;
const RECURRING_EPISODES = 5;

/** Leading and recurring roles first, by how many people rated the title; then everything else. */
export function knownForCredits(credits) {
  const relevant = (credit) =>
    credit.mediaType === 'tv' ? credit.episodes >= RECURRING_EPISODES : credit.order < LEADING_ROLES;
  return [...credits]
    .sort(
      (a, b) =>
        Number(relevant(b)) - Number(relevant(a)) || b.votes - a.votes || (b.popularity ?? 0) - (a.popularity ?? 0),
    )
    .slice(0, KNOWN_FOR_CARDS);
}

function roleText({ character, episodes }) {
  const parts = [character && `as ${character}`, episodes && `${episodes} ${episodes === 1 ? 'episode' : 'episodes'}`];
  return parts.filter(Boolean).join(' · ');
}

/** Age today, or at the time of death. */
export function lifeFacts({ birthday, birthdayLabel, deathday, deathdayLabel }, today = new Date()) {
  if (!deathday) {
    return [['Born', birthday ? `${birthdayLabel} (${calculateAge(birthday, today)} years old)` : birthdayLabel]];
  }
  const age = calculateAge(birthday, new Date(`${deathday}T00:00:00Z`));
  return [
    ['Born', birthdayLabel],
    ['Died', age === null ? deathdayLabel : `${deathdayLabel} (aged ${age})`],
  ];
}

function createBiography(text) {
  const long = text.length > LONG_BIOGRAPHY;
  const copy = element(
    'div',
    { className: 'biography-copy', attrs: { id: 'biography', 'data-collapsed': String(long) } },
    text
      .split(/\n+/)
      .filter(Boolean)
      .map((paragraph) => element('p', { text: paragraph })),
  );
  if (!long) return [copy];
  const disclosure = element('button', {
    className: 'btn btn--text biography-disclosure',
    text: 'Read full biography',
    attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'biography' },
  });
  disclosure.addEventListener('click', () => {
    const expanded = disclosure.getAttribute('aria-expanded') === 'true';
    disclosure.setAttribute('aria-expanded', String(!expanded));
    disclosure.textContent = expanded ? 'Read full biography' : 'Show less';
    copy.dataset.collapsed = String(expanded);
  });
  return [copy, disclosure];
}

export async function renderActorDetail(runtime) {
  const id = readActorId(runtime.url);
  if (!id) {
    clear(runtime.content).append(renderError({ error: { kind: 'invalid-link' }, subject: 'valid person', level: 1 }));
    endPage(runtime);
    return;
  }

  beginPage(runtime, 'Loading profile…', personSkeleton());
  try {
    const actor = normalizeActor(await runtime.client.getPerson(id));
    clear(runtime.content);

    const portrait = element('figure', { className: 'actor-portrait' });
    const image = element('img', { className: 'img-cover', attrs: { alt: `Portrait of ${actor.name}` } });
    setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.svg', {
      srcset: actor.profileSet,
      sizes: '(max-width: 767px) 11rem, 34rem',
    });
    portrait.append(image);

    const social = element('div', { className: 'social-links' });
    const links = [...actor.socialLinks];
    if (actor.homepage) links.unshift({ label: 'Official website', url: actor.homepage });
    for (const link of links) {
      const socialLink = createSocialIconLink(link.label, link.url);
      if (socialLink) social.append(socialLink);
    }

    const biography = createBiography(actor.biography);

    const facts = [
      ['Department', actor.knownFor],
      ...lifeFacts(actor),
      ['Birthplace', actor.placeOfBirth],
      ['Gender', actor.gender],
      ['Known credits', String(actor.cast.length)],
      ['Alternate names', actor.aliases.join(', ') || 'No alternate names available'],
    ];
    if (actor.popularityLabel !== 'Unavailable') facts.push(['TMDB popularity', actor.popularityLabel]);

    const profile = element('section', { className: 'actor-profile' }, [
      portrait,
      element('div', { className: 'actor-intro' }, [
        element('p', { className: 'eyebrow', text: PROFESSIONS[actor.knownFor] ?? 'Film and TV' }),
        element('h1', { className: 'heading', text: actor.name }),
        social,
      ]),
      element('div', { className: 'actor-biography' }, biography),
      element(
        'dl',
        { className: 'personal-details' },
        facts.map(([term, value]) =>
          element('div', {}, [element('dt', { text: term }), element('dd', { text: value })]),
        ),
      ),
    ]);

    const highlights = knownForCredits(actor.cast);
    const knownFor = element('div', { className: 'known-for' });
    for (const movie of highlights) {
      knownFor.append(movieCard(movie, runtime, { variant: 'landscape', showType: true }));
    }
    const knownForSection = element('section', { className: 'known-for-section' }, [
      element('h2', { className: 'title-large', text: 'Known for' }),
      knownFor,
    ]);

    const credits = element('section', { className: 'credits-timeline' }, [
      element('h2', { className: 'title-large', text: 'Acting credits' }),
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
            element('a', { className: 'movie-title', text: credit.title, attrs: { href: titleUrl(credit) } }),
            ' ',
            element('span', { className: 'card-badge', text: mediaFor(credit.mediaType).One }),
          ]);
          const role = roleText(credit);
          if (role) entry.append(element('p', { className: 'character', text: role }));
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
    if (highlights.length) runtime.content.append(knownForSection);
    runtime.content.append(credits);
    runtime.setMetadata({ title: actor.name, description: actor.biography, path: `/actor-detail.html?id=${id}` });
  } catch (error) {
    clear(runtime.content).append(
      renderError({ error, subject: 'person', level: 1, onRetry: () => renderActorDetail(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

function groupedCredits(credits) {
  const groups = new Map();
  for (const credit of credits) {
    const year = credit.creditDate?.slice(0, 4) ?? 'Soon';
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
