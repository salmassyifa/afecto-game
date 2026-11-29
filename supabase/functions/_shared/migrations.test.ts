// Static checks on the SQL (the migrations cannot be executed in CI yet) and on the Deno shim.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  checkUsername as coreCheckUsername,
  RESERVED_USERNAMES as CORE_RESERVED,
  SAVE_VERSION as CORE_SAVE_VERSION,
} from '@afecto/core';
import { describe, expect, it } from 'vitest';
import { checkUsername, RESERVED_USERNAMES, SAVE_VERSION, usernameKey } from './core.ts';
import { MAX_SAVE_BYTES } from './validate.ts';

const read = (name: string): string =>
  readFileSync(fileURLToPath(new URL(`../../migrations/${name}`, import.meta.url)), 'utf8');
const init = read('0001_init.sql');
const auth = read('0002_auth_rls_username.sql');
const flat = (sql: string): string => sql.replace(/--.*$/gm, '').replace(/\s+/g, ' ').toLowerCase();

describe('Deno shim', () => {
  it('SAVE_VERSION equals the one in @afecto/core', () => {
    expect(SAVE_VERSION).toBe(CORE_SAVE_VERSION);
  });

  it('the username.ts copy has the same reserved words as @afecto/core', () => {
    expect(RESERVED_USERNAMES).toEqual(CORE_RESERVED);
  });

  it('the username.ts copy gives the same checkUsername results as @afecto/core', () => {
    const inputs = [
      '',
      'ab',
      'abc',
      'A'.repeat(20),
      'A'.repeat(21),
      '  padded  ',
      '1abc',
      '_abc',
      'ab-c',
      'ab c',
      'abç',
      'a_b.c9',
      'AdminBob',
      'my.AFECTO',
      'Staffer',
      'BARISTA1',
      'Moderator',
      'support',
      'ok_name',
      'x.y',
      '.abc',
    ];
    for (const input of inputs) {
      expect(checkUsername(input), input).toBe(coreCheckUsername(input));
    }
    expect(usernameKey('  MiXed ')).toBe('mixed');
  });
});

describe('migration 0002 (static checks)', () => {
  it('seeded reserved words in 0001 equal RESERVED_USERNAMES', () => {
    const seed = /insert into reserved_usernames \(word\) values([^;]*);/.exec(init)?.[1] ?? '';
    const words = [...seed.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(words.sort()).toEqual([...CORE_RESERVED].sort());
  });

  it('enables row level security on every table', () => {
    const tables = [...init.matchAll(/create table (\w+)/g)].map((m) => m[1] as string);
    tables.push('blocked_usernames');
    expect(tables.length).toBeGreaterThan(9);
    for (const table of tables) {
      expect(flat(auth)).toContain(`alter table ${table} enable row level security`);
    }
  });

  it('grants no write privileges and no select on email or google_sub', () => {
    const sql = flat(auth);
    expect(sql).not.toMatch(/grant (insert|update|delete|all)/);
    const playersGrant = /grant select \(([^)]*)\) on players/.exec(sql)?.[1] ?? '';
    expect(playersGrant).not.toContain('email');
    expect(playersGrant).not.toContain('google_sub');
  });

  it('the only cross-player view exposes just id and username', () => {
    const view = /create view public_profiles as select ([^;]*) from players/.exec(flat(auth));
    expect(view?.[1]?.split(',').map((c) => c.trim())).toEqual(['id', 'username']);
    expect(flat(auth).match(/create view/g)).toHaveLength(1);
  });

  it('every SECURITY DEFINER function pins its search_path', () => {
    const functions = flat(auth).split('create function ').slice(1);
    expect(functions.length).toBeGreaterThanOrEqual(6);
    for (const fn of functions.filter((f) => f.includes('security definer'))) {
      expect(fn.split(' as $$')[0]).toContain("set search_path = ''");
    }
  });

  it('grants no function to anon, public or authenticated; service_role only', () => {
    const sql = flat(auth);
    expect(sql).not.toMatch(/grant execute on function [^;]* to [^;]*(anon|public|authenticated)/);
    const created = [...sql.matchAll(/create function (\w+)\(/g)].map((m) => m[1] as string);
    const client = created.filter((name) => name !== 'delete_unused_vouchers_of_player');
    expect(client.sort()).toEqual([
      'check_username',
      'claim_username',
      'delete_account',
      'get_save',
      'get_username',
      'put_save',
    ]);
    for (const name of client) {
      expect(sql).toMatch(
        new RegExp(`grant execute on function ${name}\\([^)]*\\) to service_role`),
      );
      expect(sql).toMatch(
        new RegExp(`revoke all on function ${name}\\([^)]*\\) from public, anon, authenticated`),
      );
    }
    expect(sql).toContain(
      'alter default privileges in schema public revoke execute on functions from public, anon, authenticated',
    );
  });

  it('functions take an explicit user id and never read auth.uid()', () => {
    const functions = flat(auth).split('create function ').slice(1).join(' ');
    expect(functions).not.toContain('auth.uid()');
    expect(functions).toContain('claim_username(p_user_id uuid');
    expect(functions).toContain('put_save(p_user_id uuid');
  });

  it('the SQL save size limit is deliberately 2x MAX_SAVE_BYTES (jsonb text is spaced)', () => {
    const limit = /octet_length\(state_json::text\) <= (\d+)/.exec(auth)?.[1];
    expect(Number(limit)).toBe(2 * MAX_SAVE_BYTES);
  });

  it('the SQL save shape check requires an object whose v equals SAVE_VERSION', () => {
    const sql = flat(auth);
    expect(sql).toContain("jsonb_typeof(state_json) = 'object'");
    const version = /state_json -> 'v' = '(\d+)'::jsonb/.exec(sql)?.[1];
    expect(Number(version)).toBe(CORE_SAVE_VERSION);
  });

  it('keeps used vouchers and removes unused ones on player deletion', () => {
    const sql = flat(auth);
    expect(sql).toContain(
      'delete from public.vouchers where player_id = old.id and redeemed_at is null',
    );
    expect(flat(init)).toContain('player_id uuid references players(id) on delete set null');
  });
});
