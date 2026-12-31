/**
 * Cross-platform tactile error haptic feedback:
 * - Android / Vibration API browsers: crisp triple-pulse error buzz via navigator.vibrate
 * - iOS Safari 17.4+ / iOS 18+: native Taptic Engine pulse via hidden <input type="checkbox" switch> label trigger
 */
let iosHapticLabel: HTMLLabelElement | null = null;

function ensureIosHapticSwitch(): HTMLLabelElement | null {
  if (typeof document === 'undefined') return null;
  if (iosHapticLabel && document.body.contains(iosHapticLabel)) return iosHapticLabel;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.id = '__piku_ios_haptic_switch';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  input.style.cssText =
    'position:fixed;top:-100px;left:-100px;width:1px;height:1px;opacity:0;pointer-events:none;';

  const label = document.createElement('label');
  label.htmlFor = input.id;
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText =
    'position:fixed;top:-100px;left:-100px;width:1px;height:1px;opacity:0;pointer-events:none;';
  label.appendChild(input);
  document.body.appendChild(label);
  iosHapticLabel = label;
  return label;
}

export function triggerErrorHaptic(): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([26, 38, 26, 38, 36]);
    }
  } catch {
    // ignore unsupported vibration environments
  }

  try {
    const label = ensureIosHapticSwitch();
    if (label) {
      label.click();
      window.setTimeout(() => {
        try {
          label.click();
        } catch {
          // ignore
        }
      }, 72);
    }
  } catch {
    // ignore
  }
}
