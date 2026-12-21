/**
 * Returns true if a global keyboard shortcut should be ignored because the user
 * is typing in an input/textarea/select or a modal dialog is currently open.
 */
export function shouldIgnoreGlobalKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
    return true;
  }

  const target = event.target as HTMLElement | null;
  if (target) {
    const tag = target.tagName.toLowerCase();
    if (
      tag === 'input' ||
      tag === 'textarea' ||
      tag === 'select' ||
      target.isContentEditable
    ) {
      return true;
    }
  }

  if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
    return true;
  }

  return false;
}
