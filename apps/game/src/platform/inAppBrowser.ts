/**
 * Instagram, Facebook and similar in-app browsers block Google sign-in (RFC §4.4),
 * so the welcome card asks players to open the game in Chrome or Safari instead.
 */
const EMBEDDED =
  /\b(Instagram|FBAN|FBAV|FB_IAB|Line\/|MicroMessenger|TikTok|Snapchat|LinkedInApp)\b/i;

export const isEmbeddedBrowser = (userAgent: string): boolean => EMBEDDED.test(userAgent);
