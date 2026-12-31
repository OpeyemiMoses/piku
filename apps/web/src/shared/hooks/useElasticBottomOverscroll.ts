import { useEffect, type RefObject } from 'react';

const IGNORE_SELECTOR = [
  '.three-stage-wrap',
  'canvas',
  '.virtual-joystick',
  '.floating-dock',
  '.modal-backdrop',
  '.modal-overlay',
  '.minigame-backdrop',
  '.piku-auth-backdrop',
  '.stage-card.fullscreen',
  'input',
  'textarea',
  'select',
].join(',');

function hasScrollableAncestorNotAtBottom(start: EventTarget | null): boolean {
  let node = start instanceof HTMLElement ? start : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const oy = style.overflowY;
    if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 2) {
      const remaining = node.scrollHeight - (node.scrollTop + node.clientHeight);
      if (remaining > 2) return true;
    }
    node = node.parentElement;
  }
  return false;
}

function isAtDocumentBottom(): boolean {
  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
  const viewportH = window.innerHeight || document.documentElement.clientHeight || 0;
  const docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
  return scrollTop + viewportH >= docH - 4;
}

function hasBlockingOverlayOpen(): boolean {
  return Boolean(
    document.querySelector(
      '.modal-backdrop, .modal-overlay, .minigame-backdrop, .piku-auth-backdrop, .stage-card.fullscreen',
    ),
  );
}

/**
 * Adds a tactile iOS-style elastic rubber-band stretch when the user pulls
 * or scrolls past the bottom of the page, then springs smoothly back on release.
 * Applies GPU transforms directly to the ref element (zero React re-renders)
 * and clears transform completely at rest so position:sticky stays intact.
 */
export function useElasticBottomOverscroll(targetRef: RefObject<HTMLElement | null>, enabled = true): void {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let pullingTouch = false;
    let anchorY = 0;
    let currentStretch = 0;
    let wheelPull = 0;
    let wheelReleaseTimer: number | null = null;
    let clearStyleTimer: number | null = null;

    const applyStretch = (rawPull: number) => {
      const el = targetRef.current;
      if (!el) return;
      if (clearStyleTimer !== null) {
        window.clearTimeout(clearStyleTimer);
        clearStyleTimer = null;
      }
      const clampedPull = Math.max(0, rawPull);
      // Logarithmic rubber-band resistance: smooth initial give, natural tightening, max ~84px
      const stretch = (1 - 1 / (1 + clampedPull / 165)) * 84;
      currentStretch = stretch;
      const scaleY = 1 + stretch * 0.00055;
      el.style.willChange = 'transform';
      el.style.transition = 'none';
      el.style.transformOrigin = 'center bottom';
      el.style.transform = `translate3d(0, ${-stretch.toFixed(2)}px, 0) scaleY(${scaleY.toFixed(4)})`;
    };

    const releaseStretch = () => {
      const el = targetRef.current;
      pullingTouch = false;
      wheelPull = 0;
      if (wheelReleaseTimer !== null) {
        window.clearTimeout(wheelReleaseTimer);
        wheelReleaseTimer = null;
      }
      if (!el || currentStretch <= 0.1) {
        currentStretch = 0;
        return;
      }
      currentStretch = 0;
      el.style.transition = 'transform 0.52s cubic-bezier(0.22, 1.32, 0.36, 1)';
      el.style.transform = 'translate3d(0, 0px, 0) scaleY(1)';
      if (clearStyleTimer !== null) window.clearTimeout(clearStyleTimer);
      clearStyleTimer = window.setTimeout(() => {
        const node = targetRef.current;
        if (!node || currentStretch > 0.1) return;
        node.style.transform = '';
        node.style.transition = '';
        node.style.transformOrigin = '';
        node.style.willChange = '';
        clearStyleTimer = null;
      }, 540);
    };

    const shouldIgnoreTarget = (target: EventTarget | null): boolean => {
      if (hasBlockingOverlayOpen()) return true;
      if (target instanceof Element && target.closest(IGNORE_SELECTOR)) return true;
      if (hasScrollableAncestorNotAtBottom(target)) return true;
      return false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        releaseStretch();
        return;
      }
      if (shouldIgnoreTarget(e.target)) {
        pullingTouch = false;
        return;
      }
      anchorY = e.touches[0].clientY;
      pullingTouch = isAtDocumentBottom();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touchY = e.touches[0].clientY;
      if (!pullingTouch) {
        if (isAtDocumentBottom() && !shouldIgnoreTarget(e.target) && touchY < anchorY) {
          pullingTouch = true;
          anchorY = touchY;
        } else {
          anchorY = touchY;
          return;
        }
      }

      const pullUpDistance = anchorY - touchY;
      if (pullUpDistance > 0 && isAtDocumentBottom()) {
        if (e.cancelable) e.preventDefault();
        applyStretch(pullUpDistance);
      } else if (currentStretch > 0) {
        releaseStretch();
      }
    };

    const onTouchEnd = () => {
      if (pullingTouch || currentStretch > 0) {
        releaseStretch();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (shouldIgnoreTarget(e.target)) return;
      if (e.deltaY > 0 && isAtDocumentBottom()) {
        wheelPull = Math.min(480, wheelPull + e.deltaY * 0.55);
        applyStretch(wheelPull);
        if (wheelReleaseTimer !== null) window.clearTimeout(wheelReleaseTimer);
        wheelReleaseTimer = window.setTimeout(() => {
          releaseStretch();
        }, 125);
      } else if (e.deltaY < 0 && currentStretch > 0) {
        releaseStretch();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('wheel', onWheel);
      if (wheelReleaseTimer !== null) window.clearTimeout(wheelReleaseTimer);
      if (clearStyleTimer !== null) window.clearTimeout(clearStyleTimer);
      const node = targetRef.current;
      if (node) {
        node.style.transform = '';
        node.style.transition = '';
        node.style.transformOrigin = '';
        node.style.willChange = '';
      }
    };
  }, [targetRef, enabled]);
}
