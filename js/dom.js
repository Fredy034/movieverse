'use strict';

export function element(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = String(options.text);
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    if (value !== null && value !== undefined) node.setAttribute(name, String(value));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child instanceof Node) node.append(child);
    else if (child !== null && child !== undefined) node.append(document.createTextNode(String(child)));
  }
  return node;
}

export function safeExternalLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function setImageSource(image, source, fallback, { srcset, sizes } = {}) {
  const useFallback = () => {
    image.removeEventListener('error', useFallback);
    image.removeAttribute('srcset');
    image.removeAttribute('sizes');
    image
      .closest('picture')
      ?.querySelectorAll('source')
      .forEach((candidate) => candidate.remove());
    image.addEventListener('error', () => {
      image.hidden = true;
    });
    image.setAttribute('src', fallback);
  };
  image.addEventListener('error', useFallback);
  if (source && srcset) {
    if (sizes) image.setAttribute('sizes', sizes);
    image.setAttribute('srcset', srcset);
  }
  image.setAttribute('src', source || fallback);
  return image;
}

export function clear(node) {
  node.replaceChildren();
  return node;
}
