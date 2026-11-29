// Single router behind the `api` edge function: <SUPABASE_URL>/functions/v1/api/<route>.
import {
  claimUsername,
  deleteAccount,
  fail,
  getMe,
  getSave,
  putSave,
  usernameAvailable,
} from './handlers.ts';
import type { ApiResult, Deps, Handler } from './types.ts';

/** Path segment that names the edge function; everything after it is the route. */
const FUNCTION_NAME = 'api';

const ROUTES = new Map<string, Readonly<Record<string, Handler>>>([
  ['/me', { GET: getMe }],
  ['/username/available', { GET: usernameAvailable }],
  ['/username', { POST: claimUsername }],
  ['/save', { GET: getSave, PUT: putSave }],
  ['/account', { DELETE: deleteAccount }],
]);

function routePath(url: URL): string {
  const parts = url.pathname.split('/').filter(Boolean);
  const at = parts.indexOf(FUNCTION_NAME);
  return '/' + (at >= 0 ? parts.slice(at + 1) : parts).join('/');
}

function bearerToken(req: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.get('Authorization') ?? '');
  return match?.[1] ?? null;
}

function toResponse(result: ApiResult, allowedOrigin: string): Response {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    ...result.headers,
  };
  if (result.status === 204) return new Response(null, { status: 204, headers });
  headers['Content-Type'] = 'application/json';
  return new Response(JSON.stringify(result.body ?? null), { status: result.status, headers });
}

/**
 * Handles one API request. Order: CORS preflight, unknown route (404), wrong method (405),
 * missing or invalid session (401), handler. Never throws; unexpected failures become 500.
 */
export async function handle(req: Request, deps: Deps): Promise<Response> {
  const respond = (result: ApiResult): Response => toResponse(result, deps.allowedOrigin);
  try {
    if (req.method === 'OPTIONS') return respond({ status: 204 });

    const route = ROUTES.get(routePath(new URL(req.url)));
    if (!route) return respond(fail(404, 'not-found'));
    if (!Object.hasOwn(route, req.method)) {
      const allow = Object.keys(route).join(', ');
      return respond({ ...fail(405, 'method-not-allowed'), headers: { Allow: allow } });
    }
    const handler = route[req.method] as Handler;

    const token = bearerToken(req);
    const session = token === null ? null : await deps.verifySession(token);
    if (session === null) return respond(fail(401, 'unauthorized'));

    return respond(
      await handler({ req, url: new URL(req.url), session, store: deps.storeFor(session) }),
    );
  } catch {
    return respond(fail(500, 'internal'));
  }
}
