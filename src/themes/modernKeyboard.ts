// Vuetify VIcon exposes a button role and tab stop, but has no keyboard
// activation handler. Modern supplies the same click action for keyboard users.
// Native controls and components with their own keyboard handling are untouched.
export function activateModernIcon(event: KeyboardEvent): void {
  if (
    !document.documentElement.hasAttribute('data-sui-modern') ||
    event.defaultPrevented ||
    event.repeat ||
    event.altKey || event.ctrlKey || event.metaKey ||
    (event.key !== 'Enter' && event.key !== ' ')
  ) return

  const target = event.target
  if (!(target instanceof HTMLElement) ||
    !target.matches('.v-icon--clickable[role="button"]') ||
    target.matches('button, a[href], input, select, textarea, .v-icon--disabled') ||
    target.tabIndex < 0 ||
    target.getAttribute('aria-disabled') === 'true'
  ) return

  event.preventDefault()
  target.click()
}
