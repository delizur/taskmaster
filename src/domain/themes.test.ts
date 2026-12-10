import { describe, expect, it } from 'vitest';
import { isTheme, THEMES } from './themes';

describe('isTheme', () => {
  it('accepts each theme', () => {
    for (const theme of THEMES) expect(isTheme(theme.id)).toBe(true);
  });

  it('rejects anything else, e.g. a value stored by an older or newer version', () => {
    expect(isTheme('red')).toBe(false);
    expect(isTheme('')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });
});
