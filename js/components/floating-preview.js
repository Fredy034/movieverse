'use strict';

export function mountFloatingPreview({ anchor, preview, preferredWidth, gutter = 16 }) {
  const layer = document.createElement('div');
  layer.className = 'floating-preview-layer';
  layer.dataset.previewLayer = '';
  layer.append(preview);
  document.body.append(layer);
  preview.style.position = 'fixed';
  preview.style.width = `${Math.min(preferredWidth, window.innerWidth - gutter * 2)}px`;

  let frame = null;
  function reposition() {
    const anchorRect = anchor.getBoundingClientRect();
    const previewRect = preview.getBoundingClientRect();
    const width = previewRect.width || Math.min(preferredWidth, window.innerWidth - gutter * 2);
    const height = previewRect.height;
    const left = Math.min(
      Math.max(gutter, anchorRect.left + anchorRect.width / 2 - width / 2),
      window.innerWidth - width - gutter,
    );
    const below = anchorRect.bottom + 12;
    const above = anchorRect.top - height - 12;
    const top = below + height <= window.innerHeight - gutter ? below : Math.max(gutter, above);
    preview.style.left = `${left}px`;
    preview.style.top = `${top}px`;
  }

  function scheduleReposition() {
    if (frame !== null) return;
    frame = window.requestAnimationFrame(() => {
      frame = null;
      reposition();
    });
  }

  function close() {
    if (frame !== null) window.cancelAnimationFrame(frame);
    window.removeEventListener('resize', scheduleReposition);
    window.removeEventListener('scroll', scheduleReposition, true);
    layer.remove();
  }

  window.addEventListener('resize', scheduleReposition);
  window.addEventListener('scroll', scheduleReposition, true);
  reposition();

  return { close, reposition, contains: (node) => preview.contains(node) };
}
