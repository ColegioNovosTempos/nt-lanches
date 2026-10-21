import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), publicRpc: vi.fn(), options: null as any }));
vi.mock('@supabase/supabase-js', () => ({ createClient: (_url: string, _key: string, options: unknown) => {
  mocks.options = options;
  return { rpc: mocks.rpc };
} }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.publicRpc } }));
import { authorizeAdmin, readAdminSession, requireAdminSession, revokeAdminSession, validateAdminSession } from '@/lib/adminSession';

beforeEach(() => { sessionStorage.clear(); vi.clearAllMocks(); });

it('never accepts the old browser admin flag as authorization', async () => {
  sessionStorage.setItem('admin-session', 'true');
  expect(readAdminSession()).toBeNull();
  expect(await validateAdminSession()).toBe(false);
  await expect(requireAdminSession()).rejects.toThrow('Digite o PIN');
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it('requires server validation even with a well-formed token', async () => {
  sessionStorage.setItem('nt-admin-authorization', JSON.stringify({ token: 'a'.repeat(64), expiresAt: new Date(Date.now() + 60000).toISOString() }));
  mocks.rpc.mockResolvedValue({ data: false, error: null });
  await expect(requireAdminSession()).rejects.toThrow();
  expect(readAdminSession()).toBeNull();
});

it('rejects expired sessions without making a privileged request', () => {
  sessionStorage.setItem('nt-admin-authorization', JSON.stringify({ token: 'a'.repeat(64), expiresAt: new Date(0).toISOString() }));
  expect(readAdminSession()).toBeNull();
});

it('stores only the server-issued authorization, not the entered PIN', async () => {
  mocks.publicRpc.mockResolvedValue({ data: { token: 'b'.repeat(64), expiresAt: new Date(Date.now() + 60000).toISOString() }, error: null });
  expect(await authorizeAdmin('1234')).toBe(true);
  expect(sessionStorage.getItem('nt-admin-authorization')).not.toContain('1234');
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  expect(await validateAdminSession()).toBe(true);
  await revokeAdminSession();
  expect(readAdminSession()).toBeNull();
});

it('supplies authorization only through the request header', async () => {
  sessionStorage.setItem('nt-admin-authorization', JSON.stringify({ token: 'c'.repeat(64), expiresAt: new Date(Date.now() + 60000).toISOString() }));
  const request = vi.fn().mockResolvedValue(new Response());
  vi.stubGlobal('fetch', request);
  await mocks.options.global.fetch('https://example.invalid', { headers: { apikey: 'public-test-key' } });
  expect(request.mock.calls[0][1].headers.get('x-admin-session')).toBe('c'.repeat(64));
  expect(request.mock.calls[0][1].headers.get('apikey')).toBe('public-test-key');
  vi.unstubAllGlobals();
});