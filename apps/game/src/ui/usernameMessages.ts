// Player-facing words for username problems. Codes come from @afecto/core checkUsername
// ('length', 'start', 'characters', 'reserved') and from the backend ('taken', 'blocked',
// 'already-claimed'). Plain and short.

const MESSAGES: Record<string, string> = {
  length: 'Use 3 to 20 characters.',
  start: 'Start with a letter.',
  characters: 'Use only letters, numbers, _ and .',
  reserved: 'That name is reserved. Try another.',
  blocked: 'That name is not allowed. Try another.',
  taken: 'That name is taken. Try another.',
  'already-claimed': 'This account already has a name. Sign in again to continue.',
  available: 'This name is free.',
  checking: 'Checking…',
  network: 'Could not check the name. Try again.',
};

const FALLBACK = 'Could not use that name. Try another.';

export function usernameMessage(code: string): string {
  return MESSAGES[code] ?? FALLBACK;
}
