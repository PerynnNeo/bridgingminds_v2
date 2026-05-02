export function haptic(pattern: number | number[] = 12) {
  if (typeof window === "undefined") return;
  window.navigator.vibrate?.(pattern);
}
