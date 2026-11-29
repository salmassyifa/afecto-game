// Deno entrypoint for the `api` edge function. Kept thin: all logic is in ../_shared.
// supabase/config.toml sets verify_jwt = false for this function: the router verifies the session
// itself, and CORS preflight requests carry no token.
import { handle } from '../_shared/router.ts';
import { createAdminClient, makeStoreFor, makeVerifySession } from './supabaseAdapters.ts';

const env = {
  url: Deno.env.get('SUPABASE_URL') ?? '',
  serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
};
const admin = createAdminClient(env);

const deps = {
  verifySession: makeVerifySession(admin),
  storeFor: makeStoreFor(admin),
  allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') ?? '*',
};

Deno.serve((req: Request) => handle(req, deps));
