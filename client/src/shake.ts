/** No. */
export function shake(element: Element) {
  element.animate({ translate: ['0', '-12px', '11px', '-8px', '6px', '-3px', '0'] }, { duration: 380, easing: 'ease-out' });
  navigator.vibrate?.(60);
}
