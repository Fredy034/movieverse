globalThis.__MOVIEVERSE_TEST_READY__ = true;

// jsdom has no modal dialog support: emulate the parts the interface relies on.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  const openers = new WeakMap();
  HTMLDialogElement.prototype.showModal = function showModal() {
    openers.set(this, document.activeElement);
    this.setAttribute('open', '');
    this.querySelector('[autofocus], button, a[href], input, select')?.focus();
  };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    openers.get(this)?.focus();
    this.dispatchEvent(new Event('close'));
  };
}

// Newer jsdom versions report a light system theme. Tests start without a system preference.
globalThis.matchMedia = undefined;
