/** The note colors the user can pick. The colors themselves are in index.css. */
export const THEMES = [
  { id: 'yellow', name: 'Neon yellow' },
  { id: 'green', name: 'Mint green' },
  { id: 'blue', name: 'Sky blue' },
  { id: 'pink', name: 'Hot pink' },
  { id: 'orange', name: 'Tangerine' },
  { id: 'purple', name: 'Lavender' },
] as const;

export type Theme = (typeof THEMES)[number]['id'];

export const DEFAULT_THEME: Theme = 'yellow';

export function isTheme(value: unknown): value is Theme {
  return THEMES.some((theme) => theme.id === value);
}
