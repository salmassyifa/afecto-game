import { describe, expect, it } from 'vitest';
import { isEmbeddedBrowser } from './inAppBrowser';

describe('isEmbeddedBrowser', () => {
  it('flags Instagram and Facebook in-app browsers', () => {
    expect(isEmbeddedBrowser('Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 300.0')).toBe(true);
    expect(
      isEmbeddedBrowser('Mozilla/5.0 (Linux; Android 14) [FBAN/EMA;FBLC/en_US;FBAV/400.0]'),
    ).toBe(true);
  });

  it('allows normal Safari and Chrome', () => {
    expect(
      isEmbeddedBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe(false);
    expect(
      isEmbeddedBrowser('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36'),
    ).toBe(false);
  });
});
