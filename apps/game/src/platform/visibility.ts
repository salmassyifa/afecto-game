/** Calls back when the tab is hidden or shown, so rendering and the shift clock pause (PRD story 6). */
export function watchVisibility(onChange: (visible: boolean) => void): () => void {
  const handler = () => onChange(document.visibilityState === 'visible');
  document.addEventListener('visibilitychange', handler);
  return () => document.removeEventListener('visibilitychange', handler);
}
