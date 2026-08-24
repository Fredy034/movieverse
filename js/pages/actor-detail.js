'use strict';

import { renderEmpty, renderError } from '../components/view-state.js';
import { clear, element, safeExternalLink, setImageSource } from '../dom.js';
import { normalizeActor } from '../normalizers.js';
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
    const section = element('section', { className: 'actor-detail' });
    const image = element('img', { className: 'img-cover', attrs: { alt: `Portrait of ${actor.name}` } });
    setImageSource(image, actor.profileUrl, './assets/poster-bg-icon.png');
    section.append(
      element('figure', { className: 'actor-box' }, [image]),
      element('h1', { className: 'heading', text: actor.name }),
      element('p', {
        text: `${actor.birthdayLabel}${actor.birthday ? ` (${calculateAge(actor.birthday)} years old)` : ''}`,
      }),
      element('p', { text: `${actor.gender} · ${actor.placeOfBirth}` }),
      element('h2', { text: 'Biography' }),
      element('p', { text: actor.biography }),
    );
    const links = [...actor.socialLinks];
    if (actor.homepage) links.unshift({ label: 'Official website', url: actor.homepage });
    for (const link of links) {
      const href = safeExternalLink(link.url);
      if (href)
        section.append(
          element('a', { text: link.label, attrs: { href, target: '_blank', rel: 'noopener noreferrer' } }),
        );
    }
    const credits = element('section', { className: 'credits-list' }, [element('h2', { text: 'Acting credits' })]);
    if (!actor.cast.length) credits.append(renderEmpty('No acting credits available.'));
    else {
      const head = element('thead', {}, [
        element('tr', {}, [
          element('th', { text: 'Year', attrs: { scope: 'col' } }),
          element('th', { text: 'Movie', attrs: { scope: 'col' } }),
          element('th', { text: 'Role', attrs: { scope: 'col' } }),
        ]),
      ]);
      const body = element('tbody');
      for (const credit of actor.cast) {
        if (!Number(credit.id) || !credit.title) continue;
        body.append(
          element('tr', {}, [
            element('td', { text: credit.release_date?.slice(0, 4) || '—' }),
            element('td', {}, [element('a', { text: credit.title, attrs: { href: movieUrl(credit.id) } })]),
            element('td', { text: credit.character || 'Role unavailable' }),
          ]),
        );
      }
      credits.append(element('table', { className: 'credits' }, [head, body]));
    }
    section.append(credits);
    runtime.content.append(section);
    runtime.setMetadata({ title: actor.name, description: actor.biography, path: `/actor-detail.html?id=${id}` });
  } catch {
    clear(runtime.content).append(
      renderError({ message: 'Actor details could not be loaded.', onRetry: () => renderActorDetail(runtime) }),
    );
  } finally {
    endPage(runtime);
  }
}

if (document.querySelector('[data-page="actor-detail"]')) {
  const runtime = createPageRuntime();
  connectShell(runtime);
  renderActorDetail(runtime);
}
