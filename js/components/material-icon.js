'use strict';

import { element } from '../dom.js';

export function materialSymbolsLoaded() {
  if (typeof document === 'undefined' || !document.body) return false;
  const checked = document.fonts?.check?.('1em "Material Symbols Outlined"');
  const probe = document.createElement('span');
  probe.textContent = 'bookmark_add';
  probe.style.cssText =
    'position:absolute;inset:-9999px auto auto -9999px;visibility:hidden;white-space:nowrap;font:32px "Material Symbols Outlined"';
  document.body.append(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return Boolean(checked && width > 0 && width < 80);
}

export function createMaterialIcon(name, className, attrs = {}) {
  const icon = element('span', {
    className: `material-symbols-outlined ${className}`,
    attrs: { ...attrs, 'aria-hidden': 'true' },
    text: name,
  });
  if (!materialSymbolsLoaded()) {
    icon.classList.add('material-icon-fallback');
    document.fonts?.ready?.then(() => {
      if (materialSymbolsLoaded()) icon.classList.remove('material-icon-fallback');
    });
  }
  return icon;
}
