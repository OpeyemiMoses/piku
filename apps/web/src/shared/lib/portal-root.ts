/**
 * Returns the active fullscreen stage container when the 3D viewport is in
 * fullscreen (including iOS CSS-rotated mobile landscape), otherwise document.body.
 * Mounting modals into this root guarantees they appear on top in native
 * Fullscreen API and stay oriented in landscape during mobile fullscreen.
 */
export function getModalPortalRoot(): HTMLElement {
  if (typeof document === 'undefined') {
    throw new Error('getModalPortalRoot called outside browser');
  }
  return document.querySelector<HTMLElement>('.stage-card.fullscreen') ?? document.body;
}
