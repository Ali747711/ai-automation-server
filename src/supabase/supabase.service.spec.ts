import { Test } from '@nestjs/testing';
import { SupabaseService } from './supabase.service';
import { EnvService } from '../config/env.service';

jest.mock('@supabase/supabase-js', () => {
  const createClient = jest.fn();
  return { createClient };
});

import { createClient } from '@supabase/supabase-js';

const createClientMock = createClient as jest.MockedFunction<
  typeof createClient
>;

const envStub: Partial<EnvService> = {
  supabaseUrl: 'https://example.supabase.co',
  supabaseServiceRoleKey: 'service-role-key',
};

function buildFakeClient() {
  let probeResult: { count: number | null; error: { message: string } | null } =
    { count: 0, error: null };
  const selectMock = jest
    .fn()
    .mockImplementation(() => Promise.resolve(probeResult));
  const fromMock = jest.fn().mockReturnValue({ select: selectMock });
  return {
    fromMock,
    selectMock,
    setProbeResult: (r: {
      count: number | null;
      error: { message: string } | null;
    }) => {
      probeResult = r;
    },
    client: { from: fromMock },
  };
}

describe('SupabaseService', () => {
  beforeEach(() => {
    createClientMock.mockReset();
  });

  it('creates a service_role client with persistSession disabled', async () => {
    const fake = buildFakeClient();
    // Cast: the test double only exposes .from, which is all the service uses.
    createClientMock.mockReturnValue(fake.client as never);

    const moduleRef = await Test.createTestingModule({
      providers: [SupabaseService, { provide: EnvService, useValue: envStub }],
    }).compile();

    const service = moduleRef.get(SupabaseService);
    expect(service.client).toBe(fake.client);

    expect(createClientMock).toHaveBeenCalledWith(
      envStub.supabaseUrl,
      envStub.supabaseServiceRoleKey,
      expect.objectContaining({
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        auth: expect.objectContaining({
          persistSession: false,
          autoRefreshToken: false,
        }),
      }),
    );
  });

  it('onModuleInit issues a head-count query against profiles', async () => {
    const fake = buildFakeClient();
    createClientMock.mockReturnValue(fake.client as never);

    const moduleRef = await Test.createTestingModule({
      providers: [SupabaseService, { provide: EnvService, useValue: envStub }],
    }).compile();

    const service = moduleRef.get(SupabaseService);
    await service.onModuleInit();

    expect(fake.fromMock).toHaveBeenCalledWith('profiles');
    expect(fake.selectMock).toHaveBeenCalledWith('*', {
      count: 'exact',
      head: true,
    });
  });

  it('onModuleInit throws ExternalServiceError when the probe query errors', async () => {
    const fake = buildFakeClient();
    fake.setProbeResult({ count: null, error: { message: 'unreachable' } });
    createClientMock.mockReturnValue(fake.client as never);

    const moduleRef = await Test.createTestingModule({
      providers: [SupabaseService, { provide: EnvService, useValue: envStub }],
    }).compile();

    const service = moduleRef.get(SupabaseService);
    await expect(service.onModuleInit()).rejects.toThrow(
      /Failed to connect to Supabase/,
    );
  });

  it('createUserScopedClient attaches the user JWT as a bearer Authorization header', async () => {
    const fake = buildFakeClient();
    createClientMock.mockReturnValue(fake.client as never);

    const moduleRef = await Test.createTestingModule({
      providers: [SupabaseService, { provide: EnvService, useValue: envStub }],
    }).compile();

    const service = moduleRef.get(SupabaseService);
    createClientMock.mockClear();

    service.createUserScopedClient('user-jwt');

    expect(createClientMock).toHaveBeenCalledWith(
      envStub.supabaseUrl,
      envStub.supabaseServiceRoleKey,
      expect.objectContaining({
        global: {
          headers: { Authorization: 'Bearer user-jwt' },
        },
      }),
    );
  });
});
