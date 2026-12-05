import { describe, expect, it } from 'vitest';
import { usernameMessage } from './usernameMessages';

describe('usernameMessage', () => {
  it('has a distinct message for every code the rules and backend can return', () => {
    const codes = [
      'length',
      'start',
      'characters',
      'reserved',
      'blocked',
      'taken',
      'already-claimed',
    ];
    const texts = codes.map(usernameMessage);
    expect(new Set(texts).size).toBe(codes.length);
    for (const t of texts) expect(t.length).toBeGreaterThan(0);
  });

  it('states the rule in the message for length and start', () => {
    expect(usernameMessage('length')).toContain('3 to 20');
    expect(usernameMessage('start')).toContain('letter');
  });

  it('falls back for an unknown code', () => {
    expect(usernameMessage('???')).toBe('Could not use that name. Try another.');
  });
});
