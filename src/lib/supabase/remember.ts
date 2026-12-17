// "로그인 상태 유지": Supabase keeps its auth cookies for 400 days by default. When the user unticks the box,
// a marker cookie (itself ending with the browser) tells every place that writes auth cookies to drop the
// expiry, so they become browser-session cookies and the login ends when the browser is closed.
export const REMEMBER_COOKIE = "dm_remember";

type CookieOptions = { maxAge?: number; expires?: Date; [k: string]: unknown };

/** Auth cookie options, made session-only when the user chose not to stay signed in. Clearing (maxAge 0) is kept. */
export function authCookieOptions<T extends CookieOptions>(options: T, remember: boolean): T {
  if (remember || options.maxAge === 0) return options;
  const rest = { ...options };
  delete rest.maxAge;
  delete rest.expires;
  return rest;
}

export const remembers = (value: string | undefined) => value !== "0";
