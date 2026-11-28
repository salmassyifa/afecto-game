import { describe, expect, it } from 'vitest';
import { checkUsername, usernameKey } from '../src';

describe('username rules', () => {
  it.each(['Mira', 'latte_lover', 'k.brews2', 'abc', 'A'.repeat(20)])('accepts %s', (u) => {
    expect(checkUsername(u)).toBeNull();
  });

  it('rejects bad lengths, starts and characters', () => {
    expect(checkUsername('ab')).toBe('length');
    expect(checkUsername('A'.repeat(21))).toBe('length');
    expect(checkUsername('1abc')).toBe('start');
    expect(checkUsername('_abc')).toBe('start');
    expect(checkUsername('ab cd')).toBe('characters');
    expect(checkUsername('café')).toBe('characters');
  });

  it('rejects reserved words in any case', () => {
    expect(checkUsername('AfectoFan')).toBe('reserved');
    expect(checkUsername('ADMIN')).toBe('reserved');
  });

  it('compares case-insensitively', () => {
    expect(usernameKey(' Mira ')).toBe(usernameKey('mira'));
  });
});
