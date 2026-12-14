// Modal portals share one z-index. The last one in the body is on top.
// ConfirmDialog and CallScreen sit above all of them and handle their own keys.
function topDialog(doc: Document): HTMLElement | null {
  const higher = doc.querySelector<HTMLElement>('[role="alertdialog"], [aria-labelledby="call-screen-headline"]');
  if (higher) return higher;
  const panels = doc.querySelectorAll<HTMLElement>('[data-ct-modal]');
  return panels[panels.length - 1] ?? null;
}

// A form can add, hide or disable controls while the dialog stays open.
// Ask again at each boundary, leaving ordinary Tab movement to the browser.
function stops(panel: HTMLElement): HTMLElement[] {
  const controls = panel.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], summary, [tabindex], [contenteditable]');
  const available = Array.from(controls).filter((el) =>
    el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible',
  );
  return available.filter((el) => {
    if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
    const group = available.filter((other) =>
      other instanceof HTMLInputElement && other.type === 'radio' && other.name === el.name && other.form === el.form,
    );
    return el === (group.find((other) => other.matches(':checked')) ?? group[0]);
  });
}

// A confirmation may return to a form whose submit button has since
// disappeared or become disabled. Keep focus in the remaining dialog.
export function restoreDialogFocus(doc: Document, opener: HTMLElement | null) {
  if (doc.activeElement && doc.activeElement !== doc.body) return;
  const remaining = topDialog(doc);
  if (opener?.isConnected && (!remaining || remaining.contains(opener))) opener.focus({ preventScroll: true });
  if (remaining?.hasAttribute('data-ct-modal') && doc.activeElement === doc.body) {
    (stops(remaining)[0] ?? remaining).focus({ preventScroll: true });
  }
}

// A replacement portal (e.g. recipient check → editor) captures focus from
// the previous panel before React removes it. Inherit that panel's opener.
// A nested dialog still has a connected parent and returns inside it.
const openers = new WeakMap<HTMLElement, HTMLElement | null>();

export function holdDialogFocus(panel: HTMLElement, opener: HTMLElement | null, close: () => void): () => void {
  const doc = panel.ownerDocument;
  const previous = opener?.closest<HTMLElement>('[data-ct-modal]');
  const returnTo = previous && !previous.isConnected ? openers.get(previous) ?? null : opener;
  openers.set(panel, returnTo);
  function keepInside() {
    if (panel.contains(doc.activeElement) || topDialog(doc) !== panel) return;
    // Close is first. Avoid opening the phone keyboard unless the form already
    // focused a field, and leave the frozen page and panel scroll positions alone.
    (stops(panel)[0] ?? panel).focus({ preventScroll: true });
  }
  function onKey(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || (event.key !== 'Tab' && event.key !== 'Escape')) return;
    if (topDialog(doc) !== panel) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close();
      return;
    }
    const items = stops(panel);
    const first = items[0] ?? panel;
    const last = items.at(-1) ?? panel;
    const active = doc.activeElement;
    if (!panel.contains(active) || active === panel || active === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  keepInside();
  doc.addEventListener('focusin', keepInside);
  doc.addEventListener('keydown', onKey);
  return () => {
    doc.removeEventListener('focusin', keepInside);
    doc.removeEventListener('keydown', onKey);
    // Passive cleanup runs after removal. A still-mounted panel is React
    // replaying effects in development. Do not undo the form's autofocus.
    if (!panel.isConnected) restoreDialogFocus(doc, returnTo);
  };
}
