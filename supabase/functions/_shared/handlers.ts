// Route handlers. Pure: every effect goes through the injected Store.
import { checkUsername } from './core.ts';
import type { ApiErrorCode, ApiResult, Handler } from './types.ts';
import { bodyTooLarge, MAX_SAVE_VERSION, validateSaveState } from './validate.ts';

/** Builds a JSON error result with a stable code. */
export const fail = (
  status: number,
  error: ApiErrorCode,
  extra: Record<string, unknown> = {},
): ApiResult => ({ status, body: { error, ...extra } });

type JsonBody = { ok: true; value: Record<string, unknown> } | { ok: false; result: ApiResult };

async function readJsonObject(req: Request): Promise<JsonBody> {
  const text = await req.text();
  if (bodyTooLarge(text)) return { ok: false, result: fail(413, 'too-large') };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, result: fail(400, 'bad-request') };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, result: fail(400, 'bad-request') };
  }
  return { ok: true, value: value as Record<string, unknown> };
}

/** GET /me: the caller's own username (null before registration is finished). Nothing else. */
export const getMe: Handler = async ({ store }) => ({
  status: 200,
  body: { username: await store.findUsername() },
});

/** GET /username/available?u=<name> */
export const usernameAvailable: Handler = async ({ url, store }) => {
  const raw = url.searchParams.get('u');
  if (raw === null) return fail(400, 'bad-request');
  const username = raw.trim();
  const problem = checkUsername(username) ?? (await store.checkUsername(username));
  return problem === null
    ? { status: 200, body: { available: true } }
    : { status: 200, body: { available: false, reason: problem } };
};

/** POST /username {username}: claims the username once, at registration. */
export const claimUsername: Handler = async ({ req, store }) => {
  const body = await readJsonObject(req);
  if (!body.ok) return body.result;
  if (typeof body.value.username !== 'string') return fail(400, 'bad-request');
  const username = body.value.username.trim();

  if ((await store.findUsername()) !== null) return fail(409, 'already-claimed');
  const problem = checkUsername(username);
  if (problem !== null) return fail(422, problem);

  const result = await store.claimUsername(username);
  if (result.ok) return { status: 200, body: { username: result.username } };
  return result.error === 'taken' || result.error === 'already-claimed'
    ? fail(409, result.error)
    : fail(422, result.error);
};

/** GET /save */
export const getSave: Handler = async ({ store }) => {
  const save = await store.getSave();
  return save === null
    ? fail(404, 'no-save')
    : { status: 200, body: { version: save.version, state: save.state } };
};

/** PUT /save {version, state}: `version` is the version the client last saw (0 = none). */
export const putSave: Handler = async ({ req, store }) => {
  const body = await readJsonObject(req);
  if (!body.ok) return body.result;
  const { version, state } = body.value;
  if (
    typeof version !== 'number' ||
    !Number.isSafeInteger(version) ||
    version < 0 ||
    version > MAX_SAVE_VERSION
  ) {
    return fail(400, 'bad-request');
  }
  const problem = validateSaveState(state);
  if (problem === 'too-large') return fail(413, problem);
  if (problem !== null) return fail(422, problem);

  const result = await store.putSave(version, state);
  switch (result.status) {
    case 'ok':
      return { status: 200, body: { version: result.version } };
    case 'conflict':
      return fail(409, 'conflict', { version: result.version, state: result.state });
    case 'no-player':
      return fail(403, 'username-required');
  }
};

/** DELETE /account */
export const deleteAccount: Handler = async ({ store }) => {
  await store.deleteAccount();
  return { status: 204 };
};
