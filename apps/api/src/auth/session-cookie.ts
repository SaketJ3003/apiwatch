import type { CookieOptions, Request } from 'express';

export const SESSION_COOKIE = 'apiwatch_session';

export const cookieOptions: CookieOptions = {
  httpOnly: true, // page scripts can't read it
  secure: true, // sent only over HTTPS (browsers also accept localhost)
  sameSite: 'lax', // not sent with requests that other sites make in the background
  path: '/',
};

export function readSessionToken(request: Request): string | undefined {
  const cookies = request.headers.cookie?.split(';') ?? [];
  const session = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  return session?.slice(SESSION_COOKIE.length + 1);
}
