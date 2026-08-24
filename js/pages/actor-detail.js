'use strict';

import { renderEmpty, renderError } from '../components/view-state.js';
import { createSocialIconLink } from '../components/social-link.js';
import { createRating } from '../components/rating.js';
import { clear, element, setImageSource } from '../dom.js';
import { normalizeActor } from '../normalizers.js';
import { movieUrl, readActorId } from '../url-state.js';
import { beginPage, connectShell, createPageRuntime, endPage, renderMovieGrid } from './page-runtime.js';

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
    const section = element('section', { className: 'actor-detail' });
    const image = element('img', { className: 'img-cover', attrs: { alt: `Portrait of ${actor.name}` } });
    setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.png');
    const social = element('div', { className: 'social-links' });
    const links = [...actor.socialLinks];
    if (actor.homepage) links.unshift({ label: 'Official website', url: actor.homepage });
    for (const link of links) {
      const socialLink = createSocialIconLink(link.label, link.url);
      if (socialLink) social.append(socialLink);
    }
    const actorTitle = element('div', { className: 'actor-title' }, [
      element('h1', { className: 'heading', text: actor.name }),
      element('div', { className: 'meta-list' }, [
        createRating(actor.popularityLabel),
        element('span', { className: 'separator', attrs: { 'aria-hidden': 'true' } }),
        social,
      ]),
    ]);
    const details = element('ul', { className: 'detail-list' }, [
      actorDetailRow('Known For', actor.knownFor),
      actorDetailRow('Gender', actor.gender),
      actorDetailRow(
        'Birthday',
        actor.birthday ? `${actor.birthday} (${calculateAge(actor.birthday)} years old)` : actor.birthdayLabel,
      ),
      actorDetailRow('Place of Birth', actor.placeOfBirth),
      actorDetailRow('Known Credits', String(actor.cast.length)),
      actorDetailRow('Also Known As', actor.aliases.join(', ') || 'No aliases available', 'list-known'),
    ]);
    const biography = element('div', { className: 'biography' }, [element('strong', { text: 'Biography' })]);
    for (const paragraph of actor.biography.split(/\n+/).filter(Boolean))
      biography.append(element('p', { text: paragraph }));
    const detailContent = element('div', { className: 'detail-content' }, [actorTitle, details, biography]);
    const credits = element('section', { className: 'credits-list' }, [
      element('h2', { className: 'title-large', text: 'Acting Credits' }),
    ]);
    if (!actor.cast.length) credits.append(renderEmpty('No acting credits available.'));
    else {
      const head = element('thead', { className: 'visually-hidden' }, [
        element('tr', {}, [
          element('th', { text: 'Year', attrs: { scope: 'col' } }),
          element('th', { text: 'Movie', attrs: { scope: 'col' } }),
          element('th', { text: 'Role', attrs: { scope: 'col' } }),
        ]),
      ]);
      const body = element('tbody');
      for (const [year, yearCredits] of groupedCredits(actor.cast)) {
        const groupBody = element('tbody');
        for (const credit of yearCredits) {
          const role = element('td', { className: 'role' });
          role.append(
            element('a', { className: 'movie-title', text: credit.title, attrs: { href: movieUrl(credit.id) } }),
          );
          if (credit.character) {
            role.append(
              element('span', { className: 'character' }, [
                document.createTextNode('as '),
                element('span', { className: 'characters', text: credit.character }),
              ]),
            );
          }
          groupBody.append(element('tr', {}, [element('td', { className: 'year', text: year }), role]));
        }
        const group = element('table', { className: 'credit-group', attrs: { 'data-year': year } }, [groupBody]);
        body.append(element('tr', {}, [element('td', { attrs: { colspan: '3' } }, [group])]));
      }
      credits.append(element('table', { className: 'credits' }, [head, body]));
    }
    detailContent.append(credits);
    section.append(
      element('figure', { className: 'actor-box' }, [image]),
      element('div', { className: 'detail-box' }, [detailContent]),
    );
    runtime.content.append(section);
    if (actor.cast.length) {
      const knownFor = [...actor.cast]
        .filter((credit) => Number(credit.id) > 0 && credit.title)
        .sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0))
        .slice(0, 10);
      const rail = renderMovieGrid({ results: knownFor }, runtime, 'slider-inner');
      if (rail.childElementCount) {
        runtime.content.append(
          element('section', { className: 'movie-list', attrs: { 'aria-label': 'Known For' } }, [
            element('div', { className: 'title-wrapper' }, [
              element('h2', { className: 'title-large', text: 'Known For' }),
            ]),
            element('div', { className: 'slider-list' }, [rail]),
          ]),
        );
      }
    }
    runtime.setMetadata({ title: actor.name, description: actor.biography, path: `/actor-detail.html?id=${id}` });
  } catch {
    clear(runtime.content).append(
      renderError({ message: 'Actor details could not be loaded.', onRetry: () => renderActorDetail(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

function actorDetailRow(label, value, valueClass = '') {
  return element('li', { className: 'list-item' }, [
    element('p', { className: 'list-name', text: label }),
    element('p', { className: valueClass, text: value }),
  ]);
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
